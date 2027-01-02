# Swarm geocoding: test result (2027-01-02)

An experiment. Nothing in the live search or the website changed.

## Verdict

| Question | Answer |
| --- | --- |
| Should the swarm replace today's search? | No. It puts fewer homes within 150 m. |
| Do venue names help when added to today's search? | Yes, a little overall and clearly for addresses that name only a building or landmark. |
| Does it pin more posts that offer no home? | No. But today's search already pins many of them when given the whole post. |
| Worth promoting? | Only the venue part, as a fallback when no house or alley number settles the place. Not yet in the backend. |

## What was tested

Each address is split into typed parts by the CRF splitter (names and rules). Each part becomes candidate points:

| Part | Points |
| --- | --- |
| house, ngõ, ngách, hẻm | read against the street, on the places list and the map's alleys |
| street | the whole line of the street |
| building, landmark, area, also after `gần` or `đối diện` | places of that name in the owner's list (117,289 places with an address) and on the map |
| ward | the middle of the ward |
| district | only keeps points inside it; its centre when nothing else is known |

The point that most parts agree on wins. The code is `geocoder/swarm.ts`.

| System | What it is |
| --- | --- |
| Name matcher | the backend's Locator (OpenStreetMap names only) |
| Today | the dashboard's search: map names and the owner's list, without the saved Google answers |
| Swarm | the swarm alone |
| Today + venues | today's answer, changed only when a venue is named and no numbered address settles it |

## Placement

Truth is Google Maps' answer for the 1,424 addresses where it gave one. The weights were chosen on 985 of them. The table
is for the other 439, run once. Shares are of all addresses. A district centre counts as no pin.

| System | Median off (pinned) | Within 50 m | Within 150 m | Within 500 m | Pinned over 1 km off |
| --- | --- | --- | --- | --- | --- |
| Name matcher | 274 m | 12.1% | 29.6% | 62.9% | 10.0% |
| Today | 74 m | 40.8% | 64.9% | 82.9% | 7.5% |
| Swarm | 77 m | 38.3% | 62.2% | 83.4% | 3.9% |
| Swarm, no venues | 74 m | 36.7% | 59.7% | 79.5% | 3.6% |
| Today + venues | 74 m | 41.0% | 65.4% | 84.3% | 6.6% |

Within 150 m and within 500 m, by kind of address:

| Kind | Addresses | Today | Swarm | Today + venues |
| --- | --- | --- | --- | --- |
| House or alley number and street | 266 | 76 / 93% | 77 / 93% | 76 / 93% |
| Street, no number | 102 | 58 / 81% | 52 / 80% | 58 / 81% |
| Building or landmark, no street | 33 | 24 / 52% | 27 / 61% | 30 / 67% |
| Area, ward or unclear | 38 | 40 / 47% | 13 / 45% | 40 / 50% |

- **Building or landmark only** is where venue names matter. Without them the swarm pins 15% of these. On the 985 tuning
  addresses, Today + venues moved within 500 m from 43% to 62%.
- **Today + venues, one address at a time** (within 150 m): 2 better and 0 worse of 439; 15 better and 1 worse of 985.
- **The swarm alone** is worse more often than better (28 against 16 of 439). It makes about half as many pins over
  1 km off, and pins 3% fewer addresses.
- **Ward names** are the swarm's weak point: today's search reads many of them as a place name and lands closer.
- **The settings hardly matter.** Six other settings of weights and distances moved the overall numbers by under 1 point.

## Posts with a "gần" venue

41 posts have a Google-answered address and also name something after `gần`, `đối diện`, `sát` or `cạnh`.

| | Within 150 m | Within 500 m | Over 1 km |
| --- | --- | --- | --- |
| Today, address only | 33 | 40 | 1 |
| Today + venues from the whole post | 36 | 41 | 0 |
| The nearby venues alone, no address | 1 | 5 | 7 |

A nearby venue helps as a second voice. Alone it is a weak guide: 21 of the 41 got no pin.

## Posts that offer no home

Whole post text given to each system, as the worst case. Number of posts that got a pin closer than a district.

| Posts | Name matcher | Today | Swarm, every line | Swarm, address-like lines | Today + venues |
| --- | --- | --- | --- | --- | --- |
| Looking for a home (56) | 29 | 26 | 24 | 17 | 26 |
| Unrelated or no place (13) | 4 | 4 | 2 | 0 | 4 |

- Adding venue names to today's search added no false pins.
- Many "looking for" posts do name real places, the ones the writer wants. No geocoder can tell those from an offer. The
  step that reads the post has to keep them out, and the address search should only get the address of an offer.

## Does the learned splitter matter?

Today + venues, with the CRF splitter or with cuts at commas and dashes only. All 1,424 addresses, against today's
search. "Fixed" means the pin moved to within 150 m of Google's answer; "broken" means it moved out.

| Parts come from | Fixed | Broken |
| --- | --- | --- |
| Commas and dashes | 16 | 15 |
| CRF splitter | 17 | 1 |

- The splitter's gain is mostly in not looking up a street or a ward as if it were a shop's name.
- For an address that names only a building or landmark, plain cuts do nearly as well.
- It changes about 1% of addresses. It also makes mistakes, such as cutting a building's name in two.

**Google's answers.** 157 of the 1,424 do not repeat the number or name asked. Some are plainly another place, in
another district. One of the splitter's 17 "fixes" follows such a wrong answer. Leaving all 157 out does not change the
order of the systems.

## What limits these numbers

- Google's answer is not the ground truth of a home.
- The places list was collected from Google Maps too, so looking names up in it is likely to agree with Google.
- The splitter learned from labels Claude made and nobody checked. No test address was in its training.
- The posts that offer no home are one crawl (2026-12-24), sorted by Claude from keyword matches.
- "Today" leaves out the saved Google answers. With them, these exact addresses would simply return Google's answer.
- The versions of the search that ask the local map engine were not run.

## If promoted

- It needs the splitter while the search runs (see above for what plain cuts lose). The splitter is Python and is not in
  the repository.
- It needs the places list. The backend's Locator does not have it; the dashboard's search does.
- A larger gain is already there for the backend: today's dashboard search puts 65% within 150 m, the backend's 30%.

## Running it again

The inputs are private and stay outside the repository: the typed parts with Google's answers, and `addresses.json`
made from the places list by `dashboard/server/places.py crawl`.

```
node geocoder/swarm-eval.ts parts.json <folder with addresses.json>
node geocoder/swarm-posts.ts parts.json <folder> posts.json kinds.json post-parts.json
```

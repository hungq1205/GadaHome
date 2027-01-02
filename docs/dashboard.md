# Dashboard

The owner's page for collected posts, in `dashboard/`. What it must do is in the `dashboard` requirements of
`openspec/changes/connect-dashboard`; how it is run is in `dashboard/README.md`.

- `server/` serves the page, the sign-in and the collected posts. The posts are files outside the repository.
- `src/` is the page. Changes are kept on the computer that serves it, in
  `~/.config/gada-dashboard/state.json`, until it is connected to the backend.
- Modules (extraction, address to map, duplicates, pipeline, exporter) are chosen in Configuration.
  Each version says why it failed or found nothing, in the shape of `backend/src/shared/detail.ts` (ARC-10).
- Playground runs the address search and the extractor on one input and changes nothing.

## Order of posts

Two columns, Posted and Crawled. A heading orders by it: newest, then oldest, then no order. It starts by newest
posted, and the choice is not kept. A post with no time of posting goes last.

## Collecting

`server/collect.ts` holds the reading of accounts. Timed reading was removed (the owner's ask, 2027-01-03): the server starts
no visit by itself, and the switch in Configuration is off and disabled (DSH-38). The visit code stays, used by tests;
checking a marked account still works. What follows says how a visit goes. Makeshift: the reader of Facebook is a script outside this
repository (`rae-ubuntu/result/run_groups.py` beside it), with its logins in its own `config.yaml`.

- Asks for the newest posts first, five seconds between requests, and ends a group at known or old posts. The page
  no longer sets when a reading stops (the owner's ask, 2027-01-03); saved values, or the built-in ones, still hold.
- Any answer but posts turns the switch off. Nothing is retried and no other account takes over.
  A network that is down leaves the switch on for the next visit.
- An answer that is about the account (a login or identity check, signed out, limited, blocked) also marks it.
  It reads nothing until the owner presses check and that one try returns posts. Nothing checks by itself.
  What marks it is read from the wording of the answer, so a new wording may stop the visit without a mark.
- An account can have a time limit per visit; the reader checks it between requests.
- The Log page folds the last 600 entries by visit: new posts for each account and group, why each group ended,
  and errors with what was answered. Switches and checks stand between the visits. The server writes it. Rows are ticked and deleted as posts are,
  with Undo and no trash; a visit under way cannot be ticked. Words stand behind icons.
- No hours, minutes or gap can be set any more (DSH-55). Saved ones stay in the state file and start nothing.
- New posts go to `facebook-posts-new.json`. Nothing reads them yet, so they wait.
- Photos are shown straight from their links, so the viewer's browser asks Facebook's picture servers. The
  links stop opening after a while; the owner chose this over saving copies. The feed gives at most five of an
  album. Posts collected before this show placeholders: their links no longer open.
- The list shows placeholders, so no photo is asked for until a post is opened. Configuration can turn photos
  in the list on.
- An account works only when the reader's `config.yaml` has its login; the page keeps none.
- An account can be linked to one machine of the Machines page (DSH-76). The link is a label in the page's settings:
  the machine is sent nothing, and the linked account does not crawl, here or there (DSH-77). Removing the machine
  keeps the link, so nothing starts crawling by itself.
- Decision, 1 January 2027: the owner asked for collecting to work and to be paused with the switch. It replaces
  the stop of 31 December 2026. Passed over: collecting only by hand.
- Decision, 3 January 2027: the owner chose to remove timed reading rather than keep From, To, Every and Gap beside the
  machines' cards, which do not drive the reader. It replaces the decision of 1 January.

It is not yet in the architecture test, which reads live specs only; `dashboard/server/requirements.test.ts`
checks its requirements until the specs go live.

## Labels of new posts

- `collected/labels-<date>.json` holds one label for each newly crawled post, matched by `source` and `source_row`. A post with no label still shows as waiting. A later date wins.
- Its shape differs from the 621: shared fields sit on the post, `listings` holds only what differs for each home. `expand` in `server/collected.ts` turns it into the older shape, so both go through the same code.
- `status` "review" holds the homes in Review with `review_reason` until published. A post with no home (wanted, roommate, other) is marked "Checked" in the Posts list.
- `extra` is not shown.

## Export and the website's file

- The Export tab writes `web/public/data/homes.json` (or into `GADA_WEBSITE`), shaped and checked as in [data-files.md](data-files.md). A stopgap until the homes are in the database. Do not publish a site built with that file in it.
- A home's `source` and `source_id` are `facebook` and the post's id when its link has one, else where it was collected to.
- Only published homes; of posts with the same words the newest. The files are written when Update is pressed, not by themselves.

## Nearby places

- `server/places.py` reads gyms, schools, markets, cafés and bus stops of Hanoi from a map file: OpenStreetMap with `osmium` (the map engine's Python), Overture with `pyarrow`. Load reads the files the map engine has; Update downloads a newer one first.
- What was read and the hand changes (`edits.json`) are in `collected/places/`. Changes are laid over each reading by `source` and `source_id`, so they survive it.
- Unnamed places are left out, and Overture ones it is under 70 % sure of. The same name and kind within 60 m is taken once. Nearby duplicates with different names are merged by hand.
- Every place is its own dot, never grouped (the owner's ask, 2027-01-02): one canvas, smaller dots from farther away.
- The owner's own list (`hanoi-places/hanoi_places_full.csv` beside the repository, or `collected/places/hanoi_places.csv`) is a third source, `crawl`. The first category of a row says its kind; other kinds are left out of the map. One kind within 60 m under one name, or within 30 m with one name inside the other, is one place.
- Not checked: Update (the download), and whether the places are really there.

## Address search

- `geocoder/` is a module of its own, for the dashboard now and the site's search later. It asks nothing outside the computer.
- An address is compared by its parts: house number, ngõ, ngách, street. Numbers must be right; a street's name may lack accents or have a letter or two wrong.
- It answers how close it got: the house, a number near it, the lane, or the street. Only the first is shown as exact. Two streets of one name with nothing to tell them apart give no answer.
- It knows every address of the list, of any kind, and what was added or moved on the Map tab.
- The map and the list answer as one, in every version of Address to map (the owner's ask, 2027-01-02). A street or area the map found gives way only to a numbered address of the list. The separate "Your list" version is gone. The list is never written into the map's data.
- The list is not trusted on its own for a street with fewer than five addresses: stray pins carry any name ("Cổ Nhuế" was one, in Ô Chợ Dừa). A place is found by its name only in the search box, and not by a pin whose address is a location code.
- The search box is fuzzy (the owner's ask, 2027-01-02): it allows wrong, missing and swapped letters, missing accents, joined, split and half-typed words and short forms (dh, bv, tt, cc, kdt), over the map's names and the list's, and lists the closest first, the better-reviewed first among equals. The closest answers when nothing better than a district was found. It is matching of spelling, not of meaning. A home in a post is never placed this way.
- A place's address counts with its name (the owner's ask, 2027-01-02), and the words that matched are marked. A name that begins with what was typed still comes first, a street's two words are not taken one from the name and one from the address, and words from far apart in an address count for less. Without accents some searches stay ambiguous: "lang bac" also matches Láng with Bắc.
- A misspelling must keep how each word starts, but for sounds written for one another (tr/ch, s/x).
- A neighbourhood no single name stands for is placed where most of the map's names holding its words lie.
- With the collected posts of 2027-01-02, homes with no point went from 471 to 209, and homes with only a district from 124 to 54.
- Not checked: the new points against the real places. The list covers central Hanoi only.
- A numbered address is compared as slots: house, ngõ, ngách, hẻm, street, from the street inward, so "số 3 132/72" is ngõ 132 first (the owner's ask for close enough, 2027-01-02). A ngõ the list has no address in is taken from the map's alleys; where neither has it, the closest number on the street answers, and on a stretch the list does not cover, the drawn alley closest in number. "7x" takes the first known number that fits (the owner's ask).
- Measured by hiding addresses of the list and asking for them (median distance off, before → after): whole ngõ unknown 155 → 74 m, ngách unknown 137 → 100 m, house unknown 51 → 47 m, street number unknown 44 → 44 m. A stretch of street the list does not cover, with the map lacking the ngõ too: 301 → 203 m. Estimating between two numbers and reading "132/72" as ngõ 72 did no better.
- These measures are against the list's own points, not checked on the ground.
- The owner's aim is to match Google Maps (2027-01-02). The owner gave its answers for all 2,307 post addresses as a file; 1,424 have one answer. The file is `google-labels/google-locations-2307.csv` in the collected folder, and the answers in use are `places/google.json`, both outside Git. Deleting `google.json` removes their effect. The 580 looked up earlier agree with it (344 of 345 single points the same).
- A lane known on the street still wins over an answer that leaves it out (the owner's ask, for an address of the form "số 3 132/72").
- Chosen on 7 in 10 of the answers and scored on the other 3 (448 addresses, our search without the answers, before → after): all, median 91 → 73 m and within 300 m 75% → 80%; house number asked, median 155 → 88 m; name alone, median 223 → 140 m and within 100 m 28% → 43%. a/b (121 m) and ngõ (40 m) did not move.
- What gained: a whole street pinned half way between its ends (LOC-23); a name alone placed on its place (DSH-72); a house number with nothing near it placed on the alley of that number. Earlier fixes: numbers said in separate parts ("số 12, ngõ 5") lost the ngõ; "28a/41" is read house first; the closest house number is looked for within 30.
- Tried and left out: pinning a bare ward name at the middle of its addresses (better on one part of the answers, worse on another), and matching a name by how it starts (worse).

## Not tested

- DSH-55 Reading has no timing to set: what the page leaves out; checked in the browser
- DSH-53 The page refreshes itself: a timer in the page; checked in the browser
- DSH-51 The owner can refresh a page: a button on the page; checked in the browser
- DSH-45 A missing photo is crossed out: what a box looks like; checked by eye in the browser
- DSH-01 Post beside what was read: no test yet
- DSH-02 Only doubtful posts ask for a person: no test yet
- DSH-03 Rooms are settled one by one: no test yet
- DSH-04 One filter for groups: no test yet
- DSH-05 Comparing needs two: no test yet
- DSH-06 Time only where time is kept: no test yet
- DSH-07 Icons say what they mean: no test yet
- DSH-08 Many groups at once: no test yet
- DSH-09 Changes can be undone: no test yet
- DSH-10 An update shows the old value: no test yet
- DSH-11 A failed save is not hidden: no test yet
- DSH-12 Post text never runs: no test yet
- DSH-20 A point is clicked, not typed: seen in the browser
- DSH-30 The extractor can be tried: seen in the browser

# Locator: map-names

## Approach

Find OpenStreetMap street, building and village names inside the address text. The requirements it has to meet are in [../MODULE.md](../MODULE.md); these are its own rules.

## Map knowledge

`{ streets, buildings, places }`, each a set of name to a list of `[latitude, longitude]` points. The file is `extractor/address-rules/geo.json`: 20,636 street names, 1,825 buildings, 1,283 places.

## Rules

| No. | Rule | Test in `backend/test/locate.test.ts` |
| --- | --- | --- |
| M1 | Text is compared as lower-case words with accents removed. A leading `đường` or `phố` in a map name is dropped | "a numbered alley name is ignored" |
| M2 | Not names: under 3 characters; a road word with only numbers; `Hà Nội`, `chung cư`, `tập thể`, `khu tập thể`, `khu đô thị`, `toà nhà`, `trung tâm` | numbers: "a numbered alley name is ignored". The rest: not tested yet |
| M3 | Names of up to 6 words are found, longest first, without overlapping | not tested yet |
| M4 | A one-word name counts only after `đường`, `phố`, `ngõ`, `ngách` or `hẻm`, with an optional number between | "a one-word street needs a road word before it" |
| M5 | Order of trying: not a district's name, then not "near", then a road, then first in the address | road: "the road said to be a road wins". The rest: not tested yet |
| M6 | Same words for several things: building, then street, then area | not tested yet |
| M7 | District known: keep the points within that district's radius and skip district names | "a shared street name is chosen by district" |
| M8 | District unknown: take a name only if all its points are within 1.5 km of the most central one | "left alone without one" |
| M9 | District unknown: after a name failed M8, the same words more than 12 km from the centre (21.02, 105.82) are not used | "a far village does not stand in", "a village in the city with that name is still used" |
| M10 | The pin is the point of the name that is closest to all its other points | not tested yet |

District centres and radiuses are in `districts.ts`, typed by hand.

## Limits and makeshift parts

Makeshift until a real address service. On a long street a pin can be far from the home. A long street with no district gets no point (M8). Most pins are not checked on a map.

## Libraries, data, services and cost

`geo.json`, from OpenStreetMap (ODbL). Free. No network.

## Decisions

### 2026-12-30 Pin in the middle of the matched street
Situation: most posts name a street, not a house.

| Option | For | Against |
| --- | --- | --- |
| A pin in the middle of the street | the home shows on the map, marked as approximate | on a long street it can be far off |
| No pin until the house is known | never misleading | most listings would not be on the map at all |

Chosen: the middle. Why, as recorded: an approximate pin is useful when it is marked.
Evidence: 492 of 608 homes are placed this way; with the second option they would have no point.
Cost to us: a renter may see a pin some way from the home.
Who: Claude chose it.
Look again when: readers are misled.

### 2026-12-30 A shared street name with no district gets no pin
Situation: many street names exist in more than one part of the city.

| Option | For | Against |
| --- | --- | --- |
| No pin | never in the wrong part of the city | the listing is held for review |
| Take the first one | more listings shown | some would be kilometres wrong, and nothing would say so |

Chosen: no pin. Why, as recorded: a wrong pin is worse than none.
Evidence: not measured how often the first one would have been right.
Cost to us: more for the owner to review.
Who: Claude chose it.
Look again when: an address service can tell them apart.

### 2026-12-30 A one-word name counts only after a road word
Situation: many one-word street names are also ordinary words.

| Option | For | Against |
| --- | --- | --- |
| Only after `đường`, `phố`, `ngõ` | ordinary words do not place homes | misses a street written without its road word |
| Every word | misses nothing | ordinary words would place homes wrongly |

Chosen: only after a road word. Why, as recorded: single words are too often ordinary words.
Evidence: no count was recorded.
Cost to us: some real streets are missed.
Who: Claude chose it.
Look again when: real places are being missed.

### 2026-12-30 A village sharing its name with streets is used only within 12 km of the centre
Situation: six pins had landed 27 to 40 km away, on villages that share a name with city streets.

| Option | For | Against |
| --- | --- | --- |
| Use it only within 12 km | removes the far pins, keeps near villages | 12 km is a rough line |
| Never use it | simplest | also removes about 20 places that look right |
| Always use it | most pins | the six far ones stay |

Chosen: within 12 km. Why, as recorded: it removes the wrong pins and keeps the ones that look right.
Evidence: the six far pins and about 20 good ones above.
Cost to us: a home really in such a far village gets no pin.
Who: Claude chose it.
Look again when: an address service replaces this.

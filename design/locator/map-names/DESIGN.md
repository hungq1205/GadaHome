# Locator: map-names

## Approach

Find OpenStreetMap street, building and village names inside the address text.

## Steps

Find every known name. Put district names and "gần X" last and names said to be a road first. Within a known district, take the matching part of the street. Without one, take a name only if it lies in one place.

## Inner failures

Numbered alley names are ignored. A one-word name counts only after a road word.

## Libraries, data, services and cost

`extractor/address-rules/geo.json`, from OpenStreetMap (ODbL). District centres typed by hand. Free.

## Limits and makeshift parts

Makeshift until a real address service. On a long road a pin can be far from the home. Most pins are not checked on a map.

## Tests and results

On 608 homes: 528 on a street, building or area name, 24 at a district centre, 56 with no point. 30 addresses were read against their names by hand.

## Decisions

### 2026-12-30 Pin in the middle of the matched street
Passed over: no pin until the house is known
Why: an approximate pin is useful when it is marked
Who: Claude chose it
Look again when: readers are misled

### 2026-12-30 A shared street name with no district gets no pin
Passed over: take the first one
Why: a wrong pin is worse than none
Who: Claude chose it
Look again when: a geocoder can tell them apart

### 2026-12-30 A one-word name counts only after duong, pho or ngo
Passed over: match every word
Why: single words are too often ordinary words
Who: Claude chose it
Look again when: real places are being missed

### 2026-12-30 A village sharing its name with streets is used only within 12 km of the centre
Passed over: never use it, which also unpins about 20 places that look right
Why: six pins had landed 27 to 40 km away
Who: Claude chose it
Look again when: a geocoder replaces this

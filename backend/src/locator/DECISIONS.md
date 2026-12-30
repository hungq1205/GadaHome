# Decisions: Locator

Add only. Newest at the bottom.

## 2026-12-30 Match names from the map file
Passed over: an address service such as Goong or Google, which needs a key
Why: free and works offline
Who: Claude chose it
Look again when: wrong pins show up often

## 2026-12-30 Pin in the middle of the matched street
Passed over: no pin until the house is known
Why: an approximate pin is still useful when it is marked
Who: Claude chose it
Look again when: readers are misled

## 2026-12-30 A shared street name with no district gets no pin
Passed over: take the first one
Why: a wrong pin is worse than none
Who: Claude chose it
Look again when: a geocoder can tell them apart

## 2026-12-30 A one-word name counts only after duong, pho or ngo
Passed over: match every word
Why: single words are too often ordinary words
Who: Claude chose it
Look again when: real places are being missed

## 2026-12-30 A village sharing its name with streets is used only within 12 km of the centre
Passed over: never use it, which also unpins about 20 places that look right
Why: six pins had landed 27 to 40 km away
Who: Claude chose it
Look again when: a geocoder replaces this

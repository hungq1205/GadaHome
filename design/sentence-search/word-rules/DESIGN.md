# Sentence search: word-rules

## Approach

Fixed patterns over the sentence, with and without accents. No model.

## Steps

Kind, bedrooms, price (also "3tr5", "3 triệu rưỡi", "4 củ"), amenities, district, then a street found in the loaded addresses.

## Libraries, data, services and cost

None. Free.

## Limits and makeshift parts

Only the wording the patterns know. Căn hộ and ở ghép have no listings, so they are not read.

## Tests and results

6 tests pass. In a test browser "phòng trọ Cầu Giấy dưới 4tr" found 13 rooms, all in Cầu Giấy.

## Decisions

### 2026-12-30 Read a street only when a loaded listing has it
Passed over: a street list, or all leftover words
Why: leftover words like "đẹp" would find nothing
Who: Claude chose it
Look again when: listings are loaded by map square

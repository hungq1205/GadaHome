# Decisions: Listing store

Add only. Newest at the bottom.

## 2026-12-30 Columns for facts you can filter on, the rest in one flexible field
Passed over: a column for everything, or everything flexible
Why: fast filters without a schema change for each new fact
Who: Claude chose it
Look again when: a flexible fact needs filtering

## 2026-12-30 Shared beds stored, not shown on the web
Passed over: show them as rooms
Why: they are not rooms
Who: Claude chose it
Look again when: the site gets a shared-bed filter

## 2026-12-30 A hidden price kept as written, price left empty
Passed over: guess the number
Why: a guess would look like a fact
Who: Claude chose it
Look again when: posters accept a rounded guess

## 2026-12-30 Poster name kept with the post
Passed over: drop it
Why: needed to reach the poster when there is no phone
Who: Claude chose it
Look again when: a removal request asks for it

## 2026-12-30 Listing number made from the source post
Passed over: numbers 1, 2, 3
Why: rebuilding the database keeps every link
Who: Claude chose it
Look again when: never, once links are shared

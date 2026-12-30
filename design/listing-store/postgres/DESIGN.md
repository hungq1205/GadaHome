# Listing store: postgres

## Approach

One `listings` table with a column for each fact people filter on, and one flexible field for the rest.

## Steps

Split the home into columns, phones and the rest. Make the number. Insert with the point. A repost moves the date forward and brings an expired listing back. Phone numbers are taken out of every text a visitor can see.

## Libraries, data, services and cost

`pg`, PostgreSQL 16 with PostGIS. Free. Tables are in `backend/migrations/`.

## Limits and makeshift parts

Not checked: whether the fields match what each post says.

## Decisions

### 2026-12-30 Columns for facts you can filter on, the rest in one flexible field
Passed over: a column for everything, or everything flexible
Why: fast filters without a schema change for each new fact
Who: Claude chose it
Look again when: a flexible fact needs filtering

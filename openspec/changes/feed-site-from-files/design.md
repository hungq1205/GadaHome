# Design

## Context
`listings` already holds a home per row. `web/src/search/places.js` holds sample places. The dashboard keeps posts in
files on the owner's computer and will write the two data files.

## Goals / Non-Goals
**Goals:** one shape for each of home and place; database code with tests; the site fed by files with no server.

**Non-Goals:** the site depending on the database; merging the same place from two maps; deleting what a newer file
leaves out; a fast map with thousands of places.

## Decisions
- **One check shared by all readers** (`backend/src/shared/feed.ts`), imported by the website too. Passed over: a second
  copy in `web/`, which would drift.
- **Static files, not a server route.** The site is published as static pages and must run with no database. Passed over:
  the backend reading the files, which needs the backend to run.
- **Edits of a place are a column on the place** (`by_hand`). Places are never deleted, only hidden, so nothing needs to
  outlive the row. Passed over: a separate table as for listings.
- **The file's map point is used as it is.** The dashboard already found or picked it. Passed over: locating again.
- **Only the five place kinds the site can draw.**

## Risks / Trade-offs
- A homes file on a public site gives every phone number at once -> kept out of the repository; the note says not to publish it.
- Thousands of places would slow the map -> not handled; measure when real map data exists.
- The same place from two maps shows twice -> hide one by hand.

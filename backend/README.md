# Gada backend

Status on 2026-12-30: **stage 1 is being built one module at a time, and nothing is reviewed yet.** The web app can read this backend (see ../web/README.md). Nothing is online.

## Run

    npm install                     # Node 22.18 or newer, PostgreSQL 16 with PostGIS
    export DATABASE_URL=postgres://USER:PASSWORD@127.0.0.1:5432/gada
    npm run migrate
    npm run import                  # reads the labelled posts in ../extractor and ../crawler, safe to repeat
                                    # those posts are not in Git: they hold names and phone numbers
    npm start                       # http://127.0.0.1:8400
    TEST_DATABASE_URL=... npm test  # use an empty database: the tests drop its tables

Install on a local disk, not inside the shared project folder. With Docker, this should give a suitable database (not tried yet):

    docker run -d -p 5432:5432 -e POSTGRES_USER=gada -e POSTGRES_PASSWORD=gada -e POSTGRES_DB=gada postgis/postgis:16-3.4

## Parts

| File | Job | Stand-in? |
| --- | --- | --- |
| migrations/001_init.sql | Tables. Columns are filled from the extractor's field names | |
| src/listing-store/postgres/ | The only code that writes listings | |
| src/importer/labelled-file/ | Loads labelled posts, joins exact reposts | Yes, until the scanner sends posts |
| src/locator/map-names/ | Address words to a map point | Yes, until a real geocoder |
| src/publish-rule/pin-and-contact/ | Shown or held for review | Yes, the full rule is stage 2 |
| src/listings-search/send-all/server.ts | GET /health, /search, /cards, /listings/:id. Contact only in the last | |
Each module is a folder with one folder for each version inside; other modules import only its index.ts. The design files are in ../design, and a test checks that the two match. `src/shared/` holds the database connection and migrations.

| src/listings-search/send-all/limit.ts | Request limit per visitor: details 40 a minute and 300 a day | Yes, counts are lost on restart |

## Result on the collected data

621 posts gave 608 rooms, houses and shared beds: 521 published, 87 held (no pin, or no phone and no link).
Pins of all 608: 528 on a street, building or area name, 24 at a district centre, 56 without a pin.
503 rooms and houses are published. Pin positions have not been checked on a map. All old photo links have expired.

## Settled on 30 December, and can still change while nothing is online

- A request limit, with details held tighter than the rest.
- Listing numbers are made from the source post, so rebuilding keeps links. A database made before this must be recreated.

## Choices made without asking, to settle in review

- A listing where only the district is known is published, with its pin at the district centre.
- A listing with no pin or no contact is held for review.
- District centres and radiuses in src/locator/map-names/districts.ts are approximate, typed by hand.
- Two posts are one home only when their words are identical.

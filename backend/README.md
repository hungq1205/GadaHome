# Gada backend

Status on 2026-12-30: **stage 1 is built. A fresh reviewer has checked the modules; the owner has not.** The web app can read this backend (see ../web/README.md). Nothing is online.

## Run

    npm install                     # Node 22.18 or newer, PostgreSQL 16 with PostGIS
    export DATABASE_URL=postgres://USER:PASSWORD@127.0.0.1:5432/gada
    npm run migrate
    npm run import                  # reads the labelled posts in ../extractor and ../crawler, safe to repeat
                                    # those posts are not in Git: they hold names and phone numbers
    npm run load:homes -- FILE      # a homes file, see ../docs/data-files.md; a newer file updates
    npm run load:places -- FILE     # a places file
    npm start                       # http://127.0.0.1:8400, and runs the daily expiry
    ADMIN_TOKEN=... npm start       # also serves the review page at /review (16 characters or more, keep it secret)
    TEST_DATABASE_URL=... npm test  # use an empty database: the tests drop its tables

Install on a local disk, not inside the shared project folder. With Docker, this should give a suitable database (not tried yet):

    docker run -d -p 5432:5432 -e POSTGRES_USER=gada -e POSTGRES_PASSWORD=gada -e POSTGRES_DB=gada postgis/postgis:16-3.4

## Parts

`src/modules/` has one folder for each business area: `listings`, `intake`, `locator`, `moderation`, `places` and `posting`. Other code imports only a module's `index.ts`. `src/shared/` holds the database connection, the migrations, the request limit and the job runner. `src/main.ts` puts them together. What each one does is in [../openspec/specs/backend](../openspec/specs/backend), and tests check that modules and specs match.

## Result on the collected data

621 posts gave 608 rooms, houses and shared beds: 521 published, 87 held (no pin, or no phone and no link).
Pins of all 608: 528 on a street, building or area name, 24 at a district centre, 56 without a pin.
503 rooms and houses are published. Pin positions have not been checked on a map. All old photo links have expired.

The choices made, and what was passed over, are in [../docs](../docs), at the end of each note.

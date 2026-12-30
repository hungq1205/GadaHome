# GadaHome: the system

A Hanoi map of homes to rent, fed by posts from Facebook groups and later other apps. **Online today: the web app with sample listings, on GitHub Pages. The backend is not online.**

## Principles

For the person using it: look first, sign in only to post or comment. Nobody waits on an action. The most useful thing shows first, and what is on screen stays. Nothing typed is lost, and mistakes can be undone. Be honest about what is uncertain (approximate pins, unclear prices, age of a listing). Design for the phone first.

For building it: one module, one job, one writer for each kind of data. Make a part swappable only where it will really change. Keep the original post. Running a step twice does no harm. In doubt, a person decides. Stay simple until a measurement says otherwise. Share no more personal data than the task needs.

When two clash: correct and safe data, then a fast feel, then easy to run, then more features.

## Parts

| Folder | What it is |
| --- | --- |
| `web/` | The site (React, Leaflet) |
| `backend/` | API and jobs (TypeScript, Fastify, PostgreSQL with PostGIS) |
| `crawler/` | Collects posts |
| `extractor/` | Reads a post into fields |

## Modules

| Module | Job | Now |
| --- | --- | --- |
| Listing store | Only writer of listings | built, in part |
| Locator | Address words to a map point | built |
| Publish rule | Shown or held for review | stand-in |
| Listings search | Search, cards, details with contact | built |
| Pin placer | How pins are drawn and merged | built (web) |
| Sentence search | A sentence into filters | simple rules (web) |
| Saved | Saved listings | lasts until the page closes (web) |
| Photos | Photo links | links stored |
| Runner, Expiry, Review, Reports and removal | Jobs, hiding old ones, your approval, takedowns | not built, next |
| Places | Places near a home | sample data |
| Scanner, Extractor | Collect and read posts | scripts, not connected |
| Intake checks, Duplicate finder | Filter posts, spot reposts | only exact reposts are joined |
| Accounts, Posting, Comments | Sign in, own listings, comments | not built |

The importer (`backend/src/importer/`) is a stand-in that loads labelled posts until the Scanner sends them.

## Who may use whom

The web talks only to Listings search. The importer uses Locator, Publish rule and Listing store. Only Listing store writes listings. All may use `backend/src/shared/`.

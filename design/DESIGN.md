# GadaHome: the system

A Hanoi map of homes to rent, fed by posts from Facebook groups and later other apps. **Online today: the web app with sample listings, on GitHub Pages. The backend is not online.**

## Principles

For the person using it: look first, sign in only to post or comment. Nobody waits on an action. The most useful thing shows first, and what is on screen stays. Nothing typed is lost, and mistakes can be undone. Be honest about what is uncertain (approximate pins, unclear prices, age of a listing). Design for the phone first.

For building it: one module, one job, one writer for each kind of data. Make a part swappable only where it will really change. Keep the original post. Running a step twice does no harm. In doubt, a person decides. Stay simple until a measurement says otherwise. Share no more personal data than the task needs.

When two clash: correct and safe data, then a fast feel, then easy to run, then more features.

## Module map

| Module | Code | Job | Now |
| --- | --- | --- | --- |
| listing-store | backend | Only writer of listings | built, in part |
| locator | backend | Address words to a map point | built |
| publish-rule | backend | Shown or held for review | makeshift |
| listings-search | backend | Search, cards, details with contact | built |
| importer | backend | Loads labelled posts | makeshift |
| pin-placer | web | Which pins the map shows | built |
| sentence-search | web | A sentence into filters | built, simple rules |
| saved | web | Saved listings | built, on the device |
| web | web | The screens | built |
| pipeline | backend | The order of the steps for a post | built |
| photos | backend | Photo links that still work | built, links only |
| runner | backend | Background jobs | built |
| expiry | backend | Hides listings not seen for 30 days | built |
| reports | backend | Reports, takedowns, blocked numbers | built |
| review | backend | The owner's approval page | built |
| Places | | Places near a home | sample data |
| Scanner, Extractor | | Collect and read posts | scripts, not connected |
| Intake checks, Duplicate finder | | Filter posts, spot reposts | only exact reposts are joined |
| Accounts, Posting, Comments | | Sign in, own listings, comments | not built |

Code lives in `backend/src/<module>/` or `web/src/<module>/`. `crawler/` collects posts and `extractor/` reads them.

## Connections

The web talks only to the one server: listings-search creates it, and reports and review add their addresses in the start file.

The importer hands each post to the pipeline, which calls locator, publish-rule, listing-store, photos and reports. Only listing-store writes listings. The runner runs expiry once a day. Everything in the backend may use `shared`. A module is used only through its `index` file.

## Decisions

### 2026-12-30 PostgreSQL with PostGIS
Passed over: a search engine like Elasticsearch
Why: filters and map queries in one place, and one person can run it
Who: Claude proposed it in design, not objected to
Look again when: word search or load outgrows it

### 2026-12-30 One backend in TypeScript with Fastify, split into modules, plain REST
Passed over: Rust, separate services, other API styles
Why: reuses the JavaScript already there; speed is not the limit at this size
Who: Claude proposed it in design, not objected to
Look again when: a measurement shows the server is the slow part

### 2026-12-30 Photos are links for now
Passed over: copying the image files
Why: simplest to start
Who: the owner chose it
Look again when: dead Facebook links hurt

### 2026-12-30 No viewing requests; show the contact, or the poster when there is none
Passed over: booking a visit in the app
Why: simplest to start
Who: the owner chose it
Look again when: visitors ask for it

### 2026-12-30 Look without signing in; sign in only to post or comment
Passed over: sign-in first
Why: nobody should wait to look
Who: the owner chose it
Look again when: abuse needs it

### 2026-12-30 A source can be any app, not only Facebook
Passed over: a Facebook-only model
Why: other apps may come
Who: the owner chose it
Look again when: never

### 2026-12-30 Still assumed: Google sign-in, Photon then Goong for addresses, one rented server
Passed over: not decided yet
Why: placeholders from design. Ask before building on any of them
Who: assumed, not confirmed
Look again when: any of them is needed

### 2026-12-30 Place data from OpenStreetMap first, then the owner's own data on top
Passed over: only one of the two
Why: full coverage at once, own data fills gaps; some duplicates to clean up
Who: the owner chose it
Look again when: Places is built

### 2026-12-30 Code and design files go in the existing public GadaHome repository
Passed over: a new private repository
Why: one place, and it already deploys the site; so nothing with names, phone numbers or secrets may be committed
Who: the owner chose it
Look again when: private data must be versioned

### 2026-12-30 The repository mirrors the project folder, with the web app in web/
Passed over: leaving the web app at the top of the repository
Why: the two stay the same shape; the Pages workflow builds from web/
Who: Claude chose it, on a branch for the owner to look at
Look again when: the site is hosted elsewhere

### 2026-12-30 Server reachable only from this computer unless HOST is set
Passed over: open to the network
Why: nothing should be public by accident
Who: Claude chose it
Look again when: hosting is chosen

### 2026-12-30 Design files in design/, apart from the code: MODULE.md for each module, DESIGN.md for each version, decisions inside them
Passed over: files beside the code; separate decision files; one report per module
Why: the promise, the inside and the reasons each have one place
Who: the owner chose it
Look again when: the two trees drift apart often

### 2026-12-30 Boundaries are tested, a fresh reviewer checks each module, and each stage ends with a cleanup
Passed over: a short note of intent for each feature, one command for all checks, an AI review on each pull request
Why: keeps modules apart and the files true as the code grows; each module takes a bit longer
Who: the owner chose it
Look again when: the reviews stop finding anything

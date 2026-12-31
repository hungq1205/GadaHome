# GadaHome: the system

## What is it?

| At a glance |  |
| --- | --- |
| Job | A Hanoi map of homes to rent, fed by posts from Facebook groups and later other apps |
| ID | SYS |
| Online today | the web app with sample listings, on GitHub Pages |
| Not online | the backend |
| Used by | people looking to rent; the owner reviews |

## How does it flow?

```mermaid
flowchart LR
  posts[/posts/] --> intake[Intake] --> listings[(Listings)] --> web[Web app] --> people[/renter/]
  intake --> loc[Locator]
  web -- report --> mod[Moderation] --> listings
  mod --> loc
  intake -- blocked number? --> mod
  intake -. not sure: held .-> mod
  classDef fail fill:#fdecea,stroke:#c0392b,color:#7a1f16
```

**Goes in:** collected and labelled posts. **Comes out:** listings on a map, with a way to reach someone.

The web talks only to one server: Listings creates it, and Moderation adds its addresses in the start-up file. A module is used only through its `index` file. Shared code is for everyone.

**Example** (made-up): a post offering a room on a known street with a phone number becomes a pin; one with no usable address waits for the owner.

## What must be true?

When two rules clash: correct and safe data comes first, then a fast feel, then easy to run, then more features. Also: one module has one job, a part is made swappable only where it will really change, and things stay simple until a measurement says otherwise.

✅ tested · 🟡 not tested, or only in part · ❌ not met yet.

| Rule | Must | Done by | Checked by | Why | Status |
| --- | --- | --- | --- | --- | --- |
| SYS-R1 | All backend code is in a module or in shared code, with design files that match it | all | SYS-T1 (folders, file names and Usage only) | SYS-D15 | 🟡 |
| SYS-R2 | A module is used only through its `index` file and uses only modules or shared code | all | SYS-T2 | SYS-D13 | ✅ |
| SYS-R3 | Modules never depend on each other in a circle | all | SYS-T3 | SYS-D13 | ✅ |
| SYS-R4 | Each kind of data has one module that writes it | all | SYS-T7 | — | ✅ |
| SYS-R5 | Keep the original post | Intake | PIPE-T1 | — | ✅ |
| SYS-R6 | Running a step twice does no harm | Intake, shared runner | IMP-T1, RUN-T1 | — | ✅ |
| SYS-R7 | In doubt, a person decides | Listings, Moderation | PUB-T1, REP-T1 | — | ✅ |
| SYS-R8 | Look first; sign in only to post or comment | web | — | SYS-D5 | 🟡 |
| SYS-R9 | Nobody waits on an action; the most useful thing shows first and stays | web | — | — | 🟡 |
| SYS-R10 | Nothing typed is lost, and mistakes can be undone | web, Moderation | REP-T3 (undoing a block) | — | 🟡 |
| SYS-R11 | Be honest about what is uncertain: approximate pins, unclear prices, age of a listing | web, locator | — | — | 🟡 |
| SYS-R12 | Design for the phone first | web | — | — | 🟡 |
| SYS-R13 | Share no more personal data than the task needs | Listings | SRCH-T1 | — | ✅ |
| SYS-R14 | Nothing is public by accident: the server listens only on this computer unless told otherwise | the start-up file | SYS-T8 | SYS-D10 | ✅ |

## What is it made of?

The backend is one program made of business modules, with shared code beside them.

| Module | Job | Its parts | Writes |
| --- | --- | --- | --- |
| [Listings](backend/modules/listings/MODULE.md) | keeps, shows and ages homes | store, search, photos, expiry, publish rule | `listings`, `overrides`, `media` |
| [Intake](backend/modules/intake/MODULE.md) | gets a post in | importer (makeshift), pipeline | `raw_posts`, `extractions`, `listing_sources` |
| [Locator](backend/modules/locator/MODULE.md) | address words to a map point | map-names | — |
| [Moderation](backend/modules/moderation/MODULE.md) | reports and the owner's page | reports, review | `reports`, `blocked_phones` |
| [Shared](backend/shared/MODULE.md) (not a module) | database connection, migrations, limits, background jobs | connection, runner | `migrations`, `jobs` |
| [Web app](web/MODULE.md) | the screens | built | — |
| [Pin placer](web/pin-placer/MODULE.md) | which pins the map shows | built | — |
| [Sentence search](web/sentence-search/MODULE.md) | a sentence into filters | built, simple rules | — |
| [Saved](web/saved/MODULE.md) | marked listings | built, on the device | the browser's storage |

| Not built yet | Now |
| --- | --- |
| Places near a home | sample data |
| Scanner, Extractor | scripts, not connected |
| Intake checks, Duplicate finder | only exact reposts are joined |
| Accounts, Posting, Comments | nothing |

Code lives in `backend/src/modules/<module>/`, `backend/src/shared/` and `web/src/<module>/`; `backend/src/main.ts` puts the backend together. `design/backend/` and `design/web/` mirror them. `crawler/` collects posts and `extractor/` reads them.

## Why this way?

### SYS-D1 PostgreSQL with PostGIS

|  |  |
| --- | --- |
| Date | 2026-12-30 |
| Situation | Listings need filters and map queries. The owner asked why not a search engine like Elasticsearch. |
| Chosen | PostgreSQL with PostGIS: filters and map queries in one place, and one person can run it |
| Evidence | none recorded |
| Cost to us | searching by words is weaker |
| Who | Claude proposed it in design, not objected to |
| Look again when | word search or load outgrows it |

| Option | For | Against |
| --- | --- | --- |
| PostgreSQL with PostGIS | filters and map queries in one place, and one person can run it | searching by words is weaker |
| A search engine like Elasticsearch | not recorded | not recorded |

### SYS-D2 One backend in TypeScript with Fastify, split into modules, plain REST

|  |  |
| --- | --- |
| Date | 2026-12-30 |
| Situation | The owner asked about Rust and other API styles for speed. |
| Chosen | TypeScript, one server, REST: reuses the JavaScript already there; speed is not the limit at this size |
| Evidence | none recorded |
| Cost to us | less raw speed |
| Who | Claude proposed it in design, not objected to |
| Look again when | a measurement shows the server is the slow part |

| Option | For | Against |
| --- | --- | --- |
| TypeScript, one server, REST | reuses the JavaScript already there; speed is not the limit at this size | less raw speed |
| Rust, separate services, other API styles | not recorded | not recorded |

### SYS-D3 Photos are links for now

|  |  |
| --- | --- |
| Date | 2026-12-30 |
| Situation | Posts carry picture links. |
| Chosen | Links: simplest to start |
| Evidence | none recorded |
| Cost to us | links die after some weeks |
| Who | the owner |
| Look again when | dead Facebook links hurt |

| Option | For | Against |
| --- | --- | --- |
| Links | simplest to start | links die after some weeks |
| Copying the image files | not recorded | not recorded |

### SYS-D4 No viewing requests; show the contact, or the poster when there is none

|  |  |
| --- | --- |
| Date | 2026-12-30 |
| Situation | The owner was asked how a renter reaches someone. |
| Chosen | Show the contact: simplest to start |
| Evidence | none recorded |
| Cost to us | no booking inside the app |
| Who | the owner |
| Look again when | visitors ask for it |

| Option | For | Against |
| --- | --- | --- |
| Show the contact | simplest to start | no booking inside the app |
| Booking a visit in the app | not recorded | not recorded |

### SYS-D5 Look without signing in; sign in only to post or comment

|  |  |
| --- | --- |
| Date | 2026-12-30 |
| Situation | Guest use and accounts were both on the table. |
| Chosen | Guests may look: nobody should wait to look |
| Evidence | none recorded |
| Cost to us | abuse is harder to stop |
| Who | the owner |
| Look again when | abuse needs it |

| Option | For | Against |
| --- | --- | --- |
| Guests may look | nobody should wait to look | abuse is harder to stop |
| Sign-in first | not recorded | not recorded |

### SYS-D6 A source can be any app, not only Facebook

|  |  |
| --- | --- |
| Date | 2026-12-30 |
| Situation | Posts come from Facebook groups today. |
| Chosen | Any app: other apps may come |
| Evidence | none recorded |
| Cost to us | a slightly wider data model |
| Who | the owner |
| Look again when | never |

| Option | For | Against |
| --- | --- | --- |
| Any app | other apps may come | a slightly wider data model |
| A Facebook-only model | not recorded | not recorded |

### SYS-D7 Still assumed: Google sign-in, Photon then Goong for addresses, one rented server

|  |  |
| --- | --- |
| Date | 2026-12-30 |
| Situation | Placeholders from design. Ask before building on any of them. |
| Chosen | Keep as placeholders: not decided yet |
| Evidence | none recorded |
| Cost to us | none until something is built on them |
| Who | assumed, not confirmed |
| Look again when | any of them is needed |

| Option | For | Against |
| --- | --- | --- |
| Keep as placeholders | not decided yet | none until something is built on them |
| Decide now | not recorded | not recorded |

### SYS-D8 Place data from OpenStreetMap first, then the owner's own data on top

|  |  |
| --- | --- |
| Date | 2026-12-30 |
| Situation | Gyms, cafes, schools, markets and bus stations near a room need a source. |
| Chosen | Both: full coverage at once, own data fills gaps |
| Evidence | none recorded |
| Cost to us | some duplicates to clean up |
| Who | the owner |
| Look again when | Places is built |

| Option | For | Against |
| --- | --- | --- |
| Both | full coverage at once, own data fills gaps | some duplicates to clean up |
| Only one of the two | not recorded | not recorded |

### SYS-D9 Code and design files go in the existing public GadaHome repository

|  |  |
| --- | --- |
| Date | 2026-12-30 |
| Situation | The history of code and baselines needs a home. |
| Chosen | The public repository: one place, and it already deploys the site |
| Evidence | none recorded |
| Cost to us | nothing with names, phone numbers or secrets may be committed |
| Who | the owner |
| Look again when | private data must be versioned |

| Option | For | Against |
| --- | --- | --- |
| The public repository | one place, and it already deploys the site | nothing with names, phone numbers or secrets may be committed |
| A new private repository | not recorded | not recorded |

### SYS-D10 Server reachable only from this computer unless HOST is set

|  |  |
| --- | --- |
| Date | 2026-12-30 |
| Situation | The backend is not ready to be public. |
| Chosen | This computer only: nothing should be public by accident |
| Evidence | none recorded |
| Cost to us | going online needs a setting |
| Who | Claude |
| Look again when | hosting is chosen |

| Option | For | Against |
| --- | --- | --- |
| This computer only | nothing should be public by accident | going online needs a setting |
| Open to the network | not recorded | not recorded |

### SYS-D11 The repository mirrors the project folder, with the web app in web/

|  |  |
| --- | --- |
| Date | 2026-12-30 |
| Situation | The web app was at the top of the repository. |
| Chosen | Mirror the folder: the two stay the same shape; the Pages workflow builds from web/ |
| Evidence | none recorded |
| Cost to us | the workflow had to change |
| Who | Claude |
| Look again when | the site is hosted elsewhere |

| Option | For | Against |
| --- | --- | --- |
| Mirror the folder | the two stay the same shape; the Pages workflow builds from web/ | the workflow had to change |
| Leave the web app at the top | not recorded | not recorded |

### SYS-D12 Design files in design/, apart from the code

|  |  |
| --- | --- |
| Date | 2026-12-30 |
| Situation | The owner asked for a baseline and decisions for the system, each module and each version. |
| Chosen | design/ with MODULE.md and DESIGN.md: the promise, the inside and the reasons each have one place |
| Evidence | none recorded |
| Cost to us | two trees to keep in step |
| Who | the owner |
| Look again when | the two trees drift apart often |

| Option | For | Against |
| --- | --- | --- |
| design/ with MODULE.md and DESIGN.md | the promise, the inside and the reasons each have one place | two trees to keep in step |
| Files beside the code; separate decision files; one report per module | not recorded | not recorded |

### SYS-D13 Boundaries are tested, a fresh reviewer checks each module, and each stage ends with a cleanup

|  |  |
| --- | --- |
| Date | 2026-12-30 |
| Situation | The owner asked how to keep the code under control when building with AI. |
| Chosen | These three: keeps modules apart and the files true as the code grows |
| Evidence | none recorded |
| Cost to us | each module takes a bit longer |
| Who | the owner |
| Look again when | the reviews stop finding anything |

| Option | For | Against |
| --- | --- | --- |
| These three | keeps modules apart and the files true as the code grows | each module takes a bit longer |
| A note of intent for each feature, one command for all checks, an AI review on each pull request | not recorded | not recorded |

### SYS-D14 Every design file answers the same five questions, with IDs

|  |  |
| --- | --- |
| Date | 2026-12-30 |
| Situation | The owner found the files hard to read and short on reasons. |
| Chosen | One shape with IDs: learn it once and read any file; rules link to code, tests and decisions |
| Evidence | none recorded |
| Cost to us | more upkeep for each change |
| Who | the owner |
| Look again when | the files are not being read or kept up |

| Option | For | Against |
| --- | --- | --- |
| One shape with IDs | learn it once and read any file; rules link to code, tests and decisions | more upkeep for each change |
| A different kind of visual for each thing | not recorded | not recorded |

### SYS-D15 The backend is business modules under modules/, with shared code beside them

|  |  |
| --- | --- |
| Date | 2026-12-31 |
| Situation | The owner asked what the codebase would be as a modular monolith. It had eleven small modules, one for each job. |
| Chosen | `src/modules/` with Listings, Intake, Locator and Moderation, and `src/shared/`, with design files to match: the usual layout, and fewer folders to find your way in |
| Evidence | none recorded |
| Cost to us | modules are bigger, and swapping one step means changing a file, not adding a version folder |
| Who | the owner |
| Look again when | a module grows hard to read, or a second version of one of its parts is wanted |

| Option | For | Against |
| --- | --- | --- |
| Four business modules under `modules/` | the usual layout, easy to find things, kept apart from shared code | one round of moving code and design files |
| Keep eleven small modules | any step is easy to swap | many folders and files for a small app |
| Four modules, each split into domain, application and infrastructure | suits complex rules and large teams | much extra code for one person |

This replaces the one module for each job, including the separate Pipeline module of PIPE-D1. A part gets a version folder only where a swap is expected; today that is the Locator and the web modules.


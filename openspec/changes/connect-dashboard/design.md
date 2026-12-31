# Design

## Context
See [proposal.md](proposal.md) for why. What the code does today:
- `publishStatus` in Listings is used both when a post comes in and when the owner approves. Adding the price there alone would stop the owner from approving a listing without one.
- Intake stops at a known post id (`ON CONFLICT ... DO NOTHING`), before it looks at the words. `raw_posts.last_seen_at` is there but is not written again.
- `raw_posts` keeps the group's name, not its number.
- The token check sits inside Moderation's `reviewRoutes`.

## Goals / Non-Goals
**Goals:** connect one page at a time, each with its own pull request, with the dashboard working after each. Order: Posts and Overview, Review, Configuration.

**Non-Goals:** being online, more than one owner, live updates while collecting.

## Decisions

### Places to export to share one interface
An exporter has a name, says if it is switched on and which formats it takes, and is given the posts. The window lists whatever exporters there are. Only the file one works now: it saves through the browser and sends nothing.

```mermaid
%%{init: {'theme': 'neutral'}}%%
flowchart LR
    posts[Posts shown] --> range[time range] --> exporter{exporter}
    exporter --> file[File: CSV or JSON]
    exporter -. later .-> middle[application in between] -.-> database[(GadaHome database)]
    exporter -. later .-> other[another platform]
```

Exporters get the posts themselves, not a finished file, because a database or a platform wants fields. Passed over: an export button for each place, which would repeat the time range and the filters each time.

A post counts for a time range if it was collected at least once in it. Passed over: the day it was posted, because the sample posts and many real ones do not have it.

### Who keeps what

```mermaid
%%{init: {'theme': 'neutral'}}%%
flowchart TB
    dashboard[Dashboard]
    configuration[Configuration]
    intake[Intake]
    moderation[Moderation]
    listings[Listings]
    locator[Locator]
    dashboard -->|HTTP| configuration
    dashboard -->|HTTP| intake
    dashboard -->|HTTP| moderation
    intake -.-> moderation
    intake -.-> listings
    intake -.-> locator
    moderation -.-> listings
    moderation -.-> locator
    listings -.-> locator
```

Configuration uses no other module, so there is no circle. Intake keeps the group's own number, and the dashboard joins it to the group's name and folder.

| Table | Writer | Holds |
| --- | --- | --- |
| `sightings` (new) | Intake | post, group number, time, new, updated or duplicate |
| `post_versions` (new) | Intake | the earlier words of an updated post and what was read from them |
| `raw_posts` (one more column) | Intake | the group's number |
| `listings` (one more column) | Listings | reviewed, yes or no |
| `groups`, `folders`, `accounts`, `collecting`, `visits` (new) | Configuration | as named; `collecting` is one row of settings |

Passed over: counting from `raw_posts` alone. It has one row for each post, so a post seen five times would count once.

### Real posts come from files while the database is off
The dashboard's own small server reads the collected posts and their readings from a folder outside the repository, and gives them only to a page of the same computer. Changes by hand are kept in the browser. Passed over: putting the posts in the build, because a copy of the build would carry names and phone numbers.

### Two rules instead of one
Listings gets a rule for publishing by itself (point, price, contact) and one for what the owner may publish (point, contact). Passed over: one rule with a flag, which hides which case is meant.

A contact stays in both rules. A post from Facebook always has its own link, so a missing phone number never holds it.

### Logins stay in a file on this computer
Configuration writes a login to the collector's own settings file, outside Git, and the database keeps only the account's name and state. Passed over: the database, encrypted or not, because a copy or a backup of it would then carry the logins.

### One token check, in shared code
The check moves from Moderation to `backend/src/shared/`, so Intake and Configuration use the same one and the same limit on wrong tries. Passed over: each module importing Moderation, which would make Configuration depend on it.

### The dashboard is served by the backend
The backend serves the built files at `/dashboard`. The page is built as separate files, not one, because the page may run only its own script files. The public site stays without owner code. Passed over: a screen in `web/`, which is published.

### An app of its own beside `web/`
It uses React 19, Vite 8 and Tailwind 4, and `web/` uses React 18 and Vite 5. Passed over: upgrading `web/` now, which would risk the public map for no gain there.

### Requests

| Request | Module | Gives or does |
| --- | --- | --- |
| `GET /owner/posts` | Intake | posts by status, groups and words, 50 at a time |
| `GET /owner/counts` | Intake | crawled, new, updated, duplicate for each group in a time range |
| `GET /owner/configuration` | Configuration | groups, folders, accounts without logins, settings |
| `POST /owner/configuration/...` | Configuration | changes to them |
| `GET /review/queue`, `POST /review/listings/:id` | Moderation | as today, with more fields and the reasons |

## Risks / Trade-offs
- More listings wait: in the labelled posts about 1 room in 6 gives no price. → The dashboard sorts them by reason, and the owner can publish without a price.
- An update can change a listing that is already shown. → What the owner typed always wins, and a listing that loses its price or point waits for review.
- The settings file can be copied by anyone who can read this computer. → It is outside Git, readable by the owner only, and no answer or log includes it.
- The sample data and the backend can drift apart while pages move one at a time. → Each step deletes the sample code it replaces.

## Migration Plan
Each step has one migration that only adds. To go back, start the earlier version; the added columns and tables do no harm. The old review page goes in the same step that connects Review, not before.

## Open Questions
- What takes the data in for the database: the backend itself or a small program of its own?

## Assumed, for the owner to confirm
- The owner may publish a listing without a price.
- An update changes a published listing by itself, unless the owner has set that field.
- Logins stay in a file on this computer.

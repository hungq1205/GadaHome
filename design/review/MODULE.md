# Review

## What is it?

| At a glance |  |
| --- | --- |
| Job | The owner's page to approve, correct or reject listings and answer reports |
| Not its job | Signing people in (Accounts, not built) |
| ID | REV |
| Used by | the owner |
| Code | `backend/src/review/` |

## How does it flow?

```mermaid
flowchart LR
  t[/secret token/] --> q[held, reported and removed listings] --> a[owner acts] --> r[/listing published, saved or hidden/]
  t -. wrong .-> e[/401, then 429/]:::fail
  a -. no point or contact .-> n[/409, says which/]:::fail
  classDef fail fill:#fdecea,stroke:#c0392b,color:#7a1f16
```

**Goes in and comes out**

| Request | Takes | Gives |
| --- | --- | --- |
| `GET /review` | nothing | the page, with no data in it |
| `GET /review/queue` | the token | `{ reported, held, hidden, waiting }`: listings with post text and contact |
| `POST /review/listings/:id` | the token; `action`: `save`, `approve`, `reject`, `keep`, `hide`, `block`; `edit` (may be left out): `address`, `district`, `price_from`, `price_to`, `area_m2`, `point` as `"lat, lon"` | `{ result }`: `published`, `saved`, `rejected`, or `settled` with `hidden` (how many); 400 `bad_point`, 404 `not_found`, 409 `needs_point` or `needs_contact` |

`reported` lists removal requests first; `hidden` holds the last 100 taken off, by hand or by a blocked number. A typed point is marked `building`. A corrected address is located again.

**Example** (made-up): `{"action":"approve","edit":{"point":"21.03, 105.78"}}` on a held listing with a phone answers `{"result":"published"}`.

## What must be true?

✅ tested · 🟡 not tested, or only in part · ❌ not met yet.

| Rule | Must | Done by | Checked by | Why | Status |
| --- | --- | --- | --- | --- | --- |
| REV-R1 | Be off unless the owner sets a token of 16 characters or more | REV-M1 | REV-T1 | REV-D1 | ✅ |
| REV-R2 | Give or change nothing without the token | REV-M1 | REV-T1 | — | ✅ |
| REV-R3 | After 10 wrong tokens in a minute or 100 in a day, make even the right one wait | REV-M2 | REV-T1 (the minute limit only) | — | 🟡 |
| REV-R4 | Never run anything found in a post | REV-M3 | REV-T1 (header only) | — | 🟡 |
| REV-R5 | Publish only what the Publish rule allows, and say what is missing | REV-M4 | REV-T2, REV-T3 | — | ✅ |
| REV-R6 | Keep corrections apart from what was read | Listing store | REV-T2 | — | ✅ |
| REV-R7 | Accept a typed point only inside Hanoi | REV-M4 | REV-T2 | — | ✅ |
| REV-R8 | Keep words the owner typed and did not save | `page.js` | — | — | 🟡 |
| REV-R9 | Warn before putting back a listing lifts a block on its number | `page.js` | — | — | 🟡 |
| REV-R10 | Never leave a listing pinned at its old place under a corrected address | — | — | — | ❌ |

**Not met yet**

| Rule | What happens now | How often | Smallest fix |
| --- | --- | --- | --- |
| REV-R10 | When the Locator cannot find a corrected address, the old point and match level stay | not measured | say so on the page and ask for a typed point |

**Limits:** at most 100 of each list at once. The pin is moved by address or by typing coordinates, not by dragging. The type of home cannot be changed. Online it needs HTTPS, or the token travels readable.

## What is it made of?

| Folder | Used | When | With the others |
| --- | --- | --- | --- |
| `admin-page` | yes | when `ADMIN_TOKEN` is set | the only version |

One level down: [admin-page](admin-page/DESIGN.md). It needs Listing store, Publish rule, Reports and removal, and the Locator for a corrected address.

## Why this way?

### REV-D1 One secret token, set by the owner

|  |  |
| --- | --- |
| Date | 2026-12-30 |
| Situation | Accounts is not built and there is one reviewer. |
| Chosen | A token: Accounts is not built and there is one reviewer |
| Evidence | none recorded |
| Cost to us | anyone holding the token can act as the owner |
| Who | Claude |
| Look again when | a second person reviews, or before the server is online |

| Option | For | Against |
| --- | --- | --- |
| A token | Accounts is not built and there is one reviewer | anyone holding the token can act as the owner |
| Sign-in with Google | not recorded | not recorded |

### REV-D2 The page is served by the backend

|  |  |
| --- | --- |
| Date | 2026-12-30 |
| Situation | The public web app is on GitHub Pages. |
| Chosen | Served by the backend: the public site stays without any owner code |
| Evidence | none recorded |
| Cost to us | it has its own plain look |
| Who | Claude |
| Look again when | the web gets accounts |

| Option | For | Against |
| --- | --- | --- |
| Served by the backend | the public site stays without any owner code | it has its own plain look |
| A screen in the public web app | not recorded | not recorded |

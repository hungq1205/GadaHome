# Moderation

## What is it?

| At a glance |  |
| --- | --- |
| Job | Takes what visitors say is wrong, and gives the owner a page to approve, correct, reject and take down |
| Not its job | Deciding by itself; signing people in (Accounts, not built) |
| ID | REP (reports and removal), REV (review) |
| Used by | the web app, the owner, Intake, the start-up file |
| Code | `backend/src/modules/moderation/` |

## How does it flow?

```mermaid
flowchart LR
  v[/visitor's report/] --> q[owner's queue] --> a[owner acts] --> l[/listing published, saved or hidden/]
  held[/held listings/] --> q
  v -. unknown, or too many .-> f[/404 or 429/]:::fail
  classDef fail fill:#fdecea,stroke:#c0392b,color:#7a1f16
```

### Reports and removal

```mermaid
flowchart LR
  v[/visitor's report/] --> k[keep it] --> o{owner answers}
  o -- keep --> a[/stays/]
  o -- hide --> h[/off the map/]
  o -- block --> b[/all with the number off, later posts hidden/]
  k -. unknown, or too many .-> f[/404 or 429/]:::fail
  classDef fail fill:#fdecea,stroke:#c0392b,color:#7a1f16
```

**Goes in and comes out**

| Call | Takes | Gives |
| --- | --- | --- |
| `POST /listings/:id/report` | `reason`: `rented`, `wrong`, `scam` or `remove`; `note` up to 300 characters, may be left out | 202 `{ ok: true }`; 400, 404 or 429 |
| `settle(db, id, action)` | `keep`, `hide` or `block` | `{ hidden }` how many, or `null` for no such listing |
| `isBlocked(db, phones)` | list of numbers | true or false |
| `unblock(db, phones)` | list of numbers | nothing; used by Review |

`keep`, `hide` and `block` all close the listing's open reports. Past 20 open reports for one reason the answer is still 202 and the report is dropped.

**Example** (made-up): `{"reason":"rented"}` for a shown listing answers 202 and the listing stays shown.

### Review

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

`reported` lists removal requests first; `hidden` holds the last 100 taken off, by hand or by a blocked number. A typed point is marked `building`. A corrected address is located again. If it cannot be found and no point is typed, the old pin is removed and the listing is held until it has one.

The page keeps the token only in the browser tab (`sessionStorage`). When a request is refused it says why, asks for the token again if that was the reason, and keeps typed words.

**Example** (made-up): `{"action":"approve","edit":{"point":"21.03, 105.78"}}` on a held listing with a phone answers `{"result":"published"}`.

## What must be true?

✅ tested · 🟡 not tested, or only in part · ❌ not met yet.

### Reports and removal

| Rule | Must | Done by | Checked by | Why | Status |
| --- | --- | --- | --- | --- | --- |
| REP-R1 | Change nothing a visitor sees because of a report alone | REP-M1 | REP-T1 | REP-D1 | ✅ |
| REP-R2 | Refuse an unknown reason with 400 and an unknown or hidden listing with 404 | REP-M1 | REP-T1 | — | ✅ |
| REP-R3 | Limit each visitor to 5 reports a minute and 20 a day | REP-M2 | — | — | 🟡 |
| REP-R4 | Never let reports of one kind crowd out a removal request | REP-M2 | REP-T2, REV-T3 | — | ✅ |
| REP-R5 | On block, hide every listing with the same numbers, and store later ones hidden | REP-M3 | REP-T3 | REP-D2 | ✅ |
| REP-R6 | Treat the same number written differently as one | REP-M3 | REP-T3 | REP-D3 | ✅ |
| REP-R7 | Lift the block when the owner puts the listing back | Review | REP-T3 | — | ✅ |
| REP-R8 | Be the only code that writes reports and blocked numbers | `reports.ts` | SYS-T7 | — | ✅ |
| REP-M1 | Add the report only for a published listing, and write nothing else | `reports.ts` | REP-T1 | — | ✅ |
| REP-M2 | At most 20 open reports for each reason on a listing | `reports.ts` | REP-T2 | — | ✅ |
| REP-M3 | Compare numbers as digits only, with a leading 84 written as 0 | `reports.ts` | REP-T3 | REP-D3 | ✅ |

**Limits:** removal hides a listing; the collected post, with its number, stays in the database. Erasing it is not built. A blocked poster whose post has no number is not caught.

### Review

| Rule | Must | Done by | Checked by | Why | Status |
| --- | --- | --- | --- | --- | --- |
| REV-R1 | Be off unless the owner sets a token of 16 characters or more | REV-M1 | REV-T1 | REV-D1 | ✅ |
| REV-R2 | Give or change nothing without the token | REV-M1 | REV-T1 | — | ✅ |
| REV-R3 | After 10 wrong tokens in a minute or 100 in a day, make even the right one wait | REV-M2 | REV-T1, REV-T5 | — | ✅ |
| REV-R4 | Never run anything found in a post | REV-M3 | REV-T1, REV-T6 | — | ✅ |
| REV-R5 | Publish only what the Publish rule allows, and say what is missing | REV-M4 | REV-T2, REV-T3 | — | ✅ |
| REV-R6 | Keep corrections apart from what was read | Listing store | REV-T2 | — | ✅ |
| REV-R7 | Accept a typed point only inside Hanoi | REV-M4 | REV-T2 | — | ✅ |
| REV-R8 | Keep words the owner typed and did not save | `page.js` | — | — | 🟡 |
| REV-R9 | Warn before putting back a listing lifts a block on its number | `page.js` | — | — | 🟡 |
| REV-R10 | Never leave a listing pinned at its old place under a corrected address | Review | REV-T4 | — | ✅ |
| REV-M1 | Do not add the addresses at all without a long enough token | `review.ts` | REV-T1 | — | ✅ |
| REV-M2 | Check the count of wrong tries before comparing, and compare in constant time | `review.ts` | REV-T1 | — | ✅ |
| REV-M3 | Put post text on the page with `textContent`; a content policy allows only the page's own script | `page.js`, `review.ts` | REV-T1, REV-T6 | — | ✅ |
| REV-M4 | On approve, ask the Publish rule; on a typed point, check the Hanoi box | `review.ts` | REV-T2 | — | ✅ |

**Limits:** at most 100 of each list at once. The pin is moved by address or by typing coordinates, not by dragging. The type of home cannot be changed. Online it needs HTTPS, or the token travels readable.

**Tried** in a test browser with made-up posts.

## What is it made of?

| File | What it holds | ID |
| --- | --- | --- |
| `reports.ts` | the report request, the owner's answers, blocked numbers | REP |
| `review.ts` | the owner's requests and the checks | REV |
| `page.html`, `page.js`, `page.css` | the owner's page, with no framework | REV |

`reports` and `blocked_phones` are written only by `reports.ts`.

It needs Listings, and the Locator for a corrected address.

## Why this way?

### REP-D1 The owner decides; "already rented" does not hide by itself

|  |  |
| --- | --- |
| Date | 2026-12-30 |
| Situation | The owner asked for an "already rented" button. |
| Chosen | The owner decides: anyone could empty the map with a button |
| Evidence | none recorded |
| Cost to us | a rented home stays until the owner answers |
| Who | Claude |
| Look again when | reports wait too long for the owner |

| Option | For | Against |
| --- | --- | --- |
| The owner decides | anyone could empty the map with a button | a rented home stays until the owner answers |
| Hide after one report, or after several | not recorded | not recorded |

### REP-D2 Blocking a number also hides its other listings

|  |  |
| --- | --- |
| Date | 2026-12-30 |
| Situation | One person can have several listings. |
| Chosen | Hide them all: a person asking to be removed means all of it; each can be put back |
| Evidence | none recorded |
| Cost to us | an agent's many listings go at once |
| Who | Claude |
| Look again when | agents with many listings get reported |

| Option | For | Against |
| --- | --- | --- |
| Hide them all | a person asking to be removed means all of it; each can be put back | an agent's many listings go at once |
| Hide only the reported one | not recorded | not recorded |

### REP-D3 Numbers are compared with spaces and +84 removed

|  |  |
| --- | --- |
| Date | 2026-12-30 |
| Situation | The same number is written many ways. |
| Chosen | Compare digits: the same number is written many ways |
| Evidence | none recorded |
| Cost to us | none known |
| Who | Claude |
| Look again when | never |

| Option | For | Against |
| --- | --- | --- |
| Compare digits | the same number is written many ways | none known |
| Compare as written | not recorded | not recorded |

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

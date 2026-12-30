# Review

Job: the owner's page to approve, correct or reject held listings and to answer reports.

## Takes and gives

`/review` is the page. `GET /review/queue` gives held, reported and removed listings with their post text and contact. `POST /review/listings/:id` takes save, approve, reject, keep, hide or block.

## When it fails

A wrong token gets 401, too many wrong ones 429. Approving a listing with no point or no contact gets 409 and says which.

## Rules every version follows

Off unless the owner sets a token of 16 characters or more. Every answer with data needs the token. An approval obeys the Publish rule. Hand changes are kept apart from what was read.

## Needs

Listing store, Publish rule, Reports and removal, and the Locator for a corrected address.

## Tests every version must pass

`backend/test/owner.test.ts`.

## Usage

| Folder | Used | When | With the others |
| --- | --- | --- | --- |
| `admin-page` | yes | when `ADMIN_TOKEN` is set | the only version |

## Decisions

### 2026-12-30 One secret token, set by the owner
Passed over: sign-in with Google
Why: Accounts is not built and there is one reviewer
Who: Claude chose it
Look again when: a second person reviews, or before the server is online

### 2026-12-30 The page is served by the backend
Passed over: a screen in the public web app
Why: the public site stays without any owner code
Who: Claude chose it
Look again when: the web gets accounts

# Reports and removal

Job: take what visitors say is wrong with a listing, and take listings down when the owner says so. It also keeps the numbers that asked to be removed.

## Takes and gives

`POST /listings/:id/report` takes a reason: rented, wrong, scam or remove, and an optional note of 300 characters. It answers 202. Gives the owner the open reports, and three answers: keep, hide, or hide and block the number.

## When it fails

An unknown or hidden listing gets 404, too many reports 429. The web says it was not sent and offers the buttons again.

## Rules every version follows

A report alone changes nothing that visitors see. Only this module writes reports and blocked numbers. A later post carrying a blocked number is stored hidden.

## Needs

Listing store.

## Tests every version must pass

`backend/test/owner.test.ts`.

## Usage

| Folder | Used | When | With the others |
| --- | --- | --- | --- |
| `owner-queue` | yes | every report | the only version |

## Decisions

### 2026-12-30 The owner decides; "already rented" does not hide by itself
Passed over: hide after one report, or after several
Why: anyone could empty the map with a button
Who: Claude chose it
Look again when: reports wait too long for the owner

### 2026-12-30 Blocking a number also hides its other listings
Passed over: hide only the reported one
Why: a person asking to be removed means all of it; each can be put back
Who: Claude chose it
Look again when: agents with many listings get reported

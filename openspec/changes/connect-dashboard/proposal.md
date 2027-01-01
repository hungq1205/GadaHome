# Connect the dashboard to the backend

## Order
On 2026-12-31 the owner put export first.

- **Now:** the dashboard exports posts to a file, and runs at port 3000 on the owner's computer without the backend.
- **Now, second round:** the owner sets a point by clicking a map instead of typing coordinates, and chooses in Configuration which version each module uses.
- **Later:** the GadaHome database is one of the places posts can be exported to, through an application in between that takes the data in. Another platform would be one more.
- **Paused:** everything below that reads from or writes to the database. The backend part of Posts and Overview is written on the branch `claude/connect-posts` and is not in use.

## Why
The owner's dashboard is in `dashboard/` and runs on made-up data. The backend already does part of what it shows, but it cannot list posts, it loses a changed post, and it does not know which groups and accounts are used.

## What Changes

| Module | Added | Changed | Removed |
| --- | --- | --- | --- |
| Configuration (new) | groups, folders, accounts, who reads which group, stop rules, schedule, the main switch, a record of each visit | | |
| Intake | a list of posts, counts of crawled, new, updated and duplicate posts, the group's number | a known post with changed words is kept as an update; today it is skipped | |
| Listings | a mark that a person has reviewed a listing | a listing with no price now waits for review | |
| Moderation | approving without a price, every field can be corrected, the rooms of one post together | the queue is shown in the dashboard | **BREAKING** the old page at `/review` |
| Locator | | | |
| Dashboard | its own spec, export | reads and writes through the backend instead of made-up data | the made-up data, once nothing uses it |

Not in this change: reading Facebook in this repository (a makeshift reader beside it does that, see docs/dashboard.md); looking up a group's name on Facebook; reading posts by itself (Extractor); more doubt checks; finding reworded duplicates; sign-in; the public map.

## Capabilities

### New Capabilities
- `backend/configuration`: which groups are read, by which account, when, and whether collecting is on
- `dashboard`: the owner's screens

### Modified Capabilities
- `backend/intake`: updates are kept, sightings are counted, posts can be listed
- `backend/listings`: a missing price holds a listing
- `backend/moderation`: a listing can be approved without a price, and corrected in full
- `architecture`: the dashboard has a spec too

## Impact
- Database: one new migration for each step. Nothing stored today is dropped.
- Exported files hold names and phone numbers once the posts are real. They are saved on the owner's computer and Git ignores them.
- Requests: new ones for the owner only, behind the token Moderation has now. Requests the public map uses do not change.
- The map: homes with no price that are shown today stay shown. Only posts taken after this change wait for review.
- `web/` and the public site do not change.

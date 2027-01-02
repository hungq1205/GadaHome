# Tasks

## 0. Export, before the rest

- [x] 0.1 One interface for the places to export to, with the file exporter on and the database one off; tests in `dashboard/src/export.test.ts` pass
- [x] 0.2 CSV and JSON, for all time or a time range; the tests read the CSV back and compare it with the posts
- [x] 0.3 The export window in Posts; tried in the browser at desktop and phone size
- [x] 0.4 Port 3000 on this computer only; tried in the browser with the backend and the database off
- [x] 0.5 Show and export the collected posts from files on this computer; tests in `dashboard/server/collected.test.ts` pass, and none of their names, numbers or texts is in the build
- [x] 0.6 Pick a point on a map, and a button that finds the address; tests in `dashboard/src/place.test.ts` pass, and it was tried in the browser
- [x] 0.7 Choose the version of each module in Configuration; tests pass, and switching was tried in the browser with a stand-in for the map engine
- [x] 0.9 A password in front of the page and the data before other devices can reach it; tests in `dashboard/server/serve.test.ts` pass, and it was tried over the network address
- [x] 0.8 Run the real map engine and compare its points with the map names on the 608 collected homes; 138 of 522 are over 1 km apart, so map names stays chosen until the owner has judged them
- [x] 0.10 Details for every error, in one shape for all modules; tests in `dashboard/server/collected.test.ts` pass
- [x] 0.11 A point set to not detected, and a post put back to its first reading; tests pass, and both were tried in the browser
- [x] 0.12 Pages that try the address search and the extractor; tried in the browser
- [x] 0.13 `docs/dashboard.md`, and a test that every dashboard requirement is tested or listed as not tested
- [x] 0.14 Settings and changes shared between devices; tests in `dashboard/server/state.test.ts` pass
- [x] 0.15 Start and stop for programs, the Playground name, and the map first on a phone; tests pass
- [x] 0.16 A trash for posts; tests for DSH-33 pass
- [x] 0.17 The Playground map fills the view with a tab for each version; tried in the browser
- [x] 0.18 Filter posts by time and delete all that match; tests for DSH-34 pass
- [x] 0.19 The most exact point there is, else the district; tests for DSH-35 pass, and well-known places were tried on the engine
- [x] 0.20 Choose the map data the engine reads; tests for DSH-36 pass
- [x] 0.21 Loading posts does not time out on a busy engine; tests for DSH-37 pass
- [x] 0.22 Collect on the schedule while the switch is on; tests for DSH-38 to DSH-41 pass; note updated
- [x] 0.23 Show the photos of new posts from their links; note updated
- [x] 0.24 List posts by posted time, newest first; tests for DSH-43 pass; note updated
- [x] 0.25 Placeholders in the list unless switched on; tests for DSH-44 pass; note updated
- [x] 0.26 Cross out missing photos; checked in the running app; note updated
- [x] 0.27 Chart by day shows posts not processed; tests for DSH-46 pass
- [x] 0.28 Mark a refused account and check it on demand; tests for DSH-47 and DSH-48 pass; note updated
- [x] 0.29 Listings chart by day or by hour; tests for DSH-49 pass
- [x] 0.30 Show whether collecting runs, overall and per account; tests for DSH-50 pass
- [x] 0.31 Refresh button on every page; checked in the running app; note updated
- [x] 0.32 Time limit per account, longest unread first; tests for DSH-52 pass
- [x] 0.33 The page looks for new posts every 15 seconds; checked in the running app; note updated
- [x] 0.34 Switching off an account or group ends its reading at once; tests for DSH-54 pass
- [x] 0.35 A gap between visits, none by default; tests for DSH-55 pass
- [x] 0.36 The overall status speaks only for the accounts switched on; tests for DSH-57 pass
- [x] 0.37 A Log page: starts, stops, why each group ended, errors; tests for DSH-58 pass; checked in the running app
- [x] 0.38 The log folds by visit, with posts per account and group; checked in the running app
- [x] 0.39 The log shows less text, and rows can be ticked and deleted; tests for DSH-59 pass; checked in the running app
- [x] 0.40 The labels of newly crawled posts are shown, and unsure ones ask for review; tests for DSH-60 and DSH-61 pass; checked with the real labels file
- [x] 0.41 A post's details show every agreed field, also of a post with no home; tests for DSH-62 pass; checked with the real labels file
- [x] 0.42 Export has its own tab, which writes the files the website will read; tests for DSH-63 pass; checked in the running app
- [x] 0.43 Posts has a Filter button with the website's filters and the new label fields; tests for DSH-64 pass; checked in the running app
- [x] 0.44 The Map tab reads, shows and corrects nearby places, and Export writes places.json; tests for DSH-65 and DSH-66 pass; checked in the running app
- [x] 0.45 The owner's list is a source of the Map tab, with pharmacies, and finds points for homes (`geocoder/`); tests for DSH-67 and DSH-68 pass; checked in the running app
- [x] 0.46 The typed search forgives spelling and offers ranked suggestions (DSH-69)
- [x] 0.47 The typed search counts address words with name words and marks what matched (DSH-69)
- [x] 0.48 Numbered addresses are placed by their parts, with the map's alleys and hidden digits (DSH-70)
- [x] 0.49 Google Maps' answers place the addresses asked, and misses against them are fixed (DSH-71)
- [x] 0.50 With Google's answers for all 2,307 addresses: a whole street is pinned half way between its ends, a name alone lands on its place, and a number with nothing near it takes its alley (LOC-23, DSH-70, DSH-72)
- [x] 0.51 The Playground lists the chosen result first, and each other says why it lost (DSH-29)
- [x] 0.52 An alley without its street is matched to nothing and named nowhere, and corrected labels are read (DSH-73, DSH-74, DSH-75)

Groups 1 to 5 are paused until the owner asks for them. 1.1, 1.2 and 2.1 to 2.3 are written on the branch `claude/connect-posts`; its specs and notes are not updated yet.

## 1. Shared ground

- [ ] 1.1 Move the token check to shared code and use it in Moderation; the tests of MOD-08 to MOD-10 pass unchanged
- [ ] 1.2 Split the publish rule in two and hold listings with no price; tests for LIS-11, LIS-12, LIS-13, LIS-44 and MOD-29 pass
- [ ] 1.3 Add `dashboard` to the architecture test, with its spec and `docs/dashboard.md`; the test of ARC-02 passes

## 2. Posts and Overview

- [ ] 2.1 Migration for `sightings`, `post_versions` and the group's number; it runs twice without a change
- [ ] 2.2 Record every sighting and keep updates; tests for INT-06 and INT-12 to INT-15 pass
- [ ] 2.3 List posts and give counts; tests for INT-16 and INT-17 pass, with and without the token
- [ ] 2.4 Connect Posts and Overview, and delete the sample code they used; tried in the running app with made-up posts
- [ ] 2.5 Update `docs/backend/intake.md` and `docs/architecture.md`; the architecture tests pass

## 3. Review

- [ ] 3.1 Migration for the reviewed mark; tests for LIS-43 pass
- [ ] 3.2 Correct every field, give reasons, keep rooms of one post together, take a decision back; tests for MOD-30 to MOD-33 pass
- [ ] 3.3 Connect Review and serve the dashboard at `/dashboard`; tried at desktop and phone size
- [ ] 3.4 Delete `page.html`, `page.js` and `page.css`; `/review` leads to the dashboard and the test of MOD-08 passes
- [ ] 3.5 Update `docs/backend/moderation.md` and `docs/backend/listings.md`; the architecture tests pass

## 4. Configuration

- [ ] 4.1 Module, migration and requests for groups and folders; tests for CON-01 to CON-05 and CON-10 pass
- [ ] 4.2 Accounts with their logins in the local file; tests for CON-06 to CON-09 pass, and one searches the database and the log for a made-up login
- [ ] 4.3 Settings, the switch and visits; tests for CON-11 to CON-14 pass
- [ ] 4.4 Connect the Configuration page and delete the rest of the sample data; tried in the running app
- [ ] 4.5 Write `docs/backend/configuration.md` and update `docs/architecture.md`; the architecture tests pass

## 5. Together

- [ ] 5.1 Take a made-up post from import to Review to the map in the running app, then import it again with a new price; the counts, the old price and the map are right

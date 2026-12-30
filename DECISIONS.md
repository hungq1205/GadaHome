# Decisions for the whole system

Add only. Newest at the bottom.

## 2026-12-30 PostgreSQL with PostGIS
Passed over: a search engine like Elasticsearch.
Why: filters and map queries in one place, and one person can run it.
Who: Claude proposed it in design, not objected to.
Look again when: word search or load outgrows it.

## 2026-12-30 One backend in TypeScript with Fastify, split into modules, plain REST
Passed over: Rust, separate services, other API styles.
Why: reuses the JavaScript already there. Speed is not the limit at this size.
Who: Claude proposed it in design, not objected to.
Look again when: a measurement shows the server is the slow part.

## 2026-12-30 Photos are links for now
Passed over: copying the image files.
Who: the owner chose it.
Look again when: dead Facebook links hurt. They do expire.

## 2026-12-30 No viewing requests; show the contact, or the poster when there is none
Passed over: booking a visit in the app.
Who: the owner chose it.

## 2026-12-30 Look without signing in; sign in only to post or comment
Passed over: sign-in first.
Who: the owner chose it.

## 2026-12-30 A source can be any app, not only Facebook
Passed over: a Facebook-only model.
Who: the owner chose it.

## 2026-12-30 Still assumed: Google sign-in, Photon then Goong for addresses, one rented server
Who: assumed, not confirmed. Ask before building on any of them.

## 2026-12-30 Place data: OpenStreetMap first, then the owner's own data on top
Passed over: only one of the two.
Why: full coverage at once, own data fills gaps. Some duplicates to clean up.
Who: the owner chose it.

## 2026-12-30 History in a private GitHub repository, without collected data
Passed over: no history in the shared folder only.
Why: an old baseline can be brought back, and there is an online backup. Posts hold names and phone numbers.
Who: the owner chose it. The repository is not created yet.

## 2026-12-30 Baselines: DESIGN.md and DECISIONS.md at each level, rules in GUIDE.md
Passed over: a separate report tab for each module.
Why: the design and its reasons sit next to the code and are written once.
Who: the owner asked for baselines with decisions beside them; Claude chose the layout.

## 2026-12-30 Code and baselines go in the existing public GadaHome repository
Passed over: a new private repository.
Why: one place, and it already deploys the site. So nothing with names, phone numbers or secrets may be committed.
Who: the owner chose it.
Replaces: "History in a private GitHub repository".

## 2026-12-30 The repository mirrors the project folder, with the web app in web/
Passed over: leaving the web app at the top of the repository.
Why: the two stay the same shape, and baselines sit next to their code. The Pages workflow builds from web/.
Who: Claude chose it, on a branch for the owner to look at before it reaches main.

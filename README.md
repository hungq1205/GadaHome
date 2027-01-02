# GadaHome

A Hanoi map of homes to rent, fed by posts from Facebook groups. The site is at https://hungq1205.github.io/GadaHome/ and still shows sample listings.

- [openspec/specs/](openspec/specs/): what each module does, in [OpenSpec](https://github.com/Fission-AI/OpenSpec/) format.
- [docs/architecture.md](docs/architecture.md): the system, its modules and past decisions. `docs/` has a note for each spec.
- `dashboard/` the owner's screens, still on made-up data.
- `web/` the site, `backend/` the API, `crawler/` collects posts, `extractor/` reads them, `fleet/` runs jobs on several computers ([docs/fleet.md](docs/fleet.md)).

This repository is public. Collected posts, labels and anything with names or phone numbers are never committed: `.gitignore` lists what may be.

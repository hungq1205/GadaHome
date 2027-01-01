# Proposal

## Why
The website shows samples unless a backend with a database runs. The owner wants collected homes and nearby places on
the site now, through JSON files, and the database code for the same data written and tested for later.

## What Changes
- The shape of a home and of a nearby place, and one check that the website, the loaders and the export share.
- A home gains private kitchen, parking fee, contract length, lease takeover and short stay.
- A new `places` module: load, change by hand, hide, and `GET /places`.
- A homes file can be loaded into the database, and loading a newer one updates.
- The website shows homes and places from files put beside it. Makeshift.

Not in this change: the dashboard's export and Map tab (their own work), collecting map data, the group marker.

## Capabilities

### New Capabilities
- `backend/places`: nearby places kept in the database and given to visitors.

### Modified Capabilities
- `backend/shared`: checks the two data files.
- `backend/listings`: new fields, saving a home again.
- `backend/intake`: loads a homes file.
- `web/search`: shows homes and places from files or the backend.

## Impact
A migration (`004`), `GET /places`, two commands (`load:homes`, `load:places`), `web/public/data/` kept out of the
repository.

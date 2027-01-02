# The two data files

Makeshift: until the website reads the database, it reads homes and nearby places from two JSON files. The same files
load into the database. Their shape and check are in `backend/src/shared/feed.ts`; examples with made-up data are in
[examples](examples/).

| File | Put it at | Load it into the database |
| --- | --- | --- |
| Homes | `web/public/data/homes.json` | `npm run load:homes -- <file>` in `backend/` |
| Nearby places | `web/public/data/places.json` | `npm run load:places -- <file>` in `backend/` |

`web/public/data/` is kept out of the repository. **Do not publish a site built with a homes file in it:** anyone could
download every phone number and post text at once.

## Homes

`{ "format": "gada-homes", "version": 1, "homes": [ home, ... ] }`, one entry for each home. A post that offers three
rooms gives three entries with the same `source_id` and `unit` 0, 1 and 2.

| Field | Value | Needed |
| --- | --- | --- |
| `source` | which app or crawl, such as `facebook`; letters, digits, `.`, `-`, `_` | yes |
| `source_id` | the post's id there, as text | yes |
| `unit` | which home of the post, from 0 | no, 0 |
| `kind` | `house`, `room`, `shared_bed` | yes |
| `text` | the post's words | yes |
| `lat`, `lon` | the map point; both or neither | no |
| `place_match` | `building`, `street`, `area`, `district`, `none`; a point picked by hand is `building` | no |
| `posted_at` | ISO date and time | no |
| `post_url`, `poster_url` | `http` or `https` link | no |
| `group`, `poster` | names, kept in the database and not shown on the site | no |
| `phones` | list of numbers | no |
| `photos` | list of `https` picture links | no |

The facts of a home, each left out or `null` when the post did not say:

| Facts | Value |
| --- | --- |
| `price_from`, `price_to`, `electricity`, `water`, `internet`, `service`, `parking_fee` | dong, whole; `parking_fee` 0 means free |
| `area_m2` | square metres |
| `bedrooms`, `bathrooms`, `floors`, `on_floor`, `max_people`, `contract_months`, `deposit_months`, `pay_months` | whole number |
| `negotiable`, `private_bathroom`, `private_kitchen`, `elevator`, `balcony_or_yard`, `motorbike_parking`, `landlord_free`, `pets`, `lease_takeover`, `short_stay` | `true` or `false` |
| `furnishing` | `full`, `basic`, `empty` |
| `washer` | `private`, `shared` |
| `car_access` | `inside`, `door`, `near`, `none` |
| `address`, `district`, `layout`, `building`, `water_per`, `service_per`, `available`, `use`, `tenants` | text |

A number written another way, such as a hidden price `5x`, is kept as `price_from_text`. Any other field is kept.

## Nearby places

`{ "format": "gada-places", "version": 1, "places": [ place, ... ] }`

| Field | Value | Needed |
| --- | --- | --- |
| `source` | `osm`, `overture`, `crawl`, `owner` | yes |
| `source_id` | its id there; keep it the same from one export to the next | yes |
| `kind` | `gym`, `school`, `market`, `coffee`, `bus`, `pharmacy` | yes |
| `name` | text | yes |
| `lat`, `lon` | the map point | yes |
| `address`, `district` | text | no |
| `shown` | `false` hides it | no, `true` |
| `facts` | text values, by kind: see below | no |

| Kind | Facts |
| --- | --- |
| `gym` | `hours`, `monthly_fee`, `area` |
| `school` | `level`, `hours`, `students` |
| `market` | `hours`, `parking`, `delivery` |
| `coffee` | `hours`, `price`, `rating` |
| `bus` | `routes`, `hours`, `every` |
| `pharmacy` | `hours`, `rating` |

## What whoever writes the files must do

- Put in only the homes that should be on the site: nothing held for review, and nothing with a blocked number.
- Write the whole set each time. The website shows what the file holds. The database adds and updates, and does not
  delete what a later file leaves out.
- Keep `source`, `source_id` and `unit` the same for the same home, so links and saved homes keep working.

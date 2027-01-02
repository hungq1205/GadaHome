# Locator: notes

What it must do is in [the spec](../../openspec/specs/backend/locator/spec.md). This note keeps what the spec leaves out: how it flows, what is not right yet, what it is made of and why.

## How it flows

```mermaid
flowchart LR
  a[/address/] --> find[find what the words name]
  d[/district/] --> find
  find --> spot[/point, match level, name/]
  find -. only the district is known .-> centre[/district centre/]:::fail
  find -. nothing to go on .-> none[/no point, match none/]:::fail
  classDef fail fill:#fdecea,stroke:#c0392b,color:#7a1f16
```

**Goes in:** `locate(address, district)`

| Field | Type | May be missing | Allowed values |
| --- | --- | --- | --- |
| `address` | text or `null` | yes | Vietnamese, as the post wrote it |
| `district` | text or `null` | yes | Ba Đình, Hoàn Kiếm, Đống Đa, Hai Bà Trưng, Cầu Giấy, Tây Hồ, Thanh Xuân, Hoàng Mai, Long Biên, Hà Đông, Nam Từ Liêm, Bắc Từ Liêm, Thanh Trì, Gia Lâm, Đông Anh, Hoài Đức |

**Comes out:** always all four fields. `lat` is degrees north and `lon` degrees east (WGS 84).

| `match` | Means | `lat`, `lon` | `name` |
| --- | --- | --- | --- |
| `building` | a named building was found | numbers | the building |
| `street` | a named street or alley was found | numbers | the street |
| `area` | a village or neighbourhood was found | numbers | the area |
| `district` | only the district is known | the district centre | the district |
| `none` | nothing to go on | `null` | `null` |

**Examples**, with a made-up map that has `Phố Hoa Sữa` at (21.040, 105.775) and `Phố Bến Cũ` at both (20.970, 105.775) and (21.140, 105.850):

| `address` | `district` | `lat`, `lon` | `match` | `name` | Why |
| --- | --- | --- | --- | --- | --- |
| `12 ngõ 5 hoa sua` | `Cầu Giấy` | 21.040, 105.775 | `street` | `Phố Hoa Sữa` | accents and the alley number do not matter |
| `Bến Cũ` | `Hà Đông` | 20.970, 105.775 | `street` | `Phố Bến Cũ` | the district picks one of the two |
| `Bến Cũ` | `null` | `null` | `none` | `null` | two places far apart, nothing says which |
| `Hoa Sữa` | `Đống Đa` | 21.016, 105.826 | `district` | `Đống Đa` | the only such street is not in that district |

```mermaid
flowchart LR
  a[/address/] --> w[words without accents] --> f[find known names] --> o[order them] --> k{district known?}
  k -- yes --> in[keep points inside the district] --> pin[/middle point of the name/]
  k -- no --> one[take a name that lies in one place] --> pin
  in -. none inside .-> centre[/district centre/]:::fail
  one -. every name is spread out .-> none[/none/]:::fail
  classDef fail fill:#fdecea,stroke:#c0392b,color:#7a1f16
```

**Map knowledge** given at the start: `{ streets, buildings, places }`, each a set of name to a list of `[latitude, longitude]` points.

## Versions

| Version | Folder | What it does |
| --- | --- | --- |
| Map names | `map-names/` | the names of streets, buildings and areas in a map file, and nothing else |
| Address search (chosen) | `address-search/` | map names first, then the known addresses and named places given with the map, which win where they are closer. It was the dashboard's search (`geocoder/`) |

The known addresses come with the map, as `addresses` and `answers`. `shared/known.ts` reads them from `collected/places/` beside the repository (`addresses.json`, the hand changes in `edits.json`, Google's earlier answers in `google.json`). Without those files the map names answer alone. The backend reads them when it starts, so a place added later counts after a restart; the dashboard reads them again whenever they change. The tables under Known gaps, and the numbers in them, were measured on map names.

## How map names works inside

- Compare text as lower-case words with accents removed; drop a leading `đường` or `phố` from map names
- Not names: under 3 characters, a road word with only numbers, `Hà Nội`, `chung cư`, `tập thể`, `khu tập thể`, `khu đô thị`, `toà nhà`, `trung tâm`
- Find names of up to 6 words, longest first, without overlapping
- A one-word name counts only after `đường`, `phố`, `ngõ`, `ngách` or `hẻm`, with an optional number between
- Try in this order: not a district's name, not "near", a road, then first in the address
- Same words for several things: building, then street, then area
- District known: keep the points within that district's radius and skip district names
- District unknown: take a name only if all its points are within 1.5 km of the most central one
- District unknown: after a name failed the rule above, the same words more than 12 km from (21.02, 105.82) are not used
- The pin is the point of the name closest to all its other points; for a street, the one closest to half way between its ends (what counts as too far apart is still judged from the first)

## Known gaps and limits

A wrong point is worse than no point.

**Not met yet**

| Wanted | What happens now | How often on the 608 collected homes | Smallest fix |
| --- | --- | --- | --- |
| Recognise a district however it is commonly written (`cầu giấy`, `Quận Cầu Giấy`) | `Quận Cầu Giấy` counts as no district, so `ngõ nhỏ` there gets no point. The review page lets the owner type a district freely | never: the labels use the exact names | tidy the district before looking it up |
| When the district is known, give a named point only if it lies in that district | A district is a circle round its centre, so a point just over the border is accepted | not measured | district outlines from OpenStreetMap |
| Never report a name the home is only near as exactly as one it is on | `gần Hoa Sữa` comes out as `street`, the same as being on it | none found | give `area` for a "near" match |
| Read a district's name with no road word as the district, not as a street of that name | `ngõ 9, Cầu Giấy` with no district lands on Phố Cầu Giấy | none found: all 4 homes placed on such a street named the road | skip district names that have no road word |

**Limits**

| What | Agreed limit | Measured on 2026-12-30 |
| --- | --- | --- |
| Homes placed on a named thing | none agreed | 528 of 608 (492 street, 33 area, 3 building) |
| Homes placed only by district | none agreed | 24 of 608 |
| Homes with no point | none agreed | 56 of 608 |
| Pins that are right on the ground | none agreed | not measured; 30 addresses were read against the matched names by hand |
| Time for one address | none agreed | half under 0.03 ms, slowest 3 ms; 0.1 s to load the map once |

**Limits:** makeshift until a real address service. On a long street a pin can be far from the home. A long street with no district gets no point. Most pins are not checked on a map.

## What it is made of

| Part | What it holds |
| --- | --- |
| `locate.ts` | the index of names and the steps above |
| `districts.ts` | 16 district centres and radiuses, typed by hand |
| `geo.json` | names and points from OpenStreetMap |

## Decisions

These were proposed by Claude and not yet agreed by the owner. Map names are from OpenStreetMap (ODbL licence): 20,636 street names, 1,825 buildings and 1,283 places in `geo.json`.

### Find places by their names in a map file, not with an address service

|  |  |
| --- | --- |
| Date | 2026-12-30 |
| Situation | Posts give addresses in words, often only an alley and a street, and nothing turned them into points. |
| Chosen | The map file, because it is free and works offline. |
| Evidence | none compared: no address service has been tried on our addresses |
| Cost to us | Approximate pins on long streets, and rules of our own to maintain. |
| Who | Claude. The system design names Photon then Goong as an unconfirmed placeholder. |
| Look again when | wrong pins show up often |

| Option | For | Against |
| --- | --- | --- |
| Names from an OpenStreetMap file | free, works offline | no house numbers: a pin is somewhere on the street |
| An address service (Goong, Google) | may find house numbers and alleys (not tried) | needs a key, may cost money |

### Pin in the middle of the matched street

|  |  |
| --- | --- |
| Date | 2026-12-30 |
| Situation | Most posts name a street, not a house. |
| Chosen | The middle, because an approximate pin is useful when it is marked. |
| Evidence | 492 of 608 homes are placed by a street name |
| Cost to us | A renter may see a pin some way from the home. |
| Who | Claude |
| Look again when | readers are misled |

| Option | For | Against |
| --- | --- | --- |
| A pin in the middle of the street | the home shows on the map, marked as approximate | on a long street it can be far off |
| No pin until the house is known | never misleading | most listings would not be on the map at all |

### A whole street is pinned half way between its ends

|  |  |
| --- | --- |
| Date | 2027-01-02 |
| Situation | The owner wants pins where Google Maps puts them. |
| Chosen | The point of the street closest to the centre of the box around it. |
| Evidence | Compared with Google's answers for street names: median 220 → 98 m on 101 addresses, 165 → 76 m on 70 others |
| Cost to us | On a bent or forked street the pin can sit nearer an end than the middle of its length. |
| Who | Owner asked to match Google; Claude measured and chose |
| Look again when | pins on long streets look wrong on the ground |

### A shared street name with no district gets no pin

|  |  |
| --- | --- |
| Date | 2026-12-30 |
| Situation | Many street names exist in more than one part of the city. |
| Chosen | No pin, because a wrong pin is worse than none. |
| Evidence | not measured how often the first one would have been right |
| Cost to us | More for the owner to review. |
| Who | Claude |
| Look again when | an address service can tell them apart |

| Option | For | Against |
| --- | --- | --- |
| No pin | never in the wrong part of the city | the listing is held for review |
| Take the first one | more listings shown | some would be kilometres wrong, and nothing would say so |

### A one-word name counts only after a road word

|  |  |
| --- | --- |
| Date | 2026-12-30 |
| Situation | Many one-word street names are also ordinary words. |
| Chosen | Only after a road word, because single words are too often ordinary words. |
| Evidence | no count was recorded |
| Cost to us | Some real streets are missed. |
| Who | Claude |
| Look again when | real places are being missed |

| Option | For | Against |
| --- | --- | --- |
| Only after `đường`, `phố`, `ngõ` | ordinary words do not place homes | misses a street written without its road word |
| Every word | misses nothing | ordinary words would place homes wrongly |

### A village sharing its name with streets is used only within 12 km of the centre

|  |  |
| --- | --- |
| Date | 2026-12-30 |
| Situation | Six pins had landed 27 to 40 km away, on villages that share a name with city streets. |
| Chosen | Within 12 km: it removes the wrong pins and keeps the ones that look right. |
| Evidence | six far pins removed, about 20 good ones kept |
| Cost to us | A home really in such a far village gets no pin. |
| Who | Claude |
| Look again when | an address service replaces this |

| Option | For | Against |
| --- | --- | --- |
| Use it only within 12 km | removes the far pins, keeps near villages | 12 km is a rough line |
| Never use it | simplest | also removes about 20 places that look right |
| Always use it | most pins | the six far ones stay |

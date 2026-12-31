# Locator

## What is it?

| At a glance |  |
| --- | --- |
| Job | Turns the address words of one home into a map point, and says how exact it is |
| Not its job | Drawing pins, deciding what is shown, storing |
| ID | LOC |
| Used by | Intake (every new listing), Moderation (a corrected address) |
| Code | `backend/src/modules/locator/` |
| Agreed by the owner | the rules are proposals, not yet agreed |

## How does it flow?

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

## What must be true?

A wrong point is worse than no point. ✅ tested · 🟡 not tested, or only in part · ❌ not met yet.

| Rule | Must | Done by | Checked by | Why | Status |
| --- | --- | --- | --- | --- | --- |
| LOC-R1 | Return all four fields for any input, with `lat` and `lon` both `null` exactly when `match` is `none` | map-names | — | — | 🟡 |
| LOC-R2 | Return only points inside Hanoi (latitude 20.5 to 21.4, longitude 105.2 to 106.1) | map-names | — | — | 🟡 |
| LOC-R3 | Ignore capital letters and accents in the address | LOC-M1 | LOC-T1 (capitals only) | — | 🟡 |
| LOC-R4 | Recognise a district however it is commonly written (`cầu giấy`, `Quận Cầu Giấy`) | — | — | — | ❌ |
| LOC-R5 | When the district is known, give a named point only if it lies in that district | LOC-M7 | LOC-T4 | — | ❌ |
| LOC-R6 | When nothing is found and the district is known, give its centre as `district` | LOC-M7 | LOC-T7 | — | ✅ |
| LOC-R7 | When nothing is found and the district is unknown, give `none` | map-names | LOC-T2 | — | ✅ |
| LOC-R8 | Give no point from a name that fits places far apart when nothing says which | LOC-M8, LOC-M9 | LOC-T4, LOC-T5 | LOC-D3 | ✅ |
| LOC-R9 | Never place a home by an alley or lane number alone (`ngõ 72`) | LOC-M2 | LOC-T1 | — | ✅ |
| LOC-R10 | Prefer a name given as a road to one that is not; otherwise take the first, since addresses go from small to large | LOC-M5 | LOC-T3 (road only) | — | 🟡 |
| LOC-R11 | Use a name after `gần`, `sát` or `cạnh` only when nothing else matches | LOC-M5 | — | — | 🟡 |
| LOC-R12 | Never report a name the home is only near as exactly as one it is on | — | — | — | ❌ |
| LOC-R13 | Read a district's name with no road word as the district, not as a street of that name | — | — | — | ❌ |
| LOC-R14 | Give the same answer for the same input, and never fail on any text | map-names | — | — | 🟡 |
| LOC-R15 | Never make up a point: it is one the map knowledge holds, or a district centre | LOC-M10 | — | — | 🟡 |
| LOC-R16 | Never send a phone number or a person's name to an outside service (the address may contain one) | map-names | LOC-T9 | LOC-D1 | ✅ |

**Not met yet**

| Rule | What happens now | How often on the 608 collected homes | Smallest fix |
| --- | --- | --- | --- |
| LOC-R4 | `Quận Cầu Giấy` counts as no district, so `ngõ nhỏ` there gets no point. The review page lets the owner type a district freely | never: the labels use the exact names | tidy the district before looking it up |
| LOC-R5 | A district is a circle round its centre, so a point just over the border is accepted | not measured | district outlines from OpenStreetMap |
| LOC-R12 | `gần Hoa Sữa` comes out as `street`, the same as being on it | none found | give `area` for a "near" match |
| LOC-R13 | `ngõ 9, Cầu Giấy` with no district lands on Phố Cầu Giấy | none found: all 4 homes placed on such a street named the road | skip district names that have no road word |

**Limits**

| What | Agreed limit | Measured on 2026-12-30 |
| --- | --- | --- |
| Homes placed on a named thing | none agreed | 528 of 608 (492 street, 33 area, 3 building) |
| Homes placed only by district | none agreed | 24 of 608 |
| Homes with no point | none agreed | 56 of 608 |
| Pins that are right on the ground | none agreed | not measured; 30 addresses were read against the matched names by hand |
| Time for one address | none agreed | half under 0.03 ms, slowest 3 ms; 0.1 s to load the map once |

## What is it made of?

| Folder | Used | When | With the others |
| --- | --- | --- | --- |
| `map-names` | yes | every address | the only version |

Page one level down: [map-names](map-names/DESIGN.md). It needs no other module.

## Why this way?

### LOC-D1 Find places by their names in a map file, not with an address service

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

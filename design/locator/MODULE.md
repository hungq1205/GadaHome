# Locator

| At a glance | |
| --- | --- |
| Job | Turns the address words of one home into a map point, and says how exact it is |
| In | address, district |
| Out | latitude, longitude, match level, matched name |
| Used by | Pipeline (every new listing), Review (a corrected address) |
| Version in use | `map-names` |
| Requirements | ✅ 4 tested · ⚪ 6 not fully tested · ❌ 4 not met |
| Agreed by the owner | not yet |

It does not draw pins, decide whether a listing is shown (Publish rule) or store anything (Listing store). Written on 2026-12-30 from what the code does and what was recorded when it was built.

## Inputs

`locate(address, district)`

| Field | Type | May be missing | Meaning |
| --- | --- | --- | --- |
| `address` | text or `null` | yes | Vietnamese, as the post wrote it, for example `12 ngõ 5 Hoa Sữa, gần chợ` |
| `district` | text or `null` | yes | One of: Ba Đình, Hoàn Kiếm, Đống Đa, Hai Bà Trưng, Cầu Giấy, Tây Hồ, Thanh Xuân, Hoàng Mai, Long Biên, Hà Đông, Nam Từ Liêm, Bắc Từ Liêm, Thanh Trì, Gia Lâm, Đông Anh, Hoài Đức |

A version also needs map knowledge, given once when it is created. What that is belongs to the version.

## Output

One object, always all four fields.

| `match` | Meaning | `lat`, `lon` | `name` |
| --- | --- | --- | --- |
| `building` | a named building was found | numbers | the building |
| `street` | a named street or alley was found | numbers | the street |
| `area` | a village or neighbourhood was found | numbers | the area |
| `district` | only the district is known | the district's centre | the district |
| `none` | nothing to go on | both `null` | `null` |

`lat` is degrees north and `lon` degrees east (WGS 84).

## Examples

With a made-up map that has the streets `Phố Hoa Sữa` at (21.040, 105.775) and `Phố Bến Cũ` at both (20.970, 105.775) and (21.140, 105.850):

| `address` | `district` | `lat`, `lon` | `match` | `name` | Why |
| --- | --- | --- | --- | --- | --- |
| `12 ngõ 5 hoa sua` | `Cầu Giấy` | 21.040, 105.775 | `street` | `Phố Hoa Sữa` | accents and the alley number do not matter |
| `Bến Cũ` | `Hà Đông` | 20.970, 105.775 | `street` | `Phố Bến Cũ` | the district picks one of the two |
| `Bến Cũ` | `null` | `null` | `none` | `null` | two places far apart, nothing says which |
| `Hoa Sữa` | `Đống Đa` | 21.016, 105.826 | `district` | `Đống Đa` | the only such street is not in that district |

## Requirements

✅ tested · ⚪ not tested, or only in part · ❌ the code does not meet it. Tests are in `backend/test/locate.test.ts`. A wrong point is worse than no point: where the two pull apart, give less.

| No. | Status | A version must | Test or note |
| --- | --- | --- | --- |
| R1 | ⚪ | Return the four fields above for any input, with `lat` and `lon` both `null` exactly when `match` is `none` |  |
| R2 | ⚪ | Return only points inside Hanoi (latitude 20.5 to 21.4, longitude 105.2 to 106.1) |  |
| R3 | ⚪ | Ignore capital letters and accents in the address | capitals are tested, accents are not |
| R4 | ❌ | Recognise a district however it is commonly written (`cầu giấy`, `Quận Cầu Giấy`) | see Gaps |
| R5 | ❌ | When the district is known, give a named point only if it lies in that district | met only roughly, see Gaps |
| R6 | ✅ | When nothing is found and the district is known, give its centre as `district` | "only a district gives its centre" |
| R7 | ✅ | When nothing is found and the district is unknown, give `none` | "a one-word street needs a road word before it" |
| R8 | ✅ | Give no point from a name that fits places far apart when nothing says which | "a shared street name is chosen by district, and left alone without one" |
| R9 | ✅ | Never place a home by an alley or lane number alone (`ngõ 72`) | "a numbered alley name is ignored in favour of the street" |
| R10 | ⚪ | Prefer a name given as a road (after `đường`, `phố`, `ngõ`) to one that is not; otherwise take the first, since addresses go from small to large | the road part is tested, "first" is not |
| R11 | ⚪ | Use a name after `gần`, `sát` or `cạnh` only when nothing else matches |  |
| R12 | ❌ | Never report a name the home is only near as exactly as one it is on | see Gaps |
| R13 | ❌ | Read a district's name with no road word as the district, not as a street of that name | see Gaps |
| R14 | ⚪ | Give the same answer for the same input, and never fail on any text |  |

## Gaps: what the code does not yet meet

| No. | What happens now | How often on the 608 collected homes | Smallest fix |
| --- | --- | --- | --- |
| R4 | `Quận Cầu Giấy` counts as no district, so `ngõ nhỏ` there gets no point. The review page lets the owner type a district freely | never: the labels use the exact names | normalise the district before looking it up |
| R5 | A district is a circle around its centre, so a point just over the border is accepted | not measured | district outlines from OpenStreetMap |
| R12 | `gần Hoa Sữa` comes out as `street`, the same as being on it | none found | give `area` for a "near" match |
| R13 | `ngõ 9, Cầu Giấy` with no district lands on Phố Cầu Giấy | none found: all 4 homes placed on such a street named the road | skip district names that have no road word |

## Must never

- Give a point without saying how exact it is.
- Make up a point: it is one the map knowledge holds, or a district centre.
- Send a phone number or a person's name to an outside service. The address may contain one, since it comes straight from the post.

## Limits

| What | Agreed limit | Measured on 2026-12-30 |
| --- | --- | --- |
| Homes placed on a named thing | none agreed | 528 of 608 (492 street, 33 area, 3 building) |
| Homes placed only by district | none agreed | 24 of 608 |
| Homes with no point | none agreed | 56 of 608 |
| Pins that are right on the ground | none agreed | not measured. 30 addresses were read against the matched names by hand |
| Time for one address | none agreed | half under 0.03 ms, slowest 3 ms; 0.1 s to load the map once |

## Needs

No other module. Used by Pipeline (every new listing) and Review (a corrected address).

## Usage

| Folder | Used | When | With the others |
| --- | --- | --- | --- |
| `map-names` | yes | every address | the only version |

## Decisions

### 2026-12-30 Find places by their names in a map file, not with an address service
Situation: posts give addresses in words, often only an alley and a street, and nothing turned them into points.

| Option | For | Against |
| --- | --- | --- |
| Names from an OpenStreetMap file | free, works offline | no house numbers: a pin is somewhere on the street |
| An address service (Goong, Google) | may find house numbers and alleys (not tried) | needs a key, may cost money |

Chosen: the map file. Why, as recorded: it is free and works offline.
Evidence: none compared. No address service has been tried on our addresses, so we do not know how much better one would be.
Cost to us: approximate pins on long streets, and rules of our own to maintain.
Who: Claude chose it. The system design also names "Photon then Goong" as an unconfirmed placeholder.
Look again when: wrong pins show up often.

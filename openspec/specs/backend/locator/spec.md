# Locator Specification

## Purpose
Turns the address words of one home into a map point, and says how exact that point is. Map names answer first; known addresses and named places, when they are given, win where they are closer (26 to 29). It is used for new listings and for addresses the owner corrects. It does not draw pins, decide what is shown or store anything. A wrong point is worse than no point.

This section is the big picture. The numbers, such as 17, point to the requirements below, which hold the detail.

**How it decides**

```mermaid
%%{init: {'theme': 'neutral'}}%%
stateDiagram-v2
    state "Find the names that count<br/>06 to 10, 19" as Find
    state "Put the names in order<br/>11 to 15" as Order
    state "Answer the middle point of the name<br/>23" as Point
    state "Answer the district centre<br/>18" as Centre
    state "Answer no point<br/>03" as Nothing
    state more <<choice>>
    state known <<choice>>
    state inside <<choice>>
    state spread <<choice>>
    state left <<choice>>
    [*] --> Find
    Find --> Order
    Order --> more
    more --> known : [a name to try]
    known --> inside : [district known, 16]
    known --> spread : [no district]
    inside --> Point : [inside the district, 17]
    inside --> more : [none inside]
    spread --> Point : [within 1.5 km, 20]
    spread --> more : [spread out 20, or a far village 21]
    more --> left : [no name left]
    left --> Centre : [district known]
    left --> Nothing : [no district]
    Point --> [*]
    Centre --> [*]
    Nothing --> [*]
```

| Step | Requirements |
| --- | --- |
| Take any input and always answer | [LOC-01](#requirement-loc-01-four-values-always) Four values always<br>[LOC-02](#requirement-loc-02-match-says-what-was-found) Match says what was found<br>[LOC-03](#requirement-loc-03-empty-only-when-nothing-is-found) Empty only when nothing is found<br>[LOC-04](#requirement-loc-04-any-text-is-safe) Any text is safe<br>[LOC-05](#requirement-loc-05-same-answer-each-time) Same answer each time |
| Find the names that count | [LOC-06](#requirement-loc-06-named-places) Named places<br>[LOC-07](#requirement-loc-07-capitals-and-accents-do-not-matter) Capitals and accents do not matter<br>[LOC-08](#requirement-loc-08-numbers-place-nothing) Numbers place nothing<br>[LOC-09](#requirement-loc-09-general-words-place-nothing) General words place nothing<br>[LOC-10](#requirement-loc-10-one-word-names-need-a-road-word) One-word names need a road word<br>[LOC-19](#requirement-loc-19-a-district-name-is-not-a-street) A district name is not a street |
| Put the names in order | [LOC-11](#requirement-loc-11-a-road-wins) A road wins<br>[LOC-12](#requirement-loc-12-otherwise-the-first-name-wins) Otherwise the first name wins<br>[LOC-13](#requirement-loc-13-nearby-names-come-last) Nearby names come last<br>[LOC-14](#requirement-loc-14-district-names-come-last) District names come last<br>[LOC-15](#requirement-loc-15-kinds-with-the-same-words) Kinds with the same words |
| Choose the point, district known | [LOC-16](#requirement-loc-16-known-districts) Known districts<br>[LOC-17](#requirement-loc-17-a-point-stays-in-its-district) A point stays in its district<br>[LOC-18](#requirement-loc-18-district-as-a-fallback) District as a fallback |
| Choose the point, no district | [LOC-20](#requirement-loc-20-no-district-and-several-places) No district and several places<br>[LOC-21](#requirement-loc-21-a-far-village-does-not-stand-in) A far village does not stand in |
| Use what is known | [LOC-26](#requirement-loc-26-known-addresses-give-closer-points) Known addresses give closer points<br>[LOC-27](#requirement-loc-27-a-number-with-no-street-is-no-address) A number with no street is no address<br>[LOC-28](#requirement-loc-28-a-place-known-by-name) A place known by name<br>[LOC-29](#requirement-loc-29-a-district-named-only-in-the-address) A district named only in the address |
| Every answer | [LOC-22](#requirement-loc-22-no-invented-points) No invented points<br>[LOC-23](#requirement-loc-23-the-middle-point-of-a-name) The middle point of a name<br>[LOC-24](#requirement-loc-24-points-are-in-hanoi) Points are in Hanoi<br>[LOC-25](#requirement-loc-25-nothing-sent-out) Nothing sent out |

**On the map**

![How the district (17), the 1.5 km rule (20) and the 12 km rule (21) choose a point](map-rules.svg)

## Requirements

### Requirement: LOC-01 Four values always
Every answer SHALL hold `lat`, `lon` (degrees, WGS 84), `match` and `name`, even when the address or the district is missing.

#### Scenario: Nothing given
- **WHEN** the address and the district are both missing
- **THEN** the answer holds `lat`, `lon`, `match` and `name`

### Requirement: LOC-02 Match says what was found
`match` SHALL be the kind of name found (`building`, `street` or `area`), `district` for a district centre and `none` otherwise.

#### Scenario: Each kind of answer
- **WHEN** addresses name a building, a street, an area, only a district, and nothing
- **THEN** `match` is `building`, `street`, `area`, `district` and `none`

### Requirement: LOC-03 Empty only when nothing is found
The `lat`, `lon` and `name` values SHALL be empty exactly when `match` is `none`.

#### Scenario: Nothing to go on
- **GIVEN** no district
- **WHEN** the address is empty
- **THEN** `match` is `none` and `lat`, `lon` and `name` are empty

#### Scenario: Something found
- **WHEN** the address names a street
- **THEN** `lat`, `lon` and `name` are all filled

### Requirement: LOC-04 Any text is safe
The Locator SHALL answer any text without failing.

#### Scenario: Strange text
- **WHEN** the address is emoji, punctuation or ten thousand characters
- **THEN** the Locator answers

### Requirement: LOC-05 Same answer each time
The same address and district SHALL give the same answer.

#### Scenario: Asked twice
- **WHEN** one address is located twice
- **THEN** both answers are equal

### Requirement: LOC-06 Named places
The Locator SHALL place a home by a street, building or area that its address names.

#### Scenario: A street with a house number
- **GIVEN** a map with the street `Phố Hoa Sữa`
- **WHEN** the address is `số 5 phố Hoa Sữa`
- **THEN** the point is on that street

### Requirement: LOC-07 Capitals and accents do not matter
Names SHALL be matched ignoring capital letters and accents.

#### Scenario: No accents, with house and alley numbers
- **GIVEN** a map with the street `Phố Hoa Sữa`
- **WHEN** the address is `12 ngõ 5 hoa sua` in `Cầu Giấy`
- **THEN** the point is on that street and `match` is `street`

#### Scenario: Capital letters
- **GIVEN** the same map
- **WHEN** the address is `HOA SỮA`
- **THEN** the point is on that street

### Requirement: LOC-08 Numbers place nothing
The Locator MUST NOT place a home by an alley or lane number.

#### Scenario: A numbered lane
- **GIVEN** a map with a lane called `Ngõ 72`
- **WHEN** the address is `ngõ 72` with no district
- **THEN** `match` is `none`

### Requirement: LOC-09 General words place nothing
The Locator MUST NOT place a home by a general word such as `Hà Nội` or `chung cư`.

#### Scenario: A general word on the map
- **GIVEN** a map with an area `Hà Nội` and a building `Chung Cư`
- **WHEN** the address is `chung cư, Hà Nội` with no district
- **THEN** `match` is `none`

### Requirement: LOC-10 One-word names need a road word
A one-word name SHALL count only after `đường`, `phố`, `ngõ`, `ngách` or `hẻm`, with at most one number between.

#### Scenario: One word after a road word
- **GIVEN** a map with the street `Đường Sen`
- **WHEN** the address is `đường Sen`
- **THEN** `match` is `street`

#### Scenario: A number between
- **GIVEN** the same map
- **WHEN** the address is `ngõ 5 Sen`
- **THEN** `match` is `street`

#### Scenario: One word on its own
- **GIVEN** the same map
- **WHEN** the address is `toà Sen`
- **THEN** `match` is `none`

### Requirement: LOC-11 A road wins
A name given as a road SHALL be preferred. Nearby names and bare district names still come last.

#### Scenario: The road is second
- **GIVEN** a map with the area `Làng Cốm` and the street `Phố Hoa Sữa`
- **WHEN** the address is `Làng Cốm, đường Hoa Sữa`
- **THEN** the point is on `Phố Hoa Sữa`

### Requirement: LOC-12 Otherwise the first name wins
Between names that are otherwise equal, the first in the address SHALL win.

#### Scenario: No road word
- **GIVEN** a map with the area `Làng Cốm` and the street `Phố Hoa Sữa`
- **WHEN** the address is `Làng Cốm, Hoa Sữa`
- **THEN** the point is in `Làng Cốm`

### Requirement: LOC-13 Nearby names come last
A name after `gần`, `sát` or `cạnh` SHALL be used only when nothing else matches, district names aside.

#### Scenario: A nearby road and another name
- **GIVEN** a map with the area `Làng Cốm` and the street `Phố Hoa Sữa`
- **WHEN** the address is `Làng Cốm, gần phố Hoa Sữa`
- **THEN** the point is in `Làng Cốm`

#### Scenario: Only a nearby name
- **GIVEN** the same map
- **WHEN** the address is `gần phố Hoa Sữa`
- **THEN** the point is on `Phố Hoa Sữa`

### Requirement: LOC-14 District names come last
A district's name with no road word before it SHALL be used only when no other name matches.

#### Scenario: A district name written first
- **GIVEN** a map with the street `Phố Cầu Giấy` and the area `Làng Cốm`
- **WHEN** the address is `Cầu Giấy, Làng Cốm` with no district
- **THEN** the point is in `Làng Cốm`

#### Scenario: A nearby name beats it
- **GIVEN** a map with the streets `Phố Cầu Giấy` and `Phố Hoa Sữa`
- **WHEN** the address is `Cầu Giấy, gần phố Hoa Sữa` with no district
- **THEN** the point is on `Phố Hoa Sữa`

### Requirement: LOC-15 Kinds with the same words
One name shared by several kinds SHALL be taken as a building first, then a street, then an area.

#### Scenario: A building before a street
- **GIVEN** a map with a building `Tòa Hoa Sữa` and a street `Phố Tòa Hoa Sữa`
- **WHEN** the address is `tòa Hoa Sữa`
- **THEN** `match` is `building`

#### Scenario: A street before an area
- **GIVEN** a map with a street `Phố Hoa Đào` and an area `Hoa Đào`
- **WHEN** the address is `Hoa Đào`
- **THEN** `match` is `street`

### Requirement: LOC-16 Known districts
Only these names, spelled so, SHALL count as a district:

| | | | |
| --- | --- | --- | --- |
| Ba Đình | Hoàn Kiếm | Đống Đa | Hai Bà Trưng |
| Cầu Giấy | Tây Hồ | Thanh Xuân | Hoàng Mai |
| Long Biên | Hà Đông | Nam Từ Liêm | Bắc Từ Liêm |
| Thanh Trì | Gia Lâm | Đông Anh | Hoài Đức |

#### Scenario: A district that is not on the list
- **WHEN** the district is `toString` and the address names nothing
- **THEN** `match` is `none`

#### Scenario: Spelled another way
- **WHEN** the district is `cau giay` and the address names nothing
- **THEN** `match` is `none`

### Requirement: LOC-17 A point stays in its district
With a district known, a point found by name SHALL lie within that district's radius of its centre.

#### Scenario: The district picks between two streets
- **GIVEN** a street name used in Hà Đông and in Đông Anh
- **WHEN** the district is `Hà Đông`
- **THEN** the point is on the Hà Đông street

#### Scenario: The only street is elsewhere
- **GIVEN** a map whose only `Hoa Sữa` street is in Cầu Giấy
- **WHEN** the address is `Hoa Sữa` in `Đống Đa`
- **THEN** the point is the centre of Đống Đa and `match` is `district`

### Requirement: LOC-18 District as a fallback
With a district known and no name fitting, the answer SHALL be the district's centre.

#### Scenario: Only the district helps
- **WHEN** the address is `168 ngõ nhỏ` in `Hoàng Mai`
- **THEN** the point is the centre of Hoàng Mai and `match` is `district`

#### Scenario: No address
- **WHEN** the address is missing and the district is `Tây Hồ`
- **THEN** the point is the centre of Tây Hồ

### Requirement: LOC-19 A district name is not a street
With a district known, a district's name SHALL NOT count as a street unless a road word comes before it.

#### Scenario: The district's name repeated in the address
- **GIVEN** a map with the street `Phố Cầu Giấy`
- **WHEN** the address is `Cầu Giấy` in `Cầu Giấy`
- **THEN** `match` is `district`

#### Scenario: Another district's name
- **GIVEN** a map with a street `Phố Đống Đa` in Cầu Giấy
- **WHEN** the address is `Đống Đa` in `Cầu Giấy`
- **THEN** `match` is `district`

#### Scenario: After a road word
- **GIVEN** a map with the street `Phố Cầu Giấy`
- **WHEN** the address is `phố Cầu Giấy` in `Cầu Giấy`
- **THEN** `match` is `street`

### Requirement: LOC-20 No district and several places
Without a district, a name SHALL give a point only when all its places lie within 1.5 km of the most central one.

#### Scenario: Two streets far apart
- **GIVEN** a street name used in two places kilometres apart
- **WHEN** there is no district
- **THEN** `match` is `none`

#### Scenario: Places close together
- **GIVEN** a street drawn by points within 1.5 km of its middle one
- **WHEN** there is no district
- **THEN** `match` is `street`

### Requirement: LOC-21 A far village does not stand in
For a street name spread that widely, an area of the same name SHALL count only within 12 km of the city centre.

#### Scenario: A village far out
- **GIVEN** such a street name, also used by a village more than 12 km out
- **WHEN** there is no district
- **THEN** `match` is `none`

#### Scenario: A village in the city
- **GIVEN** such a street name, also used by a village within 12 km
- **WHEN** there is no district
- **THEN** `match` is `area`

### Requirement: LOC-22 No invented points
Every point SHALL be one the map data holds, one of a known address or place, or a district centre.

#### Scenario: A point from the map
- **GIVEN** a street drawn by several points
- **WHEN** it is matched
- **THEN** the answer is one of those points

### Requirement: LOC-23 The middle point of a name
Of the several points of a name, the answer SHALL be the one closest to the rest.

#### Scenario: A street with three points
- **GIVEN** a street drawn by three points in a line
- **WHEN** it is matched
- **THEN** the answer is the middle one

### Requirement: LOC-24 Points are in Hanoi
Every point SHALL be inside Hanoi (latitude 20.5 to 21.4, longitude 105.2 to 106.1).

#### Scenario: The shipped map data
- **WHEN** every point in the shipped map data is checked
- **THEN** all are inside Hanoi

### Requirement: LOC-25 Nothing sent out
The Locator MUST NOT send an address anywhere, because it may hold a phone number or a person's name.

#### Scenario: No network
- **WHEN** an address is located
- **THEN** no other service is contacted

### Requirement: LOC-26 Known addresses give closer points
When known addresses are given, a numbered address SHALL be placed by them, closer than the map's street.

#### Scenario: A house on the list
- **GIVEN** a map with the street `Phố Hoa Sữa` and known addresses on it
- **WHEN** one of those addresses is located
- **THEN** the point is that address's and `match` is `building`

### Requirement: LOC-27 A number with no street is no address
A house or alley number with no street said MUST NOT be placed, beyond the centre of a district.

#### Scenario: An alley with no street
- **WHEN** the address is `ngõ 72` in `Hoàng Mai`
- **THEN** the point is the centre of Hoàng Mai and `match` is `district`

### Requirement: LOC-28 A place known by name
An address that is exactly a known place's name SHALL be placed there, when the places of that name are together.

#### Scenario: A building on the list
- **GIVEN** a known place called `Chung cư Mẫu`
- **WHEN** the address is `cc Mẫu`
- **THEN** the point is that place's and `match` is `building`

### Requirement: LOC-29 A district named only in the address
With no district given and nothing more exact found, a district the address names SHALL give its centre.

#### Scenario: Only the words say the district
- **WHEN** the address is `ngõ nhỏ, Hoàng Mai` with no district
- **THEN** the point is the centre of Hoàng Mai and `match` is `district`


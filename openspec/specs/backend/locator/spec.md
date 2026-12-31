# Locator Specification

## Purpose
Turns the address words of one home into a map point, and says how exact that point is. It is used for new listings and for addresses the owner corrects. It does not draw pins, decide what is shown or store anything. A wrong point is worse than no point.

The drawings and tables here are the overview. The requirements below are the rules, and they win if the two differ.

**How it decides**

```mermaid
%%{init: {'theme': 'neutral'}}%%
stateDiagram-v2
    state "Find the map names in the address" as Find
    state "Put the names in order" as Order
    state "Answer the middle point of the name" as Point
    state "Answer the district centre" as Centre
    state "Answer no point" as Nothing
    state more <<choice>>
    state known <<choice>>
    state inside <<choice>>
    state spread <<choice>>
    state left <<choice>>
    [*] --> Find
    Find --> Order
    Order --> more
    more --> known : [a name to try]
    known --> inside : [district known]
    known --> spread : [no district]
    inside --> Point : [places inside the district]
    inside --> more : [none inside]
    spread --> Point : [within 1.5 km]
    spread --> more : [spread out, or a far village]
    more --> left : [no name left]
    left --> Centre : [district known]
    left --> Nothing : [no district]
    Point --> [*]
    Centre --> [*]
    Nothing --> [*]
```

**On the map**

![How the district, the 1.5 km rule and the 12 km rule choose a point](map-rules.svg)

**What comes out**

| `match` | The point is | `lat`, `lon` | `name` |
| --- | --- | --- | --- |
| `building` | a named building | filled | the building |
| `street` | a named street or lane | filled | the street |
| `area` | a village or neighbourhood | filled | the area |
| `district` | the district's centre | filled | the district |
| `none` | nowhere | empty | empty |

**Which words count as a name**

| In the address | Counts | Why |
| --- | --- | --- |
| `Hoa Sữa`, `hoa sua`, `HOA SỮA` | yes | capitals and accents do not matter |
| `ngõ 72`, `số 5` | no | a number is not a name |
| `Hà Nội`, `chung cư` | no | a general word |
| `đường Sen`, `ngõ 5 Sen` | yes | one word, after a road word |
| `toà Sen`, when only `Đường Sen` is on the map | no | `toà` is not a road word, so `Sen` stands alone |
| `Cầu Giấy`, district known | no | a district's name, no road word |
| `phố Cầu Giấy` | yes | a road word comes first |

**Which name is tried first**

| Order | Kind of name | Example |
| --- | --- | --- |
| 1 | given as a road | `đường Hoa Sữa` |
| 2 | any other name | `Làng Cốm` |
| 3 | after `gần`, `sát` or `cạnh` | `gần phố Hoa Sữa` |
| 4 | a district's name with no road word, only when the district is unknown | `Cầu Giấy` |

Inside one row the name written first is tried first, except that in row 3 a name given as a road goes first, and in row 4 a name after `gần`, `sát` or `cạnh` goes last. One name shared by several kinds is tried as a building, then a street, then an area.

**Decision table** (for each name in that order, the first row that fits)

| Case | District | A name to try | Its places | Result |
| --- | --- | --- | --- | --- |
| 1 | known | yes | some inside the district | the middle of those inside |
| 2 | known | yes | none inside | next name |
| 3 | known | no | | district centre |
| 4 | unknown | yes | same words already found spread out, and the middle of these is over 12 km from the city centre | next name |
| 5 | unknown | yes | all within 1.5 km of the most central one | the middle |
| 6 | unknown | yes | spread wider | next name |
| 7 | unknown | no | | no point |

## Requirements

### Requirement: Four values always
Every answer SHALL hold `lat`, `lon` (degrees, WGS 84), `match` and `name`, even when the address or the district is missing.

#### Scenario: Nothing given
- **WHEN** the address and the district are both missing
- **THEN** the answer holds `lat`, `lon`, `match` and `name`

### Requirement: Match says what was found
`match` SHALL be the kind of name found (`building`, `street` or `area`), `district` for a district centre and `none` otherwise.

#### Scenario: Each kind of answer
- **WHEN** addresses name a building, a street, an area, only a district, and nothing
- **THEN** `match` is `building`, `street`, `area`, `district` and `none`

### Requirement: Empty only when nothing is found
The `lat`, `lon` and `name` values SHALL be empty exactly when `match` is `none`.

#### Scenario: Nothing to go on
- **GIVEN** no district
- **WHEN** the address is empty
- **THEN** `match` is `none` and `lat`, `lon` and `name` are empty

#### Scenario: Something found
- **WHEN** the address names a street
- **THEN** `lat`, `lon` and `name` are all filled

### Requirement: Any text is safe
The Locator SHALL answer any text without failing.

#### Scenario: Strange text
- **WHEN** the address is emoji, punctuation or ten thousand characters
- **THEN** the Locator answers

### Requirement: Same answer each time
The same address and district SHALL give the same answer.

#### Scenario: Asked twice
- **WHEN** one address is located twice
- **THEN** both answers are equal

### Requirement: Named places
The Locator SHALL place a home by a street, building or area that its address names.

#### Scenario: A street with a house number
- **GIVEN** a map with the street `Phố Hoa Sữa`
- **WHEN** the address is `số 5 phố Hoa Sữa`
- **THEN** the point is on that street

### Requirement: Capitals and accents do not matter
Names SHALL be matched ignoring capital letters and accents.

#### Scenario: No accents, with house and alley numbers
- **GIVEN** a map with the street `Phố Hoa Sữa`
- **WHEN** the address is `12 ngõ 5 hoa sua` in `Cầu Giấy`
- **THEN** the point is on that street and `match` is `street`

#### Scenario: Capital letters
- **GIVEN** the same map
- **WHEN** the address is `HOA SỮA`
- **THEN** the point is on that street

### Requirement: Kinds with the same words
One name shared by several kinds SHALL be taken as a building first, then a street, then an area.

#### Scenario: A building before a street
- **GIVEN** a map with a building `Tòa Hoa Sữa` and a street `Phố Tòa Hoa Sữa`
- **WHEN** the address is `tòa Hoa Sữa`
- **THEN** `match` is `building`

#### Scenario: A street before an area
- **GIVEN** a map with a street `Phố Hoa Đào` and an area `Hoa Đào`
- **WHEN** the address is `Hoa Đào`
- **THEN** `match` is `street`

### Requirement: Numbers place nothing
The Locator MUST NOT place a home by an alley or lane number.

#### Scenario: A numbered lane
- **GIVEN** a map with a lane called `Ngõ 72`
- **WHEN** the address is `ngõ 72` with no district
- **THEN** `match` is `none`

### Requirement: General words place nothing
The Locator MUST NOT place a home by a general word such as `Hà Nội` or `chung cư`.

#### Scenario: A general word on the map
- **GIVEN** a map with an area `Hà Nội` and a building `Chung Cư`
- **WHEN** the address is `chung cư, Hà Nội` with no district
- **THEN** `match` is `none`

### Requirement: One-word names need a road word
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

### Requirement: A road wins
A name given as a road SHALL be preferred. Nearby names and bare district names still come last.

#### Scenario: The road is second
- **GIVEN** a map with the area `Làng Cốm` and the street `Phố Hoa Sữa`
- **WHEN** the address is `Làng Cốm, đường Hoa Sữa`
- **THEN** the point is on `Phố Hoa Sữa`

### Requirement: Otherwise the first name wins
Between names that are otherwise equal, the first in the address SHALL win.

#### Scenario: No road word
- **GIVEN** a map with the area `Làng Cốm` and the street `Phố Hoa Sữa`
- **WHEN** the address is `Làng Cốm, Hoa Sữa`
- **THEN** the point is in `Làng Cốm`

### Requirement: Nearby names come last
A name after `gần`, `sát` or `cạnh` SHALL be used only when nothing else matches, district names aside.

#### Scenario: A nearby road and another name
- **GIVEN** a map with the area `Làng Cốm` and the street `Phố Hoa Sữa`
- **WHEN** the address is `Làng Cốm, gần phố Hoa Sữa`
- **THEN** the point is in `Làng Cốm`

#### Scenario: Only a nearby name
- **GIVEN** the same map
- **WHEN** the address is `gần phố Hoa Sữa`
- **THEN** the point is on `Phố Hoa Sữa`

### Requirement: District names come last
A district's name with no road word before it SHALL be used only when no other name matches.

#### Scenario: A district name written first
- **GIVEN** a map with the street `Phố Cầu Giấy` and the area `Làng Cốm`
- **WHEN** the address is `Cầu Giấy, Làng Cốm` with no district
- **THEN** the point is in `Làng Cốm`

#### Scenario: A nearby name beats it
- **GIVEN** a map with the streets `Phố Cầu Giấy` and `Phố Hoa Sữa`
- **WHEN** the address is `Cầu Giấy, gần phố Hoa Sữa` with no district
- **THEN** the point is on `Phố Hoa Sữa`

### Requirement: Known districts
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

### Requirement: A point stays in its district
With a district known, a point found by name SHALL lie within that district's radius of its centre.

#### Scenario: The district picks between two streets
- **GIVEN** a street name used in Hà Đông and in Đông Anh
- **WHEN** the district is `Hà Đông`
- **THEN** the point is on the Hà Đông street

#### Scenario: The only street is elsewhere
- **GIVEN** a map whose only `Hoa Sữa` street is in Cầu Giấy
- **WHEN** the address is `Hoa Sữa` in `Đống Đa`
- **THEN** the point is the centre of Đống Đa and `match` is `district`

### Requirement: District as a fallback
With a district known and no name fitting, the answer SHALL be the district's centre.

#### Scenario: Only the district helps
- **WHEN** the address is `168 ngõ nhỏ` in `Hoàng Mai`
- **THEN** the point is the centre of Hoàng Mai and `match` is `district`

#### Scenario: No address
- **WHEN** the address is missing and the district is `Tây Hồ`
- **THEN** the point is the centre of Tây Hồ

### Requirement: A district name is not a street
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

### Requirement: No district and several places
Without a district, a name SHALL give a point only when all its places lie within 1.5 km of the most central one.

#### Scenario: Two streets far apart
- **GIVEN** a street name used in two places kilometres apart
- **WHEN** there is no district
- **THEN** `match` is `none`

#### Scenario: Places close together
- **GIVEN** a street drawn by points within 1.5 km of its middle one
- **WHEN** there is no district
- **THEN** `match` is `street`

### Requirement: A far village does not stand in
For a street name spread that widely, an area of the same name SHALL count only within 12 km of the city centre.

#### Scenario: A village far out
- **GIVEN** such a street name, also used by a village more than 12 km out
- **WHEN** there is no district
- **THEN** `match` is `none`

#### Scenario: A village in the city
- **GIVEN** such a street name, also used by a village within 12 km
- **WHEN** there is no district
- **THEN** `match` is `area`

### Requirement: No invented points
Every point SHALL be one the map data holds, or a district centre.

#### Scenario: A point from the map
- **GIVEN** a street drawn by several points
- **WHEN** it is matched
- **THEN** the answer is one of those points

### Requirement: The middle point of a name
Of the several points of a name, the answer SHALL be the one closest to the rest.

#### Scenario: A street with three points
- **GIVEN** a street drawn by three points in a line
- **WHEN** it is matched
- **THEN** the answer is the middle one

### Requirement: Points are in Hanoi
Every point SHALL be inside Hanoi (latitude 20.5 to 21.4, longitude 105.2 to 106.1).

#### Scenario: The shipped map data
- **WHEN** every point in the shipped map data is checked
- **THEN** all are inside Hanoi

### Requirement: Nothing sent out
The Locator MUST NOT send an address anywhere, because it may hold a phone number or a person's name.

#### Scenario: No network
- **WHEN** an address is located
- **THEN** no other service is contacted

# Locator Specification

## Purpose
Turns the address words of one home into a map point and says how exact that point is, for new listings and for addresses the owner corrects. It does not draw pins, decide what is shown or store anything. A wrong point is worse than no point.

## Requirements

### Requirement: Four values always
The Locator SHALL answer every address and district, either of which may be missing, with `lat`, `lon` (degrees, WGS 84), `match` and `name`.

#### Scenario: Nothing given
- **WHEN** the address and the district are both missing
- **THEN** the answer holds `lat`, `lon`, `match` and `name`

### Requirement: Match says what was found
The `match` value SHALL be `building`, `street` or `area` after the kind of name found, `district` for a district centre and `none` otherwise.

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
When one name is shared by a building, a street and an area, the Locator SHALL prefer them in that order.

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
A name of one word SHALL count only after `đường`, `phố`, `ngõ`, `ngách` or `hẻm`, with at most one number between them.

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
When an address holds several names, the Locator SHALL prefer one given as a road. Nearby names and bare district names still come after the others, as said below.

#### Scenario: The road is second
- **GIVEN** a map with the area `Làng Cốm` and the street `Phố Hoa Sữa`
- **WHEN** the address is `Làng Cốm, đường Hoa Sữa`
- **THEN** the point is on `Phố Hoa Sữa`

### Requirement: Otherwise the first name wins
Between names that the other rules here leave equal, the Locator SHALL take the first, because addresses run from small to large.

#### Scenario: No road word
- **GIVEN** a map with the area `Làng Cốm` and the street `Phố Hoa Sữa`
- **WHEN** the address is `Làng Cốm, Hoa Sữa`
- **THEN** the point is in `Làng Cốm`

### Requirement: Nearby names come last
A name after `gần`, `sát` or `cạnh` SHALL be used only when nothing else matches, apart from a district's name.

#### Scenario: A nearby road and another name
- **GIVEN** a map with the area `Làng Cốm` and the street `Phố Hoa Sữa`
- **WHEN** the address is `Làng Cốm, gần phố Hoa Sữa`
- **THEN** the point is in `Làng Cốm`

#### Scenario: Only a nearby name
- **GIVEN** the same map
- **WHEN** the address is `gần phố Hoa Sữa`
- **THEN** the point is on `Phố Hoa Sữa`

### Requirement: District names come last
A district's name that no road word comes before SHALL be used only when no other name matches.

#### Scenario: A district name written first
- **GIVEN** a map with the street `Phố Cầu Giấy` and the area `Làng Cốm`
- **WHEN** the address is `Cầu Giấy, Làng Cốm` with no district
- **THEN** the point is in `Làng Cốm`

#### Scenario: A nearby name beats it
- **GIVEN** a map with the streets `Phố Cầu Giấy` and `Phố Hoa Sữa`
- **WHEN** the address is `Cầu Giấy, gần phố Hoa Sữa` with no district
- **THEN** the point is on `Phố Hoa Sữa`

### Requirement: Known districts
A district SHALL count only when it is one of these, spelled so: Ba Đình, Hoàn Kiếm, Đống Đa, Hai Bà Trưng, Cầu Giấy, Tây Hồ, Thanh Xuân, Hoàng Mai, Long Biên, Hà Đông, Nam Từ Liêm, Bắc Từ Liêm, Thanh Trì, Gia Lâm, Đông Anh, Hoài Đức.

#### Scenario: A district that is not on the list
- **WHEN** the district is `toString` and the address names nothing
- **THEN** `match` is `none`

#### Scenario: Spelled another way
- **WHEN** the district is `cau giay` and the address names nothing
- **THEN** `match` is `none`

### Requirement: A point stays in its district
When the district is known, a point found by name SHALL lie within that district's radius of its centre.

#### Scenario: The district picks between two streets
- **GIVEN** a street name used in Hà Đông and in Đông Anh
- **WHEN** the district is `Hà Đông`
- **THEN** the point is on the Hà Đông street

#### Scenario: The only street is elsewhere
- **GIVEN** a map whose only `Hoa Sữa` street is in Cầu Giấy
- **WHEN** the address is `Hoa Sữa` in `Đống Đa`
- **THEN** the point is the centre of Đống Đa and `match` is `district`

### Requirement: District as a fallback
When the district is known and no name fits, the Locator SHALL answer with the district's centre.

#### Scenario: Only the district helps
- **WHEN** the address is `168 ngõ nhỏ` in `Hoàng Mai`
- **THEN** the point is the centre of Hoàng Mai and `match` is `district`

#### Scenario: No address
- **WHEN** the address is missing and the district is `Tây Hồ`
- **THEN** the point is the centre of Tây Hồ

### Requirement: A district name is not a street
When the district is known, a district's name in the address SHALL NOT count as a street unless a road word comes before it.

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
Without a district, the Locator SHALL give a point only for a name whose places all lie within 1.5 km of the most central one.

#### Scenario: Two streets far apart
- **GIVEN** a street name used in two places kilometres apart
- **WHEN** there is no district
- **THEN** `match` is `none`

#### Scenario: Places close together
- **GIVEN** a street drawn by points within 1.5 km of its middle one
- **WHEN** there is no district
- **THEN** `match` is `street`

### Requirement: A far village does not stand in
When a street name is that widely spread, an area with the same name SHALL count only within 12 km of the city centre.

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
For a name drawn by several points, the Locator SHALL answer with the one closest to the rest.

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

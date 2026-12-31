# Locator Specification

## Purpose
Turns the address words of one home into a map point and says how exact that point is, for new listings and for addresses the owner corrects. It does not draw pins, decide what is shown or store anything. A wrong point is worse than no point.

## Requirements

### Requirement: Answer shape
The Locator SHALL take an address and a district, either of which may be missing, and SHALL always answer with `lat`, `lon` (degrees, WGS 84), `match` and `name`. `match` is one of `building`, `street`, `area`, `district` or `none`. `lat`, `lon` and `name` are empty exactly when `match` is `none`.

#### Scenario: Nothing to go on
- **GIVEN** no district
- **WHEN** the address is empty
- **THEN** `match` is `none` and `lat`, `lon` and `name` are empty

#### Scenario: Any text is safe
- **WHEN** the address is emoji, punctuation or ten thousand characters
- **THEN** the Locator answers without failing
- **AND** the same input gives the same answer again

### Requirement: Named places
The Locator SHALL find the streets, buildings and areas that the address names, ignoring capital letters and accents, and SHALL report which kind it found.

#### Scenario: No accents, with house and alley numbers
- **GIVEN** a map with the street `Phố Hoa Sữa`
- **WHEN** the address is `12 ngõ 5 hoa sua` in `Cầu Giấy`
- **THEN** the point is on that street and `match` is `street`

#### Scenario: A building before a street of the same words
- **GIVEN** a map with a building `Tòa Hoa Sữa` and a street `Phố Tòa Hoa Sữa`
- **WHEN** the address is `tòa Hoa Sữa`
- **THEN** `match` is `building`

### Requirement: Words that place nothing
The Locator MUST NOT place a home by an alley or lane number, or by a general word such as `Hà Nội` or `chung cư`. A one-word name SHALL count only after `đường`, `phố`, `ngõ`, `ngách` or `hẻm`.

#### Scenario: Numbers and general words
- **GIVEN** a map with a lane called `Ngõ 72`
- **WHEN** the address is `ngõ 72, Hà Nội, chung cư` with no district
- **THEN** `match` is `none`

#### Scenario: One word after a road word
- **GIVEN** a map with the street `Đường Sen`
- **WHEN** the address is `đường Sen`
- **THEN** `match` is `street`

#### Scenario: One word on its own
- **GIVEN** a map with the street `Đường Sen`
- **WHEN** the address is `toà Sen`
- **THEN** `match` is `none`

### Requirement: Which name wins
When an address holds several names, the Locator SHALL prefer one given as a road, and otherwise the first, because addresses run from small to large. It SHALL use a name after `gần`, `sát` or `cạnh` only when nothing else matches.

#### Scenario: The road wins
- **GIVEN** a map with the area `Làng Cốm` and the street `Phố Hoa Sữa`
- **WHEN** the address is `Làng Cốm, đường Hoa Sữa`
- **THEN** the point is on `Phố Hoa Sữa`

#### Scenario: A nearby name comes last
- **GIVEN** the same map
- **WHEN** the address is `Làng Cốm, gần phố Hoa Sữa`
- **THEN** the point is in `Làng Cốm`

### Requirement: Known district
The Locator SHALL accept these districts, spelled so: Ba Đình, Hoàn Kiếm, Đống Đa, Hai Bà Trưng, Cầu Giấy, Tây Hồ, Thanh Xuân, Hoàng Mai, Long Biên, Hà Đông, Nam Từ Liêm, Bắc Từ Liêm, Thanh Trì, Gia Lâm, Đông Anh, Hoài Đức. Any other value counts as no district. When the district is known, a named point SHALL lie within that district's radius of its centre.

#### Scenario: The district picks between two streets
- **GIVEN** a street name used in Hà Đông and in Đông Anh
- **WHEN** the district is `Hà Đông`
- **THEN** the point is on the Hà Đông street

#### Scenario: The only street is elsewhere
- **GIVEN** a map whose only `Hoa Sữa` street is in Cầu Giấy
- **WHEN** the address is `Hoa Sữa` in `Đống Đa`
- **THEN** the point is the centre of Đống Đa and `match` is `district`

#### Scenario: A district that is not on the list
- **WHEN** the district is `toString` and the address names nothing
- **THEN** `match` is `none`

### Requirement: District as a fallback
When the district is known and no name fits, the Locator SHALL answer with the district's centre and `match` `district`. The district's own name in the address SHALL NOT count as a street there, unless a road word comes before it.

#### Scenario: Only the district helps
- **WHEN** the address is `168 ngõ nhỏ` in `Hoàng Mai`
- **THEN** the point is the centre of Hoàng Mai and `match` is `district`

#### Scenario: The district's name repeated in the address
- **GIVEN** a map with the street `Phố Cầu Giấy`
- **WHEN** the address is `Cầu Giấy` in `Cầu Giấy`
- **THEN** `match` is `district`

### Requirement: No district and several places
Without a district, the Locator SHALL give a point only for a name whose places all lie within 1.5 km of the most central one. When a street name is that widely spread, an area with the same name SHALL count only within 12 km of the city centre.

#### Scenario: Two streets far apart
- **GIVEN** a street name used in two places kilometres apart
- **WHEN** there is no district
- **THEN** `match` is `none`

#### Scenario: A far village does not stand in
- **GIVEN** such a street name, also used by a village more than 12 km out
- **WHEN** there is no district
- **THEN** `match` is `none`

#### Scenario: A village in the city does
- **GIVEN** such a street name, also used by a village within 12 km
- **WHEN** there is no district
- **THEN** `match` is `area`

### Requirement: Real points in Hanoi
The Locator MUST NOT invent a point. Every point SHALL be one the map data holds, or a district centre, and SHALL be inside Hanoi (latitude 20.5 to 21.4, longitude 105.2 to 106.1).

#### Scenario: A street with several points
- **GIVEN** a street drawn by several points
- **WHEN** it is matched
- **THEN** the answer is one of those points, the one closest to the rest

#### Scenario: The shipped map data
- **WHEN** every point in the shipped map data is checked
- **THEN** all are inside Hanoi

### Requirement: Nothing sent out
The Locator MUST NOT send an address anywhere, because it may hold a phone number or a person's name.

#### Scenario: No network
- **WHEN** an address is located
- **THEN** no other service is contacted

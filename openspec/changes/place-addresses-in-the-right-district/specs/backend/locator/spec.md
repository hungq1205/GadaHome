# Delta for Locator

## ADDED Requirements

### Requirement: District spellings
The Locator SHALL recognise a district however it is commonly written.

#### Scenario: With Quận in front
- **WHEN** the district is `quận cầu giấy`
- **THEN** it counts as Cầu Giấy

### Requirement: Nearby is not exact
The Locator MUST NOT report a name the home is only near as exactly as one it is on.

#### Scenario: Only a nearby street
- **WHEN** the address is `gần phố Hoa Sữa`
- **THEN** `match` is `area`

### Requirement: Bare district name
The Locator SHALL read a district's name with no road word as the district, not as a street of that name.

#### Scenario: District name without a district field
- **GIVEN** a map with the street `Phố Cầu Giấy`
- **WHEN** the address is `ngõ 9, Cầu Giấy` with no district
- **THEN** the home is placed in the district, not on that street

## MODIFIED Requirements

### Requirement: Known district
The Locator SHALL accept these districts, spelled so: Ba Đình, Hoàn Kiếm, Đống Đa, Hai Bà Trưng, Cầu Giấy, Tây Hồ, Thanh Xuân, Hoàng Mai, Long Biên, Hà Đông, Nam Từ Liêm, Bắc Từ Liêm, Thanh Trì, Gia Lâm, Đông Anh, Hoài Đức. Any other value counts as no district. When the district is known, a named point SHALL lie inside that district's border.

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

#### Scenario: Just over the border
- **GIVEN** a street just outside Cầu Giấy and near its centre
- **WHEN** the address names it in `Cầu Giấy`
- **THEN** the street is not used

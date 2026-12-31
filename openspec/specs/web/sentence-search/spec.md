# Sentence search Specification

## Purpose
Turns a sentence written in Vietnamese, with or without accents, into search filters. It runs in the browser with fixed word rules and does not search.

## Requirements

### Requirement: Kind from the sentence
A kind of home SHALL be set when the sentence names it, and otherwise only as in "A price no chosen kind has".

#### Scenario: A room wished
- **WHEN** the sentence is `phòng trọ Cầu Giấy`
- **THEN** the kind is rooms

### Requirement: A price no chosen kind has
When the sentence names no kind and its price fits no chosen kind, both houses and rooms SHALL be searched.

#### Scenario: A small price
- **GIVEN** houses are chosen
- **WHEN** the sentence is `dưới 5 triệu ở Đống Đa`
- **THEN** both houses and rooms are searched

#### Scenario: A price that fits
- **GIVEN** rooms are chosen
- **WHEN** the sentence is `dưới 5 triệu`
- **THEN** the kind is left as chosen

### Requirement: Prices as written
Prices SHALL be read the way people write them, such as `3tr5`, `3 triệu rưỡi`, `4 củ` and ranges.

#### Scenario: A half
- **WHEN** the sentence is `phòng trọ dưới 3tr5`
- **THEN** the upper limit is 3.5 million

#### Scenario: A range
- **WHEN** the sentence is `nhà riêng từ 12 đến 18 triệu`
- **THEN** the price is from 12 to 18 million

### Requirement: A bare price is an upper limit
A price with no word such as `trên`, `từ` or `tầm` before it SHALL be read as the most the visitor will pay.

#### Scenario: Just a figure
- **WHEN** the sentence is `phòng trọ 4tr`
- **THEN** the upper limit is 4 million

### Requirement: District from the sentence
A district SHALL be read only when the sentence names it in whole words.

#### Scenario: A district
- **WHEN** the sentence is `nhà ở Long Biên`
- **THEN** the district is Long Biên

#### Scenario: Letters inside other words
- **WHEN** the sentence is `nhà ở phố Tây Hoà`
- **THEN** no district is read

### Requirement: Bedrooms from the sentence
A number of bedrooms the sentence names SHALL be read.

#### Scenario: Three bedrooms
- **WHEN** the sentence is `3 phòng ngủ`
- **THEN** bedrooms are 3

#### Scenario: Five bedrooms
- **WHEN** the sentence is `5 phòng ngủ`
- **THEN** bedrooms are `4+`

### Requirement: Renting a room is not one bedroom
Asking to rent one room MUST NOT be read as one bedroom.

#### Scenario: One room wanted
- **WHEN** the sentence is `cần thuê 1 phòng`
- **THEN** no number of bedrooms is set

### Requirement: Streets only from listings
A street SHALL be read only when a loaded listing has it.

#### Scenario: A listed street
- **GIVEN** a listing on `Trần Duy Hưng`
- **WHEN** the sentence is `phòng trọ Trần Duy Hưng`
- **THEN** the street is found

#### Scenario: Ordinary words
- **WHEN** the sentence is `phòng đẹp thoáng mát yên tĩnh`
- **THEN** no street is set

### Requirement: Accents are optional
A wish SHALL be understood with or without accents, apart from the words in "Some words need accents".

#### Scenario: No accents
- **GIVEN** a listing on `Trần Duy Hưng`
- **WHEN** the sentence is `phong tro tran duy hung`
- **THEN** the street is found

### Requirement: Some words need accents
A lone `vườn` or `sân` SHALL be read as a yard only when written with its accents.

#### Scenario: With accents
- **WHEN** the sentence is `nhà sân rộng`
- **THEN** the yard filter is on

#### Scenario: Without accents
- **WHEN** the sentence is `nha san rong`
- **THEN** the yard filter is off

### Requirement: Amenities
Pets, furniture, a yard and parking SHALL be read.

#### Scenario: Pets and a yard
- **WHEN** the sentence is `có sân vườn, nuôi mèo`
- **THEN** the yard and pet filters are on

#### Scenario: Furniture and parking
- **WHEN** the sentence is `đủ đồ, có chỗ để xe`
- **THEN** the furniture and parking filters are on

#### Scenario: An airport is not a yard
- **WHEN** the sentence is `nhà gần sân bay`
- **THEN** the yard filter is off

### Requirement: Nothing guessed
What the sentence does not say MUST NOT set a filter.

#### Scenario: Unknown words
- **WHEN** the sentence says nothing the rules know
- **THEN** no filter is set

# Sentence search Specification

## Purpose
Turns a sentence written in Vietnamese, with or without accents, into search filters. It runs in the browser with fixed word rules and does not search.

## Requirements

### Requirement: Kind from the sentence
A kind SHALL be set only when the sentence names it, or when its price fits no chosen kind, in which case houses and rooms are both searched.

#### Scenario: A small price
- **GIVEN** houses are chosen
- **WHEN** the sentence is `dưới 5 triệu ở Đống Đa`
- **THEN** both houses and rooms are searched

### Requirement: Prices as written
Prices SHALL be read the way people write them, such as `3tr5`, `3 triệu rưỡi`, `4 củ` and ranges. A bare price is an upper limit.

#### Scenario: A half
- **WHEN** the sentence is `phòng trọ dưới 3tr5`
- **THEN** the upper limit is 3.5 million

### Requirement: District and bedrooms
A named district and number of bedrooms SHALL be read.

#### Scenario: A house wish
- **WHEN** the sentence is `3 phòng ngủ ở Long Biên`
- **THEN** bedrooms are 3 and the district is Long Biên

### Requirement: Renting a room is not one bedroom
Asking to rent one room MUST NOT be read as one bedroom.

#### Scenario: One room wanted
- **WHEN** the sentence is `cần thuê 1 phòng`
- **THEN** no number of bedrooms is set

### Requirement: Streets only from listings
A street SHALL be read only when a loaded listing has it.

#### Scenario: Ordinary words
- **WHEN** the sentence is `phòng đẹp thoáng mát yên tĩnh`
- **THEN** no street is set

### Requirement: Accents are optional
A wish SHALL be understood with or without accents. A few words, such as a lone `vườn` or `sân` for a yard, are read only with accents.

#### Scenario: No accents
- **GIVEN** a listing on `Trần Duy Hưng`
- **WHEN** the sentence is `phong tro tran duy hung`
- **THEN** the street is found

### Requirement: Amenities
Pets, furniture, a yard and parking SHALL be read.

#### Scenario: Pets and a yard
- **WHEN** the sentence is `có sân vườn, nuôi mèo`
- **THEN** the yard and pet filters are on

### Requirement: Nothing guessed
What the sentence does not say MUST NOT set a filter.

#### Scenario: Unknown words
- **WHEN** the sentence says nothing the rules know
- **THEN** no filter is set

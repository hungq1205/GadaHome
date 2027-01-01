# Spec Delta

## Purpose
Keeps the places around homes, such as schools, markets and bus stops, lets the owner correct or hide them, and gives
the shown ones to visitors. It does not collect map data.

## ADDED Requirements

### Requirement: PLA-01 What a place is
A place SHALL have a name, a map point and one of the kinds `gym`, `school`, `market`, `coffee` and `bus`.

#### Scenario: A kind that is not known
- **WHEN** a file holds a place of kind `casino`
- **THEN** it is left out and the load says why

### Requirement: PLA-02 A place loaded again is updated
A place with the same source and source id SHALL be updated, not added a second time.

#### Scenario: A new name
- **GIVEN** a loaded place
- **WHEN** a newer file gives it another name
- **THEN** there is one place, with the new name

### Requirement: PLA-03 Edits by hand stay
A change made by hand SHALL stay when the place is loaded again.

#### Scenario: Reloaded after a rename
- **GIVEN** a place renamed by hand
- **WHEN** the file is loaded again
- **THEN** the name typed by hand is kept

### Requirement: PLA-04 Hidden places are not given out
Visitors SHALL NOT be given a hidden place.

#### Scenario: A hidden school
- **GIVEN** a place hidden by hand
- **WHEN** a visitor asks for the places
- **THEN** it is not among them

### Requirement: PLA-05 Places added by hand
The owner SHALL be able to add a place that no map has.

#### Scenario: A new coffee shop
- **WHEN** a place is added by hand
- **THEN** visitors are given it, with `owner` as its source

### Requirement: PLA-06 A load says what it did
A load SHALL count the places added and updated, and say why each other one was left out.

#### Scenario: One good and one broken
- **GIVEN** a file with a good place and one with no point
- **WHEN** it is loaded
- **THEN** one is added and one is listed as left out

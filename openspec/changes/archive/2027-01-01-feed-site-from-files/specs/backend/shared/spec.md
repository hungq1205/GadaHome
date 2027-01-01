# Spec Delta

## ADDED Requirements

### Requirement: SHA-15 A data file says what it is
A homes or places file that does not name its format and a known version SHALL be refused whole.

#### Scenario: The wrong file
- **WHEN** a places file is read as a homes file
- **THEN** it is refused

### Requirement: SHA-16 One broken entry is left out alone
An entry that lacks its identity or a known kind, or repeats an earlier one, SHALL be left out with the reason, and the others kept.

#### Scenario: A home with no post id
- **GIVEN** a file with a good home and a home with no post id
- **WHEN** it is checked
- **THEN** the good one is kept

### Requirement: SHA-17 A wrong value is never guessed
A value of the wrong type SHALL be left unknown or kept as written.

#### Scenario: A hidden price
- **WHEN** a home has the price `5x`
- **THEN** it has no price, and `5x` is kept as written

### Requirement: SHA-18 Text from a file cannot do harm
The check SHALL remove phone numbers from text a card shows, markup characters from place names, and links that are not web links.

#### Scenario: A hostile place
- **WHEN** a place name holds a tag and a phone number
- **THEN** neither reaches the name

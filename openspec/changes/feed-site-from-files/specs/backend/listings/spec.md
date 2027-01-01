# Spec Delta

## MODIFIED Requirements

### Requirement: LIS-02 Only numbers above zero
For a numeric value, anything but a number above 0 SHALL be left empty and kept as written beside the listing, except a parking fee of 0, which means free.

#### Scenario: A price of zero
- **GIVEN** a room with a price of 0
- **WHEN** it is stored
- **THEN** its price is empty
- **AND** the 0 is kept beside the listing

#### Scenario: Free parking
- **WHEN** a room is stored with a parking fee of 0
- **THEN** its parking fee is 0

## ADDED Requirements

### Requirement: LIS-43 Terms of the rent
A listing SHALL keep a private kitchen, a parking fee, a contract length, a lease takeover and a short stay, and give them on its card.

#### Scenario: A room with terms
- **GIVEN** a room with a private kitchen and a six month contract
- **WHEN** its card is asked for
- **THEN** the card holds both

### Requirement: LIS-44 Saving a home again updates it
A home saved again from the same post SHALL take the new values, keeping changes by hand and a hidden or expired status.

#### Scenario: A corrected price
- **GIVEN** a stored room
- **WHEN** it is saved again with another price
- **THEN** there is one room, with the new price

#### Scenario: Taken off before
- **GIVEN** a room hidden by hand
- **WHEN** it is saved again
- **THEN** it stays hidden

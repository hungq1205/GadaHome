# Spec Delta

## MODIFIED Requirements

### Requirement: LIS-11 When a listing is shown
A listing SHALL be published by itself only when it has a map point, a price and a way to reach someone, which is a phone number, the poster link or the post link.

#### Scenario: A point and a phone number
- **GIVEN** a home with a point, a price and a phone number
- **WHEN** it is stored
- **THEN** it is published

#### Scenario: No phone number
- **GIVEN** a home with a point, a price and a post link but no phone number
- **WHEN** it is stored
- **THEN** it is published

### Requirement: LIS-12 Held for review
A listing that lacks a map point, a price or a way to reach someone SHALL be held for review, unless its number is blocked.

#### Scenario: No way to reach anyone
- **GIVEN** a home with a point and a price but no phone and no link
- **WHEN** it is stored
- **THEN** it is held for review

#### Scenario: No point
- **GIVEN** a home with a price and a phone number but no point
- **WHEN** it is stored
- **THEN** it is held for review

#### Scenario: No price
- **GIVEN** a home with a point and a phone number, whose price is written as "5x"
- **WHEN** it is stored
- **THEN** it is held for review

### Requirement: LIS-13 Rough listings are still shown
A district-only point SHALL NOT hold a listing.

#### Scenario: District centre and no price
- **GIVEN** a home with a district-only point, a phone number and no price
- **WHEN** it is stored
- **THEN** it is held for its price, not for its point

#### Scenario: District centre with a price
- **GIVEN** a home with a district-only point, a price and a phone number
- **WHEN** it is stored
- **THEN** it is published

## ADDED Requirements

### Requirement: LIS-43 Reviewed listings are marked
A listing SHALL be marked as reviewed once the owner has published, kept, hidden or blocked it, without keeping when.

#### Scenario: Published by the owner
- **GIVEN** a held listing
- **WHEN** the owner publishes it
- **THEN** it counts as reviewed

### Requirement: LIS-44 Shown listings stay shown
A listing published before a price was needed SHALL stay published.

#### Scenario: An older listing
- **GIVEN** a published listing with no price
- **WHEN** this version starts
- **THEN** the listing is still published

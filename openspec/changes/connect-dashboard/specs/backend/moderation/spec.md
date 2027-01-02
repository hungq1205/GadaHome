# Spec Delta

## MODIFIED Requirements

### Requirement: MOD-08 Review page needs a token
The dashboard SHALL be served by the backend only when the owner set a token of 16 characters or more.

#### Scenario: No token set
- **GIVEN** no token
- **WHEN** `/dashboard` is asked for
- **THEN** it does not exist

#### Scenario: The old address
- **GIVEN** a token is set
- **WHEN** `/review` is opened
- **THEN** it leads to the dashboard

## ADDED Requirements

### Requirement: MOD-29 Approve without a price
The owner SHALL be able to publish a listing that has no price.

#### Scenario: Price on request
- **GIVEN** a held listing with a point and a phone number but no price
- **WHEN** the owner approves it
- **THEN** it is published

### Requirement: MOD-30 Every field can be corrected
The owner SHALL be able to correct every field that is shown for a listing, and its kind.

#### Scenario: A wrong kind
- **GIVEN** a room that was read as a house
- **WHEN** the owner changes its kind
- **THEN** it is a room, also after its post is seen again

### Requirement: MOD-31 The queue says why
For each held listing the queue SHALL say what is missing: the location, the price or the contact.

#### Scenario: Two things missing
- **GIVEN** a held listing with no point and no price
- **WHEN** the owner opens the queue
- **THEN** both are named

### Requirement: MOD-32 Rooms of one post stay together
The queue SHALL give the listings of one post together, and each SHALL be settled by itself.

#### Scenario: Three rooms
- **GIVEN** a post with three rooms, two of them held
- **WHEN** the owner publishes one
- **THEN** the other is still held

### Requirement: MOD-33 A decision can be taken back
The owner SHALL be able to put a listing back to how it was before the last decision.

#### Scenario: Hidden by mistake
- **GIVEN** a listing the owner has just hidden
- **WHEN** the owner takes it back
- **THEN** it has its earlier status and its reports are open again

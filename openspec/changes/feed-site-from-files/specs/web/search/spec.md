# Spec Delta

## MODIFIED Requirements

### Requirement: SEA-01 Samples never mix with real listings
Sample homes and sample places MUST NOT be shown beside real listings.

#### Scenario: Real listings
- **GIVEN** the site has real homes and no real places
- **WHEN** the search page opens
- **THEN** only real homes are shown and no nearby places

## ADDED Requirements

### Requirement: SEA-33 Data files replace samples
When a homes or places file is beside the site, the site SHALL show what it holds instead of the matching samples.

#### Scenario: A homes file
- **GIVEN** a homes file with one room
- **WHEN** the site opens
- **THEN** that room is shown and no sample

### Requirement: SEA-34 A home from a file must be reachable
A home from a file with no map point or no way to reach someone SHALL NOT be shown.

#### Scenario: No contact
- **GIVEN** a home with no phone and no link
- **WHEN** the file is read
- **THEN** it is left out

### Requirement: SEA-35 A broken file is said
When a data file is there but cannot be read, the site SHALL say it could not load instead of showing samples.

#### Scenario: Half a file
- **GIVEN** a homes file cut in the middle
- **WHEN** the site opens
- **THEN** it says the listings could not load

### Requirement: SEA-36 A real place shows only what is known
A real place SHALL show only the facts given for it, and none of the sample descriptions.

#### Scenario: A school with one fact
- **GIVEN** a school whose level is the only fact
- **WHEN** it is opened
- **THEN** only the level is shown

### Requirement: SEA-37 Terms of the rent are shown
A listing's page SHALL show the kitchen, parking fee, contract length, lease takeover and short stay that are known.

#### Scenario: Free parking
- **GIVEN** a room with a parking fee of 0
- **WHEN** its page is opened
- **THEN** parking is shown as free

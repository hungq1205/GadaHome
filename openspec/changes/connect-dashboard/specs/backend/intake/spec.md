# Spec Delta

## MODIFIED Requirements

### Requirement: INT-06 Same post twice
A post already taken, with the same words, SHALL change no listing.

#### Scenario: Taken again
- **GIVEN** a post already taken
- **WHEN** it is taken again with the same words
- **THEN** the answer says it was skipped

#### Scenario: Import run twice
- **GIVEN** two labelled posts already imported
- **WHEN** the import runs again
- **THEN** both are counted as skipped

## ADDED Requirements

### Requirement: INT-12 Every sighting is counted once
Each time a post is taken Intake SHALL record its group, the time, and whether it was new, an update or a duplicate.

#### Scenario: Seen for the first time
- **WHEN** a post with new words is taken
- **THEN** it counts as new

#### Scenario: Nothing new
- **GIVEN** a post already taken
- **WHEN** it is taken again with the same words
- **THEN** it counts as a duplicate

#### Scenario: The same words in another group
- **GIVEN** a post already taken
- **WHEN** another post with the same words is taken
- **THEN** it counts as a duplicate

### Requirement: INT-13 An update keeps the old words
When a known post comes back with other words, Intake SHALL keep both and count an update.

#### Scenario: A new price
- **GIVEN** a post offering a room for 3 million
- **WHEN** the same post comes back offering it for 3.5 million
- **THEN** both texts are kept
- **AND** it counts as an update

### Requirement: INT-14 An update corrects its listings
An update SHALL change the listings of its post to what is read now, except what the owner has set by hand.

#### Scenario: The price went up
- **GIVEN** a published listing at 3 million
- **WHEN** its post is updated to 3.5 million
- **THEN** the listing shows 3.5 million

#### Scenario: The owner typed the price
- **GIVEN** a listing whose price the owner set
- **WHEN** its post is updated with another price
- **THEN** the owner's price stays

### Requirement: INT-15 A post knows its group
Intake SHALL keep the number of the group a post came from, when it is known.

#### Scenario: A renamed group
- **GIVEN** posts from a group with a number
- **WHEN** the group gets another name
- **THEN** its older and newer posts still count together

### Requirement: INT-16 The owner can list posts
The owner SHALL be able to list posts, newest first, by status, by groups and by words, each with what was read from it, its photos and its sightings.

#### Scenario: One group
- **GIVEN** posts from two groups
- **WHEN** the owner lists one group
- **THEN** only its posts are given

#### Scenario: No token
- **WHEN** someone lists posts without the token
- **THEN** nothing is given

### Requirement: INT-17 The owner can count sightings
The owner SHALL get, for any set of groups and time range, how many posts were crawled, new, updated and duplicate.

#### Scenario: It adds up
- **GIVEN** any set of groups and time range
- **WHEN** the owner asks for the counts
- **THEN** crawled is the sum of new, updated and duplicate

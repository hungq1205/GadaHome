# Intake Specification

## Purpose
Gets a post into the system in one fixed order of steps. Today the only way in is a command the owner runs on collected and labelled posts. It does not collect or read posts.

## Requirements

### Requirement: Labelled posts are imported
The importer SHALL send every labelled post through the same steps, joined with its collected post.

#### Scenario: A labelled post with photos
- **GIVEN** a labelled post and its collected post with photos
- **WHEN** the import runs
- **THEN** the listing has those photos

### Requirement: Import reports its counts
The importer SHALL report how many posts were added, skipped and joined, and how many homes were published, held and blocked.

#### Scenario: A post and its repost
- **GIVEN** a labelled post and a repeat of it
- **WHEN** the import runs
- **THEN** the report says two posts, one joined and one home published

### Requirement: Oldest posts first
The importer SHALL send posts oldest first, counting an undated post as oldest.

#### Scenario: Out of order files
- **GIVEN** a file that lists a newer post before an older one
- **WHEN** the import runs
- **THEN** the older one is taken first

#### Scenario: A post with no date
- **GIVEN** a dated post listed before an undated one
- **WHEN** the import runs
- **THEN** the undated one is taken first

### Requirement: Post identity
A post SHALL be known by the app's own post id when the collected post has one, and otherwise by the label's source and row.

#### Scenario: A post with an id
- **GIVEN** a collected post with a Facebook id
- **WHEN** it is imported
- **THEN** it is stored under that id

#### Scenario: A post without an id
- **GIVEN** a collected post with no id
- **WHEN** it is imported
- **THEN** it is stored under the label's source and row

### Requirement: Import ends with a sweep
After an import from the command line, published listings older than 30 days SHALL be taken off the map at once.

#### Scenario: Old collected posts
- **GIVEN** a collected post 40 days old
- **WHEN** the import command finishes
- **THEN** its listing is expired

### Requirement: Original post kept
Intake SHALL keep the post as it was collected, and what was read from it, whatever later happens to the listing.

#### Scenario: Listing removed
- **GIVEN** an imported post
- **WHEN** its listing is hidden
- **THEN** the post text and what was read from it are still stored

### Requirement: All or nothing
Everything for one post SHALL be stored together, or none of it.

#### Scenario: A failure half way
- **GIVEN** a post whose second home cannot be stored
- **WHEN** it is taken
- **THEN** nothing of that post is kept
- **AND** it can be taken again

### Requirement: Same post twice
A post already taken SHALL change nothing.

#### Scenario: Taken again
- **GIVEN** a post already taken
- **WHEN** it is taken again
- **THEN** the answer says it was skipped

#### Scenario: Import run twice
- **GIVEN** two labelled posts already imported
- **WHEN** the import runs again
- **THEN** both are counted as skipped

### Requirement: Word-for-word repeats join
A post whose words are the same, ignoring capital letters and extra spaces, SHALL join the first listing instead of making a new one.

#### Scenario: A repost
- **GIVEN** a listing from a post
- **WHEN** the same words are posted four days later
- **THEN** there is still one listing

### Requirement: Only homes become listings
Intake SHALL store only houses, rooms and shared beds as listings.

#### Scenario: A shop for rent
- **WHEN** what was read from a post is a shop
- **THEN** no listing is made

### Requirement: Blocked numbers stay hidden
A home whose phone number is blocked SHALL be stored hidden.

#### Scenario: A new post from a blocked number
- **GIVEN** a blocked number
- **WHEN** a new post with that number is taken
- **THEN** its listing is hidden

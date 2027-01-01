# Spec Delta

## ADDED Requirements

### Requirement: INT-12 A homes file is loaded
A homes file SHALL go through the same steps as other posts, each home keeping its position in the post and the map point the file gives.

#### Scenario: Two rooms of one post
- **GIVEN** a file with rooms 0 and 2 of a post, each with a point
- **WHEN** it is loaded
- **THEN** both are stored at their points

### Requirement: INT-13 A newer file updates
Loading a post already taken from a homes file SHALL update its homes.

#### Scenario: Loaded twice with a correction
- **GIVEN** a loaded file
- **WHEN** it is loaded again with another price
- **THEN** the home has the new price

### Requirement: INT-14 A failed post does not stop a load
When one post cannot be stored, the load SHALL count it and store the others.

#### Scenario: One bad post
- **GIVEN** a file where one post cannot be stored
- **WHEN** it is loaded
- **THEN** the other posts are stored and the failure is reported

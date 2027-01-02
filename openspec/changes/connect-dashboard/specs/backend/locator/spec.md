# Spec Delta

## MODIFIED Requirements

### Requirement: LOC-23 The middle point of a name
Of the several points of a name, the answer SHALL be the one closest to the rest. For a street it SHALL be the one closest to half way between its ends, north to south and east to west.

#### Scenario: A street with three points
- **GIVEN** a street drawn by three points in a line
- **WHEN** it is matched
- **THEN** the answer is the middle one

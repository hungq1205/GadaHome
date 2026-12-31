# Pin placer Specification

## Purpose
Decides which homes share a pin on the map so that pins do not cover each other. It does not find points or draw anything.

## Requirements

### Requirement: Every home has one group
Every home given SHALL be in exactly one group.

#### Scenario: Three homes
- **GIVEN** homes `a`, `b` and `c`
- **WHEN** they are grouped
- **THEN** each appears once

### Requirement: Close homes share a group
A home closer than 44 px on screen to a group's first home SHALL join that group.

#### Scenario: Ten pixels apart
- **GIVEN** homes at 0 and 10 px
- **WHEN** they are grouped
- **THEN** they share a group

### Requirement: Other homes start a group
A home that is not that close to the first home of any group SHALL start its own group.

#### Scenario: Far off
- **GIVEN** homes at 0 and 100 px
- **WHEN** they are grouped
- **THEN** each has its own group

#### Scenario: Exactly 44 px
- **GIVEN** homes at 0 and 44 px
- **WHEN** they are grouped
- **THEN** each has its own group

#### Scenario: Close to a member only
- **GIVEN** homes at 0, 40 and 80 px
- **WHEN** they are grouped
- **THEN** the third has its own group

### Requirement: Steady groups
The same homes in the same order at the same places SHALL give the same groups.

#### Scenario: Grouped twice
- **WHEN** the same homes are grouped again
- **THEN** the groups are the same

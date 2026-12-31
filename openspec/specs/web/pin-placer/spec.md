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
A home closer than 44 px on screen to a group's first home SHALL join that group, and otherwise SHALL start its own.

#### Scenario: On a line
- **GIVEN** homes at 0, 10 and 100 px
- **WHEN** they are grouped
- **THEN** the first two share a group and the third has its own

### Requirement: Steady groups
The same homes in the same order at the same places SHALL give the same groups.

#### Scenario: Grouped twice
- **WHEN** the same homes are grouped again
- **THEN** the groups are the same

# Pin placer Specification

## Purpose
Decides which homes share a pin on the map so that pins do not cover each other. It does not find points or draw anything.

This section is the big picture. The numbers, such as PIN-01, point to the requirements below, which hold the detail.

**Which homes share a pin (01, 02)**

![A home joins a group only when it is closer than 44 px to the first home of the group](grouping.svg)

| Step | Requirements |
| --- | --- |
| Group | [PIN-01](#requirement-pin-01-close-homes-share-a-group) Close homes share a group<br>[PIN-02](#requirement-pin-02-other-homes-start-a-group) Other homes start a group |
| Always true | [PIN-03](#requirement-pin-03-every-home-has-one-group) Every home has one group<br>[PIN-04](#requirement-pin-04-steady-groups) Steady groups |

## Requirements

### Requirement: PIN-01 Close homes share a group
A home closer than 44 px on screen to a group's first home SHALL join that group.

#### Scenario: Ten pixels apart
- **GIVEN** homes at 0 and 10 px
- **WHEN** they are grouped
- **THEN** they share a group

### Requirement: PIN-02 Other homes start a group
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

### Requirement: PIN-03 Every home has one group
Every home given SHALL be in exactly one group.

#### Scenario: Three homes
- **GIVEN** homes `a`, `b` and `c`
- **WHEN** they are grouped
- **THEN** each appears once

### Requirement: PIN-04 Steady groups
The same homes in the same order at the same places SHALL give the same groups.

#### Scenario: Grouped twice
- **WHEN** the same homes are grouped again
- **THEN** the groups are the same

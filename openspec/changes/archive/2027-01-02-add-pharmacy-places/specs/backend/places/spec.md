# Spec Delta

## MODIFIED Requirements

### Requirement: PLA-01 What a place is
A place SHALL have a name, a map point and one of the kinds `gym`, `school`, `market`, `coffee`, `bus` and `pharmacy`.

#### Scenario: A kind that is not known
- **WHEN** a file holds a place of kind `casino`
- **THEN** it is left out and the load says why

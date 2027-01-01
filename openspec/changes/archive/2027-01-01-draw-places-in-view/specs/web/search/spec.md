# Spec Delta

## ADDED Requirements

### Requirement: SEA-38 Places are drawn where the map looks
The map SHALL draw only the places in view, from zoom 12.

#### Scenario: A place far away
- **GIVEN** the map looks at one district
- **WHEN** it is drawn
- **THEN** a school across the city has no marker

### Requirement: SEA-39 A long list of places is thinned
With more than 300 places, the map SHALL show them from zoom 14, one for each 100 pixel square until zoom 17.

#### Scenario: Two cafés side by side
- **GIVEN** 400 places, two of them a few steps apart
- **WHEN** the map is at zoom 15
- **THEN** one of the two is drawn
- **AND** at zoom 17 both are

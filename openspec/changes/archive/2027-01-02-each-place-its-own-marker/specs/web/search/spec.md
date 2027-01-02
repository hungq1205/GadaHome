# Spec Delta

## REMOVED Requirements

### Requirement: SEA-39 A long list of places is thinned
**Reason**: The owner does not want places grouped.
**Migration**: SEA-40 takes its place.

## ADDED Requirements

### Requirement: SEA-40 A long list of places shows close up
With more than 300 places, the map SHALL show them from zoom 16, each with a marker of its own.

#### Scenario: Two cafés side by side
- **GIVEN** 400 places, two of them on the same spot
- **WHEN** the map is at zoom 16
- **THEN** both have a marker

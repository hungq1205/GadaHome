## ADDED Requirements

### Requirement: SEA-32 Grouped pins show their number
A pin that stands for several homes SHALL show how many they are in place of a home icon.

#### Scenario: A house and two rooms
- **GIVEN** a house and two rooms close enough to share one pin
- **WHEN** the map is drawn
- **THEN** the pin shows `3` and no house or room icon

#### Scenario: Apart again
- **GIVEN** that pin
- **WHEN** the visitor zooms in until each home has its own pin
- **THEN** each pin shows the icon of its home

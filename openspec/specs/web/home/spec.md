# Front page Specification

## Purpose
The first page: a box where a visitor writes what they are looking for, a few filters and a row of homes. It hands the wish to the search page.

## Requirements

### Requirement: The wish fills the filters
What a visitor writes SHALL set the matching filters as they type. A filter the visitor clicked SHALL win until the text says something new about it.

#### Scenario: Typing a price
- **WHEN** the visitor writes `phòng trọ dưới 4tr`
- **THEN** the price filter shows up to 4 million

#### Scenario: A click wins
- **GIVEN** the visitor clicked 2 bedrooms
- **WHEN** they keep typing about price
- **THEN** 2 bedrooms stays chosen

### Requirement: Search from the front page
Submitting SHALL open the search page with the typed text and the chosen filters.

#### Scenario: Submit
- **GIVEN** the wish `nhà ở Tây Hồ dưới 20tr`
- **WHEN** the visitor submits
- **THEN** the search page opens filtered to Tây Hồ up to 20 million

### Requirement: No empty picture row
With real listings, the row SHALL show at most 12 houses that have a photo, and SHALL be hidden when no house has one. Rooms are not shown in it.

#### Scenario: No photos
- **GIVEN** real listings without photos
- **WHEN** the front page opens
- **THEN** there is no row of homes

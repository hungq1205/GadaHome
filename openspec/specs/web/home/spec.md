# Front page Specification

## Purpose
The first page: a box where a visitor writes what they are looking for, a few filters and a row of homes. It hands the wish to the search page.

This section is the big picture. The numbers, such as HOM-01, point to the requirements below, which hold the detail.

| Step | Requirements |
| --- | --- |
| Write or click | [HOM-01](#requirement-hom-01-the-wish-fills-the-filters) The wish fills the filters<br>[HOM-02](#requirement-hom-02-a-click-wins-over-the-text) A click wins over the text |
| Send it | [HOM-03](#requirement-hom-03-search-from-the-front-page) Search from the front page |
| Browse | [HOM-04](#requirement-hom-04-picture-row) Picture row<br>[HOM-05](#requirement-hom-05-no-empty-picture-row) No empty picture row |

## Requirements

### Requirement: HOM-01 The wish fills the filters
What a visitor writes SHALL set the matching filters as they type.

#### Scenario: Typing a price
- **WHEN** the visitor writes `phòng trọ dưới 4tr`
- **THEN** the price filter shows up to 4 million

### Requirement: HOM-02 A click wins over the text
A filter the visitor clicked SHALL hold until the text says something new about it.

#### Scenario: Typing on
- **GIVEN** the visitor clicked 2 bedrooms
- **WHEN** they keep typing about price
- **THEN** 2 bedrooms stays chosen

#### Scenario: The text changes its mind
- **GIVEN** the visitor clicked 2 bedrooms
- **WHEN** they then write `3 phòng ngủ`
- **THEN** 3 bedrooms is chosen

### Requirement: HOM-03 Search from the front page
Submitting SHALL open the search page with the typed text and the chosen filters.

#### Scenario: Submit
- **GIVEN** the wish `nhà ở Tây Hồ dưới 20tr`
- **WHEN** the visitor submits
- **THEN** the search page opens filtered to Tây Hồ up to 20 million

### Requirement: HOM-04 Picture row
With real listings, the row of homes SHALL show only houses that have a photo, at most 12.

#### Scenario: Many houses and rooms
- **GIVEN** 20 real houses with photos and some rooms
- **WHEN** the front page opens
- **THEN** the row shows 12 houses and no room

### Requirement: HOM-05 No empty picture row
With real listings, the row SHALL be hidden when no house has a photo.

#### Scenario: No photos
- **GIVEN** real listings without photos
- **WHEN** the front page opens
- **THEN** there is no row of homes

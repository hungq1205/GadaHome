# Search page Specification

## Purpose
The list, the map, the filters and one listing's own page. It takes listings from the backend when an address for it is set, and otherwise shows samples.

## Requirements

### Requirement: Contact is asked for on open
The site SHALL ask for a listing's phone number and post text only when the visitor opens it.

#### Scenario: Browsing
- **GIVEN** real listings
- **WHEN** the visitor scrolls the list without opening one
- **THEN** no contact is requested

### Requirement: Names cannot become markup
Names that come from posts MUST be escaped before they reach the page.

#### Scenario: A hostile name
- **GIVEN** a home whose name holds a script tag
- **WHEN** its pin is drawn
- **THEN** the tag is shown as text

### Requirement: Samples never mix with real listings
Sample homes and sample places MUST NOT be shown beside real listings.

#### Scenario: Real listings
- **GIVEN** the site reads from the backend
- **WHEN** the search page opens
- **THEN** only real listings are shown and no nearby places

### Requirement: Loading failure
When listings cannot load, the site SHALL say so and offer to try again.

#### Scenario: Server away
- **GIVEN** the backend does not answer
- **WHEN** the site opens
- **THEN** it says the listings could not load and shows a retry button

### Requirement: The map never holds the search up
The search page SHALL NOT wait more than 3.5 seconds for the map background.

#### Scenario: Slow map pictures
- **GIVEN** the map pictures do not arrive
- **WHEN** 3.5 seconds have passed
- **THEN** the page goes on without them

### Requirement: Cards are drawn in steps
The list SHALL draw 30 cards at a time and more as the visitor scrolls.

#### Scenario: Many matches
- **GIVEN** 200 matching homes
- **WHEN** the list opens
- **THEN** the first 30 cards are drawn

### Requirement: Price filter
A price slider pushed to its end SHALL set no limit on that side. A home with no price SHALL show only while neither side has a limit.

#### Scenario: The top end
- **GIVEN** the upper slider at its end
- **WHEN** the list is filtered
- **THEN** a home at 60 million still shows

#### Scenario: No price
- **GIVEN** a home with no price
- **WHEN** an upper limit is set
- **THEN** it is not listed

### Requirement: Amenity filters
An amenity ticked for one kind of home SHALL narrow only that kind. A yard matches a balcony or a yard.

#### Scenario: Washer for rooms
- **GIVEN** houses and rooms are both chosen
- **WHEN** the visitor ticks washer under rooms
- **THEN** only the rooms are narrowed

### Requirement: Nothing matches
When nothing matches, the page SHALL say so and offer to clear the filters, and keep working.

#### Scenario: No results
- **WHEN** the filters match no home
- **THEN** the list says none match and offers to clear them

### Requirement: Page addresses
The search page SHALL have the address `#/search`, or `#/search/room` or `#/search/house` for one kind, and each listing its own `#/search/<kind>/<id>`.

#### Scenario: A shared link
- **WHEN** someone opens the address of a room
- **THEN** that room's own page opens

### Requirement: Ways to reach
An opened listing SHALL offer to call the post's phone number, or to message the poster when the post has no number. The listing's own page SHALL also offer a Zalo chat with the number.

#### Scenario: No number
- **GIVEN** a real listing whose post has no phone number
- **WHEN** the visitor opens it
- **THEN** it offers to message the poster

### Requirement: Report buttons
Next to a real listing the site SHALL offer report buttons, thank the visitor at once, and offer them again when sending failed. Samples have no report buttons.

#### Scenario: Sending fails
- **GIVEN** a real listing
- **WHEN** a report cannot be sent
- **THEN** the buttons come back with a notice

### Requirement: Grouped pins open
Clicking a pin that stands for several homes SHALL reach each of them, by zooming in or by listing them.

#### Scenario: Same spot
- **GIVEN** two homes at the same point
- **WHEN** the visitor clicks their pin
- **THEN** both are listed to choose from

### Requirement: Rough pins look rough
A home known only to its district SHALL be drawn faded.

#### Scenario: District only
- **GIVEN** a home placed at a district centre
- **WHEN** the map is drawn
- **THEN** its pin is faded

### Requirement: Starting view
The search page SHALL start with houses up to 25 million a month. Clearing the filters SHALL return to the starting price range of the chosen kinds.

#### Scenario: First visit
- **WHEN** the search page is opened with no filters
- **THEN** houses up to 25 million are listed, and no rooms

### Requirement: Kind and bedroom filters
The list SHALL show the chosen kinds only, and all kinds when none is chosen. 1, 2 and 3 bedrooms are exact, and `4+` means four or more. Shared beds are never shown.

#### Scenario: Four or more
- **WHEN** the visitor chooses `4+`
- **THEN** homes with 4 bedrooms and homes with 6 are listed

### Requirement: Text box
Words typed in the search box SHALL set the matching filters. A street or district narrows by name and address, and so do words that are not understood.

#### Scenario: Unknown words
- **WHEN** the visitor types a building name the rules do not know
- **THEN** only homes whose name or address holds those words are listed

### Requirement: Unknown is not no
A yes or no fact the post did not say SHALL be shown with a `?`, not as a no.

#### Scenario: Lift not mentioned
- **GIVEN** a post that says nothing of a lift
- **WHEN** the listing is opened
- **THEN** the lift is shown with a question mark

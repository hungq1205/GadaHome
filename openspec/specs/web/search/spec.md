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

### Requirement: Price slider ends
A price slider pushed to its end SHALL set no limit on that side.

#### Scenario: The top end
- **GIVEN** the upper slider at its end
- **WHEN** the list is filtered
- **THEN** a home at 60 million still shows

#### Scenario: The bottom end
- **GIVEN** the lower slider at its end
- **WHEN** the list is filtered
- **THEN** a home below the slider's lowest price still shows

### Requirement: Homes with no price
A home with no price SHALL show only while neither side of the price has a limit.

#### Scenario: A limit set
- **GIVEN** a home with no price
- **WHEN** an upper limit is set
- **THEN** it is not listed

#### Scenario: Both ends open
- **GIVEN** a home with no price
- **WHEN** both sliders are at their ends
- **THEN** it is listed

### Requirement: Starting view
The search page SHALL start with houses up to 25 million a month.

#### Scenario: First visit
- **WHEN** the search page is opened with no filters
- **THEN** houses up to 25 million are listed, and no rooms

### Requirement: Clearing the filters
Clearing the filters SHALL return to the starting price range of the chosen kinds.

#### Scenario: Cleared for rooms
- **GIVEN** rooms are chosen with an upper price of 3 million
- **WHEN** the visitor clears the filters
- **THEN** rooms of every price are listed

### Requirement: Kind filter
The list SHALL show the chosen kinds only, and all kinds when none is chosen.

#### Scenario: Rooms only
- **WHEN** the visitor chooses rooms only
- **THEN** no house is listed

#### Scenario: Nothing chosen
- **WHEN** the visitor unticks every kind
- **THEN** houses and rooms are listed

### Requirement: Bedroom filter
A chosen number of bedrooms SHALL be exact, except that `4+` means four or more.

#### Scenario: Two bedrooms
- **WHEN** the visitor chooses `2`
- **THEN** homes with 3 bedrooms are not listed

#### Scenario: Four or more
- **WHEN** the visitor chooses `4+`
- **THEN** homes with 4 bedrooms and homes with 6 are listed

### Requirement: Shared beds are not shown
The search page SHALL NOT show shared beds.

#### Scenario: A shared bed listing
- **GIVEN** a published shared bed
- **WHEN** the site loads
- **THEN** it is not listed

### Requirement: Amenity filters
An amenity ticked for one kind of home SHALL narrow only that kind.

#### Scenario: Washer for rooms
- **GIVEN** houses and rooms are both chosen
- **WHEN** the visitor ticks washer under rooms
- **THEN** only the rooms are narrowed

### Requirement: A balcony counts as a yard
The yard filter SHALL match a home with a balcony or a yard.

#### Scenario: Balcony only
- **GIVEN** a real house with a balcony
- **WHEN** the yard filter is on
- **THEN** the house is listed

### Requirement: Text box
Words typed in the search box SHALL set the matching filters.

#### Scenario: A price typed
- **WHEN** the visitor types `phòng trọ dưới 4tr`
- **THEN** rooms up to 4 million are listed

### Requirement: A place in the text narrows
A street or district in the text SHALL narrow the list to homes whose name or address holds it as whole words.

#### Scenario: A district
- **WHEN** the visitor types `Tây Hồ`
- **THEN** each home listed has `Tây Hồ` in its name or address

#### Scenario: Letters inside other words
- **GIVEN** a home on `phố Tây Sơn` in `Đống Đa`
- **WHEN** the visitor types `Tây Hồ`
- **THEN** it is not listed

### Requirement: Text that is not understood narrows
When nothing in a text of two characters or more is understood, the list SHALL hold only homes whose name or address has those words.

#### Scenario: Unknown words
- **WHEN** the visitor types a building name the rules do not know
- **THEN** only homes whose name or address holds those words are listed

### Requirement: Nothing matches
When nothing matches, the list SHALL say so.

#### Scenario: No results
- **WHEN** the filters match no home
- **THEN** the list says none match

### Requirement: A way out of no matches
When nothing matches, the list SHALL offer to clear the filters.

#### Scenario: Clearing
- **GIVEN** filters that match no home
- **WHEN** the visitor takes the offer
- **THEN** homes are listed again

### Requirement: Search page address
The search page SHALL have the address `#/search`, or `#/search/room` or `#/search/house` for one kind.

#### Scenario: Opened for rooms
- **WHEN** someone opens `#/search/room`
- **THEN** the search page opens on rooms

### Requirement: Listing address
Each listing's own page SHALL have the address `#/search/<kind>/<id>`.

#### Scenario: A shared link
- **WHEN** someone opens the address of a room
- **THEN** that room's own page opens

### Requirement: Ways to reach
An opened listing SHALL offer to call the post's phone number, or to message the poster when the post has no number.

#### Scenario: A number
- **GIVEN** a real listing whose post has a phone number
- **WHEN** the visitor opens it
- **THEN** it offers to call that number

#### Scenario: No number
- **GIVEN** a real listing whose post has no phone number
- **WHEN** the visitor opens it
- **THEN** it offers to message the poster

### Requirement: Zalo on the listing page
When there is a phone number, the listing's own page SHALL also offer a Zalo chat with it.

#### Scenario: A number on the page
- **GIVEN** a listing with a phone number
- **WHEN** its own page is opened
- **THEN** a Zalo chat is offered

### Requirement: Report buttons
Next to a real listing the site SHALL offer report buttons.

#### Scenario: A real listing
- **WHEN** the visitor opens a real listing
- **THEN** the report buttons are there

### Requirement: Thanks at once
The site SHALL thank the visitor for a report without waiting for the server.

#### Scenario: Slow server
- **GIVEN** a server that has not answered yet
- **WHEN** the visitor sends a report
- **THEN** the thanks are already shown

### Requirement: A failed report can be sent again
When sending a report fails, the site SHALL offer the buttons again.

#### Scenario: Sending fails
- **GIVEN** a real listing
- **WHEN** a report cannot be sent
- **THEN** the buttons come back with a notice

### Requirement: Samples have no report buttons
Sample listings MUST NOT have report buttons.

#### Scenario: The sample site
- **GIVEN** a site with no backend
- **WHEN** the visitor opens a listing
- **THEN** there are no report buttons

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

### Requirement: Unknown is not no
A yes or no fact the post did not say SHALL be shown with a `?`, not as a no.

#### Scenario: Lift not mentioned
- **GIVEN** a post that says nothing of a lift
- **WHEN** the listing is opened
- **THEN** the lift is shown with a question mark

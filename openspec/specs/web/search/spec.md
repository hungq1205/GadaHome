# Search page Specification

## Purpose
The list, the map, the filters and one listing's own page. It takes listings from the backend when an address for it is set, else from data files beside the site, else it shows samples.

This section is the big picture. The numbers, such as SEA-01, point to the requirements below, which hold the detail.

**What is asked of the backend**

```mermaid
%%{init: {'theme': 'neutral'}}%%
sequenceDiagram
    actor Visitor
    participant S as Search page
    participant L as Listings
    participant M as Moderation
    S->>L: ask for the cards
    L-->>S: cards without contact (04)
    Visitor->>S: filter or type
    S->>S: narrow the list and the map
    Visitor->>S: open a listing
    S->>L: ask for this listing (04)
    L-->>S: phone, post text and links
    Visitor->>S: report it
    S-->>Visitor: thanks at once (29)
    S->>M: send the report
```

| Step | Requirements |
| --- | --- |
| Load | [SEA-01](#requirement-sea-01-samples-never-mix-with-real-listings) Samples never mix with real listings<br>[SEA-02](#requirement-sea-02-loading-failure) Loading failure<br>[SEA-03](#requirement-sea-03-the-map-never-holds-the-search-up) The map never holds the search up<br>[SEA-04](#requirement-sea-04-contact-is-asked-for-on-open) Contact is asked for on open<br>[SEA-05](#requirement-sea-05-names-cannot-become-markup) Names cannot become markup |
| Filter | [SEA-06](#requirement-sea-06-starting-view) Starting view<br>[SEA-07](#requirement-sea-07-kind-filter) Kind filter<br>[SEA-08](#requirement-sea-08-bedroom-filter) Bedroom filter<br>[SEA-09](#requirement-sea-09-shared-beds-are-not-shown) Shared beds are not shown<br>[SEA-10](#requirement-sea-10-price-slider-ends) Price slider ends<br>[SEA-11](#requirement-sea-11-homes-with-no-price) Homes with no price<br>[SEA-12](#requirement-sea-12-amenity-filters) Amenity filters<br>[SEA-13](#requirement-sea-13-a-balcony-counts-as-a-yard) A balcony counts as a yard<br>[SEA-14](#requirement-sea-14-clearing-the-filters) Clearing the filters |
| Type | [SEA-15](#requirement-sea-15-text-box) Text box<br>[SEA-16](#requirement-sea-16-a-place-in-the-text-narrows) A place in the text narrows<br>[SEA-17](#requirement-sea-17-text-that-is-not-understood-narrows) Text that is not understood narrows |
| List and map | [SEA-18](#requirement-sea-18-cards-are-drawn-in-steps) Cards are drawn in steps<br>[SEA-19](#requirement-sea-19-nothing-matches) Nothing matches<br>[SEA-20](#requirement-sea-20-a-way-out-of-no-matches) A way out of no matches<br>[SEA-21](#requirement-sea-21-grouped-pins-open) Grouped pins open<br>[SEA-22](#requirement-sea-22-rough-pins-look-rough) Rough pins look rough<br>[SEA-32](#requirement-sea-32-grouped-pins-show-their-number) Grouped pins show their number |
| One listing | [SEA-23](#requirement-sea-23-search-page-address) Search page address<br>[SEA-24](#requirement-sea-24-listing-address) Listing address<br>[SEA-25](#requirement-sea-25-ways-to-reach) Ways to reach<br>[SEA-26](#requirement-sea-26-zalo-on-the-listing-page) Zalo on the listing page<br>[SEA-27](#requirement-sea-27-unknown-is-not-no) Unknown is not no |
| Report | [SEA-28](#requirement-sea-28-report-buttons) Report buttons<br>[SEA-29](#requirement-sea-29-thanks-at-once) Thanks at once<br>[SEA-30](#requirement-sea-30-a-failed-report-can-be-sent-again) A failed report can be sent again<br>[SEA-31](#requirement-sea-31-samples-have-no-report-buttons) Samples have no report buttons |
| Data files | [SEA-33](#requirement-sea-33-data-files-replace-samples) Data files replace samples<br>[SEA-34](#requirement-sea-34-a-home-from-a-file-must-be-reachable) A home from a file must be reachable<br>[SEA-35](#requirement-sea-35-a-broken-file-is-said) A broken file is said<br>[SEA-36](#requirement-sea-36-a-real-place-shows-only-what-is-known) A real place shows only what is known<br>[SEA-37](#requirement-sea-37-terms-of-the-rent-are-shown) Terms of the rent are shown |
| Places on the map | [SEA-38](#requirement-sea-38-places-are-drawn-where-the-map-looks) Places are drawn where the map looks<br>[SEA-40](#requirement-sea-40-a-long-list-of-places-shows-close-up) A long list of places shows close up |

## Requirements

### Requirement: SEA-01 Samples never mix with real listings
Sample homes and sample places MUST NOT be shown beside real listings.

#### Scenario: Real listings
- **GIVEN** the site has real homes and no real places
- **WHEN** the search page opens
- **THEN** only real homes are shown and no nearby places

### Requirement: SEA-02 Loading failure
When listings cannot load, the site SHALL say so and offer to try again.

#### Scenario: Server away
- **GIVEN** the backend does not answer
- **WHEN** the site opens
- **THEN** it says the listings could not load and shows a retry button

### Requirement: SEA-03 The map never holds the search up
The search page SHALL NOT wait more than 3.5 seconds for the map background.

#### Scenario: Slow map pictures
- **GIVEN** the map pictures do not arrive
- **WHEN** 3.5 seconds have passed
- **THEN** the page goes on without them

### Requirement: SEA-04 Contact is asked for on open
The site SHALL ask for a listing's phone number and post text only when the visitor opens it.

#### Scenario: Browsing
- **GIVEN** real listings
- **WHEN** the visitor scrolls the list without opening one
- **THEN** no contact is requested

### Requirement: SEA-05 Names cannot become markup
Names that come from posts MUST be escaped before they reach the page.

#### Scenario: A hostile name
- **GIVEN** a home whose name holds a script tag
- **WHEN** its pin is drawn
- **THEN** the tag is shown as text

### Requirement: SEA-06 Starting view
The search page SHALL start with houses up to 25 million a month.

#### Scenario: First visit
- **WHEN** the search page is opened with no filters
- **THEN** houses up to 25 million are listed, and no rooms

### Requirement: SEA-07 Kind filter
The list SHALL show the chosen kinds only, and all kinds when none is chosen.

#### Scenario: Rooms only
- **WHEN** the visitor chooses rooms only
- **THEN** no house is listed

#### Scenario: Nothing chosen
- **WHEN** the visitor unticks every kind
- **THEN** houses and rooms are listed

### Requirement: SEA-08 Bedroom filter
A chosen number of bedrooms SHALL be exact, except that `4+` means four or more.

#### Scenario: Two bedrooms
- **WHEN** the visitor chooses `2`
- **THEN** homes with 3 bedrooms are not listed

#### Scenario: Four or more
- **WHEN** the visitor chooses `4+`
- **THEN** homes with 4 bedrooms and homes with 6 are listed

### Requirement: SEA-09 Shared beds are not shown
The search page SHALL NOT show shared beds.

#### Scenario: A shared bed listing
- **GIVEN** a published shared bed
- **WHEN** the site loads
- **THEN** it is not listed

### Requirement: SEA-10 Price slider ends
A price slider pushed to its end SHALL set no limit on that side.

#### Scenario: The top end
- **GIVEN** the upper slider at its end
- **WHEN** the list is filtered
- **THEN** a home at 60 million still shows

#### Scenario: The bottom end
- **GIVEN** the lower slider at its end
- **WHEN** the list is filtered
- **THEN** a home below the slider's lowest price still shows

### Requirement: SEA-11 Homes with no price
A home with no price SHALL show only while neither side of the price has a limit.

#### Scenario: A limit set
- **GIVEN** a home with no price
- **WHEN** an upper limit is set
- **THEN** it is not listed

#### Scenario: Both ends open
- **GIVEN** a home with no price
- **WHEN** both sliders are at their ends
- **THEN** it is listed

### Requirement: SEA-12 Amenity filters
An amenity ticked for one kind of home SHALL narrow only that kind.

#### Scenario: Washer for rooms
- **GIVEN** houses and rooms are both chosen
- **WHEN** the visitor ticks washer under rooms
- **THEN** only the rooms are narrowed

### Requirement: SEA-13 A balcony counts as a yard
The yard filter SHALL match a home with a balcony or a yard.

#### Scenario: Balcony only
- **GIVEN** a real house with a balcony
- **WHEN** the yard filter is on
- **THEN** the house is listed

### Requirement: SEA-14 Clearing the filters
Clearing the filters SHALL return to the starting price range of the chosen kinds.

#### Scenario: Cleared for rooms
- **GIVEN** rooms are chosen with an upper price of 3 million
- **WHEN** the visitor clears the filters
- **THEN** rooms of every price are listed

### Requirement: SEA-15 Text box
Words typed in the search box SHALL set the matching filters.

#### Scenario: A price typed
- **WHEN** the visitor types `phòng trọ dưới 4tr`
- **THEN** rooms up to 4 million are listed

### Requirement: SEA-16 A place in the text narrows
A street or district in the text SHALL narrow the list to homes whose name or address holds it as whole words.

#### Scenario: A district
- **WHEN** the visitor types `Tây Hồ`
- **THEN** each home listed has `Tây Hồ` in its name or address

#### Scenario: Letters inside other words
- **GIVEN** a home on `phố Tây Sơn` in `Đống Đa`
- **WHEN** the visitor types `Tây Hồ`
- **THEN** it is not listed

### Requirement: SEA-17 Text that is not understood narrows
When nothing in a text of two characters or more is understood, the list SHALL hold only homes whose name or address has those words.

#### Scenario: Unknown words
- **WHEN** the visitor types a building name the rules do not know
- **THEN** only homes whose name or address holds those words are listed

### Requirement: SEA-18 Cards are drawn in steps
The list SHALL draw 30 cards at a time and more as the visitor scrolls.

#### Scenario: Many matches
- **GIVEN** 200 matching homes
- **WHEN** the list opens
- **THEN** the first 30 cards are drawn

### Requirement: SEA-19 Nothing matches
When nothing matches, the list SHALL say so.

#### Scenario: No results
- **WHEN** the filters match no home
- **THEN** the list says none match

### Requirement: SEA-20 A way out of no matches
When nothing matches, the list SHALL offer to clear the filters.

#### Scenario: Clearing
- **GIVEN** filters that match no home
- **WHEN** the visitor takes the offer
- **THEN** homes are listed again

### Requirement: SEA-21 Grouped pins open
Clicking a pin that stands for several homes SHALL reach each of them, by zooming in or by listing them.

#### Scenario: Same spot
- **GIVEN** two homes at the same point
- **WHEN** the visitor clicks their pin
- **THEN** both are listed to choose from

### Requirement: SEA-22 Rough pins look rough
A home known only to its district SHALL be drawn faded.

#### Scenario: District only
- **GIVEN** a home placed at a district centre
- **WHEN** the map is drawn
- **THEN** its pin is faded

### Requirement: SEA-23 Search page address
The search page SHALL have the address `#/search`, or `#/search/room` or `#/search/house` for one kind.

#### Scenario: Opened for rooms
- **WHEN** someone opens `#/search/room`
- **THEN** the search page opens on rooms

### Requirement: SEA-24 Listing address
Each listing's own page SHALL have the address `#/search/<kind>/<id>`.

#### Scenario: A shared link
- **WHEN** someone opens the address of a room
- **THEN** that room's own page opens

### Requirement: SEA-25 Ways to reach
An opened listing SHALL offer to call the post's phone number, or to message the poster when the post has no number.

#### Scenario: A number
- **GIVEN** a real listing whose post has a phone number
- **WHEN** the visitor opens it
- **THEN** it offers to call that number

#### Scenario: No number
- **GIVEN** a real listing whose post has no phone number
- **WHEN** the visitor opens it
- **THEN** it offers to message the poster

### Requirement: SEA-26 Zalo on the listing page
When there is a phone number, the listing's own page SHALL also offer a Zalo chat with it.

#### Scenario: A number on the page
- **GIVEN** a listing with a phone number
- **WHEN** its own page is opened
- **THEN** a Zalo chat is offered

### Requirement: SEA-27 Unknown is not no
A yes or no fact the post did not say SHALL be shown with a `?`, not as a no.

#### Scenario: Lift not mentioned
- **GIVEN** a post that says nothing of a lift
- **WHEN** the listing is opened
- **THEN** the lift is shown with a question mark

### Requirement: SEA-28 Report buttons
Next to a real listing the site SHALL offer report buttons.

#### Scenario: A real listing
- **WHEN** the visitor opens a real listing
- **THEN** the report buttons are there

### Requirement: SEA-29 Thanks at once
The site SHALL thank the visitor for a report without waiting for the server.

#### Scenario: Slow server
- **GIVEN** a server that has not answered yet
- **WHEN** the visitor sends a report
- **THEN** the thanks are already shown

### Requirement: SEA-30 A failed report can be sent again
When sending a report fails, the site SHALL offer the buttons again.

#### Scenario: Sending fails
- **GIVEN** a real listing
- **WHEN** a report cannot be sent
- **THEN** the buttons come back with a notice

### Requirement: SEA-31 Samples have no report buttons
Sample listings MUST NOT have report buttons.

#### Scenario: The sample site
- **GIVEN** a site with no backend
- **WHEN** the visitor opens a listing
- **THEN** there are no report buttons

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

### Requirement: SEA-33 Data files replace samples
When a homes or places file is beside the site, the site SHALL show what it holds instead of the matching samples.

#### Scenario: A homes file
- **GIVEN** a homes file with one room
- **WHEN** the site opens
- **THEN** that room is shown and no sample

### Requirement: SEA-34 A home from a file must be reachable
A home from a file with no map point or no way to reach someone SHALL NOT be shown.

#### Scenario: No contact
- **GIVEN** a home with no phone and no link
- **WHEN** the file is read
- **THEN** it is left out

### Requirement: SEA-35 A broken file is said
When a data file is there but cannot be read, the site SHALL say it could not load instead of showing samples.

#### Scenario: Half a file
- **GIVEN** a homes file cut in the middle
- **WHEN** the site opens
- **THEN** it says the listings could not load

### Requirement: SEA-36 A real place shows only what is known
A real place SHALL show only the facts given for it, and none of the sample descriptions.

#### Scenario: A school with one fact
- **GIVEN** a school whose level is the only fact
- **WHEN** it is opened
- **THEN** only the level is shown

### Requirement: SEA-37 Terms of the rent are shown
A listing's page SHALL show the kitchen, parking fee, contract length, lease takeover and short stay that are known.

#### Scenario: Free parking
- **GIVEN** a room with a parking fee of 0
- **WHEN** its page is opened
- **THEN** parking is shown as free

### Requirement: SEA-38 Places are drawn where the map looks
The map SHALL draw only the places in view, from zoom 12.

#### Scenario: A place far away
- **GIVEN** the map looks at one district
- **WHEN** it is drawn
- **THEN** a school across the city has no marker

### Requirement: SEA-40 A long list of places shows close up
With more than 300 places, the map SHALL show them from zoom 16, each with a marker of its own.

#### Scenario: Two cafés side by side
- **GIVEN** 400 places, two of them on the same spot
- **WHEN** the map is at zoom 16
- **THEN** both have a marker

# Spec Delta

## Purpose
The owner's screens: what was collected, what was read from it, what needs a decision, and what to collect. It shows and asks; the backend decides and keeps.

## ADDED Requirements

### Requirement: DSH-01 Post beside what was read
A post and its photos SHALL be shown beside the fields read from it, except on a phone.

#### Scenario: A laptop
- **GIVEN** a window 1366 by 650
- **WHEN** the owner reviews a post
- **THEN** both sides are visible without scrolling the page

### Requirement: DSH-02 Only doubtful posts ask for a person
Posts SHALL be processed without being picked, and only doubtful or reported listings SHALL wait in Review.

#### Scenario: A clear post
- **GIVEN** a post with a location and a price
- **WHEN** it is processed
- **THEN** it is not in Review

### Requirement: DSH-03 Rooms are settled one by one
The rooms of one post SHALL be reviewed on one screen, each by itself.

#### Scenario: Two of three
- **GIVEN** a post with three rooms
- **WHEN** one is published
- **THEN** the next open room is shown

### Requirement: DSH-04 One filter for groups
A folder or a group chosen on one screen SHALL also narrow Overview, Posts and Review.

#### Scenario: From Overview to Review
- **GIVEN** a folder is chosen in Overview
- **WHEN** Review opens
- **THEN** only that folder's posts are there

### Requirement: DSH-05 Comparing needs two
A comparison SHALL be shown only when there are at least two groups to compare, and folders only when there are at least two.

#### Scenario: One group chosen
- **WHEN** the filter is a single group
- **THEN** there is no comparison

### Requirement: DSH-06 Time only where time is kept
Filters that do not apply SHALL be greyed out and keep their place.

#### Scenario: Published
- **WHEN** the owner compares published listings
- **THEN** the time range is greyed out and nothing moves

### Requirement: DSH-07 Icons say what they mean
Each status SHALL have its own icon, and its meaning SHALL show on hover, on keyboard focus and on tap.

#### Scenario: On a phone
- **WHEN** a status icon is tapped
- **THEN** its meaning shows

### Requirement: DSH-08 Many groups at once
The owner SHALL be able to pick a range of groups and change them together.

#### Scenario: Shift and click
- **GIVEN** the first group is picked
- **WHEN** the fifth is picked with Shift held
- **THEN** all five are picked

### Requirement: DSH-09 Changes can be undone
Removing, assigning, moving and settling SHALL offer to undo.

#### Scenario: A group removed by mistake
- **GIVEN** a group was just removed
- **WHEN** undo is pressed
- **THEN** it is back with its folder and account

### Requirement: DSH-10 An update shows the old value
An updated post SHALL show the old and the new value.

#### Scenario: A new price
- **GIVEN** a post updated from 3 to 3.5 million
- **WHEN** it is opened
- **THEN** both prices are shown

### Requirement: DSH-11 A failed save is not hidden
When the backend refuses or cannot be reached, the dashboard SHALL say so and keep what was typed.

#### Scenario: Backend stopped
- **GIVEN** a price was typed
- **WHEN** saving fails
- **THEN** the price is still in the box
- **AND** the owner is told

### Requirement: DSH-12 Post text never runs
The dashboard MUST NOT run anything found in a post.

#### Scenario: Code in a post
- **GIVEN** a post that contains a script
- **WHEN** it is shown
- **THEN** the script is shown as words

### Requirement: DSH-13 Posts can be exported
The owner SHALL be able to export the posts that Posts is showing, of all time or collected from one day to another, both included.

#### Scenario: Collected twice
- **GIVEN** a post collected on 3 and on 20 December
- **WHEN** the owner exports 1 to 5 December
- **THEN** the post is in it

#### Scenario: A filter is on
- **GIVEN** Posts shows one group
- **WHEN** the owner exports
- **THEN** only posts of that group are in it, and the button said how many

### Requirement: DSH-14 A sheet or JSON
An export SHALL be a CSV with one line for each room, or a JSON with the rooms inside their post.

#### Scenario: Three rooms
- **GIVEN** a post with three rooms
- **WHEN** it is exported as CSV
- **THEN** there are three lines with the same post number

#### Scenario: No room
- **GIVEN** a post of someone looking for a room
- **WHEN** it is exported as CSV
- **THEN** it has one line

### Requirement: DSH-15 A sheet opens right
A CSV SHALL open in Excel with Vietnamese letters whole, and MUST NOT let post text run as a formula.

#### Scenario: A formula in a post
- **GIVEN** a post that starts with "=1+1"
- **WHEN** it is exported as CSV
- **THEN** the sheet shows those words

### Requirement: DSH-16 The owner chooses where to
The owner SHALL choose the place an export goes to, and one that is switched off SHALL be shown but not be possible to choose.

#### Scenario: Database off
- **GIVEN** the database exporter is off
- **WHEN** the owner opens the export
- **THEN** File can be chosen and GadaHome database cannot

### Requirement: DSH-17 Runs without the backend
The dashboard SHALL open at port 3000 of the owner's computer without the backend or the database, and not from another computer.

#### Scenario: Nothing else runs
- **GIVEN** no backend and no database
- **WHEN** `http://localhost:3000` is opened
- **THEN** the dashboard is there

### Requirement: DSH-18 Collected posts stay on the computer
The dashboard SHALL show the collected posts found on its computer, and MUST NOT give them to another computer, another site or the build.

#### Scenario: Another site asks
- **GIVEN** collected posts on this computer
- **WHEN** another site open in the same browser asks for them
- **THEN** it is refused

#### Scenario: No collected posts
- **GIVEN** a computer without them
- **WHEN** the dashboard is opened
- **THEN** it shows made-up posts and says so

### Requirement: DSH-19 Changes outlive the page
What the owner changes on collected posts, groups and folders SHALL be there when the page is opened again in the same browser.

#### Scenario: A price was typed
- **GIVEN** a price the owner typed
- **WHEN** the page is closed and opened
- **THEN** the price is there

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
The dashboard SHALL open at port 3000 of the owner's computer without the backend or the database.

#### Scenario: Nothing else runs
- **GIVEN** no backend and no database
- **WHEN** `http://localhost:3000` is opened
- **THEN** the dashboard is there

### Requirement: DSH-18 Collected posts stay on the computer
The dashboard SHALL show the collected posts found on its computer, and MUST NOT give them to another site, to the build, or to another device that has not signed in.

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

### Requirement: DSH-20 A point is clicked, not typed
The owner SHALL set a listing's point by clicking a map, and MUST NOT need to type coordinates.

#### Scenario: Pick on the map
- **GIVEN** a listing without a point
- **WHEN** the owner clicks a place on the map and sets it
- **THEN** the listing has that point

### Requirement: DSH-21 Find the address
A button SHALL move the point to where the address is, and SHALL leave the point as it was when the address is not found.

#### Scenario: Found
- **GIVEN** a listing with an address that can be found
- **WHEN** the button is pressed
- **THEN** the point is at the address

#### Scenario: Not found
- **GIVEN** a listing with an address that cannot be found
- **WHEN** the button is pressed
- **THEN** the point is as it was, also when there was none

### Requirement: DSH-22 An old point is not published for a new address
When an edited address is not found, the listing SHALL wait for a person, unless a person set the point.

#### Scenario: A street that does not exist
- **GIVEN** a published listing with a point found from its address
- **WHEN** the address is changed to one that is not found
- **THEN** the point stays and the listing is in Review

### Requirement: DSH-23 The version of each module is chosen
Configuration SHALL list the versions of each module, and MUST NOT let one be chosen that cannot run, except an installed program that is not running: it can be chosen, another version works until it runs, and that is said.

#### Scenario: Another address search
- **GIVEN** the local map engine is running
- **WHEN** the owner chooses it
- **THEN** every address is looked up with it, and points set by hand stay

#### Scenario: It stops
- **GIVEN** the chosen version no longer runs
- **WHEN** the dashboard is opened
- **THEN** one that runs is used, and a mark says so

### Requirement: DSH-24 Addresses stay on this computer
Looking up an address and showing the map MUST NOT send an address or a post to another computer.

#### Scenario: An engine elsewhere
- **GIVEN** a map engine set to another computer
- **WHEN** an address is looked up
- **THEN** it is refused

### Requirement: DSH-25 Other devices need the password
Without a password the dashboard SHALL answer its own computer only. With one it SHALL answer other devices, and MUST NOT give the page or any data before the password. A sign-in SHALL last a week also when the dashboard restarts, SHALL end when the password changes, and a page whose sign-in has ended SHALL show the sign-in page.

#### Scenario: No password set
- **GIVEN** no password
- **WHEN** another device opens the dashboard
- **THEN** it gets no answer

#### Scenario: Not signed in
- **GIVEN** a password is set
- **WHEN** a device asks for the posts without signing in
- **THEN** it is refused

#### Scenario: Guessing
- **GIVEN** five wrong passwords from one address
- **WHEN** it tries again
- **THEN** it has to wait, longer each time

### Requirement: DSH-26 Every error opens its details
Every error the dashboard shows SHALL offer its details as ARC-10 gives them, and a button that copies them.

#### Scenario: An address is not found
- **WHEN** the owner opens the details of "Address not found"
- **THEN** they show the words searched and why each name was passed over

### Requirement: DSH-27 A point can be not detected
The owner SHALL be able to set a listing's point to not detected. A listing without a point SHALL show that, and SHALL wait in Review.

#### Scenario: A wrong point is cleared
- **WHEN** the owner sets a point to not detected
- **THEN** the listing has no point and cannot be published

### Requirement: DSH-28 A post can go back to its first reading
The owner SHALL be able to put a changed post back to what was first read from it. Nothing on it then counts as checked, numbers that were blocked stay hidden, and the step can be undone.

#### Scenario: Back and undone
- **GIVEN** a published listing the owner corrected
- **WHEN** the owner puts the post back
- **THEN** it has its first values and waits as it did before, and undo brings the correction back

### Requirement: DSH-29 The address search can be tried
The dashboard SHALL run every version of the address search on one address. The map SHALL fill the view, with a tab for each version listing its candidates, the chosen one first and then the others from best to worst, each with why it was chosen or lost. Changing tabs SHALL keep the place on the map and show faintly what the other versions chose. A version that is a program and is not running SHALL offer to start it. It SHALL change no post.

#### Scenario: The order of the results
- **WHEN** a version gives several candidates
- **THEN** the chosen one is listed first and every other says why it lost

#### Scenario: Two versions
- **GIVEN** the map engine runs
- **WHEN** the owner tries an address
- **THEN** both lists are shown and the chosen point of each is marked

### Requirement: DSH-30 The extractor can be tried
The dashboard SHALL show what each extraction version reads from one post, with one tab for each version beside the post, SHALL say when that is a saved label and not a model's reading, and SHALL change no post.

#### Scenario: New words
- **GIVEN** no model is connected
- **WHEN** the owner tries words that no saved post has
- **THEN** it says there is no saved label, with details

### Requirement: DSH-31 Every device sees the same
Settings, groups, folders, accounts, module choices and changes to posts SHALL be kept on the computer that serves the dashboard and shown on every device. A device SHALL send only what it changed, a browser that already kept changes SHALL hand them over once without replacing any, and no login SHALL be kept.

#### Scenario: A second device
- **GIVEN** a group added on one computer
- **WHEN** the owner opens the dashboard on a phone
- **THEN** the group is there

### Requirement: DSH-32 Programs start and stop from the page
For each version of a module that runs as its own program, chosen or not, the dashboard SHALL show its state and SHALL start or stop it with one button. Choosing a version SHALL start and stop nothing. A state that could not be checked SHALL be shown as that, never as stopped. Only the programs on a fixed list can be run, only by the signed-in dashboard page itself.

#### Scenario: Another site asks
- **WHEN** a page of another site sends a stop
- **THEN** nothing is stopped

### Requirement: DSH-33 Deleted posts wait a week in the trash
The owner SHALL be able to delete one or several posts, with undo. A deleted post and its rooms SHALL leave Posts, Review, the counts and the export, and SHALL wait in the trash, grouped by the day of deleting with the days left, from where it can be restored as it was. After 7 days, counted on the computer that serves the dashboard, its changes SHALL be removed and only its id and link kept, so it is not shown again. The collected files SHALL NOT be changed.

#### Scenario: A week passes
- **GIVEN** a deleted post
- **WHEN** 7 days have passed
- **THEN** it is not in the trash or anywhere else, also after the files are read again

### Requirement: DSH-34 Posts are found and deleted by time
Posts SHALL be filterable by when they were collected or posted: the last hour, 24 hours or 7 days, or from one minute to another. The owner SHALL be able to select every post the filters match, not only those shown. Before deleting more than 25 the dashboard SHALL give the count and what it covers, SHALL delete exactly those, with one undo, and the trash SHALL restore them together.

#### Scenario: More than a page
- **GIVEN** 300 posts collected yesterday
- **WHEN** the owner filters on yesterday, selects all matching and deletes
- **THEN** it asks with the number 300, and one restore brings the 300 back

### Requirement: DSH-35 The most exact point there is
Every version of the address search SHALL give the most exact point it can find: a building or named place, then a street, then an area, then the centre of the district picked or written in the address. A listing is not detected only when none of these is found. How exact a point is SHALL be shown with it.

#### Scenario: Only the district is found
- **GIVEN** an address that reads "Ba Đình"
- **WHEN** it is looked up
- **THEN** the point is the district's centre, shown as an estimate

#### Scenario: A part of a name
- **GIVEN** no place has exactly the asked name
- **WHEN** the landmarks whose name holds it lie far apart
- **THEN** none is taken, they are listed as candidates and a rougher sure answer is used

### Requirement: DSH-36 The map data is chosen
With the local map engine the owner SHALL be able to choose the map data it reads: OpenStreetMap, Overture Maps house numbers, or both.

#### Scenario: One source
- **GIVEN** the choice is OpenStreetMap
- **WHEN** an address is looked up
- **THEN** no house number from Overture Maps is used

### Requirement: DSH-37 Loading posts waits for the map engine
Loading the posts with the map engine SHALL wait its turn rather than fail while the engine is busy, and SHALL ask each address once.

#### Scenario: Two pages load together
- **GIVEN** two pages load the posts at the same time
- **WHEN** the posts are placed
- **THEN** each address is asked once and both get them

### Requirement: DSH-38 Collecting follows the switch and the schedule
While the switch is on, the dashboard SHALL visit the groups that are on once in the set minutes within the set hours, and switching it off SHALL end a visit.

#### Scenario: Switched off during a visit
- **GIVEN** a visit is running
- **WHEN** the owner switches collecting off
- **THEN** the visit ends and no other starts

### Requirement: DSH-39 A group is read by its account
Each group that is on SHALL be read only by the account the chosen strategy gives it, and a group without one SHALL be shown as held.

#### Scenario: No account
- **GIVEN** a group that no account reads
- **WHEN** a visit runs
- **THEN** it is left and named as held

### Requirement: DSH-40 New posts are added beside the collected ones
A visit SHALL add only posts not collected before, keep them apart from the first files, and show them as waiting to be read.

#### Scenario: A new post
- **WHEN** a visit finds a post not seen before
- **THEN** it is listed as waiting and the first files are unchanged

### Requirement: DSH-41 A refusal turns collecting off
At the first answer from Facebook that is not the posts asked for, the visit SHALL stop, turn collecting off and show why.

#### Scenario: A login check
- **GIVEN** an account is asked to prove who it is
- **WHEN** a visit meets that
- **THEN** nothing more is asked, collecting is off and the reason can be opened

### Requirement: DSH-42 Photos of new posts are shown from their links
The photos of a newly collected post SHALL be shown from their links on Facebook's picture servers, without saving them and without saying which page asks.

#### Scenario: A link that no longer opens
- **WHEN** a photo's link does not open
- **THEN** a placeholder stands in its place

### Requirement: DSH-43 Posts are listed by time
The posts page SHALL show when each post was posted and crawled in two columns, each able to order the list newest or oldest first or not at all, and start by newest posted.

#### Scenario: A heading pressed
- **WHEN** the owner presses a column's heading again and again
- **THEN** the list is newest first, then oldest first, then in no order

### Requirement: DSH-44 The list shows placeholders unless asked
The posts list SHALL show a placeholder for each post's photos unless the owner turns photos in the list on, and an opened post SHALL show its photos either way.

#### Scenario: At first
- **GIVEN** the owner has changed nothing
- **WHEN** the posts are listed
- **THEN** no photo is asked for until a post is opened

### Requirement: DSH-45 A missing photo is crossed out
Where a post has no photo, or an asked photo cannot be opened, the dashboard SHALL show a crossed-out box in its place.

#### Scenario: A post without photos
- **WHEN** a post with no photos is listed or opened
- **THEN** a crossed-out box stands where its photos would be

### Requirement: DSH-46 The chart by day counts posts not processed
The chart of listings by day SHALL also show, on the day each was collected, the posts that nothing has processed.

#### Scenario: Collected and not processed
- **WHEN** posts were collected today and none processed
- **THEN** today's bar shows how many

### Requirement: DSH-47 A refused account is marked and left alone
An account that Facebook refuses SHALL be named in the reason and marked with why and since when, and SHALL read nothing until the mark is gone, without another account taking its groups.

#### Scenario: Switched on again
- **GIVEN** one account is marked
- **WHEN** collecting is switched on
- **THEN** only the other accounts read, each its own groups

### Requirement: DSH-48 A marked account can be checked
The owner SHALL be able to check a marked account, which asks Facebook once with it and takes the mark away only when posts are returned.

#### Scenario: Still refused
- **WHEN** the check is refused
- **THEN** the mark stays and says why

### Requirement: DSH-49 The listings chart goes by day or by hour
The listings chart SHALL show the last 24 hours or, when the owner chooses days, the last 14 days, by when the posts were collected.

#### Scenario: Hours
- **WHEN** the owner opens the overview
- **THEN** each bar is one of the last 24 hours

### Requirement: DSH-50 Whether collecting runs is shown
Every page SHALL show at the top right an icon for collecting running, resting or stopped and how long ago it ran. Overall it SHALL be running while any account runs, and else give the latest run of any. Opened, it SHALL show each account the same way, with the group it is reading and how many new posts its visit found, disabled ones folded away, and picking one SHALL go to it in Configuration.

#### Scenario: A visit under way
- **WHEN** an account is reading a group
- **THEN** the page shows running, and opened, which account reads which group

### Requirement: DSH-51 The owner can refresh a page
Every page SHALL offer, before its other buttons at the top right, one that reads the posts and settings again at once.

#### Scenario: During a visit
- **GIVEN** a visit has found posts and not ended
- **WHEN** the owner refreshes
- **THEN** those posts are listed

### Requirement: DSH-52 An account can be given a time limit
The owner SHALL be able to limit the minutes each account reads in one visit, with no limit unless set, and the groups it read longest ago SHALL come first.

#### Scenario: Time is up
- **GIVEN** an account with a limit and several groups
- **WHEN** its time is up
- **THEN** it reads no more, and the groups left come first next time

### Requirement: DSH-53 The page refreshes itself
While a page is on screen it SHALL look for new posts and changes every 15 seconds.

#### Scenario: Posts found during a visit
- **WHEN** posts are added while the page is on screen
- **THEN** they are listed within 15 seconds

### Requirement: DSH-54 Switching an account or group off takes effect at once
When an account or group being read is switched off or removed, the visit SHALL end and start over with only what is on.

#### Scenario: Off during a visit
- **WHEN** an account is switched off while a visit reads with it
- **THEN** it is asked nothing more within a few seconds

### Requirement: DSH-55 A gap can be left between visits
The owner SHALL be able to set seconds of rest after a visit ends before the next begins, with none unless set.

#### Scenario: A long visit
- **GIVEN** a gap of ten seconds
- **WHEN** a visit ends after the next one was already due
- **THEN** the next begins ten seconds after it ended

### Requirement: DSH-57 The overall status speaks only for enabled accounts
The top-right status SHALL take running, how long ago and any warning from the accounts switched on only.

#### Scenario: A refused account switched off
- **GIVEN** an account was refused and another reads well
- **WHEN** the owner switches the refused one off
- **THEN** the status shows the other's last run and no warning

### Requirement: DSH-58 Collecting keeps a log
The dashboard SHALL list each visit with its new posts, opening to each account and group, why each group ended and any error, and switches between.

#### Scenario: A group ends
- **WHEN** reading a group ends
- **THEN** its visit, opened, shows the account, the group, how many posts were new and why it ended

### Requirement: DSH-59 Log rows can be deleted
The owner SHALL be able to tick rows of the log and delete them, a visit with all in it, and to take that back at once.

#### Scenario: Several rows
- **WHEN** rows are ticked and deleted
- **THEN** they leave the log on every device, and Undo brings them back

### Requirement: DSH-60 The labels of newly crawled posts are read
The dashboard SHALL read `labels-<date>.json`, where a post holds what its homes share and `listings` holds what differs, a listing's own value winning.

#### Scenario: A labelled post
- **WHEN** a crawled post has a label with two homes
- **THEN** it no longer waits, and shows two homes that each carry the shared fields

### Requirement: DSH-61 An unsure post asks for review
A post labelled `review` SHALL wait in Review with the reason given, and one with no home SHALL stay there until it is marked checked.

#### Scenario: An unsure post
- **WHEN** a label says review
- **THEN** its homes are held for a person, who sees why

### Requirement: DSH-62 Every agreed field of a label is shown
A post's details SHALL show the agreed fields of each home, and for a post with no home what was read from it.

#### Scenario: A post looking for a roommate
- **WHEN** its details are opened
- **THEN** its price, kitchen and other read fields are listed

### Requirement: DSH-63 The website's files are made from the published homes
The Export tab SHALL write `homes.json` as docs/data-files.md says, with the published homes only and none whose number is blocked.

#### Scenario: Updating
- **WHEN** the owner presses Update
- **THEN** the file holds the homes published now, the newest copy of a repeated post, and no other home

### Requirement: DSH-64 Posts can be filtered by what they offer
Posts SHALL be filterable by kind, price, area, bedrooms, contract length, what a home has and district, in a window under a Filter button.

#### Scenario: Two things asked for
- **WHEN** a kitchen and a district are asked for
- **THEN** a post is listed only if one of its homes has both

### Requirement: DSH-65 Nearby places can be corrected by hand
The Map tab SHALL show gyms, schools, markets, coffee shops and bus stops from OpenStreetMap and Overture, each as its own marker, and let the owner add, move, edit, hide and merge them, each correction outliving an update of the map.

#### Scenario: An update after a correction
- **WHEN** a renamed place is read again from a newer map
- **THEN** it keeps the owner's name

### Requirement: DSH-66 The places file is written for the website
Update on the Export tab SHALL write `places.json` with the places shown and not merged away, and SHALL leave the file alone while no place was read.

#### Scenario: A map that cannot be read
- **WHEN** reading a map fails or finds nothing
- **THEN** the places read before stay, and the error can be opened

### Requirement: DSH-67 A renter's places are taken from the owner's list
The Map tab SHALL show, from the owner's own list, only gyms, schools, markets, coffee shops, bus stops and pharmacies, one listed twice once, each marked as coming from the list.

#### Scenario: An office on the list
- **WHEN** the list holds an office and a pharmacy
- **THEN** only the pharmacy is shown

### Requirement: DSH-68 The map search and the list answer as one
An address SHALL be looked up in the map and in the owner's list together: the map's areas and streets, the list's house numbers and named places, shown as exact only when the address itself is known, and each entry keeping its source.

#### Scenario: A neighbourhood the list does not cover
- **WHEN** only a neighbourhood's name is asked and the list has one stray pin of that name
- **THEN** the answer is the area the map's names share, or nothing, never the pin

### Requirement: DSH-69 A typed search forgives spelling
The search box SHALL find names despite wrong, missing or swapped letters, missing accents, joined or half-typed words and short forms, by a place's address as well as its name, offer the closest ones in order and mark the words that matched. Placing a home SHALL stay strict.

#### Scenario: A half-typed name
- **WHEN** a pharmacy's name is typed with its end left off
- **THEN** it is offered, and a home with those words is not placed on it

#### Scenario: A kind of place and a street
- **WHEN** a word of a name and a street are typed together
- **THEN** places of that name on the street are offered, the street's words marked in their addresses

### Requirement: DSH-70 A numbered address is placed by its parts
An address SHALL be split into house, ngõ, ngách and street, and the numbers compared from the street inward, using the map's alleys where the list has no address in one. Anything less than the house itself SHALL not be shown as exact.

#### Scenario: A house with its ngõ and ngách
- **WHEN** "số 3 132/72" and a street are asked and only ngõ 132 is drawn on the map
- **THEN** the home is placed on ngõ 132, as an estimate

#### Scenario: A hidden number
- **WHEN** "ngõ 7x" is asked
- **THEN** it is placed at the first known number from 70 to 79, as an estimate

#### Scenario: A house number nothing is near
- **WHEN** no known house number is near the one asked and the map draws an alley of that number
- **THEN** the home is placed on the alley, as an estimate

### Requirement: DSH-71 An address Google Maps was asked about lands where it answered
Answers collected from Google Maps SHALL be kept in their own file outside Git and used for the addresses asked, except where an answer leaves out a lane known on that street. Removing the file SHALL remove their effect.

#### Scenario: A looked-up address
- **WHEN** an address with one Google answer is placed
- **THEN** it lands on that point, shown as exact only when the answer's name has its numbers

#### Scenario: An answer off the lane
- **WHEN** the answer for "số 3 132/72" names neither 132 nor its lane and ngõ 132 is known
- **THEN** the home is placed on ngõ 132

### Requirement: DSH-72 A place's name alone lands on the place
An address that is only the name of a place on the list SHALL be placed on it when the places of that name are together. One with a house or lane number, or a road word first, SHALL be read as an address.

#### Scenario: A building by its name
- **WHEN** "chung cư" and a name on the list are asked, with the district after it
- **THEN** the home is placed on that building

### Requirement: DSH-73 An alley without its street is never matched
An alley or house number with no street SHALL be given no point nearer than the district said with it. A Google answer, a listed address or a map name that is only such a number SHALL not be matched or offered.

#### Scenario: Only an alley number
- **WHEN** a post's address is "Ngõ 110" and streets all over the city have one
- **THEN** the home has no point and waits for a person

#### Scenario: A street named after a district
- **WHEN** "Ngõ 68 Cầu Giấy" is asked
- **THEN** it is an alley of that street and is placed as before

### Requirement: DSH-74 An alley alone is no name for a place
A nearby place named only by an alley number SHALL be left out of the map, and an address that is only one SHALL be left empty. A place the owner changed SHALL stay.

#### Scenario: A café called "Ngõ 77"
- **WHEN** the places are read
- **THEN** it is not among them

### Requirement: DSH-75 A corrected copy of the labels is used
A copy of a label file named with "-v2" or higher SHALL be read in its place, the highest first. The first file SHALL stay as it was.

#### Scenario: Labels corrected later
- **WHEN** `labels-2027-01-01-v2.json` is beside `labels-2027-01-01.json`
- **THEN** the posts show what the copy says

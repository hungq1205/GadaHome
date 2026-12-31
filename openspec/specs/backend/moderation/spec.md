# Moderation Specification

## Purpose
Takes what visitors say is wrong and gives the owner a page to approve, correct, reject and take down listings. It never decides by itself and it does not sign people in.

## Requirements

### Requirement: Report request
A visitor SHALL be able to report a published listing as `rented`, `wrong`, `scam` or `remove`, with an optional note of up to 300 characters, and get 202. An unknown reason SHALL get 400, and an unknown or hidden listing 404.

#### Scenario: A rented home
- **WHEN** a visitor sends `{"reason":"rented"}` for a published listing
- **THEN** the answer is 202

### Requirement: Reports change nothing
A report alone MUST NOT change anything a visitor sees.

#### Scenario: After a report
- **GIVEN** a published listing
- **WHEN** it is reported
- **THEN** it stays published

### Requirement: Report limits
Each visitor SHALL get at most 5 reports a minute and 20 a day.

#### Scenario: A sixth report in a minute
- **GIVEN** a visitor who sent 5 reports in a minute
- **WHEN** they send another
- **THEN** the answer is 429

### Requirement: Removal requests are not crowded out
A listing SHALL keep at most 20 open reports for each reason, so reports of one kind cannot push out a removal request.

#### Scenario: Many reports then a removal
- **GIVEN** 25 reports of one kind on a listing
- **WHEN** a removal request arrives
- **THEN** the removal request is kept
- **AND** the owner sees it first

### Requirement: Blocking a number
Answering a report with keep, hide or block SHALL close the open reports of the listings it touches. On block, every listing with the same phone numbers SHALL be hidden and later ones stored hidden. The same number written differently counts as one. Putting a listing back lifts the block.

#### Scenario: Block and undo
- **GIVEN** two listings with the number `0900000000`
- **WHEN** the owner blocks one
- **THEN** both are hidden
- **AND** approving one again lifts the block

### Requirement: Review page needs a token
The review page SHALL exist only when the owner set a token of 16 characters or more, and nothing SHALL be given or changed without it.

#### Scenario: No token set
- **GIVEN** no token
- **WHEN** `/review` is asked for
- **THEN** it does not exist

### Requirement: Wrong tokens wait
After 10 wrong tokens in a minute or 100 in a day from one visitor address, even the right token SHALL have to wait there.

#### Scenario: Guessing
- **GIVEN** 100 wrong tokens in a day
- **WHEN** the right token is sent
- **THEN** the answer is 429

### Requirement: Post text never runs
The review page MUST NOT run anything found in a post.

#### Scenario: Markup in a post
- **GIVEN** a held post containing a script tag
- **WHEN** the owner reads it
- **THEN** it shows as plain text

### Requirement: Review queue
The owner SHALL see reported, held and hidden listings with their post text and contact, removal requests first, at most 100 of each, and SHALL be able to save, approve, reject, keep, hide or block. Phone numbers typed into an address are removed.

#### Scenario: A removal request
- **GIVEN** a scam report and a removal request
- **WHEN** the owner opens the queue
- **THEN** the removal request is listed first

### Requirement: Approve only what may be shown
Approving SHALL publish only a listing that has a point and a way to reach someone, and SHALL otherwise say which is missing.

#### Scenario: No point
- **GIVEN** a held listing with no point
- **WHEN** the owner approves it
- **THEN** the answer is `needs_point` and it stays held

### Requirement: Typed points are in Hanoi
A point typed by the owner SHALL be accepted only inside Hanoi.

#### Scenario: A point elsewhere
- **WHEN** the owner types the point `10.78, 106.70`
- **THEN** the answer is `bad_point`

### Requirement: A corrected address moves the pin
A listing MUST NOT stay pinned at its old place under a corrected address. The new address is located. When nothing fits, a known district puts the pin at the district centre and the listing stays as it was, and with no district the pin is removed and a published or expired listing is held.

#### Scenario: An address that is not found
- **GIVEN** a published listing
- **WHEN** the owner corrects the address to one that cannot be found, with no district
- **THEN** the old pin is removed and the listing is held

#### Scenario: Only the district is known
- **GIVEN** a published listing in `Cầu Giấy`
- **WHEN** the owner corrects the address to one that cannot be found
- **THEN** the pin moves to the district centre and the listing stays published

### Requirement: Unsaved words are kept
When the server refuses a request, the review page SHALL keep what the owner typed.

#### Scenario: A refused approval
- **GIVEN** the owner typed a price
- **WHEN** approving is refused
- **THEN** the price is still in the box

### Requirement: Warning before lifting a block
The review page SHALL warn before putting back a listing lifts the block on its number.

#### Scenario: A blocked listing
- **GIVEN** a listing hidden by a block
- **WHEN** the owner chooses to put it back
- **THEN** a warning is shown first

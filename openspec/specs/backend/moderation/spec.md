# Moderation Specification

## Purpose
Takes what visitors say is wrong and gives the owner a page to approve, correct, reject and take down listings. It never decides by itself and it does not sign people in.

This section is the big picture. The numbers, such as MOD-01, point to the requirements below, which hold the detail.

**From a report to a decision**

```mermaid
%%{init: {'theme': 'neutral'}}%%
sequenceDiagram
    actor Visitor
    actor Owner
    participant M as Moderation
    participant Loc as Locator
    participant L as Listings
    Visitor->>M: report a listing (01)
    M-->>Visitor: 202, nothing changes yet (05)
    Owner->>M: open the queue with the token (09)
    M-->>Owner: reported, held and hidden listings (11)
    Owner->>M: keep, hide or block (16)
    M->>L: hide the listings, if asked
    Owner->>M: correct an address
    M->>Loc: locate it (24)
    M->>L: store the correction
    Owner->>M: approve or reject
    M->>L: publish or hide (21)
```

| Step | Requirements |
| --- | --- |
| A visitor reports | [MOD-01](#requirement-mod-01-report-request) Report request<br>[MOD-02](#requirement-mod-02-report-note) Report note<br>[MOD-03](#requirement-mod-03-unknown-report-reason) Unknown report reason<br>[MOD-04](#requirement-mod-04-only-shown-listings-can-be-reported) Only shown listings can be reported<br>[MOD-05](#requirement-mod-05-reports-change-nothing) Reports change nothing<br>[MOD-06](#requirement-mod-06-report-limits) Report limits<br>[MOD-07](#requirement-mod-07-removal-requests-are-not-crowded-out) Removal requests are not crowded out |
| The owner gets in | [MOD-08](#requirement-mod-08-review-page-needs-a-token) Review page needs a token<br>[MOD-09](#requirement-mod-09-nothing-without-the-token) Nothing without the token<br>[MOD-10](#requirement-mod-10-wrong-tokens-wait) Wrong tokens wait |
| The owner reads | [MOD-11](#requirement-mod-11-review-queue) Review queue<br>[MOD-12](#requirement-mod-12-removal-requests-come-first) Removal requests come first<br>[MOD-13](#requirement-mod-13-queue-size) Queue size<br>[MOD-14](#requirement-mod-14-post-text-never-runs) Post text never runs |
| The owner answers a report | [MOD-15](#requirement-mod-15-owner-actions) Owner actions<br>[MOD-16](#requirement-mod-16-answering-closes-reports) Answering closes reports<br>[MOD-17](#requirement-mod-17-blocking-a-number) Blocking a number<br>[MOD-18](#requirement-mod-18-one-number-however-written) One number however written<br>[MOD-19](#requirement-mod-19-putting-back-lifts-the-block) Putting back lifts the block<br>[MOD-20](#requirement-mod-20-warning-before-lifting-a-block) Warning before lifting a block |
| The owner corrects and approves | [MOD-21](#requirement-mod-21-approve-only-what-may-be-shown) Approve only what may be shown<br>[MOD-22](#requirement-mod-22-a-refused-approval-says-why) A refused approval says why<br>[MOD-23](#requirement-mod-23-typed-points-are-in-hanoi) Typed points are in Hanoi<br>[MOD-24](#requirement-mod-24-a-corrected-address-moves-the-pin) A corrected address moves the pin<br>[MOD-25](#requirement-mod-25-a-typed-point-wins) A typed point wins<br>[MOD-26](#requirement-mod-26-an-address-that-cannot-be-placed-loses-its-pin) An address that cannot be placed loses its pin<br>[MOD-27](#requirement-mod-27-a-shown-listing-without-a-pin-is-held) A shown listing without a pin is held<br>[MOD-28](#requirement-mod-28-unsaved-words-are-kept) Unsaved words are kept |

## Requirements

### Requirement: MOD-01 Report request
A visitor SHALL be able to report a published listing as `rented`, `wrong`, `scam` or `remove`, and get 202.

#### Scenario: A rented home
- **WHEN** a visitor sends `{"reason":"rented"}` for a published listing
- **THEN** the answer is 202

### Requirement: MOD-02 Report note
A report SHALL take an optional note of up to 300 characters.

#### Scenario: A note that is too long
- **WHEN** a visitor sends a note of 301 characters
- **THEN** the answer is 400

### Requirement: MOD-03 Unknown report reason
A report with any other reason SHALL get 400.

#### Scenario: A made-up reason
- **WHEN** a visitor sends `{"reason":"nope"}`
- **THEN** the answer is 400

### Requirement: MOD-04 Only shown listings can be reported
A report on a listing that is unknown or not published SHALL get 404.

#### Scenario: A hidden listing
- **GIVEN** a hidden listing
- **WHEN** a visitor reports it
- **THEN** the answer is 404

### Requirement: MOD-05 Reports change nothing
A report alone MUST NOT change anything a visitor sees.

#### Scenario: After a report
- **GIVEN** a published listing
- **WHEN** it is reported
- **THEN** it stays published

### Requirement: MOD-06 Report limits
Each visitor SHALL get at most 5 reports a minute and 20 a day.

#### Scenario: A sixth report in a minute
- **GIVEN** a visitor who sent 5 reports in a minute
- **WHEN** they send another
- **THEN** the answer is 429

### Requirement: MOD-07 Removal requests are not crowded out
A listing SHALL keep at most 20 open reports for each reason, so reports of one kind cannot push out a removal request.

#### Scenario: Many reports then a removal
- **GIVEN** 25 reports of one kind on a listing
- **WHEN** a removal request arrives
- **THEN** the removal request is kept

### Requirement: MOD-08 Review page needs a token
The review page SHALL exist only when the owner set a token of 16 characters or more.

#### Scenario: No token set
- **GIVEN** no token
- **WHEN** `/review` is asked for
- **THEN** it does not exist

### Requirement: MOD-09 Nothing without the token
Without the token, no listing SHALL be given or changed.

#### Scenario: A wrong token
- **WHEN** the queue is asked for with a wrong token
- **THEN** the answer is 401

### Requirement: MOD-10 Wrong tokens wait
After 10 wrong tokens in a minute or 100 in a day from one visitor address, even the right token SHALL have to wait there.

#### Scenario: Guessing
- **GIVEN** 100 wrong tokens in a day
- **WHEN** the right token is sent
- **THEN** the answer is 429

### Requirement: MOD-11 Review queue
The owner SHALL see reported, held and hidden listings with their post text and contact.

#### Scenario: A held listing
- **GIVEN** a listing held for review
- **WHEN** the owner opens the queue
- **THEN** it is there with its post text and contact

### Requirement: MOD-12 Removal requests come first
The queue SHALL list reported listings with a removal request before the others.

#### Scenario: A removal request
- **GIVEN** a scam report and a later removal request
- **WHEN** the owner opens the queue
- **THEN** the removal request is listed first

### Requirement: MOD-13 Queue size
The queue SHALL hold at most 100 listings in each of its three lists.

#### Scenario: A long backlog
- **GIVEN** 101 held listings
- **WHEN** the owner opens the queue
- **THEN** 100 held listings are listed

### Requirement: MOD-14 Post text never runs
The review page MUST NOT run anything found in a post.

#### Scenario: Markup in a post
- **GIVEN** a held post containing a script tag
- **WHEN** the owner reads it
- **THEN** it shows as plain text

### Requirement: MOD-15 Owner actions
The owner SHALL be able to save, approve, reject, keep, hide or block a listing.

#### Scenario: Reject
- **GIVEN** a held listing
- **WHEN** the owner rejects it
- **THEN** it is hidden

#### Scenario: Save
- **GIVEN** a held listing
- **WHEN** the owner saves a price for it
- **THEN** the price is kept and the listing stays held

#### Scenario: Hide
- **GIVEN** a reported listing
- **WHEN** the owner chooses hide
- **THEN** it is hidden

### Requirement: MOD-16 Answering closes reports
Answering a report with keep, hide or block SHALL close the open reports of the listings it touches.

#### Scenario: Kept
- **GIVEN** a reported listing
- **WHEN** the owner chooses keep
- **THEN** it stays published and is no longer in the reported list

### Requirement: MOD-17 Blocking a number
On block, every listing with the same phone numbers SHALL be hidden.

#### Scenario: Two listings with one number
- **GIVEN** two listings with the number `0900000000`
- **WHEN** the owner blocks one
- **THEN** both are hidden

### Requirement: MOD-18 One number however written
A phone number written with `+84` for its first 0, or with spaces or punctuation, SHALL count as the same number.

#### Scenario: With the country code
- **GIVEN** one listing with `0900000000` and one with `+84 900 000 000`
- **WHEN** the owner blocks one
- **THEN** both are hidden

### Requirement: MOD-19 Putting back lifts the block
Putting a listing back SHALL lift the block on its phone numbers.

#### Scenario: Block and undo
- **GIVEN** a listing hidden by a block
- **WHEN** the owner approves it again
- **THEN** a new post with its number is published

### Requirement: MOD-20 Warning before lifting a block
The review page SHALL warn before putting back a listing lifts the block on its number.

#### Scenario: A blocked listing
- **GIVEN** a listing hidden by a block
- **WHEN** the owner chooses to put it back
- **THEN** a warning is shown first

### Requirement: MOD-21 Approve only what may be shown
Approving SHALL publish only a listing that has a point and a way to reach someone.

#### Scenario: No point
- **GIVEN** a held listing with no point
- **WHEN** the owner approves it
- **THEN** it stays held

### Requirement: MOD-22 A refused approval says why
A refused approval SHALL say whether the point or the contact is missing.

#### Scenario: Nobody to reach
- **GIVEN** a held listing with no phone and no link
- **WHEN** the owner approves it
- **THEN** the answer is `needs_contact`

#### Scenario: Nowhere to pin
- **GIVEN** a held listing with no point
- **WHEN** the owner approves it
- **THEN** the answer is `needs_point`

### Requirement: MOD-23 Typed points are in Hanoi
A point typed by the owner SHALL be accepted only inside Hanoi.

#### Scenario: A point elsewhere
- **WHEN** the owner types the point `10.78, 106.70`
- **THEN** the answer is `bad_point`

### Requirement: MOD-24 A corrected address moves the pin
A corrected address SHALL be located again and the pin put where it now points.

#### Scenario: Only the district is known
- **GIVEN** a published listing in `Cầu Giấy`
- **WHEN** the owner corrects the address to one that cannot be found
- **THEN** the pin moves to the district centre and the listing stays published

### Requirement: MOD-25 A typed point wins
A point the owner types in the same save SHALL win over the one found for the address.

#### Scenario: Address and point together
- **WHEN** the owner saves a new address and the point `21.03, 105.8`
- **THEN** the pin is at that point

### Requirement: MOD-26 An address that cannot be placed loses its pin
When a corrected address cannot be placed at all, the old pin MUST NOT stay.

#### Scenario: Not found and no district
- **GIVEN** a published listing with no district
- **WHEN** the owner corrects the address to one that cannot be found
- **THEN** the old pin is removed

### Requirement: MOD-27 A shown listing without a pin is held
A published or expired listing that loses its pin SHALL be held for review.

#### Scenario: Pin removed
- **GIVEN** a published listing
- **WHEN** a correction removes its pin
- **THEN** it is held for review

#### Scenario: An expired listing
- **GIVEN** an expired listing
- **WHEN** a correction removes its pin
- **THEN** it is held for review

### Requirement: MOD-28 Unsaved words are kept
When the server refuses a request, the review page SHALL keep what the owner typed.

#### Scenario: A refused approval
- **GIVEN** the owner typed a price
- **WHEN** approving is refused
- **THEN** the price is still in the box

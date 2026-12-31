# Listings Specification

## Purpose
Keeps every home read from a post, shows the public ones to visitors and takes old ones off the map. It does not read posts, locate addresses or decide what a report does.

## Requirements

### Requirement: Unknown stays empty
Listings SHALL leave a value empty when the post did not say it and MUST NOT guess one. A number SHALL be kept only when it is above 0, and any other wording SHALL be kept beside the listing.

#### Scenario: A post that says little
- **GIVEN** a room with a price of 0 and no area
- **WHEN** it is stored
- **THEN** its price and area are empty

### Requirement: Hidden price kept as written
When a price is written so that it hides the figure, Listings SHALL keep the words and leave the price empty.

#### Scenario: A half-hidden price
- **WHEN** a room is stored with the price `5x`
- **THEN** the price is empty
- **AND** the words `5x` are kept

### Requirement: Phone numbers kept apart
Listings SHALL keep phone numbers apart from every other field and MUST remove anything shaped like a Vietnamese phone number from the text a card shows, including addresses typed by hand. Numbers spelled in words, split by letters, or separated by commas, underscores or long dashes are not recognised.

#### Scenario: A number inside the address
- **WHEN** the address is `ngõ 1 Láng 0900 000 000`
- **THEN** the stored address is `ngõ 1 Láng`

### Requirement: Stable listing number
A home read from the same post at the same position SHALL always get the same listing number.

#### Scenario: Built again
- **GIVEN** a listing from a post
- **WHEN** the same post is read again into an empty database
- **THEN** the listing has the same number

### Requirement: Changes by hand stick
Listings SHALL remember a change made by hand and apply it again whenever that listing is stored again. The newest change to a field wins.

#### Scenario: Rebuilt after a correction
- **GIVEN** a listing whose price was corrected by hand
- **WHEN** the listing is stored again from the post
- **THEN** it has the corrected price

### Requirement: Statuses and kinds
A listing SHALL have one status of `published`, `review`, `hidden` or `expired`, and one kind of `house`, `room` or `shared_bed`. Any other value MUST be refused.

#### Scenario: An unknown status
- **WHEN** a listing is given the status `deleted`
- **THEN** the change is refused

### Requirement: Reposts renew
A repeat of the same words SHALL bring an expired listing back, and a newer one SHALL move its date forward. It MUST NOT bring back a hidden one.

#### Scenario: An expired listing posted again
- **GIVEN** an expired listing
- **WHEN** the same words are posted again
- **THEN** the listing is published with the newer date

#### Scenario: A hidden listing posted again
- **GIVEN** a listing the owner hid
- **WHEN** the same words are posted again
- **THEN** it stays hidden

### Requirement: Published only
Visitors SHALL be given only published listings.

#### Scenario: A listing under review
- **GIVEN** a listing that is under review, hidden or expired
- **WHEN** a visitor searches or opens it
- **THEN** it is not listed and opening it answers 404

### Requirement: No contact in lists
Search results and cards MUST NOT carry a phone number, the post text or a link to the poster.

#### Scenario: Cards
- **GIVEN** a published listing from a post with a phone number
- **WHEN** the cards are asked for
- **THEN** no answer contains the number or the post text

### Requirement: One listing gives the contact
Asking for one listing SHALL give its card, the post text, the phone numbers, the poster link and the post link.

#### Scenario: Opening a listing
- **WHEN** a visitor asks `GET /listings/:id` for a published listing
- **THEN** the answer holds `contact.phones` and the post text

### Requirement: Search filters
Search SHALL filter by `kinds`, `priceMin`, `priceMax`, `bedrooms` (an exact number) and `bbox`, and answer newest post first. A price filter SHALL leave out listings with no price. Unknown parameters are ignored.

#### Scenario: A price limit
- **WHEN** a visitor asks `GET /search?kinds=room&priceMax=4000000`
- **THEN** only rooms whose lowest price is at most 4,000,000 dong are listed

### Requirement: Bad requests
A request with a value of the wrong form SHALL get 400, and an unknown listing SHALL get 404.

#### Scenario: A malformed box
- **WHEN** a visitor asks `GET /search?bbox=a`
- **THEN** the answer is 400

### Requirement: Request limits
Each visitor SHALL get at most 40 listing details a minute and 300 a day, and at most 120 other requests a minute and 5,000 a day. Over a limit the answer is 429 with the time to wait.

#### Scenario: Too many details
- **GIVEN** a visitor at the limit for details
- **WHEN** they open one more listing
- **THEN** the answer is 429
- **AND** cards still load

### Requirement: Allowed browser origins
A browser SHALL be allowed to read answers only from the web addresses the owner listed.

#### Scenario: A report from the site
- **GIVEN** the site address is listed
- **WHEN** the browser asks before sending a report
- **THEN** it is told it may
- **AND** no other address is

### Requirement: Search changes nothing
Public requests for listings MUST NOT change stored data.

#### Scenario: Reading twice
- **WHEN** a visitor searches and opens a listing twice
- **THEN** the stored listings are the same as before

### Requirement: Expired photo links left out
A card MUST NOT give a photo link after the end date written in it.

#### Scenario: One dead link
- **GIVEN** a listing with one expired and one live photo link
- **WHEN** its card is asked for
- **THEN** only the live link is given

### Requirement: Photo links
Listings SHALL keep photos as links and download nothing. A card SHALL carry at most 8 links, the newest post first, and a photo with no image link is skipped.

#### Scenario: Many photos
- **GIVEN** a listing with 12 live photo links
- **WHEN** its card is asked for
- **THEN** it holds 8

### Requirement: Old listings expire
A published listing whose newest post is older than 30 days SHALL be taken off the map within a day. A post with no date counts from when it was stored.

#### Scenario: Forty days old
- **GIVEN** a listing whose newest post is 40 days old
- **WHEN** the daily sweep runs
- **THEN** the listing is expired

### Requirement: Removed stays removed
Neither a repost nor the sweep SHALL bring back a listing the owner removed.

#### Scenario: Sweep and repost
- **GIVEN** a listing taken off by hand
- **WHEN** it is posted again and the sweep runs
- **THEN** it stays hidden

### Requirement: When a listing is shown
A listing SHALL be published only when it has a map point and a way to reach someone, which is a phone number, the poster link or the post link. Otherwise it SHALL be held for review. A missing price or a district-only point does not hold it.

#### Scenario: No way to reach anyone
- **GIVEN** a home with a point but no phone and no link
- **WHEN** it is stored
- **THEN** it is held for review

#### Scenario: No point
- **GIVEN** a home with a phone number but no point
- **WHEN** it is stored
- **THEN** it is held for review

### Requirement: Cards and search answers
`GET /cards` SHALL answer the cards asked for by `ids` (up to 500), or all of them. `GET /search` SHALL answer only `id`, `kind`, `price_from`, `lat` and `lon` for each listing. Both give at most 5,000, newest post first. The post text and links of one listing are those of its newest post.

#### Scenario: Two cards
- **WHEN** a visitor asks `GET /cards?ids=1,2`
- **THEN** only those two published listings are answered

### Requirement: Behind a proxy
With `TRUST_PROXY` set to 1 the limits SHALL count the visitor's address as the proxy reports it. Without it, every visitor behind a proxy shares one count.

#### Scenario: No setting
- **GIVEN** the server is behind a proxy and `TRUST_PROXY` is not set
- **WHEN** two visitors ask
- **THEN** they count against the same limit

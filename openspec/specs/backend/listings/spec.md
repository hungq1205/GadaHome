# Listings Specification

## Purpose
Keeps every home read from a post, shows the public ones to visitors and takes old ones off the map. It does not read posts, locate addresses or decide what a report does.

This section is the big picture. The numbers, such as LIS-01, point to the requirements below, which hold the detail.

**The life of a listing**

```mermaid
%%{init: {'theme': 'neutral'}}%%
stateDiagram-v2
    [*] --> published : point and contact, 11
    [*] --> review : point or contact missing, 12
    [*] --> hidden : number blocked
    review --> published : owner approves
    published --> review : pin lost
    published --> expired : over 30 days, 16
    expired --> published : posted again 14, or approved
    expired --> review : pin lost
    published --> hidden : taken off
    review --> hidden : rejected
    expired --> hidden : taken off
    hidden --> published : owner approves
```

| Step | Requirements |
| --- | --- |
| Store what a post says | [LIS-01](#requirement-lis-01-unknown-stays-empty) Unknown stays empty<br>[LIS-02](#requirement-lis-02-only-numbers-above-zero) Only numbers above zero<br>[LIS-03](#requirement-lis-03-hidden-price-kept-as-written) Hidden price kept as written<br>[LIS-04](#requirement-lis-04-phone-numbers-kept-apart) Phone numbers kept apart<br>[LIS-05](#requirement-lis-05-no-phone-numbers-in-card-text) No phone numbers in card text<br>[LIS-06](#requirement-lis-06-stable-listing-number) Stable listing number<br>[LIS-07](#requirement-lis-07-changes-by-hand-stick) Changes by hand stick<br>[LIS-08](#requirement-lis-08-the-newest-change-wins) The newest change wins<br>[LIS-10](#requirement-lis-10-kinds) Kinds |
| Decide its status | [LIS-09](#requirement-lis-09-statuses) Statuses<br>[LIS-11](#requirement-lis-11-when-a-listing-is-shown) When a listing is shown<br>[LIS-12](#requirement-lis-12-held-for-review) Held for review<br>[LIS-13](#requirement-lis-13-rough-listings-are-still-shown) Rough listings are still shown |
| Keep it up to date | [LIS-14](#requirement-lis-14-reposts-renew) Reposts renew<br>[LIS-15](#requirement-lis-15-reposts-move-the-date) Reposts move the date<br>[LIS-16](#requirement-lis-16-old-listings-expire) Old listings expire<br>[LIS-17](#requirement-lis-17-undated-posts-age-from-storing) Undated posts age from storing<br>[LIS-18](#requirement-lis-18-removed-stays-removed) Removed stays removed |
| Show it to visitors | [LIS-19](#requirement-lis-19-published-only) Published only<br>[LIS-20](#requirement-lis-20-cards-by-number) Cards by number<br>[LIS-21](#requirement-lis-21-search-answers-are-small) Search answers are small<br>[LIS-22](#requirement-lis-22-newest-first) Newest first<br>[LIS-23](#requirement-lis-23-answer-size) Answer size<br>[LIS-24](#requirement-lis-24-no-contact-in-lists) No contact in lists<br>[LIS-25](#requirement-lis-25-one-listing-gives-the-contact) One listing gives the contact<br>[LIS-26](#requirement-lis-26-the-newest-post-speaks) The newest post speaks<br>[LIS-27](#requirement-lis-27-search-changes-nothing) Search changes nothing<br>[LIS-32](#requirement-lis-32-unknown-listing) Unknown listing |
| Search | [LIS-28](#requirement-lis-28-search-filters) Search filters<br>[LIS-29](#requirement-lis-29-price-filters-skip-unpriced-listings) Price filters skip unpriced listings<br>[LIS-30](#requirement-lis-30-unknown-parameters-are-ignored) Unknown parameters are ignored<br>[LIS-31](#requirement-lis-31-bad-requests) Bad requests |
| Photos | [LIS-33](#requirement-lis-33-photos-stay-links) Photos stay links<br>[LIS-34](#requirement-lis-34-eight-photos-on-a-card) Eight photos on a card<br>[LIS-35](#requirement-lis-35-photos-without-an-image-are-skipped) Photos without an image are skipped<br>[LIS-36](#requirement-lis-36-expired-photo-links-left-out) Expired photo links left out |
| Protect the server | [LIS-37](#requirement-lis-37-limit-on-listing-details) Limit on listing details<br>[LIS-38](#requirement-lis-38-limit-on-other-requests) Limit on other requests<br>[LIS-39](#requirement-lis-39-over-a-limit-says-how-long) Over a limit says how long<br>[LIS-40](#requirement-lis-40-behind-a-proxy) Behind a proxy<br>[LIS-41](#requirement-lis-41-no-proxy-setting) No proxy setting<br>[LIS-42](#requirement-lis-42-allowed-browser-origins) Allowed browser origins |
| Keep it whole and current | [LIS-43](#requirement-lis-43-terms-of-the-rent) Terms of the rent<br>[LIS-44](#requirement-lis-44-saving-a-home-again-updates-it) Saving a home again updates it |

## Requirements

### Requirement: LIS-01 Unknown stays empty
A value the post did not say SHALL be left empty, not guessed.

#### Scenario: A post that says little
- **GIVEN** a room with no area
- **WHEN** it is stored
- **THEN** its area is empty

### Requirement: LIS-02 Only numbers above zero
For a numeric value, anything but a number above 0 SHALL be left empty and kept as written beside the listing, except a parking fee of 0, which means free.

#### Scenario: A price of zero
- **GIVEN** a room with a price of 0
- **WHEN** it is stored
- **THEN** its price is empty
- **AND** the 0 is kept beside the listing

#### Scenario: Free parking
- **WHEN** a room is stored with a parking fee of 0
- **THEN** its parking fee is 0

### Requirement: LIS-03 Hidden price kept as written
When a price is written so that it hides the figure, Listings SHALL keep the words and leave the price empty.

#### Scenario: A half-hidden price
- **WHEN** a room is stored with the price `5x`
- **THEN** the price is empty
- **AND** the words `5x` are kept

### Requirement: LIS-04 Phone numbers kept apart
Listings SHALL keep a listing's phone numbers apart from every other field.

#### Scenario: A post with a number
- **GIVEN** a home with the phone number `0900000000`
- **WHEN** its card is asked for
- **THEN** no field of the card holds the number

### Requirement: LIS-05 No phone numbers in card text
Listings MUST remove anything shaped like a Vietnamese phone number from the text a card shows, including addresses typed by hand. Numbers spelled in words or split by letters are not recognised.

#### Scenario: A number inside the address
- **WHEN** the address is `ngõ 1 Láng 0900 000 000`
- **THEN** the stored address is `ngõ 1 Láng`

#### Scenario: A number written another way
- **WHEN** the address ends with `(+84) 900-000-000`
- **THEN** the stored address does not hold it

#### Scenario: A sum is not a number
- **WHEN** a note reads `840,000 = 9,240,000`
- **THEN** it is kept as written

#### Scenario: A number typed by the owner
- **WHEN** the owner saves the address `Trần Vỹ 0900 000 000`
- **THEN** the stored address is `Trần Vỹ`

### Requirement: LIS-06 Stable listing number
A home read from the same post at the same position SHALL always get the same listing number.

#### Scenario: Built again
- **GIVEN** a listing from a post
- **WHEN** the same post is read again into an empty database
- **THEN** the listing has the same number

### Requirement: LIS-07 Changes by hand stick
A change made by hand SHALL be applied again whenever that listing is stored again.

#### Scenario: Rebuilt after a correction
- **GIVEN** a listing whose price was corrected by hand
- **WHEN** the listing is stored again from the post
- **THEN** it has the corrected price

### Requirement: LIS-08 The newest change wins
When a field was changed by hand more than once, the newest value SHALL be used.

#### Scenario: Corrected twice
- **GIVEN** a price corrected to 3 million and later to 4 million
- **WHEN** the listing is stored again
- **THEN** its price is 4 million

### Requirement: LIS-09 Statuses
A listing SHALL take only the statuses `published`, `review`, `hidden` and `expired`.

#### Scenario: An unknown status
- **WHEN** a listing is given the status `deleted`
- **THEN** the change is refused

### Requirement: LIS-10 Kinds
A listing SHALL take only the kinds `house`, `room` and `shared_bed`.

#### Scenario: An unknown kind
- **WHEN** a listing is given the kind `office`
- **THEN** the change is refused

### Requirement: LIS-11 When a listing is shown
A listing SHALL be published by itself only when it has a map point and a way to reach someone, which is a phone number, the poster link or the post link.

#### Scenario: A point and a phone number
- **GIVEN** a home with a point and a phone number
- **WHEN** it is stored
- **THEN** it is published

### Requirement: LIS-12 Held for review
A listing that lacks a map point or a way to reach someone SHALL be held for review, unless its number is blocked.

#### Scenario: No way to reach anyone
- **GIVEN** a home with a point but no phone and no link
- **WHEN** it is stored
- **THEN** it is held for review

#### Scenario: No point
- **GIVEN** a home with a phone number but no point
- **WHEN** it is stored
- **THEN** it is held for review

### Requirement: LIS-13 Rough listings are still shown
A missing price or a district-only point SHALL NOT hold a listing.

#### Scenario: District centre and no price
- **GIVEN** a home with a district-only point, a phone number and no price
- **WHEN** it is stored
- **THEN** it is published

### Requirement: LIS-14 Reposts renew
A repeat of the same words SHALL bring an expired listing back.

#### Scenario: An expired listing posted again
- **GIVEN** an expired listing
- **WHEN** the same words are posted again
- **THEN** the listing is published

### Requirement: LIS-15 Reposts move the date
A listing's date SHALL be that of the newest post of its words.

#### Scenario: A newer repost
- **GIVEN** a listing from a post
- **WHEN** the same words are posted four days later
- **THEN** the listing takes the later date

#### Scenario: An older copy
- **GIVEN** a listing from a post
- **WHEN** an older copy of the same words is taken
- **THEN** the date stays

### Requirement: LIS-16 Old listings expire
A published listing whose newest post is older than 30 days SHALL be taken off the map within a day.

#### Scenario: Forty days old
- **GIVEN** a listing whose newest post is 40 days old
- **WHEN** the daily sweep runs
- **THEN** the listing is expired

### Requirement: LIS-17 Undated posts age from storing
The age of a listing whose post has no date SHALL count from when it was stored.

#### Scenario: No date
- **GIVEN** a listing from an undated post, stored today
- **WHEN** the sweep runs
- **THEN** it stays published

#### Scenario: Stored long ago
- **GIVEN** a listing from an undated post, stored 40 days ago
- **WHEN** the sweep runs
- **THEN** it is expired

### Requirement: LIS-18 Removed stays removed
Neither a repost nor the sweep SHALL bring back a hidden listing.

#### Scenario: Sweep and repost
- **GIVEN** a listing taken off by hand
- **WHEN** it is posted again and the sweep runs
- **THEN** it stays hidden

### Requirement: LIS-19 Published only
Visitors SHALL be given only published listings.

#### Scenario: A listing under review
- **GIVEN** a listing that is under review, hidden or expired
- **WHEN** a visitor searches or opens it
- **THEN** it is not listed and opening it answers 404

### Requirement: LIS-20 Cards by number
`GET /cards` SHALL answer the cards asked for by `ids` (up to 500), or all of them.

#### Scenario: Two cards
- **WHEN** a visitor asks `GET /cards?ids=1,2`
- **THEN** only those two published listings are answered

#### Scenario: No numbers given
- **GIVEN** fewer than 5,000 published listings
- **WHEN** a visitor asks `GET /cards`
- **THEN** every published listing is answered

#### Scenario: Too many numbers
- **WHEN** a visitor asks for 501 cards at once
- **THEN** the answer is 400

### Requirement: LIS-21 Search answers are small
`GET /search` SHALL answer only `id`, `kind`, `price_from`, `lat` and `lon` for each listing.

#### Scenario: One match
- **WHEN** a visitor searches
- **THEN** each listing holds those five values and nothing else

### Requirement: LIS-22 Newest first
Cards and search SHALL answer the newest post first.

#### Scenario: Two dates
- **GIVEN** an older and a newer published listing
- **WHEN** a visitor searches
- **THEN** the newer one comes first

### Requirement: LIS-23 Answer size
Cards and search SHALL each give at most 5,000 listings.

#### Scenario: More than the limit
- **GIVEN** 5,001 published listings
- **WHEN** a visitor searches
- **THEN** 5,000 are answered

### Requirement: LIS-24 No contact in lists
Search results and cards MUST NOT carry a phone number, the post text or a link to the poster.

#### Scenario: Cards
- **GIVEN** a published listing from a post with a phone number
- **WHEN** the cards are asked for
- **THEN** no answer contains the number or the post text

### Requirement: LIS-25 One listing gives the contact
Asking for one listing SHALL give its card, the post text, the phone numbers, the poster link and the post link.

#### Scenario: Opening a listing
- **WHEN** a visitor asks `GET /listings/:id` for a published listing
- **THEN** the answer holds `contact.phones` and the post text

### Requirement: LIS-26 The newest post speaks
The post text and links of one listing SHALL be those of its newest post.

#### Scenario: Posted twice
- **GIVEN** a listing from two posts with different links
- **WHEN** a visitor opens it
- **THEN** the links are those of the newer post

### Requirement: LIS-27 Search changes nothing
Public requests for listings MUST NOT change stored data.

#### Scenario: Reading twice
- **WHEN** a visitor searches and opens a listing twice
- **THEN** the stored listings are the same as before

### Requirement: LIS-28 Search filters
`GET /search` SHALL filter by `kinds`, `priceMin`, `priceMax`, `bedrooms` (an exact number) and `bbox`.

#### Scenario: A price limit
- **WHEN** a visitor asks `GET /search?kinds=room&priceMax=4000000`
- **THEN** only rooms whose lowest price is at most 4,000,000 dong are listed

### Requirement: LIS-29 Price filters skip unpriced listings
A price filter SHALL leave out listings with no price.

#### Scenario: A listing with no price
- **GIVEN** a published listing with no price
- **WHEN** a visitor searches with `priceMax`
- **THEN** it is not listed

### Requirement: LIS-30 Unknown parameters are ignored
`GET /search` SHALL ignore parameters it does not know.

#### Scenario: A stray parameter
- **WHEN** a visitor asks `GET /search?colour=red`
- **THEN** the answer is the same as for `GET /search`

### Requirement: LIS-31 Bad requests
A request with a value of the wrong form SHALL get 400.

#### Scenario: A malformed box
- **WHEN** a visitor asks `GET /search?bbox=a`
- **THEN** the answer is 400

### Requirement: LIS-32 Unknown listing
A listing that does not exist SHALL get 404.

#### Scenario: No such number
- **WHEN** a visitor asks `GET /listings/999999` and there is no such listing
- **THEN** the answer is 404

### Requirement: LIS-33 Photos stay links
Listings SHALL keep photos as links and download nothing.

#### Scenario: A post with photos
- **WHEN** a post with photo links is stored
- **THEN** only the links are kept

### Requirement: LIS-34 Eight photos on a card
A card SHALL carry at most 8 photo links, the newest post first.

#### Scenario: Many photos
- **GIVEN** a listing with 12 live photo links
- **WHEN** its card is asked for
- **THEN** it holds 8

### Requirement: LIS-35 Photos without an image are skipped
A photo with no image link SHALL be left out.

#### Scenario: A page link only
- **GIVEN** a photo with a page link and no image link
- **WHEN** the post is stored
- **THEN** the card does not hold it

### Requirement: LIS-36 Expired photo links left out
A card MUST NOT give a photo link after the end date written in it.

#### Scenario: One dead link
- **GIVEN** a listing with one expired and one live photo link
- **WHEN** its card is asked for
- **THEN** only the live link is given

### Requirement: LIS-37 Limit on listing details
Each visitor SHALL get at most 40 listing details a minute and 300 a day.

#### Scenario: Too many details
- **GIVEN** a visitor at the limit for details
- **WHEN** they open one more listing
- **THEN** the answer is 429
- **AND** cards still load

### Requirement: LIS-38 Limit on other requests
Each visitor SHALL get at most 120 other requests a minute and 5,000 a day.

#### Scenario: Too many searches
- **GIVEN** a visitor who asked for cards 120 times in a minute
- **WHEN** they ask once more
- **THEN** the answer is 429

### Requirement: LIS-39 Over a limit says how long
An answer of 429 SHALL say how long to wait.

#### Scenario: Refused
- **WHEN** a visitor is over a limit
- **THEN** the answer carries `retry-after`

### Requirement: LIS-40 Behind a proxy
With `TRUST_PROXY` set to 1, the limits SHALL count the visitor's address as the proxy reports it.

#### Scenario: Two visitors through one proxy
- **GIVEN** `TRUST_PROXY` is 1
- **WHEN** two visitors ask through the proxy
- **THEN** each has its own count

### Requirement: LIS-41 No proxy setting
Without `TRUST_PROXY`, the limits SHALL count the address the request comes from.

#### Scenario: No setting
- **GIVEN** the server is behind a proxy and `TRUST_PROXY` is not set
- **WHEN** two visitors ask
- **THEN** they count against the same limit

### Requirement: LIS-42 Allowed browser origins
A browser SHALL be allowed to read answers only from the web addresses the owner listed.

#### Scenario: A report from the site
- **GIVEN** the site address is listed
- **WHEN** the browser asks before sending a report
- **THEN** it is told it may
- **AND** no other address is

### Requirement: LIS-43 Terms of the rent
A listing SHALL keep a private kitchen, a parking fee, a contract length, a lease takeover and a short stay, and give them on its card.

#### Scenario: A room with terms
- **GIVEN** a room with a private kitchen and a six month contract
- **WHEN** its card is asked for
- **THEN** the card holds both

### Requirement: LIS-44 Saving a home again updates it
A home saved again from the same post SHALL take the new values, keeping changes by hand and a hidden or expired status.

#### Scenario: A corrected price
- **GIVEN** a stored room
- **WHEN** it is saved again with another price
- **THEN** there is one room, with the new price

#### Scenario: Taken off before
- **GIVEN** a room hidden by hand
- **WHEN** it is saved again
- **THEN** it stays hidden

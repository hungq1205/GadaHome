# Web app

Job: the screens: front page, search page with list and map, listing page. They connect the web modules.

## Takes and gives

Takes listings from Listings search when `VITE_API_URL` is set (`--mode real`), else the samples. Gives what the visitor sees, and sends a report about a listing to Reports and removal. The browser filters what it has loaded.

## When it fails

Says the listings could not load and offers retry. It never shows samples in real mode. A missing map background does not hold the page up.

## Rules every version follows

Cards carry no phone number; it is asked for when a listing is opened. Names from posts are escaped before they reach the page.

## Needs

Listings search, Reports and removal, Pin placer, Sentence search, Saved.

## Decisions

### 2026-12-30 Draw 30 cards at a time
Passed over: draw all, or load by map square
Why: stays smooth and is simple
Who: Claude chose it
Look again when: listings reach the thousands

### 2026-12-30 Hide invented nearby places next to real listings
Passed over: keep showing them
Why: they would look real
Who: Claude chose it
Look again when: Places has real data

### 2026-12-30 Hide the front page row of homes while none has a photo
Passed over: show empty pictures
Why: an empty row looks broken
Who: Claude chose it
Look again when: photos work

### 2026-12-30 A price slider pushed to its end sets no limit
Passed over: keep the slider limits
Why: cheap and dear homes are not lost
Who: Claude chose it
Look again when: the slider range changes

### 2026-12-30 The yard filter matches balcony or yard
Passed over: drop the filter
Why: it is the only field there is
Who: Claude chose it
Look again when: the fields are split

### 2026-12-30 The Zalo button opens a chat with the post phone number
Passed over: hide it
Why: most numbers use Zalo, not checked
Who: Claude chose it
Look again when: visitors report dead chats

### 2026-12-30 A post without a number offers to message the poster
Passed over: hide the button
Why: there is still a way to reach them
Who: Claude chose it
Look again when: never

### 2026-12-30 Report buttons only next to real listings, with thanks shown at once
Passed over: buttons on the sample site; wait for the server before saying thanks
Why: the samples have no server; nobody should wait on a tap
Who: Claude chose it
Look again when: reports get lost

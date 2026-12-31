# Saved Specification

## Purpose
Keeps the listings a visitor marks, on their own device. It has no accounts and does not sync between devices.

This section is the big picture. The numbers, such as SAV-01, point to the requirements below, which hold the detail.

| Step | Requirements |
| --- | --- |
| Mark | [SAV-01](#requirement-sav-01-marks-are-kept) Marks are kept<br>[SAV-02](#requirement-sav-02-marks-are-never-sent) Marks are never sent<br>[SAV-03](#requirement-sav-03-storage-refused-or-damaged) Storage refused or damaged |
| Stay in step | [SAV-04](#requirement-sav-04-other-tabs) Other tabs |
| The saved list | [SAV-05](#requirement-sav-05-unmarking-can-be-undone) Unmarking can be undone<br>[SAV-06](#requirement-sav-06-gone-listings-are-not-counted) Gone listings are not counted<br>[SAV-07](#requirement-sav-07-marks-outlast-their-listings) Marks outlast their listings |

## Requirements

### Requirement: SAV-01 Marks are kept
A marked listing SHALL still be marked after a reload, with no account.

#### Scenario: Reload
- **GIVEN** listings `a` and `b` are marked
- **WHEN** the page is loaded again
- **THEN** both are marked

### Requirement: SAV-02 Marks are never sent
Saved marks MUST NOT be sent anywhere.

#### Scenario: Marking
- **WHEN** a visitor marks a listing
- **THEN** nothing is sent over the network

### Requirement: SAV-03 Storage refused or damaged
When the browser refuses storage or holds nonsense, marking SHALL still work for the visit.

#### Scenario: A private window
- **GIVEN** storage is refused
- **WHEN** a listing is marked
- **THEN** it shows as marked and nothing fails

#### Scenario: Damaged storage
- **GIVEN** real listings and a stored list that is nonsense
- **WHEN** the page is loaded
- **THEN** nothing fails and nothing is marked

### Requirement: SAV-04 Other tabs
A mark made in another tab SHALL show in this one.

#### Scenario: Two tabs
- **GIVEN** the site open twice
- **WHEN** a listing is marked in one
- **THEN** it shows marked in the other

### Requirement: SAV-05 Unmarking can be undone
A card unmarked while the saved list is open SHALL stay until the list is left.

#### Scenario: A slip
- **GIVEN** the saved list is open
- **WHEN** the visitor unmarks a card
- **THEN** the card stays and can be marked again

### Requirement: SAV-06 Gone listings are not counted
The saved count SHALL leave out a listing that left the site.

#### Scenario: A removed listing
- **GIVEN** a marked listing that is no longer published
- **WHEN** the site opens
- **THEN** the saved count leaves it out

### Requirement: SAV-07 Marks outlast their listings
A mark for a listing that left the site SHALL be kept.

#### Scenario: A listing that comes back
- **GIVEN** a marked listing that left the site
- **WHEN** it is published again
- **THEN** it shows as marked

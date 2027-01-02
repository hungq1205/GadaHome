# backend/places Specification

## Purpose

Keeps the places around homes, such as schools, markets and bus stops, lets the owner correct or hide them, and gives
the shown ones to visitors. It does not collect map data.

This section is the big picture. The numbers, such as PLA-01, point to the requirements below, which hold the detail.

**Where a place comes from**

```mermaid
%%{init: {'theme': 'neutral'}}%%
flowchart LR
    file[Places file] -->|load 02, 06| store[(Places)]
    owner[Owner] -->|add 05, change 03| store
    store -->|shown ones 04| visitor[Visitor]
```

| Step | Requirements |
| --- | --- |
| Store | [PLA-01](#requirement-pla-01-what-a-place-is) What a place is<br>[PLA-02](#requirement-pla-02-a-place-loaded-again-is-updated) A place loaded again is updated<br>[PLA-06](#requirement-pla-06-a-load-says-what-it-did) A load says what it did |
| Correct | [PLA-03](#requirement-pla-03-edits-by-hand-stay) Edits by hand stay<br>[PLA-05](#requirement-pla-05-places-added-by-hand) Places added by hand |
| Show | [PLA-04](#requirement-pla-04-hidden-places-are-not-given-out) Hidden places are not given out |

## Requirements

### Requirement: PLA-01 What a place is
A place SHALL have a name, a map point and one of the kinds `gym`, `school`, `market`, `coffee`, `bus` and `pharmacy`.

#### Scenario: A kind that is not known
- **WHEN** a file holds a place of kind `casino`
- **THEN** it is left out and the load says why

### Requirement: PLA-02 A place loaded again is updated
A place with the same source and source id SHALL be updated, not added a second time.

#### Scenario: A new name
- **GIVEN** a loaded place
- **WHEN** a newer file gives it another name
- **THEN** there is one place, with the new name

### Requirement: PLA-03 Edits by hand stay
A change made by hand SHALL stay when the place is loaded again.

#### Scenario: Reloaded after a rename
- **GIVEN** a place renamed by hand
- **WHEN** the file is loaded again
- **THEN** the name typed by hand is kept

### Requirement: PLA-04 Hidden places are not given out
Visitors SHALL NOT be given a hidden place.

#### Scenario: A hidden school
- **GIVEN** a place hidden by hand
- **WHEN** a visitor asks for the places
- **THEN** it is not among them

### Requirement: PLA-05 Places added by hand
The owner SHALL be able to add a place that no map has.

#### Scenario: A new coffee shop
- **WHEN** a place is added by hand
- **THEN** visitors are given it, with `owner` as its source

### Requirement: PLA-06 A load says what it did
A load SHALL count the places added and updated, and say why each other one was left out.

#### Scenario: One good and one broken
- **GIVEN** a file with a good place and one with no point
- **WHEN** it is loaded
- **THEN** one is added and one is listed as left out

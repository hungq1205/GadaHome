# web/posting Specification

## Purpose

The screen where a person writes their own home for rent.

This section is the big picture. The numbers, such as WPO-01, point to the requirements below, which hold the detail.

```mermaid
%%{init: {'theme': 'neutral'}}%%
flowchart LR
    open[Open 01] --> form[Form 02, 05]
    paste[Paste a post 03, 04] --> form
    form -->|send 06| sent[Sent: change or delete]
```

| Step | Requirements |
| --- | --- |
| 1 | [WPO-01 Posting shows only on this computer](#requirement-wpo-01-posting-shows-only-on-this-computer) Posting shows only on this computer |
| 2 | [WPO-02 Every fact has a field](#requirement-wpo-02-every-fact-has-a-field) Every fact has a field |
| 3 | [WPO-03 Filling never overwrites](#requirement-wpo-03-filling-never-overwrites) Filling never overwrites |
| 4 | [WPO-04 Filled fields are marked](#requirement-wpo-04-filled-fields-are-marked) Filled fields are marked |
| 5 | [WPO-05 A description for the rest](#requirement-wpo-05-a-description-for-the-rest) A description for the rest |
| 6 | [WPO-06 What is typed stays on a refusal](#requirement-wpo-06-what-is-typed-stays-on-a-refusal) What is typed stays on a refusal |

## Requirements

### Requirement: WPO-01 Posting shows only on this computer
The website SHALL offer posting only when it is opened on the computer that runs it.

#### Scenario: The public site
- **WHEN** the site is opened from its public address
- **THEN** there is no way to post

### Requirement: WPO-02 Every fact has a field
The form SHALL have a field for each fact of a home, each of which may be left empty.

#### Scenario: Only the needed ones
- **WHEN** a person fills only the phone and the address
- **THEN** the post is sent

### Requirement: WPO-03 Filling never overwrites
Filling from a pasted post MUST NOT change what the person typed.

#### Scenario: A typed price
- **WHEN** the person typed a price and then fills from a post with another
- **THEN** the typed price stays

### Requirement: WPO-04 Filled fields are marked
A field filled from a pasted post SHALL be marked until the person changes it.

#### Scenario: Checking
- **WHEN** a post is read
- **THEN** the filled fields stand out

### Requirement: WPO-05 A description for the rest
The form SHALL have a free description, with a hint to add what the fields do not cover.

#### Scenario: Opening hours
- **WHEN** a person writes when the gate closes
- **THEN** it is shown with the home

### Requirement: WPO-06 What is typed stays on a refusal
A refused post MUST NOT clear the form.

#### Scenario: A wrong number
- **WHEN** the phone number is too short
- **THEN** the form says so and keeps everything

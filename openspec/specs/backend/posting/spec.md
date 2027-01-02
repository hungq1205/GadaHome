# backend/posting Specification

## Purpose

Lets a person put their own home on the website: its facts, a description and photos. The post takes the same way in as any other, and waits for the owner.

This section is the big picture. The numbers, such as POS-01, point to the requirements below, which hold the detail.

```mermaid
%%{init: {'theme': 'neutral'}}%%
flowchart LR
    text[Pasted post] -->|read 09| form[Form]
    form -->|send 01-03, 08| held[(Held for review 04)]
    form -->|change 05, 06, delete 07| held
    held -->|the owner approves| map[Map]
```

| Step | Requirements |
| --- | --- |
| 1 | [POS-01 Only a known user posts](#requirement-pos-01-only-a-known-user-posts) Only a known user posts |
| 2 | [POS-02 The test user is local only](#requirement-pos-02-the-test-user-is-local-only) The test user is local only |
| 3 | [POS-03 What a post needs](#requirement-pos-03-what-a-post-needs) What a post needs |
| 4 | [POS-04 A post waits for the owner](#requirement-pos-04-a-post-waits-for-the-owner) A post waits for the owner |
| 5 | [POS-05 Only the writer changes a post](#requirement-pos-05-only-the-writer-changes-a-post) Only the writer changes a post |
| 6 | [POS-06 A changed post replaces the old one](#requirement-pos-06-a-changed-post-replaces-the-old-one) A changed post replaces the old one |
| 7 | [POS-07 A deleted post is gone](#requirement-pos-07-a-deleted-post-is-gone) A deleted post is gone |
| 8 | [POS-08 Photos are kept here](#requirement-pos-08-photos-are-kept-here) Photos are kept here |
| 9 | [POS-09 A pasted post can be read](#requirement-pos-09-a-pasted-post-can-be-read) A pasted post can be read |

## Requirements

### Requirement: POS-01 Only a known user posts
A post MUST be taken only from a known user.

#### Scenario: Nobody signed in
- **WHEN** the server cannot tell who is asking
- **THEN** the post is refused

### Requirement: POS-02 The test user is local only
Until accounts exist, the server SHALL know only a test user, and only for a request from its own computer and its own pages.

#### Scenario: Another website asks
- **WHEN** a page of another site sends a post to this computer
- **THEN** the post is refused

### Requirement: POS-03 What a post needs
A post SHALL have a kind of home, a phone number and an address.

#### Scenario: No phone
- **WHEN** a post has no phone number
- **THEN** it is refused

### Requirement: POS-04 A post waits for the owner
A new or changed post SHALL be held for review.

#### Scenario: A complete post
- **WHEN** a post has a phone number and an address the map knows
- **THEN** it is held, not shown

### Requirement: POS-05 Only the writer changes a post
A post MUST be changed or deleted only by the user who wrote it.

#### Scenario: Someone else
- **WHEN** another user asks to delete it
- **THEN** they are told it does not exist

### Requirement: POS-06 A changed post replaces the old one
A changed post SHALL replace the words, photos and facts of the old one, and the owner's corrections to it.

#### Scenario: A new price
- **WHEN** a shown post gets a new price
- **THEN** the home takes the new price and waits for review

### Requirement: POS-07 A deleted post is gone
A deleted post's home and photos SHALL be removed.

#### Scenario: Deleted while shown
- **WHEN** the writer deletes a shown post
- **THEN** it leaves the map

### Requirement: POS-08 Photos are kept here
A post SHALL take up to 8 pictures, each JPEG, PNG or WebP and at most 8 MB, kept by the server.

#### Scenario: Not a picture
- **WHEN** a text file is sent as a photo
- **THEN** it is refused

### Requirement: POS-09 A pasted post can be read
The server SHALL give the form fields that a pasted post states.

#### Scenario: A price written short
- **WHEN** the text says `3tr5`
- **THEN** the price is 3,500,000

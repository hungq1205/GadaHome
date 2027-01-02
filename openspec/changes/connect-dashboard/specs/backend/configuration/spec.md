# Spec Delta

## Purpose
Keeps what the owner decides about collecting: which groups are read, by which account, when, and whether collecting is on at all. It does not collect and it never contacts Facebook.

## ADDED Requirements

### Requirement: CON-01 Groups to read
The owner SHALL be able to add a group by its link, with a name and its number, and to change, enable, disable and remove it.

#### Scenario: No name given
- **WHEN** a group is added with a link only
- **THEN** the last part of the link is its name

### Requirement: CON-02 No group twice
A link or number that is already in the list SHALL be refused.

#### Scenario: Another spelling
- **GIVEN** the group `facebook.com/groups/vi.du`
- **WHEN** `fb.com/groups/VI.DU` is added
- **THEN** it is refused

### Requirement: CON-03 Removing a group keeps its posts
Removing a group SHALL keep its posts and listings.

#### Scenario: Added back
- **GIVEN** a removed group with posts
- **WHEN** the same link is added again
- **THEN** its earlier posts count under it

### Requirement: CON-04 Folders of groups
A group SHALL be in at most one folder, and removing a folder SHALL keep its groups.

#### Scenario: Folder removed
- **GIVEN** a folder with three groups
- **WHEN** it is removed
- **THEN** the three groups are in no folder

### Requirement: CON-05 Many groups at once
One request SHALL be able to assign, move, enable, disable or remove many groups, all or none of them.

#### Scenario: One is unknown
- **GIVEN** two groups
- **WHEN** they and an unknown group are assigned to an account
- **THEN** nothing changes

### Requirement: CON-06 Accounts
The owner SHALL be able to add an account by a name and its login, and to rename, enable, disable and remove it.

#### Scenario: Name used
- **GIVEN** an account called one
- **WHEN** another called One is added
- **THEN** it is refused

### Requirement: CON-07 A login needs both parts
A login without `c_user` or `xs` SHALL be refused, naming what is missing.

#### Scenario: Half a login
- **WHEN** a made-up login with only `c_user` is given
- **THEN** it is refused and the answer names `xs`

### Requirement: CON-08 A login never comes back
No answer, log or database row SHALL hold a login.

#### Scenario: Listing accounts
- **GIVEN** an account with a login
- **WHEN** the owner lists accounts
- **THEN** only its name, state and whether it has a login are given

### Requirement: CON-09 Who reads a group
A group SHALL be read by the one chosen account, by the accounts in turn, or by the account assigned to it.

#### Scenario: Its account is off
- **GIVEN** a group assigned to an account
- **WHEN** that account is disabled
- **THEN** the group is paused

### Requirement: CON-10 A group without a number is skipped
A group with no number SHALL be marked as skipped.

#### Scenario: Only a link
- **WHEN** a group is added with no number
- **THEN** it is listed as skipped

### Requirement: CON-11 Off until turned on
Collecting SHALL be off until the owner turns it on.

#### Scenario: First start
- **WHEN** the backend starts for the first time
- **THEN** collecting is off

### Requirement: CON-12 When to stop and when to run
The owner SHALL be able to set when reading a group stops and at what hours it runs.

#### Scenario: A limit of zero
- **WHEN** a stop limit of zero is set
- **THEN** it is refused

### Requirement: CON-13 Visits are recorded
For each visit to a group its start, its end and why it stopped SHALL be kept.

#### Scenario: Minutes of a day
- **GIVEN** two visits of three minutes
- **WHEN** the owner asks for crawling time that day
- **THEN** the answer is six minutes

### Requirement: CON-14 Only the owner
Without the token nothing SHALL be given or changed.

#### Scenario: No token
- **WHEN** someone asks for the groups without the token
- **THEN** the answer is 401

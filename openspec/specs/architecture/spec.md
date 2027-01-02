# Architecture Specification

## Purpose
The rules that keep the modules apart and the specifications true. A module is a folder under `backend/src/modules/`, or a folder under `web/src/` with an index file. The web screens, home and search, have specs too.

This section is the big picture. The numbers, such as ARC-01, point to the requirements below, which hold the detail.

**Who uses whom (05 to 07)**

```mermaid
%%{init: {'theme': 'neutral'}}%%
flowchart TB
    subgraph web [Web]
        app[App shell]
        home[Front page]
        search[Search page]
        sentence[Sentence search]
        pins[Pin placer]
        saved[Saved]
        write[Posting screen]
    end
    subgraph backend [Backend]
        intake[Intake]
        moderation[Moderation]
        listings[Listings]
        locator[Locator]
        places[Places]
        posting[Posting]
    end
    app -.-> home
    app -.-> search
    app -.-> saved
    app -.-> write
    write -->|HTTP| posting
    posting -.-> intake
    home <-.-> search
    home -.-> sentence
    search -.-> sentence
    search -.-> pins
    search -->|HTTP| listings
    search -->|HTTP| moderation
    search -->|HTTP| places
    intake -.-> moderation
    intake -.-> listings
    intake -.-> locator
    moderation -.-> listings
    moderation -.-> locator
    listings -.-> locator
```

A dashed arrow means "uses". The front page and the search page are screens, not modules, so 07 does not stop them using each other. Arrows to shared code are left out.

| Step | Requirements |
| --- | --- |
| Where code lives | [ARC-01](#requirement-arc-01-backend-code-is-in-modules) Backend code is in modules<br>[ARC-02](#requirement-arc-02-every-module-has-a-spec) Every module has a spec<br>[ARC-03](#requirement-arc-03-every-spec-has-its-code) Every spec has its code<br>[ARC-04](#requirement-arc-04-requirements-have-tests) Requirements have tests |
| Who may use what | [ARC-05](#requirement-arc-05-modules-are-used-through-their-index) Modules are used through their index<br>[ARC-06](#requirement-arc-06-modules-use-only-modules-and-shared-code) Modules use only modules and shared code<br>[ARC-07](#requirement-arc-07-no-circles) No circles<br>[ARC-08](#requirement-arc-08-one-writer-for-each-table) One writer for each table |
| Running | [ARC-09](#requirement-arc-09-local-by-default) Local by default |

## Requirements

### Requirement: ARC-01 Backend code is in modules
Backend code SHALL be in a module or in shared code, apart from the start-up file.

#### Scenario: A loose file
- **WHEN** a second file sits beside the start-up file
- **THEN** the tests fail

### Requirement: ARC-02 Every module has a spec
Each module, the shared code and each web screen SHALL have a spec under `openspec/specs/` at the matching path.

#### Scenario: A new module
- **WHEN** a module folder has no spec
- **THEN** the tests fail

### Requirement: ARC-03 Every spec has its code
Each spec but this one SHALL have its code at the matching path.

#### Scenario: A spec left behind
- **WHEN** a module is removed and its spec stays
- **THEN** the tests fail

### Requirement: ARC-04 Requirements have tests
Each requirement SHALL have a test that names it, or be listed as not tested in the note for its spec.

#### Scenario: A forgotten requirement
- **WHEN** a requirement has neither
- **THEN** the tests fail

### Requirement: ARC-05 Modules are used through their index
A module MUST be used only through its index file.

#### Scenario: Reaching inside
- **WHEN** one module imports another module's inner file
- **THEN** the tests fail

### Requirement: ARC-06 Modules use only modules and shared code
A module SHALL use only modules and shared code.

#### Scenario: Reaching into a screen
- **WHEN** a module imports a file of a screen
- **THEN** the tests fail

### Requirement: ARC-07 No circles
Modules MUST NOT depend on each other in a circle.

#### Scenario: Two modules using each other
- **WHEN** module A uses B and B uses A
- **THEN** the tests fail

### Requirement: ARC-08 One writer for each table
Each database table SHALL be written by one file only.

#### Scenario: A second writer
- **WHEN** another file writes a table it does not own
- **THEN** the tests fail

### Requirement: ARC-09 Local by default
Started without a `HOST` setting, the server SHALL be reachable from its own computer only.

#### Scenario: No setting
- **WHEN** the server starts with no `HOST`
- **THEN** it listens on the local address only

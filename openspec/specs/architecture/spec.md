# Architecture Specification

## Purpose
The rules that keep the modules apart and the specifications true. A module is a folder under `backend/src/modules/`, or a folder under `web/src/` with an index file. The web screens, home and search, have specs too.

## Requirements

### Requirement: Backend code is in modules
Backend code SHALL be in a module or in shared code, apart from the start-up file.

#### Scenario: A loose file
- **WHEN** a second file sits beside the start-up file
- **THEN** the tests fail

### Requirement: Every module has a spec
Each module, the shared code and each web screen SHALL have a spec under `openspec/specs/` at the matching path.

#### Scenario: A new module
- **WHEN** a module folder has no spec
- **THEN** the tests fail

### Requirement: Every spec has its code
Each spec but this one SHALL have its code at the matching path.

#### Scenario: A spec left behind
- **WHEN** a module is removed and its spec stays
- **THEN** the tests fail

### Requirement: Requirements have tests
Each requirement SHALL have a test that names it, or be listed as not tested in the note for its spec.

#### Scenario: A forgotten requirement
- **WHEN** a requirement has neither
- **THEN** the tests fail

### Requirement: Modules are used through their index
A module MUST be used only through its index file.

#### Scenario: Reaching inside
- **WHEN** one module imports another module's inner file
- **THEN** the tests fail

### Requirement: Modules use only modules and shared code
A module SHALL use only modules and shared code.

#### Scenario: Reaching into a screen
- **WHEN** a module imports a file of a screen
- **THEN** the tests fail

### Requirement: No circles
Modules MUST NOT depend on each other in a circle.

#### Scenario: Two modules using each other
- **WHEN** module A uses B and B uses A
- **THEN** the tests fail

### Requirement: One writer for each table
Each database table SHALL be written by one file only.

#### Scenario: A second writer
- **WHEN** another file writes a table it does not own
- **THEN** the tests fail

### Requirement: Local by default
Started without a `HOST` setting, the server SHALL be reachable from its own computer only.

#### Scenario: No setting
- **WHEN** the server starts with no `HOST`
- **THEN** it listens on the local address only

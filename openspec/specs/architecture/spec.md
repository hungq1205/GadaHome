# Architecture Specification

## Purpose
The rules that keep the modules apart and the specifications true. A module is a folder with an index file under `backend/src/modules/` or `web/src/`.

## Requirements

### Requirement: Every module has a spec
Each module in the code SHALL have a spec under `openspec/specs/` at the matching path, and each module spec a module.

#### Scenario: A new module
- **WHEN** a module folder has no spec
- **THEN** the tests fail

### Requirement: Requirements have tests
Each requirement SHALL have a test that names it, or be listed as not tested in the note for its spec.

#### Scenario: A forgotten requirement
- **WHEN** a requirement has neither
- **THEN** the tests fail

### Requirement: Modules are used through their index
A module MUST be used only through its index file, and SHALL use only modules and shared code.

#### Scenario: Reaching inside
- **WHEN** one module imports another module's inner file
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

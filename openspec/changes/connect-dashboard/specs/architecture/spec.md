# Spec Delta

## MODIFIED Requirements

### Requirement: ARC-02 Every module has a spec
Each module, the shared code, each web screen and the dashboard SHALL have a spec under `openspec/specs/` at the matching path.

#### Scenario: A new module
- **WHEN** a module folder has no spec
- **THEN** the tests fail

#### Scenario: The dashboard
- **WHEN** the dashboard has no spec
- **THEN** the tests fail

## ADDED Requirements

### Requirement: ARC-09 A module says why it failed
When a module, in any of its versions, fails or finds nothing, it SHALL give its name and version, the step, what it was given, what it tried with what came of each, why it stopped, the time, and the error as the program gave it. Logins and passwords SHALL NOT be in it, and it SHALL NOT be stored in the repository.

#### Scenario: A service is not running
- **WHEN** a module asks a service that does not answer
- **THEN** the details name the question, the version and the connection error

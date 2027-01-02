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

# Design

## Context
`feed.ts` on the base branch already takes the kind. The database and the site did not.

## Goals / Non-Goals
**Goals:** pharmacies load and show. **Non-Goals:** a filter for place kinds.

## Decisions
- **Change migration 004 in place**: it is not merged and no real database has run it. Passed over: a fifth migration.

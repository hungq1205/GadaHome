# Listing store: postgres

## What is it?

| At a glance |  |
| --- | --- |
| Job | One version of [Listing store](../MODULE.md): one table in PostgreSQL |
| ID | LST |
| In use | yes |
| Code | `backend/src/listing-store/postgres/` |
| Needs | PostgreSQL 16 with PostGIS; tables in `backend/migrations/` |
| Cost | free |

## How does it flow?

```mermaid
flowchart LR
  u[/home and point/] --> split[split the fields] --> strip[take phone numbers out of text] --> num[make the number] --> ins[insert] --> hand{changed by hand before?}
  hand -- yes --> ap[apply the change] --> l[/listing/]
  hand -- no --> l
  ins -. refused by the table .-> f[/error to the caller/]:::fail
  classDef fail fill:#fdecea,stroke:#c0392b,color:#7a1f16
```

**Goes in and comes out:** as in the [module](../MODULE.md).

## What must be true?

| Rule | Must | Done by | Checked by | Why | Status |
| --- | --- | --- | --- | --- | --- |
| LST-M1 | Put a field in its column only when it is known and, for numbers, above 0; else keep the words in `details` | `store.ts` | LST-T1 | LST-D6 | ✅ |
| LST-M2 | Remove anything shaped like a Vietnamese phone number from text at any depth, and from addresses typed by hand | `store.ts` | LST-T2 | — | ✅ |
| LST-M3 | Number = first 13 hex digits of SHA-256 of source, post id and position | `store.ts` | LST-T3 | — | ✅ |
| LST-M4 | Keep changes in `overrides`, newest value wins, and apply them after an insert | `store.ts` | REV-T2 | — | ✅ |
| LST-M5 | Let the table itself refuse other statuses and kinds | `001_init.sql` | LST-T5 | — | ✅ |
| LST-M6 | Change `expired` to `published` on a repost, leave other statuses | `store.ts` | EXP-T1 | — | ✅ |

**Limits:** 13 hex digits keep a number exact in a browser; two homes getting the same one is possible in theory and would be refused.

## What is it made of?

| Part | What it holds |
| --- | --- |
| `store.ts` | all writing |
| `listings` table | a column for each fact people filter on, `phones`, `details`, the point, the status |
| `overrides` table | changes by hand, no link to `listings` so it outlives a row |

## Why this way?

### LST-D6 Columns for facts you can filter on, the rest in one flexible field

|  |  |
| --- | --- |
| Date | 2026-12-30 |
| Situation | Posts mention many kinds of fact, a few of which people filter on. |
| Chosen | Columns plus `details`: fast filters without a schema change for each new fact |
| Evidence | none recorded |
| Cost to us | facts in `details` cannot be filtered quickly |
| Who | Claude |
| Look again when | a flexible fact needs filtering |

| Option | For | Against |
| --- | --- | --- |
| Columns plus `details` | fast filters without a schema change for each new fact | facts in `details` cannot be filtered quickly |
| A column for everything, or everything flexible | not recorded | not recorded |

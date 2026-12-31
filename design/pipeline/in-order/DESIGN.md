# Pipeline: in-order

## What is it?

| At a glance |  |
| --- | --- |
| Job | One version of [Pipeline](../MODULE.md): plain function calls, one transaction for each post |
| ID | PIPE |
| In use | yes |
| Code | `backend/src/pipeline/in-order/` |

## How does it flow?

```mermaid
flowchart LR
  p[/post/] --> b[begin] --> h[hash the words] --> ins[insert the post] --> rest[photos, then join or add listings] --> c[commit] --> o[/outcome/]
  ins -. already in .-> s[/roll back, skipped/]:::fail
  rest -. error .-> u[/roll back, error/]:::fail
  classDef fail fill:#fdecea,stroke:#c0392b,color:#7a1f16
```

**Goes in and comes out:** as in the [module](../MODULE.md).

## What must be true?

| Rule | Must | Done by | Checked by | Why | Status |
| --- | --- | --- | --- | --- | --- |
| PIPE-M1 | A post is known by `source` and `sourceId`; inserting it again changes nothing | `pipeline.ts` | IMP-T1 | — | ✅ |
| PIPE-M2 | Everything for one post runs between `BEGIN` and `COMMIT` | `pipeline.ts` | PIPE-T2 | — | ✅ |
| PIPE-M3 | Same words = same SHA-256 after lower case and single spaces | `pipeline.ts` | IMP-T1 | — | ✅ |
| PIPE-M4 | For each home: locate, ask if a number is blocked, apply the publish rule, store, link to the post | `pipeline.ts` | REP-T3 | — | ✅ |

**Not tried:** joining on real reposts, because the collected data has none. Intake checks and the Duplicate finder are not built.

## What is it made of?

| Part | What it holds |
| --- | --- |
| `pipeline.ts` | the order |
| `raw_posts`, `extractions`, `listing_sources` tables | written only here |

## Why this way?

No choices of its own. The choices are on the [module page](../MODULE.md).

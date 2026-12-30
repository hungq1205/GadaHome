# Photos: links-only

## What is it?

| At a glance |  |
| --- | --- |
| Job | One version of [Photos](../MODULE.md): stores links only |
| ID | PHO |
| In use | yes |
| Code | `backend/src/photos/links-only/` |
| Cost | free |

## How does it flow?

```mermaid
flowchart LR
  l[/link/] --> oe[read the end date from oe] --> t[(media table)] --> q[keep the live ones] --> o[/links/]
  oe -. no oe .-> n[/no end date/]:::fail
  classDef fail fill:#fdecea,stroke:#c0392b,color:#7a1f16
```

**Goes in and comes out:** as in the [module](../MODULE.md).

## What must be true?

| Rule | Must | Done by | Checked by | Why | Status |
| --- | --- | --- | --- | --- | --- |
| PHO-M1 | Read Facebook's `oe` as hexadecimal seconds since 1970 | `photos.ts` | SRCH-T1 | — | ✅ |
| PHO-M2 | Filter by end date at the moment of the query | `photos.ts` | SRCH-T1 | — | ✅ |

**Limits:** a link removed before its end still looks alive. The photo's page link is stored but not shown.

## What is it made of?

| Part | What it holds |
| --- | --- |
| `photos.ts` | writing, end dates, the query |
| `media` table | link, page link, end date, order |

## Why this way?

No choices of its own.

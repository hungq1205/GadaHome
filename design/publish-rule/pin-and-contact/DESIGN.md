# Publish rule: pin-and-contact

## What is it?

| At a glance |  |
| --- | --- |
| Job | One version of [Publish rule](../MODULE.md): one condition |
| ID | PUB |
| In use | yes |
| Code | `backend/src/publish-rule/pin-and-contact/` |
| Makeshift | yes: scam, spam and age rules come with Intake checks |

## How does it flow?

```mermaid
flowchart LR
  i[/four facts/] --> c[point AND phone, poster link or post link] --> o[/published/]
  c -. false .-> v[/review/]:::fail
  classDef fail fill:#fdecea,stroke:#c0392b,color:#7a1f16
```

**Goes in and comes out:** as in the [module](../MODULE.md).

## What must be true?

| Rule | Must | Done by | Checked by | Why | Status |
| --- | --- | --- | --- | --- | --- |
| PUB-M1 | `published` when `pinned` and any of `phones`, `posterUrl`, `postUrl`; else `review` | `rule.ts` | PUB-T1 | — | ✅ |

**Measured** on 608 collected homes: 521 shown, 87 held (31 no contact, 50 no point, 6 both).

## What is it made of?

| Part | What it holds |
| --- | --- |
| `rule.ts` | the condition |

## Why this way?

No choices of its own. The choices are on the [module page](../MODULE.md).

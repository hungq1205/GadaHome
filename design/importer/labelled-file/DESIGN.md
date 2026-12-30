# Importer: labelled-file

## What is it?

| At a glance |  |
| --- | --- |
| Job | One version of [Importer](../MODULE.md): reads the label file |
| ID | IMP |
| In use | yes |
| Code | `backend/src/importer/labelled-file/` |
| Makeshift | all of it |
| Data | not in Git: it holds names and phone numbers |

## How does it flow?

```mermaid
flowchart LR
  a[/two files/] --> j[join on source and row] --> o[sort by date] --> t[one Pipeline call each] --> c[/counts/]
  t -. error .-> f[/stop/]:::fail
  classDef fail fill:#fdecea,stroke:#c0392b,color:#7a1f16
```

**Goes in and comes out:** as in the [module](../MODULE.md).

## What must be true?

| Rule | Must | Done by | Checked by | Why | Status |
| --- | --- | --- | --- | --- | --- |
| IMP-M1 | Build the Pipeline post from the label and the collected post; the poster link from `poster_id` | `import.ts` | IMP-T1 | — | ✅ |
| IMP-M2 | Sort by the label's date, else the collected date, else first | `import.ts` | — | — | 🟡 |
| IMP-M3 | The command line run ends with the expiry sweep | `index.ts` | — | — | 🟡 |

## What is it made of?

| Part | What it holds |
| --- | --- |
| `import.ts` | the joining and reshaping |
| `index.ts` | the command line run |

## Why this way?

No choices of its own.

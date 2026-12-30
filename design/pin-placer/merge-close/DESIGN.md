# Pin placer: merge-close

## What is it?

| At a glance |  |
| --- | --- |
| Job | One version of [Pin placer](../MODULE.md): joins pins closer than 44 px |
| ID | PIN |
| In use | yes |
| Code | `web/src/pin-placer/merge-close/` |

## How does it flow?

```mermaid
flowchart LR
  i[/homes in order/] --> n{a group within 44 px?}
  n -- yes --> j[join it] --> o[/groups/]
  n -- no --> s[start a group] --> o
  classDef fail fill:#fdecea,stroke:#c0392b,color:#7a1f16
```

**Goes in and comes out:** as in the [module](../MODULE.md).

## What must be true?

| Rule | Must | Done by | Checked by | Why | Status |
| --- | --- | --- | --- | --- | --- |
| PIN-M1 | Walk the list in order; join a home to a group whose first home is within 44 px, else start one. Look only in neighbouring 44 px cells | `group.js` | — | PIN-D3 | 🟡 |

## What is it made of?

| Part | What it holds |
| --- | --- |
| `group.js` | the grouping; no map library |

## Why this way?

### PIN-D2 Merge pins closer than 44 px

|  |  |
| --- | --- |
| Date | 2026-12-30 |
| Situation | Many pins covered each other. |
| Chosen | By distance on screen: follows what the eye sees |
| Evidence | none recorded |
| Cost to us | groups change with every zoom |
| Who | Claude |
| Look again when | counts come from the server |

| Option | For | Against |
| --- | --- | --- |
| By distance on screen | follows what the eye sees | groups change with every zoom |
| Fixed map squares, or counts from the server | not recorded | not recorded |

### PIN-D3 Own grouping code

|  |  |
| --- | --- |
| Date | 2026-12-30 |
| Situation | Libraries exist for this. |
| Chosen | Own code: keeps the pin animations |
| Evidence | none recorded |
| Cost to us | our own code to maintain |
| Who | Claude |
| Look again when | it gets slow with many pins |

| Option | For | Against |
| --- | --- | --- |
| Own code | keeps the pin animations | our own code to maintain |
| A clustering library | not recorded | not recorded |

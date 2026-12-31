# Pin placer: notes

What it must do is in [the spec](../../openspec/specs/web/pin-placer/spec.md). This note keeps what the spec leaves out: how it flows, what is not right yet, what it is made of and why.

## How it flows

```mermaid
flowchart LR
  i[/homes in list order, each with a place on screen/] --> g[put close ones together] --> o[/one group for each pin/]
  i -. no homes .-> e[/no groups/]:::fail
  classDef fail fill:#fdecea,stroke:#c0392b,color:#7a1f16
```

**Goes in:** `group(ids, at)`. `ids` are the homes in the list's order; `at(id)` gives `{ x, y }` in screen pixels. **Comes out:** a list of lists of ids; the first of each is where the pin sits. `NEAR` is the distance, in pixels.

**Example** (made-up): homes at x = 0, 10 and 100 on one line give `[[a, b], [c]]`.

```mermaid
flowchart LR
  i[/homes in order/] --> n{a group within 44 px?}
  n -- yes --> j[join it] --> o[/groups/]
  n -- no --> s[start a group] --> o
  classDef fail fill:#fdecea,stroke:#c0392b,color:#7a1f16
```

## How it works inside

- Walk the list in order; join a home to a group whose first home is within 44 px, else start one. Look only in neighbouring 44 px cells

## Known gaps and limits

**Not met yet**

| Wanted | What happens now | How often | Smallest fix |
| --- | --- | --- | --- |
| Put homes closer than 44 px on screen under one pin, so no two pins are closer than that | While a home is hovered or open, the screens draw its group's pin on that home, which can bring two pins closer than 44 px | only while a home is lit | keep the pin on the first home and light it there |

**Limits:** speed while dragging is not measured. No agreed limit. There is no automated test; it was tried in a test browser (215 homes as 30 pins on desktop and 9 on a phone size, numbers adding to 215).

## Not tested

No test names these requirements yet.

- PIN-01 Close homes share a group
- PIN-02 Other homes start a group
- PIN-03 Every home has one group
- PIN-04 Steady groups

## What it is made of

| Part | What it holds |
| --- | --- |
| `group.js` | the grouping; no map library |

## Decisions

### A pin known only to district is faded

|  |  |
| --- | --- |
| Date | 2026-12-30 |
| Situation | Some homes are placed only at the district centre. |
| Chosen | Fade it: says it is rough without more clutter |
| Evidence | none recorded |
| Cost to us | readers may miss the difference |
| Who | Claude |
| Look again when | readers miss the difference |

| Option | For | Against |
| --- | --- | --- |
| Fade it | says it is rough without more clutter | readers may miss the difference |
| Mark it another way | not recorded | not recorded |

### Merge pins closer than 44 px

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

### Own grouping code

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

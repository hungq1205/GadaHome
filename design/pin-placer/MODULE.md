# Pin placer

## What is it?

| At a glance |  |
| --- | --- |
| Job | Decides which pins the map shows, so they do not cover each other |
| Not its job | Finding points (Locator), drawing pins (the screens) |
| ID | PIN |
| Used by | the map |
| Code | `web/src/pin-placer/` |

## How does it flow?

```mermaid
flowchart LR
  i[/homes in list order, each with a place on screen/] --> g[put close ones together] --> o[/one group for each pin/]
  i -. no homes .-> e[/no groups/]:::fail
  classDef fail fill:#fdecea,stroke:#c0392b,color:#7a1f16
```

**Goes in:** `group(ids, at)`. `ids` are the homes in the list's order; `at(id)` gives `{ x, y }` in screen pixels. **Comes out:** a list of lists of ids; the first of each is where the pin sits. `NEAR` is the distance, in pixels.

**Example** (made-up): homes at x = 0, 10 and 100 on one line give `[[a, b], [c]]`.

## What must be true?

✅ tested · 🟡 not tested, or only in part · ❌ not met yet.

| Rule | Must | Done by | Checked by | Why | Status |
| --- | --- | --- | --- | --- | --- |
| PIN-R1 | Put every home given in exactly one group | PIN-M1 | — | — | 🟡 |
| PIN-R2 | Put homes closer than 44 px on screen under one pin, so no two pins are closer than that | PIN-M1 | — | PIN-D2 | ❌ |
| PIN-R3 | Give the same groups for the same order and places | PIN-M1 | — | — | 🟡 |
| PIN-R4 | Let a click on a number reach each of its homes | the screens (`map.js`) | — | — | 🟡 |
| PIN-R5 | Show a home known only to its district as faded | the screens (`map.js`) | — | PIN-D1 | 🟡 |

**Not met yet**

| Rule | What happens now | How often | Smallest fix |
| --- | --- | --- | --- |
| PIN-R2 | While a home is hovered or open, the screens draw its group's pin on that home, which can bring two pins closer than 44 px | only while a home is lit | keep the pin on the first home and light it there |

**Limits:** speed while dragging is not measured. No agreed limit. There is no automated test; it was tried in a test browser (215 homes as 30 pins on desktop and 9 on a phone size, numbers adding to 215).

## What is it made of?

| Folder | Used | When | With the others |
| --- | --- | --- | --- |
| `merge-close` | yes | every zoom change and filter | the only version |

One level down: [merge-close](merge-close/DESIGN.md). It needs no other module.

## Why this way?

### PIN-D1 A pin known only to district is faded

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

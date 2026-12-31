# Sentence search

## What is it?

| At a glance |  |
| --- | --- |
| Job | Turns a typed wish into filters |
| Not its job | Searching |
| ID | SEN |
| Used by | the front page and the search page |
| Code | `web/src/sentence-search/` |

## How does it flow?

```mermaid
flowchart LR
  s[/sentence/] --> r[read what is said] --> o[/filters/]
  a[/loaded addresses, chosen kinds/] --> r
  r -. words not understood .-> n[/those set no filter/]:::fail
  classDef fail fill:#fdecea,stroke:#c0392b,color:#7a1f16
```

**Goes in:** `parse(text, { names, kinds })`

| Field | Type | If left out |
| --- | --- | --- |
| `text` | the sentence, Vietnamese, with or without accents | needed |
| `names` | name and district of each loaded listing | no street is read |
| `kinds` | `house`, `room`: already chosen | `["house"]` |

**Comes out**

| Field | Values | Not said |
| --- | --- | --- |
| `types` | list of `house`, `room` | `null` |
| `room` | `"1"`, `"2"`, `"3"`, `"4+"` bedrooms | `null` |
| `am` | any of `pet`, `furn`, `yard`, `park`, each `true` | `{}` |
| `lo`, `hi` | millions of dong a month | `null` |
| `area` | a district name | `null` |
| `street` | the words as typed | `null` |

A bare price is an upper limit. "Around" (`tầm`, `khoảng`) means 1 million each side up to 10 million, else 3. Prices are kept inside the slider of the kind.

**Examples** (checked by the tests; `names` holds the three made-up addresses of the test file):

| Sentence | Comes out |
| --- | --- |
| `phòng trọ Cầu Giấy dưới 4tr` | `types: ["room"]`, `area: "Cầu Giấy"`, `lo: 1`, `hi: 4` |
| `dưới 5 triệu ở Đống Đa` | `types: ["house","room"]`, `lo: 1`, `hi: 5` |
| `tìm phòng gần đường Láng` | `street: "Láng"` |
| `cần thuê 1 phòng` | `room: null` |

## What must be true?

✅ tested · 🟡 not tested, or only in part · ❌ not met yet.

| Rule | Must | Done by | Checked by | Why | Status |
| --- | --- | --- | --- | --- | --- |
| SEN-R1 | Name a kind only when the sentence names it, or when its price fits no chosen kind | SEN-M1 | SEN-T3, SEN-T4 | SEN-D1 | ✅ |
| SEN-R2 | Read a street only when a loaded listing has it | SEN-M3 | SEN-T5 | SEN-D2 | ✅ |
| SEN-R3 | Read prices as people write them (`3tr5`, `3 triệu rưỡi`, `4 củ`, ranges) | SEN-M2 | SEN-T2 | — | ✅ |
| SEN-R4 | Work with or without accents | SEN-M1 | SEN-T5, SEN-T7 | — | ✅ |
| SEN-R5 | Not read "rent one room" as one bedroom | SEN-M1 | SEN-T6 | — | ✅ |
| SEN-R6 | Read the district and the number of bedrooms | SEN-M1 | SEN-T1, SEN-T3 | — | ✅ |
| SEN-R7 | Read pets, furniture, yard and parking | SEN-M1 | SEN-T3, SEN-T7 (pets and yard) | — | 🟡 |
| SEN-R8 | Never guess what was not said | word-rules | — | — | 🟡 |

**Limits:** only the wording the rules know. It does not say which words it did not understand. Căn hộ and ở ghép have no listings, so they are not read.

## What is it made of?

| Folder | Used | When | With the others |
| --- | --- | --- | --- |
| `word-rules` | yes | every keystroke, in the browser | the only version |

One level down: [word-rules](word-rules/DESIGN.md). It needs no other module (the price ranges are shared web code).

## Why this way?

### SEN-D1 A price that no chosen kind can have searches houses and rooms

|  |  |
| --- | --- |
| Date | 2026-12-30 |
| Situation | A small price typed while houses are chosen would find nothing. |
| Chosen | Search both: the price the person typed still applies |
| Evidence | none recorded |
| Cost to us | rooms appear without being asked for |
| Who | Claude |
| Look again when | it surprises people |

| Option | For | Against |
| --- | --- | --- |
| Search both | the price the person typed still applies | rooms appear without being asked for |
| Ignore the price, or guess rooms | not recorded | not recorded |

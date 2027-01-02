# Sentence search: notes

What it must do is in [the spec](../../openspec/specs/web/sentence-search/spec.md). This note keeps what the spec leaves out: how it flows, what is not right yet, what it is made of and why.

## How it flows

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

```mermaid
flowchart LR
  s[/sentence/] --> k[kind] --> b[bedrooms] --> p[price] --> a[amenities] --> d[district] --> st[street, from what is left] --> o[/filters/]
  classDef fail fill:#fdecea,stroke:#c0392b,color:#7a1f16
```

## How it works inside

- Match on text without accents; words a rule used are not used again
- Price patterns: between, over, around, under; a price is kept inside the slider of the kind
- A street is the longest run of up to 4 unused words found in an address; one word only after `đường`, `phố`, `ngõ`

## Known gaps and limits

**Limits:** only the wording the rules know. It does not say which words it did not understand. Căn hộ and ở ghép have no listings, so they are not read.

**Tried** in a test browser: "phòng trọ Cầu Giấy dưới 4tr" found 13 rooms, all in Cầu Giấy.

## Not tested

No test names these requirements yet.

- SEN-05 A bare price is an upper limit
- SEN-11 Some words need accents
- SEN-12 Nothing guessed

## What it is made of

| Part | What it holds |
| --- | --- |
| `parse.js` | the patterns and the word lists |

## Decisions

### A price that no chosen kind can have searches houses and rooms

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

### Read a street only when a loaded listing has it

|  |  |
| --- | --- |
| Date | 2026-12-30 |
| Situation | Leftover words such as "đẹp" are not streets. |
| Chosen | Check against loaded listings: leftover words like "đẹp" would find nothing |
| Evidence | none recorded |
| Cost to us | a real street with no listing is not recognised |
| Who | Claude |
| Look again when | listings are loaded by map square |

| Option | For | Against |
| --- | --- | --- |
| Check against loaded listings | leftover words like "đẹp" would find nothing | a real street with no listing is not recognised |
| A street list, or all leftover words | not recorded | not recorded |

# Sentence search: word-rules

## What is it?

| At a glance |  |
| --- | --- |
| Job | One version of [Sentence search](../MODULE.md): fixed patterns, no model |
| ID | SEN |
| In use | yes |
| Code | `web/src/sentence-search/word-rules/` |
| Cost | free |

## How does it flow?

```mermaid
flowchart LR
  s[/sentence/] --> k[kind] --> b[bedrooms] --> p[price] --> a[amenities] --> d[district] --> st[street, from what is left] --> o[/filters/]
  classDef fail fill:#fdecea,stroke:#c0392b,color:#7a1f16
```

**Goes in and comes out:** as in the [module](../MODULE.md).

## What must be true?

| Rule | Must | Done by | Checked by | Why | Status |
| --- | --- | --- | --- | --- | --- |
| SEN-M1 | Match on text without accents; words a rule used are not used again | `parse.js` | SEN-T1, SEN-T5, SEN-T6 | — | ✅ |
| SEN-M2 | Price patterns: between, over, around, under; a price is kept inside the slider of the kind | `parse.js` | SEN-T2 | — | ✅ |
| SEN-M3 | A street is the longest run of up to 4 unused words found in an address; one word only after `đường`, `phố`, `ngõ` | `parse.js` | SEN-T5 | — | ✅ |

**Tried** in a test browser: "phòng trọ Cầu Giấy dưới 4tr" found 13 rooms, all in Cầu Giấy.

## What is it made of?

| Part | What it holds |
| --- | --- |
| `parse.js` | the patterns and the word lists |

## Why this way?

### SEN-D2 Read a street only when a loaded listing has it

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

# Publish rule

## What is it?

| At a glance |  |
| --- | --- |
| Job | Decides whether a new listing is shown or held for review |
| Not its job | Catching scams (Intake checks, not built) |
| ID | PUB |
| Used by | Pipeline, Review |
| Code | `backend/src/publish-rule/` |

## How does it flow?

```mermaid
flowchart LR
  i[/point yes or no, phones, poster link, post link/] --> r{point and a way to reach someone?}
  r -- yes --> p[/published/]
  r -. no .-> v[/review/]:::fail
  classDef fail fill:#fdecea,stroke:#c0392b,color:#7a1f16
```

**Goes in:** `publishStatus({ pinned, phones, posterUrl, postUrl })`

| Field | Type | May be missing |
| --- | --- | --- |
| `pinned` | true or false | no |
| `phones` | list of text | may be empty |
| `posterUrl` | text or `null` | yes |
| `postUrl` | text or `null` | yes |

**Comes out:** `published` or `review`.

**Examples** (made-up):

| `pinned` | `phones` | `posterUrl` | `postUrl` | Gives |
| --- | --- | --- | --- | --- |
| true | `[]` | `null` | `null` | `review` |
| false | `["0900000000"]` | `null` | `null` | `review` |
| true | `[]` | a link | `null` | `published` |
| true | `["0900000000"]` | `null` | `null` | `published` |

## What must be true?

✅ tested · 🟡 not tested, or only in part · ❌ not met yet.

| Rule | Must | Done by | Checked by | Why | Status |
| --- | --- | --- | --- | --- | --- |
| PUB-R1 | Show a listing only when it has a point | PUB-M1 | PUB-T1 | PUB-D3 | ✅ |
| PUB-R2 | Show it only with a way to reach someone: a phone number, the poster link or the post link | PUB-M1 | PUB-T1 | — | ✅ |
| PUB-R3 | In every other case hold it for review | PUB-M1 | PUB-T1 | — | ✅ |
| PUB-R4 | Do not hold a listing for a missing price or a district-only pin | PUB-M1 | — | PUB-D1, PUB-D2 | 🟡 |

**Limits:** a phone number is not checked to be real or dialable.

## What is it made of?

| Folder | Used | When | With the others |
| --- | --- | --- | --- |
| `pin-and-contact` | yes | every new listing | the only version |

One level down: [pin-and-contact](pin-and-contact/DESIGN.md). It needs no other module.

## Why this way?

### PUB-D1 Show a listing pinned only at its district centre

|  |  |
| --- | --- |
| Date | 2026-12-30 |
| Situation | Some posts name only the district. |
| Chosen | Show it, with a faded pin: the pin is faded to say it is rough |
| Evidence | none recorded |
| Cost to us | the pin may be far from the home |
| Who | Claude |
| Look again when | readers are misled |

| Option | For | Against |
| --- | --- | --- |
| Show it, with a faded pin | the pin is faded to say it is rough | the pin may be far from the home |
| Hold it for review | not recorded | not recorded |

### PUB-D2 Show a listing with no price

|  |  |
| --- | --- |
| Date | 2026-12-30 |
| Situation | Many real posts give no price. |
| Chosen | Show it: many real posts give no price |
| Evidence | none recorded |
| Cost to us | it drops out when a price filter is used |
| Who | Claude |
| Look again when | they turn out to be low quality |

| Option | For | Against |
| --- | --- | --- |
| Show it | many real posts give no price | it drops out when a price filter is used |
| Hold it | not recorded | not recorded |

### PUB-D3 Hold a listing with no point

|  |  |
| --- | --- |
| Date | 2026-12-30 |
| Situation | Some addresses cannot be placed. |
| Chosen | Hold it: the site is a map |
| Evidence | none recorded |
| Cost to us | the owner has more to review |
| Who | Claude |
| Look again when | too many good ones are held |

| Option | For | Against |
| --- | --- | --- |
| Hold it | the site is a map | the owner has more to review |
| Show it in the list only | not recorded | not recorded |

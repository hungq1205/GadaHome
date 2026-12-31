# Locator: map-names

## What is it?

| At a glance |  |
| --- | --- |
| Job | One version of the [Locator](../MODULE.md): finds OpenStreetMap names inside the address text |
| Version of | Locator (LOC), in use |
| Needs | `extractor/address-rules/geo.json`: 20,636 street names, 1,825 buildings, 1,283 places |
| Network | none |
| Cost | free (OpenStreetMap, ODbL) |
| Code | `backend/src/modules/locator/map-names/` |

## How does it flow?

```mermaid
flowchart LR
  a[/address/] --> w[words without accents] --> f[find known names] --> o[order them] --> k{district known?}
  k -- yes --> in[keep points inside the district] --> pin[/middle point of the name/]
  k -- no --> one[take a name that lies in one place] --> pin
  in -. none inside .-> centre[/district centre/]:::fail
  one -. every name is spread out .-> none[/none/]:::fail
  classDef fail fill:#fdecea,stroke:#c0392b,color:#7a1f16
```

**Map knowledge** given at the start: `{ streets, buildings, places }`, each a set of name to a list of `[latitude, longitude]` points.

## What must be true?

| Rule | Must | Done by | Checked by | Why | Status |
| --- | --- | --- | --- | --- | --- |
| LOC-M1 | Compare text as lower-case words with accents removed; drop a leading `đường` or `phố` from map names | `locate.ts` | LOC-T1 | — | ✅ |
| LOC-M2 | Not names: under 3 characters, a road word with only numbers, `Hà Nội`, `chung cư`, `tập thể`, `khu tập thể`, `khu đô thị`, `toà nhà`, `trung tâm` | `locate.ts` | LOC-T1 (numbers only) | — | 🟡 |
| LOC-M3 | Find names of up to 6 words, longest first, without overlapping | `locate.ts` | — | — | 🟡 |
| LOC-M4 | A one-word name counts only after `đường`, `phố`, `ngõ`, `ngách` or `hẻm`, with an optional number between | `locate.ts` | LOC-T2 | LOC-D4 | ✅ |
| LOC-M5 | Try in this order: not a district's name, not "near", a road, then first in the address | `locate.ts` | LOC-T3 (road only) | — | 🟡 |
| LOC-M6 | Same words for several things: building, then street, then area | `locate.ts` | — | — | 🟡 |
| LOC-M7 | District known: keep the points within that district's radius and skip district names | `locate.ts`, `districts.ts` | LOC-T4, LOC-T8 | — | ✅ |
| LOC-M8 | District unknown: take a name only if all its points are within 1.5 km of the most central one | `locate.ts` | LOC-T4 | LOC-D3 | ✅ |
| LOC-M9 | District unknown: after a name failed LOC-M8, the same words more than 12 km from (21.02, 105.82) are not used | `locate.ts` | LOC-T5, LOC-T6 | LOC-D5 | ✅ |
| LOC-M10 | The pin is the point of the name closest to all its other points | `locate.ts` | — | LOC-D2 | 🟡 |

**Limits:** makeshift until a real address service. On a long street a pin can be far from the home. A long street with no district gets no point (LOC-M8). Most pins are not checked on a map.

## What is it made of?

| Part | What it holds |
| --- | --- |
| `locate.ts` | the index of names and the steps above |
| `districts.ts` | 16 district centres and radiuses, typed by hand |
| `geo.json` | names and points from OpenStreetMap |

## Why this way?

### LOC-D2 Pin in the middle of the matched street

|  |  |
| --- | --- |
| Date | 2026-12-30 |
| Situation | Most posts name a street, not a house. |
| Chosen | The middle, because an approximate pin is useful when it is marked. |
| Evidence | 492 of 608 homes are placed by a street name |
| Cost to us | A renter may see a pin some way from the home. |
| Who | Claude |
| Look again when | readers are misled |

| Option | For | Against |
| --- | --- | --- |
| A pin in the middle of the street | the home shows on the map, marked as approximate | on a long street it can be far off |
| No pin until the house is known | never misleading | most listings would not be on the map at all |

### LOC-D3 A shared street name with no district gets no pin

|  |  |
| --- | --- |
| Date | 2026-12-30 |
| Situation | Many street names exist in more than one part of the city. |
| Chosen | No pin, because a wrong pin is worse than none. |
| Evidence | not measured how often the first one would have been right |
| Cost to us | More for the owner to review. |
| Who | Claude |
| Look again when | an address service can tell them apart |

| Option | For | Against |
| --- | --- | --- |
| No pin | never in the wrong part of the city | the listing is held for review |
| Take the first one | more listings shown | some would be kilometres wrong, and nothing would say so |

### LOC-D4 A one-word name counts only after a road word

|  |  |
| --- | --- |
| Date | 2026-12-30 |
| Situation | Many one-word street names are also ordinary words. |
| Chosen | Only after a road word, because single words are too often ordinary words. |
| Evidence | no count was recorded |
| Cost to us | Some real streets are missed. |
| Who | Claude |
| Look again when | real places are being missed |

| Option | For | Against |
| --- | --- | --- |
| Only after `đường`, `phố`, `ngõ` | ordinary words do not place homes | misses a street written without its road word |
| Every word | misses nothing | ordinary words would place homes wrongly |

### LOC-D5 A village sharing its name with streets is used only within 12 km of the centre

|  |  |
| --- | --- |
| Date | 2026-12-30 |
| Situation | Six pins had landed 27 to 40 km away, on villages that share a name with city streets. |
| Chosen | Within 12 km: it removes the wrong pins and keeps the ones that look right. |
| Evidence | six far pins removed, about 20 good ones kept |
| Cost to us | A home really in such a far village gets no pin. |
| Who | Claude |
| Look again when | an address service replaces this |

| Option | For | Against |
| --- | --- | --- |
| Use it only within 12 km | removes the far pins, keeps near villages | 12 km is a rough line |
| Never use it | simplest | also removes about 20 places that look right |
| Always use it | most pins | the six far ones stay |

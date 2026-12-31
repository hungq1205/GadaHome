# Saved

## What is it?

| At a glance |  |
| --- | --- |
| Job | Keeps the listings a visitor marks |
| Not its job | Accounts, syncing between devices |
| ID | SAV |
| Used by | the screens |
| Code | `web/src/saved/` |

## How does it flow?

```mermaid
flowchart LR
  t[/tap the heart/] --> k[keep the mark] --> s[/saved set/]
  k -. browser refuses storage .-> v[/kept for this visit only/]:::fail
  classDef fail fill:#fdecea,stroke:#c0392b,color:#7a1f16
```

**Goes in:** `useSaved(key, first)`. `key` names the list; `first` is used only when nothing was ever kept. **Comes out:** `[saved, setSaved]`, where `saved` is `{ id: true }`.

**Example** (made-up): mark `a` and `b`, reload: `{ a: true, b: true }`. Stored as `["a","b"]` under `gada.saved`.

## What must be true?

✅ tested · 🟡 not tested, or only in part · ❌ not met yet.

| Rule | Must | Done by | Checked by | Why | Status |
| --- | --- | --- | --- | --- | --- |
| SAV-R1 | Keep marks after a reload, with no account | SAV-M1 | SAV-T1 (the storing, not the screen) | SAV-D1 | 🟡 |
| SAV-R2 | Send nothing anywhere | SAV-M1 | SAV-T3 | — | ✅ |
| SAV-R3 | Still work for the visit when storage is refused or damaged | SAV-M1 | SAV-T2 | — | ✅ |
| SAV-R4 | Follow changes made in another tab | SAV-M2 | — | — | 🟡 |
| SAV-R5 | Keep an unmarked card in the saved list until the list is left | the screens (`Search.jsx`) | — | — | 🟡 |
| SAV-R6 | Keep, but not count, a mark for a listing that left the site | the screens (`App.jsx`) | — | — | 🟡 |

**Limits:** lost when the browser data is cleared. No automated test; tried in a test browser at desktop and phone size.

## What is it made of?

| Folder | Used | When | With the others |
| --- | --- | --- | --- |
| `on-device` | yes | every visitor | the only version, until accounts exist |

One level down: [on-device](on-device/DESIGN.md). It needs no other module.

## Why this way?

### SAV-D1 Keep saved listings on the device

|  |  |
| --- | --- |
| Date | 2026-12-30 |
| Situation | Accounts is not built; looking needs no sign-in. |
| Chosen | On the device: looking and saving need no account |
| Evidence | none recorded |
| Cost to us | marks do not follow to another device |
| Who | the owner |
| Look again when | accounts are built |

| Option | For | Against |
| --- | --- | --- |
| On the device | looking and saving need no account | marks do not follow to another device |
| Sign in to save | not recorded | not recorded |

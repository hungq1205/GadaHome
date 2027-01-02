# Saved: notes

What it must do is in [the spec](../../openspec/specs/web/saved/spec.md). This note keeps what the spec leaves out: how it flows, what is not right yet, what it is made of and why.

## How it flows

```mermaid
flowchart LR
  t[/tap the heart/] --> k[keep the mark] --> s[/saved set/]
  k -. browser refuses storage .-> v[/kept for this visit only/]:::fail
  classDef fail fill:#fdecea,stroke:#c0392b,color:#7a1f16
```

**Goes in:** `useSaved(key, first)`. `key` names the list; `first` is used only when nothing was ever kept. **Comes out:** `[saved, setSaved]`, where `saved` is `{ id: true }`.

**Example** (made-up): mark `a` and `b`, reload: `{ a: true, b: true }`. Stored as `["a","b"]` under `gada.saved`.

```mermaid
flowchart LR
  m[/mark/] --> s[React state] --> l[(localStorage)] --> o[other tabs hear it]
  l -. refused .-> x[/ignored, state still works/]:::fail
  classDef fail fill:#fdecea,stroke:#c0392b,color:#7a1f16
```

## How it works inside

- Write the list of ids to `localStorage` on every change; read errors and write errors are swallowed
- Listen for the browser's `storage` event for the same key

## Known gaps and limits

**Limits:** lost when the browser data is cleared. The storing has automated tests; the screen was tried in a test browser at desktop and phone size.

## Not tested

No test names these requirements yet.

- SAV-04 Other tabs
- SAV-05 Unmarking can be undone
- SAV-06 Gone listings are not counted
- SAV-07 Marks outlast their listings

## What it is made of

| Part | What it holds |
| --- | --- |
| `saved.js` | one React hook |
| `store.js` | reading and writing the kept list |

## Decisions

### Keep saved listings on the device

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

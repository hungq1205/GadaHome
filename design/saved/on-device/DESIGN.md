# Saved: on-device

## What is it?

| At a glance |  |
| --- | --- |
| Job | One version of [Saved](../MODULE.md): the browser's own storage |
| ID | SAV |
| In use | yes |
| Code | `web/src/saved/on-device/` |

## How does it flow?

```mermaid
flowchart LR
  m[/mark/] --> s[React state] --> l[(localStorage)] --> o[other tabs hear it]
  l -. refused .-> x[/ignored, state still works/]:::fail
  classDef fail fill:#fdecea,stroke:#c0392b,color:#7a1f16
```

**Goes in and comes out:** as in the [module](../MODULE.md).

## What must be true?

| Rule | Must | Done by | Checked by | Why | Status |
| --- | --- | --- | --- | --- | --- |
| SAV-M1 | Write the list of ids to `localStorage` on every change; read errors and write errors are swallowed | `store.js`, `saved.js` | SAV-T1, SAV-T2 | — | ✅ |
| SAV-M2 | Listen for the browser's `storage` event for the same key | `saved.js` | — | — | 🟡 |

## What is it made of?

| Part | What it holds |
| --- | --- |
| `saved.js` | one React hook |
| `store.js` | reading and writing the kept list |

## Why this way?

No choices of its own.

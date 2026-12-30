# Review: admin-page

## What is it?

| At a glance |  |
| --- | --- |
| Job | One version of [Review](../MODULE.md): a small page with no framework |
| ID | REV |
| In use | yes |
| Code | `backend/src/review/admin-page/` |

## How does it flow?

```mermaid
flowchart LR
  e[enter token, kept in the tab] --> g[fetch the queue] --> d[draw cards as text] --> b[press a button] --> g
  g -. refused .-> s[/say why, ask for the token/]:::fail
  b -. refused .-> k[/say why, keep typed words/]:::fail
  classDef fail fill:#fdecea,stroke:#c0392b,color:#7a1f16
```

**Goes in and comes out:** as in the [module](../MODULE.md).

## What must be true?

| Rule | Must | Done by | Checked by | Why | Status |
| --- | --- | --- | --- | --- | --- |
| REV-M1 | Do not add the addresses at all without a long enough token | `review.ts` | REV-T1 | — | ✅ |
| REV-M2 | Check the count of wrong tries before comparing, and compare in constant time | `review.ts` | REV-T1 | — | ✅ |
| REV-M3 | Put post text on the page with `textContent`; a content policy allows only the page's own script | `page.js`, `review.ts` | REV-T1 (header only) | — | 🟡 |
| REV-M4 | On approve, ask the Publish rule; on a typed point, check the Hanoi box | `review.ts` | REV-T2 | — | ✅ |

**Tried** in a test browser with made-up posts.

## What is it made of?

| Part | What it holds |
| --- | --- |
| `review.ts` | the requests and the checks |
| `page.html`, `page.js`, `page.css` | the page |

## Why this way?

No choices of its own.

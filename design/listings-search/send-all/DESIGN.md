# Listings search: send-all

## What is it?

| At a glance |  |
| --- | --- |
| Job | One version of [Listings search](../MODULE.md): sends every published card at once |
| ID | SRCH |
| In use | yes |
| Code | `backend/src/listings-search/send-all/` |
| Needs | Fastify, `pg` |

## How does it flow?

```mermaid
flowchart LR
  r[/request/] --> o[check origin and count] --> v[check the input] --> s[one database query] --> a[/JSON/]
  o -. too many .-> e[/429/]:::fail
  v -. bad .-> b[/400/]:::fail
  classDef fail fill:#fdecea,stroke:#c0392b,color:#7a1f16
```

**Goes in and comes out:** as in the [module](../MODULE.md). The browser does the filtering.

## What must be true?

| Rule | Must | Done by | Checked by | Why | Status |
| --- | --- | --- | --- | --- | --- |
| SRCH-M1 | Select only published listings, and name the card fields one by one | `server.ts` | SRCH-T1, SRCH-T4 | — | ✅ |
| SRCH-M2 | Check every parameter against a fixed pattern before the query | `server.ts` | SRCH-T2 | — | ✅ |
| SRCH-M3 | Count per visitor address in memory, and pick the details limit by which address answers | `server.ts`, `shared/limit.ts` | SRCH-T5 | SRCH-D4 | ✅ |
| SRCH-M4 | Send `access-control-allow-origin` only to origins in `WEB_ORIGINS`, and answer the browser check for a report | `server.ts` | SRCH-T6 | — | ✅ |

**Limits:** works for one server only; a restart clears the counts. Behind a proxy without `TRUST_PROXY`, all visitors share one count.

## What is it made of?

| Part | What it holds |
| --- | --- |
| `server.ts` | the server, the requests, the limits |

## Why this way?

### SRCH-D3 Send all cards at once, up to 5,000

|  |  |
| --- | --- |
| Date | 2026-12-30 |
| Situation | The web app filters what it has loaded. |
| Chosen | All at once: about 500 listings fit easily |
| Evidence | 503 loaded in a test browser |
| Cost to us | first load grows with the listings |
| Who | Claude |
| Look again when | listings reach the thousands |

| Option | For | Against |
| --- | --- | --- |
| All at once | about 500 listings fit easily | first load grows with the listings |
| Load by map square | not recorded | not recorded |

### SRCH-D4 Count requests in memory

|  |  |
| --- | --- |
| Date | 2026-12-30 |
| Situation | One server runs. |
| Chosen | In memory: one server needs nothing more |
| Evidence | none recorded |
| Cost to us | counts are lost on restart |
| Who | Claude |
| Look again when | there is more than one server |

| Option | For | Against |
| --- | --- | --- |
| In memory | one server needs nothing more | counts are lost on restart |
| Count in the database or a cache server | not recorded | not recorded |

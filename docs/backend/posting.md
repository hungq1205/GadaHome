# Posting: notes

What it must do is in [the spec](../../openspec/specs/backend/posting/spec.md). This note keeps what the spec leaves out: how it flows, what is not right yet, what it is made of and why.

## How it flows

```mermaid
flowchart LR
  f[/form/] --> w{who is it?} --> p[(posts, photos)] --> i[Intake: locate, store, hold] --> m[the owner's /review page]
  w -. not known .-> x[/403/]:::fail
  classDef fail fill:#fdecea,stroke:#c0392b,color:#7a1f16
```

| Request | Takes | Gives |
| --- | --- | --- |
| `GET /posting` | nothing | `{ user, reader }` |
| `POST /posts` | `{ home, description, photos }` | 201 `{ id, status }` |
| `PATCH /posts/:id` | any of the three | `{ id, status }` |
| `DELETE /posts/:id` | nothing | 204 |
| `POST /photos` | the picture's bytes | `{ name, url }` |
| `GET /photos/:name` | nothing | the picture |
| `POST /posts/read` | `{ text }` | `{ by, home }` |

## Settings

| Setting | Means | Without it |
| --- | --- | --- |
| `GADA_PHOTOS` | folder for uploaded photos | `collected/posted-photos` beside the repository |

Posting is on only while the server listens to its own computer (`HOST` unset) and is not behind a proxy.

## How it works inside

- A post goes through Intake as source `gada`, marked as the writer's own (never joined to a repost) and held
- Holding is one constant, `HOLD_NEW_POSTS`, in `routes.ts`
- The reader is passed in by the start-up file. The only version is word rules in `extractor/read-form.mjs`; a model version is not built
- A picture's kind is read from its bytes; pictures not sent with a post are dropped after a day

## Known gaps and limits

**Limits:** no accounts yet, so there is one test user and no list of "my posts": a writer can change or delete a post only right after sending it. The word rules miss a lot and cut some addresses wrong. The server keeps a picture as sent; only the website removes the camera's data, by drawing it again. Photo links are made from the server's local address, so they work only on this computer. The dashboard's Review tab does not show these posts; they are on the server's `/review` page.

## Not tested

No test names these requirements yet. On 3 January one made-up post was sent, approved, changed and deleted on the owner's computer.

- POS-01 Only a known user posts
- POS-02 The test user is local only
- POS-03 What a post needs
- POS-04 A post waits for the owner
- POS-05 Only the writer changes a post
- POS-06 A changed post replaces the old one
- POS-07 A deleted post is gone
- POS-08 Photos are kept here
- POS-09 A pasted post can be read

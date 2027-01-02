# Posting screen: notes

What it must do is in [the spec](../../openspec/specs/web/posting/spec.md). This note keeps what the spec leaves out: how it flows, what is not right yet, what it is made of and why.

## How it flows

`#/post` is its own page: going to it or away from it loads the site afresh, so it needs no listings.

## What it is made of

| File | What it holds |
| --- | --- |
| `web/src/posting/Posting.jsx` | the screen |
| `web/src/posting/fields.js` | the fields, and what is typed to what is kept |
| `web/src/posting/api.js` | the requests, and making photos small |

## Decisions

Labels are Vietnamese, like the rest of the site (Claude, 2027-01-03). Yes/no facts have two buttons and may have neither, because a home may simply not say.

## Known gaps and limits

**Limits:** on a narrow screen the side bar's button is hidden; open `#/post` directly.

## Not tested

No test names these requirements yet. On 3 January one made-up post was sent, approved, changed and deleted on the owner's computer.

- WPO-01 Posting shows only on this computer
- WPO-02 Every fact has a field
- WPO-03 Filling never overwrites
- WPO-04 Filled fields are marked
- WPO-05 A description for the rest
- WPO-06 What is typed stays on a refusal

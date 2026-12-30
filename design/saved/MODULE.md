# Saved

Job: keep the listings a visitor marks. It does not need an account.

## Takes and gives

Takes a mark or unmark of one listing. Gives the saved set.

## When it fails

If the browser refuses storage, saving lasts for this visit.

## Rules every version follows

Nothing is lost by a slip: in the saved list, an unmarked card stays until the list is left. A listing that leaves the site is not counted, and returns if it does.

## Tests every version must pass

In a browser: two saved homes are still there after a reload. No automated test in the repository yet.

## Usage

| Folder | Used | When | With the others |
| --- | --- | --- | --- |
| `on-device` | yes | every visitor | the only version, until accounts exist |

## Decisions

### 2026-12-30 Keep saved listings on the device
Passed over: sign in to save
Why: looking and saving need no account
Who: the owner chose it
Look again when: accounts are built

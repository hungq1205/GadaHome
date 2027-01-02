# Gada dashboard

The owner's screens for collecting, reading and reviewing posts: Overview, Posts, Review and Configuration.

**It runs on made-up data.** Nothing is saved, nothing is sent to Facebook, and the backend is not connected. How it will be connected is proposed in [openspec/changes/connect-dashboard](../openspec/changes/connect-dashboard/proposal.md).

## Run

    npm install
    npm run dev        # opens on this computer only
    npm test           # the rules in src/data.ts
    npm run build      # one file, dist/index.html, that opens without a server

It is an app of its own beside `web/`, because it uses newer versions of React and Vite and the public site is built from `web/` only.

## Parts

| File | What it holds |
| --- | --- |
| `src/data.ts` | the made-up posts, and the rules: what is doubtful, new, a duplicate or an update |
| `src/App.tsx` | Overview, Posts, Review and the menu |
| `src/Configuration.tsx` | groups, folders, accounts, stop rules and schedule |
| `src/Detail.tsx`, `src/Photos.tsx` | one post beside what was read from it |
| `src/marks.tsx`, `src/ui.tsx` | status icons with their hints, and shared pieces |
| `src/components/`, `src/styles/`, `src/utils/` | [BoardUI](https://www.boardui.com) free components, MIT licence in `src/components/LICENSE` |

This repository is public. Keep the data made up: no real posts, group names, phone numbers or cookies.

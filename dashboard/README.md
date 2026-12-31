# Gada dashboard

The owner's screens for collecting, reading and reviewing posts: Overview, Posts, Review and Configuration.

**It runs on made-up data.** Nothing is saved, nothing is sent to Facebook, and the backend is not connected. How it will be connected is proposed in [openspec/changes/connect-dashboard](../openspec/changes/connect-dashboard/proposal.md).

## Run

    npm install
    npm start          # builds it and opens it at http://localhost:3000, on this computer only
    npm run dev        # the same address, and follows changes to the code
    npm test           # the rules in src/data.ts and src/export.ts
    npm run build      # one file, dist/index.html, that opens without a server

It is an app of its own beside `web/`, because it uses newer versions of React and Vite and the public site is built from `web/` only.

## Parts

| File | What it holds |
| --- | --- |
| `src/data.ts` | the made-up posts, and the rules: what is doubtful, new, a duplicate or an update |
| `src/App.tsx` | Overview, Posts, Review and the menu |
| `src/Configuration.tsx` | groups, folders, accounts, stop rules and schedule |
| `src/Detail.tsx`, `src/Photos.tsx` | one post beside what was read from it |
| `src/export.ts`, `src/ExportPosts.tsx` | exporting posts: what is exported, the places it can go, and the window for it |
| `src/marks.tsx`, `src/ui.tsx` | status icons with their hints, and shared pieces |
| `src/components/`, `src/styles/`, `src/utils/` | [BoardUI](https://www.boardui.com) free components, MIT licence in `src/components/LICENSE` |

This repository is public. An exported file holds names and phone numbers once the posts are real, so never put one here. Keep the data made up: no real posts, group names, phone numbers or cookies.

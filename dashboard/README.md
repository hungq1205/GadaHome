# Gada dashboard

The owner's screens for collecting, reading and reviewing posts: Overview, Posts, Review and Configuration.

**It shows the collected posts when they are on this computer, and made-up ones otherwise.** Nothing is sent to Facebook and the backend is not connected. How it will be connected is proposed in [openspec/changes/connect-dashboard](../openspec/changes/connect-dashboard/proposal.md).

## Run

    npm install
    npm start          # builds it and opens it at http://localhost:3000, on this computer only
    npm run password   # sets a password; from then on other devices can open it too
    npm run dev        # the same address, and follows changes to the code
    npm test           # the rules in src/data.ts and src/export.ts
    npm run build      # one file, dist/index.html, that opens without a server

It is an app of its own beside `web/`, because it uses newer versions of React and Vite and the public site is built from `web/` only.

## From other devices

Without a password the dashboard answers this computer only. `npm run password` asks for one in the terminal and restarts the dashboard, which then answers on every address of this computer, always with the password. Only a hash is kept, in `~/.config/gada-dashboard/password`. To close it again, delete that file and restart.

- Five wrong tries make that address wait, longer each time. A sign-in lasts a week, or until the dashboard restarts.
- It is plain http: on the way, the password and the posts can be read by whoever controls the network. For use over the internet a private network such as Tailscale, or https in front, is safer.
- `npm run dev` stays on this computer.

## Collected posts

Put `facebook-posts-merged.json` (the posts) and `extractions-621.json` (what was read from each; these are labels, not the model's answers) in a folder named `collected` beside this repository, or name another folder in `GADA_COLLECTED`. `npm start` and `npm run dev` hand them to the page, on another device only after the password; they never go into the build. Without them the page says "Sample data".

- Posts and readings are joined by `source` and `source_row`, as the backend's import does, and the backend's locator gives the map points.
- What you change is kept in the browser. Clearing the browser's data for this address clears it. Accounts are not kept.
- Photos are only counted. Their links have expired, and opening them would ask Facebook.

## Versions of the modules

Configuration lists the versions each module can use. **Address to map** has two: the backend's map names, and the local map engine of [pull request 1](https://github.com/hungq1205/GadaHome/pull/1), which can be chosen while it runs at `http://127.0.0.1:8080` (or the address in `GADA_MAP_ENGINE`, on this computer only).

The map for picking a point comes from OpenStreetMap, which sees the part of the map in view and no address.

## Parts

| File | What it holds |
| --- | --- |
| `src/data.ts` | the made-up posts, and the rules: what is doubtful, new, a duplicate or an update |
| `src/App.tsx` | Overview, Posts, Review and the menu |
| `src/Configuration.tsx` | groups, folders, accounts, stop rules and schedule |
| `src/Detail.tsx`, `src/Photos.tsx` | one post beside what was read from it |
| `server/collected.ts`, `src/collected.ts` | reading the collected posts from this computer, and putting them in place of the made-up ones |
| `src/modules.ts` | the versions of each module, and which one is chosen |
| `src/place.ts`, `src/MapPicker.tsx` | finding an address, and picking a point on the map |
| `server/serve.ts`, `server/password.ts` | serving the page, and the password in front of it |
| `server/map-engine.ts` | asking the local map engine |
| `src/export.ts`, `src/ExportPosts.tsx` | exporting posts: what is exported, the places it can go, and the window for it |
| `src/Machines.tsx`, `src/MachineSchedule.tsx`, `server/fleet.ts` | the computers that take jobs and their schedule, from `../fleet` |
| `src/marks.tsx`, `src/ui.tsx` | status icons with their hints, and shared pieces |
| `src/components/`, `src/styles/`, `src/utils/` | [BoardUI](https://www.boardui.com) free components, MIT licence in `src/components/LICENSE` |

This repository is public. An exported file holds names and phone numbers once the posts are real, so never put one here. Keep the data made up: no real posts, group names, phone numbers or cookies.

## Playground

Playground, in the menu, runs the address search (every version that can run, side by side) or the extractor on one
input. Extraction has saved labels only until a model is connected. Nothing there changes a post.

## Shared settings

Setup and changes are kept in `~/.config/gada-dashboard/state.json` (`GADA_STATE_FILE`), so every device sees
them. A browser that kept changes of its own hands them over the first time. Configuration starts and stops the
map engine; its folder is `map-engine-local` beside the repository (`GADA_MAP_ENGINE_DIR`).

## Map engine

The whole address is sent to the engine as written. The engine of pull request 1 finds only places that hold every
word, so `engine/whole-address.patch` adds a second search for places named inside the address. Apply it in the
engine's `map-engine/` folder with `patch -p1 < whole-address.patch`; without it, long addresses find only the district.

House numbers the map lacks can also come from Overture Maps places, which `engine/overture_numbers.py` turns into
a list the patched engine reads after its own numbers. Run it once; its first lines say how. Without the list the
engine works as before.

Collecting needs the reader in `rae-ubuntu` beside the repository; `docs/dashboard.md` says how it behaves.

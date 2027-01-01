# Gada web (React)

One React app with two views:

- `#/` the front page (sidebar, smart text box with filters, home previews)
- `#/search` the search page: an OpenStreetMap map with the text box, filters, results and house details floating on it

Text typed on the front page is read into filters (`src/sentence-search/`) and handed to the search page.
A search turns the text box into a Finding picture (`src/home/finding.js`, pictures in `src/home/graphics.js`) and then
into the marker of the top result. The search page starts underneath while that plays, and the pictures keep changing
until the map has drawn. The marker then becomes that home on the map, the sidebar, cards and menu come in, and the map slides over
with them. `src/App.jsx` has the three ways one page makes way for the other. The pace is set by `LEAD` and `GAP` at the top of `finding.js`.

The background is a garden: `src/home/garden.js` (wind, leaves, where plants stand), `src/home/plants.js` (how they are drawn),
run by `src/home/Ambient.jsx`, where its numbers are set. Tune them at `http://localhost:5180/lab.html` while `npm run dev` is running.

## Run without Node
Double-click `serve.bat` in the Gada folder. It serves the folder with Python and opens `site/`.

## Develop
```
cd web
npm install
npm test         # the tests of the web modules
npm run dev      # opens http://localhost:5180 (or double-click dev.bat in the Gada folder)
npm run build    # writes ../site here; in GitHub Actions writes dist/, deployed to GitHub Pages on every push to main
```

## Homes and places from data files (makeshift)

Put `homes.json` and `places.json` in `web/public/data/` (kept out of Git) and run `npm run dev`. Their shape is in
[../docs/data-files.md](../docs/data-files.md), with examples in `../docs/examples/`. Do not publish a build made with
a homes file: anyone could download every phone number.

## Real listings instead of samples

Start the backend first (see ../backend/README.md), then:

    npm run dev -- --mode real       # reads VITE_API_URL from .env.real

Without `--mode real` the site reads the data files, or shows the samples. In real mode places come from the backend, and the front page shows its row of homes only when some have photos. Do not publish a real-mode build yet: phone numbers are only protected by a simple request limit.

## Where things live
- `src/App.jsx`: the two pages, and how one makes way for the other
- `src/base.css`: easings, shadows and the reset
- `src/search/`: `Search.jsx` (page, and how it comes in and leaves), `map.js` (the map and its markers), `Filters.jsx`, `Results.jsx`, `Detail.jsx`, `parts.jsx` (text box, menu, map buttons, the card on a marker), `data.js`, `search.css`
- Rooms (the "Phòng trọ" type): `src/search/Room.jsx` (card, side sheet, the room's own page), `rooms.js` (sample rooms and what is shown of them), `room.css`. `#/search/room` opens on the rooms and `#/search/room/<id>` on one room's page
- `src/home/`: `Home.jsx` (page), `Sidebar.jsx`, `Composer.jsx` (text box), `Previews.jsx`, `Ambient.jsx`, `garden.js`, `plants.js`, `kit.js`, `tuck.js` (homes going behind the text box), `finding.js`, `graphics.js`, `home.css`
- `src/pin-placer/`, `src/sentence-search/`, `src/saved/`: web modules, specified in `../openspec/specs/web/`
- `src/lab/`: page for tuning the background
- `src/lib/motion.js`: shared springs, easing and squash helpers
- `src/lib/homeIcons.js`: the icon on a marker for each kind of home (`house`, `apt`, `room`, `share`)
- `src/lib/jiggle.js`: the jiggle of icons under the pointer, on both pages. `HOLD` sets its pace

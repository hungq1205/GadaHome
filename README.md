# Gada web (React)

One React app with two views:

- `#/` the front page (sidebar, smart text box with filters, home previews)
- `#/search` the map search page (filters, results, house details, OpenStreetMap)

Text typed on the front page is read into filters (`src/home/parse.js`) and handed to the search page.
A search turns the text box into a Finding picture (`src/home/finding.js`, pictures in `src/home/graphics.js`) and then
into the marker of the top result. The search page starts underneath while that plays, and the pictures keep changing
until the map has drawn. The pace is set by `LEAD` and `GAP` at the top of `finding.js`.

The background is a garden: `src/home/garden.js` (wind, leaves, where plants stand), `src/home/plants.js` (how they are drawn),
run by `src/home/Ambient.jsx`, where its numbers are set. Tune them at `http://localhost:5180/lab.html` while `npm run dev` is running.

## Run without Node
Double-click `serve.bat` in the Gada folder. It serves the folder with Python and opens `site/`.

## Develop
```
cd web
npm install
npm run dev      # opens http://localhost:5180 (or double-click dev.bat in the Gada folder)
npm run build    # writes dist/ (GitHub Actions deploys it to GitHub Pages on every push to main)
```

## Where things live
- `src/App.jsx`: routes, and what the front page hands to the search page
- `src/shell/Header.jsx`: search page header
- `src/search/`: `Search.jsx` (page), `Filters.jsx`, `Results.jsx`, `Detail.jsx`, `engine.js` (map, panels, pills, side menu, centre keeping), `data.js`
- `src/home/`: `Home.jsx` (page), `Sidebar.jsx`, `Composer.jsx` (text box), `Previews.jsx`, `parse.js`, `Ambient.jsx`, `garden.js`, `plants.js`, `kit.js`, `tuck.js` (homes going behind the text box), `finding.js`, `graphics.js`, `home.css`
- `src/lab/`: page for tuning the background
- `src/lib/motion.js`: shared springs, easing and squash helpers

# Gada web (React)

One React app with two views that share the header:

- `#/` the hero search (photo streams, composer, Finding morph)
- `#/search` the map search page (filters, results, house details, OpenStreetMap)

Searching on the hero mounts the search page underneath. The Finding button morphs into a pin, the pin
lands where the top result's marker is, and the hero's grid tiles uncover the real search page. The
results panel then opens and the top home lights up.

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
- `src/App.jsx`: routes and the hero → search handoff
- `src/shell/Header.jsx`: shared header
- `src/search/`: `Search.jsx` (page), `Filters.jsx`, `Results.jsx`, `Detail.jsx`, `engine.js` (map, panels, pills, side menu, centre keeping), `data.js`
- `src/hero/`: `Hero.jsx`, `StageMarkup.jsx` (markup), `heroEngine.js` (animation), `hero.css`
- `src/lib/motion.js`: shared springs, easing and squash helpers

# Web

Job: the site. Front page, search page with list and map, listing page.
Takes: listings from Listings search when `VITE_API_URL` is set (`--mode real`), else the samples.
Gives: what the visitor sees. The browser filters what it has loaded.
When it fails: says the listings could not load and offers retry. It never shows samples in real mode. A missing map background does not hold the page up.

## Modules inside it

| Module | Where | Rules it keeps |
| --- | --- | --- |
| Pin placer | `src/search/map.js` | Pins closer than 44 px merge into one with a number. A click zooms in; homes on the same spot open as a list. A pin known only to district is faded. Names from posts are escaped before they reach the page. |
| Listings (web side) | `src/search/api.js` | Cards carry no phone number; it is asked for when a listing is opened. 30 cards at a time. |
| Sentence search | `src/home/parse.js` | Simple rules that turn a sentence into filters. |

Stand-ins: the web code is not yet split into a folder per module. New modules get their own folder with these two files.

Not checked: real phones, speed while dragging.

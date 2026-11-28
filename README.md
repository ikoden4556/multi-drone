# Drone Show (v2)

**Live:** https://ikoden4556.github.io/multi-drone/

Multiple drones fly in formation to spell words and hold shapes, rendered as an angled
night light show. Zero dependencies, Canvas 2D, no build step — built to stay smooth on
an old iPhone browser and to host on GitHub Pages.

## Run

Open `index.html` in a browser (double-click works; no server needed).
Type a word or sentence → **Fly** (sentences play word-by-word, 4 s per word, looping).
Pick Circle / Heart / Star / Grid, **Picture** to fly an uploaded image as a colored dot
matrix, or a palette (Mix / Ice / Fire / Mono). **Trails** toggles motion streaks.
Slider sets drone count (30–400). The URL hash (`#s=...`) carries the whole setup —
word/sentence, count, palette, trails, shape — so a show is shareable by link
(pictures excluded: image bytes don't fit a URL).

## Checks

Open `selftest.html` — assert-based tests for formations, target assignment and flight
convergence. Title reads `SELFTEST PASS` when green.

## Layout

- `js/formations.js` — `Formations.points(spec, n)` → n target points. Text rasterization + shapes.
- `js/fleet.js` — `Fleet(n)` → spring-damper flight sim with greedy target assignment.
- `js/render.js` — pre-rendered sprites, perspective projection, night sky, palettes.
- `js/sequence.js` — pure word-playback clock for sentences.
- `js/share.js` — validated URL-hash codec for shareable shows.
- `js/main.js` — UI + frame loop, FPS meter, one-step auto quality drop.

## Roadmap

1. **v0:** word + preset shapes, realistic flight, mobile perf budget.
2. **v1:** sentence playback, picture upload → colored point sampling, palettes.
3. **v2 (this):** up to 400 drones with size-based LOD, trails toggle, shareable show URLs.
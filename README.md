# Drone Show (v6)

**Live:** https://ikoden4556.github.io/multi-drone/

Multiple drones fly in formation to spell words and hold shapes, rendered as an angled
night light show over a city skyline. Zero dependencies, Canvas 2D, no build step —
built to stay smooth on an old iPhone browser and to host on GitHub Pages.

## Run

Open `index.html` in a browser (double-click works; no server needed).
Type a word or sentence → **Fly** (sentences play word-by-word, 4 s per word, looping).
Shapes: Circle / Heart / Star / Grid / Sphere / Tube / Helix (the 3D ones slowly orbit).
**Picture** flies an uploaded image as a colored dot matrix; emoji in the word box keep
their own colors too. **Draw** turns your finger/mouse stroke into a formation; without
Draw, pressing on the sky pushes drones aside. **Music** plays a picked audio file and
pulses the show with its beat.
Palettes (Mix / Ice / Fire / Mono / Aurora / Sunset) retint sky and drones; transitions
(Spring / Wipe / Burst) style every formation change; fonts switch the lettering.
**Trails** toggles motion streaks, **Motion** the ambient sway/pulse/wave.
Slider sets drone count (30–1000). **Snap** saves a PNG, **Full** goes fullscreen.
Show builder: type a step (word, shape name, `pic`, `burst`) + dwell seconds → **Add**,
then **Play**; chips remove steps; Love/Party/Night are preset shows; recent shows are
remembered locally. The URL hash (`#s=...`) carries the whole setup including the show
timeline — pictures and music excluded: their bytes don't fit a URL.
Hosted over https the app also installs as a PWA (offline, Add to Home Screen).

## Checks

Open `selftest.html` — assert-based tests for formations, flight, sequence, share codec.
Title reads `SELFTEST PASS` when green. CI runs `node --check` over every script.

## Layout

- `js/formations.js` — `Formations.points(spec, n)` → n target points. Text/emoji rasterization, shapes, strokes.
- `js/fleet.js` — `Fleet(n)` → spring-damper flight sim, greedy assignment, motion, transitions, repulsor.
- `js/render.js` — pre-rendered sprites, perspective projection, skyline sky, palettes, LOD, effects.
- `js/audio.js` — WebAudio beat/level analyser for music-reactive shows.
- `js/sequence.js` — pure step-playback clock for shows.
- `js/share.js` — validated URL-hash codec for shareable shows.
- `js/main.js` — UI + frame loop, FPS meter, two-step auto degrade (DPR, then effects).
- `sw.js` + `manifest.webmanifest` + `icon-512.png` — offline PWA shell (https only).

## Roadmap

1. **v0:** word + preset shapes, realistic flight, mobile perf budget.
2. **v1:** sentence playback, picture upload → colored point sampling, palettes.
3. **v2:** up to 400 drones with size-based LOD, trails toggle, shareable show URLs.
4. **v3:** 1000 drones, motion + staggered morphs, show builder timeline, multi-line text.
5. **v4:** per-step looks, finale bursts, transition styles, presets, fonts, color emoji, PNG snap, fullscreen, PWA.
6. **v5:** skyline/moon/searchlights/underglow skies, strobe + rotor realism, depth fog, shimmer, bloom.
7. **v6 (this):** music-reactive beat sync, touch repulsor + draw mode, 3D formations with orbit, reduced-motion + second degrade stage, recent shows, CI syntax check.

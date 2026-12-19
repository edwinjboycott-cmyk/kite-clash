# 🪁 Kite Clash

**Cross strings, cut kites, rule the rooftop sky - a 2-4 player kite-fighting party game made for the living-room TV.**

Fly kites over a windy rooftop city and swing your string across a rival's: while strings cross, both fray, and the faster
string (plus a well-timed TUG) wins. A string at zero snaps and that kite drifts away. Last kite flying wins the round.
All art drawn in code, all sound made with Web Audio - no image or sound files, no libraries.

## Quick start
- **Open `index.html` in Chrome or Edge** (plain scripts, no modules, works straight from the file).
- Or serve it: `python3 -m http.server 8000` and open http://localhost:8000. F11 for full screen on the TV.

## How to play
- **Players:** 1-4 humans (keyboard and/or up to 4 controllers). With CPU FILL on, CPUs take every empty seat; with it off, one CPU joins only if you're alone.
- **Lobby:** A / Space / Enter to join, press again when READY; B / Esc / Backspace leaves. Pad Start = everyone ready.
- **Steer:** left stick or D-pad. Keyboard P1: W A S D. P2: arrow keys.
- **TUG** (speed burst, string bites hard): controller A (also X, RB, RT). P1: Space. P2: Enter.
- **Pause:** Esc or Start (P2 keyboard can also press P).
- **Goal:** last kite flying wins the round; first to the target stars (2, 3, 5 or 7; default 5) wins the match.
- **Hazards:** roofs, bird flocks, wind gusts (flashing GUST arrow), lightning (red warning zones) and a SUDDEN GALE late in each round.
- **Goodies:** Glass string (cuts x2), Fresh spool (repair), Feather (faster steering), Bubble (blocks birds, lightning and roofs).
- **Stages:** Morning Breeze, Pigeon Rush, Sunset Gusts, Thunder Night, Neon Skyline, then random stages that keep getting harder.
- **Title options:** CPU level (easy/normal/hard), CPU fill on/off, rounds to win.

## How it works
`audio.js` (Web Audio effects + music), `input.js` (keyboard + Gamepad API, with rumble), `game.js` (kite physics, string
fraying, hazards, CPUs), `render.js` (drawing), `main.js` (screens and the main loop). The canvas is 1280x720, scaled to fit.

## Config
Title-screen options only; nothing to set up. `window.KC.simulate` runs fast all-CPU matches for testing.

## Tests (optional)
`PWCORE=<dir>/node_modules/playwright-core node test/shots.js . /tmp/kite-clash-shots` - headless muted Chrome with fake gamepads:
walks every screen, joins with keyboard and pad, plays each stage, saves screenshots, then runs a 30-minute all-CPU simulation and fails on any page error.

## Ideas welcome - open an issue
New stages, goodies, kite shapes, balance from real players - open an issue or a PR.

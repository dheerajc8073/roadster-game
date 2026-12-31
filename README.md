# Flying Roadster: Night Ramp Experiment

A 3D browser stunt game built with Three.js. Launch an electric roadster off a night-time ramp, fly through energy rings, perform mid-air flips, manage thruster fuel, and stick the landing.

## Game Modes & Paints

- **Modes:** `Classic` (`1.0x`), `Nitro` (`1.15x`), `Low-G Moon` (`1.05x`)
- **Paints:** `Pearl`, `Electric Blue`, `Sunset Amber`, `Crimson Red`

## Controls

- **Launch & Thrust:** `Space`, `W`, or `Up Arrow` (or the on-screen **Go** touch button)
- **Rotate in mid-air:** `Left` / `Right` or `A` / `D` (or the left/right touch buttons)
- **Pause / Resume:** `P` or `Escape`
- **Restart:** `R` (during a run) or `Enter` (from menu or results)
- **Mute / Unmute Audio:** `M`

## Project Structure

- `index.html` — Game shell, HUD, mode/paint selector, pause/results dialogs
- `style.css` — Layout and HUD styling
- `physics.js` — Pure scoring, launch, landing classification, and HUD telemetry helpers
- `game.js` — Three.js scene, Web Audio sound effects, game loop, and input handling
- `privacy.html` — Privacy notice
- `tests/` — Node unit tests covering `physics.js`, `index.html`, and `game.js`

## Running Locally & Testing

Serve the root directory with any static HTTP server (for example `npx serve .` or `python -m http.server 8080`) and open `http://localhost:8080`.

Run the test suite (Node.js 20+):

```bash
npm test
```

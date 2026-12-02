# Sunset Ridge GP

[![make.fun](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/c/best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/Izunna01/racing-game/rank.svg)](https://make.fun/c/best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/Izunna01/racing-game/reward.svg)](https://make.fun/c/best-racing-game-20261202-2000)

A complete, original top-down racing game that runs offline in the desktop
browser from static files. Race three laps of the Crimson Ridge Circuit
against three AI rivals — out-brake them through the hairpins, mind the
S-section, and be first across the chequered line.

## How to play

Serve `game/` with any static server (or run `node serve.ts` and open
http://localhost:8080), then:

- **Steer:** Arrow keys or WASD
- **Accelerate:** Up / W — **Brake:** Down / S
- **Pause:** P or Escape — **Restart:** R — **Mute:** M
- Buttons on the title, pause and results screens work with the mouse.

## The race

- **Crimson Ridge Circuit** — a closed loop with a long start straight, a
  tight east hairpin, a fast top sweep, an S-section and a west hairpin home.
- **3 laps**, with 8 checkpoint gates per lap so cutting a corner never
  banks a lap, plus wrong-way detection.
- **4 cars**: you drive Comet (ember orange) against Vex (teal), Blitz
  (violet) and Nova (lime) — each with its own pace and handling, and a
  little rubber-banding so the field stays close for the whole race.
- **Feel**: 3-2-1-GO start lights, drift skid marks, off-track slowdown and
  dust, collision scrapes with sparks and screen shake, speed lines at
  full throttle, and engine / skid / chime sounds synthesised with WebAudio
  (no audio files).
- **HUD, off the road**: lap counter, speed in km/h, position, race time,
  best lap, and a live minimap with a dot per car.

## Layout

- `game/index.html` — the page shell
- `game/src/track.js` — the circuit: spline centreline, gates, corner speeds
- `game/src/car.js` — arcade car physics: grip, drift, off-track, collisions
- `game/src/rivals.js` — the AI drivers and their pace
- `game/src/race.js` — countdown, laps, positions, results (pure logic)
- `game/src/input.js` — keyboard and mouse
- `game/src/audio.js` — synthesised engine, skid, beeps and chimes
- `game/src/render.js` — the world: road, kerbs, cars, skid marks, particles
- `game/src/hud.js` — HUD, minimap, countdown lights, menus, results
- `game/src/shots.js` — deterministic screenshot staging and autopilot
- `game/src/main.js` — bootstrap, game loop, race state machine
- `main.ts` — the hand-in program: copies the game and screenshots to
  `/output` and writes `dossier.json`
- `serve.ts` — a tiny static server for local play-testing

Screenshots live in `screenshots/` (cover first): the title grid, a
mid-race battle on lap 2, a drift through the east hairpin, and the results
table.

## Licence

MIT — see `LICENSE`.

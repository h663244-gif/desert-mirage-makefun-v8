[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/h663244-gif/desert-mirage-makefun-v8/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/h663244-gif/desert-mirage-makefun-v8/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

# Desert Mirage

Cross the dunes, survive the shifting sand, and wake the pyramid. Six
seeded desert mazes: find every gold scarab, keep your canteen from
running dry, and reach the pyramid exit — before the dunes rearrange
the route under your feet.

## How to play

- The maze is fully visible. The pyramid marked EXIT is the way out —
  but it stays SEALED until every scarab in the level is collected.
- The live map in the right-hand panel starts dark and fills in only
  where you have walked (fog of war). The pyramid glows on the map once
  glimpsed.
- Your run is timed and counted from your first step: time, moves,
  scarabs, water and map percentage are always visible in the top bar.
- Quicksand costs DOUBLE moves and drains extra water. A wrong turn
  costs water, and water is the run: at 0% your canteen runs dry and
  the level restarts.
- Oases refill your water. Drink at every one you pass.
- Shifting sand walls slide one tile every few moves — the HUD counts
  down to the next shift. A sand wall blocks its corridor until it
  slides on. Wait (Space) to let the dunes move, or go around.
- Levels get harder for a reason: bigger ruins, more scarabs, more
  quicksand, more shifting walls, and faster shifts on later levels.

## Controls

- Arrow keys or WASD: move one cell (smooth slide).
- Click any reachable square: the explorer walks the shortest route there.
- Space: wait one move (lets the dunes shift).
- R: restart the level. N: new maze (new seed). H: hint (+5 seconds).
  P: pause.
- Buttons: New Maze, Hint, Restart, Wait/Shift, Pause, Sound on/off,
  Level ◀ ▶.

## Features

- 6 levels, seeded recursive-backtracker mazes with braided loops.
- Scarabs that seal/unseal the pyramid exit, quicksand, oases, a water
  meter, and shifting sand-drift walls on a visible move counter.
- Fog-of-war minimap, HUD timer / move / scarab / water / shift counters.
- Click-to-walk pathfinding, dead-end and sealed-exit feedback, hint
  route, pause, wait-for-shift.
- WebAudio oscillator sounds only — no audio files, no network requests.
- Deterministic screenshot scenes via `?shot=start|play|shift|win`.

## How to run

Serve `game/` with any static server and open `index.html` in desktop
Chrome, for example:

```
python3 -m http.server 8080 --directory game
```

Then open http://localhost:8080/ in the browser. No build step.

## How the screenshots were taken

Each screenshot is a real render of this game's own code in headless
Chrome at 1280×720, driven over the Chrome DevTools Protocol by a capture
script that loads `game/index.html?shot=...` for each scene, waits for the
game to draw, and saves the viewport as a JPEG. The scenes stage a fresh
seeded world and play the real rules forward (scripted moves through the
same step function real play uses), so each frame is what real play looks
like. No screenshot was edited or composited.

## How to run main.ts locally

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

This copies `game/` and `screenshots/` to the output directory and writes
`dossier.json` there with the kit's `buildDossier` library.

## Structure

- `game/index.html` — page, layout, HUD, panels and buttons.
- `game/src/config.js` — levels, palette and tuning.
- `game/src/rng.js` — seeded random numbers.
- `game/src/maze.js` — maze generation (recursive backtracker + braid).
- `game/src/bridges.js` — bridge (cut-vertex) cells drifts are barred from.
- `game/src/world.js` — rules: scarabs, quicksand, oases, water, shifting sand, win/dry, hints.
- `game/src/input.js` — keyboard, click-to-walk and buttons.
- `game/src/render.js` — main maze canvas drawing.
- `game/src/minimap.js` — fog-of-war map drawing.
- `game/src/audio.js` — WebAudio oscillator sounds.
- `game/src/shots.js` — deterministic `?shot=` scenes.
- `game/src/main.js` — boot, game loop and screen wiring.
- `main.ts` — hand-in program: copies the game and screenshots, writes the dossier.
- `vendor/makefun-game.ts` — the kit's dossier library, copied unchanged.

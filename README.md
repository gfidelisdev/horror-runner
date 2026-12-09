# horror-runner Blueprint

## System Overview

`horror-runner` is a single-file browser-based 3D endless runner game implemented in [index.html](./index.html) using Three.js and the Web Audio API. All rendering, procedural scenery/obstacle generation, input handling, audio synthesis, and game loop logic reside in the root directory.

## Local Interface & Invariants

### Interface

- **DOM Elements**: `#c` (WebGL canvas), `#vig`, `#hit`, `#hud`, `#dist`, `#bar`, `#vw`, `#ov`, `#ttl`, `#sub`, `#btns`, `#go`, `#go2`, `#keys` `[index.html:c]`
- **Utility Helpers**: `$(id)`, `lerp(a, b, t)`, `rnd()` `[index.html:$]`
- **Game Constants**: `LANES` (`[-2.4, 0, 2.4]`), `TL` (`24`), `NT` (`8`), `LVC` (level configs `0` & `1`) `[index.html:LANES]`
- **Game State Variables**: `FP`, `eyeY`, `LV`, `baseHemi`, `state` (`'title'|'play'|'dead'`), `t`, `dist`, `dread`, `speed`, `best`, `lane`, `px`, `py`, `vy`, `slide`, `inv`, `shake`, `flash`, `slow`, `camB`, `deathT`, `sinceSpawn`, `bolt`, `nextBolt`, `hb`, `phase`, `muted` `[index.html:state]`
- **Three.js Objects**: `R` (`WebGLRenderer`), `scene` (`Scene`), `cam` (`PerspectiveCamera`), `hemi` (`HemisphereLight`), `moonL` (`DirectionalLight`), `tiles`, `P` (player `Group`), `D` (demigod `Group`), `obs`, `sigs` `[index.html:R]`
- **Scenery & Obstacle Builders**: `scenery(k)`, `ward(k)`, `shuffle(tg)`, `add(g, o)`, `mkRoot(x, z)`, `mkStone(x, z)`, `mkArch(z)`, `spawnWard(z)`, `eyes(g, n, hx, y0, y1)`, `mkBush(x, z)`, `mkSpider(x, z)`, `mkSnake(tx, z)`, `spawnRow(z)` `[index.html:scenery]`
- **Progression & Level Functions**: `weird()`, `applyLevel(n)` `[index.html:weird]`
- **Audio Functions**: `audio()`, `thump(v)` `[index.html:audio]`
- **Game Flow & Controls**: `reset()`, `start(n=LV)`, `hurt()`, `die()`, `dodge(d)`, `jump()`, `duck()`, `setView(v)`, `resize()`, `update(dt)`, `loop(now)` `[index.html:reset]`

### Invariants

- Renderer pixel ratio is capped at `2`: `R.setPixelRatio(Math.min(devicePixelRatio, 2))` `[index.html:R]`
- Player lane index is clamped to `[0, 2]` in `dodge(d)`: `Math.max(0, Math.min(2, lane + d))` `[index.html:dodge]`
- Player vertical position `py >= 0` (`if (py < 0) { py = 0; vy = 0 }`), and `jump()` requires `state === 'play' && py < .01` `[index.html:jump]`
- `weird()` returns `0` when `LV` is truthy, else `Math.min(1, dist / 2800)` `[index.html:weird]`
- During `'play'`, `dread` has a distance-based floor `Math.min(.4, .1 + dist / 8000)`, decreases by `0.2` (clamped to `>= 0`) on sigil pickup, increases by `0.3` on `hurt()`, and triggers `die()` (clamping `dread = 1`) when `dread >= 1` `[index.html:hurt]`
- Obstacle collision only triggers `hurt()` when `!o.hit` and `inv <= 0` `[index.html:update]`
- Frame delta `dt` in `loop(now)` is clamped to `<= 0.05`s: `Math.min(.05, (now - last) / 1000)` `[index.html:loop]`
- In `spawnRow(z)`, `'spider'` is replaced by `'bush'` when `dist < 120`, and `'snake'` is replaced by `'root'` when `dist < 220` `[index.html:spawnRow]`
- `setView(v)` keeps `cloak`, `hood`, `head`, and `legs` visibility equal to `!v` `[index.html:setView]`
- Ground tiles recycle when `tg.position.z > TL * 1.7` by subtracting `NT * TL`; obstacles and sigils are removed from `scene` and arrays when `z > 8` `[index.html:update]`
- Camera FOV is `84` when `cam.aspect < 1` and `68` otherwise `[index.html:resize]`

## Subdirectories & System Boundaries

None (all application code resides in [index.html](./index.html) at the repository root).

## Global Invariants

- Single-file self-contained HTML entry point ([index.html](./index.html)) with no build step or package manifest.
- Frame time step `dt` is bounded to `0.05` seconds in `loop(now)` `[index.html:loop]`.
- Player state transitions are governed by `state` (`'title' | 'play' | 'dead'`) `[index.html:state]`.

## Global Side Effects

- Loads external Google Fonts stylesheet and Three.js `r128` script from `cdnjs.cloudflare.com` `[index.html:head]`.
- Reads and writes `localStorage` keys `'oldone-best0'`, `'oldone-best' + LV`, and `'oldone-fp'` `[index.html:best]`.
- Creates/resumes a Web Audio API `AudioContext`, runs continuous lowpass-filtered dual sawtooth drone oscillators (`41` Hz, `43.2` Hz), and spawns oscillator thumps in `thump(v)` `[index.html:audio]`.
- Registers global `window` event listeners for `keydown`, `touchstart`, `touchend`, and `resize`, plus `onclick` handlers on `#go`, `#go2`, and `#vw` `[index.html:keydown]`.
- Mutates DOM elements (`#dist`, `#bar`, `#vig`, `#hit`, `#ov`, `#ttl`, `#sub`, `#vw`) and calls `document.activeElement.blur()` on start and view toggle `[index.html:start]`.
- Schedules `setTimeout` callbacks in `die()` (`1500`ms) and `update()` (`160`ms heartbeat) and runs a continuous `requestAnimationFrame(loop)` rendering to WebGL canvas `#c` `[index.html:loop]`.

## System Verification

- Run: `<test-command>` (no package/build manifest or automated test suite is configured in this repository)

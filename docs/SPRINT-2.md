# Sprint 2 — Run session and track resource lifecycle

## Scope

- Checkpoint retry starts a newly generated path at the saved narrative midpoint, rather than regenerating the opening biome with an already advanced HUD. The first segment is hazard-free; normal distance-based spawning resumes ahead. It restores route counters, the pending fork stretch, its sequence index, and the remaining timer for timed stages.
- Per-segment distance is derived from the segment's actual predecessor. Rival branches do not consume the chosen path's generation budget.
- Recent traversal history supplies negative longitudinal distance for passed actors, including early junction turns. Retiring a streamed segment removes associated obstacles/rings, disposes owned resources, and breaks parent references. Authored graphs retain their geometry and can respawn actors when revisited; free-roam retains nearby backtracking actors.
- Reference-counted generated meshes/materials/textures, explicit protection of shared palettes/GLB caches/flight sprites, and detached mixer disposal. Run reset also removes short-lived tracers.
- Session-scoped terminal/heartbeat/checkpoint timers, video sequence/clip guards, and track-generation identity for asynchronous custom map loading.
- CI pins Ubuntu 24.04 because the prior Ubuntu 26.04 runner failed to install Playwright 1.51.1.

## Run tests

```sh
node --test tests/*.test.cjs
node scripts/build-pages.cjs
npm install --no-save --no-package-lock playwright@1.51.1 three@0.128.0
npx playwright install --with-deps chromium
node scripts/smoke-pages.cjs
```

The unit suite models the core functions with minimal Three.js stand-ins and covers ten resets and hundreds of streaming transitions. The Chromium test uses the real engine/build and checks a checkpoint in Act III.1 and repeated retries. In a running game, the local browser console function `trackResourceStats()` reports current owned roots/resources, renderer geometry/texture counts and mixer count. It sends nothing off-device.

## Manual acceptance checklist

- [ ] In Act III.1, die after the checkpoint at 1500m and resume: the road is in the woods, the HUD retains its midpoint and the first segment has no obstacles.
- [ ] In a fork-heavy chapter, collect rings and pick routes, then die and resume. Observe route counters and pending stretch at the checkpoint, not the later death state.
- [ ] Repeatedly choose a branch and return to title/retry; look for ghost hazards, missing props, unexpected videos or stale victory overlays.
- [ ] Play the flight/freefall modes, including cherub transformation, imp attachment and retry. Check mobile and low quality for visual regressions.
- [ ] Run a 20–30 minute soak and inspect `trackResourceStats()` over repeated runs on real hardware. Large cache allocations are expected; dynamic resources should not grow without bound.

## Boundaries

The checkpoint is a **new safe procedural stretch** at the stored narrative distance, not an exact replay of the original route/seed. Freefall, free-roam, final phase, custom maps and authored graphs do not create midpoint checkpoints because they cannot be restored safely by this method. Existing save format and story progression remain unchanged. GPU allocation, FPS, asset streaming, exact seed replay, and cleanup of every cinematic/freefall-specific effect remain subjects for later measurement/work. No new assets or artistic changes are included.

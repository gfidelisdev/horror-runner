# Sprint 12 — Act II: Dreamscapes

## Art direction
- **Freefall:** mist layers and peripheral fragments of institutional memories move through the fall, with a fixed seeded layout and altitude-dependent visibility. They never enter the obstacle collection. The existing maelstrom, water, movement controls, mechanics and cutscenes are retained.
- **Surface swimming:** alternating first-person front crawl, with fixed-length anatomical upper arms and forearms, soft joint bends, red/navy plaid sleeves and skin tone sourced from the original boy model, with a procedural fallback while loading. Existing stroke cadence drives animation (slower without input); hidden immediately outside the island swim and reused on retry.
- **Jacob / Heavy Sedation:** stained hospital tiles, steel doors, towering industrial architecture, pipes, mechanical panels, fluorescent exposure and inverted beds. Intake, machinery, inversion and deep sedation form a progressive nightmare. Stair and junction layouts retain the existing geometry.
- **Shutter / Frosted Glass:** a cold, fogbound asylum island with masonry wards, barred windows, coastal paths, seawalls, cliff faces, ocean and a distant lighthouse rooted in a sea stack. Arrival, infirmary, cliffwalk and fogbound sectors develop along the route.
- **Clouds:** preserve the existing Paradise/Hell presentation, flight controller, effects, enemies and setpieces. Add distant cloud banks, original floating architectural islands and progressive ruins/memory fragments outside the controllable flight envelope.
- **Cracks:** pale marble and institutional fragments gradually fracture into dark suspended slabs, red edge seams, broken overhead modules and violet haze. The path itself remains solid and collision geometry is unchanged.
- Distinct final thresholds for Jacob, Shutter, and Cracks retain their existing trigger/cutscene.

## Implementation and accessibility
Shared procedural textures, deterministic site selection and material-batched geometry reuse prior sprint architecture. No new asset fetches, lighting flashes, obstacle types, inputs, scoring, panic or hitbox changes. The extra freefall layer honors reduce-motion for its own drift and is hidden along with the fall group under water; the persistent pool is reused on retry. Editor/custom/free-roam layout is excluded. Visual water is textured, not a new simulation.

## Verification
Unit tests cover scope, physical progress, scenery seeds, openings and coast geometry. Chromium fixtures capture eight paired runner/flight scenes plus one paired freefall scene and two opposite-phase surface-swim pairs; inspect 20 segments and three final thresholds, safe offsets, finite geometry and resource cleanup. Verify the freefall layer's isolation, hide on water entry and reuse on retry. Unit and Chromium tests verify arm lengths, bilateral timing, visibility, movement, entry/exit and reuse. All previous regressions and rig validation remain enabled. Pages build only during PR checks; merge is performed after green CI and visual review when authorized.

The baseline master and two early PR checks lost the Chromium execution context while preloading every legacy urban GLB. The visual urban fixture now uses a bounded representative set of the original GLBs, serial loading and seeded comparisons, retaining the actual legacy renderer and all geometry/clearance assertions. The nine smoke suites also run in separate Node/Chromium processes across three independent CI groups; an earlier suite cannot prevent later visual evidence or tests from running. All groups are required to pass before merge.

For manually stepped sprint/funnel and Calling render fixtures, the protagonist/Old One are explicitly loaded and RNG seeded; prevent unrelated asynchronous GLB streaming and autonomous frames from perturbing the test camera. Gameplay startup, progression, actual render/collision assertions remain unchanged. Artifact overwrite permits retries of the same workflow run.

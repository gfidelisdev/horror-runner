# Sprint 10 — The Madhouse and woodland outskirts

## Visual direction
- **Ward:** four progressively different functional areas (admission, observation, service, treatment), with aged ceramic lower walls, terrazzo, steel doors, inspection windows, medication cabinets, fluorescent fixtures, signage and service conduits. Neutral/cold institutional exposure replaces the former olive cast.
- **Twisted Wing:** shared architectural vocabulary gradually breaks down (slanted doors, warped wall profile, misaligned high windows, failing fluorescent panels, upside-down beds). The distortion grows with actual path distance; the running plane and route geometry are unchanged.
- **Courtyard:** institutional wings of different heights, barred windows, masonry-and-iron enclosures, gardens, benches/basins, service blocks and warm exterior lamps. One side retains architecture even in the garden sector.
- **City → Woods:** 600 m transition (360 m before and 240 m after each existing city/woods boundary). The street narrows visually, service buildings give way to three irregular depth bands of broadleaf, conifer and sparse bare trees, undergrowth, remnants of fencing and soil, and fog/lighting blend gradually. Existing bridge geometry and river retained with updated deck materials. Applies to Police Escape and The Calling where they cross the biome boundary.

## Implementation
The composers in `src/track/madhouse-environment.js` reuse deterministic lot planning, procedural textures and material-batched geometry from Sprint 9. All visual layout decisions are isolated from gameplay RNG; branch openings remain empty. No external model downloads, extra per-fixture dynamic lights/shadow maps, new obstacle types, changes to collision, sprint, panic, score or phase timing. The original editor/custom/free-roam presentation remains available.

The woodland fringe is deliberately limited to the connection between biomes. A comprehensive redesign of Woods and swamp, new trees/animated vegetation, and further cinematic setpieces remain later work.

## Verification
- Unit tests: deterministic sectors/bays; safety margins; branch mouths; progressive distortion; biome scope and transition continuity.
- Pages smoke: six paired screenshots of the real track composer; 16 straight/curve/stair/junction fixtures; finite vertices, side-detail lane clearance, draw-call/triangle budgets, resource release. The existing Sprint 1–9 regressions remain enabled.
- Build Pages without deployment; publish visual evidence only as CI artifacts. No automatic merge.

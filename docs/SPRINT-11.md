# Sprint 11 — Wilderness, the mire and the roads back to the Madhouse

## Environment changes
- **Woods:** vegetation in three irregular depth bands, taller tapered trunks, forks, exposed roots, broad-leaf and conifer silhouettes, dead trees, moss-covered rock formations, shrubs and occasional ruined structures. Separate themes for rainwood, old growth, broken forest, nightmare grove and the approach to the police clearing.
- **Swamp:** the playable trail stays elevated above lower banks and visibly flooded ground; textured reflective water, wet earth, exposed swamp-tree knees, hanging vegetation, reeds, ruined huts and occasional flush plank crossing surfaces. No gameplay water depth, new hurdles or changes to hitboxes.
- **Rural:** open fields with furrow textures, broken wooden and stone fences, abandoned barns/cottages and institutional outbuildings near the gates. The existing final gates get compatible masonry wings and barred windows; the endings and cutscenes stay intact.
- **Transitions:** 320 m smooth mixture zones centred on the original Woods→Swamp, Swamp→Rural and Woods→Rural biome distances (2,000 / 1,800 / 4,000 m). The existing Sprint 10 city fringe retains precedence. Lighting in The Calling uses physical route distance, with a gradual dusk before the existing storm phase. Ambient changes are limited to maintain obstacle visibility.

## Technical
Procedural textures, deformed low-poly crowns and material-batched geometry build original scenery without new asset downloads. Surface colour and water width interpolate across physical path distance; water is a textured visual surface, not a fluid simulation. Side details reserve branch mouths and test clearance from known neighboring route segments; junction paths and all story setpieces are preserved. Custom/editor/free-roam content is unchanged. No music or new sound assets. Physics, collision, pacing, score, panic and control inputs unchanged.

## Verification
- Unit tests cover scope, deterministic composition, blend envelopes and chapter-specific themes, clearance including adjacent track sections.
- Browser fixtures compare eight scenes, inspect 21 generated segments including curves/hills/branches, verify finite geometry, lane clearance, resource ownership and draw-call/triangle limits. Existing regression and rig checks retained.
- Pages build only, no deploy/merge.

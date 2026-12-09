# Horror Runner — Architecture & Module Guide

A concise map of responsibilities, routes, script load order, and gameplay invariants for both human developers and AI agents.

---

## 1. Backend (`server.js` + `server/`)

Zero-dependency Node.js HTTP server (`node server.js`, default port `8080`).

| File | Responsibility |
| --- | --- |
| `server.js` | Minimal entrypoint: ensures data directories exist, starts HTTP server on `PORT`. |
| `server/config.js` | Filesystem `PATHS`, upload `LIMITS`, `MIME` table, `ensureDirectories()`. |
| `server/http.js` | Shared HTTP helpers: `sendJson`, `serveFile` (with root traversal guard), `sanitizeId`, `clampNumber`, `readBodyBuffer`. |
| `server/storage.js` | JSON persistence for `manifest.json`, `custom-assets.json`, `custom-textures.json`, and `assets/maps/editor/*.json`. |
| `server/routes/index.js` | Central request dispatcher delegating to route modules + static file fallback. |
| `server/routes/pages.js` | HTML entrypoints: `GET /`, `GET /manage-levels`, `GET /level-editor`. |
| `server/routes/levels.js` | Custom/override `.glb` levels: `GET /api/levels`, `POST /api/levels/upload`, `DELETE /api/levels/:id`. |
| `server/routes/editor-levels.js` | 3D Editor JSON levels: `GET /api/editor-levels`, `GET/POST/DELETE /api/editor-levels/:id`. |
| `server/routes/assets.js` | Custom `.glb` props & textures: `GET /api/custom-assets`, `GET /api/custom-textures`, `POST /api/assets/upload`, `POST /api/textures/upload`. |

---

## 2. Frontend Game Runtime (`index.html` + `src/`)

Scripts are loaded in global-scope dependency order in `index.html` (no bundler required):

1. **Core Config & State**
   - `src/config.js` — `LANES`, `LANE_LAYOUTS`, `ASSET_DEFS`, `LVC` (all 14 campaign & classic levels), `BIOME_PRESETS`.
   - `src/state.js` — Three.js renderer/scene/camera/lights, shared materials (`mAsphalt`, `mSidewalk`, `mBrickWall`, etc.), geometries, sky/rain, mutable run state.
   - `src/textures.js` — Procedural road/surface canvas textures and custom texture registry.
   - `src/assets.js` — GLB/DRACO asset preloader, cloning, animation mixer updates.
   - `src/audio.js` — Web Audio heartbeat (`thump`) and ambient drone.
   - `src/scenery.js` — Procedural + GLB biome scenery factories (`scenery`, `alleyProp`, `ward`, `yardProp`, `swampProp`, `ruralProp`, `dreamProp`).

2. **Track System (`src/track/` + `src/track.js`)**
   - `src/track/geometry.js` — Vector math (`fwdVec`, `rightVec`, `normYaw`), 2D non-overlap check (`segDist2D`, `isPathClear2D`), recursive branch pruning (`markSubtreeDead`), `ribbonGeo`, `wallGeo`, `makeSeg`, `resolveBiome`, `isBranchBlocked`, `segDistFromPlayer`.
   - `src/track/setpieces.js` — Thematic landmarks & endings: `buildSchoolFacade` (semi-open doors), `buildPoliceCruiser`, `buildHavenArch` (brick dead-end, school entrance, forest clearing, madhouse gates, Old One vortex).
   - `src/track/meshes.js` — `buildSegMesh`: editor segments, special setpieces (`bridge`, `school_gate`, `school_courtyard`, `school_start`, `alley_funnel_*`), and per-biome geometry + junction clearances.
   - `src/track/graph.js` — Static corridor graph (`buildAlleyGraph`) and 3D Editor JSON graph loader (`buildJsonGraph`, `rebuildEditorProps`, `ensureEditorSegObs`).
   - `src/track.js` — Procedural track orchestrator: `nextSegType`, `spawnNextFrom` (heading envelope, spacing, 2D clearance, thematic transitions), `ensureTrackAhead`, `clearTrack`, `initTrack`.

3. **Entities & Narrative**
   - `src/entities.js` — Player model, pursuers (gang, police, ward shadow, Old One), ending animations (`updateBeatdown`, `updateArrest`, etc.), obstacle factories, and `spawnOnSeg`.
   - `src/cutscenes.js` — Story cutscene definitions and modal player.

4. **Game Loop & Controls (`src/game/` + `src/main.js`)**
   - `src/game/flow.js` — `applyLevel`, lane/mod helpers (`getSegLanes`, `clampLaneToSeg`, `getActiveMods`), `reset`, `start*` campaign entrypoints, `hurt`, `die`, `win`.
   - `src/game/input.js` — `commitTurn`, `dodge`, `jump`, `duck`, `setView`, menu UI button bindings, keyboard/touch listeners, `resize`.
   - `src/main.js` — `update(dt)` simulation loop (movement, collisions, madness/sedation events, atmosphere, camera, HUD) and `requestAnimationFrame` driver.
   - `src/game/custom-loader.js` — Fetches `/api/levels` and `/api/editor-levels` on startup to register custom/editor levels and assets.
   - `src/exporter.js` — Headless level geometry/prop exporter used by `/level-editor`.

5. **Standalone Tools**
   - `level-editor.html` + `src/editor.js` — Interactive 3D Level Editor.
   - `manage-levels.html` — Blender `.glb` level manager & exporter.

---

## 3. Key Gameplay Invariants

- **Non-overlapping procedural paths**: Every procedural level keeps headings within `±MAX_YAW` (`±0.55π`), enforces minimum straight spacing between junctions, checks 2D segment clearance (`isPathClear2D`), and recursively prunes unchosen subtrees (`markSubtreeDead`).
- **Smooth natural curves**: Natural biomes (`woods`, `swamp`, `rural`) use smooth 90° arcs (`len = 30m`) and `yfork` splits; sharp 90° turns (`turn`/`fork`) only occur in cities (`alley`, `street`) and madhouses (`ward`, `twisted`).
- **Madness & Sedation modifiers**:
  - `act2_4_cracks`: tremors last 4–6s and invert L/R + U/D controls while active.
  - `twisted`: alternates Heavy Sedation camera spin and 4–6s tremor+inversion separately, then triggers both simultaneously once near the end (`dist >= GOAL * 0.78`).

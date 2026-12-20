# Realistic GLB Model Pipeline (`assets/models/`)

This folder holds realistic-proportion human and environment GLB models mapped by logical role in [`manifest.json`](./manifest.json).

> **Art Direction:** Realistic human proportions only (e.g., **Mixamo** characters + animations or **Polygonal Mind — 100 Avatars (CC0)**). Do **not** use stylized/cute low-poly packs (such as KayKit).

---

## 1. How to Swap a Model

1. Place your `.glb` file in `assets/models/` (for example, `assets/models/player_realistic.glb`).
2. Edit `assets/models/manifest.json` and set `"file"` for the desired role (`player`, `monster`, `obstacle_low`, `obstacle_high`, `obstacle_block`, `ring`, or themed `props`):

```json
"player": {
  "file": "assets/models/player_realistic.glb",
  "targetHeight": 1.75,
  "maxWidth": 1.1,
  "facingYaw": 3.14159265
}
```

3. Reload the game. The loader automatically:
   - Caches the parsed GLB (`MODEL_CACHE`),
   - Normalizes scale to `targetHeight` (meters) and grounds the origin at the feet (`min.y === 0`),
   - Applies dark horror treatment (desaturation, roughness floor, subtle back-silhouette rim tint, and contact shadow),
   - Keeps all gameplay hitboxes independent of the visual mesh.

Setting `"file": null` restores the built-in placeholder model immediately.

---

## 2. Expected Animation Clips (`player`, Mixamo Standard)

The state machine (`PlayerAnimController` in `src/model-loader.js`) crossfades smoothly (`0.16s`) between these 6 states:

| State | Expected Mixamo Clip Names (first match wins) | Notes |
|---|---|---|
| `idle` | `Idle`, `Breathing Idle` | Title screen / stopped |
| `run` | `Running`, `Run`, `Fast Run`, `Sprint`, `Walk` | `timeScale` scales dynamically with run speed |
| `jump` | `Running Jump`, `Jumping`, `Jump` | Plays once while airborne |
| `slide` | `Running Slide`, `Slide`, `Crouch` | Plays during slide |
| `stumble` | `Stumble`, `Hit Reaction`, `Trip` | Plays on 1st collision stumble |
| `death` | `Falling Back Death`, `Dying`, `Death` | Clamps at final frame on death |

If any clip is missing from the GLB, the loader logs a single warning in the console and seamlessly falls back to procedural animation so gameplay never breaks.

---

## 3. Web Performance Budget & Pruning Mixamo GLBs

Target budget for `player_realistic.glb`: **≤ 25k triangles**, textures **≤ 1024×1024**, only the 6 clips above, Draco or Meshopt compressed.

### Combining & Pruning Mixamo Animations (Blender)
1. Download the character mesh with skin (`FBX`) and each animation (`Without Skin`, `FBX`) from Mixamo.
2. In Blender, import the character, then import each animation FBX and push only the 6 desired actions (`Idle`, `Running`, `Running Jump`, `Running Slide`, `Stumble`, `Falling Back Death`) into the **NLA Editor**.
3. Delete all unused Actions in the **Outliner → Orphan Data → Purge**.
4. Export as **glTF Binary (`.glb`)** with:
   - **Include → Selected Objects** (Armature + Mesh only)
   - **Animation → NLA Strips** enabled, **Bake All Objects** disabled
   - **Compression** enabled (Draco)

### CLI Optimization (`@gltf-transform/cli`)
Cap textures to `1024px`, prune unused nodes/tracks, and apply Draco compression in one command:

```bash
npx -y @gltf-transform/cli optimize assets/models/player_raw.glb assets/models/player_realistic.glb \
  --compress draco \
  --texture-compress webp \
  --texture-size 1024
```

To inspect and verify the clip names inside your final `.glb`:

```bash
npx -y @gltf-transform/cli inspect assets/models/player_realistic.glb
```

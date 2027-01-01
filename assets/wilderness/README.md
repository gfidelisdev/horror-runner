# Wilderness models

All seven source models and their included maps are [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/), including commercial redistribution. Only the listed models were extracted from the pinned mirrors. No mirror code is used by the game.

| Local GLB | Original asset and artist | License | Triangles | Download |
|---|---|---|---:|---|
| rock_set_3.glb | [Rock Moss Set 01](https://polyhaven.com/a/rock_moss_set_01) · Kless Gyzen | CC0 | 742 | [source][rock] |
| stump.glb | [Tree Stump 01](https://polyhaven.com/a/tree_stump_01) · Rob Tuytel | CC0 | 1,143 | [source][stump] |
| dead_tree_a.glb | [Dead Tree Trunk 02](https://polyhaven.com/a/dead_tree_trunk_02) · Jenelle van Heerden and Rico Cilliers | CC0 | 2,884 | [source][log] |
| branches.glb | [Dry Branches Medium 01](https://polyhaven.com/a/dry_branches_medium_01) · Rico Cilliers | CC0 | 1,029 | [source][branches] |
| statue.glb | [Gothic Statue](https://polyhaven.com/a/gothic_statue) · Benny Weimer | CC0 | 5,700 | [source][statue] |
| wooden_boat_01.glb | [Wooden Boat 01](https://www.thebasemesh.com/) · Tim Steer | CC0 | 2,196 | [source][boat] |
| wooden_wheelbarrow.glb | [Wooden Wheelbarrow](https://www.thebasemesh.com/) · Tim Steer | CC0 | 1,204 | [source][barrow] |

[Poly Haven license](https://polyhaven.com/license) · [mirror inventory](https://github.com/marginsystems/the-lost-storm/blob/9aacd1a50f23702e39b1381159e3471eab7aade9/ASSETS.md) · [The Base Mesh](https://www.thebasemesh.com/)

The five Poly Haven derivatives use the mirror's simplified meshes. Meshoptimizer v0.23 decoded the buffers offline. Normals were expanded to floats and embedded color, normal and packed material maps converted to JPEG at up to 512 px (256 for branches and ORM) for core glTF 2.0 loading. The two UV-mapped Base Mesh models are unchanged and receive procedural multi-channel PBR maps (albedo, tangent-space normal and roughness) at runtime. The foliage atlas, farm machinery, rural buildings, ruins, fields, contact shadows, indirect lighting and water effects are authored in code. All downloads above are provenance only.

## Reused repository CC0 props

To enrich abandoned rural farms, paths and gatehouses without adding duplicate binary assets, `src/track/wilderness-art.js` also reuses four unmodified [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) models by Tim Steer / [The Base Mesh](https://www.thebasemesh.com/) already vendored and verified in the repository:

| Local path | Usage in wilderness/rural pass | Provenance & SHA-256 |
|---|---|---|
| `assets/urban-kit/pallet_01.glb` | Weathered wooden pallets stacked beside barns | [urban-kit README](../urban-kit/README.md) · `b75930b4f8d43550c071edd4b61f82dabdd195c7a64a1382c526aafa8a4c7589` |
| `assets/urban-kit/walking_trail_fence.glb` | Weathered timber fencing along rural verges | [urban-kit README](../urban-kit/README.md) · `b5fd35044f73199a627705cda69a359189346ca70629a23326c79e7c02f624d8` |
| `assets/urban-kit/roll_top_chimney.glb` | Aged clay chimney pots on abandoned farmhouses & gatehouses | [urban-kit README](../urban-kit/README.md) · `e084316dde0c1669cc157f805b9661308a8a6e4157b7fc432cc79350f9a14586` |
| `assets/asylum-kit/outdoor_wall_lamp_01.glb` | Oxidized iron wall lantern on rural approach gatehouses | [asylum-kit README](../asylum-kit/README.md) · `a6e2a71d6926a611b7bb7fdc9c7083b30eb70f2978f4ebfbad51e313b3865ade` |

[rock]: https://github.com/marginsystems/the-lost-storm/blob/9aacd1a50f23702e39b1381159e3471eab7aade9/public/models/props/rock_set_3.glb
[stump]: https://github.com/marginsystems/the-lost-storm/blob/9aacd1a50f23702e39b1381159e3471eab7aade9/public/models/props/stump.glb
[log]: https://github.com/marginsystems/the-lost-storm/blob/9aacd1a50f23702e39b1381159e3471eab7aade9/public/models/props/dead_tree_a.glb
[branches]: https://github.com/marginsystems/the-lost-storm/blob/9aacd1a50f23702e39b1381159e3471eab7aade9/public/models/props/branches.glb
[statue]: https://github.com/marginsystems/the-lost-storm/blob/9aacd1a50f23702e39b1381159e3471eab7aade9/public/models/props/statue.glb
[boat]: https://github.com/Papyszoo/CC0-Public-Domain-Models/blob/6eff5b79357bff6bf9b578f7a50b29d8cb42ed74/packs/the-base-mesh/models/wooden_boat_01/wooden_boat_01.glb
[barrow]: https://github.com/Papyszoo/CC0-Public-Domain-Models/blob/6eff5b79357bff6bf9b578f7a50b29d8cb42ed74/packs/the-base-mesh/models/wooden_wheelbarrow/wooden_wheelbarrow.glb

## Local SHA-256

```
3605344cc15f5562f8f9b166fd62dfbb7d7fb68b3152cf18f175fb073c831147  branches.glb
76ead6d53070d389d5c1429fe62f6a4d3d0f85d49426dde011400f1ed200d3d2  dead_tree_a.glb
33b8eb99e8be8e1cc1f28f34573e14b7dc1205b93879c46411e12725eb20d1ea  rock_set_3.glb
b5c54eac98f1ea719d68cea35513c7ed0b16ac65e74b6b446b38a480721b604f  statue.glb
5df9b0bbd739cc89b4cce237c584a33e9eeb1f3cf3a174b822f744923c71dec5  stump.glb
1b7b84bece06f81c2fc90a340476a89a547916ace7fd7d106c3cc8169730188b  wooden_boat_01.glb
8e54b8f1d46f8d41fed60a2b16b26fbcbed467f1a4676817a4196a47b2290826  wooden_wheelbarrow.glb
```

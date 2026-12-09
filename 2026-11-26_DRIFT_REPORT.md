## README.md

- **Coverage gap (internal materials, geometries, and scene sub-objects)**: [README.md](./README.md) documents top-level `Three.js` groups (`P`, `D`, `tiles`, `obs`, `sigs`) and main functions, but omits internal helper factories and module-scope constants/state in [index.html](./index.html):
  - Material/geometry helpers and constants: `M(c)`, `B(c)`, `G(g)`, `mBark`..`mSig`, `gTrunk`..`gTwig`, `weirdC`.
  - Sky objects and group children: `sp`, `sg`, `stars`, `moon`, `bite`, `sky`, `cloak`, `hood`, `head`, `legs`, `lamp`, `lampL`, `body`, `horns`, `tents`.
  - Module-level audio/input/timing state: `AC`, `drone`, `tx`, `ty`, `last`.
- **Coverage gap (sigil pickup distance bonus)**: [README.md](./README.md) states that sigil pickup decreases `dread` by `0.2`, omitting that it also increments `dist` by `20` (`[index.html:223]`).
- **Coverage gap (`hurt()` state mutations)**: [README.md](./README.md) documents `dread += 0.3` and `die()` on `dread >= 1`, omitting that `hurt()` also sets `inv = 1.3`, `shake = 0.7`, `flash = 1`, and `slow = 0.6` (`[index.html:183]`).

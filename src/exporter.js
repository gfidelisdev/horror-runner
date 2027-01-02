// Scenario exporter: runs the game's REAL generator for a built-in level and posts the exact
// props / obstacles / path it produced to the level editor (via postMessage).
// Usage: /?exportBuiltin=<levelId>   (the editor opens this in a hidden iframe)
(function () {
  const exportId = new URLSearchParams(location.search).get('exportBuiltin');
  if (!exportId) return;

  const rec = [];
  const WRAP = {
    mkBully: 'bully', mkMonster: 'monster', mkGhoul: 'ghoul', mkCar: 'car', mkCrate: 'crate', mkFenceBar: 'barrier',
    mkClothesline: 'clothesline', mkSpider: 'spider', mkSnake: 'snake', mkRoot: 'root',
    mkStone: 'stone', mkArch: 'arch', mkDreamArch: 'dream_arch', mkCloud: 'cloud', mkStaff: 'staff'
  };
  const NO_LAT = new Set(['mkClothesline', 'mkArch', 'mkDreamArch']);
  for (const fn in WRAP) {
    const orig = window[fn];
    if (typeof orig !== 'function') continue;
    window[fn] = function (seg, s, x) {
      rec.push({
        kind: fn === 'mkStaff' ? (arguments[3] || 'doc') : WRAP[fn],
        seg, s, lat: NO_LAT.has(fn) || typeof x !== 'number' ? 0 : x
      });
      return orig.apply(this, arguments);
    };
  }

  const send = (payload) => parent.postMessage({ type: 'horror-export', id: exportId, ...payload }, '*');
  const fail = (error) => send({ error });

  function collectProps(segList) {
    const props = [];
    for (const seg of segList) {
      for (const c of seg.group.children) {
        const key = c.userData && c.userData.assetKey;
        if (!key) continue;
        props.push({
          key, x: +c.position.x.toFixed(1), y: +c.position.y.toFixed(2), z: +c.position.z.toFixed(1),
          rotY: Math.round(((c.rotation.y * 180 / Math.PI) % 360 + 360) % 360),
          scale: +c.scale.x.toFixed(2)
        });
      }
    }
    return props;
  }

  function collectEnemies(segSet) {
    const out = [];
    for (const r of rec) {
      if (!segSet.has(r.seg)) continue;
      const sm = r.seg.sample(r.s);
      const p = sm.pos.clone().addScaledVector(sm.right, r.lat);
      out.push({
        kind: r.kind, x: +p.x.toFixed(1), y: 0, z: +p.z.toFixed(1),
        rotY: Math.round(((sm.yaw * 180 / Math.PI) % 360 + 360) % 360)
      });
    }
    return out;
  }

  function pathNodes(path) {
    const pts = [];
    const push = v => {
      const x = +v.x.toFixed(1), z = +v.z.toFixed(1), l = pts[pts.length - 1];
      if (!l || l.x !== x || l.z !== z) pts.push({ x, z });
    };
    push(path[0].startPos);
    for (let i = 0; i < path.length; i++) {
      const sg = path[i];
      if (sg.type === 'turn' || sg.type === 'fork' || sg.type === 'yfork') {
        push(sg.sample(sg.type === 'yfork' ? 10 : 12).pos);
        if (path[i + 1]) push(path[i + 1].startPos);
        continue;
      }
      if (sg.type === 'curve') { push(sg.samples[4].pos); push(sg.samples[8].pos); }
      push(sg.endPos);
    }
    // Drop collinear middle points (straight runs) to keep the node count small
    const out = [pts[0]];
    for (let i = 1; i < pts.length - 1; i++) {
      const a = out[out.length - 1], b = pts[i], c = pts[i + 1];
      const cross = (b.x - a.x) * (c.z - b.z) - (b.z - a.z) * (c.x - b.x);
      const dot = (b.x - a.x) * (c.x - b.x) + (b.z - a.z) * (c.z - b.z);
      if (Math.abs(cross) < 1e-3 && dot > 0) continue;
      out.push(b);
    }
    out.push(pts[pts.length - 1]);
    return out;
  }

  function run() {
    const idx = LVC.findIndex(x => x.id === exportId);
    if (idx < 0) return fail('Unknown level ' + exportId);
    applyLevel(idx);
    reset(); // initTrack() -> real generator builds meshes + props
    const cfg = LVC[idx];
    rec.length = 0;

    if (cfg.graphMap) {
      // Every forward corridor segment has a mesh; reverse ones are mesh-less duplicates.
      const fwd = segs.filter(s => s.group.children.length > 0);
      for (const s of fwd) { s.hasObs = true; if (s.type !== 'haven') spawnOnSeg(s); }
      const set = new Set(fwd);
      return send({ mode: 'graph', props: collectProps(fwd), enemies: collectEnemies(set) });
    }

    // Linear / branching procedural level: walk the main route start -> haven.
    const path = [curSeg];
    let tail = curSeg;
    while (!havenSpawned && path.length < 600) {
      if (tail.type === 'turn' || tail.type === 'fork' || tail.type === 'yfork') {
        if (!tail.branches) spawnNextFrom(tail);
        tail = tail.type === 'turn' ? tail.branches[tail.turnDir] : tail.branches['1'];
      } else if (tail.type === 'haven') break;
      else {
        if (!tail.next) { const n = spawnNextFrom(tail); if (!n) break; tail.next = n; }
        tail = tail.next;
      }
      if (!tail) break;
      path.push(tail);
    }
    const nodes = pathNodes(path);
    send({ mode: 'path', nodes, props: collectProps(path), enemies: collectEnemies(new Set(path)) });
  }

  // Wait for every GLB to be parsed so keyed props (trees, buildings...) resolve identically
  const t0 = performance.now();
  (function wait() {
    const missing = Object.keys(ASSET_DEFS).filter(k => !ASSETS[k]);
    if (missing.length && performance.now() - t0 < 45000) return setTimeout(wait, 250);
    try { run(); } catch (e) { fail(String(e && e.stack || e)); }
  })();
})();

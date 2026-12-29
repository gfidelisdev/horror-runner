// Shared road textures, per-biome surface material cache, and edge geometry sampling seam
const _roadTexLoader = new THREE.TextureLoader();
const _roadMatCache = {};
const _biomeMatCache = {};

function makeProceduralRoadCanvas(kind) {
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 256;
  const ctx = cv.getContext('2d');
  let seed = 1337;
  const r = () => { seed = (seed * 1664525 + 1013904223) | 0; return (seed >>> 0) / 4294967296; };

  if (kind === 'dirt') {
    ctx.fillStyle = '#33291f';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 900; i++) {
      ctx.fillStyle = r() < .5 ? 'rgba(20,14,10,.32)' : 'rgba(92,74,54,.24)';
      ctx.fillRect(r() * 256, r() * 256, 2 + r() * 6, 2 + r() * 6);
    }
    ctx.fillStyle = 'rgba(22,16,12,.3)';
    ctx.fillRect(46, 0, 22, 256);
    ctx.fillRect(188, 0, 22, 256);
  } else if (kind === 'asylum_tile') {
    ctx.fillStyle = '#363b33';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 4; y++) {
      for (let x = 0; x < 4; x++) {
        ctx.fillStyle = (x + y) % 2 === 0 ? '#3e443a' : '#2e332c';
        ctx.fillRect(x * 64 + 2, y * 64 + 2, 60, 60);
      }
    }
    ctx.strokeStyle = 'rgba(12,15,10,.45)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= 256; i += 64) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 256); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(256, i); ctx.stroke();
    }
  } else if (kind === 'cobble') {
    ctx.fillStyle = '#24292e';
    ctx.fillRect(0, 0, 256, 256);
    for (let row = 0; row < 8; row++) {
      const off = (row % 2) * 16;
      for (let col = -1; col < 8; col++) {
        const shade = 48 + Math.floor(r() * 28);
        ctx.fillStyle = `rgb(${shade},${shade + 4},${shade + 9})`;
        ctx.fillRect(col * 32 + off + 2, row * 32 + 2, 28, 28);
      }
    }
  } else if (kind === 'cracked_concrete') {
    ctx.fillStyle = '#5a6066';
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 400; i++) {
      ctx.fillStyle = r() < .5 ? 'rgba(255,255,255,.06)' : 'rgba(0,0,0,.1)';
      ctx.fillRect(r() * 256, r() * 256, 3 + r() * 8, 3 + r() * 8);
    }
    ctx.strokeStyle = '#25292e';
    ctx.lineWidth = 2;
    for (let c = 0; c < 6; c++) {
      let x = r() * 256, y = r() * 256;
      ctx.beginPath(); ctx.moveTo(x, y);
      for (let s = 0; s < 5; s++) {
        x += (r() - .5) * 44; y += (r() - .5) * 44;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  } else if (kind === 'wood_planks') {
    ctx.fillStyle = '#3b2b1e';
    ctx.fillRect(0, 0, 256, 256);
    for (let col = 0; col < 6; col++) {
      const x = col * 42.6;
      const shade = 48 + Math.floor(r() * 22);
      ctx.fillStyle = `rgb(${shade + 16},${shade + 4},${shade - 8})`;
      ctx.fillRect(x + 1.5, 0, 39.5, 256);
      ctx.fillStyle = 'rgba(18,12,8,.35)';
      ctx.fillRect(x, 0, 2, 256);
      ctx.fillRect(x, (col * 73) % 220, 42, 2);
    }
  }
  return cv;
}

function getRoadTextureMaterial(key) {
  if (!key || typeof ROAD_TEXTURE_DEFS === 'undefined') return null;
  const def = ROAD_TEXTURE_DEFS[key];
  if (!def) return null;
  if (_roadMatCache[key]) return _roadMatCache[key];

  let tx;
  if (def.proc) {
    tx = new THREE.CanvasTexture(makeProceduralRoadCanvas(def.proc));
  } else if (def.url) {
    tx = _roadTexLoader.load(def.url);
  } else {
    return null;
  }
  tx.wrapS = THREE.RepeatWrapping;
  tx.wrapT = THREE.RepeatWrapping;
  tx.repeat.set(def.ru || 1, def.rv || 1);
  if (def.rot) {
    tx.center.set(.5, .5);
    tx.rotation = def.rot;
  }
  const mat = new THREE.MeshStandardMaterial({ map: tx, roughness: .92 });
  _roadMatCache[key] = mat;
  if (typeof protectTrackResources === "function") protectTrackResources(mat);
  return mat;
}

function registerCustomTextures(map) {
  if (!map || typeof ROAD_TEXTURE_DEFS === 'undefined') return;
  for (const k in map) {
    ROAD_TEXTURE_DEFS[k] = map[k];
    if (_roadMatCache[k]) {
      if (_roadMatCache[k].map) _roadMatCache[k].map.dispose();
      _roadMatCache[k].dispose();
      delete _roadMatCache[k];
    }
  }
}

function getBiomeSurfaceMaterials(biomeKey) {
  if (_biomeMatCache[biomeKey]) return _biomeMatCache[biomeKey];
  const p = (typeof BIOME_PRESETS !== 'undefined' && (BIOME_PRESETS[biomeKey] || BIOME_PRESETS.alley)) || {
    ground: 0x1b2419, emissive: 0x0c130d, trail: 0x2d261d, side: 0x0c130c, stone: 0x3a4244, bark: 0x2a2622
  };
  const mk = (col, em = p.emissive || 0x0a0c0a, bmp = null) => new THREE.MeshStandardMaterial({
    color: col,
    emissive: em,
    roughness: .90,
    map: bmp || null,
    bumpMap: bmp || null,
    bumpScale: bmp ? .08 : 0
  });
  const gDet = typeof txGroundDetail !== 'undefined' ? txGroundDetail : null;
  const tDet = typeof txTrailDetail !== 'undefined' ? txTrailDetail : null;
  const wDet = typeof txWallDetail !== 'undefined' ? txWallDetail : null;
  const wallCol = p.wall != null ? p.wall : (p.stone != null ? p.stone : p.ground);
  const brickCol = p.brick != null ? p.brick : (p.bark != null ? p.bark : 0x382422);
  const bundle = {
    ground: mk(p.ground != null ? p.ground : 0x1b2419, p.emissive || 0x0a0c0a, gDet),
    trail: mk(p.trail != null ? p.trail : 0x2d261d, p.emissive || 0x0a0c0a, tDet),
    side: mk(p.side != null ? p.side : 0x0c130c, 0x050805, gDet),
    wall: mk(wallCol, p.emissive || 0x0a0c0a, wDet),
    stone: mk(p.stone != null ? p.stone : 0x3a4244, 0x000000, wDet),
    bark: mk(p.bark != null ? p.bark : 0x2a2622, 0x000000),
    brick: mk(brickCol, 0x0c0606, wDet)
  };
  _biomeMatCache[biomeKey] = bundle;
  if (typeof protectTrackResources === "function") protectTrackResources(Object.values(bundle));
  return bundle;
}

// Cubic Bézier curve sampling (arc-length parameterized), reverse helper, and shared ribbon builder
function evalCubicBezier(p0, p1, p2, p3, t, out) {
  const u = 1 - t, uu = u * u, tt = t * t;
  const w0 = uu * u, w1 = 3 * uu * t, w2 = 3 * u * tt, w3 = tt * t;
  out.set(
    w0 * p0.x + w1 * p1.x + w2 * p2.x + w3 * p3.x,
    w0 * (p0.y || 0) + w1 * (p1.y || 0) + w2 * (p2.y || 0) + w3 * (p3.y || 0),
    w0 * p0.z + w1 * p1.z + w2 * p2.z + w3 * p3.z
  );
  return out;
}

function evalCubicBezierDeriv(p0, p1, p2, p3, t, out) {
  const u = 1 - t;
  const w0 = 3 * u * u, w1 = 6 * u * t, w2 = 3 * t * t;
  out.set(
    w0 * (p1.x - p0.x) + w1 * (p2.x - p1.x) + w2 * (p3.x - p2.x),
    w0 * ((p1.y || 0) - (p0.y || 0)) + w1 * ((p2.y || 0) - (p1.y || 0)) + w2 * ((p3.y || 0) - (p2.y || 0)),
    w0 * (p1.z - p0.z) + w1 * (p2.z - p1.z) + w2 * (p3.z - p2.z)
  );
  return out;
}

function makeDefaultBezierHandles(a, b) {
  const ax = a.x, ay = a.y || 0, az = a.z;
  const bx = b.x, by = b.y || 0, bz = b.z;
  const dx = bx - ax, dy = by - ay, dz = bz - az;
  const len = Math.max(4, Math.hypot(dx, dz));
  const rx = -dz / len, rz = dx / len;
  const off = Math.min(28, Math.max(8, len * 0.18));
  return {
    cp1: { x: +(ax + dx / 3 + rx * off).toFixed(1), y: +(ay + dy / 3).toFixed(1), z: +(az + dz / 3 + rz * off).toFixed(1) },
    cp2: { x: +(ax + (2 * dx) / 3 + rx * off).toFixed(1), y: +(ay + (2 * dy) / 3).toFixed(1), z: +(az + (2 * dz) / 3 + rz * off).toFixed(1) }
  };
}

function sampleEdgeGeometry(edge, a, b, nSub = 24) {
  const ax = a.x, ay = a.y || 0, az = a.z;
  const bx = b.x, by = b.y || 0, bz = b.z;
  const dx = bx - ax, dy = by - ay, dz = bz - az;
  const chordLen = Math.max(4, Math.hypot(dx, dz));
  const chordYaw = Math.atan2(-dx, -dz);

  if (edge && edge.geometry && edge.geometry.kind === 'bezier' && edge.geometry.cp1 && edge.geometry.cp2) {
    const p0 = { x: ax, y: ay, z: az };
    const p1 = edge.geometry.cp1;
    const p2 = edge.geometry.cp2;
    const p3 = { x: bx, y: by, z: bz };
    const M = 64;
    const cum = new Float64Array(M + 1);
    const prev = new THREE.Vector3(), cur = new THREE.Vector3(), drv = new THREE.Vector3();
    evalCubicBezier(p0, p1, p2, p3, 0, prev);
    for (let i = 1; i <= M; i++) {
      evalCubicBezier(p0, p1, p2, p3, i / M, cur);
      cum[i] = cum[i - 1] + Math.hypot(cur.x - prev.x, cur.z - prev.z);
      prev.copy(cur);
    }
    const totalLen = Math.max(4, cum[M]);
    const steps = Math.max(nSub, Math.min(64, Math.ceil(totalLen / 4)));
    const samples = [];
    for (let i = 0; i <= steps; i++) {
      const targetS = (i / steps) * totalLen;
      let t = i / steps;
      if (cum[M] > 1e-4) {
        let lo = 0, hi = M;
        while (lo < hi - 1) {
          const mid = (lo + hi) >> 1;
          if (cum[mid] <= targetS) lo = mid;
          else hi = mid;
        }
        const span = cum[hi] - cum[lo];
        const frac = span > 1e-6 ? (targetS - cum[lo]) / span : 0;
        t = (lo + frac) / M;
      }
      const pos = new THREE.Vector3();
      evalCubicBezier(p0, p1, p2, p3, t, pos);
      evalCubicBezierDeriv(p0, p1, p2, p3, t, drv);
      const yaw = Math.hypot(drv.x, drv.z) > 1e-4 ? Math.atan2(-drv.x, -drv.z) : chordYaw;
      samples.push({ pos, yaw, s: targetS });
    }
    return {
      samples,
      len: totalLen,
      startYaw: samples[0].yaw,
      endYaw: samples[samples.length - 1].yaw
    };
  }

  const steps = Math.max(2, nSub || 12);
  const samples = [];
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    samples.push({
      pos: new THREE.Vector3(ax + dx * u, ay + dy * u, az + dz * u),
      yaw: chordYaw,
      s: u * chordLen
    });
  }
  return { samples, len: chordLen, startYaw: chordYaw, endYaw: chordYaw };
}

function reverseSampledGeometry(geo) {
  const samples = [];
  for (let i = geo.samples.length - 1; i >= 0; i--) {
    const sp = geo.samples[i];
    let yaw = sp.yaw + Math.PI;
    while (yaw > Math.PI) yaw -= Math.PI * 2;
    while (yaw < -Math.PI) yaw += Math.PI * 2;
    samples.push({
      pos: sp.pos.clone(),
      yaw,
      s: geo.len - sp.s
    });
  }
  return {
    samples,
    len: geo.len,
    startYaw: samples[0].yaw,
    endYaw: samples[samples.length - 1].yaw
  };
}

function buildRibbonGeometry(samples, w, yOff) {
  const pos = [], uv = [], idx = [];
  const half = w * .5;
  for (let i = 0; i < samples.length; i++) {
    const sp = samples[i];
    const rx = Math.cos(sp.yaw) * half;
    const rz = -Math.sin(sp.yaw) * half;
    const v = (sp.s || 0) / 8;
    pos.push(
      sp.pos.x - rx, sp.pos.y + yOff, sp.pos.z - rz,
      sp.pos.x + rx, sp.pos.y + yOff, sp.pos.z + rz
    );
    uv.push(0, v, 1, v);
    if (i < samples.length - 1) {
      const b = i * 2;
      idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}


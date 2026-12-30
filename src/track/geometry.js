// Track vector math, 2D overlap clearance, ribbon/wall geometry, and segment factory
function fwdVec(y) { return new THREE.Vector3(-Math.sin(y), 0, -Math.cos(y)); }
function rightVec(y) { return new THREE.Vector3(Math.cos(y), 0, -Math.sin(y)); }

function followTrackHeading(previous,sampled,start,dt,freeRoam){
  const target=Number.isFinite(sampled)?sampled:Number.isFinite(start)?start:0;
  if(!Number.isFinite(previous))return target;
  const delta=normYaw(target-previous);
  return previous+delta*Math.min(1,dt*(freeRoam?7.5:10.5));
}

function normYaw(y) {
  while (y > Math.PI) y -= Math.PI * 2;
  while (y < -Math.PI) y += Math.PI * 2;
  return y;
}

// 2D segment-to-segment distance in XZ plane to guarantee procedural paths never overlap
function segDist2D(ax, az, bx, bz, cx, cz, dx, dz) {
  const ptSegDistSq = (px, pz, x1, z1, x2, z2) => {
    const vx = x2 - x1, vz = z2 - z1, l2 = vx * vx + vz * vz;
    if (l2 < 1e-6) return (px - x1) * (px - x1) + (pz - z1) * (pz - z1);
    const t = Math.max(0, Math.min(1, ((px - x1) * vx + (pz - z1) * vz) / l2));
    const dx0 = px - (x1 + t * vx), dz0 = pz - (z1 + t * vz);
    return dx0 * dx0 + dz0 * dz0;
  };
  const cross = (x1, z1, x2, z2, x3, z3) => (x2 - x1) * (z3 - z1) - (z2 - z1) * (x3 - x1);
  const d1 = cross(ax, az, bx, bz, cx, cz), d2 = cross(ax, az, bx, bz, dx, dz);
  const d3 = cross(cx, cz, dx, dz, ax, az), d4 = cross(cx, cz, dx, dz, bx, bz);
  if (((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))) return 0;
  return Math.sqrt(Math.min(
    ptSegDistSq(ax, az, cx, cz, dx, dz),
    ptSegDistSq(bx, bz, cx, cz, dx, dz),
    ptSegDistSq(cx, cz, ax, az, bx, bz),
    ptSegDistSq(dx, dz, ax, az, bx, bz)
  ));
}

function isPathClear2D(p0, p1, ignoreSet, minClear) {
  for (let i = 0; i < segs.length; i++) {
    const s = segs[i];
    if (s.deadStub || ignoreSet.has(s)) continue;
    const d = segDist2D(p0.x, p0.z, p1.x, p1.z, s.startPos.x, s.startPos.z, s.endPos.x, s.endPos.z);
    if (d < minClear) return false;
  }
  return true;
}

function markSubtreeDead(root, removeImmediately = false) {
  if (!root) return;
  const stack = [root];
  const visited = new Set();
  while (stack.length) {
    const s = stack.pop();
    if (!s || visited.has(s)) continue;
    visited.add(s);
    s.deadStub = true;
    if (s.type === 'haven') havenSpawned = false;
    // Purge any obstacles or collectible rings attached to the dead branch immediately so nothing floats in mid-air
    if (typeof obs !== 'undefined') {
      for (let i = obs.length - 1; i >= 0; i--) {
        if (obs[i].seg === s) {
          releaseTrackRoot(obs[i].m);
          obs.splice(i, 1);
        }
      }
    }
    if (typeof sigs !== 'undefined') {
      for (let i = sigs.length - 1; i >= 0; i--) {
        if (sigs[i].seg === s) {
          releaseTrackRoot(sigs[i].m);
          sigs.splice(i, 1);
        }
      }
    }
    if (removeImmediately && s !== root) {
      releaseTrackRoot(s.group);
      const idx = segs.indexOf(s);
      if (idx >= 0) segs.splice(idx, 1);
    }
    if (s.next) stack.push(s.next);
    if (s.branches) {
      for (const k in s.branches) stack.push(s.branches[k]);
    }
    s.next = null;
    s.branches = null;
    if (s !== root) s.parent = null;
  }
}

function ribbonGeo(samples, w, yOff) {
  const pos = [], uv = [], idx = [];
  for (let i = 0; i < samples.length; i++) {
    const sp = samples[i], width = typeof w === "function" ? w(sp, i / (samples.length - 1)) : w, r = rightVec(sp.yaw).multiplyScalar(width * .5);
    const v = (sp.s || 0) / 8;
    pos.push(sp.pos.x - r.x, sp.pos.y + yOff, sp.pos.z - r.z, sp.pos.x + r.x, sp.pos.y + yOff, sp.pos.z + r.z);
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

// New variable-width textured ribbon; numeric call sites remain compatible.
function wallGeo(samples,lat,h0,h1,trackStart=0) {
  const pos=[],uv=[],idx=[];
  for(let i=0;i<samples.length;i++){
    const sp=samples[i],offset=typeof lat==='function'?lat(sp,i/(samples.length-1)):lat;
    const r=rightVec(sp.yaw).multiplyScalar(offset);
    pos.push(sp.pos.x+r.x,sp.pos.y+h0,sp.pos.z+r.z,sp.pos.x+r.x,sp.pos.y+h1,sp.pos.z+r.z);
    const u=(trackStart+(sp.s||0))/3.2;
    uv.push(u,h0/3.2,u,h1/3.2);
    if(i<samples.length-1){
      const b=i*2;
      if(offset<0)idx.push(b,b+2,b+1,b+1,b+2,b+3);
      else idx.push(b,b+1,b+2,b+1,b+3,b+2);
    }
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  if(typeof lat==='function')g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.setIndex(idx);g.computeVertexNormals();return g;
}
function isAlleyFinale(seg) {
  return ['alley_funnel_2','alley_funnel_1','alley_deadend'].includes(seg?.special);
}
function alleyWallHalfWidth(seg,u) {
  const widths={1:2.45,2:3.45,3:4.65};
  const end=widths[seg.lanes]||widths[3];
  const start=widths[seg.alleyStartLanes ?? (isAlleyFinale(seg.parent)?seg.parent.lanes:3)]||widths[3];
  const t=Math.max(0,Math.min(1,u)),ease=t*t*(3-2*t);
  return start+(end-start)*ease;
}

const segs = [];

function makeSeg(type, startPos, startYaw, opts = {}) {
  let len = opts.len || (type === 'turn' || type === 'fork' ? 16 : type === 'yfork' ? 14 : type === 'sideexit' ? 20 : type === 'plaza' ? 22 : TL);
  let samples = null;
  if (opts.samples && opts.samples.length >= 2) {
    samples = opts.samples;
    startYaw = samples[0].yaw;
  } else {
    const dYaw = type === 'curve' ? (opts.dYaw || 0) : 0;
    const hillH = type === 'hill' ? (opts.hillH || 0) : 0;
    const dy = type === 'stairs' ? (opts.dy || -4.5) : 0;
    samples = [];
    let p = startPos.clone(), y = startYaw;
    const step = len / N_SUB;
    for (let i = 0; i <= N_SUB; i++) {
      const u = i / N_SUB;
      const yy = startPos.y + hillH * .5 * (1 - Math.cos(u * Math.PI * 2)) + dy * u;
      samples.push({ pos: new THREE.Vector3(p.x, yy, p.z), yaw: y, s: i * step });
      if (i < N_SUB) {
        const midY = y + dYaw * (.5 / N_SUB);
        p.addScaledVector(fwdVec(midY), step);
        y += dYaw / N_SUB;
      }
    }
  }
  const endSp = samples[samples.length - 1];
  const ec = opts.edgeCfg || null;
  const seg = {
    id: ++segId, type, trackStart: opts.trackStart ?? nextSegDist, startPos: startPos.clone(), startYaw,
    endPos: endSp.pos.clone(), endYaw: endSp.yaw, len, samples,
    turnDir: opts.turnDir || 0, sideDir: opts.sideDir || 0,
    edgeBiome: ec && ec.biome ? ec.biome : null,
    edgeTexture: ec && ec.texture ? ec.texture : null,
    lanes: opts.lanes || (ec && ec.lanes) || 3,
    special: opts.special || null,
    alleyStartLanes:isAlleyFinale(opts.parent)?opts.parent.lanes:3,
    denseWoods: !!opts.denseWoods,
    isBranchStart: !!opts.isBranchStart,
    parent: opts.parent || null,
    pacingAnchor: opts.parent?.pacingAnchor || null,
    sinceJunc: opts.sinceJunc != null ? opts.sinceJunc : 99,
    mods: (ec && ec.mods) ? ec.mods : null,
    branches: null, chosen: false, deadStub: false, group: new THREE.Group()
  };
  const nSubSeg = samples.length - 1;
  seg.sample = s => {
    const cs = Math.max(0, Math.min(len, s)), f = cs / len * nSubSeg, i = Math.min(nSubSeg - 1, Math.floor(f)), t = f - i;
    const a = samples[i], b = samples[i + 1];
    const pos = new THREE.Vector3().lerpVectors(a.pos, b.pos, t);
    let dy = b.yaw - a.yaw;
    while (dy > Math.PI) dy -= Math.PI * 2;
    while (dy < -Math.PI) dy += Math.PI * 2;
    const yaw = a.yaw + dy * t;
    return { pos, yaw, fwd: fwdVec(yaw), right: rightVec(yaw) };
  };
  if (!opts.noMesh) {
    buildSegMesh(seg);
    scene.add(ownTrackRoot(seg.group));
  }
  segs.push(seg);
  return seg;
}

function resolveBiome(rawBiome, d) {
  if (rawBiome === 'city_to_woods') return d >= 2000 ? 'woods' : 'street';
  if (rawBiome === 'act3_calling') return d >= 2000 ? 'swamp' : d >= 1000 ? 'woods' : 'street';
  if (rawBiome === 'act3_swamp_rural') return d >= 1800 ? 'rural' : 'swamp';
  if (rawBiome === 'act4_finale') return d >= 4000 ? 'rural' : 'woods';
  return rawBiome;
}

function isBranchBlocked(seg, s, sdDir) {
  if (s <= 4) return false;
  if (seg.type === 'fork' || seg.type === 'yfork' || seg.type === 'plaza') return true;
  if (seg.type === 'turn') return sdDir === -seg.turnDir;
  if (seg.type === 'sideexit') return sdDir === -seg.sideDir;
  return false;
}

// A bounded history records the path actually taken, not just the graph's
// parent links (which do not represent re-entry or early junction turns).
const traversedTrack = [];
function recordTrackTransition(prev, next, departureS = prev.len, arrivalS = 0) {
  if (!prev || !next || prev === next) return;
  const offset = departureS - arrivalS;
  for (const entry of traversedTrack) entry.offset += offset;
  for (let i = traversedTrack.length - 1; i >= 0; i--) {
    if (traversedTrack[i].seg === prev || traversedTrack[i].seg === next) traversedTrack.splice(i, 1);
  }
  traversedTrack.push({ seg: prev, offset });
  if (traversedTrack.length > 8) traversedTrack.shift();
}

function trackSuccessors(seg) {
  return [...new Set([seg.next, ...Object.values(seg.branches || {}), ...Object.values(seg.exits || {})])]
    .filter(s => s && !s.deadStub);
}

function segDistFromPlayer(seg, s) {
  if (!curSeg || !seg) return Infinity;
  if (seg === curSeg) return s - segS;
  if (seg.deadStub) return Infinity;
  // Bounded lookahead keeps collision checks deterministic and cycle-safe.
  const queue = [{ seg: curSeg, offset: -segS, depth: 0 }];
  const seen = new Set([curSeg]);
  for (let i = 0; i < queue.length; i++) {
    const entry = queue[i];
    if (entry.depth >= 3) continue;
    for (const next of trackSuccessors(entry.seg)) {
      if (seen.has(next)) continue;
      let exitS = entry.seg.len;
      if (entry.seg.branches && Object.values(entry.seg.branches).includes(next)) {
        const tp = entry.seg.type;
        exitS = tp === 'turn' ? 12 : tp === 'yfork' ? 13.5 : tp === 'fork' ? 15.5 : entry.seg.len * .58;
      }
      const offset = entry.offset + exitS;
      if (next === seg) return offset + s;
      seen.add(next);
      queue.push({ seg: next, offset, depth: entry.depth + 1 });
    }
  }
  const previous = traversedTrack.find(entry => entry.seg === seg);
  return previous ? s - previous.offset - segS : Infinity;
}

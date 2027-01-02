// Static graph corridors and 3D Level Editor JSON graph loader
function buildAlleyGraph() {
  const dirs = [[0, -1, 0], [1, 0, -Math.PI / 2], [0, 1, Math.PI], [-1, 0, Math.PI / 2]];
  const BLOCK = 8; // 8 * 24m = 192m long runner corridors between intersections
  const edgeMap = {};

  const addCorridor = (x1, z1, x2, z2, nSegs = BLOCK, endHaven = false, noMesh = false) => {
    const dx = Math.sign(x2 - x1), dz = Math.sign(z2 - z1);
    const dir = dirs.findIndex(d => d[0] === dx && d[1] === dz);
    const yaw = dirs[dir][2];
    let pos = new THREE.Vector3(x1 * BLOCK * TL, 0, z1 * BLOCK * TL);
    let first = null, prev = null;
    for (let i = 0; i < nSegs; i++) {
      const isLast = i === nSegs - 1;
      const seg = makeSeg(endHaven && isLast ? 'haven' : 'graph', pos, yaw, { len: TL, noMesh });
      seg.isCorridorStart = i === 0;
      seg.isIntersection = isLast && !endHaven;
      seg.gx = x2; seg.gz = z2; seg.dir = dir;
      seg.exits = {}; seg.queuedTurn = 0; seg.hasObs = false;
      if (!first) first = seg;
      if (prev) prev.exits.straight = seg;
      prev = seg;
      pos = seg.endPos.clone();
    }
    edgeMap[`${x1},${z1},${dir}`] = { first, last: prev };
    return first;
  };
  const addBi = (x1, z1, x2, z2) => { addCorridor(x1, z1, x2, z2, BLOCK, false, false); addCorridor(x2, z2, x1, z1, BLOCK, false, true); };

  // Coherent neighborhood macro-grid (192m corridors with full runner flow)
  const entry = addCorridor(0, -.5, 0, -1, 4, false);
  // East-West avenues
  addBi(-1, -1, 0, -1); addBi(0, -1, 1, -1);
  addBi(-1, -2, 0, -2); addBi(0, -2, 1, -2);
  addBi(-1, -3, 0, -3); addBi(0, -3, 1, -3);
  addBi(-1, -4, 0, -4); addBi(0, -4, 1, -4);
  // North-South streets (central block 0,-3 -> 0,-4 is closed, forcing side routes)
  addBi(-1, -1, -1, -2); addBi(-1, -2, -1, -3); addBi(-1, -3, -1, -4);
  addBi(0, -1, 0, -2); addBi(0, -2, 0, -3);
  addBi(1, -1, 1, -2); addBi(1, -2, 1, -3); addBi(1, -3, 1, -4);
  // Final funnel to the Dead-End Alley
  addCorridor(0, -4, 0, -4.5, 4, true);

  for (const k in edgeMap) {
    const { last } = edgeMap[k];
    if (last.type === 'haven') continue;
    const sOut = edgeMap[`${last.gx},${last.gz},${last.dir}`];
    const lOut = edgeMap[`${last.gx},${last.gz},${(last.dir + 3) % 4}`];
    const rOut = edgeMap[`${last.gx},${last.gz},${(last.dir + 1) % 4}`];
    last.exits.straight = sOut ? sOut.first : null;
    last.exits.left = lOut ? lOut.first : null;
    last.exits.right = rOut ? rOut.first : null;
  }
  return entry;
}

function ensureGraphObs(seg) {
  if (!seg || seg.type === 'haven' || seg.hasObs) return;
  if (curCfg().editorLevel) { ensureEditorSegObs(seg); return; }
  seg.hasObs = true;
  spawnOnSeg(seg);
}

function spawnEditorEnemy(seg, s, lat, kind) {
  if (kind === 'bully') mkBully(seg, s, lat);
  else if (kind === 'monster') mkMonster(seg, s, lat);
  else if (kind === 'ghoul') mkGhoul(seg, s, lat);
  else if (kind === 'doc' || kind === 'tentdoc' || kind === 'nurse' || kind === 'infirmier') mkStaff(seg, s, lat, kind);
  else if (kind === 'car') mkCar(seg, s, lat);
  else if (kind === 'crate') mkCrate(seg, s, lat);
  else if (kind === 'barrier') mkFenceBar(seg, s, lat);
  else if (kind === 'clothesline') mkClothesline(seg, s);
  else if (kind === 'spider') mkSpider(seg, s, lat);
  else if (kind === 'snake') mkSnake(seg, s, lat);
  else if (kind === 'root') mkRoot(seg, s, lat);
  else if (kind === 'stone') mkStone(seg, s, lat);
  else if (kind === 'arch') mkArch(seg, s);
  else if (kind === 'dream_arch') mkDreamArch(seg, s);
  else if (kind === 'cloud') mkCloud(seg, s, lat);
}

function rebuildEditorProps() {
  const ed = curCfg().editorLevel;
  if (!ed) return;
  if (customMapGroup) { releaseTrackRoot(customMapGroup); customMapGroup = null; }
  customMapGroup = new THREE.Group();
  const propGroups = {};
  for (const p of (ed.props || [])) (propGroups[p.key] = propGroups[p.key] || []).push(p);
  const dummy = new THREE.Object3D(), subMat = new THREE.Matrix4(), instMat = new THREE.Matrix4();
  for (const key in propGroups) {
    const list = propGroups[key];
    // Procedural prop key (e.g. 'house' from scenery.js) using InstancedMesh for shared geometry
    if (key === 'house' && typeof mkHouse === 'function') {
      const proto = mkHouse();
      proto.updateMatrixWorld(true);
      const subMeshes = [];
      proto.traverse(o => { if (o.isMesh) subMeshes.push(o); });
      for (const sm of subMeshes) {
        const im = new THREE.InstancedMesh(sm.geometry, sm.material, list.length);
        subMat.copy(sm.matrixWorld);
        for (let i = 0; i < list.length; i++) {
          const p = list[i];
          dummy.position.set(p.x, p.y || 0, p.z);
          dummy.rotation.set(0, (p.rotY || 0) * Math.PI / 180, 0);
          dummy.scale.setScalar(p.scale || 1);
          dummy.updateMatrix();
          instMat.multiplyMatrices(dummy.matrix, subMat);
          im.setMatrixAt(i, instMat);
        }
        im.instanceMatrix.needsUpdate = true;
        customMapGroup.add(im);
      }
      continue;
    }
    const src = ASSETS[key];
    if (!src) continue;
    let hasSkin = false;
    const subMeshes = [];
    src.updateMatrixWorld(true);
    src.traverse(o => { if (o.isSkinnedMesh) hasSkin = true; else if (o.isMesh) subMeshes.push(o); });
    if (!hasSkin && list.length > 1 && subMeshes.length) {
      for (const sm of subMeshes) {
        const im = new THREE.InstancedMesh(sm.geometry, sm.material, list.length);
        subMat.copy(sm.matrixWorld);
        for (let i = 0; i < list.length; i++) {
          const p = list[i];
          dummy.position.set(p.x, p.y || 0, p.z);
          dummy.rotation.set(0, (p.rotY || 0) * Math.PI / 180, 0);
          dummy.scale.setScalar(p.scale || 1);
          dummy.updateMatrix();
          instMat.multiplyMatrices(dummy.matrix, subMat);
          im.setMatrixAt(i, instMat);
        }
        im.instanceMatrix.needsUpdate = true;
        customMapGroup.add(im);
      }
    } else {
      for (const p of list) {
        const m = cloneAsset(p.key, p.scale || 1);
        if (m) {
          m.position.set(p.x, p.y || 0, p.z);
          m.rotation.y = (p.rotY || 0) * Math.PI / 180;
          customMapGroup.add(m);
        }
      }
    }
  }
  scene.add(ownTrackRoot(customMapGroup));
}

function ensureEditorSegObs(seg) {
  const rnd = runRandom.obstacles;
  if (!seg || seg.type === 'haven' || seg.hasObs) return;
  seg.hasObs = true;
  for (const item of (seg.edEnemies || [])) {
    spawnEditorEnemy(seg, item.s, item.lat, item.kind);
  }
  // Also scatter collectible sigils along long editor segments
  const segLanes = (typeof LANE_LAYOUTS !== 'undefined' && LANE_LAYOUTS[seg.lanes || 3]) || LANES;
  for (let ss = 24; ss < seg.len - 18; ss += 48) {
    if (rnd() < .55) {
      const m = new THREE.Mesh(gRing, mSig), lat = segLanes[Math.floor(rnd() * segLanes.length)];
      const sm = seg.sample(ss);
      m.position.copy(sm.pos).addScaledVector(sm.right, lat).add(new THREE.Vector3(0, 1.15, 0));
      scene.add(m);
      sigs.push({ m, seg, s: ss, x: lat });
    }
  }
}

function buildJsonGraph(ed) {
  const nodeById = {};
  for (const n of (ed.nodes || [])) nodeById[n.id] = n;
  const outByNode = {};
  const allEdges = [];

  const mkDirSeg = (a, b, noMesh, isRev = false, edgeCfg = null, geo = null) => {
    const g = geo || (typeof sampleEdgeGeometry === 'function' ? sampleEdgeGeometry(null, a, b, 24) : null);
    const len = g ? g.len : Math.max(4, Math.hypot(b.x - a.x, b.z - a.z));
    const yaw = g ? g.startYaw : Math.atan2(-(b.x - a.x), -(b.z - a.z));
    const type = b.role === 'haven' ? 'haven' : 'graph';
    const seg = makeSeg(type, new THREE.Vector3(a.x, a.y || 0, a.z), yaw, {
      len,
      samples: g ? g.samples : null,
      noMesh,
      edgeCfg
    });
    seg.fromId = a.id; seg.toId = b.id; seg.isRev = isRev;
    seg.exits = {}; seg.queuedTurn = 0; seg.hasObs = false; seg.edEnemies = [];
    (outByNode[a.id] = outByNode[a.id] || []).push(seg);
    allEdges.push(seg);
    return seg;
  };

  const nodeStats = {};
  const recordNodeEdge = (nodeId, e) => {
    const st = (nodeStats[nodeId] = nodeStats[nodeId] || { count: 0, maxRoadW: 0, maxWalkW: 0, biome: null, texture: null });
    const lanes = e.lanes || 3;
    const roadW = (typeof LANE_ROAD_WIDTH !== 'undefined' && LANE_ROAD_WIDTH[lanes]) || 5.8;
    const walkW = (typeof LANE_WALK_WIDTH !== 'undefined' && LANE_WALK_WIDTH[lanes]) || 8.0;
    st.count++;
    if (roadW > st.maxRoadW) st.maxRoadW = roadW;
    if (walkW > st.maxWalkW) st.maxWalkW = walkW;
    if (!st.biome && e.biome) st.biome = e.biome;
    if (!st.texture && e.texture) st.texture = e.texture;
  };

  for (const e of (ed.edges || [])) {
    const a = nodeById[e.from], b = nodeById[e.to];
    if (!a || !b) continue;
    recordNodeEdge(a.id, e);
    recordNodeEdge(b.id, e);
    const edgeCfg = {
      biome: e.biome || null,
      texture: e.texture || null,
      lanes: e.lanes || 3,
      mods: e.mods ? { ...e.mods } : {}
    };
    const geo = typeof sampleEdgeGeometry === 'function' ? sampleEdgeGeometry(e, a, b, 24) : null;
    const sFwd = mkDirSeg(a, b, false, false, edgeCfg, geo);
    if (e.bi && a.role !== 'haven' && b.role !== 'haven' && a.role !== 'join' && b.role !== 'join') {
      const revGeo = (geo && typeof reverseSampledGeometry === 'function') ? reverseSampledGeometry(geo) : null;
      const sRev = mkDirSeg(b, a, true, true, edgeCfg, revGeo);
      sFwd.revSeg = sRev;
      sRev.revSeg = sFwd;
    }
  }

  // Round junction corner caps at every vertex connecting >= 2 edges (eliminates corner gaps on turns/forks)
  if (allEdges.length) {
    const capGroup = new THREE.Group();
    const fallbackBiome = resolveBiome(curCfg().biome, 0);
    for (const n of (ed.nodes || [])) {
      const st = nodeStats[n.id];
      if (!st || st.count < 2) continue;
      const effBiome = resolveBiome(st.biome || fallbackBiome, 0);
      const isUrb = effBiome === 'alley' || effBiome === 'street';
      const isWard = effBiome === 'ward' || effBiome === 'twisted' || effBiome === 'dream_jacob';
      const bMats = typeof getBiomeSurfaceMaterials === 'function'
        ? getBiomeSurfaceMaterials(effBiome)
        : { ground: mGround, trail: mTrail, wall: mWall };
      const roadMat = (st.texture && typeof getRoadTextureMaterial === 'function' && getRoadTextureMaterial(st.texture))
        || (isUrb ? mAsphalt : bMats.trail);
      const ny = n.y || 0;
      if (effBiome !== 'dream_clouds') {
        const walkCap = new THREE.Mesh(new THREE.CircleGeometry(st.maxWalkW * .5, 24), isUrb ? mSidewalk : bMats.ground);
        walkCap.rotation.x = -Math.PI / 2;
        walkCap.position.set(n.x, ny - .004, n.z);
        capGroup.add(walkCap);

        const roadCap = new THREE.Mesh(new THREE.CircleGeometry(st.maxRoadW * .5, 24), roadMat);
        roadCap.rotation.x = -Math.PI / 2;
        roadCap.position.set(n.x, ny + .018, n.z);
        capGroup.add(roadCap);
      }
      if (isWard) {
        const ceilCap = new THREE.Mesh(new THREE.CircleGeometry(st.maxWalkW * .5 + 1.3, 24), bMats.wall);
        ceilCap.rotation.x = Math.PI / 2;
        ceilCap.position.set(n.x, ny + 6.49, n.z);
        capGroup.add(ceilCap);
      }
    }
    allEdges[0].group.add(capGroup);
  }

  for (const seg of allEdges) {
    if (seg.type === 'haven') continue;
    const toNode = nodeById[seg.toId];
    const outs = (outByNode[seg.toId] || []).filter(o => o.toId !== seg.fromId);
    if (!outs.length) {
      seg.isIntersection = false;
      continue;
    }
    if (toNode && toNode.role === 'join') {
      // Join node: all incoming paths merge seamlessly into a single exit (no turn prompt / no hurt)
      const single = outs.find(o => !o.isRev) || outs[0];
      seg.exits.straight = single;
      seg.isIntersection = false;
      continue;
    }
    const ranked = outs.map(o => {
      let dy = o.startYaw - seg.endYaw;
      while (dy > Math.PI) dy -= Math.PI * 2;
      while (dy < -Math.PI) dy += Math.PI * 2;
      return { o, dy };
    }).sort((a, b) => b.dy - a.dy); // leftmost (+dy) first, rightmost (-dy) last

    if (ranked.length === 1) {
      const { o, dy } = ranked[0];
      if (Math.abs(dy) < .6) seg.exits.straight = o;
      else if (dy > 0) seg.exits.left = o;
      else seg.exits.right = o;
    } else if (ranked.length === 2) {
      const [a, b] = ranked;
      if (Math.abs(a.dy) < .35 && b.dy <= -.35) {
        seg.exits.straight = a.o;
        seg.exits.right = b.o;
      } else if (Math.abs(b.dy) < .35 && a.dy >= .35) {
        seg.exits.left = a.o;
        seg.exits.straight = b.o;
      } else {
        // Y-fork or T-junction: cleanly split into left & right choices
        seg.exits.left = a.o;
        seg.exits.right = b.o;
      }
    } else {
      seg.exits.left = ranked[0].o;
      seg.exits.straight = ranked[Math.floor(ranked.length / 2)].o;
      seg.exits.right = ranked[ranked.length - 1].o;
    }
    seg.isIntersection = (toNode && toNode.role === 'fork') ? ranked.length >= 2 : !!(seg.exits.left || seg.exits.right);
  }

  // Build editor props (and automatically rebuild once all GLBs finish loading)
  rebuildEditorProps();

  // Map each editor enemy to BOTH directions of its closest road polyline so curved roads project accurately
  for (const en of (ed.enemies || [])) {
    let bestSeg = null, bestS = 0, bestLat = 0, bestD = 1e9;
    for (const seg of allEdges) {
      if (seg.type === 'haven' || (seg.revSeg && seg.fromId > seg.toId)) continue;
      const segLanes = (typeof LANE_LAYOUTS !== 'undefined' && LANE_LAYOUTS[seg.lanes || 3]) || LANES;
      const maxLat = Math.max(0, ...segLanes);
      const spList = seg.samples;
      for (let k = 0; k < spList.length - 1; k++) {
        const p0 = spList[k], p1 = spList[k + 1];
        const segDx = p1.pos.x - p0.pos.x, segDz = p1.pos.z - p0.pos.z;
        const subLen = Math.hypot(segDx, segDz);
        if (subLen < 1e-4) continue;
        const ux = segDx / subLen, uz = segDz / subLen;
        const rx = -uz, rz = ux; // right vector matching rightVec(yaw)
        const ex = en.x - p0.pos.x, ez = en.z - p0.pos.z;
        const proj = Math.max(0, Math.min(subLen, ex * ux + ez * uz));
        const px = p0.pos.x + ux * proj, pz = p0.pos.z + uz * proj;
        const d = Math.hypot(en.x - px, en.z - pz);
        if (d < bestD) {
          const latRaw = ex * rx + ez * rz;
          const sFull = Math.max(4, Math.min(seg.len - 4, (p0.s || 0) + proj));
          bestD = d; bestSeg = seg; bestS = sFull;
          bestLat = Math.max(-maxLat, Math.min(maxLat, latRaw));
        }
      }
    }
    if (bestSeg) {
      bestSeg.edEnemies.push({ s: bestS, lat: bestLat, kind: en.kind });
      if (bestSeg.revSeg) {
        bestSeg.revSeg.edEnemies.push({ s: bestSeg.len - bestS, lat: -bestLat, kind: en.kind });
      }
    }
  }

  const startNode = (ed.nodes || []).find(n => n.role === 'start') || (ed.nodes || [])[0];
  const first = (startNode && outByNode[startNode.id] && outByNode[startNode.id][0]) || allEdges[0] || null;
  if (first) {
    ensureEditorSegObs(first);
    ensureEditorSegObs(first.exits && first.exits.straight);
    ensureEditorSegObs(first.exits && first.exits.left);
    ensureEditorSegObs(first.exits && first.exits.right);
  }
  return first;
}


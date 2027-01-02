// Procedural track orchestrator: segment selection, non-overlapping spawning, and track lifecycle
function nextSegType() {
  // Score distance can include ring rewards; only physical path distance can end a stage.
  if (nextSegDist >= GOAL || (curCfg().biome !== 'alley' && dist >= GOAL - 24)) return 'haven';
  const rawBiome = curCfg().biome, r = rnd('route');
  const biome = resolveBiome(rawBiome, nextSegDist);
  if (biome === 'woods' || biome === 'swamp' || biome === 'rural') {
    // Natural biomes: no sharp 90-degree corners; use smooth 90-degree bends and angled y-forks
    if (r < .22) return 'straight';
    if (r < .44) return 'curve';
    if (r < .64) return 'hill';
    if (r < .78) return 'smooth_turn';
    return 'yfork';
  } else if (biome === 'alley' || biome === 'street') {
    if (r < .26) return 'straight';
    if (r < .44) return 'turn';
    if (r < .66) return 'fork';
    if (r < .78) return 'curve';
    return 'sideexit';
  } else if (biome === 'ward' || biome === 'twisted') {
    if (r < .24) return 'straight';
    if (r < .40) return 'turn';
    if (r < .62) return 'fork';
    if (r < .78) return 'sideexit';
    if (biome === 'twisted' && r < .90) return 'curve';
    return 'stairs';
  } else if (biome === 'dream_clouds') {
    if (r < .50) return 'straight';
    if (r < .78) return 'curve';
    return 'hill';
  } else if (biome.startsWith('dream_')) {
    if (r < .25) return 'straight';
    if (r < .44) return 'curve';
    if (r < .60) return 'hill';
    if (r < .76) return 'stairs';
    if (r < .88) return 'yfork';
    return 'plaza';
  } else {
    // Courtyard: smooth bends + yfork/plaza (sharp 90-degree turns reserved for cities & madhouses)
    if (r < .26) return 'straight';
    if (r < .48) return 'curve';
    if (r < .64) return 'smooth_turn';
    if (r < .82) return 'yfork';
    return 'plaza';
  }
}

function alleyFinaleSpec(prev,nextDistance,goal) {
  if(nextDistance<goal-120 && !['alley_funnel_2','alley_funnel_1'].includes(prev.special))return null;
  const last=prev.special;
  if(last==='alley_funnel_1'&&nextDistance>=goal) return {type:'haven',opts:{lanes:1,special:'alley_deadend'}};
  if(last==='alley_funnel_1'||(last==='alley_funnel_2'&&nextDistance>=goal-48))
    return {type:'straight',opts:{lanes:1,special:'alley_funnel_1'}};
  return {type:'straight',opts:{lanes:2,special:'alley_funnel_2'}};
}
function spawnNextFrom(prev) {
  if (prev.type === 'haven') return null;
  nextSegDist = prev.trackStart + prev.len;
  const rawBiome = curCfg().biome;
  if (rawBiome === 'act4_finale' && typeof finalRun!=='undefined' && finalRun) return nextFinalPiece(prev,nextSegDist);
  if (rawBiome === 'dream_frost') return nextFrostSegment(prev, nextSegDist);
  const biome = resolveBiome(rawBiome, nextSegDist);
  const isUrban = biome === 'alley' || biome === 'street';
  const minClear = isUrban ? 24 : 16;
  const MAX_YAW = Math.PI * .66; // prevent 180-degree loop-backs while allowing rich side exits after curves/turns
  const ignore = new Set([prev, prev.parent]);
  if (prev.parent && prev.parent.parent) ignore.add(prev.parent.parent);
  if (prev.parent && prev.parent.branches) {
    for (const k in prev.parent.branches) ignore.add(prev.parent.branches[k]);
  }

  if (prev.type === 'turn' || prev.type === 'fork' || prev.type === 'yfork') {
    const ms = prev.type === 'yfork' ? 10 : 12, ang = prev.type === 'yfork' ? .68 : Math.PI / 2, off = prev.type === 'yfork' ? 2.5 : 4;
    const center = prev.sample(ms), rVec = rightVec(prev.startYaw);
    const mkBranch = dir => {
      const bPos = center.pos.clone().addScaledVector(rVec, -dir * off);
      const bYaw = normYaw(prev.startYaw + dir * ang);
      return makeSeg('straight', bPos, bYaw, { len: TL, isBranchStart: true, parent: prev, sinceJunc: 1, trackStart: prev.trackStart + ms });
    };
    if (prev.type === 'turn') {
      const b = mkBranch(prev.turnDir); nextSegDist += b.len;
      prev.branches = { [prev.turnDir]: b }; return b;
    } else {
      const bL = mkBranch(1), bR = mkBranch(-1);
      nextSegDist += TL;
      prev.branches = { '1': bL, '-1': bR }; return null;
    }
  }

  // Scripted thematic approach & transition zones for Chapters 1, 2, 3
  let forced = null;
  const opts = { parent: prev, trackStart: prev.trackStart + prev.len, sinceJunc: (prev.sinceJunc || 0) + 1 };
  if (rawBiome === 'city_to_woods' && sirensRoad(curCfg()) && !trackStartOffset && nextSegDist<=140) {
    // Two clear approaches at the school. The rest of the district is procedural.
    forced=nextSegDist===72?'sideexit':nextSegDist===140?'fork':'straight';
    if(forced==='sideexit')opts.sideDir=rnd('route')<.5?1:-1;
  } else if (rawBiome === 'alley') {
    // The three stages must appear in order on every branch, even after
    // score bonuses or a late approach. Never generate a bare haven here.
    const final=alleyFinaleSpec(prev,nextSegDist,GOAL);
    if(final){forced=final.type;Object.assign(opts,final.opts);}
  } else if (rawBiome === 'street') {
    if (nextSegDist >= GOAL) {
      forced = 'haven'; opts.special = 'school_entrance';
    } else if (nextSegDist >= GOAL - 48) {
      forced = 'straight'; opts.special = 'school_courtyard';
    } else if (nextSegDist >= GOAL - 72) {
      forced = 'straight'; opts.special = 'school_gate';
    }
  } else if (rawBiome === 'city_to_woods') {
    if (nextSegDist >= GOAL) {
      forced = 'haven'; opts.special = 'clearing';
    } else if (nextSegDist >= GOAL - 24) {
      forced = 'straight'; opts.special = 'clearing_entry';
    } else if (nextSegDist >= GOAL - 48) {
      forced = 'straight'; opts.denseWoods = true;
    } else if (nextSegDist >= 1952 && nextSegDist < 2000) {
      forced = 'straight'; opts.special = 'bridge';
    } else if (nextSegDist >= GOAL - 200) {
      opts.denseWoods = true;
    }
  }

  let tp = forced || nextSegType();
  const minSpacing = isUrban ? 2 : 1;
  const curY = normYaw(prev.endYaw);
  const isTurnLike = tp === 'turn' || tp === 'fork' || tp === 'yfork' || tp === 'sideexit' || tp === 'plaza' || tp === 'smooth_turn';

  // Enforce spacing between junctions so neighboring streets/paths never overlap on paper
  if (!forced && isTurnLike && (prev.sinceJunc || 0) < minSpacing) {
    tp = 'straight';
  }

  // Validate heading envelope & 2D spatial clearance before committing to any turn/branch/curve
  const canPlaceDir = (dir, ang, lenAhead = TL + 12) => {
    const ny = normYaw(curY + dir * ang);
    if (Math.abs(ny) > MAX_YAW) return false;
    const juncCenter = prev.endPos.clone().addScaledVector(fwdVec(curY), 10);
    const pStart = juncCenter.clone().addScaledVector(fwdVec(ny), 8);
    const pEnd = juncCenter.clone().addScaledVector(fwdVec(ny), lenAhead);
    return isPathClear2D(pStart, pEnd, ignore, minClear);
  };

  if (!forced) {
    if (tp === 'turn' || tp === 'sideexit' || tp === 'smooth_turn') {
      const pref = Math.abs(curY) > .35 ? -Math.sign(curY) : (rnd('route') < .5 ? 1 : -1);
      const ang = Math.PI / 2;
      let chosen = 0;
      if (canPlaceDir(pref, ang)) chosen = pref;
      else if (canPlaceDir(-pref, ang)) chosen = -pref;
      if (!chosen) tp = 'straight';
      else if (tp === 'turn' && !curCfg().freeRoam) { tp = 'curve'; opts.dYaw = chosen * Math.PI / 2; opts.len = 30; }
      else if (tp === 'turn') opts.turnDir = chosen;
      else if (tp === 'sideexit') opts.sideDir = chosen;
      else { tp = 'curve'; opts.dYaw = chosen * Math.PI / 2; opts.len = 30; }
    } else if (tp === 'fork' || tp === 'plaza') {
      const okL = canPlaceDir(1, Math.PI / 2), okR = canPlaceDir(-1, Math.PI / 2);
      if (!okL && !okR) tp = 'straight';
      else if (!okL || !okR) {
        // One side would loop back or overlap — preserve an alternative route as a side exit on the open side
        tp = 'sideexit';
        opts.sideDir = okL ? 1 : -1;
      }
    } else if (tp === 'yfork') {
      const okL = canPlaceDir(1, .68), okR = canPlaceDir(-1, .68);
      if (!okL && !okR) tp = 'straight';
      else if (!okL || !okR) {
        const d = okL ? 1 : -1;
        if (canPlaceDir(d, Math.PI / 2)) { tp = 'sideexit'; opts.sideDir = d; }
        else tp = 'straight';
      }
    } else if (tp === 'curve') {
      const pref = Math.abs(curY) > .35 ? -Math.sign(curY) : (rnd('route') < .5 ? -1 : 1);
      const mag = curCfg().freeRoam ? (.42 + rnd('route') * .48) : (.28 + rnd('route') * .22);
      if (curCfg().freeRoam) opts.len = 36;
      if (Math.abs(normYaw(curY + pref * mag)) <= MAX_YAW) opts.dYaw = pref * mag;
      else if (Math.abs(normYaw(curY - pref * mag)) <= MAX_YAW) opts.dYaw = -pref * mag;
      else tp = 'straight';
    } else if (tp === 'hill') {
      opts.hillH = curCfg().spiralGravity ? (rnd('route') < .5 ? -1 : 1) * (2.4 + rnd('route') * 1.1) : (rnd('route') < .5 ? -1 : 1) * (1.0 + rnd('route') * 1.1);
    } else if (tp === 'stairs') {
      opts.dy = -4.5;
    }
  }

  if (tp === 'turn' || tp === 'fork' || tp === 'yfork' || tp === 'sideexit' || tp === 'plaza' || (tp === 'curve' && Math.abs(opts.dYaw || 0) > 1.0)) {
    opts.sinceJunc = 0;
  }

  const s = makeSeg(tp, prev.endPos, prev.endYaw, opts);
  nextSegDist += s.len;
  if (tp === 'sideexit' || tp === 'plaza') {
    const center = s.sample(tp === 'plaza' ? 11 : 10), rVec = rightVec(s.startYaw), off = tp === 'plaza' ? 9 : 4;
    s.branches = {};
    const dirs = tp === 'plaza' ? [1, -1] : [s.sideDir];
    for (const d of dirs) {
      const bPos = center.pos.clone().addScaledVector(rVec, -d * off);
      s.branches[String(d)] = makeSeg('straight', bPos, normYaw(s.startYaw + d * Math.PI / 2), { len: TL, isBranchStart: true, parent: s, sinceJunc: 1, trackStart: s.trackStart + s.len * .58 });
    }
  }
  if (tp === 'haven') havenSpawned = true;
  if (nextSegDist - trackStartOffset > 40) spawnOnSeg(s);
  return s;
}

function ensureTrackAhead() {
  if (!curSeg) return;
  let tail = curSeg, hops = 0;
  // Walk the active path itself (never rely solely on global havenSpawned, which can belong to a discarded branch!)
  while (hops < 8 && tail.type !== 'haven') {
    if(tail.finalFork&&!tail.finalFork.done)break;
    if(tail.frostFork && !tail.chosen)break;
    if (tail.type === 'turn') {
      if (!tail.branches) spawnNextFrom(tail);
      if (!tail.branches || !tail.branches[tail.turnDir]) break;
      tail = tail.branches[tail.turnDir]; hops++; continue;
    }
    if (tail.type === 'fork' || tail.type === 'yfork') {
      if (!tail.branches) spawnNextFrom(tail);
      break;
    }
    if (tail.next && !tail.next.deadStub) { tail = tail.next; hops++; continue; }
    const n = spawnNextFrom(tail);
    if (!n) break;
    tail.next = n; tail = n; hops++;
  }
}

let customMapGroup = null;
let trackEpoch = 0;
let trackStartOffset = 0;

function removeTrackEntitiesFor(seg) {
  for (const entries of [obs, sigs]) {
    for (let i = entries.length - 1; i >= 0; i--) {
      if (entries[i].seg === seg) {
        releaseTrackRoot(entries[i].m);
        entries.splice(i, 1);
      }
    }
  }
  seg.hasObs = false;
}

function resetGraphSpawnIfEmpty(seg) {
  if (!obs.some(o => o.seg === seg) && !sigs.some(s => s.seg === seg)) seg.hasObs = false;
}

function retireTrackSegment(seg) {
  removeTrackEntitiesFor(seg);
  releaseTrackRoot(seg.group);
  const idx = segs.indexOf(seg);
  if (idx >= 0) segs.splice(idx, 1);
  // Break references to retired geometry, including successor.parent chains.
  for (const other of segs) {
    if (other.parent === seg) other.parent = null;
    if (other.next === seg) other.next = null;
    if (other.branches) for (const key of Object.keys(other.branches)) {
      if (other.branches[key] === seg) delete other.branches[key];
    }
  }
  seg.parent = null;
  seg.next = null;
  seg.branches = null;
  seg.deadStub = true;
  for (let i = traversedTrack.length - 1; i >= 0; i--) {
    if (traversedTrack[i].seg === seg) traversedTrack.splice(i, 1);
  }
}

function pruneTrackSegments(maxKeep) {
  // Authored graphs can loop and are kept intact; only their dynamic actors expire.
  if (curCfg().graphMap || curCfg().editorLevel) return;
  while (segs.length > maxKeep && !segs.slice(0, 3).includes(curSeg)) retireTrackSegment(segs[0]);
}

function clearTrack() {
  if(typeof clearFinalRoad==='function')clearFinalRoad();
  ++trackEpoch;
  if (customMapGroup) { releaseTrackRoot(customMapGroup); customMapGroup = null; }
  for (const s of segs) releaseTrackRoot(s.group); segs.length = 0;
  for (const o of obs) releaseTrackRoot(o.m); obs.length = 0;
  for (const s of sigs) releaseTrackRoot(s.m); sigs.length = 0;
  traversedTrack.length = 0;
  curSeg = null; segS = 0; nextSegDist = 0; trackStartOffset = 0; havenSpawned = false;
  if (typeof _lastObsSpawnDist !== 'undefined') _lastObsSpawnDist = -999;
  if (typeof _centerSafeStreak !== 'undefined') _centerSafeStreak = 0;
}

function initTrack(startDist = 0) {
  clearTrack();
  if (curCfg().editorLevel) {
    curSeg = buildJsonGraph(curCfg().editorLevel);
    if (curSeg) { segS = Math.min(12, curSeg.len * .25); curYaw = curSeg.startYaw; camYaw = curYaw; }
    return;
  }
  if (curCfg().customMapUrl && THREE.GLTFLoader) {
    const loader = new THREE.GLTFLoader();
    if (THREE.DRACOLoader) {
      const draco = new THREE.DRACOLoader();
      draco.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.4.1/');
      loader.setDRACOLoader(draco);
    }
    const epoch = trackEpoch;
    const mapUrl = curCfg().customMapUrl + '?t=' + Date.now();
    loader.load(mapUrl, gltf => {
      if (epoch !== trackEpoch) { discardUnattachedTrackRoot(gltf.scene); return; }
      if (customMapGroup) releaseTrackRoot(customMapGroup);
      customMapGroup = ownTrackRoot(gltf.scene);
      scene.add(customMapGroup);
    });
  }
  if (curCfg().graphMap) {
    curSeg = buildAlleyGraph();
    segS = 12; curYaw = 0; camYaw = 0;
    ensureGraphObs(curSeg.exits.straight);
    ensureGraphObs(curSeg.exits.left);
    ensureGraphObs(curSeg.exits.right);
    return;
  }
  trackStartOffset = Math.max(0, Math.min(GOAL - TL, Number(startDist) || 0));
  if (curCfg().id === 'act4_finale' && !curCfg().editorLevel) return initFinalRoad(trackStartOffset);
  if (curCfg().biome === 'dream_frost') return initFrostTrack(trackStartOffset);
  nextSegDist = trackStartOffset;
  const startOpts = { len: TL, sinceJunc: 2, trackStart: trackStartOffset };
  if (!trackStartOffset && curCfg().biome === 'city_to_woods') startOpts.special = 'school_start';
  if(startOpts.special && sirensRoad(curCfg()))startOpts.len=48;
  curSeg = makeSeg('straight', new THREE.Vector3(0, 0, 12), 0, startOpts);
  nextSegDist = trackStartOffset + curSeg.len; segS = 12; curYaw = 0; camYaw = 0;
  ensureTrackAhead();
}


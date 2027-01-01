// Procedural & GLB scenery builders for each biome

function scenery(k) {
  const rnd = runRandom.scenery;
  if (k === 0) { const m = pickAsset(['tree_dead', 'tree_bare', 'tree_pine', 'tree_lpine', 'tree_plane', 'tree_shade', 'tree_oak_a', 'tree_oak_b']); if (m) return m; }
  if (k === 5) { const m = pickAsset(['bush_weeds', 'bush_reeds']); if (m) return m; }
  if (k === 6) { const m = cloneAsset('bench_log'); if (m) return m; }
  if (k === 7) { const m = pickAsset(['rock_boulder', 'rock_concrete']); if (m) return m; }
  if (k === 9) { const m = pickAsset(['lamp_01', 'lamp_deco']); if (m) return m; }
  const g = new THREE.Group();
  if (k === 0) {
    const a = new THREE.Mesh(gTrunk, mBark); a.position.y = 3; g.add(a);
    for (let i = 0; i < 8; i++) {
      const b = new THREE.Mesh(gBranch, mBark);
      b.position.y = 2.2 + i * .55; b.rotation.set(0, i * 1.7, .8 + rnd() * .7); b.translateY(1.1); g.add(b);
    }
  } else if (k === 1) {
    const a = new THREE.Mesh(gMono, mStone); a.position.y = 2.5; a.rotation.z = (rnd() - .5) * .25; g.add(a);
  } else if (k === 2) {
    const a = new THREE.Mesh(gSpire, mBone); a.position.y = 3.5; a.rotation.x = (rnd() - .5) * .3; g.add(a);
  } else if (k === 4) {
    for (let i = 0; i < 5; i++) {
      const h = .35 + rnd() * .75, x = (rnd() - .5) * 1.4, z = (rnd() - .5) * 1.4;
      const st = new THREE.Mesh(gStalk, mBone); st.scale.y = h; st.position.set(x, h / 2, z);
      const cp = new THREE.Mesh(gSph, mSig); cp.scale.set(.28 + rnd() * .22, .14, .28 + rnd() * .22); cp.position.set(x, h, z);
      g.add(st, cp);
    }
  } else if (k === 5) {
    for (let i = 0; i < 9; i++) {
      const c = new THREE.Mesh(gFrond, mFoliage), a = i / 9 * 6.28;
      c.position.set(Math.cos(a) * .35, .5, Math.sin(a) * .35);
      c.rotation.set(Math.sin(a) * .75, 0, -Math.cos(a) * .75); g.add(c);
    }
  } else if (k === 6) {
    const l = new THREE.Mesh(gLog, mBark); l.rotation.z = Math.PI / 2; l.position.y = .35; g.add(l);
    for (const s of [-.8, .9]) {
      const b = new THREE.Mesh(gBranch, mBark); b.position.set(s, .7, 0); b.rotation.z = (rnd() - .5) * 1.2; g.add(b);
    }
  } else if (k === 7) {
    for (let i = 0; i < 4; i++) {
      const r = new THREE.Mesh(gSph, mStone);
      r.position.set((rnd() - .5) * .9, .35 + rnd() * .4, (rnd() - .5) * .7);
      r.scale.set(.45 + rnd() * .55, .3 + rnd() * .45, .4 + rnd() * .5); g.add(r);
    }
  } else if (k === 8) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(.75, 1.4, .22), mStone);
    s.position.y = .7; s.rotation.z = (rnd() - .5) * .28;
    const c = new THREE.Mesh(new THREE.BoxGeometry(.45, .08, .25), mBone); c.position.set(0, .85, 0); s.add(c); g.add(s);
  } else if (k === 9) {
    const p = new THREE.Mesh(gPost, mBark); p.position.y = 1.1;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(.6, .09, .09), mBark); arm.position.set(.25, 2.05, 0);
    const lan = new THREE.Mesh(new THREE.BoxGeometry(.22, .32, .22), mAmber); lan.position.set(.48, 1.8, 0);
    g.add(p, arm, lan);
  } else if (k === 10) {
    for (const sx of [-1.1, 1.1]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(.08, .1, 1.3, 5), mBark);
      p.position.set(sx, .65, 0); p.rotation.z = (rnd() - .5) * .18; g.add(p);
    }
    for (const sy of [.45, .95]) {
      const r = new THREE.Mesh(gFence, mBark); r.position.y = sy; r.rotation.z = (rnd() - .5) * .08; g.add(r);
    }
  } else if (k === 11) {
    for (const sx of [-.8, .8]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(.55, 3.2, .55), mStone);
      p.position.set(sx, 1.6, 0); p.rotation.z = (rnd() - .5) * .1; g.add(p);
    }
    const top = new THREE.Mesh(new THREE.BoxGeometry(2.3, .45, .6), mStone); top.position.y = 3.2; g.add(top);
  } else {
    const y = 2 + rnd() * 5;
    for (const s of [-.35, .35]) {
      const e = new THREE.Mesh(gEye, mEye); e.position.set(s, y, 0); e.scale.setScalar(1.6); g.add(e);
    }
  }
  return g;
}

const _gChainLink = new THREE.TorusGeometry(.075, .022, 5, 10);
const _gHookCurve = new THREE.TorusGeometry(.24, .042, 6, 12, Math.PI * 1.25);
const _gHookTip = new THREE.ConeGeometry(.048, .26, 5);
const _gHookBarb = new THREE.ConeGeometry(.032, .16, 4);

// Hellraiser-style rusted iron torture hook suspended by interlocking chains from the ceiling (y = 6.5)
function buildChainHookMesh(tipY = 2.6, withTwinBarb = false) {
  const g = new THREE.Group();
  const rust = typeof mRustHook !== 'undefined' ? mRustHook : mMetal;
  const chMat = typeof mChainIron !== 'undefined' ? mChainIron : mMetal;
  const ceilY = 6.5;

  // Ceiling bolt plate & anchor ring
  const plate = new THREE.Mesh(new THREE.BoxGeometry(.36, .08, .36), chMat);
  plate.position.y = ceilY - .04;
  const anchor = new THREE.Mesh(_gChainLink, chMat);
  anchor.position.y = ceilY - .14;
  g.add(plate, anchor);

  // Interlocking rusted chain links descending from ceiling to hook swivel
  const shackleY = tipY + .72;
  let linkIdx = 0;
  for (let y = ceilY - .26; y >= shackleY; y -= .145) {
    const lk = new THREE.Mesh(_gChainLink, linkIdx % 3 === 0 ? rust : chMat);
    lk.position.y = y;
    lk.scale.set(.78, 1.18, .78);
    if (linkIdx % 2 === 1) lk.rotation.y = Math.PI / 2;
    g.add(lk);
    linkIdx++;
  }

  // Heavy forged swivel shackle + hook shank
  const swivel = new THREE.Mesh(new THREE.CylinderGeometry(.065, .055, .18, 6), rust);
  swivel.position.y = shackleY - .08;
  const shank = new THREE.Mesh(new THREE.CylinderGeometry(.044, .044, .38, 6), rust);
  shank.position.y = shackleY - .34;
  g.add(swivel, shank);

  // Curved J-hook body with razor tip, backward torture barb & dried blood stain
  const curve = new THREE.Mesh(_gHookCurve, rust);
  curve.position.set(.21, shackleY - .54, 0);
  curve.rotation.z = Math.PI * .92;
  g.add(curve);

  const tip = new THREE.Mesh(_gHookTip, mBlood);
  tip.position.set(.44, shackleY - .44, 0);
  tip.rotation.z = -.24;
  g.add(tip);

  const barb = new THREE.Mesh(_gHookBarb, mBlood);
  barb.position.set(.38, shackleY - .54, 0);
  barb.rotation.z = 2.45;
  g.add(barb);

  if (withTwinBarb) {
    // Cruel opposite-facing secondary hook (for deeper Twisted Wing madhouse corridors)
    const curve2 = new THREE.Mesh(_gHookCurve, rust);
    curve2.scale.setScalar(.74);
    curve2.position.set(-.16, shackleY - .48, 0);
    curve2.rotation.y = Math.PI;
    curve2.rotation.z = Math.PI * .92;
    const tip2 = new THREE.Mesh(_gHookTip, mBlood);
    tip2.scale.setScalar(.74);
    tip2.position.set(-.33, shackleY - .40, 0);
    tip2.rotation.z = .24;
    g.add(curve2, tip2);
  }

  return g;
}

function ward(k) {
  const rnd = runRandom.scenery;
  const g = new THREE.Group();
  if (k === 0) {
    const d = new THREE.Mesh(new THREE.BoxGeometry(1.7, 3.2, .2), mDoor); d.position.y = 1.6; g.add(d);
    const w = new THREE.Mesh(new THREE.BoxGeometry(.5, .6, .05), mBlack); w.position.set(0, 2.4, .11); g.add(w);
    if (rnd() < .65) for (const s of [-.12, .12]) {
      const e = new THREE.Mesh(gEye, mEye); e.position.set(s, 2.4, .15); e.scale.setScalar(1.3); g.add(e);
    }
    for (const s of [-.15, 0, .15]) {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(.015, .015, .6, 4), mStone); b.position.set(s, 2.4, .2); g.add(b);
    }
  } else if (k === 1) {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(.02, .02, 1.2, 4), mStone); c.position.y = 5.9;
    const b = new THREE.Mesh(new THREE.SphereGeometry(.22, 8, 6), mSig); b.position.y = 5.2; g.add(c, b);
  } else if (k === 2) {
    if (rnd() < .72) return buildChainHookMesh(2.75 + rnd() * .6, rnd() < .4);
    const c = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, 3.5, 5), mStone); c.position.y = 4.75;
    const r = new THREE.Mesh(new THREE.TorusGeometry(.25, .05, 5, 10), mStone); r.position.y = 2.9; g.add(c, r);
  } else if (k === 3) {
    const fr = new THREE.Mesh(new THREE.BoxGeometry(1.8, .12, .9), mMetal); fr.position.y = .7;
    const mat = new THREE.Mesh(new THREE.BoxGeometry(1.65, .18, .8), mCoat); mat.position.y = .85; g.add(fr, mat);
    for (const sx of [-.8, .8]) for (const sz of [-.35, .35]) {
      const lg = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, .7, 4), mMetal); lg.position.set(sx, .35, sz); g.add(lg);
    }
    g.rotation.z = rnd() < .5 ? 0 : .35;
  } else if (k === 4) {
    const m = cloneAsset('wheelchair'); if (m) return m;
    const st = new THREE.Mesh(new THREE.BoxGeometry(.65, .08, .65), mCoat); st.position.y = .55;
    const bk = new THREE.Mesh(new THREE.BoxGeometry(.65, .7, .08), mCoat); bk.position.set(0, .9, -.3); g.add(st, bk);
    for (const sx of [-.38, .38]) {
      const wh = new THREE.Mesh(new THREE.TorusGeometry(.32, .04, 5, 12), mMetal);
      wh.rotation.y = Math.PI / 2; wh.position.set(sx, .36, 0); g.add(wh);
    }
  } else if (k === 5) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(.025, .025, 1.8, 5), mMetal); pole.position.y = .9;
    const bag = new THREE.Mesh(new THREE.BoxGeometry(.2, .28, .08), mSig); bag.position.set(.15, 1.6, 0);
    const bs = new THREE.Mesh(new THREE.CylinderGeometry(.25, .25, .06, 6), mMetal); bs.position.y = .03; g.add(pole, bag, bs);
  } else if (k === 6) {
    const cab = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.7, .45), mMetal); cab.position.y = .85;
    const gl = new THREE.Mesh(new THREE.BoxGeometry(.85, .8, .05), mBlack); gl.position.set(0, 1.2, .24); g.add(cab, gl);
  } else if (k === 7) {
    const pp = new THREE.Mesh(new THREE.CylinderGeometry(.09, .09, TL, 6), mMetal);
    pp.rotation.x = Math.PI / 2; pp.position.y = 6.15; g.add(pp);
  } else {
    const y = 1 + rnd() * 4;
    for (const s of [-.3, .3]) {
      const e = new THREE.Mesh(gEye, mEye); e.position.set(s, y, .1); e.scale.setScalar(1.8); g.add(e);
    }
  }
  return g;
}

function yardProp(k, style) {
  const rnd = runRandom.scenery;
  const g = new THREE.Group();
  if (k === 0) {
    const st = style || ['drystone', 'metal', 'drystone_col', 'plaster_half'][Math.floor(rnd() * 4)];
    const keyMap = {
      drystone: 'fence_drystone',
      drystone_col: 'fence_drystone_col',
      metal: 'fence_metal',
      metal_gate: 'fence_metal_gate',
      plaster_half: 'fence_plaster_half'
    };
    const m = cloneAsset(keyMap[st] || 'fence_drystone');
    if (m) {
      if (st === 'drystone_col') m.scale.set(1.3, 1.3, 1.3);
      return m;
    }
    for (const sx of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(.32, 2.2, .32), mStone); p.position.set(sx, 1.1, 0); g.add(p);
    }
    for (let x = -.8; x <= .8; x += .35) {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, 1.9, 5), mMetal); b.position.set(x, .95, 0); g.add(b);
    }
    const bar = new THREE.Mesh(new THREE.BoxGeometry(2, .08, .08), mMetal); bar.position.y = 1.7; g.add(bar);
  } else if (k === 1) {
    const m = pickAsset(['lamp_deco', 'lamp_real', 'lamp_01']);
    if (m) {
      const blb = new THREE.Mesh(new THREE.SphereGeometry(.18, 8, 6), mAmber); blb.position.set(0, 4.0, 0);
      const halo = new THREE.Mesh(new THREE.SphereGeometry(.42, 8, 6), new THREE.MeshBasicMaterial({ color: 0xe8a850, transparent: true, opacity: .22 }));
      halo.position.set(0, 4.0, 0);
      m.add(blb, halo);
      return m;
    }
    const p = new THREE.Mesh(new THREE.CylinderGeometry(.07, .11, 4.2, 6), mMetal); p.position.y = 2.1;
    const hd = new THREE.Mesh(new THREE.BoxGeometry(.5, .22, .35), mMetal); hd.position.set(.2, 4.15, 0);
    const blb = new THREE.Mesh(new THREE.SphereGeometry(.16, 8, 6), mAmber); blb.position.set(.2, 3.95, 0);
    g.add(p, hd, blb);
  } else if (k === 2) {
    const m = cloneAsset('bench_log'); if (m) return m;
    const st = new THREE.Mesh(new THREE.BoxGeometry(1.9, .12, .6), mStone); st.position.y = .5;
    for (const sx of [-.7, .7]) {
      const l = new THREE.Mesh(new THREE.BoxGeometry(.2, .5, .5), mStone); l.position.set(sx, .25, 0); g.add(l);
    }
    g.add(st);
  } else if (k === 3) {
    const r = rnd();
    if (r < .55) { const m = cloneAsset('wheelchair'); if (m) return m; }
    if (r < .82) return ward(3); // overturned asylum bed
    // Weathered gothic stone plinth / memorial
    const bs = new THREE.Mesh(new THREE.BoxGeometry(1.1, .5, 1.1), mStone); bs.position.y = .25;
    const col = new THREE.Mesh(new THREE.BoxGeometry(.65, 1.8, .65), mStone); col.position.y = 1.4;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(.55, .7, 4), mBone); cap.position.y = 2.65; cap.rotation.y = Math.PI / 4;
    g.add(bs, col, cap);
  } else if (k === 4) {
    const m = pickAsset(['tree_cypress', 'tree_rcypress', 'tree_dead', 'tree_bare', 'tree_birch', 'tree_eucalyptus', 'rock_boulder', 'rock_concrete', 'yard_rock1', 'yard_rock3', 'yard_rockb1']);
    if (m) return m;
    return scenery(rnd() < .5 ? 0 : 7);
  } else if (k === 5) {
    const m = pickAsset(['bld_brick', 'bld_brick_alt', 'bld_concrete', 'bld_lbrick', 'bld_concrete_alt']);
    if (m) return m;
    const w = new THREE.Mesh(new THREE.BoxGeometry(5, 6, 1.2), mWall); w.position.y = 3;
    for (let wx = -1.5; wx <= 1.5; wx += 1.5) {
      const wn = new THREE.Mesh(new THREE.BoxGeometry(.7, 1.3, .1), mBlack); wn.position.set(wx, 3.5, .62); w.add(wn);
    }
    g.add(w);
  } else if (k === 6) {
    const m = pickAsset(['yard_clover', 'yard_senacio', 'bush_weeds']);
    if (m) return m;
    return scenery(5);
  } else {
    // Gothic plaza monument / ruined fountain
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.2, .45, 10), mStone); rim.position.y = .22;
    const ped = new THREE.Mesh(new THREE.BoxGeometry(.95, 2.1, .95), mStone); ped.position.y = 1.4;
    const urn = new THREE.Mesh(new THREE.SphereGeometry(.42, 8, 6), mBone); urn.position.y = 2.75;
    g.add(rim, ped, urn);
  }
  return g;
}

// Chapter 1: Nighttime back-alleys / neighborhood fences / streetlamps
function alleyProp(k, style) {
  const rnd = runRandom.scenery;
  const g = new THREE.Group();
  if (k === 0) {
    // Streetlamp
    const m = pickAsset(['lamp_real', 'lamp_01', 'lamp_deco']);
    if (m) {
      const blb = new THREE.Mesh(new THREE.SphereGeometry(.18, 8, 6), mAmber);
      blb.position.set(0, 4.05, 0);
      m.add(blb);
      return m;
    }
    const p = new THREE.Mesh(new THREE.CylinderGeometry(.07, .1, 4.2, 6), mMetal); p.position.y = 2.1;
    const blb = new THREE.Mesh(new THREE.SphereGeometry(.18, 8, 6), mAmber); blb.position.set(.2, 4.0, 0);
    g.add(p, blb);
  } else if (k === 1) {
    // Varied residential & back-alley fences, low walls, and tall walls
    const st = style || ['picket', 'wood', 'brick_low', 'brick_tall', 'plaster_half', 'plaster_tall', 'metal', 'drystone', 'plackard'][Math.floor(rnd() * 9)];
    const keyMap = {
      picket: rnd() < .18 ? 'fence_picket_gate' : 'fence_picket',
      wood: rnd() < .35 ? 'fence_wood_broken' : 'fence_wood',
      brick_low: 'fence_brick_low',
      brick_tall: 'fence_brick',
      plaster_half: 'fence_plaster_half',
      plaster_tall: 'fence_plaster',
      metal: rnd() < .2 ? 'fence_metal_gate' : 'fence_metal',
      drystone: 'fence_drystone',
      plackard: rnd() < .35 ? 'fence_plackard_broken' : 'fence_plackard'
    };
    const m = cloneAsset(keyMap[st]);
    if (m) {
      if (st === 'brick_low') m.scale.x *= 1.85;
      else if (st === 'picket' || st === 'plaster_half') m.scale.x *= 1.25;
      return m;
    }
    // Distinct procedural fallbacks matching each fence/wall type
    if (st === 'brick_tall' || st === 'plaster_tall' || st === 'plackard') {
      const mat = st === 'brick_tall' ? (typeof mBrickWall !== 'undefined' ? mBrickWall : mBrick) : mWall;
      const w = new THREE.Mesh(new THREE.BoxGeometry(3.6, 2.35, .28), mat); w.position.y = 1.18;
      const cap = new THREE.Mesh(new THREE.BoxGeometry(3.7, .14, .34), mStone); cap.position.y = 2.4;
      g.add(w, cap);
    } else if (st === 'brick_low' || st === 'drystone' || st === 'plaster_half') {
      const w = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.05, .36), st === 'brick_low' ? mBrick : mStone); w.position.y = .53;
      g.add(w);
      if (st === 'plaster_half') {
        for (let x = -1.4; x <= 1.4; x += .4) {
          const b = new THREE.Mesh(new THREE.CylinderGeometry(.025, .025, .8, 4), mMetal); b.position.set(x, 1.4, 0); g.add(b);
        }
      }
    } else if (st === 'picket') {
      for (const sx of [-1.4, 1.4]) {
        const p = new THREE.Mesh(new THREE.BoxGeometry(.14, 1.25, .14), mCoat); p.position.set(sx, .625, 0); g.add(p);
      }
      for (let x = -1.2; x <= 1.2; x += .3) {
        const pk = new THREE.Mesh(new THREE.BoxGeometry(.12, 1.1, .06), mCoat); pk.position.set(x, .55, 0); g.add(pk);
      }
      const rail = new THREE.Mesh(new THREE.BoxGeometry(3.0, .1, .08), mCoat); rail.position.y = .8; g.add(rail);
    } else {
      for (const sx of [-1.2, 1.2]) {
        const p = new THREE.Mesh(new THREE.BoxGeometry(.14, 2.0, .14), mBark); p.position.set(sx, 1.0, 0); g.add(p);
      }
      for (const sy of [.55, 1.15, 1.75]) {
        const r = new THREE.Mesh(new THREE.BoxGeometry(2.6, .16, .08), mBark); r.position.y = sy; g.add(r);
      }
    }
  } else if (k === 2) {
    if (rnd() < .45) return mkHouse();
    const m = pickAsset(['bld_brick', 'bld_brick_alt', 'bld_lbrick', 'bld_lshape', 'bld_stripes', 'bld_concrete', 'bld_concrete_alt', 'bld_large', 'bld_hangar']);
    if (m) return m;
    return mkHouse();
  } else if (k === 3) {
    const m = pickAsset(['urban_trashcan', 'urban_dumpster']);
    if (m) return m;
    // Dumpster fallback
    const d = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.25, 1.1), mScrub); d.position.y = .625; g.add(d);
    const lid = new THREE.Mesh(new THREE.BoxGeometry(1.8, .12, 1.18), mBlack); lid.position.y = 1.28; g.add(lid);
  } else if (k === 4) {
    const m = pickAsset(['tree_bare', 'tree_dead', 'tree_plane', 'tree_oak_a', 'tree_oak_b']); if (m) return m;
    return scenery(0);
  } else if (k === 5) {
    const m = cloneAsset('bench_log'); if (m) return m;
    const b = new THREE.Mesh(new THREE.BoxGeometry(1.6, .5, .6), mBark); b.position.y = .25; g.add(b);
  } else {
    const m = cloneAsset('urban_busstop'); if (m) return m;
    return alleyProp(1);
  }
  return g;
}

function mkHouse() {
  const rnd = runRandom.scenery;
  const g = new THREE.Group();
  const wallMats = [
    typeof mStucco !== 'undefined' ? mStucco : mBone,
    typeof mBrickWall !== 'undefined' ? mBrickWall : mBrick,
    typeof mWoodPainted !== 'undefined' ? mWoodPainted : mCoat,
    mStone
  ];
  const roofMats = [typeof mRoofTile !== 'undefined' ? mRoofTile : mBark, mBlack, mWall];
  const wm = wallMats[Math.floor(rnd() * wallMats.length)];
  const rm = roofMats[Math.floor(rnd() * roofMats.length)];
  const w = 5.4 + rnd() * 1.4, h = 3.2 + rnd() * 1.1, d = 5.2 + rnd() * 1.4;
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wm); body.position.y = h / 2;
  const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * .76, 2.2, 4), rm);
  roof.position.y = h + 1.1; roof.rotation.y = Math.PI / 4;
  const chim = new THREE.Mesh(new THREE.BoxGeometry(.55, 1.4, .55), typeof mBrickWall !== 'undefined' ? mBrickWall : mBrick);
  chim.position.set(w * .25, h + 1.4, -d * .18);
  const door = new THREE.Mesh(new THREE.BoxGeometry(.95, 2.0, .14), mDoor);
  door.position.set(0, 1.0, d / 2 + .04);
  const porch = new THREE.Mesh(new THREE.BoxGeometry(2.0, .18, 1.1), rm);
  porch.position.set(0, 2.15, d / 2 + .5);
  g.add(body, roof, chim, door, porch);
  const lit = rnd() < .32;
  const winMat = lit ? mAmber : mBlack;
  for (const wx of [-w * .28, w * .28]) {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.06, 1.1, .1), mBone);
    frame.position.set(wx, h * .55, d / 2 + .02);
    const win = new THREE.Mesh(new THREE.BoxGeometry(.86, .9, .14), winMat);
    win.position.set(wx, h * .55, d / 2 + .04);
    g.add(frame, win);
  }
  g.userData.assetKey = 'house';
  return g;
}

// Act II Dreamscapes (Jacob's Ladder / Shutter Island / Sandman / Alice / Inception)
function dreamProp(k, mode) {
  const rnd = runRandom.scenery;
  const g = new THREE.Group();
  if (mode === 'dream_clouds' || (mode === 'dream_cracks' && k < 3)) {
    if (k === 0) {
      // Soft cloud cluster
      for (let i = 0; i < 4; i++) {
        const c = new THREE.Mesh(gSph, mBone);
        c.position.set((rnd() - .5) * 2.2, 1.5 + rnd() * 2.5, (rnd() - .5) * 1.4);
        c.scale.set(1.2 + rnd() * 1.1, .65 + rnd() * .4, 1.0 + rnd() * .8);
        g.add(c);
      }
    } else if (k === 1) {
      // Floating classical arch with clear stone base/trim
      for (const sx of [-1.2, 1.2]) {
        const p = new THREE.Mesh(new THREE.BoxGeometry(.5, 4.5, .5), mBone); p.position.set(sx, 2.25, 0);
        const bs = new THREE.Mesh(new THREE.BoxGeometry(.75, .4, .75), mStone); bs.position.set(sx, .2, 0);
        g.add(p, bs);
      }
      const top = new THREE.Mesh(new THREE.BoxGeometry(3.2, .55, .6), mStone); top.position.y = 4.6; g.add(top);
    } else {
      // Oversized Alice-inspired dream mushroom with contrasting cap
      const st = new THREE.Mesh(new THREE.CylinderGeometry(.18, .28, 2.4, 7), mBone); st.position.y = 1.2;
      const cp = new THREE.Mesh(gSph, mSig); cp.scale.set(1.4, .55, 1.4); cp.position.y = 2.4;
      const rim = new THREE.Mesh(new THREE.TorusGeometry(1.1, .08, 5, 12), mStone); rim.rotation.x = Math.PI / 2; rim.position.y = 2.25;
      g.add(st, cp, rim);
    }
  } else if (k === 0) {
    // Floating barred doorway in open mist
    const fr = new THREE.Mesh(new THREE.BoxGeometry(2.0, 3.6, .28), mDoor); fr.position.y = 2.1; g.add(fr);
    for (const bx of [-.4, 0, .4]) {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, 1.1, 4), mMetal); b.position.set(bx, 2.8, .18); g.add(b);
    }
  } else if (k === 1) {
    // Upside-down / tilted hospital bed
    const b = ward(3); b.position.y = 2.4 + rnd() * 1.8; b.rotation.z = Math.PI + (rnd() - .5) * .6; g.add(b);
  } else if (k === 2) {
    // Giant watching eye / monolith
    const m = new THREE.Mesh(gMono, mStone); m.position.y = 2.8; m.rotation.z = (rnd() - .5) * .25; g.add(m);
    const e = new THREE.Mesh(gEye, mEye); e.position.set(0, 3.4, .58); e.scale.setScalar(2.4); g.add(e);
  } else {
    return ward(rnd() < .5 ? 4 : 5);
  }
  return g;
}

// Nocturnal Swamp props (Act III.1 & III.2)
function swampProp(k) {
  if (k === 0) { const m = pickAsset(['tree_dead', 'tree_bare', 'tree_rcypress']); if (m) return m; }
  if (k === 1) { const m = pickAsset(['bush_reeds', 'bush_weeds']); if (m) return m; }
  if (k === 2) return scenery(4); // glowing swamp fungi
  if (k === 3) return scenery(7); // murky boulders
  if (k === 4) return scenery(12); // watching eyes in the mire
  return scenery(0);
}

// Foggy Rural Countryside props (Act III.2 & Act IV Finale)
function ruralProp(k) {
  const g = new THREE.Group();
  if (k === 0) return scenery(10); // rustic wooden fence
  if (k === 1) { const m = pickAsset(['tree_dead', 'tree_bare', 'tree_pine', 'tree_oak_a', 'tree_oak_b']); if (m) return m; return scenery(0); }
  if (k === 2) return scenery(9); // roadside post lantern
  if (k === 3) {
    // Old rural wooden shed / barn silhouette
    const b = new THREE.Mesh(new THREE.BoxGeometry(5.4, 3.8, 4.2), mBark); b.position.y = 1.9;
    const rf = new THREE.Mesh(new THREE.ConeGeometry(4.0, 2.2, 4), mStone); rf.position.y = 4.9; rf.rotation.y = Math.PI / 4;
    g.add(b, rf);
    return g;
  }
  return scenery(7);
}


// Shared geometry/material palette: never dispose when a generated mesh is retired.
if (typeof protectTrackResources === "function") protectTrackResources([
  _gChainLink, _gHookCurve, _gHookTip, _gHookBarb
]);

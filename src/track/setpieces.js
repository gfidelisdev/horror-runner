// Thematic landmarks and level-end setpieces (brick dead-end, school, police clearing, gates)
function buildSchoolFacade(withOpenDoor = true) {
  const g = new THREE.Group();
  const brickMat = typeof mBrickWall !== 'undefined' ? mBrickWall : mBrick;
  // Main 2-story school building + side wings
  const main = new THREE.Mesh(new THREE.BoxGeometry(26, 11.2, 10), brickMat);
  main.position.set(0, 5.6, -5.6);
  g.add(main);
  for (const sx of [-11.5, 11.5]) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(7.2, 9.2, 5.5), brickMat);
    wing.position.set(sx, 4.6, -2.8);
    g.add(wing);
  }
  // Roof cornice & central pediment
  const cornice = new THREE.Mesh(new THREE.BoxGeometry(27, .65, 10.6), mStone);
  cornice.position.set(0, 11.3, -5.6);
  g.add(cornice);
  const ped = new THREE.Mesh(new THREE.BoxGeometry(10.4, 2.2, 1.2), mStone);
  ped.position.set(0, 10.6, -.3);
  g.add(ped);
  const sign = new THREE.Mesh(new THREE.BoxGeometry(7.2, 1.0, .25), mBone);
  sign.position.set(0, 6.2, -.2);
  g.add(sign);
  // Two floors of dark windows with stone sills
  for (const wy of [3.2, 7.6]) {
    for (const wx of [-10.5, -7.2, -4.4, 4.4, 7.2, 10.5]) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(1.45, 2.1, .16), mBlack);
      win.position.set(wx, wy, -.55);
      const sill = new THREE.Mesh(new THREE.BoxGeometry(1.75, .2, .32), mStone);
      sill.position.set(wx, wy - 1.1, -.45);
      g.add(win, sill);
    }
  }
  // Entrance portico: roof, 4 stone columns, concrete steps
  const porchRoof = new THREE.Mesh(new THREE.BoxGeometry(8.8, .55, 3.2), mStone);
  porchRoof.position.set(0, 5.1, .9);
  g.add(porchRoof);
  for (const cx of [-3.6, -2.1, 2.1, 3.6]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(.24, .28, 4.9, 8), mBone);
    col.position.set(cx, 2.45, 2.1);
    g.add(col);
  }
  for (let st = 0; st < 3; st++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(7.2 + st * .7, .22, 1.2 + st * .55), mStone);
    step.position.set(0, .11 + (2 - st) * .2, 1.4 + st * .55);
    g.add(step);
  }
  // Dark interior vestibule & double doors (right leaf semi-open!)
  const recess = new THREE.Mesh(new THREE.BoxGeometry(3.8, 3.6, 1.8), mBlack);
  recess.position.set(0, 2.4, -1.2);
  g.add(recess);
  const frameTop = new THREE.Mesh(new THREE.BoxGeometry(4.4, .4, .45), mStone);
  frameTop.position.set(0, 4.3, -.45);
  g.add(frameTop);
  // Left door leaf (closed)
  const doorL = new THREE.Mesh(new THREE.BoxGeometry(1.85, 3.55, .18), mDoor);
  doorL.position.set(-.95, 2.35, -.42);
  g.add(doorL);
  // Right door leaf (hinged on right edge, semi-open inward)
  const doorRPivot = new THREE.Group();
  doorRPivot.position.set(1.88, 2.35, -.42);
  const doorR = new THREE.Mesh(new THREE.BoxGeometry(1.85, 3.55, .18), mDoor);
  doorR.position.set(-.925, 0, 0);
  const handle = new THREE.Mesh(new THREE.BoxGeometry(.08, .38, .26), mAmber);
  handle.position.set(-1.62, -.1, .06);
  doorRPivot.add(doorR, handle);
  if (withOpenDoor) doorRPivot.rotation.y = -.62;
  g.add(doorRPivot);
  const porchL = new THREE.PointLight(0xffe4b0, 2.2, 22);
  porchL.position.set(0, 4.4, 1.5);
  g.add(porchL);
  return g;
}

function buildPoliceCruiser() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.1, .9, 4.6), mBlack);
  body.position.y = .72;
  const doors = new THREE.Mesh(new THREE.BoxGeometry(2.14, .82, 2.0), mCoat);
  doors.position.set(0, .74, .1);
  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.85, .68, 2.1), mCoat);
  cab.position.set(0, 1.48, -.15);
  const barR = new THREE.Mesh(new THREE.BoxGeometry(.65, .18, .28), new THREE.MeshBasicMaterial({ color: 0xff2a2a }));
  barR.position.set(-.38, 1.9, -.15);
  const barB = new THREE.Mesh(new THREE.BoxGeometry(.65, .18, .28), new THREE.MeshBasicMaterial({ color: 0x2a6aff }));
  barB.position.set(.38, 1.9, -.15);
  for (const wx of [-.98, .98]) for (const wz of [-1.4, 1.4]) {
    const wh = new THREE.Mesh(new THREE.CylinderGeometry(.38, .38, .28, 8), mBlack);
    wh.rotation.z = Math.PI / 2; wh.position.set(wx, .38, wz); g.add(wh);
  }
  for (const hx of [-.68, .68]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(.36, .18, .08), mAmber);
    hl.position.set(hx, .78, 2.32); g.add(hl);
  }
  g.add(body, doors, cab, barR, barB);
  return g;
}

function buildHavenArch(seg, biome, rawBiome) {
  const sm = seg.sample(seg.len * .72);
  const arch = new THREE.Group(); arch.position.copy(sm.pos); arch.rotation.y = sm.yaw;
  if (biome === 'alley') {
    // Dead-end textured brick wall at the end of the 1-lane alley (Chapter 1 trap)
    const brickMat = typeof mBrickWall !== 'undefined' ? mBrickWall : mBrick;
    const width=isAlleyFinale(seg)?2*alleyWallHalfWidth(seg,.72)+.5:6.6;
    const wall = new THREE.Mesh(new THREE.BoxGeometry(width, 6.5, .9), brickMat); wall.position.set(0, 3.25, 0);
    wall.name='alley-dead-end-wall';
    const cap = new THREE.Mesh(new THREE.BoxGeometry(width+.3, .32, 1.05), mStone); cap.position.set(0, 6.55, 0);
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(.36,.22,.23),mAmber);lamp.position.set(1.8, 4.3,.55);
    const trash = alleyProp(3); trash.position.set(-2.0, 0, 1.1);
    arch.add(wall, cap, lamp, trash);
  } else if (rawBiome === 'act3_calling') {
    // Towering Vortex Old One rising out of the nocturnal swamp
    const vortex = cloneAsset('old_one_vortex', 1.0);
    if (vortex) {
      vortex.position.set(0, 0, -2);
      arch.add(vortex);
    } else {
      const bd = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), mBlack); bd.scale.set(4.5, 7.5, 4); bd.position.set(0, 6.5, -2);
      arch.add(bd);
      for (const sx of [-3.2, 3.2]) {
        const h = new THREE.Mesh(new THREE.ConeGeometry(.6, 7.5, 6), mBlack); h.position.set(sx, 12.5, -2); h.rotation.z = -sx * .16; arch.add(h);
      }
      for (let i = 0; i < 7; i++) {
        const e = new THREE.Mesh(gEye, mEye); e.scale.setScalar(2.4); e.position.set((i - 3) * 1.1, 8.2 + Math.sin(i * 2) * 1.8, 1.8); arch.add(e);
      }
    }
    const lgt = new THREE.PointLight(0xd6f06a, 3.5, 34); lgt.position.set(0, 6, 3); arch.add(lgt);
  } else if (rawBiome === 'act3_swamp_rural' || rawBiome === 'act4_finale') {
    // Looming Madhouse Iron Gates at the end of the rural road
    for (const sx of [-4.2, 4.2]) {
      const pil = new THREE.Mesh(new THREE.BoxGeometry(1.4, 6.4, 1.4), mStone); pil.position.set(sx, 3.2, 0);
      const br = new THREE.Mesh(new THREE.SphereGeometry(.44, 8, 6), mAmber); br.position.set(sx, 6.6, 0); arch.add(pil, br);
    }
    for (let bx = -3.2; bx <= 3.2; bx += .8) {
      const gb = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, 5.2, 5), mMetal); gb.position.set(bx, 2.6, 0); arch.add(gb);
    }
    const top = new THREE.Mesh(new THREE.BoxGeometry(10.0, 1.0, 1.2), mStone); top.position.set(0, 6.2, 0); arch.add(top);
    const bld = new THREE.Mesh(new THREE.BoxGeometry(18, 10, 4), mWall); bld.position.set(0, 5, -7); arch.add(bld);
    const gateL = new THREE.PointLight(0xe8b460, 3.6, 30); gateL.position.set(0, 4.5, 2); arch.add(gateL);
  } else if (rawBiome === 'city_to_woods') {
    // Forest clearing ringed by dense trees & police cruisers (Chapter 3 arrest)
    const clearFloor = new THREE.Mesh(new THREE.CircleGeometry(19, 24), mGround);
    clearFloor.rotation.x = -Math.PI / 2;
    clearFloor.position.set(0, .05, -2);
    arch.add(clearFloor);
    // Dense ring of forest trees surrounding the clearing (leaving entry open behind at +Z)
    for (let i = 0; i < 24; i++) {
      const ang = (i / 24) * Math.PI * 2;
      const sx = Math.sin(ang) * (15.5 + (i % 3) * 1.6);
      const sz = -2 + Math.cos(ang) * (15.5 + (i % 2) * 1.8);
      if (sz > 9 && Math.abs(sx) < 5.5) continue;
      const tr = scenery(0);
      tr.position.set(sx, 0, sz);
      tr.rotation.y = i * 1.3;
      const sc = 1.0 + (i % 4) * .18;
      tr.scale.setScalar(sc);
      arch.add(tr);
    }
    // Two police cruisers blocking the far side of the clearing with red/blue lights
    const carL = buildPoliceCruiser(); carL.position.set(-4.6, 0, -5.2); carL.rotation.y = .48;
    const carR = buildPoliceCruiser(); carR.position.set(4.6, 0, -5.2); carR.rotation.y = -.48;
    const rL = new THREE.PointLight(0xff2a2a, 4.0, 28); rL.position.set(-4.2, 2.8, -3.5);
    const bL = new THREE.PointLight(0x2a6aff, 4.0, 28); bL.position.set(4.2, 2.8, -3.5);
    arch.add(carL, carR, rL, bL);
  } else if (biome === 'street') {
    // Large school building with semi-open front door (Chapter 2 goal)
    arch.add(buildSchoolFacade(true));
  } else if (biome.startsWith('dream_')) {
    const yBase = biome === 'dream_clouds' ? 1.8 : 0;
    for (const sx of [-4.2, 4.2]) {
      const pil = new THREE.Mesh(new THREE.BoxGeometry(1.1, 6.0, 1.1), mBone); pil.position.set(sx, yBase + 3.0, 0);
      const br = new THREE.Mesh(new THREE.SphereGeometry(.42, 8, 6), mSig); br.position.set(sx, yBase + 6.2, 0); arch.add(pil, br);
    }
    const top = new THREE.Mesh(new THREE.BoxGeometry(9.6, 1.0, 1.2), mBone); top.position.set(0, yBase + 6.1, 0); arch.add(top);
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 5.2), new THREE.MeshBasicMaterial({ color: 0xf4f8ff, transparent: true, opacity: .45, side: THREE.DoubleSide }));
    glow.position.set(0, yBase + 2.6, -1.5); arch.add(glow);
  } else if (biome === 'ward') {
    const door = new THREE.Mesh(new THREE.BoxGeometry(7.2, 5.2, .45), mMetal); door.position.set(0, 2.6, 0);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(6.8, .25, .6), mBlack); bar.position.set(0, 2.4, 0);
    const frameL = new THREE.Mesh(new THREE.BoxGeometry(.9, 5.6, .9), mStone); frameL.position.set(-4, 2.8, 0);
    const frameR = frameL.clone(); frameR.position.x = 4;
    const lgt = new THREE.PointLight(0xe8a850, 2.5, 20); lgt.position.set(0, 4.5, 2.5);
    arch.add(door, bar, frameL, frameR, lgt);
  } else if (biome === 'courtyard') {
    for (const sx of [-4.2, 4.2]) {
      const pil = new THREE.Mesh(new THREE.BoxGeometry(1.3, 6.2, 1.3), mStone); pil.position.set(sx, 3.1, 0);
      const br = new THREE.Mesh(new THREE.SphereGeometry(.42, 8, 6), mAmber); br.position.set(sx, 6.4, 0); arch.add(pil, br);
    }
    for (let bx = -3.2; bx <= 3.2; bx += .8) {
      if (Math.abs(bx) < 1.2) continue;
      const gb = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, 5, 5), mMetal); gb.position.set(bx, 2.5, 0); arch.add(gb);
    }
    const top = new THREE.Mesh(new THREE.BoxGeometry(9.8, .9, 1.1), mStone); top.position.set(0, 6.1, 0); arch.add(top);
    const gateL = new THREE.PointLight(0xe8c470, 3.5, 28); gateL.position.set(0, 4, 0); arch.add(gateL);
  } else {
    const isIndoors = biome === 'twisted';
    for (const sx of [-4.2, 4.2]) {
      const pil = new THREE.Mesh(new THREE.BoxGeometry(1.1, 5.5, 1.1), isIndoors ? mMetal : mStone); pil.position.set(sx, 2.75, 0);
      const br = new THREE.Mesh(new THREE.SphereGeometry(.38, 8, 6), mAmber); br.position.set(sx, 5.7, 0); arch.add(pil, br);
    }
    const top = new THREE.Mesh(new THREE.BoxGeometry(9.6, 1.1, 1.2), isIndoors ? mMetal : mStone); top.position.set(0, 5.8, 0); arch.add(top);
    const gateL = new THREE.PointLight(0xe8c470, 3.2, 26); gateL.position.set(0, 3.8, 0); arch.add(gateL);
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 5), new THREE.MeshBasicMaterial({ color: 0xd8f0d8, transparent: true, opacity: .38, side: THREE.DoubleSide }));
    glow.position.set(0, 2.5, -2); arch.add(glow);
  }
  seg.group.add(arch);
}


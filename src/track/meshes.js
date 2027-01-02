// Clip the inward half of each ribbon to the common Y bisector. Paired
// vertices meet at the same world position without overlapping depth layers.
function splitJunctionMesh(mesh,yaw,origin,dir){
  const geo=mesh.geometry,p=geo.attributes.position,axis=rightVec(yaw);
  const a=new THREE.Vector3(),b=new THREE.Vector3();
  for(let i=0;i<p.count;i+=2){
    const inner=dir===1?i+1:i,outer=dir===1?i:i+1;
    a.fromBufferAttribute(p,inner).sub(origin);b.fromBufferAttribute(p,outer).sub(origin);
    const x=a.dot(axis)*dir,y=b.dot(axis)*dir;
    if(x<=0||y>=0)continue;
    const t=x/(x-y);
    a.lerp(b,t).add(origin);p.setXYZ(inner,a.x,a.y,a.z);
    const uv=geo.attributes.uv;
    if(uv)uv.setX(inner,uv.getX(inner)*(1-t)+uv.getX(outer)*t);
  }
  geo.computeVertexNormals();geo.computeBoundingSphere();
}
// Per-biome and editor segment mesh builders
function buildSegMesh(seg, { legacyUrban = false, legacyMadhouse = false, legacyTransition = false, legacyWilderness = false, legacyDream = false, shutterBaseline = usesClassicArt(), callingBaseline = usesClassicArt(), madhouseBaseline = usesClassicArt() } = {}) {
  const rnd = runRandom.scenery;
  if (curCfg().customMapUrl) return;
  if (curCfg().biome === 'dream_frost' && !curCfg().editorLevel) return buildFrost(seg);
  if (curCfg().editorLevel) {
    const rawBiome = seg.edgeBiome || curCfg().biome, sp = seg.samples;
    const biome = resolveBiome(rawBiome, 0);
    const bMats = typeof getBiomeSurfaceMaterials === 'function'
      ? getBiomeSurfaceMaterials(biome)
      : { ground: mGround, trail: mTrail, side: mSide, wall: mWall };
    const lanes = seg.lanes || 3;
    const walkW = (typeof LANE_WALK_WIDTH !== 'undefined' && LANE_WALK_WIDTH[lanes]) || 8;
    const isUrb = biome === 'alley' || biome === 'street';
    const roadW = (typeof LANE_ROAD_WIDTH !== 'undefined' && LANE_ROAD_WIDTH[lanes]) || (biome === 'street' ? 6.4 : isUrb ? 5.6 : 5.4);
    const roadMat = (seg.edgeTexture && typeof getRoadTextureMaterial === 'function' && getRoadTextureMaterial(seg.edgeTexture))
      || (isUrb ? mAsphalt : bMats.trail);
    const isWard = biome === 'ward' || biome === 'twisted' || biome === 'dream_jacob';
    const isYard = biome === 'courtyard' || biome === 'dream_shutter';
    const isRural = biome === 'rural';
    if (biome !== 'dream_clouds') {
      seg.group.add(new THREE.Mesh(ribbonGeo(sp, walkW, 0), isUrb ? mSidewalk : bMats.ground));
      seg.group.add(new THREE.Mesh(ribbonGeo(sp, roadW, .02), roadMat));
    }
    if (!isWard && biome !== 'dream_clouds') {
      seg.group.add(new THREE.Mesh(ribbonGeo(sp, 86, -.14), bMats.side));
    }
    if (isWard) {
      const wallX = walkW * .5 + 1.2;
      seg.group.add(new THREE.Mesh(wallGeo(sp, -wallX, 0, 6.6), bMats.wall));
      seg.group.add(new THREE.Mesh(wallGeo(sp, wallX, 0, 6.6), bMats.wall));
      seg.group.add(new THREE.Mesh(ribbonGeo(sp, walkW + 2.6, 6.5), bMats.wall));
    } else if (isUrb || isYard || isRural) {
      const fenceLat = walkW * .5 + .65;
      const fCount = Math.max(2, Math.floor(seg.len / 4));
      for (let i = 0; i < fCount; i++) {
        const s = (i + .5) / fCount * seg.len;
        if (s < 5.5 || s > seg.len - 5.5) continue;
        const sm = seg.sample(s);
        for (const sdDir of [-1, 1]) {
          const fn = isUrb ? alleyProp(1) : isYard ? yardProp(0) : ruralProp(0);
          fn.position.copy(sm.pos).addScaledVector(sm.right, sdDir * fenceLat);
          fn.rotation.y = sm.yaw + Math.PI / 2;
          seg.group.add(fn);
        }
      }
    }
    if (seg.type === 'haven') {
      buildHavenArch(seg, biome, rawBiome);
    }
    return;
  }
  const actOne=!usesClassicArt()&&!legacyUrban&&!legacyTransition&&!legacyWilderness&&supportsActOneArt(curCfg());
  const rawBiome = curCfg().biome;
  const biome = resolveBiome(rawBiome, seg.trackStart ?? nextSegDist);
  const g = seg.group, sp = seg.samples;
  const isJunc = seg.type === 'turn' || seg.type === 'fork' || seg.type === 'yfork';
  const lanes = seg.lanes || 3;
  const laneWalkW = (typeof LANE_WALK_WIDTH !== 'undefined' && LANE_WALK_WIDTH[lanes]) || 8;
  const laneRoadW = (typeof LANE_ROAD_WIDTH !== 'undefined' && LANE_ROAD_WIDTH[lanes]) || 5.8;

  // Special setpiece: Bridge transitioning from city to forest (Chapter 3)
  if (seg.special === 'bridge') {
    if (!legacyTransition && isWoodlandFringe(curCfg(),seg)) {
      g.add(urbanStrip(seg,sp,0,7.8,.043,'concrete',0x777b73,'woodland-bridge-walk'));
      g.add(urbanStrip(seg,sp,0,5.8,.085,'asphalt',0x66665b,'woodland-bridge-road'));
    } else {
      g.add(new THREE.Mesh(ribbonGeo(sp, 7.8, .04), mStone));
      g.add(new THREE.Mesh(ribbonGeo(sp, 5.8, .08), mAsphalt));
    }
    // Bridge parapets & railings
    g.add(new THREE.Mesh(wallGeo(sp, -3.9, 0, 1.15), mStone));
    g.add(new THREE.Mesh(wallGeo(sp, 3.9, 0, 1.15), mStone));
    for (let i = 0; i <= 4; i++) {
      const s = (i / 4) * seg.len, sm = seg.sample(s);
      for (const sdDir of [-1, 1]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(.45, 1.45, .45), mStone);
        post.position.copy(sm.pos).addScaledVector(sm.right, sdDir * 3.9).add(new THREE.Vector3(0, .72, 0));
        post.rotation.y = sm.yaw;
        g.add(post);
        if (i === 1 || i === 3) {
          const lp = alleyProp(0);
          lp.position.copy(sm.pos).addScaledVector(sm.right, sdDir * 4.15);
          g.add(lp);
        }
      }
      if (i === 1 || i === 3) {
        for (const sx of [-3.2, 3.2]) {
          const pier = new THREE.Mesh(new THREE.BoxGeometry(1.1, 4.2, 1.4), mStone);
          pier.position.copy(sm.pos).addScaledVector(sm.right, sx).add(new THREE.Vector3(0, -2.1, 0));
          pier.rotation.y = sm.yaw;
          g.add(pier);
        }
      }
    }
    // Wide dark river beneath the bridge
    const smMid = seg.sample(seg.len * .5);
    const riverMat = new THREE.MeshStandardMaterial({ color: 0x0f2430, roughness: .22, metalness: .35 });
    const river = new THREE.Mesh(new THREE.PlaneGeometry(170, seg.len + 14), riverMat);
    river.rotation.x = -Math.PI / 2;
    river.rotation.z = smMid.yaw;
    river.position.copy(smMid.pos).add(new THREE.Vector3(0, -3.2, 0));
    g.add(river);
    if(actOne)buildActOneDetails(seg,g);
    return;
  }

  if(rawBiome==='city_to_woods'&&sirensRoad(curCfg())){
    seg.lastSirensForkTrap=!!seg.parent?.lastSirensForkTrap;
    if(seg.special==='school_start'){schoolServiceLane(seg);applySchoolSirensArt(seg,actOne);return;}
    if(seg.type==='sideexit'||seg.type==='fork')sirensJunction(seg);
  }

  // Special setpieces: School Gate & Courtyard (Chapter 2 finale & Chapter 3 start)
  if (seg.special === 'school_gate' || seg.special === 'school_courtyard' || seg.special === 'school_start' || seg.special === 'school_entrance') {
    const brickMat = typeof mBrickWall !== 'undefined' ? mBrickWall : mBrick;
    const isYard = seg.special !== 'school_gate';
    g.add(new THREE.Mesh(ribbonGeo(sp, isYard ? 22 : 12, 0), mSidewalk));
    g.add(new THREE.Mesh(ribbonGeo(sp, isYard ? 6.2 : 6.4, .025), isYard ? mStone : mAsphalt));
    g.add(new THREE.Mesh(ribbonGeo(sp, 86, -.14), mSide));

    if (seg.special === 'school_gate') {
      const smG = seg.sample(seg.len * .52);
      const gate = new THREE.Group(); gate.position.copy(smG.pos); gate.rotation.y = smG.yaw;
      // Tall brick gate pillars with stone caps & lamps
      for (const sx of [-4.6, 4.6]) {
        const pil = new THREE.Mesh(new THREE.BoxGeometry(1.25, 4.5, 1.25), brickMat); pil.position.set(sx, 2.25, 0);
        const cap = new THREE.Mesh(new THREE.BoxGeometry(1.5, .28, 1.5), mStone); cap.position.set(sx, 4.64, 0);
        const orb = new THREE.Mesh(new THREE.SphereGeometry(.26, 8, 6), mAmber); orb.position.set(sx, 4.95, 0);
        gate.add(pil, cap, orb);
        // Brick + iron fence wings extending outward
        const wingWall = new THREE.Mesh(new THREE.BoxGeometry(9.5, 1.2, .45), brickMat);
        wingWall.position.set(sx + Math.sign(sx) * 5.35, .6, 0);
        gate.add(wingWall);
        for (let fx = 1.2; fx <= 9.6; fx += .7) {
          const bar = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, 2.2, 5), mMetal);
          bar.position.set(sx + Math.sign(sx) * fx, 2.2, 0);
          gate.add(bar);
        }
        const topRail = new THREE.Mesh(new THREE.BoxGeometry(9.5, .12, .12), mMetal);
        topRail.position.set(sx + Math.sign(sx) * 5.35, 3.25, 0);
        gate.add(topRail);
      }
      // Overhead school archway lintel
      const archBeam = new THREE.Mesh(new THREE.BoxGeometry(10.5, .65, .55), mStone); archBeam.position.set(0, 4.3, 0);
      const sign = new THREE.Mesh(new THREE.BoxGeometry(5.6, .75, .18), mBone); sign.position.set(0, 4.95, .1);
      gate.add(archBeam, sign);
      // Two iron gate leaves swung wide open inward
      for (const sd of [-1, 1]) {
        const piv = new THREE.Group(); piv.position.set(sd * 3.95, 0, 0);
        const leaf = new THREE.Group();
        for (let gx = .3; gx <= 3.6; gx += .55) {
          const b = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, 3.3, 5), mMetal);
          b.position.set(-sd * gx, 1.65, 0); leaf.add(b);
        }
        for (const ry of [.4, 1.65, 3.1]) {
          const r = new THREE.Mesh(new THREE.BoxGeometry(3.8, .1, .08), mMetal);
          r.position.set(-sd * 1.9, ry, 0); leaf.add(r);
        }
        piv.add(leaf);
        piv.rotation.y = sd * 1.32; // swung open inward
        gate.add(piv);
      }
      g.add(gate);
    } else {
      // Perimeter fences, courtyard lamps, benches, and trees far from center
      for (let i = 0; i < 4; i++) {
        const s = (i + .5) / 4 * seg.len, sm = seg.sample(s);
        for (const sdDir of [-1, 1]) {
          const fn = yardProp(0); fn.position.copy(sm.pos).addScaledVector(sm.right, sdDir * 11.4); fn.rotation.y = sm.yaw + Math.PI / 2; g.add(fn);
          if (i % 2 === 0) {
            const lp = alleyProp(0); lp.position.copy(sm.pos).addScaledVector(sm.right, sdDir * 7.2); g.add(lp);
          } else if (seg.special === 'school_courtyard') {
            const tr = alleyProp(4); tr.position.copy(sm.pos).addScaledVector(sm.right, sdDir * 9.5); g.add(tr);
          }
        }
      }
      if (seg.special === 'school_courtyard') {
        const smF = seg.sample(seg.len * .5);
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(.06, .09, 7.5, 6), mMetal);
        pole.position.copy(smF.pos).addScaledVector(smF.right, -5.8).add(new THREE.Vector3(0, 3.75, 0));
        g.add(pole);
      }
      if (seg.special === 'school_start') {
        // Place the school building right behind the starting point (fleeing from school!)
        const sm0 = seg.sample(0);
        const sch = buildSchoolFacade(true);
        sch.position.copy(sm0.pos).addScaledVector(sm0.fwd, -1.5);
        sch.rotation.y = sm0.yaw + Math.PI;
        g.add(sch);
      }
    }
    if(actOne)buildActOneDetails(seg,g);
    if (seg.type === 'haven') buildHavenArch(seg, biome, rawBiome);
    applySchoolSirensArt(seg,actOne);
    return;
  }

  const callingArt=!callingBaseline&&!legacyTransition&&!legacyWilderness&&supportsCallingArt(curCfg());
  const composedStreet=(callingArt||actOne)&&biome==='street'&&!isWoodlandFringe(curCfg(),seg);
  const funnel=biome==='alley'&&isAlleyFinale(seg);
  const urban = !legacyUrban && biome === 'alley' && supportsUrbanEnvironment(curCfg());
  const alleyWeather=urban&&alleyMaterialsEligible(curCfg(),seg,!usesClassicArt());
  const hospital = !legacyMadhouse && supportsMadhouseEnvironment(curCfg()) && ['ward','twisted','courtyard'].includes(biome);
  const fringe = !legacyTransition && isWoodlandFringe(curCfg(),seg) && ['street','woods'].includes(biome);
  const wilderness = !legacyWilderness && !fringe && supportsWildernessEnvironment(curCfg()) && ['woods','swamp','rural'].includes(biome);
  const dream = !legacyDream && supportsDreamEnvironment(curCfg());
  const flW = funnel ? (_,u)=>2*(alleyWallHalfWidth(seg,u)-.35) : seg.type === 'plaza' ? 20 : (biome === 'alley' && lanes < 3 ? laneWalkW : 8);
  const trunkSp = seg.type === 'yfork' ? sp.slice(0, 4) : sp;
  if (!composedStreet && !urban && !hospital && !fringe && !wilderness && !dream && biome !== 'dream_clouds') {
    const flMat = (biome === 'alley' || biome === 'street') ? mSidewalk : mGround;
    const fl = new THREE.Mesh(ribbonGeo(trunkSp, flW, 0), flMat);
    g.add(fl);
  }

  if (composedStreet) {
    if(actOne)buildActOneStreet(seg,g,sp,trunkSp);
    else callingStreet(seg,g,sp,trunkSp);
  } else if (fringe) {
    buildWoodlandFringe(seg,g,sp,trunkSp,curCfg());
  } else if (hospital && biome === 'courtyard') {
    buildMadhouseCourtyard(seg,g,sp,trunkSp,!madhouseBaseline);
  } else if (hospital) {
    buildHospitalInterior(seg,g,biome,sp,!madhouseBaseline);
    if (biome === 'twisted' && !madhouseBaseline) buildImpossibleArchitecture(seg,biome);
  } else if (wilderness) {
    buildWildernessEnvironment(seg,g,sp,trunkSp,curCfg());
  } else if (dream) {
    if (biome === 'dream_shutter' && !shutterBaseline) {
      buildShutterCoast(seg,g,sp,trunkSp,dreamSites(seg,biome,GOAL));
    } else buildDreamEnvironment(seg,g,sp,trunkSp,biome);
    if (biome === 'dream_jacob') buildImpossibleArchitecture(seg,biome);
    if (biome === 'dream_jacob' || (biome === 'dream_shutter' && !shutterBaseline)) buildDreamSlits(seg,biome);
  } else if (biome === 'woods') {
    const tr = new THREE.Mesh(ribbonGeo(trunkSp, 5.2, .025), mTrail); g.add(tr);
    const sd = new THREE.Mesh(ribbonGeo(sp, 86, -.15), mSide); g.add(sd);
    const w = weird();
    if (seg.special !== 'clearing') {
      for (let i = 0; i < (isJunc ? 14 : 24); i++) {
        const s = rnd() * seg.len, sm = seg.sample(s), lat = (rnd() - .5) * 7.4, p = sm.pos.clone().addScaledVector(sm.right, lat);
        const patch = new THREE.Mesh(rnd() < .5 ? gSph : gLog, rnd() < .6 ? mFoliage : mBark);
        if (patch.geometry === gSph) patch.scale.set(.25 + rnd() * .35, .04, .25 + rnd() * .35);
        else { patch.scale.set(.12, .18, .12); patch.rotation.z = Math.PI / 2; }
        patch.position.set(p.x, p.y + .03, p.z); patch.rotation.y = sm.yaw + rnd() * 6.28; g.add(patch);
      }
      const treeCnt = seg.denseWoods ? 30 : isJunc ? 10 : 18;
      for (let i = 0; i < treeCnt; i++) {
        const s = (i + .5) / treeCnt * seg.len + (rnd() - .5) * 1.2;
        if (seg.isBranchStart && s < 6.5) continue;
        const sm = seg.sample(Math.max(0, Math.min(seg.len, s)));
        const sdDir = i % 2 === 0 ? -1 : 1;
        if (isBranchBlocked(seg, s, sdDir)) continue;
        const latBase = seg.denseWoods ? 4.4 : 5.4;
        const it = scenery(0), lat = sdDir * (latBase + rnd() * (seg.denseWoods ? 3.2 : 3.6)), p = sm.pos.clone().addScaledVector(sm.right, lat);
        it.position.copy(p); it.rotation.set((rnd() - .5) * w * .3, sm.yaw + rnd() * 6.28, (rnd() - .5) * w * .3);
        const sc = (seg.denseWoods ? .92 : .75) + rnd() * .55; it.scale.set(sc, sc * (1 + w * rnd() * .5), sc); g.add(it);
      }
      const cnt = isJunc ? 10 : 18;
      for (let i = 0; i < cnt; i++) {
        const k = [0, 0, 1, 2, 4, 5, 5, 6, 7, 8, 9, 10, 11, 12][Math.floor(rnd() * 14)];
        const s = rnd() * seg.len;
        if (seg.isBranchStart && s < 6.5) continue;
        const it = scenery(k), sm = seg.sample(s), near = k >= 4 && k <= 10, sdDir = rnd() < .5 ? -1 : 1;
        if (isBranchBlocked(seg, s, sdDir)) continue;
        const side = sdDir * ((near ? 4.8 : 7.8) + rnd() * (near ? 6 : 18));
        const p = sm.pos.clone().addScaledVector(sm.right, side);
        it.position.copy(p); it.rotation.set((rnd() - .5) * w * .5, sm.yaw + rnd() * 6.28, (rnd() - .5) * w * .5);
        const sc = .75 + rnd() * .85; it.scale.set(sc, sc * (1 + w * rnd() * .8), sc); g.add(it);
      }
    }
  } else if (biome === 'alley' || biome === 'street') {
    // Chapter 1 & 2: Back-alleys / urban streets with textured asphalt & sidewalks
    const roadW = funnel ? (_,u)=>Math.max(2.6,2*alleyWallHalfWidth(seg,u)-2.3) : biome === 'alley' && lanes < 3 ? laneRoadW : (biome === 'street' ? 6.4 : 5.6);
    if (urban) {
      buildUrbanGround(seg,g,trunkSp,funnel,roadW,flW);
      if(alleyWeather)for(const mesh of g.children){
        if(mesh.name==='urban-asphalt'||mesh.name==='urban-gutter')applyAlleyMaterial(mesh,'road');
        if(mesh.name==='urban-sidewalk')applyAlleyMaterial(mesh,'walk');
      }
    }
    else { const tr = new THREE.Mesh(ribbonGeo(trunkSp, roadW, .02), mAsphalt); g.add(tr); }
    const sd = new THREE.Mesh(ribbonGeo(sp, 86, -.14), mSide); g.add(sd);
    if (funnel) {
      buildAlleyFunnelFacades(seg,g,urban);
      if (urban) buildUrbanFunnelRoofline(seg,g);
    } else if (urban) {
      buildUrbanStreet(seg,g,actOne,alleyWeather);
    } else {
      const isGraph = seg.type === 'graph' || (curCfg().graphMap && seg.type === 'haven');
      const openStart = isGraph && seg.isCorridorStart;
      const openEnd = isGraph && seg.isIntersection;
      const isSide = seg.type === 'sideexit' || seg.type === 'plaza';
      const streetStyles = ['picket', 'plaster_half', 'wood', 'brick_low', 'drystone', 'metal', 'brick_tall'];
      const alleyStyles = ['wood', 'plackard', 'brick_tall', 'metal', 'drystone', 'plaster_tall'];
      const pool = biome === 'street' ? streetStyles : alleyStyles;
      const sideStyles = {
        '-1': [pool[Math.floor(rnd() * pool.length)], pool[Math.floor(rnd() * pool.length)]],
        '1': [pool[Math.floor(rnd() * pool.length)], pool[Math.floor(rnd() * pool.length)]]
      };
      for (let i = 0; i < 6; i++) {
        const s = (i + .5) / 6 * seg.len, sm = seg.sample(s);
        if ((openStart && s < 4.5) || (openEnd && s > seg.len - 4.5)) continue;
        if (seg.isBranchStart && s < 5.5) continue;
        const lotIdx = i < 3 ? 0 : 1;
        for (const sdDir of [-1, 1]) {
          if (!isGraph && (isJunc || isSide) && s > 4.0 && s < seg.len - 2.5 && isBranchBlocked(seg, 10, sdDir)) continue;
          const st = sideStyles[String(sdDir)][lotIdx];
          const fn = alleyProp(1, st);
          fn.position.copy(sm.pos).addScaledVector(sm.right, sdDir * 4.65);
          fn.rotation.y = sm.yaw + Math.PI / 2;
          g.add(fn);
        }
      }
      // Guarantee continuous buildings & houses along both sides, keeping intersections & branch mouths clear
      const bSpots = isGraph ? ((openStart || openEnd) ? [seg.len * .5] : [6, 18]) : (isJunc || isSide) ? [3.5] : seg.isBranchStart ? [16.5] : [6, 18];
      for (const bs of bSpots) {
        if (bs >= seg.len || seg.type === 'plaza') continue;
        const sm = seg.sample(bs);
        for (const sdDir of [-1, 1]) {
          if (!isGraph && (isJunc || isSide) && isBranchBlocked(seg, 10, sdDir)) continue;
          const bld = alleyProp(2);
          const distLat = 12.6 + rnd() * 1.2;
          bld.position.copy(sm.pos).addScaledVector(sm.right, sdDir * distLat);
          bld.rotation.y = sm.yaw + (sdDir > 0 ? -Math.PI / 2 : Math.PI / 2);
          g.add(bld);
        }
      }
      // Roadside props kept strictly outside the street & fences
      for (let i = 0; i < (isGraph ? 5 : isJunc || isSide ? 4 : 8); i++) {
        const k = [0, 3, 4, 4, 5, 6][Math.floor(rnd() * 6)];
        const s = isGraph ? (5.5 + rnd() * (seg.len - 11)) : rnd() * seg.len;
        if (seg.isBranchStart && s < 7.5) continue;
        const it = alleyProp(k), sm = seg.sample(s), sdDir = rnd() < .5 ? -1 : 1;
        if (!isGraph && isBranchBlocked(seg, s, sdDir)) continue;
        const distLat = k === 0 ? 5.15 : k === 3 ? 5.5 : k === 4 ? (7.4 + rnd() * 2.4) : k === 5 ? 5.9 : 6.7;
        it.position.copy(sm.pos).addScaledVector(sm.right, sdDir * distLat);
        it.rotation.y = sm.yaw + ((k === 5 || k === 6) ? (sdDir > 0 ? -Math.PI / 2 : Math.PI / 2) : rnd() * 6.28);
        g.add(it);
      }
    }
  } else if (biome === 'swamp') {
    const tr = new THREE.Mesh(ribbonGeo(trunkSp, 5.0, .02), mTrail); g.add(tr);
    const sd = new THREE.Mesh(ribbonGeo(sp, 86, -.12), mSide); g.add(sd);
    for (let i = 0; i < (isJunc ? 8 : 16); i++) {
      const k = [0, 0, 1, 1, 2, 3, 4][Math.floor(rnd() * 7)];
      const s = rnd() * seg.len;
      if (seg.isBranchStart && s < 6.5) continue;
      const it = swampProp(k), sm = seg.sample(s), sdDir = rnd() < .5 ? -1 : 1;
      if (isBranchBlocked(seg, s, sdDir)) continue;
      it.position.copy(sm.pos).addScaledVector(sm.right, sdDir * (5.0 + rnd() * 11));
      it.rotation.y = sm.yaw + rnd() * 6.28;
      g.add(it);
    }
  } else if (biome === 'rural') {
    const tr = new THREE.Mesh(ribbonGeo(trunkSp, 5.4, .02), mTrail); g.add(tr);
    const sd = new THREE.Mesh(ribbonGeo(sp, 86, -.14), mSide); g.add(sd);
    for (let i = 0; i < 6; i++) {
      const s = (i + .5) / 6 * seg.len, sm = seg.sample(s);
      if (seg.isBranchStart && s < 5.5) continue;
      for (const sdDir of [-1, 1]) {
        if (isBranchBlocked(seg, s, sdDir)) continue;
        const fn = ruralProp(0); fn.position.copy(sm.pos).addScaledVector(sm.right, sdDir * 4.7); fn.rotation.y = sm.yaw + Math.PI / 2; g.add(fn);
      }
    }
    for (let i = 0; i < (isJunc ? 6 : 12); i++) {
      const k = [1, 1, 2, 3, 4][Math.floor(rnd() * 5)];
      const s = rnd() * seg.len;
      if (seg.isBranchStart && s < 7.5) continue;
      const it = ruralProp(k), sm = seg.sample(s), sdDir = rnd() < .5 ? -1 : 1;
      if (isBranchBlocked(seg, s, sdDir)) continue;
      const distLat = k === 3 ? (11 + rnd() * 7) : (5.4 + rnd() * 8);
      it.position.copy(sm.pos).addScaledVector(sm.right, sdDir * distLat);
      it.rotation.y = sm.yaw + rnd() * 6.28;
      g.add(it);
    }
  } else if (biome === 'courtyard') {
    const cobbleMat = (typeof getRoadTextureMaterial === 'function' && getRoadTextureMaterial('cobble')) || mTrail;
    const tr = new THREE.Mesh(ribbonGeo(trunkSp, 5.4, .02), cobbleMat); g.add(tr);
    const walkPad = new THREE.Mesh(ribbonGeo(trunkSp, 9.2, 0), mGround); g.add(walkPad);
    const sd = new THREE.Mesh(ribbonGeo(sp, 86, -.14), mSide); g.add(sd);
    if (seg.type === 'plaza') {
      const smC = seg.sample(11);
      for (const sx of [-6.5, 6.5]) for (const sz of [-6.5, 6.5]) {
        const lp = yardProp(1); lp.position.copy(smC.pos).addScaledVector(smC.right, sx).addScaledVector(smC.fwd, sz); g.add(lp);
      }
      for (const sx of [-8.8, 8.8]) {
        const mon = yardProp(7);
        mon.position.copy(smC.pos).addScaledVector(smC.right, sx);
        g.add(mon);
        const bn = yardProp(2);
        bn.position.copy(smC.pos).addScaledVector(smC.right, sx * .72).addScaledVector(smC.fwd, 4.2);
        bn.rotation.y = smC.yaw + (sx > 0 ? -Math.PI / 2 : Math.PI / 2);
        g.add(bn);
      }
    } else {
      const yStyles = ['drystone', 'metal', 'plaster_half'];
      const sideY = {
        '-1': yStyles[Math.floor(rnd() * yStyles.length)],
        '1': yStyles[Math.floor(rnd() * yStyles.length)]
      };
      for (let i = 0; i < 6; i++) {
        const s = (i + .5) / 6 * seg.len, sm = seg.sample(s);
        if (seg.isBranchStart && s < 5.5) continue;
        for (const sdDir of [-1, 1]) {
          if ((isJunc || seg.type === 'sideexit') && s > 4.0 && s < seg.len - 2.5 && isBranchBlocked(seg, 10, sdDir)) continue;
          const st = (i === 0 || i === 5) ? 'drystone_col' : sideY[String(sdDir)];
          const fn = yardProp(0, st);
          fn.position.copy(sm.pos).addScaledVector(sm.right, sdDir * 4.7);
          fn.rotation.y = sm.yaw + Math.PI / 2;
          g.add(fn);
        }
      }
    }
    // Perimeter foliage, overgrown weeds, cypress trees, asylum relics & background brick wings
    for (let i = 0; i < (isJunc ? 12 : 20); i++) {
      const k = [1, 2, 3, 4, 4, 4, 5, 6, 6][Math.floor(rnd() * 9)];
      const s = rnd() * seg.len;
      if (seg.isBranchStart && s < 7.5) continue;
      const it = yardProp(k), sm = seg.sample(s), sdDir = rnd() < .5 ? -1 : 1;
      if (isBranchBlocked(seg, s, sdDir)) continue;
      const distLat = k === 5 ? (13 + rnd() * 11) : k === 1 ? 5.15 : k === 6 ? (4.2 + rnd() * 2.2) : (5.8 + rnd() * 8.5);
      it.position.copy(sm.pos).addScaledVector(sm.right, sdDir * distLat);
      it.rotation.y = sm.yaw + (k === 5 ? (sdDir > 0 ? -Math.PI / 2 : Math.PI / 2) : rnd() * 6.28);
      g.add(it);
    }
  } else if (biome === 'dream_clouds') {
    // Layered instanced cloud sea + parallax flanking banks + high clouds + soft billboard sprites
    if (typeof buildFlightCloudSegment === 'function') {
      buildFlightCloudSegment(seg, g);
      if (!legacyDream && supportsDreamFlight(curCfg())) buildDreamFlightVista(seg,g);
    } else {
      for (let i = 0; i < 22; i++) {
        const s = (i / 22) * seg.len + (rnd() - .5) * 1.4;
        const sm = seg.sample(Math.max(0, Math.min(seg.len, s)));
        const cg = new THREE.Group();
        const puffs = 3 + Math.floor(rnd() * 3);
        for (let p = 0; p < puffs; p++) {
          const cf = new THREE.Mesh(gSph, p === 0 ? mTrail : mBone);
          cf.position.set((rnd() - .5) * 3.8, (rnd() - .5) * .9, (rnd() - .5) * 2.4);
          cf.scale.set(1.8 + rnd() * 2.2, .85 + rnd() * .65, 1.6 + rnd() * 1.8);
          cg.add(cf);
        }
        const lat = (rnd() - .5) * 28;
        cg.position.copy(sm.pos).addScaledVector(sm.right, lat).add(new THREE.Vector3(0, -1.8 - rnd() * 1.4, 0));
        g.add(cg);
      }
    }
  } else if (biome.startsWith('dream_')) {
    // Act II Medicated Dreams: floating platforms, impossible geometry, surreal props
    const isLight = biome === 'dream_clouds' || biome === 'dream_cracks';
    const tr = new THREE.Mesh(ribbonGeo(sp, 5.4, .02), mTrail); g.add(tr);
    if (biome === 'dream_jacob') {
      g.add(new THREE.Mesh(wallGeo(sp, -5.2, 0, 6.6), mWall));
      g.add(new THREE.Mesh(wallGeo(sp, 5.2, 0, 6.6), mWall));
    }
    if (seg.type === 'stairs') {
      const steps = 16, dy = seg.endPos.y - seg.startPos.y;
      for (let i = 0; i < steps; i++) {
        const sm = seg.sample((i + .5) / steps * seg.len);
        const st = new THREE.Mesh(new THREE.BoxGeometry(7.8, Math.abs(dy / steps) + .2, seg.len / steps + .15), mStone);
        st.position.copy(sm.pos).add(new THREE.Vector3(0, -.1, 0)); st.rotation.y = sm.yaw; g.add(st);
      }
    }
    const cnt = isJunc ? 5 : 10;
    for (let i = 0; i < cnt; i++) {
      const k = Math.floor(rnd() * 4), it = dreamProp(k, biome), s = rnd() * seg.len;
      const sm = seg.sample(s), sd = rnd() < .5 ? -1 : 1, lat = sd * (isLight ? (5.2 + rnd() * 8) : (4.8 + rnd() * 5));
      if (isBranchBlocked(seg, s, sd)) continue;
      it.position.copy(sm.pos).addScaledVector(sm.right, lat);
      it.rotation.y = sm.yaw + rnd() * 6.28;
      if (biome === 'dream_jacob') it.rotation.z = (rnd() - .5) * .45;
      g.add(it);
    }
  } else {
    // Madhouse Upper Ward & Twisted Wing
    const wallSp = seg.isBranchStart ? sp.slice(1) : sp;
    if (!isJunc) {
      g.add(new THREE.Mesh(wallGeo(wallSp, -5.2, 0, 6.6), mWall));
      g.add(new THREE.Mesh(wallGeo(wallSp, 5.2, 0, 6.6), mWall));
    } else {
      const app = sp.slice(0, Math.floor(N_SUB * .5) + 1);
      g.add(new THREE.Mesh(wallGeo(seg.type === 'turn' && seg.turnDir === -1 ? sp : app, -5.2, 0, 6.6), mWall));
      g.add(new THREE.Mesh(wallGeo(seg.type === 'turn' && seg.turnDir === 1 ? sp : app, 5.2, 0, 6.6), mWall));
      const end = seg.sample(seg.len);
      const bw = new THREE.Mesh(new THREE.BoxGeometry(10.8, 6.6, .4), mWall);
      bw.position.copy(end.pos).add(new THREE.Vector3(0, 3.3, 0)); bw.rotation.y = end.yaw; g.add(bw);
    }
    g.add(new THREE.Mesh(ribbonGeo(sp, 10.6, 6.5), mWall));
    if (seg.type === 'stairs') {
      const steps = 18, dy = seg.endPos.y - seg.startPos.y;
      for (let i = 0; i < steps; i++) {
        const sm = seg.sample((i + .5) / steps * seg.len);
        const st = new THREE.Mesh(new THREE.BoxGeometry(8, Math.abs(dy / steps) + .25, seg.len / steps + .15), mStone);
        st.position.copy(sm.pos).add(new THREE.Vector3(0, -.1, 0)); st.rotation.y = sm.yaw; g.add(st);
      }
      for (const sx of [-3.9, 3.9]) g.add(new THREE.Mesh(wallGeo(sp, sx, .95, 1.08), mMetal));
    }
    const cnt = isJunc ? 6 : 12;
    for (let i = 0; i < cnt; i++) {
      const k = [0, 0, 1, 2, 3, 4, 5, 6, 7, 8][Math.floor(rnd() * 10)];
      const it = ward(k), s = rnd() * seg.len; if (isJunc && s > 7 && k !== 1 && k !== 7) continue;
      const sm = seg.sample(s), sd = rnd() < .5 ? -1 : 1;
      if (k === 0 || k === 8) { it.position.copy(sm.pos).addScaledVector(sm.right, sd * 5); it.rotation.y = sm.yaw - sd * Math.PI / 2; }
      else if (k === 3 || k === 4 || k === 5 || k === 6) { it.position.copy(sm.pos).addScaledVector(sm.right, sd * 3.9); it.rotation.y = sm.yaw + (rnd() - .5) * .4; }
      else { it.position.copy(sm.pos).addScaledVector(sm.right, (rnd() - .5) * 6.5); it.rotation.y = sm.yaw; }
      if (biome === 'twisted' && k !== 0 && k !== 7) it.rotation.z += (rnd() - .5) * .35;
      g.add(it);
    }
  }

  if (seg.type === 'yfork' && biome !== 'dream_clouds') {
    // True curved Y-junction: two tangent-continuous Bézier ribbonGeo arms flowing smoothly from the trunk into each branch
    const isUrbY = biome === 'alley' || biome === 'street';
    const isYardY = biome === 'courtyard';
    const walkMatY = isUrbY ? mSidewalk : mGround;
    const roadMatY = isUrbY
      ? mAsphalt
      : isYardY
        ? ((typeof getRoadTextureMaterial === 'function' && getRoadTextureMaterial('cobble')) || mTrail)
        : mTrail;
    const roadWY = isUrbY ? (biome === 'street' ? 6.4 : 5.6) : (biome === 'woods' ? 5.2 : 5.4);
    const walkWY = isYardY ? 9.2 : flW;
    const smStart = trunkSp.at(-1);
    const smSplit = seg.sample(10.0);
    const f0 = fwdVec(seg.startYaw);

    for (let idx = 0; idx < 2; idx++) {
      const dir = idx === 0 ? 1 : -1;
      const bYaw = normYaw(seg.startYaw + dir * .68);
      const f1 = fwdVec(bYaw);
      const p0 = smStart.pos.clone();
      const p3 = smSplit.pos.clone().addScaledVector(smSplit.right, -dir * 2.5);
      const p1 = p0.clone().addScaledVector(f0, 3.2);
      const p2 = p3.clone().addScaledVector(f1, -3.2);

      const armSp = [];
      let accS = smStart.s, prevPt = null;
      const STEPS = 12;
      for (let i = 0; i <= STEPS; i++) {
        const u = i / STEPS, uu = 1 - u;
        const pos = new THREE.Vector3(
          uu * uu * uu * p0.x + 3 * uu * uu * u * p1.x + 3 * uu * u * u * p2.x + u * u * u * p3.x,
          uu * uu * uu * p0.y + 3 * uu * uu * u * p1.y + 3 * uu * u * u * p2.y + u * u * u * p3.y,
          uu * uu * uu * p0.z + 3 * uu * uu * u * p1.z + 3 * uu * u * u * p2.z + u * u * u * p3.z
        );
        const dx = 3 * uu * uu * (p1.x - p0.x) + 6 * uu * u * (p2.x - p1.x) + 3 * u * u * (p3.x - p2.x);
        const dz = 3 * uu * uu * (p1.z - p0.z) + 6 * uu * u * (p2.z - p1.z) + 3 * u * u * (p3.z - p2.z);
        const yaw = Math.atan2(-dx, -dz);
        if (prevPt) accS += pos.distanceTo(prevPt);
        prevPt = pos;
        armSp.push({ pos, yaw, s: accS });
      }
      const firstArm=g.children.length;
      if (hospital && biome === 'courtyard') {
        g.add(urbanStrip(seg,armSp,0,10.3,.008,'terrazzo',0x777f77,'courtyard-arm-walk'));
        g.add(urbanStrip(seg,armSp,0,5.4,.027,'paving',0x687273,'courtyard-arm-path'));
      } else if (fringe) {
        const p=u=>woodlandBlend(curCfg(),seg.trackStart+u*seg.len);
        g.add(urbanStrip(seg,armSp,0,u=>10.1-1.9*p(u),.010,'soil',u=>new THREE.Color(0x999587).lerp(new THREE.Color(0x5a5b43),p(u)),'fringe-arm-walk'));
        g.add(urbanStrip(seg,armSp,0,u=>6.4-1.2*p(u),.028,'asphalt',u=>new THREE.Color(0x686a66).lerp(new THREE.Color(0x635b4c),p(u)),'fringe-arm-path'));
      } else if (wilderness) {
        const m=u=>wildernessMix(curCfg(),seg.trackStart+u*seg.len);
        g.add(urbanStrip(seg,armSp,0,9.1,.008,'soil',u=>wildVergeTint(m(u)),'wild-arm-verge'));
        g.add(urbanStrip(seg,armSp,0,u=>wildernessRoadWidth(m(u)),.026,'trailDirt',u=>wildRoadTint(m(u)),'wild-arm-path'));
      } else if (dream) {
        const tint=u=>dreamFloorTint(biome,dreamProfile(biome,seg.trackStart+u*seg.len,GOAL).fracture);
        g.add(urbanStrip(seg,armSp,0,10.2,.008,biome==='dream_cracks'?'crackedTile':'terrazzo',tint,'dream-arm-verge'));
        g.add(urbanStrip(seg,armSp,0,dreamRoadWidth(biome),.028,dreamFloorMaterial(biome),tint,'dream-arm-path'));
      } else if (urban||composedStreet) {
        g.add(urbanStrip(seg,armSp,0,composedStreet?12.5:walkWY,.008,'paving',0xb0a99d,'urban-arm-walk'));
        g.add(urbanStrip(seg,armSp,0,roadWY,.026,'asphalt',0x676966,'urban-arm-road'));
      } else if (!hospital) {
        g.add(new THREE.Mesh(ribbonGeo(armSp, walkWY, 0), walkMatY));
        g.add(new THREE.Mesh(ribbonGeo(armSp, roadWY, biome === 'woods' ? .025 : .02), roadMatY));
      }
      for(const mesh of g.children.slice(firstArm)){
        if(wilderness&&useWildArt(curCfg())&&mesh.name==='wild-arm-path'&&typeof wildWidenPathStrip==='function'){
          wildWidenPathStrip(mesh,1.36);
        }
        splitJunctionMesh(mesh,seg.startYaw,smStart.pos,dir);
        if(wilderness&&useWildArt(curCfg())){
          const mix=wildernessMix(curCfg(),seg.trackStart+10);
          mesh.material=mesh.name==='wild-arm-path'?wildMaterials().roads[
            mix.rural>.32?'field':mix.swamp>.62?'wetMud':'trailDirt']:wildMaterials().verge;
        }
      }
    }
  }

  if (!seg.sirensChoice && (seg.type === 'fork' || seg.type === 'yfork' || seg.type === 'sideexit' || seg.type === 'plaza')) {
    const ms = seg.type === 'yfork' ? 10 : 11;
    const sm = seg.sample(ms), mk = new THREE.Mesh(new THREE.TorusGeometry(.55, .07, 6, 14), mSig);
    mk.position.copy(sm.pos).add(new THREE.Vector3(0, 2.8, 0)); mk.rotation.y = sm.yaw; g.add(mk);
  }

  if(wilderness&&finaleArtEnabled(curCfg()))buildFinaleDetails(seg,g);
  if(actOne)buildActOneDetails(seg,g);
  if (callingArt) buildCallingDetails(seg,g);

  if (!hospital && !fringe && !wilderness && isJunc && (biome === 'woods' || biome === 'courtyard' || biome === 'alley' || biome === 'street')) {
    const end = seg.sample(seg.len - .4);
    for (let i = 0; i < 6; i++) {
      const tProp = (biome === 'alley' || biome === 'street') ? alleyProp(1) : scenery(0);
      const lat = -3.8 + i * 1.5 + (rnd() - .5) * .4;
      tProp.position.copy(end.pos).addScaledVector(end.right, lat).addScaledVector(end.fwd, (rnd() - .5) * 1.2);
      tProp.rotation.y = end.yaw + (biome === 'alley' || biome === 'street' ? 0 : rnd() * 6.28);
      if (biome !== 'alley' && biome !== 'street') tProp.scale.setScalar(.9 + rnd() * .6);
      g.add(tProp);
    }
  }

  if (seg.type === 'haven') {
    buildHavenArch(seg, biome, rawBiome, urban, wilderness, dream);
  }
  applySchoolSirensArt(seg,actOne);
  applyG03HospitalArt(seg,biome,hospital&&!madhouseBaseline);
}


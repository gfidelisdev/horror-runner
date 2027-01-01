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
  return emergencyVehicle('vehicle_police', g, [2.1,1.9,4.6]);
}

function buildHavenArch(seg, biome, rawBiome, urban = false, wilderness = false, dream = false) {
  const sm = seg.sample(seg.len * .72);
  const arch = new THREE.Group(); arch.position.copy(sm.pos); arch.rotation.y = sm.yaw;
  if (biome === 'dream_clouds' && supportsDreamFlight(curCfg())) {
    buildJudgmentGate(arch,seg);
  } else if (biome === 'alley' && urban && isAlleyFinale(seg)) {
    buildUrbanDeadEnd(arch,seg);
  } else if (biome === 'alley') {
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
    // Keep the monster nested in the track for lifecycle/resource ownership,
    // but register its body and the rig's portal for the separate render pass.
    const vortex = cloneAsset('old_one_vortex', 1.0, 'Idle');
    if (vortex) {
      vortex.position.set(0, 0, -2);
      arch.add(vortex);
      let portal=null;
      vortex.traverse(o=>{if(o.isBone&&o.name==='Portal')portal=o;});
      arch.updateMatrixWorld(true);
      const bounds=new THREE.Box3().setFromObject(vortex), size=bounds.getSize(new THREE.Vector3());
      let anchor=portal;
      if(!anchor){
        anchor=new THREE.Object3D();
        const top=bounds.getCenter(new THREE.Vector3());
        top.y=bounds.max.y-size.y*.13;
        anchor.position.copy(vortex.worldToLocal(top));vortex.add(anchor);
      }
      // Aperture size tracks the loaded creature's actual normalized height.
      const radius=Math.max(.85,Math.min(2.2,size.y*.145));
      registerCallingVortex(seg,vortex,anchor,portal,radius,true);
    } else {
      const fallback=new THREE.Group();arch.add(fallback);
      const bd = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), mBlack); bd.scale.set(4.5, 7.5, 4); bd.position.set(0, 6.5, -2);
      fallback.add(bd);
      for (const sx of [-3.2, 3.2]) {
        const h = new THREE.Mesh(new THREE.ConeGeometry(.6, 7.5, 6), mBlack); h.position.set(sx, 12.5, -2); h.rotation.z = -sx * .16; fallback.add(h);
      }
      for (let i = 0; i < 7; i++) {
        const e = new THREE.Mesh(gEye, mEye); e.scale.setScalar(2.4); e.position.set((i - 3) * 1.1, 8.2 + Math.sin(i * 2) * 1.8, 1.8); fallback.add(e);
      }
      const anchor=new THREE.Object3D();anchor.position.set(0,13.9,-2);fallback.add(anchor);
      registerCallingVortex(seg,fallback,anchor,null,1.8,false);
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
    if(wilderness)buildWildernessGateBackdrop(arch,seg);
    else { const bld = new THREE.Mesh(new THREE.BoxGeometry(18, 10, 4), mWall); bld.position.set(0, 5, -7); arch.add(bld); }
    if(rawBiome==='act3_swamp_rural') {
      // Park beyond the gate so the road and capture approach remain clear.
      const ambulance=emergencyVehicle('vehicle_ambulance',new THREE.Group(),[2.15,2.6,5.0]);
      ambulance.position.set(6.5,0,-4.0);ambulance.rotation.y=-.65;arch.add(ambulance);
    }
    if(wilderness&&finaleArtEnabled(curCfg()))buildFinaleTowers(arch);
    const gateL = new THREE.PointLight(0xe8b460, 3.6, 30); gateL.position.set(0, 4.5, 2); arch.add(gateL);
  } else if (rawBiome === 'city_to_woods') {
    // Forest clearing ringed by dense trees & police cruisers (Chapter 3 arrest)
    if(wilderness)buildWildernessClearing(arch,seg);
    else {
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
  } else if (dream) {
    buildDreamHaven(arch,seg,biome);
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


// Independent deterministic facade rhythm; visual variety never consumes the
// gameplay RNG or changes collisions, lanes, safe paths or the finale trigger.
function alleyFacadeLayout(trackStart,len,side) {
  const profiles=[
    {type:'brick',height:6.8,tint:0xc39886},
    {type:'plaster',height:5.2,tint:0xb4b8a3},
    {type:'garage',height:4.6,tint:0x92999b},
    {type:'stone',height:7.4,tint:0x9aa1ad},
    {type:'boarded',height:6.1,tint:0x9e8078},
    {type:'service',height:5.7,tint:0x9aa98d}
  ];
  const distance=Number.isFinite(trackStart)?trackStart:0;
  const seed=Math.abs(Math.round(distance*13)+Math.floor(distance/12)*5+(side>0?17:4));
  const n=Math.max(1,Math.round(len/(side>0?6.6:8.7)));
  const widths=Array.from({length:n},(_,i)=>.75+((seed+i*37)%11)/20);
  const total=widths.reduce((a,b)=>a+b,0);
  let from=0;
  return widths.map((w,i)=>{
    const profile=profiles[(seed+i*(side>0?5:1))%profiles.length];
    const to=i===n-1?len:from+len*w/total;
    const result={...profile,from,to,height:profile.height+((seed+i*5)%7-3)*.13};
    from=to;return result;
  });
}

function buildAlleyFunnelFacades(seg,g,urban=false) {
  const box=new THREE.BoxGeometry(1,1,1),batches=new Map();
  const distance=Number.isFinite(seg.trackStart)?seg.trackStart:0;
  const material=(base,tint)=>{const m=base.clone();m.color.setHex(tint);m.bumpScale=Math.min(m.bumpScale,.024);return m;};
  const metal=material(mMetal,0x788583),trim=material(mStone,0x666c68);
  const wood=material(mWoodPainted,0x79644f),glass=material(mBlack,0x181d20);
  const patch=material(mStucco,0x777a71),back=material(mStucco,0x575b57);
  function wallPoint(side,s) {
    const sm=seg.sample(Math.max(0,Math.min(seg.len,s)));
    return sm.pos.clone().addScaledVector(sm.right,side*alleyWallHalfWidth(seg,s/seg.len));
  }
  // Align each piece to the actual tapered facade, not just to track yaw.
  // Positive depth points into the alley; details protrude at most .24 m.
  function detail(side,s,y,w,h,d,inset,mat) {
    const tangent=wallPoint(side,s+.04).sub(wallPoint(side,s-.04)).normalize();
    const normal=new THREE.Vector3(side*tangent.z,0,-side*tangent.x).normalize();
    const pos=wallPoint(side,s).addScaledVector(normal,inset);pos.y+=y;
    const q=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),Math.atan2(normal.x,normal.z));
    const matrix=new THREE.Matrix4().compose(pos,q,new THREE.Vector3(w,h,d));
    if(!batches.has(mat))batches.set(mat,[]);
    batches.get(mat).push(matrix);
  }
  function window(side,s,y,w,h,boarded=false,lit=false) {
    detail(side,s,y,w+.14,h+.14,.13,.055,trim);
    detail(side,s,y,w,h,.075,.13,lit?mAmber:glass);
    detail(side,s,y-h/2-.085,w+.24,.12,.36,.055,trim);
    if(boarded){
      for(const offset of [-.29,.24])detail(side,s,y+offset,w+.11,.19,.09,.18,wood);
    }else{
      detail(side,s,y,.075,h,.085,.17,metal);
      detail(side,s,y,w,.075,.085,.17,metal);
    }
  }
  for(const side of [-1,1]){
    const group=new THREE.Group();group.name='alley-funnel-wall';
    const layout=alleyFacadeLayout(distance,seg.len,side);
    group.userData.facadeLayout=layout;g.add(group);
    for(const [i,bay] of layout.entries()){
      const {from,to,height,type,tint}=bay,span=to-from,mid=(from+to)/2;
      const mat=urban?urbanFunnelMaterial(type,tint):material(type==='brick'||type==='boarded'?mBrickWall:type==='stone'?mStone:mStucco,tint);
      const count=Math.max(2,Math.ceil(span/.6));
      const samples=Array.from({length:count+1},(_,j)=>({...seg.sample(from+j/count*span),s:j/count*span}));
      const wall=new THREE.Mesh(wallGeo(samples,(_,u)=>side*alleyWallHalfWidth(seg,(from+span*u)/seg.len),0,height,distance+from),mat);
      if(urban){
        const uv=wall.geometry.attributes.uv, scale=3.2/URBAN_SURFACES[type==='brick'||type==='boarded'?'brick':type==='stone'?'concrete':'plaster'].size;
        for(let j=0;j<uv.count;j++)uv.setXY(j,uv.getX(j)*scale,uv.getY(j)*scale);
      }
      wall.name='facade-'+type;group.add(wall);
      // Real depth behind the wall and stepped rooflines, safely outside lanes.
      detail(side,mid,height*.5,span*.94,height,2.6,-1.60,back);
      detail(side,mid,height-.12,span*.96,.25,.42,-.08,trim);
      if(type==='brick'||type==='stone'){
        for(const frac of [.25,.75]){
          const x=from+span*frac;
          window(side,x,2.3,Math.min(1.25,span*.26),1.55,false,false);
          window(side,x,height-1.7,Math.min(1.18,span*.24),1.45,false,(i===1&&side<0&&type==='brick'));
        }
        if(type==='stone')for(const y of [.62,3.4])detail(side,mid,y,span*.94,.16,.19,.045,trim);
      }else if(type==='garage'){
        const w=Math.min(3.8,span*.74);
        detail(side,mid,1.35,w+.26,2.7,.16,.04,trim);
        detail(side,mid,1.33,w,2.62,.13,.11,metal);
        for(let j=1;j<=12;j++)detail(side,mid,j*.20,w,.038,.08,.19,trim);
        detail(side,mid,3.15,w+.35,.22,.44,0,trim);
      }else if(type==='boarded'){
        window(side,from+span*.28,2.0,Math.min(1.4,span*.27),1.6,true);
        window(side,from+span*.73,height-1.65,Math.min(1.3,span*.25),1.5,true);
        detail(side,from+span*.72,1.03,Math.min(1.2,span*.21),2.06,.18,.09,wood);
      }else{
        const x=from+span*.27;
        detail(side,x,1.12,1.15,2.24,.16,.09,wood);
        detail(side,x+span*.05,1.12,.09,.10,.11,.17,metal);
        window(side,from+span*.73,2.65,Math.min(1.25,span*.25),.95);
        if(type==='plaster'){
          detail(side,from+span*.66,.58,span*.43,1.16,.07,.03,patch);
          window(side,mid,height-1.15,Math.min(1.35,span*.3),.95);
        }else{
          detail(side,from+span*.75,1.0,.85,.9,.24,.10,metal);
          for(let j=0;j<5;j++)detail(side,from+span*.75,.72+j*.12,.70,.025,.08,.23,trim);
        }
      }
      // Asymmetric conduit, occasional amber lamp, no mirrored pilasters.
      if((i+(side>0?1:0))%2===0){
        detail(side,to-.22,height*.5,.095,height-.15,.105,.105,metal);
        const lamp=from+span*.60;
        detail(side,lamp,3.65,.29,.34,.21,.05,trim);
        detail(side,lamp,3.63,.19,.20,.085,.17,mAmber);
        detail(side,lamp,3.83,.34,.075,.32,.08,metal);
      }
    }
  }
  // Instance repeated details by material to keep draw calls bounded.
  for(const [mat,matrices] of batches){
    const mesh=new THREE.InstancedMesh(box,mat,matrices.length);
    matrices.forEach((matrix,i)=>mesh.setMatrixAt(i,matrix));
    mesh.instanceMatrix.needsUpdate=true;mesh.frustumCulled=false;
    mesh.name='alley-facade-detail-batch';g.add(mesh);
  }
  for(const s of [seg.len*.29,seg.len*.81]){
    const sm=seg.sample(s),w=alleyWallHalfWidth(seg,s/seg.len);
    const cable=new THREE.Mesh(new THREE.BoxGeometry(w*2,.035,.035),mBlack);
    cable.position.copy(sm.pos);cable.position.y+=4.8;cable.rotation.y=sm.yaw;g.add(cable);
  }
}

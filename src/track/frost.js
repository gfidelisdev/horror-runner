// All school routes use the same distance markers and converge at the fountain.
const FROST = Object.freeze({garden:240, school:1080, loop:1536, back:1632, cell:2184});
function frostDistance(seg,s,goal){
  return Math.max(0,Math.min(goal,seg.trackStart+s));
}
function frostAtExit(seg,s,goal){
  return seg?.type==='haven' && seg.trackStart===FROST.cell && seg.trackStart+s>=goal-1e-6;
}
function frostDreadFloor(d){return Math.min(.4,.1+d/8000);}
let frostNotice=null;
function clearFrostNotice(){
  frostNotice=null;
  const notice=$('frostNotice');
  if(notice){notice.hidden=true;notice.textContent='';delete notice.dataset.kind;}
}
function showFrostNotice(before,after,ring){
  const delta=Math.round(after*100)-Math.round(before*100);
  const change=delta ? tUI('hudDread')+' '+(delta>0?'+':'−')+Math.abs(delta)+'%' : tUI('frostFloor');
  frostNotice={kind:ring?'ring':'hit',label:tUI(ring?'frostRing':'frostHit')+' · '+change,remaining:1.45};
}
function updateFrostNotice(dt){
  if(!frostNotice)return;
  const el=$('frostNotice');
  if((frostNotice.remaining-=dt)<=0){clearFrostNotice();return;}
  if(el.textContent!==frostNotice.label || el.hidden){
    el.dataset.kind=frostNotice.kind;
    el.textContent=frostNotice.label;
    el.hidden=false;
  }
}
function frostSector(d) {
  if (d < FROST.garden) return 'ward';
  if (d < FROST.school) return 'garden';
  if (d < FROST.loop) return 'school';
  if (d < FROST.back) return 'loop';
  return d < FROST.cell ? 'return' : 'cell';
}
function frostCanSpawn(d) {
  return d < FROST.cell - 72 && (d < FROST.loop - 48 || d >= FROST.back + 48)
    && Math.abs(d - FROST.school) > 36 && Math.abs(d - FROST.garden) > 24;
}
function frostPiece(d) {
  const sector = frostSector(d);
  if (sector === 'cell') return {type:'haven', len:(2200 - FROST.cell) / .52};
  if (sector === 'loop') {
    // Two entry/exit arcs and five around the island. Equal radii make
    // the end coincide with the threshold, facing exactly the other way.
    const len = (FROST.back - FROST.loop) / 7;
    const arc = Math.round((d - FROST.loop) / len);
    return {type:'curve', len, dYaw:(arc === 0 || arc === 6 ? -1 : 1) * Math.PI / 3};
  }
  if (sector === 'garden' && d >= FROST.garden+24 && d < 1032) {
    const bend = [1,1,-1,-1,-1,-1,1,1][(d-FROST.garden-24)/24 % 8];
    return {type:'curve', len:24, dYaw:bend * .21};
  }
  return {type:'straight', len:24};
}
function nextFrostSegment(prev, distance) {
  const d = Math.abs(distance - FROST.back) < .001 ? FROST.back : distance;
  const piece = frostPiece(d);
  const seg = makeSeg(piece.type, prev ? prev.endPos : new THREE.Vector3(), prev ? prev.endYaw : 0,
    {...piece, parent:prev, trackStart:d, noMesh:true});
  seg.schoolRoute=prev?.schoolRoute || 'ground';
  seg.frostFork=d>=trackStartOffset ? schoolForkAt(d,seg.schoolRoute) : 0;
  seg.flightSteps=schoolFlightAt(d,seg.schoolRoute);
  if(seg.flightSteps){
    for(const sample of seg.samples)sample.pos.y+=schoolRise(sample.s);
    seg.endPos.copy(seg.samples.at(-1).pos);
  }
  // Register the tile after its warning and route decals have joined the group.
  buildFrost(seg);
  seg.frostIndex=prev?.frostIndex??0;
  nextSegDist = d + seg.len;
  if (piece.type === 'haven') havenSpawned = true;
  // Keep the approach free while the player reads the two doors.
  if (d >= trackStartOffset + 40 && !seg.frostFork && !schoolForkAt(d+24,seg.schoolRoute)
      && d!==SCHOOL.lobby+24) spawnOnSeg(seg);
  scene.add(ownTrackRoot(seg.group));
  return seg;
}
function initFrostTrack(offset) {
  // Reconstruct the previous tile for the chase camera on a mid-room retry.
  let anchor = Math.floor(offset / 24) * 24 - 24;
  if (anchor >= FROST.loop && anchor < FROST.back) anchor = FROST.loop - 24;
  curSeg = nextFrostSegment(null, anchor);
  while (curSeg.trackStart + curSeg.len <= offset + .001) {
    curSeg.next = nextFrostSegment(curSeg, curSeg.trackStart + curSeg.len);
    curSeg = curSeg.next;
  }
  segS = offset - curSeg.trackStart;
  curYaw = camYaw = curSeg.sample(segS).yaw;
  ensureTrackAhead();
}

function frostLabel(group, frame, label, y, z, w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#244441'; ctx.fillRect(0,0,512,128);
  ctx.strokeStyle = '#dec798'; ctx.lineWidth = 4; ctx.strokeRect(7,7,498,114);
  ctx.fillStyle = '#fff2ce'; ctx.font = 'bold 74px Georgia,serif'; ctx.textAlign = 'center';
  ctx.fillText(label,256,90,460);
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(w,h),
    new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(canvas)}));
  plate.position.copy(urbanLocalPoint(frame,0,y,z));
  plate.rotation.y = frame.yaw;
  group.add(plate);
}
function frostClock(add, y, z, r) {
  for (const [dz,scale,c] of [[0,1,0x344745],[.06,.9,0xfff5d9]]) {
    add('plaster',0,y,z+dz,r*2*scale,.09,r*2*scale,c,{cylinder:true,rx:Math.PI/2});
  }
  for (let i=0;i<12;i++) {
    const a=i*Math.PI/6;
    add('metal',Math.sin(a)*r*.73,y+Math.cos(a)*r*.73,z+.12,r*.05,r*.17,.032,0x303739,{rz:-a});
  }
  add('metal',r*.35,y,z+.14,r*.78,r*.07,.04,0x292832);
  add('metal',r*.22,y-r*.04,z+.16,r*.51,r*.12,.04,0x823327,{rz:-.17});
}
function frostPlane(add,x,y,z,scale) {
  for (const side of [-1,1]) {
    add('plaster',x+side*.19*scale,y,z,.42*scale,.024,.74*scale,0xfff9de,
      {ry:side*.42,rz:side*.23,rx:.14});
    add('plaster',x+side*.037*scale,y-.08*scale,z,.026,.18*scale,.73*scale,0xe2d7bd,
      {rz:-side*.35,rx:.14});
  }
}
function frostPlant(add,x,y,z,r) {
  add('tile',x,y+.33*r,z,.65*r,.66*r,.65*r,0xb47657,{cylinder:true});
  add('tile',x,y+.62*r,z,.76*r,.11*r,.76*r,0xcf906b,{cylinder:true});
  for (let i=-2;i<=2;i++) {
    add('foliage',x+i*.16*r,y+(1.23-.065*Math.abs(i))*r,z+Math.sin(i*4)*.22*r,
      .136*r,.68*r,.14*r,i%2?0x608958:0x365b44,{foliage:true,rz:-i*.41});
  }
}
function frostPortal(seg, batch, s, kind) {
  const frame = urbanFrameAt(seg.sample(s));
  const add = (...args)=>batch.shape(frame,...args);
  const school=kind==='school', cell=kind==='cell';
  for (const k of [-1,1]) {
    if (!cell) {
      add(school?'brick':'plaster',k*10,3.7,-.4,12,7.4,.8,school?0xad6547:0xe2d8bb);
      for (let i=0;i<4;i++) for(const y of [2,5.3]) {
        const x=k*(6.3+i*2.6);
        add('plaster',x,y,.04,1.65,2.4,.22,0xf1dec2);
        add('glass',x,y,.18,1.4,2.15,.12,0x476065);
        add('plaster',x,y,.27,.08,2.15,.08,0xc2c8b9);
        add('plaster',x,y+.19,.27,1.48,.08,.08,0xc2c8b9);
      }
      add('timber',k*2.7,6.88,.18,6.2,.34,1.35,0x414a43,{rz:-k*.38});
    }
    add('plaster',k*4.04,2,.43,.69,4,.89,0xf6e8cc);
    // Open leaves, flush to the sides of the route.
    add('timber',k*3.68,1.71,1.36,.18,3.42,2.65,school?0x732e25:0x336560);
    add('glass',k*3.575,2.26,1.36,.055,1.42,2.12,0x233f43);
    add('metal',k*3.49,1.15,2.41,.18,.49,.08,0xeac183);
  }
  add('plaster',0,cell?4.23:5.47,0,9.5,cell?1.45:3.9,1.25,0xf1e5c5);
  add('timber',0,3.56,.62,9.65,.18,.35,0x39524e);
  if(!cell) frostClock(add,5.92,.7,.96);
  const pt = LANG === 'pt-BR';
  const text = school ? (pt?'ESCOLA':'SCHOOL') : cell?'4 B':(pt?'ALA  4':'WARD  4');
  frostLabel(seg.group,frame,text,cell?4.04:4.28,.66,cell?1.85:4.1,cell?.74:1.03);
}
function frostHall(seg,batch,add,school,back) {
  const d=seg.trackStart, tile=d/24;
  const trim=school?0x73372d:back?0x477370:0x448378;
  const ivory=back?0xc4ccc3:0xe1ddca, brass=0xba985f;
  add('terrazzo',0,-.1,0,9,.2,24,school?0xb5a790:0xadb7ad);
  add('plaster',0,5,0,9,.22,24,ivory);
  // Small bays of waiting seats interrupt the regular rhythm of the ward.
  if(!school && tile%3!==0) {
    const k=back?1:-1;
    for(const z of [-5.24,-4.13,-3.02]){
      add('metal',k*3.63,.24,z,.42,.48,.54,0x50443c);
      add('tile',k*3.66,.54,z,.82,.14,.96,0xb59758);
      add('tile',k*4,.98,z,.12,.95,.96,0xb59758,{rz:-k*.13});
    }
  }
  for(const side of [-1,1]){
    const x=side*4.44;
    add('plaster',x,2.45,0,.19,4.98,24,school?0xe6cda6:ivory);
    add('tile',x-side*.12,.78,0,.12,1.56,24,trim);
    for(const y of [.13,1.59,4.63]) add('timber',x-side*.2,y,0,.17,.14,24,trim);
    add('tile',side*3.1,.006,0,.23,.012,24,trim);
    add('tile',side*2.91,.007,0,.04,.012,24,brass);
    for(let i=0;i<4;i++) {
      const z=9-i*6;
      const windowBay=side===(back?-1:1) && (i!==2 || tile%2===0);
      if(windowBay){
        add('timber',x-side*.21,2.67,z,.18,2.97,4.64,trim);
        add('lightPanel',x-side*.32,2.67,z,.055,2.69,4.29,school?0xebcfa4:back?0x99bcc0:0xc7dfda);
        for(const dz of [-1.08,0,1.08]) add('timber',x-side*.39,2.7,z+dz,.07,2.75,.07,ivory);
        add('timber',x-side*.4,3.26,z,.075,.083,4.38,ivory);
        add('plaster',x-side*.42,1.24,z,.48,.12,4.76,ivory);
        // Window mullions interrupt the pools of afternoon light.
        for(let j=0;j<4;j++) add('lightPanel',side*1.38,.019,z+.65-j*.96,5,.007,.81,
          school?0xd6b88e:back?0x829fa1:0xb9c9bd,{ry:-side*.22});
        if(!school) add('metal',x-side*.47,.92,z,.09,.09,5.68,brass);
      } else if(school && i%3!==0){
        for(let j=-2;j<=2;j++){
          const lz=z+j*.9, tint=(j+tile)%3===0?0x4a7882:0x355d6a;
          add('metal',side*3.97,1.34,lz,.72,2.68,.88,tint);
          for(let n=0;n<3;n++)add('metal',side*3.6,2.33-n*.105,lz,.04,.05,.54,0x172e33);
          add('metal',side*3.56,1.44,lz+.27,.08,.29,.07,brass);
        }
      } else {
        add('timber',x-side*.23,1.78,z,.25,3.56,2.29,trim);
        add('timber',x-side*.38,1.67,z,.1,3.34,2,school?0xa0633d:0x8caba0);
        add('metal',x-side*.45,2.39,z,.06,.85,1.31,0x434f4e);
        add('glass',x-side*.5,2.39,z,.046,.72,1.17,0x294247);
        add('metal',x-side*.55,1.17,z+.7,.14,.09,.33,brass);
        add('metal',x-side*.45,.31,z,.035,.5,1.96,0x68706a);
        if(!school && (tile%3===0 || i!==2)) frostPlant(add,side*3.81,0,z+2.1,.72);
      }
    }
  }
  for(const z of [-9,-3,3,9]) {
    add('timber',0,4.69,z+3,8.84,.41,.26,trim);
    add('metal',0,4.68,z,1.2,.25,2.8,0x455658);
    add('lightPanel',0,4.515,z,1.05,.09,2.62,0xe1e6ce);
  }
  if(tile%3===0 && d!==FROST.loop-24){
    add('metal',0,4.54,0,.08,.8,.08,brass);
    frostClock(add,4.23,0,.49);
  }
  if(tile%2===0 || school) frostPlane(add,(tile%2?1:-1)*2.88,3.78,5,.81);
  if(school && tile%3===1) frostMemory(seg, tile%2?1:-1);
  if(school && tile%3===2) {
    // An overturned classroom on the ceiling. The desks stay clear of all lanes.
    for(const k of [-1,1]) {
      add('timber',k*2.45,3.87,-5,1.71,.2,1.02,0x995b39);
      for(const dx of [-.69,.69]) for(const dz of [-.38,.38])
        add('metal',k*2.45+dx,4.43,-5+dz,.08,1,.08,0x284745);
      add('timber',k*2.45,4.06,-5,1.61,.22,.95,0x70452b);
    }
  }
  if(d===FROST.school) frostPortal(seg,batch,0,'school');
  if(d===FROST.back) frostPortal(seg,batch,0,'ward');
}

function frostMemory(seg,side) {
  const root = new THREE.Group(), frame=urbanFrameAt(seg.sample(14));
  root.position.copy(urbanLocalPoint(frame,side*3.12,0,0));
  root.rotation.y=frame.yaw-side*.49;
  seg.group.add(root);
  seg.memory={root, distance:seg.trackStart+14, side};
}
function updateFrost(d) {
  // Both corridors occupy the same coordinates. Exchange the sets when
  // the camera faces away, halfway around the fountain.
  const returning=d >= (FROST.loop+FROST.back)/2;
  // Cull beyond the fog instead of submitting all eight streamed tiles.
  const range=adaptiveGraphics.effective==='low'?88:116;
  const visible = seg => seg.trackStart-d<range &&
    (seg.trackStart+seg.len>d-22 || (frostSector(seg.trackStart)==='loop' && d<FROST.back+18)) &&
    (returning ? seg.trackStart >= FROST.loop : seg.trackStart < FROST.back);
  for(const seg of segs) {
    seg.group.visible=visible(seg);
    if(seg.overhead)seg.overhead.visible=d<seg.trackStart+seg.len;
    if(seg.warning)updateFrostWarning(seg.warning,d);
    const m=seg.memory;
    if(!m || !seg.group.visible || Math.abs(d-m.distance)>68) continue;
    if(!m.person) {
      m.person=cloneAsset(m.side===1?'bully_malachai':'delinquent_teen') || cloneAsset('delinquent_teen');
      if(m.person) m.root.add(m.person);
    }
    if(!m.creature) {
      m.creature=cloneAsset('monster_stalker',1.03);
      if(m.creature) m.root.add(m.creature);
    }
    if(m.person) m.person.visible=!m.creature || d < m.distance-12;
    if(m.creature) m.creature.visible=!m.person || d >= m.distance-12;
  }
  for(const list of [obs,sigs]) for(const obj of list) if(obj.seg) obj.m.visible=visible(obj.seg);
  const school=dreamSmooth(1040,1100,d)*(1-dreamSmooth(1500,1550,d));
  const garden=dreamSmooth(FROST.garden-32,FROST.garden+32,d)*(1-dreamSmooth(1030,1090,d));
  const outside=Math.max(garden,dreamSmooth(1500,1550,d)*(1-dreamSmooth(1600,1650,d)));
  scene.background.lerp(_tmpColC.setHex(0xb9ced2),outside);
  scene.background.lerp(_tmpColC.setHex(0xb49881),school*.72);
  hemi.intensity+=outside*.15;
  scene.fog.density+=outside*.003+school*.001;
}

function frostTree(add,x,z,r,rand) {
  add('forestBark',x,2.7*r,z,.62*r,5.4*r,.62*r,0x6b5945,{cylinder:true,rz:.08});
  for(let i=0;i<5;i++) {
    const a=i*2.4, dx=Math.sin(a), dz=Math.cos(a);
    add('forestBark',x+dx*r,4.23*r,z+dz*r,.26*r,3.24*r,.26*r,0x635240,
      {cylinder:true,ry:a,rx:.82});
    const green=[0x809258,0x587548,0xa7af63,0x678449,0x9aaf72][i];
    add('forestLeaf',x+dx*1.83*r,(5.6+rand()*1.9)*r,z+dz*1.83*r,
      2.95*r,2.2*r,2.54*r,green,{crown:true,ry:a});
  }
}
function frostGarden(seg,batch,add,rand) {
  const shadows=[];
  // The 160 small shrubs and blossoms per tile need just 20 faces each.
  // EnvironmentBatch copies their vertices immediately into the surface buffers.
  const sprig=new THREE.IcosahedronGeometry(1,0);
  // The enclosed ward opens in stages. The last pergola loses its roof
  // slats, and the beam shadows become the garden path's edging.
  const bay=(seg.trackStart-FROST.garden)/24;
  if(bay>=0 && bay<3){
    for(let i=0;i<4;i++){
      const f=urbanFrameAt(seg.sample(i*6+3));
      const part=(...args)=>batch.shape(f,...args);
      for(const k of [-1,1]){
        part('brick',4.13*k,2.1,0,.43,4.2,.43,0x8e543d);
        part('plaster',4.13*k,3.95,0,.68,.4,.68,0xd4c6a4);
        part('timber',4.13*k,4.25,0,.33,.34,6.3,0x325950);
        part('foliage',4.02*k,3.85,-1,.32,.76,1.24,0x497344,{foliage:true});
      }
      part('timber',0,4.34,0,9.6,.25,.38,0x375c56);
      for(let j=0;j<3-bay;j++){
        part('timber',0,4.54,j*1.38-1,8.8,.15,.27,0x50645a);
        part('paving',0,.015,j*1.38-1,7.7,.018,.39,0x887f65,{ry:-.12});
      }
    }
  }
  // The old glasshouse gives way to a brick cloister before the school.
  const glasshouse=bay>=8 && bay<=12, cloister=bay>=24 && bay<=28;
  if(glasshouse || cloister){
    for(let i=0;i<6;i++){
      const frame=urbanFrameAt(seg.sample(2+4*i));
      const span=(...args)=>batch.shape(frame,...args);
      for(const k of [-1,1]){
        if(glasshouse){
          span('metal',k*4.56,2.28,0,.17,4.56,.17,0x28463e);
          span('metal',k*4.56,4.56,0,.22,.17,4.42,0x28463e);
          span('metal',k*2.28,5.63,0,5.13,.15,.16,0x28463e,{rz:-k*.44});
          span('glass',k*2.28,5.72,0,4.99,.08,3.77,0x729d95,{rz:-k*.44});
          span('metal',k*3.64,4.48,0,.034,1.19,.034,0x3b443a);
          span('brick',k*3.64,3.88,0,.58,.33,.58,0x9f513c,{cylinder:true});
          span('forestLeaf',k*3.64,4.12,0,.47,.29,.47,0x498055,{crown:true});
        }else{
          span('brick',k*4.64,2.37,0,.78,4.74,.78,0x925639);
          span('plaster',k*4.64,3.69,0,1.17,.28,1.17,0xe1ceac);
          span('brick',k*4.64,4.56,0,.94,.85,4.61,0x88442e);
          for(const a of [-1,1])span('brick',k*4.64,3.71,a*.98,.72,.58,2.33,0x88442e,{rx:a*-.6});
        }
      }
      if(glasshouse)span('metal',0,6.66,0,.25,.25,4.24,0x28463e);
      else span('timber',0,4.9,0,9.4,.27,.32,0x533d2c);
    }
  }
  // Keep the path, lawns and edging attached to the streamed tile so
  // their geometry retires with it and contact shadows have a receiver.
  seg.group.add(urbanStrip(seg,seg.samples,0,64,-.04,'field',0x789458,'lawn'));
  seg.group.add(urbanStrip(seg,seg.samples,0,8,0,'paving',0xceba93,'garden-path'));
  for(const k of [-1,1]){
    seg.group.add(urbanStrip(seg,seg.samples,k*3.94,.28,.013,'brick',0xb5855f,'edging'));
    for(let i=0;i<3;i++) {
      const s=4+i*8, frame=urbanFrameAt(seg.sample(s));
      const local=(...args)=>batch.shape(frame,...args);
      const x=k*(6.8+rand()*3.8);
      if (i!==1) {
        frostTree(local,x,0,.7+.52*rand(),rand);
        frostTree(local,k*(14+5*rand()),2.3,.64+.56*rand(),rand);
        shadows.push({s,side:k,lat:Math.abs(x),width:11,depth:9});
      } else {
        for(let n=0;n<5;n++) {
          local('timber',k*(5.03+Math.min(n,2)*.22),.58+Math.max(0,n-2)*.24,0,.19,.15,3.36,0x995c36);
        }
        for(const dz of [-1.32,1.32]) {
          local('metal',k*5.24,.29,dz,.56,.58,.14,0x283f39);
          local('metal',k*5.56,.76,dz,.11,1.06,.11,0x283f39);
        }
        shadows.push({s,side:k,lat:5.3,width:2.9,depth:5.2});
      }
      if(i!==1) {
        local('brick',k*5.38,.17,0,1.68,.36,6.96,0xb07856);
        for(let j=0;j<10;j++){
          const z=j*.68-3.13;
          local('foliage',k*5.4,.52,z,.88,.42+rand()*.23,.68,0x657c45,{geometry:sprig});
          const petals=[0xffcb58,0xe98679,0xfff5d0,0xad83c9][(i+seg.trackStart/24)%4];
          for(let n=0;n<3;n++)local('plaster',k*(4.87+rand()*.98),.94+rand()*.25,z+rand()*.32,
            .14,.13,.14,petals,{geometry:sprig});
        }
      }
    }
    if(seg.trackStart%72===0){
      // Glimpses of the old brick hospital beyond the trees.
      add('brick',k*22,4.5,0,7,9,23,0xb77e57);
      add('timber',k*22,9,0,8,.5,24,0x495b57);
      for(let n=-3;n<=3;n++)for(const y of [2.6,6.51]) {
        add('plaster',k*18.4,y,n*3, .26,2.94,1.94,0xf0dfc1);
        add('glass',k*18.22,y,n*3,.19,2.59,1.61,0x497073);
        add('plaster',k*18.1,y,n*3,.1,.12,1.7,0xf0dfc1);
      }
    }
  }
  sprig.dispose();
  if(seg.trackStart%72===24)frostPlane(add,-3.14,3.77,1,1.22);
  buildUrbanContactShadows(seg,seg.group,shadows);
}
function frostRoundabout(seg,add,rand) {
  const index=Math.round((seg.trackStart-FROST.loop)/seg.len);
  // Persistent plaza belongs to the middle arc, in range on both approaches.
  if(index===3){
    const x=-seg.len*3/Math.PI;
    add('field',x,-.28,0,100,.4,100,0x96a16c);
    add('paving',x,-.12,0,36,.22,36,0xdecda9,{cylinder:true});
    add('brick',x,.19,0,16,.46,16,0xb98c69,{cylinder:true});
    add('marble',x,.47,0,16.4,.16,16.4,0xe0d4b7,{cylinder:true});
    add('water',x,.57,0,15.7,.09,15.7,0x699e9d,{cylinder:true});
    for(let i=0;i<3;i++){
      add('marble',x,1.33+i*1.2,0,1.75-i*.4,1.5,1.75-i*.4,0xd4c4a4,{cylinder:true});
      add('marble',x,2+i*1.2,0,6-i*1.61,.38,6-i*1.61,0xf9ead0,{cylinder:true});
      for(let j=0;j<12;j++){
        const a=j*Math.PI/6,r=2.88-i*.8;
        add('lightPanel',x+Math.cos(a)*r,1.26+i*1.2,Math.sin(a)*r,.092,1.3,.092,0xccebe6);
      }
    }
    for(let i=0;i<15;i++) {
      // The entrance lies on the negative local X axis. Keep its full
      // width free of trunks and overhanging crowns.
      const a=(i-7)*.32;
      frostTree(add,x+23*Math.cos(a),23*Math.sin(a),1.12+rand()*.5,rand);
    }
  }
  seg.group.add(urbanStrip(seg,seg.samples,0,8,index===6?.006:0,'paving',0xdecda9,'turn'));
  if(index>0&&index<6) {
    seg.group.add(urbanStrip(seg,seg.samples,3.89,.28,.014,'brick',0x975f46,'turn-edge'));
    for (const z of [-4,0,4])frostPlant(add,4.62,0,z,1.52);
  }
}
function frostCell(seg,batch,add) {
  const z=seg.len/2-20.6;
  add('terrazzo',0,-.1,z+10.3,9,.2,20.6,0xb9c0ae);
  add('plaster',0,5,z+10.3,9,.22,20.6,0xddd3b9);
  add('plaster',0,2.5,z,9,5,.22,0xd7d0b3);
  add('tile',0,.78,z+.12,9,1.55,.11,0x53766a);
  for(const k of [-1,1]){
    add('plaster',k*4.42,2.5,z+10.3,.22,5,20.6,0xe0d7bd);
    add('tile',k*4.29,.78,z+10.3,.12,1.56,20.6,0x53766a);
  }
  frostPortal(seg,batch,8.6,'cell');
  add('timber',0,3.19,z+.22,3.56,2.43,.18,0x576a63);
  add('lightPanel',0,3.19,z+.35,3.34,2.22,.14,0xfff9dc);
  for(let i=-3;i<=3;i++)add('metal',i*.48,3.19,z+.5,.07,2.36,.07,0x384948);
  add('plaster',0,2.01,z+.51,3.88,.15,.84,0xffeed5);
  for(const x of [-3.86,-1.26]){
    for(const dz of [.7,2.22])add('metal',x,.73,z+dz,.092,1.44,.092,0x264041);
    add('metal',x,1.39,z+1.46,.1,.1,1.62,0x264041);
  }
  add('metal',-2.56,.48,z+1.46,2.8,.16,1.65,0x24383e);
  add('plaster',-2.56,.72,z+1.46,2.72,.33,1.58,0xe8dfc9);
  add('tile',-2.05,.82,z+1.46,1.64,.29,1.68,0x779d9b);
  add('plaster',-3.46,1,z+1.46,.64,.29,1.23,0xfff2db,{rz:-.21});
  frostPlane(add,-3.4,1.32,z+1.5,.78);
  add('timber',3.04,.67,z+1,1.56,1.34,1.24,0x96603a);
  frostPlant(add,3.04,1.34,z+1,.78);
  for(let i=0;i<4;i++)add('timber',2.56+i*.21,2.99,z+.14,.034,.7,.03,0x655d49,{rz:i*.037});
  add('timber',2.88,3,z+.16,1.06,.04,.04,0x655d49,{rz:.46});
  frostLabel(seg.group,urbanFrameAt(seg.sample(20.4)),'4 B',1.56,.1,1.09,.46);
}
function buildFrost(seg) {
  const sector=frostSector(seg.trackStart), batch=new EnvironmentBatch();
  const frame=urbanFrameAt(seg.sample(seg.len/2));
  const add=(...args)=>batch.shape(frame,...args);
  const rand=environmentRandom(environmentSeed(420,Math.round(seg.trackStart)));
  if(seg.frostFork)schoolLobby(seg,batch,add);
  else if(seg.flightSteps)schoolStairs(seg,add,batch);
  else if(sector==='school' && seg.schoolRoute==='upper' && seg.trackStart<SCHOOL.exit)schoolGallery(seg,add);
  else if(sector==='garden') frostGarden(seg,batch,add,rand);
  else if(sector==='loop') frostRoundabout(seg,add,rand);
  else if(sector==='cell') frostCell(seg,batch,add);
  else frostHall(seg,batch,add,sector==='school',sector==='return');
  if(seg.trackStart===SCHOOL.exit){
    seg.overhead=new THREE.Group();
    seg.group.add(seg.overhead);
    frostLabel(seg.overhead,urbanFrameAt(seg.sample(21)),LANG==='pt-BR'?'SAÍDA':'EXIT',4.03,.3,4.08,.98);
  }
  batch.finish(seg.group,'frost-'+sector);
}

// Each slot is an encounter accepted by the speed-aware spacing planner.
// The first three teach the window, the low amber rail and the high blue rail.
// Change both the order and the kind of threat between wings. A split
// leaves the middle open. A hurdle or a lintel also permits a lane change.
const FROST_BEATS=[
  'enemy','jump','duck','passage','enemy','split','hurdle','duck',
  'enemy','lintel','jump','split','passage','enemy','hurdle','jump',
  'enemy','duck','lintel','passage','split','enemy','jump','hurdle',
  'duck','enemy','passage','jump','enemy','lintel','split','duck'
];
function frostBeat(index,side,wing=0){
  const i=(index+wing)%FROST_BEATS.length;
  const action=FROST_BEATS[i];
  return {action,safe:action==='split'?0:side*2.4,target:i%3===1?-side*2.4:0};
}

// A blurred profile and a palm pressed to the inner pane. The glass and
// mullions occlude the edges. A single texture serves the entire chapter.
let frostShadow;
function frostWarning(seg,s){
  const pane=seg.parent;
  if(!pane || pane.flightSteps || pane.frostFork || frostSector(pane.trackStart)!==frostSector(seg.trackStart))return;
  if(!frostShadow){
    const c=document.createElement('canvas');c.width=192;c.height=256;
    const ctx=c.getContext('2d');
    ctx.filter='blur(5px)';
    ctx.fillStyle='#10212b';
    ctx.beginPath();
    ctx.moveTo(18,267);ctx.lineTo(27,159);
    ctx.bezierCurveTo(30,119,61,123,66,106);
    ctx.bezierCurveTo(39,31,114,29,109,84);
    ctx.lineTo(116,96);ctx.lineTo(108,98);ctx.lineTo(105,112);ctx.lineTo(94,113);
    ctx.bezierCurveTo(92,130,114,118,128,171);
    ctx.lineTo(141,126);ctx.lineTo(155,125);ctx.lineTo(144,207);
    ctx.lineTo(122,213);ctx.lineTo(111,179);ctx.lineTo(121,267);
    ctx.fill();
    ctx.filter='blur(2px)';
    ctx.beginPath();ctx.ellipse(149,115,13,21,.2,0,Math.PI*2);ctx.fill();
    ctx.lineCap='round';ctx.lineWidth=5;ctx.strokeStyle='#122830';
    for(let i=-2;i<=2;i++){
      ctx.beginPath();ctx.moveTo(148+i*5,111);
      ctx.lineTo(150+i*11,74+i*i*5);ctx.stroke();
    }
    frostShadow=new THREE.CanvasTexture(c);
    protectTrackResources(frostShadow);
  }
  const side=seg.trackStart>=FROST.back?-1:1;
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(2.22,2.65),
    new THREE.MeshBasicMaterial({map:frostShadow,transparent:true,depthWrite:false}));
  // Slot 1 always has a window, including on odd-numbered tiles.
  const frame=urbanFrameAt(pane.sample(9));
  mesh.rotation.y=frame.yaw-side*Math.PI/2;
  mesh.position.copy(urbanLocalPoint(frame,side*4.074,2.66,0));
  mesh.name='frost-warning';
  mesh.visible=false;
  // Own it with the threat, since the preceding tile is already registered.
  seg.group.add(mesh);
  seg.warning={mesh,origin:mesh.position.clone(),direction:pane.sample(9).fwd,at:seg.trackStart+s};
}
function updateFrostWarning(w,d){
  const ahead=w.at-d;
  w.mesh.visible=ahead<54 && ahead>17;
  if(!w.mesh.visible)return;
  const p=dreamSmooth(0,1,(54-ahead)/37);
  w.mesh.position.copy(w.origin).addScaledVector(w.direction,reduceMotion?0:(p-.5)*1.85);
  w.mesh.material.opacity=.86*dreamSmooth(17,24,ahead)*(1-dreamSmooth(45,54,ahead));
}
function frostGuide(seg,s,x){
  const batch=new EnvironmentBatch(),frame=urbanFrameAt(seg.sample(s-3.3));
  if(seg.flightSteps){
    // Lay the marker over successive treads, not inside the staircase.
    for(let i=0;i<5;i++){
      const step=Math.max(0,Math.min(31,Math.floor((s-4-2)/.625)-i));
      const tread=urbanFrameAt(seg.sample(2+(step+1)*.625));
      batch.shape(tread,'lightPanel',x,.02,.32,1.65-i*.22,.02,.46,0x398481);
    }
    batch.finish(seg.group,'frost-safe');
    seg.frostSafe=x;
    return;
  }
  // A dark wedge in the projected light points through the open lane.
  for(let i=0;i<4;i++){
    batch.shape(frame,'lightPanel',x,.034,i*.89,1.6-i*.24,.01,.84,0x335954);
  }
  for(const side of [-1,1]){
    batch.shape(frame,'lightPanel',x+side*.23,.05,.78,.13,.014,.74,0xb8f6d5,{ry:side*.74});
  }
  batch.finish(seg.group,'frost-safe');
  seg.frostSafe=x;
}
function frostBarrier(seg,s,x,action,sector){
  const g=new THREE.Group(),batch=new EnvironmentBatch();
  const frame={origin:new THREE.Vector3(),yaw:0};
  const add=(...args)=>batch.shape(frame,...args);
  const dark=0x1a3036, wood=0x693f30;
  const garden=sector==='garden', school=sector==='school';
  let hw=3.79,hd=.37,yb=0,yt=.85;
  if(action==='passage'){
    // A closed pair of folding screens leaves one entire lane open.
    hw=2.25;yt=2.44;
    for(let k=-2;k<=2;k++){
      const dx=k*.89;
      add('metal',dx,1.35,0,.93,2.12,.26,dark);
      add(garden?'timber':'tile',dx,1.35,.15,.8,1.92,.08,garden?wood:0x386261);
      add('metal',dx,.17,0,.23,.27,.28,dark,{cylinder:true,rx:1.57});
      add('lightPanel',dx,1.27,.21,.85,.11,.03,0xdb8c68);
      for(let j=-1;j<=1;j++)add('metal',dx+j*.22,1.83,.22,.036,.6,.035,dark);
    }
  }else if(action==='duck'){
    yb=1.15;yt=3.3;
    for(const k of [-1,1])add('metal',k*3.72,1.64,0,.16,3.27,.34,dark);
    add('metal',0,2.31,0,7.52,1.73,.36,dark);
    for(let i=-4;i<=4;i++){
      add(garden?'timber':'tile',i*.81,2.32,.21,.74,1.63,.12,garden?wood:0x43626b);
    }
    add('metal',0,1.31,0,7.6,.32,.54,dark);
    add('lightPanel',0,1.23,.29,7.55,.13,.03,0x81deef);
  }else{
    // Connected laundry carts, desks or a brick planter, low enough to jump.
    for(const dx of LANES){
      add(garden?'brick':school?'timber':'metal',dx,.45,0,2.36,.64,.74,garden?0x743c2e:school?wood:0x29434a);
      for(const k of [-1,1])add('metal',dx+k*.93,.14,.15,.23,.26,.37,dark,{cylinder:true,rx:1.57});
      if(garden)for(let i=-2;i<=2;i++)add('foliage',dx+i*.43,.76,0,.26,.12,.25,0x41582c,{foliage:true});
    }
    add('metal',0,.71,.37,7.58,.26,.08,dark);
    add('lightPanel',0,.79,.422,7.56,.1,.03,0xffbc58);
  }
  if(action!=='passage'){
    const up=action==='jump';
    for(const dx of LANES)for(const k of [-1,1]){
      add('lightPanel',dx+k*.19,up?.39:1.93,.45,.53,.10,.04,up?0xffcc70:0xa6efff,{rz:k*(up?-.65:.65)});
    }
  }
  batch.finish(g,'frost-'+action);
  addObs(g,seg,s,x,{hw,hd,yb,yt,kind:'frost_'+action});
}
// Partial-width obstacles offer two solutions: change lanes or perform
// the indicated move. Keep the actual occupied width in the pacing planner.
function frostSideObstacle(seg,s,x,action,sector){
  const group=new THREE.Group(),batch=new EnvironmentBatch();
  const frame={origin:new THREE.Vector3(),yaw:0};
  const add=(...args)=>batch.shape(frame,...args);
  const yard=sector==='garden',school=sector==='school';
  const trim=0x213a3e,bronze=0xba8153,clay=0x874838;
  let hw=2.24,yb=0,yt=.86;
  if(action==='split'){
    hw=.99;yt=2.8;
    if(yard){
      // Paired stone urns with clipped yews leave a narrow central gap.
      add('brick',0,.42,0,1.75,.84,.84,clay);
      add('plaster',0,.87,0,1.94,.16,.91,0xbaad86);
      add('forestBark',0,1.3,0,.27,.86,.27,bronze);
      add('forestLeaf',0,1.99,0,.93,.89,.56,0x405530,{crown:true});
    }else{
      // A pair of open lockers or medicine cabinets.
      add('metal',0,1.39,0,1.93,2.78,.56,trim);
      for(let i=0;i<4;i++){
        add('timber',0,.22+i*.59,.33,1.77,.08,.24,bronze);
        for(let n=0;n<4;n++)add(school?'tile':'glass',-.62+n*.4,.45+i*.59,.33,
          school?.31:.18,.41,.16,(i+n)%2?clay:0xb1ac80,{cylinder:!school});
      }
      add('metal',.81*Math.sign(x),1.38,.49,.31,2.65,.11,0x557876,{ry:Math.sign(x)*.48});
    }
    add('lightPanel',0,1.07,.56,1.89,.1,.04,0xefa878);
  }else if(action==='hurdle'){
    if(yard){
      add('forestBark',0,.4,0,.8,4.45,.8,0x563427,{cylinder:true,rz:Math.PI/2});
      for(let i=0;i<6;i++)add('foliage',i*.7-1.75,.69,0,.38,.17,.36,0x516632,{foliage:true});
    }else{
      // Rollaway bed or overturned desk with a stack of fallen books.
      for(const k of [-1,1]){
        add('metal',k*1.83,.32,0,.15,.59,.16,trim);
        add('metal',k*1.83,.15,.11,.3,.22,.3,trim,{cylinder:true,rx:1.57});
      }
      add(school?'timber':'metal',0,.51,0,4.44,.23,.78,school?clay:trim);
      if(!school)add('plaster',0,.73,0,4.32,.24,.73,0xb5bcae);
      else for(let n=0;n<7;n++)add('tile',-1.8+n*.61,.73,0,.55,.21,.55,n%2?trim:bronze,{ry:n*.14});
    }
    add('lightPanel',0,.58,.415,4.42,.09,.03,0xffbd52);
  }else{
    yb=1.14;yt=3.1;
    for(const k of [-1,1])add('metal',k*1.87,3.44,0,.07,2.25,.07,trim);
    if(yard){
      add('timber',0,2.68,0,4.43,.36,.46,0x553832);
      for(let n=0;n<11;n++)add('forestLeaf',-2+n*.4,2,0,.28,.83,.29,0x3f582b,{crown:true});
    }else{
      add('timber',0,2.13,0,4.46,1.89,.23,bronze);
      add(school?'tile':'glass',0,2.13,.13,4.24,1.71,.1,trim);
      if(school)frostClock(add,2.2,.22,.66);
      else for(const k of [-1,1])add('lightPanel',0,2.2,.21,.29,1.08,.06,clay,{rz:k>0?1.57:0});
    }
    add('lightPanel',0,1.19,.39,4.44,.1,.07,0x87dfe9);
  }
  batch.finish(group,'frost-'+action);
  addObs(group,seg,s,x,{hw,hd:.49,yb,yt,kind:'frost_'+action});
}
function spawnFrostEncounter(seg,s,side){
  const sector=frostSector(seg.trackStart);
  const wing=seg.flightSteps?11:seg.schoolRoute==='upper' && sector==='school'?6:0;
  const {action,safe,target}=frostBeat(seg.frostIndex++,side,wing);
  seg.frostAction=action;
  if(action==='enemy'){
    if(sector==='school')mkBully(seg,s,target,true);
    else if(sector==='garden')mkMonster(seg,s,target);
    else mkStaff(seg,s,target,sector==='return'?'tentdoc':'nurse');
    const enemy=obs[obs.length-1];
    enemy.frostTarget=target;
    enemy.frostSide=sector==='return'?-1:sector==='garden'?side:1;
    enemy.attack=sector==='garden'?'pounce':sector==='school'?'feint':sector==='return'?'pursuit':'charge';
    enemy.impactS=s;
    if(sector!=='garden' && !seg.flightSteps)frostWarning(seg,s);
    frostGuide(seg,s,safe);
  }else if(action==='split'){
    for(const x of [-2.4,2.4])frostSideObstacle(seg,s,x,action,sector);
    frostGuide(seg,s,0);
  }else if(action==='hurdle'||action==='lintel'){
    frostSideObstacle(seg,s,-safe*.5,action,sector);
    frostGuide(seg,s,safe);
  }else if(action==='passage'){
    frostBarrier(seg,s,-safe*.5,action,sector);
    frostGuide(seg,s,safe);
  }else frostBarrier(seg,s,0,action,sector);
}

// Lock the announced lane before contact. This is distance-based so an
// intervening sprint, stumble or low frame rate cannot retarget the lunge.
function frostEnemyX(side,target,ds){
  const progress=dreamSmooth(0,1,(37-ds)/15);
  return side*3.38*(1-progress)+target*progress;
}
function updateFrostEnemy(o,ds,dt){
  // Always measure from the planned contact, even while the actor closes
  // the distance. At contact the rendered body and collision box coincide.
  const ahead=ds-(o.s-o.impactS);
  if(ahead>68 || ahead< -5)return ds;
  const jump=o.attack==='pounce',feint=o.attack==='feint';
  if(!o.aimed && ahead<=36){
    o.aimed=true;
    const wanted=LANES[lane];
    if(o.attack!=='charge' && wanted!==o.seg.frostSafe)o.frostTarget=wanted;
    if(feint && typeof playBullyTauntSfx==='function')playBullyTauntSfx();
  }
  const swing=dreamSmooth(22,29,ahead)*(1-dreamSmooth(29,37,ahead));
  const strike=dreamSmooth(1,6,ahead)*(1-dreamSmooth(6,13,ahead));
  const advance=dreamSmooth(1,jump?14:24,ahead);
  o.x=frostEnemyX(o.frostSide,o.frostTarget,ahead);
  if(feint)o.x-=o.frostSide*1.8*swing;
  o.s=o.impactS+Math.min(o.seg.len-o.impactS-.25,jump?4.5:5.8)*advance;
  const distance=ahead+o.s-o.impactS;
  // Retain the model's own arm, leg and tentacle animation. Its generic
  // steering is disabled for this chapter to protect the marked lane.
  o.upd(o,dt,distance);
  if(!reduceMotion){
    o.m.rotation.y-=o.frostSide*(feint?.52:.32)*swing;
    o.m.rotation.z=o.frostSide*.19*swing+.052*Math.sin(t*14);
    o.m.rotation.x=(jump?.45:.29)*strike-.09*swing;
    o.m.position.y+=jump?1.12*strike:feint?.4*swing:.07*Math.abs(Math.sin(t*13));
  }
  return distance;
}

// Share the existing adaptive-resolution scene target. UI is drawn separately.
let frostScreen, frostUniforms;
function renderFrostFrame(shore) {
  ensureVortexPost();
  if(!frostScreen) {
    frostScreen=new THREE.Scene();
    frostUniforms={
      picture:{value:_vortexRT.texture}, clock:{value:0}, coast:{value:0},
      pressure:{value:0}, motion:{value:1}, aspect:{value:1}
    };
    const material=new THREE.ShaderMaterial({
      uniforms:frostUniforms, depthTest:false, depthWrite:false,
      vertexShader:`
        varying vec2 coord;
        void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader:`
        uniform sampler2D picture;
        uniform float clock,coast,pressure,motion,aspect;
        varying vec2 coord;
        void main(){
          vec2 p=coord-.5;
          float edge=smoothstep(.16,.55,length(p*vec2(1.,1.04)));
          vec2 uv=coord;
          vec3 col;
          if(coast>.5){
            float strength=edge*(.35+.65*pressure)*motion;
            float wave=sin(uv.y*13.+clock*1.35)+.46*sin(uv.x*19.-clock*.73);
            uv+=strength*vec2(.031*wave,.12*p.x*sin(clock*.86+uv.y*6.));
            vec2 echo=vec2(.014,.01*wave)*strength;
            col=texture2D(picture,uv).rgb;
            col.r=mix(col.r,texture2D(picture,uv+echo).r,.74);
            col.b=mix(col.b,texture2D(picture,uv-echo).b,.87);
            col=mix(col,texture2D(picture,uv+echo*2.8).rgb,strength*.32);
            col*=1.-edge*vec3(.28,.13,.065);
          }else{
            // Keep the road sharp. Only the periphery scatters light.
            col=texture2D(picture,uv).rgb;
            if(edge>.02 && motion>.3){
              vec2 r=vec2(1./aspect,1.)*.004*edge;
              vec3 soft=texture2D(picture,uv+r).rgb+texture2D(picture,uv-r).rgb;
              col=mix(col,.5*soft,.48*edge);
            }
            col*=1.-edge*vec3(.13,.09,.07);
          }
          gl_FragColor=vec4(col,1.);
        }`
    });
    frostScreen.add(new THREE.Mesh(new THREE.PlaneGeometry(2,2),material));
  }
  const u=frostUniforms;
  u.coast.value=shore?1:0;
  u.clock.value=reduceMotion?0:t;
  u.pressure.value=Math.min(1,.78*dist/GOAL+.32*dread);
  u.motion.value=reduceMotion ? .21 : (!shore && adaptiveGraphics.effective==='low' ? 0 : 1);
  u.aspect.value=_vortexRT.width/_vortexRT.height;
  R.setRenderTarget(_vortexRT);
  R.render(scene,cam);
  R.setRenderTarget(null);
  R.render(frostScreen,_vortexPostCam);
}

// Two decisions on the same distance scale. The alternate wing is streamed
// only after commitment, so it cannot leak obstacles onto the other path.
const SCHOOL = Object.freeze({ lobby:1152, landing:1272, exit:1512, offset:10.4 });
function schoolForkAt(d,route){
  if(d===SCHOOL.lobby)return 1;
  if(d===SCHOOL.landing && route==='upper')return -1;
  return 0;
}
function schoolFlightAt(d,route){
  return route==='upper' && d===SCHOOL.lobby+24 ||
    route==='tower' && d>=SCHOOL.landing+24 && d<SCHOOL.exit;
}
function schoolRise(s){return Math.min(6,Math.max(0,(s-2)*.3));}
function schoolApproach(){
  for(let seg=curSeg;seg && seg.trackStart-dist<=48;seg=seg.next){
    if(seg.frostFork && !seg.chosen && seg.trackStart>=dist)return seg;
  }
  return null;
}
function chooseSchoolRoute(dir){
  const fork=schoolApproach();
  if(!fork || paused)return false;
  fork.schoolChoice=dir;
  return true;
}
function schoolNames(dir){
  const pt=LANG==='pt-BR';
  return dir===1 ? (pt?['Térreo','Subir']:['Ground floor','Go up'])
    : (pt?['Escadaria','Galeria']:['Stairwell','Gallery']);
}
function schoolControls(fork){
  const zones=$('forkTouchZones');
  const keys=lastInputMode==='touch'?['','']:lastInputMode==='gp'?['LB · ','RB · ']:['Q · ','E · '];
  const names=schoolNames(fork.frostFork);
  const selected=fork.schoolChoice || -fork.frostFork;
  zones.classList.add('on','school');
  zones.setAttribute('aria-hidden','false');
  for(const [i,id] of ['forkTouchL','forkTouchR'].entries()){
    const btn=$(id),chosen=selected===(i?1:-1);
    const title=keys[i]+names[i];
    if(btn.dataset.route!==title)btn.dataset.route=title;
    btn.classList.toggle('chosen',chosen);
    btn.setAttribute('aria-pressed',String(chosen));
  }
}
function clearSchoolControls(){
  const zones=$('forkTouchZones');
  if(!zones?.classList.contains('school'))return;
  zones.classList.remove('on','school');
  zones.setAttribute('aria-hidden','true');
  for(const id of ['forkTouchL','forkTouchR']){
    const btn=$(id);
    delete btn.dataset.route;
    btn.removeAttribute('aria-pressed');
    btn.classList.remove('chosen');
  }
}
function advanceSchoolFork(seg){
  if(!seg.chosen){
    seg.chosen=true;
    const turn=seg.schoolChoice===seg.frostFork;
    seg.doors[Number(turn)].visible=false;
    if(turn){
      seg.schoolRoute=seg.frostFork===1?'upper':'tower';
      const offset=SCHOOL.offset*seg.frostFork, right=rightVec(seg.startYaw);
      for(const sample of seg.samples){
        const u=sample.s/seg.len;
        sample.pos.addScaledVector(right,offset*dreamSmooth(0,1,u));
        sample.yaw-=Math.atan(offset*6*u*(1-u)/seg.len);
      }
      seg.endPos.copy(seg.samples.at(-1).pos);
    }
    seg.streamTail=seg;
  }
  // Spread the work over successive frames while crossing the foyer.
  const tail=seg.streamTail;
  if(!tail || (tail!==seg && tail.frostFork) || tail.trackStart>=seg.trackStart+192)return;
  if(!tail.next)tail.next=spawnNextFrom(tail);
  seg.streamTail=tail.next;
}
function schoolCamera(seg,s,eye,look){
  // Follow the pitch of the staircase, including the level landings.
  if(!seg.flightSteps && !seg.parent?.flightSteps && !seg.next?.flightSteps)return;
  const height=at=>at<0 && seg.parent ? seg.parent.sample(seg.parent.len+at).pos.y :
    at>seg.len && seg.next ? seg.next.sample(at-seg.len).pos.y : seg.sample(at).pos.y;
  const floor=height(s);
  if(!FP)eye.y+=height(s-6.2)-floor;
  look.y+=height(s+(FP?13:9))-floor;
}
function schoolLobby(seg,batch,add){
  const dir=seg.frostFork, center=dir*SCHOOL.offset*.5;
  const names=schoolNames(dir),brass=0xca9b52,green=0x21484b;
  add('terrazzo',center,-.12,0,19.4,.24,24,0xbcafa0);
  add('plaster',center,6,0,19.4,.24,24,0xd6c29a);
  add('brick',dir*9.7,2.95,11.88,10.4,6,.24,0x854d3d);
  add('tile',center,2.98,-11.86,1.58,6,.28,green);
  for(const side of [-1,1]){
    const x=center+side*9.6;
    add('brick',x,3,0,.2,6,24,0x995542);
    for(let i=0;i<4;i++){
      const z=9-i*6;
      add('tile',x-side*.18,3,z,.44,6,.54,green);
      add('lightPanel',x-side*.44,3.7,z,.14,1.45,.16,0xffe3ac);
      add('timber',center,5.78,z,19.2,.22,.3,green);
    }
  }
  // Set the crosspieces apart from the floor, which must stay visible
  // beneath the chase camera for a few metres after crossing the threshold.
  const overhead=new EnvironmentBatch();
  seg.overhead=new THREE.Group();
  seg.group.add(seg.overhead);
  const mid=urbanFrameAt(seg.sample(12));
  seg.doors=[];
  const exit=urbanFrameAt(seg.sample(24));
  for(const alt of [0,1]){
    const x=dir*SCHOOL.offset*alt;
    const frame={origin:urbanLocalPoint(exit,x,0,0),yaw:exit.yaw};
    const gate=new EnvironmentBatch(),root=new THREE.Group();
    for(const side of [-1,1]){
      add('timber',x+side*4.22,2.36,-11.83,.32,4.72,.35,green);
      gate.shape(frame,'timber',side*2.04,2,0,4.08,4,.18,0x593c2c);
      gate.shape(frame,'glass',side*2,2.46,.12,3.36,1.81,.12,0x396366);
      gate.shape(frame,'metal',side*.21,1.4,.16,.1,.67,.14,brass);
      for(let i=0;i<8;i++){
        const u=(i+.5)/8;
        const offset=alt?x*dreamSmooth(0,1,u):0;
        const turn=alt?-Math.atan(x*6*u*(1-u)/24):0;
        add('tile',offset+side*1.37,.015,12-u*24,.11,.02,3.35,alt?brass:green,{ry:turn});
      }
    }
    gate.finish(root,'school-doors');
    seg.group.add(root);seg.doors.push(root);
    overhead.shape(mid,'timber',x,5,-11.86,8.72,2,.32,green);
    const label=names[(alt?dir:-dir)>0?1:0];
    frostLabel(seg.overhead,frame,(alt?'↑  ':'')+label.toUpperCase(),4.88,.34,4.7,1.17);
  }
  overhead.finish(seg.overhead,'lintels');
  frostClock(add,3.24,-11.49,.6);
  frostPlant(add,center,0,-10.88,1.16);
  for(const side of [-1,1]){
    const edge=center+side*8.94;
    for(const z of [-6,0,6]){
      add('timber',edge,1.47,z,.73,2.94,4.2,0x633d2b);
      add('glass',edge-side*.38,1.72,z,.05,1.98,3.9,0x233f46);
      for(const dz of [-1.25,0,1.25]){
        const x=edge-side*.51;
        add('metal',x,1.07,z+dz,.48,.34,.51,brass);
        add('metal',x,1.48,z+dz,.11,.53,.11,brass);
        add('metal',x,1.87,z+dz,.56,.59,.56,brass,{cylinder:true});
      }
      add('lightPanel',edge-side*.55,2.59,z,.11,.1,3.8,0xffdea5);
    }
    // Keep the flags above the trophy cases, clear of both sight lines.
    for(const z of [-6,0,6]){
      add('timber',edge,5.56,z,.14,.12,1.84,brass);
      add('tile',edge,4.41,z,.07,2.25,1.55,side===dir?0x87362b:green);
      add('tile',edge-side*.05,3.49,z,.05,.12,1.54,brass);
      add('metal',edge-side*.06,4.5,z,.06,.61,.61,brass,{rx:.785});
    }
  }
}
function schoolStairs(seg,add,batch){
  const stage=(seg.trackStart-SCHOOL.landing-24)/24;
  const count=seg.schoolRoute==='tower'?stage+2:1;
  const late=count>=6,trim=late?0x692532:0x21464c;
  const lamp=late?0xff9568:0xffe8ba;
  // The batch is centred 3 m above the lower landing.
  add('terrazzo',0,-3.12,11,9,.24,2,0x968878);
  add('terrazzo',0,2.88,-11,9,.24,2,0x968878);
  for(let i=0;i<32;i++){
    const y=(i+1)*6/32-3,z=10-(i+.5)*20/32;
    add('terrazzo',0,y-.16,z,9,.32,.626,i%4===0?0x9e8d78:0xbcae97);
    add('metal',0,y-.019,z+.28,8.4,.043,.064,0x554937);
  }
  for(const k of [-1,1]){
    add('plaster',k*4.48,3,0,.24,13,24,late?0xb18d7d:0xc7b99d);
    add('timber',k*3.97,1.08,0,.14,.15,21,trim,{rx:Math.atan(.3)});
    for(let j=0;j<11;j++)add('metal',k*3.97,-2.51+j*.6,10-j*2,.09,1.17,.1,0x765836);
    for(let j=0;j<4;j++){
      const z=9-j*6,y=-z*.3;
      add('tile',k*4.29,y+2.85,z,.18,5.4,.32,trim);
      add('lightPanel',k*4.12,y+2.85,z,.16,1.38,.14,lamp);
      add('glass',k*4.32,y+2.4,z-2.54,.12,2.7,3.57,late?0x361f34:0x385766);
      for(let n=0;n<3;n++)add('metal',k*4.17,y+2.4,z-1.6-n,.11,2.7,.065,trim);
    }
  }
  add('plaster',0,6.6,0,9,.21,25.1,0x756b5c,{rx:Math.atan(.25)});
  seg.overhead=new THREE.Group();
  seg.group.add(seg.overhead);
  const crossbar=new EnvironmentBatch();
  crossbar.shape(urbanFrameAt(seg.sample(12)),'timber',0,7.9,-10.8,9,1.42,.35,trim);
  crossbar.finish(seg.overhead,'floor-number');
  const pt=LANG==='pt-BR';
  // A floor number that refuses to advance, then the impossible exit.
  const number=Math.min(6,count);
  const text=count===10?(pt?'SAÍDA':'EXIT'):(pt?'PISO  ':'FLOOR  ')+number;
  frostLabel(seg.overhead,urbanFrameAt(seg.sample(23)),text,4.85,.45,4.32,1.08);
  // Once the floor number stalls the same 3:15 clock keeps multiplying.
  if(late){
    frostPlane(add,1.85,3.8,-3,.9);
    for(let i=0;i<count-5;i++){
      const side=i%2?1:-1;
      const frame=urbanFrame(seg,5.5+3*i,side,4.04);
      frostClock((...args)=>batch.shape(frame,...args),2.74,0,.64);
    }
  }
}
function schoolGallery(seg,add){
  const trim=0x244a51;
  add('timber',0,-.1,0,9,.2,24,0x9b693d);
  add('plaster',0,5.6,0,9,.2,24,0xd7bc91);
  for(const k of [-1,1]){
    add('brick',k*4.46,2.8,0,.22,5.6,24,0x87503e);
    add('metal',k*3.1,.01,0,.09,.018,24,0xd7ac64);
  }
  for(let i=0;i<4;i++){
    const z=9-i*6;
    add('timber',0,5.23,z+2.9,9,.56,.31,trim);
    add('lightPanel',4.14,2.64,z,.075,3.8,4.68,0x99c7cf);
    for(const dz of [-1.44,0,1.44])add('timber',4.06,2.65,z+dz,.1,3.85,.09,trim);
    add('metal',0,4.91,z,.055,1.37,.055,0x433327);
    add('lightPanel',0,4.18,z,.45,.29,.45,0xffda8c,{cylinder:true});
    add('timber',-4,2,z,.71,4,5.74,0x553929);
    for(let j=0;j<5;j++){
      add('timber',-3.65,.26+j*.72,z,.34,.08,5.7,0xb38252);
      for(let n=0;n<9;n++){
        const c=(j*13+n+seg.trackStart/24+i)%5;
        add('tile',-3.61,.55+j*.72,z+2.41-n*.6,.18,.44+c*.046,.54,
          [0x87483a,0x35676c,0x896e36,0x67513a,0x493854][c]);
      }
    }
  }
  frostPlane(add,1.67,3.78,4,.9);
}

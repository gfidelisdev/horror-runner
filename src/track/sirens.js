// Physical road coordinates. The branch convention is +1 left, -1 right.
function sirensRoad(cfg){
  return cfg.id==='ch3_police_escape'&&!cfg.freeRoam&&!cfg.graphMap&&!cfg.editorLevel&&!cfg.customMapUrl;
}
// The playable start is 12 m into the first mesh. Everything before it
// belongs to the courtyard and is traversed only by the opening shot.
function schoolServiceLane(seg){
  const g=seg.group,b=new EnvironmentBatch(),frame=urbanFrameAt(seg.sample(0));
  const add=(key,x,y,s,w,h,d,color,rot)=>b.shape(frame,key,x,y,-s,w,h,d,color,rot);
  const yard=seg.lanes===1;
  g.add(new THREE.Mesh(ribbonGeo(seg.samples,86,-.14),mSide));
  g.add(new THREE.Mesh(ribbonGeo(seg.samples,yard?5:6.2,0),mSidewalk));
  g.add(new THREE.Mesh(ribbonGeo(seg.samples,yard?(_,u)=>2.45+1.75*Math.max(0,(u-.76)/.24):4.2,.023),mAsphalt));
  const wall=yard?2.18:3.12;
  const start=yard?7:0,end=seg.len;
  // Recessed classroom windows and stained masonry on the service side.
  add('brick',-wall-3.8,4.9,end/2,7.6,9.8,end,0x995445);
  add('concrete',-wall-3.8,9.9,end/2,8,.32,end,0xb8a48c);
  for(let floor=0;floor<3;floor++){
    const y=1.96+floor*3.12;
    add('concrete',-wall,y-1.12,end/2,.2,.21,end,0xad9986);
    for(let s=2;s<end-1;s+=4){
      add('metal',-wall+.04,y,s,.16,2.04,2.85,0x392f2c);
      for(const side of [-1,1])add('glass',-wall+.14,y,s+side*.68,.05,1.82,1.23,(s/2+floor)%3?0x263841:0x976039);
      add('metal',-wall+.18,y+.43,s,.06,.08,2.7,0x453b34);
    }
  }
  add('brick',wall+.22,1.36,(start+end)/2,.44,2.72,end-start,0x775347);
  add('concrete',wall+.22,2.76,(start+end)/2,.6,.17,end-start,0xa79480);
  for(let s=start+1;s<end;s+=4){
    add('concrete',wall,1.43,s,.28,2.86,.43,0x887d69);
    add('rustedMetal',-wall+.19,4.8,s,.12,9.6,.12,0x74513a,{cylinder:true});
  }
  if(!yard){b.finish(g,'sirens-two-lane-alley');return;}
  // Broad front entrance faces the street to the right of the service gate.
  add('paving',5,-.04,3,12,.08,8,0x988d80);
  add('asphalt',13,-.05,3,9,.08,42,0x544d51);
  add('brick',18,4,3,2,8,40,0x754334);
  for(let s=-12;s<=18;s+=3){
    add('glass',16.96,4.8,s,.12,2.2,1.7,0x334451);
    add('concrete',16.85,3.62,s,.32,.18,2,0x998477);
  }
  for(const side of [-1,1]){
    const s=3+side*3.45;
    add('brick',7.5,2,s,1,4,.92,0x844336);
    add('concrete',7.5,4.08,s,1.24,.22,1.18,0xb4a58c);
    add('lightPanel',6.97,3.36,s,.1,.52,.3,0xffae54);
    add('brick',4.6,1.45,3+side*4,6.4,2.9,.4,0x844336);
    const car=buildPoliceCruiser();
    car.position.copy(seg.sample(3).pos);
    car.position.x+=11.5;car.position.z+=side*2.5;
    car.rotation.y=-Math.PI/2+side*.27;
    g.add(car);
    add('brick',side*1.78,1.46,6.3,1.52,2.92,.38,0x774338);
    add('concrete',side*1.78,2.97,6.3,1.65,.16,.52,0xbab198);
    add('rustedMetal',side*1.02,1.28,6.3,.13,2.56,.16,0xa24c29);
  }
  add('metal',7.5,4.18,3,.42,.4,7.4,0x382d28);
  for(let i=0;i<10;i++)add('metal',0,.037,10+i*.085,3.8,.014,.045,0x342f2d);
  b.finish(g,'sirens-school-service-gate');
  const leaf=new EnvironmentBatch(),local={origin:new THREE.Vector3(),yaw:0};
  const iron=(x,y,w,h,rot={})=>leaf.shape(local,'rustedMetal',x,y,0,w,h,.085,0xac582c,rot);
  for(let i=0;i<13;i++){
    const x=.055+i*.151;
    iron(x,1.13,.058,2.12);
    iron(x,2.26,.12,.2,{cone:true});
  }
  for(const y of [.15,.92,2.1])iron(.96,y,1.92,.105);
  iron(.96,1.12,2.52,.09,{rz:.76});
  leaf.shape(local,'metal',1.68,1.13,.09,.34,.16,.15,0x3d332c);
  const gate=leaf.finish(g,'sirens-hinged-gate');
  gate.position.copy(seg.sample(6.3).pos);gate.position.x-=.96;
  gate.rotation.y=Math.PI/2;
  seg.schoolExit={gate,elapsed:0};
}

function sirensOpeningPose(age,comfort){
  const ease=(a,b)=>{const k=Math.min(1,Math.max(0,(age-a)/(b-a)));return k*k*(3-2*k);};
  const turn=comfort?Number(age>=1.6):ease(1.12,2.18);
  const reach=ease(2.65,3.04)*(1-ease(3.21,3.68));
  const opening=ease(3.02,3.92);
  const run=Math.max(0,Math.min(1,(age-3.48)/1.56));
  return {yaw:(turn-1)*Math.PI/2,reach,opening,
    s:3+2.78*ease(1.94,3.04)+6.22*run*run,run};
}
function beginSirensOpening(){
  if(!curSeg?.schoolExit){state='play';return;}
  state='sirens_intro';
  curSeg.schoolExit.elapsed=0;
  clearSirensControls();
  syncHudVisibility();
  updateSirensOpening(0);
}
function updateSirensOpening(dt){
  const shot=curSeg.schoolExit;
  const prev=shot.elapsed;
  shot.elapsed=Math.min(5.04,prev+dt);
  const a=shot.elapsed,p=sirensOpeningPose(a,reduceMotion);
  const pace=dt>0?(p.s-sirensOpeningPose(prev,reduceMotion).s)/dt:0;
  shot.gate.rotation.y=p.opening*Math.PI/2;
  g02SyncGateShadow(curSeg);
  scene.background.copy(bgBase);scene.fog.color.copy(bgBase);
  hemi.intensity=baseHemi;lampL.intensity=0;
  const entrance=curSeg.sample(3).pos;
  D.position.copy(entrance);D.position.x+=8.8;D.rotation.set(0,Math.PI/2,0);
  const pulse=reduceFlashes||reduceMotion?0:Math.cos(a*4*Math.PI);
  sirenRed.position.set(-1.4,2.3,2);sirenBlue.position.set(1.4,2.3,2);
  sirenRed.intensity=2.6+2.1*pulse;sirenBlue.intensity=2.6-2.1*pulse;
  for(const c of cops){
    c.g.position.set(c.cx*.69,0,0);c.g.rotation.set(0,0,0);
    c.legL.rotation.x=c.legR.rotation.x=0;
    if(c.model)c.model.rotation.y=Math.PI;
    updateResponseStaff(c.model,dt,false,0);
  }
  const foot=curSeg.sample(p.s).pos,forward=fwdVec(p.yaw);
  P.position.copy(foot);P.rotation.set(0,p.yaw,0);P.visible=!FP;
  phase+=pace*dt*.82;
  animatePlayerFrame(dt,0,{state:'play',speed:pace,sprint:false});
  const bones=activePlayerModel?.userData.rigBones;
  if(!FP&&p.reach>0){
    if(bones){
      playerPoseAxes();
      aimPlayerSegment(bones,'RightArm','RightForeArm',72,false,p.reach,8);
      aimPlayerSegment(bones,'RightForeArm','RightHand',88,false,p.reach,4);
    }else pArms[1].rotation.x=p.reach*1.4;
  }
  const pull=p.run*p.run;
  cam.position.copy(foot).addScaledVector(forward,FP?.2:-(1.7+4.5*pull));
  if(!FP)cam.position.addScaledVector(rightVec(p.yaw),.48*(1-pull));
  cam.position.y=FP?1.58:1.98+1.32*pull;
  const focus=foot.clone().addScaledVector(forward,FP?13:5+4*pull);
  focus.y=FP?1.3:1.4;cam.lookAt(focus);
  if(a>=5.04){
    camB=1;state='play';P.visible=true;
    for(const k in keysDown)keysDown[k]=false;
    updatePursuer(curSeg.sample(segS),0);
    syncHudVisibility();
  }
}

// null means no police, 0 blocks straight ahead, +/-1 blocks that side.
// A separate seed keeps route geometry and obstacle draws unchanged.
function sirensTrap(seg,seed){
  const roll=environmentRandom(environmentSeed('sirens-trap',seed,seg.trackStart))();
  if(seg.type==='sideexit')return roll<.28?0:roll<.48?seg.sideDir:null;
  const first=seg.parent?.special==='school_start'&&seg.parent.lanes===2;
  if(!first&&(seg.lastSirensForkTrap||roll>=.42))return null;
  return environmentRandom(environmentSeed('police',seed,seg.trackStart))()<.5?1:-1;
}

function sirensJunction(seg){
  const deadline=seg.type==='fork'?15.5:seg.len*.58;
  seg.sirensChoice={deadline,open:false};
  const side=sirensTrap(seg,runTrace?.seed??0);
  if(seg.type==='fork')seg.lastSirensForkTrap=side!==null;
  if(side===null)return;
  const forward=side===0;
  const root=new THREE.Group(),sm=seg.sample(forward?5:seg.type==='fork'?12:10);
  root.name=forward?'sirens-roadblock':'sirens-reflection';
  root.position.copy(sm.pos).addScaledVector(sm.right,-side*4.3);
  root.rotation.y=sm.yaw;
  root.visible=false;
  seg.group.add(root);
  const cars=forward?makeSirensCars(root):[];
  if(forward)for(const entry of cars){
    entry.door=sirensDoor(entry.car,entry.side);
    entry.officer=sirensOfficer(root,entry.side,false);
    entry.officer.actor.visible=false;
  }
  const lamps=forward?cars.flatMap(c=>c.lamps):sirensBeacons(root,false);
  seg.police={side,root,lamps,cars,deadline};
}

// The side street centres at s=10. Both the approach and the arrest use
// a frame at s=5, so local z=-15 puts the cordon 10 m past the crossing.
const SIRENS_STOP=15;
function sirensRamp(k){
  k=Math.max(0,Math.min(1,k));
  return k*k*(3-2*k);
}
function sirensConvoyPose(left,lead,side){
  // Distance rather than elapsed time keeps the stop aligned with the
  // junction even if Jacob sprints, stumbles or pauses on the approach.
  const k=Math.max(0,Math.min(1,1-left/lead));
  const drive=Math.min(1,k/(side<0?.72:.77));
  const turn=sirensRamp((drive-.61)/.39);
  return {depth:(side<0?36:40)*(1-drive)**1.55,
    turn:turn*1.36,lane:1.85+.71*turn+.64*Math.sin(turn*Math.PI),
    door:sirensRamp((k-.77)/.135),exit:sirensRamp((k-.83)/.17)};
}

function sirensOfficer(root,side,rear){
  const model=makeResponseStaff('police',side>0?1:0);
  const actor=model||cops[0].fb.clone();
  if(!model)protectTrackResources(actor);
  root.add(actor);
  return {actor,model,side,rear};
}

// A hinged panel and window on the side facing the runner. The vehicle
// asset is a single rigid shell, so the door also masks the exit step.
function sirensDoor(car,side){
  const hinge=new THREE.Group();
  hinge.position.set(side*1.04,0,.82);
  for(const [y,h,color] of [[.77,.72,0xd7d8d5],[1.35,.44,0x212b34],[.92,.12,0x182331]]){
    const panel=new THREE.Mesh(new THREE.BoxGeometry(h===.12?.084:.07,h,1.17),
      new THREE.MeshStandardMaterial({color,roughness:.56}));
    panel.position.set(0,y,-.585);
    hinge.add(panel);
  }
  car.add(hinge);
  hinge.visible=false;
  return hinge;
}

function moveSirensConvoy(seg,left,dt){
  const p=seg.police;
  if(!p.root.visible){
    p.lead=Math.max(1,left);
    p.root.visible=true;
    p.since=t;
    p.root.updateWorldMatrix(true,false);
  }
  for(const entry of p.cars){
    const {side,car,door,officer}=entry;
    const pose=sirensConvoyPose(left,p.lead,side);
    // Follow the actual continuation instead of driving through buildings
    // when the road bends beyond the interception point.
    if(pose.depth>0&&seg.next){
      let road=seg.next,d=pose.depth;
      while(d>road.len&&road.next){d-=road.len;road=road.next;}
      const sm=road.sample(d);
      car.position.copy(p.root.worldToLocal(sm.pos.addScaledVector(sm.right,side*pose.lane)));
      car.rotation.y=sm.yaw-seg.startYaw-side*pose.turn;
    }else{
      car.position.set(side*pose.lane,0,-SIRENS_STOP-pose.depth);
      car.rotation.y=-side*pose.turn;
    }
    door.visible=pose.door>0;
    door.rotation.y=-side*pose.door*1.12;
    const {actor,model}=officer;
    actor.visible=pose.exit>0;
    if(actor.visible){
      actor.position.set(side*(2.84-.36*pose.exit),-.42*(1-pose.exit),-SIRENS_STOP+.81+1.19*pose.exit);
      actor.rotation.y=-side*(.12+.34*pose.exit);
      updateResponseStaff(model,dt,true,2.8);
    }
  }
  flashSirens(p.lamps,t-p.since);
}

function approachSirensConvoy(start,s,dt){
  let distance=-s;
  for(let seg=start;seg&&distance<52;seg=seg.next){
    if(seg.sirensChoice&&!seg.chosen){
      const left=distance+seg.sirensChoice.deadline;
      if(seg.police?.side===0&&left<=52)moveSirensConvoy(seg,left,dt);
      break;
    }
    if(seg.type==='turn'||seg.type==='fork')break;
    distance+=seg.len;
  }
}

function makeSirensCars(root){
  return [-1,1].map(side=>{
    const car=buildPoliceCruiser();
    car.position.set(side*2.56,0,-14);
    car.rotation.y=-side*1.36;
    root.add(car);
    return {side,car,lamps:sirensBeacons(car,true)};
  });
}

function sirensBeacons(root,onRoof){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=64;
  const c=canvas.getContext('2d'),fade=c.createRadialGradient(32,32,0,32,32,32);
  fade.addColorStop(0,'#fff');fade.addColorStop(.34,'#ffffff77');fade.addColorStop(1,'#ffffff00');
  c.fillStyle=fade;c.fillRect(0,0,64,64);
  const map=new THREE.CanvasTexture(canvas);
  return [-1,1].map(sign=>{
    const props={map,color:sign<0?0xff1713:0x155aff,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending};
    const glow=new THREE.Sprite(new THREE.SpriteMaterial(props));
    glow.scale.setScalar(onRoof?1.8:4.6);
    glow.position.set(sign*(onRoof?.36:.54),onRoof?1.96:1.38,0);
    const pool=new THREE.Mesh(new THREE.PlaneGeometry(6,8),new THREE.MeshBasicMaterial(props));
    pool.rotation.x=-Math.PI/2;pool.position.set(sign*.5,.09,onRoof?0:1.15);
    root.add(glow,pool);
    return {glow,pool};
  });
}
function flashSirens(lamps,age){
  const steady=reduceFlashes||reduceMotion;
  const red=Math.cos(age*Math.PI*4)>=0;
  lamps.forEach(({glow,pool},i)=>{
    const k=steady?.73:((i%2===0)===red?1:0);
    glow.material.opacity=k;pool.material.opacity=.82*k;
  });
}

// Local -Z follows the selected street. Both cars brake across the lane
// before the officers approach. Keep the rear pair behind the running boy.
function sirensCapturePose(age,forward=false){
  const ease=(from,to)=>{
    const k=Math.min(1,Math.max(0,(age-from)/(to-from)));
    return k*k*(3-2*k);
  };
  const run=Math.min(1,age/1.82),brake=ease(.35,1.64);
  const runner=forward?-6.6-1.4*ease(0,.42):3.7-11.7*run*(2-run);
  return {runner,car:forward?-SIRENS_STOP:-23+9*brake,turn:forward?1.36:1.36*ease(.66,1.68),
    front:forward?ease(0,3.06):ease(1.55,3.56),rear:ease(.54,3.32),hands:ease(2.64,3.57),
    reach:ease(3.02,3.7),camera:ease(0,.52)};
}

let sirensCapture=null;
function clearSirensCapture(){
  if(!sirensCapture)return;
  releaseTrackRoot(sirensCapture.root);
  FP=sirensCapture.fp;
  updatePlayerAppearance();
  D.visible=curCfg().pursuer!=='none';
  sirensCapture=null;
}
function beginSirensCapture(junction,dir){
  const forward=dir===0;
  if(forward){
    moveSirensConvoy(junction,0,0);
    junction.chosen=true;
  }
  else{
    junction.police.root.visible=false;
    commitTurn(dir);
  }
  const root=new THREE.Group(),origin=curSeg.sample(forward?5:0);
  root.name='sirens-cordon';
  root.position.copy(origin.pos);
  root.rotation.y=origin.yaw;
  // A straight blockade is already in view and belongs to the junction.
  const cars=forward?junction.police.cars:makeSirensCars(root),officers=[];
  for(const entry of cars){
    officers.push(forward?entry.officer:sirensOfficer(root,entry.side,false));
    officers.push(sirensOfficer(root,entry.side,true));
  }
  scene.add(ownTrackRoot(root));
  root.updateMatrixWorld(true);
  sirensCapture={root,cars,officers,forward,lightAge:t-junction.police.since,age:0,fp:FP,from:P.position.clone(),
    camera:cam.position.clone(),rotation:cam.quaternion.clone()};
  state='sirens_capture';
  D.visible=false;
  for(const o of [...obs,...sigs])if(o.m)o.m.visible=false;
  FP=false;P.visible=true;updatePlayerAppearance();
  syncHudVisibility();$('staminaHud').style.display='none';
  for(const k in keysDown)keysDown[k]=false;
  playPoliceSiren(3.8,.1,false);
  updateSirensCapture(0);
}
function updateSirensCapture(dt){
  const shot=sirensCapture,root=shot.root;
  const age=shot.age+=dt,pose=sirensCapturePose(age,shot.forward);
  const world=(x,y,z)=>root.localToWorld(new THREE.Vector3(x,y,z));
  for(const {car,lamps,side} of shot.cars){
    car.position.set(side*2.56,0,pose.car);
    car.rotation.y=-side*pose.turn;
    flashSirens(lamps,shot.lightAge+age);
  }
  for(const {actor,model,side,rear} of shot.officers){
    const k=rear?pose.rear:pose.front;
    const x=side*((rear?1.4:2.48)*(1-k)+.68*k);
    const frontStart=shot.forward?-SIRENS_STOP+2:-12.55;
    const z=rear?3.1-10.48*k:frontStart+(-8.63-frontStart)*k;
    const pace=dt?Math.hypot(actor.position.x-x,actor.position.z-z)/dt:0;
    actor.position.set(x,0,z);
    actor.rotation.y=Math.atan2(-x,(rear?-1:1)*Math.max(.6,Math.abs(z+8)));
    actor.visible=rear||shot.forward||age>=1.48;
    updateResponseStaff(model,dt,pace>.15,pace,pose.reach);
    if(!model)for(const i of [3,4])actor.children[i].rotation.x=pace>.15?Math.sin(age*13+i*Math.PI)*.62:0;
  }
  const pace=shot.forward?Math.max(0,1-age/.42)*6.67:Math.max(0,1-age/1.82)*12.86;
  phase+=pace*dt*.82;
  P.position.copy(shot.from).lerp(world(0,0,pose.runner),pose.camera);
  P.rotation.set(0,root.rotation.y,0);
  animatePlayerFrame(dt,0,{state:'play',speed:pace,py:0,vy:0,pxVel:0,stumble:0,sprint:false});
  const bones=activePlayerModel?.userData.rigBones;
  if(bones&&pose.hands){
    playerPoseAxes();
    for(const side of ['Left','Right']){
      const sign=side==='Left'?-1:1;
      aimPlayerSegment(bones,side+'Arm',side+'ForeArm',65,false,pose.hands,sign*55);
      aimPlayerSegment(bones,side+'ForeArm',side+'Hand',-10,true,pose.hands,-sign*14);
    }
  }
  const follow=reduceMotion?1:pose.camera;
  const view=reduceMotion?world(0,5,6):world(3.6*pose.rear,3.25+pose.rear*1.85,pose.runner+6.7-1.1*pose.rear);
  cam.position.copy(shot.camera).lerp(view,follow);
  cam.lookAt(world(0,1.16,reduceMotion?-7:pose.runner-3.4+pose.rear*3.4));
  cam.quaternion.slerp(shot.rotation,1-follow);
  if(age>=4.18)die(null,'pursuer_caught');
}

// A fast runner can be one or two pieces upstream when the last second starts.
function sirensApproach(start,s,v){
  let remaining=-s;
  for(let seg=start;seg&&remaining<=v;seg=seg.next){
    const p=seg.sirensChoice||seg.police;
    if(p&&!seg.chosen){
      if(remaining+p.deadline<=v||p.open||p.root?.visible)return seg;
      return null;
    }
    remaining+=seg.len;
    if(seg.type==='turn'||seg.type==='fork')break;
  }
  return null;
}
function signalSirens(seg){
  const p=seg.police;
  if(!p.root.visible){p.root.visible=true;p.since=t;}
  flashSirens(p.lamps,t-p.since);
}
function sirensControls(seg){
  const optional=seg.type==='sideexit',q=seg.queuedTurn;
  const zones=$('forkTouchZones'),th=$('turnHint');
  zones.classList.add('on');
  zones.setAttribute('aria-hidden','false');
  for(const dir of [1,-1]){
    const btn=$(dir===1?'forkTouchL':'forkTouchR');
    btn.classList.toggle('chosen',q===dir);
    btn.style.visibility=optional&&dir!==seg.sideDir?'hidden':'';
  }
  const left=lastInputMode==='gp'?'LB':'Q',right=lastInputMode==='gp'?'RB':'E';
  const keys=lastInputMode==='touch'?'':('  ['+left+' / '+right+']');
  if(!seg.police){
    const hint=optional?(seg.sideDir>0?(q?'hintSideLeftOk':'hintSideLeft'):(q?'hintSideRightOk':'hintSideRight')):null;
    th.textContent=hint?tUI(hint):tUI(q===1?'hintLeftOk':'hintLeft')+' | '+tUI(q===-1?'hintRightOk':'hintRight');
    th.classList.add('on','sirens-choice');
    return;
  }
  const warning=(LANG==='pt-BR'?'Bloqueio policial':'Police roadblock');
  if(seg.police.side===0){
    const escape=seg.sideDir===1?'←':'→';
    const key=lastInputMode==='touch'?'':' ['+(seg.sideDir===1?left:right)+']';
    th.textContent='↑ '+warning+' · '+escape+key;
    th.classList.add('on','sirens-warning');
    return;
  }
  const arrow=seg.police.side===1?'←':'→';
  const label=seg.police.side===1?arrow+' '+warning:warning+' '+arrow;
  const straight=LANG==='pt-BR'?'Em frente':'Straight';
  th.textContent=label+(optional?' · ↑ '+straight:keys);
  th.classList.add('on','sirens-warning');
}
function clearSirensControls(){
  const th=$('turnHint');
  if(!th.classList.contains('sirens-warning')&&!th.classList.contains('sirens-choice'))return;
  th.classList.remove('sirens-warning','sirens-choice','on');
  $('forkTouchL').style.visibility=$('forkTouchR').style.visibility='';
  $('forkTouchZones').classList.remove('on');
  $('forkTouchZones').setAttribute('aria-hidden','true');
}

// Keep the authored encounter plane and its spacing. Start further down
// the same road segment, then run at the lane occupied during the approach.
function sirensIntercept(o,dt,ds,playerX){
  const lead=ds-(o.s-o.contactS);
  const u=Math.max(0,Math.min(1,(38-lead)/37));
  o.s=o.contactS+o.runway*(1-u*u*(3-2*u));
  if(lead<=11&&!o.locked){o.locked=true;o.targetX=o.x;}
  if(!o.locked)o.targetX=Math.max(-2.4,Math.min(2.4,playerX));
  const reach=(lead<14?5.8:4.6)*dt;
  o.x+=Math.max(-reach,Math.min(reach,o.targetX-o.x));
  return lead<9;
}

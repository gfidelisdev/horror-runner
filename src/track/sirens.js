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

function sirensBlockade(seg){
  const side=seg.type==='sideexit'?seg.sideDir:
    environmentRandom(environmentSeed('police',runTrace?.seed??0,seg.trackStart))()<.5?1:-1;
  const root=new THREE.Group(),sm=seg.sample(seg.type==='fork'?12:10);
  root.name='sirens-roadblock';
  root.position.copy(sm.pos).addScaledVector(sm.right,-side*4.65);
  root.rotation.y=sm.yaw;
  const lamps=[];
  for(const sign of [-1,1]){
    const color=sign<0?0xff1b17:0x186aff;
    const lamp=new THREE.Mesh(new THREE.BoxGeometry(.66,.27,.36),new THREE.MeshBasicMaterial({color}));
    lamp.position.set(sign*.36,1.94,0);
    const glow=new THREE.Sprite(new THREE.SpriteMaterial({color,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));
    glow.scale.set(3.3,2.25,1);
    glow.position.copy(lamp.position);
    const canvas=document.createElement('canvas');canvas.width=canvas.height=64;
    const c=canvas.getContext('2d'),fade=c.createRadialGradient(32,32,0,32,32,32);
    fade.addColorStop(0,'#fff');fade.addColorStop(.34,'#ffffff66');fade.addColorStop(1,'#ffffff00');
    c.fillStyle=fade;c.fillRect(0,0,64,64);
    glow.material.map=new THREE.CanvasTexture(canvas);
    const pool=new THREE.Mesh(new THREE.PlaneGeometry(5,7),new THREE.MeshBasicMaterial({
      map:glow.material.map,color,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));
    pool.rotation.x=-Math.PI/2;pool.position.set(sign*.36,.09,1.1);
    root.add(lamp,glow,pool);lamps.push({lamp,glow,pool});
  }
  const cruiser=buildPoliceCruiser();
  cruiser.rotation.y=side*.12;
  root.add(cruiser);
  root.visible=false;seg.group.add(root);
  seg.police={side,root,lamps,deadline:seg.type==='fork'?15.5:seg.len*.58};
}

// A fast runner can be one or two pieces upstream when the last second starts.
function sirensApproach(start,s,v){
  let remaining=-s;
  for(let seg=start;seg&&remaining<=v;seg=seg.next){
    if(seg.police&&!seg.chosen){
      const p=seg.police;
      if(remaining+p.deadline<=v||p.root.visible)return seg;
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
  const steady=reduceFlashes||reduceMotion;
  const pulse=steady?0:Math.cos((t-p.since)*Math.PI*4);
  p.lamps.forEach(({lamp,glow,pool},i)=>{
    const k=steady?1:.54+(i?-.46:.46)*pulse;
    lamp.material.color.setHex(i?0x186aff:0xff1b17).multiplyScalar(k);
    glow.material.opacity=k;pool.material.opacity=.68*k;
  });
}
function sirensControls(seg){
  const optional=seg.type==='sideexit',q=seg.queuedTurn;
  const zones=$('forkTouchZones'),th=$('turnHint');
  zones.classList.add('on');
  for(const dir of [1,-1]){
    const btn=$(dir===1?'forkTouchL':'forkTouchR');
    btn.classList.toggle('chosen',q===dir);
    btn.style.visibility=optional&&dir!==seg.sideDir?'hidden':'';
  }
  const left=lastInputMode==='gp'?'LB':'Q',right=lastInputMode==='gp'?'RB':'E';
  const keys=lastInputMode==='touch'?'':('  ['+left+' / '+right+']');
  const warning=(LANG==='pt-BR'?'Bloqueio policial':'Police roadblock');
  const arrow=seg.police.side===1?'←':'→';
  const label=seg.police.side===1?arrow+' '+warning:warning+' '+arrow;
  const straight=LANG==='pt-BR'?'Em frente':'Straight';
  th.textContent=label+(optional?' · ↑ '+straight:keys);
  th.classList.add('on','sirens-warning');
}
function clearSirensControls(){
  const th=$('turnHint');
  if(!th.classList.contains('sirens-warning'))return;
  th.classList.remove('sirens-warning','on');
  $('forkTouchL').style.visibility=$('forkTouchR').style.visibility='';
  $('forkTouchZones').classList.remove('on');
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

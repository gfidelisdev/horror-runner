// Physical road coordinates. The branch convention is +1 left, -1 right.
function sirensRoad(cfg){
  return cfg.id==='ch3_police_escape'&&!cfg.freeRoam&&!cfg.graphMap&&!cfg.editorLevel&&!cfg.customMapUrl;
}
function schoolServiceLane(seg){
  const g=seg.group,b=new EnvironmentBatch(),frame=urbanFrameAt(seg.sample(0));
  const add=(key,x,y,s,w,h,d,color,rot)=>b.shape(frame,key,x,y,-s,w,h,d,color,rot);
  g.add(new THREE.Mesh(ribbonGeo(seg.samples,86,-.14),mSide));
  g.add(new THREE.Mesh(ribbonGeo(seg.samples,8,0),mSidewalk));
  g.add(new THREE.Mesh(ribbonGeo(seg.samples,6.2,.023),mAsphalt));
  // Classroom wing along the left, service wall opposite. The walls end
  // short of the avenue so its sidewalks are visible through the opening.
  add('brick',-8.1,4.9,21,8,9.8,42,0x995445);
  add('concrete',-8.1,9.9,21,8.5,.32,42.4,0xb8a48c);
  for(let floor=0;floor<3;floor++){
    const y=1.96+floor*3.12;
    add('concrete',-4.05,y-1.12,21,.27,.21,42,0xad9986);
    for(let i=0;i<10;i++){
      const s=2.1+i*4.14;
      add('metal',-4.03,y,s,.16,2.04,2.85,0x392f2c);
      for(const side of [-1,1])add('glass',-3.93,y,s+side*.68,.05,1.82,1.23,(i+floor)%4?0x263841:0x976039);
      add('metal',-3.88,y+.43,s,.06,.08,2.7,0x453b34);
    }
  }
  add('brick',4.24,1.36,22,.55,2.72,44,0x775347);
  add('concrete',4.24,2.76,22,.72,.17,44,0xa79480);
  for(let i=0;i<11;i++){
    add('concrete',3.94,1.43,i*4.3,.35,2.86,.43,0x887d69);
    add('rustedMetal',-3.78,4.8,i*4.1,.12,9.6,.12,0x74513a,{cylinder:true});
  }
  for(const side of [-1,1]){
    const x=side*3.48;
    add('brick',x,1.95,19,.56,3.9,.64,0x884132);
    add('concrete',x,3.97,19,.68,.2,.76,0xb3a285);
    add('lightPanel',x,3.53,18.65,.28,.38,.12,0xffb45f);
    for(let i=0;i<=16;i++){
      const s=19.4+i*.19;
      add('rustedMetal',x,1.73,s,.077,3.22,.077,i%3?0x864125:0xc86f35);
      add('rustedMetal',x,3.45,s,.135,.26,.135,0xad5c32,{cone:true});
    }
    for(const y of [.28,1.12,3.04])add('rustedMetal',x,y,20.92,.15,.14,3.28,0xb9693e);
    add('rustedMetal',x,1.64,20.92,.11,.12,4.1,0x984524,{rx:side*.7});
    for(const y of [.42,2.85])add('metal',x,y,19.34,.26,.32,.26,0x42322e,{cylinder:true});
    for(let i=0;i<5;i++)add('paving',side*3.32,.046,25+i*4,.39,.05,3.95,0x827d70);
  }
  for(let i=0;i<12;i++)add('metal',0,.039,23+i*.085,6.2,.015,.045,0x342f2d);
  b.finish(g,'sirens-school-service-gate');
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

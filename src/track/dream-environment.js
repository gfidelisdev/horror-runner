// Sprint 12 — original surreal environments for Act II. Visual geometry only.
const DREAM_RUN_IDS=['act2_1_jacob','act2_2_shutter','act2_4_cracks'];
function supportsDreamEnvironment(cfg){
  return DREAM_RUN_IDS.includes(cfg?.id)&&!cfg.editorLevel&&!cfg.customMapUrl&&!cfg.graphMap&&!cfg.freeRoam;
}
function supportsDreamFlight(cfg){
  return cfg?.id==='act2_3_clouds'&&!cfg.editorLevel&&!cfg.customMapUrl&&!cfg.graphMap&&!cfg.freeRoam;
}
function dreamSmooth(a,b,x){const p=Math.max(0,Math.min(1,(x-a)/(b-a)));return p*p*(3-2*p);}
function dreamProfile(biome,d,goal){
  const p=Math.max(0,Math.min(1,d/Math.max(1,goal)));
  if(biome==='dream_jacob')return {p,fracture:.22+.78*p,sector:p<.23?'intake':p<.48?'machinery':p<.74?'inversion':'deep-sedation'};
  if(biome==='dream_shutter')return {p,fracture:0,sector:p<.22?'arrival':p<.49?'infirmary':p<.77?'cliffwalk':'fogbound'};
  if(biome==='dream_clouds')return {p,fracture:dreamSmooth(.20,.86,p)*(1-.65*dreamSmooth(.90,1,p)),sector:p<.20?'paradise':p<.45?'fissures':p<.70?'memory':p<.90?'intrusion':'false-dawn'};
  return {p,fracture:dreamSmooth(.12,.92,p),sector:p<.25?'clean-ward':p<.50?'hairline':p<.75?'rupture':'collapse'};
}
function dreamSites(seg,biome,goal){
  const profile=dreamProfile(biome,(seg.trackStart||0)+seg.len*.5,goal),sites=[];
  const junction=['fork','turn','yfork','sideexit','plaza'].includes(seg.type);
  for(const side of [-1,1]){
    const seed=environmentSeed('dream-site',biome,Math.round(seg.trackStart||0),Math.round(seg.startPos?.x||0),Math.round(seg.startPos?.z||0),side);
    const r=environmentRandom(seed),spans=biome==='dream_jacob'?madhouseWallSpans(seg,side):junction?[]:[[seg.isBranchStart?Math.min(14,seg.len):0,seg.len]];
    for(const [a,b] of spans){
      if(b-a<3.2)continue;
      const count=Math.max(1,Math.round((b-a)/(biome==='dream_jacob'?5.9:8.4))),w=(b-a)/count;
      for(let i=0;i<count;i++){
        const s=a+(i+.5)*w;
        sites.push({s,side,width:w-.34,seed:Math.floor(r()*4294967296)});
      }
    }
  }
  return {profile,sites,junction};
}
function dreamFloorTint(biome,u){
  if(biome==='dream_jacob')return new THREE.Color(0x8d7770).lerp(new THREE.Color(0x74605b),u*.55);
  if(biome==='dream_shutter')return new THREE.Color(0x919b9d);
  return new THREE.Color(0xc9d0d4).lerp(new THREE.Color(0x96929b),u*.50);
}
function dreamFloorMaterial(biome){return biome==='dream_jacob'?'tile':biome==='dream_shutter'?'paving':'marble';}
function dreamRoadWidth(biome){return biome==='dream_jacob'?6.0:5.4;}
function dreamGround(seg,g,sp,trunkSp,biome,profile){
  const w=biome==='dream_jacob'?10.45:biome==='dream_shutter'?10.0:10.55,key=dreamFloorMaterial(biome);
  const tint=u=>{
    const d=seg.trackStart+u*seg.len,c=dreamFloorTint(biome,dreamProfile(biome,d,GOAL).fracture);
    return biome==='dream_jacob'?c.multiplyScalar(.80+.20*(.5+.5*Math.cos(d*Math.PI/3))):c;
  };
  const walkKey=biome==='dream_cracks'?'crackedTile':biome==='dream_jacob'?'terrazzo':'saltStone';
  if(seg.type!=='stairs'){
    g.add(urbanStrip(seg,trunkSp,0,w,.006,walkKey,tint,'dream-verge'));
    g.add(urbanStrip(seg,trunkSp,0,dreamRoadWidth(biome),.024,key,tint,'dream-path'));
  }else{
    const b=new EnvironmentBatch(),steps=16,dy=seg.endPos.y-seg.startPos.y;
    for(let i=0;i<steps;i++){
      const f=urbanFrameAt(seg.sample((i+.5)/steps*seg.len));
      b.shape(f,key,0,-.10,0,w-.22,Math.abs(dy/steps)+.22,seg.len/steps+.13,tint(.5));
      b.shape(f,biome==='dream_jacob'?'rustedMetal':'concrete',0,.035,-seg.len/steps*.46,dreamRoadWidth(biome),.034,.10,0x85817d);
    }
    b.finish(g,'dream-stairs');
  }
  if(biome==='dream_cracks'){
    // The running strip remains continuous; the edge is a fractured suspended slab.
    for(const side of [-1,1]){
      const geo=wallGeo(sp,side*(w*.5),-.78,0,seg.trackStart);
      g.add(madhouseColorGeo(geo,'stoneRough',profile.fracture>.55?0x59535c:0x91969b));
      g.add(urbanStrip(seg,trunkSp,side*4.30,.12,.030,'rustedMetal',profile.fracture>.5?0x753a43:0x98a1a5,'dream-edge-seam'));
      if(profile.fracture>.52)g.add(urbanStrip(seg,trunkSp,side*4.42,.075,.033,'lightPanel',0x8e4543,'dream-fissure-glow'));
    }
    // Low base fills the unused junction stub without disguising a playable arm.
    g.add(urbanStrip(seg,sp,0,10.6,-.80,'stoneRough',0x64646d,'dream-platform-base'));
  }
}
function dreamDoor(add,w,tilt,style){
  const frame=style==='jacob'?0x6b5b51:0x98968f,door=style==='jacob'?0x575353:0x5b6a70;
  const panel=(key,x,y,z,sx,sy,sz,c)=>{
    const pivot=1.9,cx=x*Math.cos(tilt)-(y-pivot)*Math.sin(tilt),cy=pivot+x*Math.sin(tilt)+(y-pivot)*Math.cos(tilt);
    add(key,cx,cy,z,sx,sy,sz,c,{rz:tilt});
  };
  panel('concrete',0,1.90,.05,w+.28,3.82,.28,frame);
  panel(style==='jacob'?'rustedMetal':'metal',0,1.9,.22,w,3.60,.20,door);
  panel('glass',0,2.55,.34,w*.67,.84,.075,0x1e2025);
  for(let i=-2;i<=2;i++)panel('metal',i*w*.12,2.55,.39,.045,.88,.065,0x8b827a);
  panel('metal',w*.34,1.48,.39,.20,.14,.18,0xa5a095);
  panel('concrete',0,3.92,.10,w*.85,.19,.14,0x959286);
}
function dreamBed(add,x,y,z,roll,tint){
  // A recognizably institutional but impossible floating bed; no new collider.
  add('rustedMetal',x,y,z,2.20,.15,1.04,0x67605d,{rz:roll});
  add('plaster',x,y+.19,z,1.94,.29,.92,tint,{rz:roll});
  for(const dx of [-.94,.94])add('metal',x+dx,y+.30,z,.09,.90,1.06,0x746c62,{rz:roll});
  for(const dx of [-.76,.76])for(const dz of [-.39,.39])add('metal',x+dx,y-.38,z+dz,.085,.82,.085,0x615d58,{rz:roll});
}
function buildJacobDream(seg,g,sp,trunkSp,layout){
  const {profile,sites}=layout,batch=new EnvironmentBatch(),q=profile.fracture;
  dreamGround(seg,g,sp,trunkSp,'dream_jacob',profile);
  for(const side of [-1,1]){
    for(const [from,to] of madhouseWallSpans(seg,side)){
      g.add(madhouseWallBand(seg,side,from,to,0,.23,'rustedMetal',0x5b5249,q*.6,-.018));
      g.add(madhouseWallBand(seg,side,from,to,.23,1.65,'tile',0x928278,q*.65));
      g.add(madhouseWallBand(seg,side,from,to,1.65,7.8,'plaster',0x8e7769,q*.6));
      // Tall structural recess above the normal ward ceiling.
      g.add(madhouseWallBand(seg,side,from,to,7.8,10.4,'rustedMetal',0x63534f,q*.55,.18));
    }
  }
  for(const site of sites){
    const r=environmentRandom(site.seed),w=Math.min(site.width,5.8),f=urbanFrame(seg,site.s,site.side,madhouseHalfWidth(seg,site.s,1.7,q*.6,site.side)-.15),add=(...a)=>batch.shape(f,...a);
    const angle=q*(r()-.5)*.54;
    if(profile.sector==='machinery'||r()<.22){
      add('rustedMetal',0,2.60,.12,Math.min(2.85,w*.78),4.72,.32,0x61584f);
      for(let i=0;i<5;i++)add('metal',0,1.15+i*.64,.32,Math.min(2.55,w*.7),.14,.13,0x8d8175);
      for(const x of [-w*.33,w*.33])add('rustedMetal',x,4.75,.20,.20,5.3,.22,0x665c4f,{rz:angle*.5});
    }else dreamDoor(add,Math.min(2.05,w*.62),angle,'jacob');
    add('concrete',w*.44,4.7,.09,.25,9.3,.20,0x63514b);
    add('metal',0,5.43,.12,w*.84,.18,.25,0x594e48);
    if(profile.sector==='inversion'||profile.sector==='deep-sedation'){
      dreamBed(add,0,5.6,.40,Math.PI+angle,0x968b80);
      add('glass',-.40,7.1,.17,Math.min(1.8,w*.55),1.25,.08,0x271e23,{rz:angle*1.5});
    }else{
      add('glass',0,4.54,.18,Math.min(2.20,w*.67),.92,.08,0x252628,{rz:angle*.6});
      add('metal',0,4.08,.22,Math.min(2.45,w*.75),.13,.19,0x8c7c70);
    }
  }
  // Deep industrial ceiling ribs, with harsh light pools painted into the floor.
  const n=Math.max(1,Math.round(seg.len/5.9));
  for(let i=0;i<n;i++){
    const s=(i+.5)/n*seg.len,f=urbanFrameAt(seg.sample(s)),r=environmentRandom(environmentSeed('jacob-rib',seg.trackStart,i)),add=(...a)=>batch.shape(f,...a);
    add('rustedMetal',0,7.16,0,10.6,.34,.65,0x594b44,{rz:q*(r()-.5)*.13});
    add('metal',0,6.76,0,1.9,.15,.48,0x625653);
    if(r()>.16*q)add('lightPanel',0,6.64,0,1.64,.065,.31,profile.sector==='deep-sedation'?0xd08b67:0xe1c3a0);
    for(const x of [-3.95,3.95]){
      add('rustedMetal',x,6.75,0,.28,.29,Math.max(1,seg.len/n-.06),0x67564a);
      add('metal',x,6.78,0,.38,.35,.22,0x4f4c44);
    }
  }
  const roof=madhouseColorGeo(ribbonGeo(sp,10.8,10.35),'rustedMetal',0x54433e);
  roof.material=roof.material.clone();roof.material.side=THREE.DoubleSide;g.add(roof);
  if(seg.type==='stairs')for(const side of [-1,1])g.add(madhouseWallBand(seg,side,0,seg.len,.97,1.08,'metal',0x786963,0,-1.25));
  return batch.finish(g,'dream-environment');
}
function shIslandEdge(profile,side){
  // One exposed coast on the cliffwalk; the other side retains architecture.
  const cliff=dreamSmooth(.42,.57,profile.p)*(1-dreamSmooth(.70,.92,profile.p));
  return side>0?13.7-6.5*cliff:17.4-2.0*cliff;
}
function shCliff(seg,g,sp,side){
  const p=[],uv=[],colors=[],idx=[],col=new THREE.Color(0x657279),size=URBAN_SURFACES.stoneRough.size;
  for(let i=0;i<sp.length;i++){
    const sm=sp[i],profile=dreamProfile('dream_shutter',seg.trackStart+sm.s,GOAL),lat=shIslandEdge(profile,side);
    const right=rightVec(sm.yaw);
    for(const [y,off] of [[-.08,0],[-2.65,1.05]]){
      const pt=sm.pos.clone().addScaledVector(right,side*(lat+off));
      p.push(pt.x,pt.y+y,pt.z);uv.push((seg.trackStart+sm.s)/size,y/size);colors.push(col.r,col.g,col.b);
    }
    if(i<sp.length-1){const b=i*2;if(side>0)idx.push(b,b+1,b+2,b+1,b+3,b+2);else idx.push(b,b+2,b+1,b+1,b+2,b+3);}
  }
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(p,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geo.setIndex(idx);geo.computeVertexNormals();
  g.add(new THREE.Mesh(geo,getUrbanPalette().stoneRough));
}
function shIslandBuilding(batch,f,r,w,sector){
  const add=(...a)=>batch.shape(f,...a),h=sector==='infirmary'?9.0+r()*2.0:5.2+r()*3.5;
  add('saltStone',0,h*.50,-1.80,w,h,3.65,0x929b9a);
  add('stoneRough',0,.65,.12,w+.09,1.30,.25,0x707b7d);
  for(const x of [-w*.43,w*.43])add('concrete',x,h*.5,.12,.35,h,.31,0x8d9899);
  const rows=h>8?3:2;
  for(let j=0;j<rows;j++)for(const x of [-w*.25,w*.25]){
    const y=2.15+j*(h-2.5)/rows,ww=Math.min(1.23,w*.27);
    add('concrete',x,y,.10,ww+.20,1.64,.20,0xb0b5b1);
    add('glass',x,y,.23,ww,1.42,.06,0x253a44);
    for(const dx of [-.28,0,.28])add('metal',x+dx*ww,y,.30,.045,1.44,.07,0x56666b);
    add('concrete',x,y-.81,.22,ww+.25,.12,.33,0xa1a9a5);
    if(r()<.22)add('plank',x,y+.15,.36,ww+.06,.16,.10,0x7d837c,{rz:(r()-.5)*.65});
  }
  add('concrete',0,h-.08,.08,w+.15,.29,.51,0x9da4a1);
  add('roof',0,h+.54,-1.72,w+.30,.25,4.01,0x536069,{rx:.11});
}
function shLighthouse(batch,f,r){
  const add=(...a)=>batch.shape(f,...a);
  add('stoneRough',0,-1.28,0,3.5,1.70,3.3,0x6e7b7d,{crown:true,ry:r()*6.28});
  add('saltStone',0,.40,0,3.7,.80,3.65,0x9baba8,{cylinder:true});
  add('saltStone',0,4.9,0,2.45,9.0,2.42,0xa9b4b3,{cylinder:true});
  add('stoneRough',0,9.41,0,3.0,.30,3.02,0x798889,{cylinder:true});
  add('glass',0,10.29,0,1.69,1.45,1.69,0x71878d,{cylinder:true});
  add('lightPanel',0,10.24,.86,.74,.68,.13,0xecdbac);
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4;add('metal',Math.cos(a)*1.18,10.18,Math.sin(a)*1.18,.075,1.50,.075,0x69777c);
  }
  add('roof',0,11.35,0,3.1,1.15,3.1,0x57676f,{cone:true});
  for(const y of [2.4,5.3,7.9])add('glass',0,y,1.25,.39,.71,.06,0x263b45);
}
function buildShutterDream(seg,g,sp,trunkSp,layout){
  const {profile,sites}=layout,batch=new EnvironmentBatch();
  dreamGround(seg,g,sp,trunkSp,'dream_shutter',profile);
  g.add(urbanStrip(seg,sp,0,92,-2.58,'water',0x4e6875,'shutter-ocean'));
  for(const side of [-1,1]){
    const outer=u=>shIslandEdge(dreamProfile('dream_shutter',seg.trackStart+u*seg.len,GOAL),side),width=u=>outer(u)-4.45;
    g.add(urbanStrip(seg,sp,u=>side*(4.45+width(u)*.5),width,-.065,'stoneRough',0x7b8788,'shutter-island'));
    shCliff(seg,g,sp,side);
  }
  // Deep coastline and monolithic masonry; alternating island vistas.
  const placedLighthouse=new Set();
  for(const site of sites){
    const r=environmentRandom(site.seed),open=site.side>0&&['cliffwalk','fogbound'].includes(profile.sector);
    const lat=open?6.0:8.4+r()*.55,f=urbanFrame(seg,site.s,site.side,lat),add=(...a)=>batch.shape(f,...a),w=Math.min(6.5,site.width);
    if(!open&&(r()<.71||profile.sector==='infirmary')){
      shIslandBuilding(batch,f,r,w,profile.sector);
    }else{
      wildRock(batch,urbanFrame(seg,site.s,site.side,Math.max(6.1,lat)),r,false);
      if(!open&&r()<.5)wildTree(batch,f,r,'woods','rainwood',true);
    }
    // Sea-wall / iron railing beside the walkway, never across the playable lane.
    const frame=urbanFrame(seg,site.s,site.side,5.45),rail=(...a)=>batch.shape(frame,...a),span=Math.min(w,6.4);
    rail('saltStone',0,.38,0,span,.76,.40,0x77858a);
    rail('concrete',0,.81,0,span+.10,.14,.51,0xa5aeab);
    for(let x=-span/2+.16;x<span/2;x+=.51)rail('metal',x,1.42,0,.06,1.10,.07,0x445963);
    rail('metal',0,1.98,0,span,.075,.10,0x64777c);
    if(open&&!placedLighthouse.has(site.side)&&profile.sector==='cliffwalk'&&seg.type==='straight'&&Math.floor(seg.trackStart/24)%8===2){
      shLighthouse(batch,urbanFrame(seg,site.s,site.side,11.4),r);placedLighthouse.add(site.side);
    }
  }
  return batch.finish(g,'dream-environment');
}
function dreamShard(add,x,y,z,w,h,d,tint,r){
  add('stoneRough',x,y,z,w,h,d,tint,{crown:true,rz:(r()-.5)*.9,ry:r()*6.28,rx:(r()-.5)*.8});
}
function buildCracksDream(seg,g,sp,trunkSp,layout){
  const {profile,sites}=layout,batch=new EnvironmentBatch(),q=profile.fracture;
  dreamGround(seg,g,sp,trunkSp,'dream_cracks',profile);
  for(const site of sites){
    const r=environmentRandom(site.seed),w=Math.min(site.width,6.3),f=urbanFrame(seg,site.s,site.side,6.95+r()*.75),add=(...a)=>batch.shape(f,...a);
    // Offset fragments seem to peel away from a white institutional memory.
    if(profile.sector==='clean-ward'||r()>.64*q){
      const h=4.9+r()*2.3,t=q*(r()-.5)*.54;
      add('crackedTile',0,h*.5,.06,w*.83,h,.26,0xb8c1c7,{rz:t});
      add('marble',-w*.39,h*.5,.17,.23,h+.13,.31,0xb4bbbe,{rz:t});
      add('glass',0,2.66,.24,w*.50,1.35,.08,0x657986,{rz:t});
      add('concrete',0,h+.05,.12,w*.93,.30,.45,0xc4c9ca,{rz:t});
    }else{
      dreamShard(add,0,1.5+q*2.1,0,Math.max(1.0,w*.31),2.4,1.0,0x8b8a91,r);
      dreamShard(add,w*.35,4.5+r()*3,-.60,w*.30,1.5,1.1,0x484451,r);
      if(q>.64)add('lightPanel',0,3.3,.55,.09,1.92,.10,0xb75b53,{rz:(r()-.5)*.85});
    }
    // A lower island slab gives visible thickness and negative space.
    add('crackedTile',0,-.98,-.48,w*.77,.54,2.6,0xa5aab0,{rx:q*(r()-.5)*.44,rz:q*(r()-.5)*.32});
    if(q>.32){
      dreamShard(add,(r()-.5)*w,5.6+r()*3,-1.3,.62+r()*.5,.8+r()*1.3,.66+r()*.3,0x85848d,r);
      dreamShard(add,(r()-.5)*w,-2.8-r()*1.8,-2.5,1.2,1.1,.88,0x514b57,r);
    }
  }
  // Ceiling-like fragments over the safe path remain above the runner.
  if(!layout.junction){
    const count=Math.max(1,Math.round(seg.len/12));
    for(let i=0;i<count;i++){
      const f=urbanFrameAt(seg.sample((i+.5)/count*seg.len)),r=environmentRandom(environmentSeed('cracks-overhead',seg.trackStart,i)),add=(...a)=>batch.shape(f,...a);
      if(q<.28)add('marble',0,7.0,0,10.4,.29,.57,0xaab4ba);
      else{
        add('crackedTile',-2.5,6.8,0,4.9,.29,.68,0xa0a4ad,{rz:q*.19});
        add('crackedTile',2.8,7.5,.25,4.5,.30,.75,0x8f929d,{rz:-q*.30});
      }
      if(q>.50)dreamShard(add,0,8.2,1,.78,.96,.84,0x5f5664,r);
    }
  }
  return batch.finish(g,'dream-environment');
}
function buildDreamEnvironment(seg,g,sp,trunkSp,biome){
  const l=dreamSites(seg,biome,GOAL);
  const root=biome==='dream_jacob'?buildJacobDream(seg,g,sp,trunkSp,l):biome==='dream_shutter'?buildShutterDream(seg,g,sp,trunkSp,l):buildCracksDream(seg,g,sp,trunkSp,l);
  root.userData.sector=l.profile.sector;root.userData.fracture=l.profile.fracture;root.userData.sites=l.sites.length;return root;
}
function buildDreamHaven(arch,seg,biome){
  const b=new EnvironmentBatch(),f={origin:new THREE.Vector3(),yaw:0},add=(...a)=>b.shape(f,...a);
  const key=biome==='dream_jacob'?'rustedMetal':biome==='dream_shutter'?'saltStone':'crackedTile';
  const color=biome==='dream_jacob'?0x8b7669:biome==='dream_shutter'?0x96a2a4:0xb9bfc5;
  for(const side of [-1,1]){
    add(key,side*4.15,3.8,0,1.55,7.60,1.55,color);
    add('concrete',side*4.15,.34,0,1.84,.68,1.82,0x92958e);
    add('concrete',side*4.15,7.55,0,1.95,.41,1.90,0x8d9290);
  }
  add(key,0,7.92,0,10.1,.85,1.75,color);
  add('concrete',0,8.42,0,10.4,.28,1.92,0xa0a39e);
  if(biome==='dream_jacob'){
    add('rustedMetal',0,3.70,-.72,6.75,7.20,.38,0x615750);
    add('glass',0,4.65,-.48,2.55,1.26,.08,0x272626);
    add('lightPanel',0,6.60,.84,1.85,.22,.15,0xd6ad82);
    for(const x of [-.83,-.41,0,.41,.83])add('metal',x,4.65,-.36,.07,1.25,.09,0x807469);
  }else{
    // Open threshold and cold / warm light, story trigger unchanged.
    add('glass',0,3.40,-1.35,6.46,6.70,.09,biome==='dream_shutter'?0x48616b:0x5a505c);
    add('lightPanel',0,6.66,.65,2.3,.16,.13,biome==='dream_shutter'?0xc2dce4:0xe0d1bc);
  }
  b.finish(arch,'dream-haven');
}
function applyDreamAtmosphere(cfg,d){
  if(!supportsDreamEnvironment(cfg))return;
  const p=dreamProfile(cfg.biome,d,cfg.goal);
  if(cfg.biome==='dream_jacob'){
    scene.background.lerp(new THREE.Color(0x39231f),.11+.18*p.fracture);
    hemi.intensity*=1-.15*p.fracture;scene.fog.density+=.003*p.fracture;
  }else if(cfg.biome==='dream_shutter'){
    scene.background.lerp(new THREE.Color(0x536774),.28);
    scene.fog.density+=.003+.002*dreamSmooth(.35,.9,p.p);
  }else{
    scene.background.lerp(new THREE.Color(0x2a2534),p.fracture*.78);
    hemi.intensity*=1-.24*p.fracture;scene.fog.density+=.009*p.fracture;
  }
}
// Clouds retain the existing instanced atmosphere + flight hazards. These
// floating structures and cloud banks stay entirely beyond the fly envelope.
function buildDreamFlightVista(seg,g){
  const p=dreamProfile('dream_clouds',seg.trackStart+seg.len*.5,GOAL),batch=new EnvironmentBatch(),clouds=[];
  const cm=getFlightCloudMaterials(),dummy=new THREE.Object3D();
  for(const side of [-1,1]){
    const r=environmentRandom(environmentSeed('dream-flight-vista',seg.trackStart,side,Math.round(seg.startPos.x),Math.round(seg.startPos.z)));
    const s=seg.len*(.23+.52*r()),lat=19.0+r()*8.5,f=urbanFrame(seg,s,side,lat),add=(...a)=>batch.shape(f,...a);
    for(let i=0;i<7;i++){
      const pos=urbanLocalPoint(f,(r()-.5)*11,-5.8+r()*6.0,-1.5-r()*7);
      dummy.position.copy(pos);dummy.rotation.set(0,r()*6.28,0);dummy.scale.set(3.1+r()*3.4,1.8+r()*2.6,3.5+r()*3.8);dummy.updateMatrix();clouds.push(dummy.matrix.clone());
    }
    if(r()>.73)continue;
    const holy=p.sector==='paradise'||p.sector==='false-dawn',key=holy?'marble':p.sector==='memory'?'saltStone':'stoneRough';
    const tint=holy?0xd4d0c1:p.sector==='intrusion'?0x64494a:0x8e8b92;
    add('stoneRough',0,-3.05,-.85,4.6,2.5,3.3,holy?0xb7b9b1:0x5a5159,{crown:true});
    add(key,0,-.90,-.72,7.9,.65,5.5,tint);
    for(const x of [-2.8,0,2.8]){
      const h=holy?7.4:3.1+r()*4.5;
      add(key,x,h*.5-.60,0,.62,h,.72,tint,{cylinder:true,rz:holy?0:(r()-.5)*.24});
      add(key,x,-.28,0,1.13,.46,1.11,tint);
      add(key,x,h-.48,0,1.20,.40,1.18,tint);
    }
    if(holy)add('marble',0,7.1,0,7.4,.48,1.55,tint);
    else{
      add(key,-1.65,5.9,-.23,3.15,.56,1.21,tint,{rz:.22});
      if(p.sector==='memory'){
        add('plaster',0,2.55,-2.1,6.3,6.0,.28,0x9b9693);
        add('glass',0,3.32,-1.88,3.5,1.82,.07,0x32343e);
        for(let i=-2;i<=2;i++)add('metal',i*.60,3.3,-1.78,.08,1.90,.11,0x64636a);
      }
    }
  }
  const root=batch.finish(g,'dream-flight-vista');
  if(clouds.length){
    const im=new THREE.InstancedMesh(cm.geo,cm.belly,clouds.length);
    for(let i=0;i<clouds.length;i++)im.setMatrixAt(i,clouds[i]);
    im.instanceMatrix.needsUpdate=true;im.name='dream-distant-cloud-banks';root.add(im);
  }
  root.userData.sector=p.sector;root.userData.clouds=clouds.length;return root;
}
// Freefall: a persistent, strictly peripheral layer, never in FF.obs.
function makeDreamMistTexture(){
  const cv=document.createElement('canvas');cv.width=cv.height=128;const ctx=cv.getContext('2d'),r=environmentRandom(environmentSeed('fall-mist'));
  for(let i=0;i<18;i++){
    const x=25+r()*78,y=30+r()*68,rad=15+r()*28,grad=ctx.createRadialGradient(x,y,0,x,y,rad);
    grad.addColorStop(0,'rgba(255,255,255,.22)');grad.addColorStop(.45,'rgba(255,255,255,.12)');grad.addColorStop(1,'rgba(255,255,255,0)');
    ctx.fillStyle=grad;ctx.fillRect(0,0,128,128);
  }
  return new THREE.CanvasTexture(cv);
}
function ensureFreefallDreamVista(){
  if(FF.dreamVista)return FF.dreamVista;
  const root=new THREE.Group();root.name='freefall-dream-vista';FF.fallGroup.add(root);
  const mistMat=new THREE.SpriteMaterial({map:makeDreamMistTexture(),color:0xc8d7e2,transparent:true,opacity:.56,depthWrite:false,fog:true});
  const entries=[];
  for(let i=0;i<16;i++){
    const r=environmentRandom(environmentSeed('fall-cloud',i)),angle=i*Math.PI*2/16+r()*.32,rad=22+r()*32,y=-96+r()*136;
    const sp=new THREE.Sprite(mistMat);sp.scale.set(19+r()*17,10+r()*12,1);root.add(sp);
    entries.push({mesh:sp,angle,rad,y,rate:.31+r()*.22,memory:false});
  }
  for(let i=0;i<9;i++){
    const r=environmentRandom(environmentSeed('fall-memory',i)),angle=i*Math.PI*2/9+r()*.27,rad=28+r()*20,y=-91+r()*123;
    const g=new THREE.Group(),b=new EnvironmentBatch(),f={origin:new THREE.Vector3(),yaw:0},add=(...a)=>b.shape(f,...a);
    // Oversized echo of a school/asylum fragment, distinct from actual obstacles.
    const w=3.8+r()*2.3,h=4.8+r()*2.2;
    add('saltStone',0,h*.27,-.40,w,h*.54,.55,0x7e8890);
    for(const x of [-w*.44,w*.44])add('concrete',x,h*.54,0,.58,h,.54,0x8d9799);
    add('concrete',0,h*.99,0,w+.48,.45,.73,0x8c979b);
    add('glass',0,h*.54,.10,w*.50,h*.31,.07,0x465562);
    for(let j=-1;j<=1;j++)add('metal',j*w*.15,h*.55,.20,.065,h*.32,.11,0x63717b);
    b.finish(g,'freefall-memory-fragment');
    g.rotation.set((r()-.5)*.9,r()*6.28,(r()-.5)*.9);
    root.add(g);entries.push({mesh:g,angle,rad,y,rate:.53+r()*.15,memory:true,rx:g.rotation.x,ry:g.rotation.y,rz:g.rotation.z});
  }
  FF.dreamVista={root,entries,mistMat};resetFreefallDreamVista();return FF.dreamVista;
}
function resetFreefallDreamVista(){
  const f=FF.dreamVista;if(!f)return;
  f.root.visible=true;
  for(const a of f.entries){
    a.mesh.position.set(Math.cos(a.angle)*a.rad,a.y,Math.sin(a.angle)*a.rad);
    if(a.memory)a.mesh.rotation.set(a.rx,a.ry,a.rz);
    a.mesh.visible=!a.memory;
  }
}
function updateFreefallDreamVista(dt,p,play){
  const f=FF.dreamVista;if(!f)return;
  const motion=typeof reduceMotion!=='undefined'&&reduceMotion?.55:1;
  f.mistMat.opacity=.37+.22*dreamSmooth(.10,.48,p)-.28*dreamSmooth(.71,.97,p);
  for(const a of f.entries){
    a.mesh.visible=!a.memory||(p>.17&&p<.86);
    if(!play)continue;
    a.mesh.position.y+=FF.fallSpeed*a.rate*dt*motion;
    if(a.mesh.position.y>65)a.mesh.position.y-=166;
    if(a.memory){a.mesh.rotation.y+=dt*.075*motion;a.mesh.rotation.z+=dt*.035*motion;}
  }
}

// Camera-space front crawl. Fixed-length upper arms and forearms use a
// two-bone solve: the elbows flex instead of stretching or folding the mesh.
const SURFACE_STROKE_KEYS = [
  [0, .40,-.12,-1.05], // reach forward, hand enters the water
  [.16,.42,-.35,-1.03], // catch
  [.43,.61,-.57,-.65], // underwater pull
  [.61,.71,-.39,-.40], // exit beside the shoulder
  [.82,.66, .04,-.63], // bent-elbow recovery above the water
  [1, .40,-.12,-1.05]
];
function surfaceSwimPose(cycle,side){
  const p=((cycle+(side===1?.5:0))%1+1)%1;
  let i=0;while(i<SURFACE_STROKE_KEYS.length-2&&p>SURFACE_STROKE_KEYS[i+1][0])i++;
  const a=SURFACE_STROKE_KEYS[i],b=SURFACE_STROKE_KEYS[i+1],h=dreamSmooth(a[0],b[0],p);
  const shoulder=[side*.39,-.39,-.27];
  const target=[side*(a[1]+(b[1]-a[1])*h),a[2]+(b[2]-a[2])*h,a[3]+(b[3]-a[3])*h];
  const upper=.43,fore=.42;
  const delta=target.map((v,j)=>v-shoulder[j]),radius=Math.hypot(...delta);
  const d=Math.min(upper+fore-.018,Math.max(.16,radius)),axis=delta.map(v=>v/radius);
  const wrist=shoulder.map((v,j)=>v+axis[j]*d);
  // The elbow rises outward during recovery; during the pull it bends down.
  const recovery=dreamSmooth(.54,.72,p)*(1-dreamSmooth(.89,1,p));
  const pole=[side, -.55+1.50*recovery,.13];
  const dot=pole.reduce((v,x,j)=>v+x*axis[j],0);
  const ortho=pole.map((v,j)=>v-dot*axis[j]),norm=Math.hypot(...ortho);
  const along=(upper*upper-fore*fore+d*d)/(2*d),bend=Math.sqrt(Math.max(0,upper*upper-along*along));
  const elbow=shoulder.map((v,j)=>v+axis[j]*along+ortho[j]/norm*bend);
  return {shoulder,elbow,wrist,phase:p,recovery};
}
function ensureSurfaceSwimArms(){
  if(FF.surfArms)return FF.surfArms;
  const root=new THREE.Group();root.name='surface-swim-arms';root.visible=false;FF.root.add(root);
  const skin=new THREE.MeshStandardMaterial({color:0xc7977f,roughness:.78,fog:false});
  const shirt=new THREE.MeshStandardMaterial({color:0x702e39,roughness:.86,fog:false});
  const ball=new THREE.SphereGeometry(1,12,8);
  function mesh(parent,geometry,mat,x,y,z,sx=1,sy=1,sz=1){
    const m=new THREE.Mesh(geometry,mat);m.position.set(x,y,z);m.scale.set(sx,sy,sz);parent.add(m);return m;
  }
  const upperGeo=new THREE.CylinderGeometry(.077,.094,.43,12);
  const sleeveGeo=new THREE.CylinderGeometry(.098,.111,.205,12);
  const lowerGeo=new THREE.CylinderGeometry(.047,.077,.42,12);
  const arms=[-1,1].map(side=>{
    const upper=new THREE.Group(),fore=new THREE.Group(),hand=new THREE.Group();
    root.add(upper,fore,hand);
    mesh(upper,upperGeo,skin,0,.215,0);
    mesh(upper,sleeveGeo,shirt,0,.107,0);
    mesh(upper,ball,skin,0,.43,0,.076,.076,.076);
    mesh(fore,lowerGeo,skin,0,.21,0);
    mesh(fore,ball,skin,0,.42,0,.047,.047,.047);
    // Flattened palm and grouped fingers, with the thumb on the inside.
    mesh(hand,ball,skin,0,.058,0,.062,.080,.035);
    for(let i=0;i<4;i++)mesh(hand,ball,skin,(i-1.5)*.026,.130-(i===0||i===3?.008:0),0,.015,.051,.020);
    const thumb=mesh(hand,ball,skin,-side*.065,.052,0,.026,.051,.025);thumb.rotation.z=side*.30;
    return {side,upper,fore,hand};
  });
  FF.surfArms={root,arms,skin,shirt,source:null,up:new THREE.Vector3(0,1,0),direction:new THREE.Vector3()};
  return FF.surfArms;
}
function syncSurfaceSwimAppearance(rig){
  // The actual boy GLB carries the red/navy plaid shirt and skin material.
  // Reuse its catalog texture (owned by the protected asset cache), with the
  // procedural colors as fallback while the model is being streamed.
  const source=typeof ASSETS!=='undefined'?ASSETS.mc_boy:null;
  if(!source||rig.source===source)return;
  source.traverse(o=>{
    if(!o.isMesh)return;
    for(const m of Array.isArray(o.material)?o.material:[o.material]){
      if(m?.name==='shirt'&&m.map){rig.shirt.color.copy(m.color);rig.shirt.map=m.map;rig.shirt.needsUpdate=true;}
      if(m?.name==='skin'&&m.color)rig.skin.color.copy(m.color).multiplyScalar(.78);
    }
  });
  rig.source=source;
}
function updateSurfaceSwimArms(){
  const rig=ensureSurfaceSwimArms();syncSurfaceSwimAppearance(rig);
  rig.root.visible=true;rig.root.position.copy(cam.position);rig.root.quaternion.copy(cam.quaternion);
  // Same cadence already driving movement, bob and audio: slower at rest.
  const cycle=FF.swimKickT/(2*Math.PI);
  for(const a of rig.arms){
    const pose=surfaceSwimPose(cycle,a.side);
    a.upper.position.fromArray(pose.shoulder);a.fore.position.fromArray(pose.elbow);a.hand.position.fromArray(pose.wrist);
    rig.direction.subVectors(a.fore.position,a.upper.position).normalize();
    a.upper.quaternion.setFromUnitVectors(rig.up,rig.direction);
    rig.direction.subVectors(a.hand.position,a.fore.position).normalize();
    a.fore.quaternion.setFromUnitVectors(rig.up,rig.direction);
    a.hand.quaternion.copy(a.fore.quaternion);
    a.hand.rotateX(-.08-.18*pose.recovery);
  }
}
function hideSurfaceSwimArms(){if(FF.surfArms)FF.surfArms.root.visible=false;}

// Finale: the asylum gradually takes the place of the forest. Only existing
// road segments own these meshes. No additional path nodes or collisions.
function finaleArtEnabled(cfg){
  return cfg?.id==='act4_finale'&&supportsWildernessEnvironment(cfg)&&(!usesClassicArt()||typeof finalRun!=='undefined'&&!!finalRun);
}
function finaleEclipse(d){
  return wildSmooth(900,3500,d)*(1-.74*wildSmooth(4050,4930,d));
}
function applyFinaleLight(d){
  const eclipse=finaleEclipse(d),home=wildSmooth(4000,4950,d);
  const tint=_tmpColB.setHex(0x476779).lerp(_tmpColC.setHex(0x803b46),eclipse);
  tint.lerp(_tmpColC.setHex(0x657778),home);
  scene.background.lerp(tint,.51);
  scene.fog.density*=.81;
  hemi.color.setHex(0x90b5d0).lerp(_tmpColC.setHex(0xcd9a9a),eclipse);
  hemi.intensity*=1.12;
}
function finalePlan(seg){
  const d=seg.trackStart||0;
  if(seg.isBranchStart||seg.special||seg.type!=='straight'||seg.len<18)return null;
  const k=Math.floor(d/24),side=k%2?1:-1;
  return {side,grove:d<3990,ruin:d>=1200&&d<3990,deep:d>=2450&&d<3750,
    farm:d>=3990&&d<4670,gate:d>=4670,lantern:d>=4670||k%3===0};
}
// Pollarded trunks fold into a canopy. Even the lowest hanging branches
// crossing the road are over 5 m high. The cold pinlights are in the brush.
function finaleBough(b,f,r,deep){
  const add=(...a)=>b.shape(f,...a),h=6.6+r()*2.3,bark=deep?0x342633:0x382f31;
  const limb=(a,c,w)=>wildLimb(add,'forestBark',a,c,w,bark);
  const knee=[-.55,h*.54,.38],elbow=[.38,h,1.38];
  limb([0,-.46,0],knee,.51);limb(knee,elbow,.39);
  for(let i=0;i<4;i++)limb([0,1,0],[(i-1.5)*1.3,-.25,r()*1.9],.18);
  for(const dir of [-1,1]){
    const v=[dir*(1.3+r()),h+.45,3.9+r()],tip=[dir*(2+r()*2),h+.12+r(),6+r()*1.3];
    limb(elbow,v,.24);limb(v,tip,.12);
    limb(v,[dir*3.25,h+2.7,4.8],.105);
    for(let j=0;j<8;j++){
      const t=r(),x=lerp(v[0],tip[0],t),z=lerp(v[2],tip[2],t),y=lerp(v[1],tip[1],t);
      const len=.36+1.48*r();
      add('forestLeaf',x,y-len*.5,z,.065,len,.085,deep?0x523040:0x344843,{rz:.08});
    }
    if(!deep)add('forestLeaf',v[0],h+1.46,v[2],2.4,1.2,2.65,0x314840,{crown:true});
  }
  for(let j=0;j<8;j++){
    add('lightPanel',r()*6-3,.45+1.8*r(),-r()*2,.054,.061,.054,deep?0xe79d6e:0x98ded0);
  }
}
// A freestanding fragment of the ward. Its barred lancet is repeated on
// the actual building so the final reveal is recognisable at running speed.
function finaleLancet(add,x,y,z,lit){
  const light=lit?0xffb970:0x30404b;
  add(lit?'lightPanel':'glass',x,y,z,1.36,2.45,.15,light);
  for(const dx of [-.8,.8])add('saltStone',x+dx,y,z,.21,2.85,.42,0x958975);
  for(const dx of [-.43,0,.43])add('metal',x+dx,y,z+.12,.065,2.46,.08,0x242631);
  for(const dy of [-1.26,.22,1.26])add('metal',x,y+dy,z+.12,1.53,.11,.11,0x322e31);
  for(const dir of [-1,1])add('saltStone',x+dir*.42,y+1.68,z,.22,1.41,.4,0xa89b89,{rz:dir*.74});
  add('saltStone',x,y-1.42,z,2.12,.24,.66,0xa2917f);
}
function finaleRuin(b,f,r,deep){
  const add=(...a)=>b.shape(f,...a);
  add('brick',0,2.96,0,3.87,6.3,.82,0x765650);
  finaleLancet(add,0,3.65,.48,deep);
  for(const side of [-1,1]){
    const h=5.5+r()*3.2;
    add('brick',side*2,h*.5,0,.78,h,1.53,0x734f49);
    add('saltStone',side*2,h,0,1.04,.39,1.69,0x887669);
    for(let j=0;j<3;j++)add('brick',side*(2.65+j*.56),1.23-j*.34,0,.67,2.84-j*.67,1,0x695350);
  }
  if(deep)callingDial(add,0,6.7,0,1.85,0xffb56a,true);
}
function finaleFence(b,f,width){
  const add=(...a)=>b.shape(f,...a);
  add('brick',0,.37,0,width,1,.68,0x684d4b);
  add('saltStone',0,.88,0,width,.19,.78,0x999282);
  for(const h of [1.15,2.54])add('metal',0,h,0,width,.1,.13,0x202431);
  const count=Math.round(width/.5);
  for(let i=0;i<count;i++){
    const x=width*((i+.5)/count-.5);
    add('metal',x,1.91,0,.078,2.05,.078,0x232634);
    add('metal',x,3.02,0,.19,.35,.19,0x393943,{cone:true});
  }
  for(const x of [-width*.49,0,width*.49]){
    add('brick',x,1.75,0,.78,3.7,.81,0x704d46);
    add('saltStone',x,3.6,0,.97,.32,1,0xa0917c);
  }
}
function buildFinaleDetails(seg,g){
  const plan=finalePlan(seg);if(!plan)return;
  const b=new EnvironmentBatch(),r=environmentRandom(environmentSeed('last-road',seg.trackStart));
  for(const side of [-1,1]){
    const s=seg.len*(side===plan.side?.32:.71);
    const clear=(lat,rad)=>wildSiteClear(seg,s,side,lat,rad);
    const frame=lat=>urbanFrame(seg,s,side,lat);
    if(plan.grove&&clear(6.78,3.13)){
      if(plan.ruin&&side!==plan.side)finaleRuin(b,frame(6.78),r,plan.deep);
      else finaleBough(b,frame(6.78),r,plan.deep);
    }
    if(plan.farm&&clear(6.1,2.4)){
      wildFence(b,frame(6.1),r);
      for(let i=0;i<2;i++)shutterPine(b,urbanFrame(seg,s+3*i,side,7.8),r);
    }
    if(plan.gate&&[.13,.38,.62,.87].every(t=>wildSiteClear(seg,t*seg.len,side,7.45,3.75)))
      finaleFence(b,urbanFrame(seg,seg.len/2,side,7.45),seg.len);
    if((plan.lantern||plan.deep||plan.farm)&&clear(5.08,1.45))
      shutterLantern(b,g,urbanFrame(seg,seg.len*.53,side,5.08));
    if(clear(8.9,5.2))callingHaze(g,frame(8.9),r);
  }
  b.finish(g,'finale-road');
}
function buildFinaleTowers(arch){
  const b=new EnvironmentBatch(),frame={origin:new THREE.Vector3(),yaw:0};
  const add=(...a)=>b.shape(frame,...a);
  for(const side of [-1,1]){
    const x=side*11.8;
    add('brick',x,7.4,-7,5.1,15,5.35,0x674c49);
    for(const y of [1,6.4,11.35,14.86])add('saltStone',x,y,-7,5.58,.37,5.78,0x908476);
    for(const y of [3.55,8.75,12.95])finaleLancet(add,x,y,-4.24,y!==8.75);
    add('roof',x,18,-7,7.54,6,7.54,0x29303d,{cone:true});
    add('metal',x,20.8,-7,.13,3.7,.13,0x29262c);
    finaleFence(b,{origin:new THREE.Vector3(side*11,0,0),yaw:0},12.4);
    shutterLantern(b,arch,{origin:new THREE.Vector3(side*6.1,0,1.25),yaw:0});
    for(const y of [3.1,6.2])finaleLancet(add,side*6.67,y,-7.36,y===6.2);
    for(let i=0;i<4;i++)shutterPine(b,{origin:new THREE.Vector3(side*(16+i*3.3),0,-4-i*1.55),yaw:0},environmentRandom(327+i+side));
  }
  add('brick',0,12,-9.22,6.24,6.71,3.43,0x644a45);
  add('saltStone',0,15.37,-9.22,6.88,.43,4,0x978d7b);
  callingDial(add,0,12.68,-7.32,2.18,0xffcf80);
  for(const side of [-1,1])add('roof',side*1.72,16.84,-9.22,4.56,.38,4.2,0x283041,{rz:-side*.65});
  for(const y of [1.1,4.3,5.05])add('metal',0,y,.11,7.3,.15,.19,0x252630);
  for(let j=-4;j<=4;j++)add('metal',j*.8,5.37,0,.26,.58,.26,0x3c3635,{cone:true});
  b.finish(arch,'finale-clock-towers');
}

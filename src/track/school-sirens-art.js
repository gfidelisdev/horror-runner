// G02: material and architectural presentation only, in Story School and
// the urban district of Sirens. Never change the runner route or warnings.
function schoolSirensArtEligible(cfg,seg,story){
  if(!story||!cfg||!seg||cfg.editorLevel||cfg.customMapUrl||cfg.graphMap||cfg.freeRoam)return false;
  if(cfg.id==='ch2_to_school'&&cfg.biome==='street')return true;
  return cfg.id==='ch3_police_escape'&&cfg.biome==='city_to_woods'&&
    !seg.denseWoods&&(!seg.special||seg.special==='school_start')&&
    (seg.trackStart||0)+seg.len<=1640;
}
const schoolSirensTextures=new Map(),schoolSirensMaterials=new Map();
function g02Noise(seed,n){
  const rnd=environmentRandom(seed),grid=Float32Array.from({length:n*n},rnd);
  const at=(x,y)=>grid[((y%n+n)%n)*n+(x%n+n)%n];
  return (u,v)=>{
    const x=u*n,y=v*n,i=Math.floor(x),j=Math.floor(y);
    let a=x-i,b=y-j;a=a*a*(3-2*a);b=b*b*(3-2*b);
    return (at(i,j)*(1-a)+at(i+1,j)*a)*(1-b)+(at(i,j+1)*(1-a)+at(i+1,j+1)*a)*b;
  };
}
// Baked albedo weathering replaces the existing albedo/bump sampler,
// rather than adding a per-fragment shader or a screen-space pass.
function g02WeatherPixels(source,kind,w,h){
  const out=new Uint8ClampedArray(source);
  const coarse=g02Noise(environmentSeed('g02-age',kind),7),fine=g02Noise(environmentSeed('g02-chip',kind),61);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const u=x/w,v=y/h,c=coarse(u,v),grain=fine(u,v),i=4*(y*w+x);
    let tint=[1,1,1],amount=0;
    if(kind==='metal'){
      // Irregular islands of oxidised iron underneath faded green paint.
      amount=Math.max(0,Math.min(1,(c*.74+grain*.26-.40)*3.2));
      tint=[.91,.47,.27];
    }else if(kind==='paving'||kind==='concrete'){
      amount=Math.max(0,(c*.80+grain*.20-.38)*1.65);
      tint=[.69,.62,.50];
      if(grain>.83&&c>.44){amount=.80;tint=[.62,.60,.56];}
    }else if(kind==='brick'){
      amount=Math.max(0,(c*.80+grain*.20-.46)*1.75);
      tint=[.69,.65,.56];
      if(grain>.80&&c<.44){amount=.47;tint=[1.12,1.12,1.07];}
    }else{
      amount=Math.max(0,(c*.82+grain*.18-.46)*1.45);tint=[.74,.72,.68];
    }
    for(let k=0;k<3;k++)out[i+k]=source[i+k]*(1-amount+amount*tint[k]);
  }
  return out;
}
function g02Texture(kind){
  if(schoolSirensTextures.has(kind))return schoolSirensTextures.get(kind);
  // Keep the base material's familiar mortar, aggregate and paving joints.
  const tx=makeUrbanTexture(kind==='metal'?'rustedMetal':kind),c=tx.image,ctx=c.getContext('2d');
  const data=ctx.getImageData(0,0,c.width,c.height);
  data.data.set(g02WeatherPixels(data.data,kind,c.width,c.height));ctx.putImageData(data,0,0);
  tx.anisotropy=2;tx.needsUpdate=true;
  protectTrackResources(tx);schoolSirensTextures.set(kind,tx);return tx;
}
function g02Material(base,kind,legacy=false){
  const key=base.uuid+':'+kind+':'+legacy;
  if(schoolSirensMaterials.has(key))return schoolSirensMaterials.get(key);
  const m=base.clone();m.name='g02-'+kind;
  if(kind==='photoBrick'){
    // Keep the shipped photo of brick masonry on the large school facade.
    m.color.multiplyScalar(.86);m.roughness=.94;
  }else{
    m.map=g02Texture(kind);
    if(base.bumpMap)m.bumpMap=m.map;
    m.roughness=kind==='metal'?.87:Math.max(.86,base.roughness||0);
    if(kind==='metal'){m.metalness=.16;if(legacy)m.color.setHex(0x869087);}
    if(legacy&&kind==='paving')m.color.setHex(0xc8c0a9);
    if(legacy&&kind==='concrete')m.color.setHex(0x99978a);
    if(legacy&&kind==='asphalt')m.color.setHex(0x888780);
  }
  protectTrackResources(m);schoolSirensMaterials.set(key,m);return m;
}
function g02Swap(mesh,kind,legacy=false,ground=false){
  if(mesh.userData.g02Material)return;
  mesh.userData.g02BaseMaterial=mesh.material;
  mesh.userData.g02Material=g02Material(mesh.material,kind,legacy);
  mesh.material=mesh.userData.g02Material;
  // The older ribbon UV spans the whole road. Use physical surface UVs
  // for the new baked maps; retain the original UVs for exact comparisons.
  if(ground&&legacy){
    const geo=mesh.geometry,p=geo.attributes.position;
    const uv=new Float32Array(p.count*2),scale=kind==='asphalt'?4:2.4;
    for(let i=0;i<p.count;i++){uv[2*i]=p.getX(i)/scale;uv[2*i+1]=-p.getZ(i)/scale;}
    mesh.userData.g02BaseUV=geo.attributes.uv;
    mesh.userData.g02UV=new THREE.BufferAttribute(uv,2);geo.setAttribute('uv',mesh.userData.g02UV);
  }
}
let g02ShadowMaterial=null;
function g02ShadowMesh(parent,name,bars){
  if(!g02ShadowMaterial){
    g02ShadowMaterial=new THREE.MeshBasicMaterial({color:0x272b29,transparent:true,opacity:.20,depthWrite:false,
      polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,side:THREE.DoubleSide});
    protectTrackResources(g02ShadowMaterial);
  }
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(new Float32Array(bars.length*12),3));
  const idx=[];for(let i=0;i<bars.length;i++)idx.push(i*4,i*4+1,i*4+2,i*4,i*4+2,i*4+3);
  geo.setIndex(idx);
  const mesh=new THREE.Mesh(geo,g02ShadowMaterial);mesh.name=name;mesh.userData.g02Extra=true;
  mesh.frustumCulled=false;parent.add(mesh);return mesh;
}
// Project silhouettes of the actual iron bars along the existing directional
// light's world-space direction. No new light, shadow map or emissive material.
function g02ProjectBars(mesh,bars,frame,y){
  const a=mesh.geometry.attributes.position,dir=moonL.position;
  const dx=-dir.x/Math.max(4,dir.y),dz=-dir.z/Math.max(4,dir.y);
  let i=0;
  for(const [x,z,bottom,top,width] of bars){
    const p=urbanLocalPoint(frame,x,0,z);
    for(const [h,offset] of [[bottom,-width],[bottom,width],[top,width],[top,-width]])
      a.setXYZ(i++,p.x+dx*h+offset,y,p.z+dz*h);
  }
  a.needsUpdate=true;mesh.geometry.computeBoundingSphere();
}
function g02SyncGateShadow(seg){
  const shot=seg.schoolExit;
  if(!shot?.g02Shadow)return;
  const gate=shot.gate;
  g02ProjectBars(shot.g02Shadow,shot.g02Bars,{origin:gate.position,yaw:gate.rotation.y},seg.sample(6.3).pos.y+.041);
}
function g02ServiceGate(seg){
  const shot=seg.schoolExit;if(!shot)return;
  // Hardware attached to the original moving leaf; follows its pivot.
  const b=new EnvironmentBatch(),f={origin:new THREE.Vector3(),yaw:0};
  for(const y of [.32,1.85]){
    b.shape(f,'rustedMetal',.075,y,0,.18,.32,.21,0x78604b,{cylinder:true});
    b.shape(f,'rustedMetal',.19,y,.061,.30,.13,.048,0x9e6740);
  }
  const root=b.finish(shot.gate,'g02-gate-hardware');root.userData.g02Extra=true;
  const bars=Array.from({length:13},(_,i)=>[.055+i*.151,0,.08,2.19,.038]);
  shot.g02Bars=bars;shot.g02Shadow=g02ShadowMesh(seg.group,'g02-service-gate-shadow',bars);g02SyncGateShadow(seg);
}
function g02CampusGate(seg){
  const f=urbanFrameAt(seg.sample(seg.len*.52)),bars=[];
  for(const side of [-1,1])for(let x=1.2;x<=9.6;x+=.7)bars.push([side*(4.6+x),0,1.2,3.3,.058]);
  // Open leaves projected from exactly the pivot and angle used by the gate.
  for(const side of [-1,1]){
    const yaw=side*1.32;
    for(let x=.3;x<=3.6;x+=.55)bars.push([side*3.95-side*x*Math.cos(yaw),side*x*Math.sin(yaw),.05,3.3,.058]);
  }
  const mesh=g02ShadowMesh(seg.group,'g02-campus-gate-shadow',bars);
  g02ProjectBars(mesh,bars,f,f.origin.y+.041);
}
function g02Junction(seg){
  const fork=seg.type==='fork';
  if(!fork&&seg.type!=='sideexit')return;
  const f=urbanFrameAt(seg.sample(fork?12:10)),b=new EnvironmentBatch();
  // Fill the physical mouth of the already-generated branch(es) in asphalt.
  // No painted arrows or new road to a non-existent exit.
  const center=fork?0:-seg.sideDir*2.04;
  b.shape(f,'asphalt',center,.027,0,fork?8.12:4.12,.009,6.36,0x77766e);
  if(fork&&seg.trackStart===48){
    // The far side of the first T is an urban facade, not an apparent
    // straight exit. Its front is beyond the transverse sidewalk.
    const z=-9.3;
    b.shape(f,'brick',0,4.4,z,19,8.8,3.4,0x936b57);
    b.shape(f,'concrete',0,.34,z+1.72,19,.68,.18,0x928779);
    b.shape(f,'concrete',0,8.93,z,19.4,.33,3.75,0xb0a28c);
    for(const x of [-7.6,-3.8,0,3.8,7.6]){
      for(const y of [2.25,5.95]){
        b.shape(f,'concrete',x,y,z+1.74,1.54,2.18,.10,0x343c40);
        b.shape(f,'concrete',x,y-1.14,z+1.85,1.8,.13,.35,0xb3a58e);
        b.shape(f,'concrete',x,y,z+1.83,.075,2.05,.12,0x77736a);
      }
    }
  }
  const root=b.finish(seg.group,'g02-avenue-junction');root.userData.g02Extra=true;
}
function applySchoolSirensArt(seg,story){
  if(!schoolSirensArtEligible(curCfg(),seg,story))return;
  const g=seg.group,palette=getUrbanPalette();
  if(seg.special==='school_start')g02ServiceGate(seg);
  if(seg.special==='school_gate')g02CampusGate(seg);
  if(curCfg().id==='ch3_police_escape')g02Junction(seg);
  // Only generated masonry, ground and gates. Do not traverse/modify vehicles,
  // lights, warning pools, characters, or asynchronously loaded GLB props.
  const keys={brick:'brick',concrete:'concrete',saltStone:'concrete',plaster:'concrete',paving:'paving',asphalt:'asphalt',metal:'metal',rustedMetal:'metal'};
  g.traverse(mesh=>{
    if(!mesh.isMesh||Array.isArray(mesh.material))return;
    const parent=mesh.parent,batched=mesh.name.startsWith('urban-surface-')&&
      /^(act1-|sirens-|g02-)/.test(parent?.name||'')&&parent.name!=='sirens-roadblock';
    if(batched){
      const key=mesh.name.slice('urban-surface-'.length);
      if(keys[key]&&mesh.material===palette[key])g02Swap(mesh,keys[key]);return;
    }
    if(mesh.parent===g){
      const kind=mesh.material===mAsphalt?'asphalt':mesh.material===mSidewalk?'paving':mesh.material===mStone?'paving':null;
      if(kind)g02Swap(mesh,kind,true,true);
      else if(/^urban-(asphalt|gutter|sidewalk|curb)$/.test(mesh.name)){
        const key=mesh.name==='urban-sidewalk'?'paving':mesh.name==='urban-curb'?'concrete':'asphalt';
        g02Swap(mesh,key);
      }
    }
    if(curCfg().id==='ch2_to_school'&&seg.special?.startsWith('school_')){
      if(mesh.material===mBrickWall)g02Swap(mesh,'photoBrick',true);
      if(mesh.material===mMetal)g02Swap(mesh,'metal',true);
      if(mesh.material===mStone)g02Swap(mesh,'concrete',true);
    }
  });
}
function setSchoolSirensComparison(root,enabled){
  root.traverse(mesh=>{
    if(mesh.userData.g02Extra)mesh.visible=enabled;
    if(mesh.userData.g02Material){
      mesh.material=enabled?mesh.userData.g02Material:mesh.userData.g02BaseMaterial;
      if(mesh.userData.g02UV)mesh.geometry.setAttribute('uv',enabled?mesh.userData.g02UV:mesh.userData.g02BaseUV);
    }
  });
}

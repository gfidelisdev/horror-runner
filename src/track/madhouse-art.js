// Act IV — the same institution, seen from intake, the inverted ward and outside.
function madhouseArtPlan(seg,biome,sector){
  const d=seg.trackStart||0;
  const span=seg.type==='straight'&&!seg.isBranchStart&&!seg.special&&seg.len>=20;
  const crosses=(offset,period)=>Math.ceil((d-offset)/period)!==Math.ceil((d+seg.len-offset)/period);
  const yard=biome==='courtyard',twisted=biome==='twisted';
  return {span,twisted,yard,sector,side:Math.floor(d/24)%2?-1:1,
    gallery:span&&yard&&sector==='cloister'&&crosses(13,96),
    clock:span&&!yard&&(sector==='admission'||twisted)&&crosses(7,120),
    tower:span&&yard&&sector==='perimeter'&&crosses(13,96)};
}
function madhouseYardSky(){
  return !usesClassicArt()&&state!=='title'&&curCfg().biome==='courtyard'&&supportsMadhouseEnvironment(curCfg());
}

// The ceramic floor carries the pools of fluorescent light and the shadow of
// each rib. Reuse two repeatable maps instead of adding lights to every bay.
const wardFloors=new Map();
function wardFloor(twisted){
  if(wardFloors.has(twisted))return wardFloors.get(twisted);
  const w=512,h=576,cv=document.createElement('canvas');
  cv.width=w;cv.height=h;
  const c=cv.getContext('2d'),r=environmentRandom(twisted?4201:4101);
  c.fillStyle='#343937';c.fillRect(0,0,w,h);
  for(let i=0;i<16;i++)for(let j=0;j<18;j++){
    const x=i*32,y=j*32,b=144+r()*37;
    c.fillStyle=i===2||i===13?(twisted?'#643e38':'#355854'):'rgb('+b+','+(b+6)+','+(b+1)+')';
    c.fillRect(x+1,y+1,31,31);
    c.fillStyle='rgba(255,255,255,.28)';c.fillRect(x+1,y+1,30,1);
    if(r()<.15){
      c.beginPath();c.moveTo(x,y+r()*24);c.lineTo(x+14,y+17);c.lineTo(x+19,y+12);c.lineTo(x+32,y+r()*32);
      c.strokeStyle='rgba(32,28,27,.44)';c.stroke();
    }
  }
  const image=c.getImageData(0,0,w,h),p=image.data;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const u=x/w-.5,v=y/h*Math.PI*4,k=(y*w+x)*4;
    const shine=Math.pow(.5-.5*Math.cos(v),4)*Math.exp(-u*u*44);
    const grit=(r()-.5)*26,shade=(.72-.18*Math.cos(v))*(1-1.65*u*u);
    for(let j=0;j<3;j++)p[k+j]=(p[k+j]+grit)*shade+shine*(twisted?[86,27,15]:[49,72,68])[j];
  }
  c.putImageData(image,0,0);
  const map=new THREE.CanvasTexture(cv);map.wrapT=THREE.RepeatWrapping;map.anisotropy=4;
  const mat=new THREE.MeshStandardMaterial({map,bumpMap:map,bumpScale:.028,roughness:.48,metalness:.09});
  protectTrackResources(mat);wardFloors.set(twisted,mat);return mat;
}
function hospitalRetile(mesh,material,period){
  const uv=mesh.geometry.attributes.uv;
  for(let i=0;i<uv.count;i++)uv.setXY(i,i%2,uv.getY(i)*URBAN_SURFACES[mesh.name==='madhouse-floor'?'terrazzo':'paving'].size/period);
  mesh.material=material;
}
function wardArch(b,seg,s,plan,twist,i){
  const frame=urbanFrameAt(seg.sample(s)),add=(...args)=>b.shape(frame,...args);
  const stone=twist?0x754c42:0x807a66,trim=twist?0x412329:0x364d4b;
  const drift=twist*Math.sin((s+seg.trackStart)*.33)*1.23;
  for(const side of [-1,1]){
    const x=side*4.87;
    add('brick',x,1.97,0,.51,3.98,.62,twist?0x733c35:0x684f41);
    for(const y of [.29,1.53,3.74,4.02])add('saltStone',x,y,0,.75,y===.29?.59:.19,.81,stone);
    add('metal',x-side*.3,2.56,0,.075,1.84,.28,trim);
    add('metal',x-side*.46,2.8,0,.32,.62,.45,trim);
    add('lightPanel',x-side*.5,2.81,0,.32,.42,.47,twist?0xf46632:0xffc67b);
  }
  for(let j=0;j<17;j++){
    const a=(j+.5)*Math.PI/17,si=Math.sin(a),co=Math.cos(a);
    const x=4.86*co+drift*si,y=3.84+2.12*si;
    const dx=4.86*si-drift*co,dy=-2.12*co;
    add('saltStone',x,y,0,Math.hypot(dx,dy)*.199,j===8?.58:.36,.71,
      j===8?0xb8a78c:stone,{rz:Math.atan2(dy,dx)});
  }
  if(plan.clock&&i===0){
    add('metal',drift,5.61,.43,.11,.76,.12,trim);
    callingDial(add,drift,5.04,.49,.64,twist?0xe97d55:0xf9db99,false);
  }
}
function wardWindow(add,w,twist,r){
  const glow=twist?0xa43e29:r()<.4?0xaccabc:0xc3b07e;
  add('metal',0,4.52,.22,w+.21,1.16,.24,0x324342);
  add('lightPanel',0,4.53,.36,w,.94,.052,glow);
  for(let j=-3;j<=3;j++)add('metal',w*j/8,4.53,.42,.052,.98,.09,0x283537);
  add('metal',0,4.74,.42,w,.057,.09,0x283537);
}
function wardDetails(b,seg,g,layout,plan){
  const {sector,distortion:t}=layout;
  const floor=g.getObjectByName('madhouse-floor');
  if(floor)hospitalRetile(floor,wardFloor(plan.twisted),12);
  // Bake soft bands between light fixtures into each section's own vertices.
  // The palette is shared by the whole game and must stay untouched.
  for(const wall of g.children||[]){
    if(!wall.name.startsWith('madhouse-wall-'))continue;
    const {color,uv}=wall.geometry.attributes;
    const scale=URBAN_SURFACES[wall.name.slice('madhouse-wall-'.length)].size;
    for(let i=0;i<color.count;i++){
      const u=uv.getX(i)*scale,y=uv.getY(i)*scale;
      const falloff=.72-.17*Math.cos(u*Math.PI/3)-.12*Math.cos(u*Math.PI/6);
      const shade=falloff*(y>5?.74:y<.3?.77:1);
      color.setXYZ(i,color.getX(i)*shade,color.getY(i)*shade*(t?1-.19*t:1),
        color.getZ(i)*shade*(t?1-.23*t:1.04));
    }
  }
  if(!plan.span)return;
  const r=environmentRandom(environmentSeed('intake',seg.trackStart,sector));
  for(let i=0;i<2;i++)wardArch(b,seg,seg.len*(i?.98:.49),plan,t,i);
  for(const bay of layout.bays){
    if(bay.width<3.8)continue;
    const f=urbanFrame(seg,bay.s,bay.side,5.05);
    const add=(...args)=>b.shape(f,...args);
    if(sector==='observation'||sector==='echo'||sector==='admission'&&r()<.52){
      wardWindow(add,Math.min(3.6,bay.width*.72),t,r);
    }
    if(sector==='service'){
      for(const y of [4.27,4.66,5.09]){
        add('rustedMetal',0,y,.29,.28,bay.width+.21,.28,0x895637,{cylinder:true,rz:Math.PI/2});
        add('metal',1.28,y,.29,.39,.14,.39,0x393d38,{cylinder:true,rz:Math.PI/2});
      }
    }
    if(sector==='treatment'||sector==='rupture'){
      // Opaque, pleated privacy screens with a few gaps.
      add('metal',0,4.34,.89,bay.width*.77,.075,.13,0x626964);
      for(const x of [-1.6,1.6])add('metal',x,4.34,.45,.08,.09,1.03,0x646960);
      const count=6+Math.floor(r()*6);
      for(let j=0;j<count;j++){
        const drop=2.87+r()*.51+(t?Math.sin(j*.6)*.45:0);
        add('plaster',bay.side*(1.95-j*.22),4.27-drop*.5,.86, .28,drop,.08,
          j%2?(t?0x803332:0x99a996):(t?0x592426:0x647e73),{ry:j%2?.48:-.48});
      }
    }
    if(t>.4){
      // Tilted steel frames high on the walls, never on the runner's line.
      const a=bay.side*t*(.21+r()*.53);
      add('metal',0,4.97,.47,2.44,.99,.38,0x352328,{rz:a});
      add('lightPanel',0,4.97,.68,2.19,.77,.062,0xc04a24,{rz:a});
      for(let j=-3;j<=3;j++)add('metal',j*.29*Math.cos(a),4.97+j*.29*Math.sin(a),.74,.06,.83,.08,0x291e20,{rz:a});
    }
  }
  for(let i=0;i<2;i++){
    const f=urbanFrameAt(seg.sample(seg.len*(i?.75:.25))),add=(...args)=>b.shape(f,...args);
    const color=t?0xc7512f:sector==='treatment'?0x9dbcb6:0xd7e9d8;
    for(const x of [-2.8,2.8]){
      add('metal',x,5.86,0,.46,.25,4.18,0x353b38);
      add('lightPanel',x,5.71,0,.31,.06,3.97,color);
    }
    if(t>.38){
      // Hanging cable loops sag toward opposite walls as distortion grows.
      for(const side of [-1,1])for(const end of [-1,1]){
        add('metal',side*2.34+end*1.52,6.13,.58,.1,.74,.1,0x281e1d);
      }
      for(const side of [-1,1])for(let j=0;j<12;j++){
        const a=(j+.5)*Math.PI/12;
        const depth=(side===plan.side?1.61:1.11)*t;
        add('metal',side*2.34+1.52*Math.cos(a),5.84-depth*Math.sin(a),.58,.09,.46,.10,0x23191b,
          {rz:Math.atan2(1.52*Math.sin(a),-depth*Math.cos(a))});
      }
    }
  }
}

function yardDetails(b,seg,g,layout,plan){
  const path=g.getObjectByName('madhouse-courtyard-path');
  if(path)hospitalRetile(path,shutterRoad(),12);
  if(!plan.span)return;
  const r=environmentRandom(environmentSeed('yard',seg.trackStart));
  if(plan.gallery)shutterGallery(b,seg,seg.len*.72,{last:false});
  for(const side of [-1,1]){
    const lamp=urbanFrame(seg,seg.len*(side===plan.side?.22:.54),side,4.72);
    shutterLantern(b,g,lamp);
    if(plan.sector==='service-yard'){
      const f=urbanFrame(seg,seg.len*.47,side,6.38),add=(...args)=>b.shape(f,...args);
      for(const y of [3.35,3.83]){
        add('rustedMetal',0,y,0,.38,seg.len,.38,0x705449,{cylinder:true,rz:Math.PI/2});
        for(const x of [-8,-4,0,4,8])add('metal',x,y,0,.49,.19,.49,0x473c37,{cylinder:true,rz:Math.PI/2});
      }
      for(const x of [-7,0,7])add('metal',x,1.95,0,.23,3.97,.23,0x433831);
      add('brick',4,7,-5.75,1.81,14,1.81,0x794834,{cylinder:true});
      add('concrete',4,14,-5.75,2.02,.42,2.02,0xa39176,{cylinder:true});
    }else{
      const n=plan.sector==='garden'?3:2;
      for(let i=0;i<n;i++){
        // Hanging moss reaches farther toward the trail than cypress crowns.
        const grove=plan.sector==='garden'&&i===1;
        const f=urbanFrame(seg,seg.len*(i+.42+r()*.17)/n,side,grove?7.7:6.86);
        if(grove)callingGrove(b,f,r,false);
        else shutterPine(b,f,r);
        wildShrub(b,f,r);
      }
    }
    if(plan.tower){
      const f=urbanFrame(seg,seg.len*.69,side,6.98);
      const add=(...args)=>b.shape(f,...args);
      add('brick',0,6.21,0,4.07,12.5,4.07,0x77483e);
      for(const y of [1.05,8.79,12.32])add('saltStone',0,y,0,4.4,.34,4.43,0x9b9788);
      for(const j of [-1,0,1]){
        add('lightPanel',j,10.53,2.06,.65,2.14,.09,0xc99a6e);
        add('lightPanel',side*2.06,10.53,j,.09,2.14,.65,0xc99a6e);
      }
      add('roof',0,14.47,0,6.35,4.43,6.35,0x29353b,{cone:true});
    }
  }
}


// Downloaded CC0 props sit outside the gameplay envelope. The placement plan
// is independent of gameplay RNG and uses relatively sparse, authored sets.
// x/z dimensions are fit explicitly because the source meshes use mixed units.
const ASYLUM_DRESSING = Object.freeze({
  door:{size:[1.65,3.05,.19],tris:866},
  cabinet:{size:[.78,1.67,.67],tris:1084},
  locker:{size:[.55,1.88,.55],tris:5748},
  wheelchair:{size:[.87,1.23,1.12],tris:6028},
  bench:{size:[1.95,1.05,.75],tris:1976},
  sink:{size:[.75,.28,.60],tris:1352},
  column:{size:[.86,4.5,.86],tris:1048},
  lamp:{size:[.32,.69,.48],tris:1426},
  bed:{size:[1.24,1.04,2.48],tris:3684}
});
function asylumDressingPlan(seg,layout,biome){
  if(seg.type!=='straight'||seg.isBranchStart||seg.special||seg.len<20)return [];
  const d=seg.trackStart||0,step=Math.floor(d/24),t=layout.distortion||0,yard=biome==='courtyard';
  const bays=layout.bays.filter(b=>b.width>=3.8&&b.s>=3&&b.s<=seg.len-3);
  const side=step%2?-1:1;
  const bay=bays.find(b=>b.side===side&&b.mode==='equipment')||bays.find(b=>b.side===side&&b.mode==='door')||bays.find(b=>b.side===side)||bays[0];
  if(!bay)return [];
  const out=[];
  const put=(kind,s,side,lat,y=0,turn=0,roll=0,inverted=false)=>out.push({kind,s,side,lat,y,turn,roll,inverted});
  const s=Math.max(3,Math.min(seg.len-3,bay.s));
  if(yard){
    // Architecture: columns in the cloister arcade; ornamental seats and
    // lanterns in the garden. No furniture in the service-yard traffic line.
    if(layout.sector==='cloister'||layout.sector==='perimeter'){
      put('column',seg.len*.27,side,6.55);
      put('column',seg.len*.73,side,6.55);
    }else if(layout.sector==='garden'&&step%2===0){
      put('bench',s,side,5.95,0,0);
    }else if(layout.sector==='service-yard'&&step%3===0){
      put('lamp',s,side,7.25,2.65);
    }
    return out;
  }
  // Alternate focal props; never pack every door or bay with identical assets.
  if(biome==='ward'){
    switch(layout.sector){
      case 'admission':
        if(step%3===0)put('wheelchair',s,side,4.55,0,Math.PI/2);
        else if(step%3===1)put('cabinet',s,side,4.75);
        else put('sink',s,side,4.90,.84);
        break;
      case 'observation':
        if(step%3===0)put('wheelchair',s,side,4.55,0,Math.PI/2);
        else put('cabinet',s,side,4.72);
        break;
      case 'service':
        put(step%2?'locker':'cabinet',Math.min(seg.len-3,s+1.3),side,4.7);
        break;
      case 'treatment':
        if(step%2===0)put('bed',s,side,4.55,0,Math.PI/2);
        else put('sink',s,side,4.85,.84);
        break;
    }
  }else{
    if(layout.sector==='echo'){
      put(step%2?'cabinet':'wheelchair',s,side,4.62,0,step%2?0:Math.PI/2,side*t*.12);
    }else if(layout.sector==='fracture'){
      if(step%2===0)put('bed',s,side,4.68,2.9,Math.PI/2,side*t*.30,true);
      else put('locker',s,side,4.65,.55,0,side*t*.21);
    }else{
      if(step%2===0)put('bed',seg.len*.55,0,0,6.05,Math.PI/2,.14,true);
      else put('wheelchair',s,side,4.67,4.1,Math.PI/2,side*.23,true);
    }
  }
  const door=bays.find(b=>b.side===-side&&b.mode==='door'&&b.width>=4);
  // Use an authentic metal-door silhouette on the opposite wall, offset from
  // the original doorway: the old geometry stays the fail-safe background.
  if(door&&step%3===1)put('door',door.s,door.side,4.91,0,Math.PI,side*t*.10);
  else if(step%2===0)put('lamp',seg.len*.78,-side,4.98,3.2,0,side*t*.10);
  return out;
}

const asylumMaterials=new Map(),asylumUvGeometry=new Map();
function asylumMeshUv(o){
  if(o.geometry.attributes.uv)return;
  const source=o.geometry;
  if(!asylumUvGeometry.has(source)){
    const geometry=source.clone(),p=geometry.attributes.position,n=geometry.attributes.normal,uv=[];
    geometry.computeBoundingBox();const box=geometry.boundingBox,span=box.getSize(new THREE.Vector3());
    const extent=Math.max(span.x,span.y,span.z,.0001);
    for(let i=0;i<p.count;i++){
      const x=(p.getX(i)-box.min.x)/extent,y=(p.getY(i)-box.min.y)/extent,z=(p.getZ(i)-box.min.z)/extent;
      const ax=Math.abs(n.getX(i)),ay=Math.abs(n.getY(i)),az=Math.abs(n.getZ(i));
      uv.push(ax>ay&&ax>az?z:x,ay>ax&&ay>az?z:y);
    }
    geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));protectTrackResources(geometry);asylumUvGeometry.set(source,geometry);
  }
  o.geometry=asylumUvGeometry.get(source);
}
function asylumSurface(kind,node,material,twisted){
  const name=(node.name+' '+(material?.name||'')).toLowerCase();
  let style='metal',color=twisted?0x6c4a42:0x84928b;
  if(kind==='bed'){
    if(/comforter|pillow|mattress/.test(name)){style='plaster';color=twisted?0x81635d:0xa4b0a6;}
    else{style='rustedMetal';color=twisted?0x713a2d:0x788980;}
  }else if(kind==='column'){style='saltStone';color=twisted?0x82675b:0xb4aa95;}
  else if(kind==='sink'){style='tile';color=twisted?0x9a8176:0xbfc7ba;}
  else if(kind==='bench'){style='timber';color=0x657966;}
  else if(kind==='door'){
    if(name.includes('glass')){style='glass';color=twisted?0x312025:0x233a3b;}
    else if(/handle|plate/.test(name)){style='rustedMetal';color=0x8a8370;}
    else {style=twisted?'rustedMetal':'metal';color=twisted?0x734740:0x55726e;}
  }else if(kind==='wheelchair'){
    style=name.includes('wheel_')?'metal':'rustedMetal';
    color=name.includes('wheel_')?0x333936:twisted?0x725449:0x777e77;
  }else if(kind==='lamp'){style='rustedMetal';color=0x727065;}
  else {style=twisted?'rustedMetal':'metal';color=twisted?0x754e46:0x85978d;}
  const uv=!!node.geometry.attributes.uv,key=[style,color,uv].join(':');
  if(!asylumMaterials.has(key)){
    const palette=getUrbanPalette()[style];
    const m=new THREE.MeshStandardMaterial({color,roughness:style==='glass'?.34:.79,metalness:style.includes('Metal')||style==='metal'?.24:.04,
      map:uv?palette.map:null,bumpMap:uv?palette.bumpMap:null,bumpScale:uv?Math.min(.035,palette.bumpScale||0):0});
    protectTrackResources(m);asylumMaterials.set(key,m);
  }
  return asylumMaterials.get(key);
}
function installAsylumDressing(slot){
  const {kind,twisted,inverted}=slot.userData.asylumProp;
  const key='asylum_'+kind;
  if(slot.userData.installed||!ASSETS[key])return false;
  const model=cloneAsset(key);if(!model)return false;
  const size=new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3());
  if(![size.x,size.y,size.z].every(v=>Number.isFinite(v)&&v>.00001))return false;
  const [x,y,z]=ASYLUM_DRESSING[kind].size;
  model.scale.multiply(new THREE.Vector3(x/size.x,y/size.y,z/size.z));
  model.traverse(o=>{if(o.isMesh){asylumMeshUv(o);o.material=Array.isArray(o.material)?
    o.material.map(m=>asylumSurface(kind,o,m,twisted)):asylumSurface(kind,o,o.material,twisted);}});
  // Inverted furniture is intentionally upside down, with a safe overhead
  // attachment point. Geometry normalization still uses its original floor.
  if(inverted)model.rotation.z=Math.PI;
  model.name='asylum-model-'+kind;slot.add(model);slot.userData.installed=true;
  if(slot.userData.g03Contact)g03AttachContact(slot);
  return true;
}
function buildAsylumDressing(seg,g,layout,biome,batch){
  const plan=asylumDressingPlan(seg,layout,biome);if(!plan.length)return null;
  const root=new THREE.Group();root.name='asylum-imported-dressing';
  const columns=plan.filter(p=>p.kind==='column');
  if(batch&&columns.length===2){
    // A roofed arcade along the institutional facade; the GLB columns
    // become actual supports for a continuous stone entablature.
    const side=columns[0].side,frame=urbanFrame(seg,seg.len*.5,side,6.55);
    const span=columns[1].s-columns[0].s+1.25;
    batch.shape(frame,'saltStone',0,4.62,0,span,.28,.94,0x8b8677);
    batch.shape(frame,'saltStone',0,4.82,-.72,span+.3,.18,2.36,0x9e9580);
    batch.shape(frame,'roof',0,5.00,-.82,span+.45,.16,2.64,0x3d4948,{rx:.09});
  }
  for(const p of plan){
    const frame=p.side?urbanFrame(seg,p.s,p.side,p.lat):urbanFrameAt(seg.sample(p.s));
    const slot=new THREE.Group();slot.name='asylum-slot-'+p.kind;
    slot.position.copy(frame.origin);slot.position.y+=p.y;
    slot.rotation.set(0,frame.yaw+p.turn,p.roll,'YXZ');
    slot.userData.asylumProp={...p,twisted:biome==='twisted'};
    root.add(slot);installAsylumDressing(slot);
  }
  g.add(root);return root;
}
function refreshAsylumDressing(key){
  // Only upgrade the live track. Detached/pruned roots are not retained.
  if(typeof scene==='undefined')return;
  const slots=[];scene.traverse(o=>{if(o.userData.asylumProp&&'asylum_'+o.userData.asylumProp.kind===key)slots.push(o);});
  for(const slot of slots)installAsylumDressing(slot);
}

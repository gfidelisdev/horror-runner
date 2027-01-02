// Sprint 9: authored rules for procedural streets, independent of the game RNG.
// Everything in this module is presentation-only; no obstacle or trigger is added.
function environmentRandom(seed) {
  let x = seed >>> 0;
  return () => ((x = (Math.imul(x, 1664525) + 1013904223) >>> 0) / 4294967296);
}
function environmentSeed(...values) {
  let h = 2166136261;
  for (const value of values) {
    for (const ch of String(value)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
    h = Math.imul(h ^ 124, 16777619);
  }
  return h >>> 0;
}
function urbanDistrict(distance, goal = 1800) {
  const p = Math.max(0, distance) / Math.max(1, goal);
  return p < .25 ? 'residential' : p < .50 ? 'commercial' : p < .72 ? 'mixed' : 'service';
}
function supportsUrbanEnvironment(cfg) {
  return cfg?.id === 'ch1_alley' && !cfg.editorLevel && !cfg.customMapUrl && !cfg.graphMap && !cfg.freeRoam;
}
const URBAN_LOT_TYPES = Object.freeze({
  residential: ['house', 'house', 'rowhouse', 'garden'],
  commercial: ['shop', 'shop', 'office', 'rowhouse'],
  mixed: ['rowhouse', 'shop', 'workshop', 'garden'],
  service: ['workshop', 'garage', 'office', 'workshop']
});
function planUrbanLots(seg, goal = 1800, districtOverride = null) {
  const district = districtOverride || urbanDistrict(seg.trackStart || 0, goal);
  const junction = ['turn', 'fork', 'yfork', 'sideexit', 'plaza'].includes(seg.type);
  const from = seg.isBranchStart ? Math.min(seg.len, 12) : 0;
  const to = junction ? Math.min(seg.len, 5) : seg.len;
  const span = to - from;
  const lots = [];
  if (span < 5) return { district, lots, junction };
  const count = Math.max(1, Math.round(span / (district === 'service' ? 8 : 7.5)));
  const lotWidth = span / count;
  for (const side of [-1, 1]) {
    const r = environmentRandom(environmentSeed('urban', Math.round(seg.trackStart || 0),
      Math.round((seg.startPos?.x || 0) * 2), Math.round((seg.startPos?.z || 0) * 2), side));
    // Adjacent lots share a palette and land use, but not the same silhouette.
    for (let i = 0; i < count; i++) {
      const s = from + lotWidth * (i + .5);
      const type = URBAN_LOT_TYPES[district][Math.floor(r() * URBAN_LOT_TYPES[district].length)];
      const wide = type === 'house' || type === 'garden';
      const width = Math.min(lotWidth - .7, seg.type === 'curve' ? 5.1 : 7.6) * (.92 + r() * .08);
      const setback = wide ? 6.55 + r() * .45 : 5.75 + r() * .45;
      const depth = Math.min(10.9 - setback, 3.4 + r() * .65);
      const height = type === 'garden' ? 2.0 : type === 'house' ? 3.1 + r() * 1.3
        : type === 'garage' || type === 'workshop' ? 3.7 + r() * 1.3 : 5.5 + r() * 2.3;
      lots.push({s, side, type, width, setback, depth, height, seed: Math.floor(r() * 4294967296),
        car: seg.type === 'straight' && type === 'house' && i === 0 && r() < .75 && lotWidth >= 6});
    }
  }
  return { district, lots, junction };
}

// Repeated detail is baked into one geometry per material and segment.
// UVs are proportional to physical surface dimensions, not stretched per box.
const URBAN_SURFACES = Object.freeze({
  brick: { size:1.6, roughness:.92, bump:.075 },
  plaster: { size:3.2, roughness:.91, bump:.045 },
  concrete: { size:2.4, roughness:.88, bump:.05 },
  roof: { size:1.8, roughness:.88, bump:.05 },
  metal: { size:2.0, roughness:.55, bump:.018, metalness:.23 },
  timber: { size:1.8, roughness:.85, bump:.045 },
  glass: { size:2.0, roughness:.32, bump:0, metalness:.12 },
  asphalt: { size:4.0, roughness:.94, bump:.045 },
  paving: { size:2.4, roughness:.91, bump:.045 },
  foliage: { size:2.0, roughness:.98, bump:0 },
  marketSign: { size:1, roughness:.86, bump:0 },
  repairSign: { size:1, roughness:.86, bump:0 },
  laundrySign: { size:1, roughness:.86, bump:0 },
  pharmacySign: { size:1, roughness:.86, bump:0 },
  tile: { size:1.6, roughness:.54, bump:.025 },
  terrazzo: { size:2.4, roughness:.69, bump:.025 },
  soil: { size:4, roughness:.99, bump:.055 },
  forestBark: { size:2.8, roughness:.95, bump:.075 },
  forestLeaf: { size:2.2, roughness:.96, bump:.018 },
  stoneRough: { size:3.2, roughness:.91, bump:.075 },
  trailDirt: { size:4, roughness:.96, bump:.06 },
  wetMud: { size:3.2, roughness:.62, bump:.055 },
  water: { size:7.5, roughness:.40, metalness:.10, bump:.025 },
  field: { size:3.4, roughness:.95, bump:.045 },
  plank: { size:2.4, roughness:.85, bump:.055 },
  reed: { size:1.5, roughness:.93, bump:0 },
  rustedMetal: { size:2.4, roughness:.76, metalness:.18, bump:.075 },
  saltStone: { size:3.4, roughness:.94, bump:.075 },
  crackedTile: { size:3.2, roughness:.66, bump:.035 },
  marble: { size:3.2, roughness:.66, bump:.025 },
  lightPanel: { size:1, roughness:1, bump:0, unlit:true },
  wardSign: { size:1, roughness:.86, bump:0 },
  observationSign: { size:1, roughness:.86, bump:0 },
  treatmentSign: { size:1, roughness:.86, bump:0 },
  serviceSign: { size:1, roughness:.86, bump:0 }
});
let urbanPalette = null;
function makeUrbanTexture(kind) {
  if (kind === 'glass' || kind === 'foliage' || kind === 'lightPanel') return null;
  if(kind.endsWith('Sign')){
    const c=document.createElement('canvas');c.width=256;c.height=64;
    const ctx=c.getContext('2d');
    const signs={marketSign:['MARKET','#485a56'],repairSign:['REPAIRS','#69604f'],laundrySign:['LAUNDRY','#586976'],pharmacySign:['PHARMACY','#78605b'],wardSign:['WARD','#434f49'],observationSign:['OBSERVATION','#415961'],treatmentSign:['TREATMENT','#64534b'],serviceSign:['SERVICE','#555851']};
    const [label,tint]=signs[kind];
    ctx.fillStyle=tint;ctx.fillRect(0,0,256,64);
    ctx.strokeStyle='#aba998';ctx.lineWidth=2;ctx.strokeRect(5,5,246,54);
    ctx.fillStyle='#e1dbca';ctx.font='bold 32px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.fillText(label,128,33,230);
    return new THREE.CanvasTexture(c);
  }
  const n = 256, canvas = document.createElement('canvas');
  canvas.width = canvas.height = n;
  const ctx = canvas.getContext('2d'), r = environmentRandom(environmentSeed('material',kind));
  const fine = new Float32Array(n*n), grid = Array.from({length:64},()=>r());
  for(let i=0;i<fine.length;i++) fine[i]=r();
  const smooth = (x,y) => {
    const a=x/n*8,b=y/n*8,i=Math.floor(a),j=Math.floor(b),u=a-i,v=b-j;
    const get=(a,b)=>grid[((b+8)%8)*8+(a+8)%8];
    return (get(i,j)*(1-u)+get(i+1,j)*u)*(1-v)+(get(i,j+1)*(1-u)+get(i+1,j+1)*u)*v;
  };
  const img=ctx.createImageData(n,n);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const noise=(fine[y*n+x]-.5), cloud=(smooth(x,y)-.5);
    let v=220+noise*21+cloud*65;
    if(kind==='brick'){
      const row=Math.floor(y/32), xx=(x+(row%2)*32)%64, yy=y%32;
      if(xx<3||yy<3)v=112+noise*24;
      else v=202+cloud*44+noise*22+((Math.sin(Math.floor((x+(row%2)*32)/64)*11+row*7)+1)*12);
      if(yy===3||xx===3)v+=22;
    }else if(kind==='tile'){
      const xx=x%32,yy=y%32;v=222+cloud*35+noise*11;
      if(xx<2||yy<2)v=114+noise*22;
      else if(xx===2||yy===2)v+=15;
    }else if(kind==='terrazzo'){
      v=191+cloud*36+noise*26;
      if(fine[y*n+x]>.91)v+=50;
      else if(fine[y*n+x]<.05)v-=51;
    }else if(kind==='soil'){
      v=162+cloud*59+noise*49;
      if(fine[y*n+x]>.94)v+=39;
    }else if(kind==='forestBark'){
      const groove=Math.sin(x*.19+1.55*Math.sin(y*.018))+.56*Math.sin(x*.44-y*.035);
      v=157+groove*25+noise*30+cloud*43;
      if(groove<-.96)v-=36;
    }else if(kind==='forestLeaf'){
      const mottled=Math.sin(x*.36+y*.29)*Math.sin(y*.40-x*.14);
      v=178+cloud*49+noise*38+mottled*19;
      if(fine[y*n+x]<.09)v-=35;
    }else if(kind==='stoneRough'){
      v=183+cloud*86+noise*36+Math.sin(x*.11+Math.sin(y*.08)*3)*12;
    }else if(kind==='trailDirt'){
      v=170+cloud*65+noise*46;
      if(fine[y*n+x]>.94)v+=36;
      if(fine[y*n+x]<.055)v-=42;
    }else if(kind==='wetMud'){
      v=155+cloud*70+noise*28+Math.sin(x*.12+Math.sin(y*.045)*4)*10;
    }else if(kind==='water'){
      const ripple=Math.sin(y*.17+Math.sin(x*.041)*1.4)+.38*Math.sin(y*.32-x*.025);
      v=179+cloud*23+ripple*20+noise*10;
      if(ripple>1.17)v+=29;
    }else if(kind==='field'){
      const furrow=Math.cos(x*Math.PI/16+Math.sin(y*.023)*.45);
      v=165+cloud*38+furrow*31+noise*23;
    }else if(kind==='plank'){
      const yy=y%32;
      v=176+cloud*40+noise*19+Math.sin(x*.12+Math.sin(y*.15)*.7)*13;
      if(yy<3)v-=72;
      if(yy===3)v+=28;
      if((Math.floor(y/32)%2)*64===x%128)v-=45;
    }else if(kind==='reed'){
      v=190+noise*17+Math.sin(x*.30)*21+cloud*30;
    }else if(kind==='rustedMetal'){
      const bands=Math.sin(y*Math.PI/9);
      v=175+cloud*74+noise*26+bands*10;
      if(cloud<-.23)v-=35;
    }else if(kind==='saltStone'){
      const yy=y%48,xx=(x+(Math.floor(y/48)%2)*48)%96;
      v=191+cloud*56+noise*33;
      if(xx<3||yy<3)v-=66;
    }else if(kind==='crackedTile'){
      v=222+cloud*38+noise*17;
      if(x%64<2||y%64<2)v-=50;
    }else if(kind==='marble'){
      const vein=Math.sin((x+y*.64)*.063+2.4*Math.sin(y*.049)+cloud*5);
      v=226+cloud*26+noise*14-(vein>.94?34:0);
    }else if(kind==='paving'){
      const xx=x%64,yy=y%64;v=197+cloud*48+noise*20;
      if(xx<2||yy<2)v=105+noise*18;
    }else if(kind==='roof'){
      const row=Math.floor(y/32),xx=(x+row%2*16)%32,yy=y%32;
      v=185+cloud*38+noise*16+Math.sin(xx/32*Math.PI)*28-(yy<3?52:0);
    }else if(kind==='timber'){
      v=205+cloud*38+Math.sin(x*.39+Math.sin(y*.04)*1.5)*15+noise*20-(x%64<3?65:0);
    }else if(kind==='metal'){
      v=210+cloud*40+noise*12+(Math.sin(y*Math.PI/8)*13);
    }else if(kind==='asphalt'){
      v=169+noise*52+cloud*35;
      if(fine[y*n+x]>.985)v+=35;
    }else if(kind==='plaster'){
      v=225+cloud*68+noise*20;
      if(cloud<-.28)v-=22;
    }else if(kind==='concrete')v=211+cloud*62+noise*34;
    const o=(y*n+x)*4;img.data[o]=img.data[o+1]=img.data[o+2]=Math.max(32,Math.min(255,v));img.data[o+3]=255;
  }
  ctx.putImageData(img,0,0);
  if(kind==='crackedTile'){
    // Seeded branching hairline crazing, not holes in the running surface.
    for(let i=0;i<8;i++){
      let x=r()*n,y=r()*n;
      ctx.beginPath();ctx.moveTo(x,y);ctx.strokeStyle='rgba(65,58,67,.52)';ctx.lineWidth=.8+r()*1.4;
      for(let j=0;j<5;j++){x+=(r()-.5)*65;y+=(r()-.25)*40;ctx.lineTo(x,y);}
      ctx.stroke();
    }
  }
  // Short weathered streaks: legible at running distance, not black noise.
  if(kind==='plaster'||kind==='concrete'){
    for(let i=0;i<20;i++){
      const x=r()*n,y=r()*n,h=8+r()*33;
      const grad=ctx.createLinearGradient(x,y,x,y+h);
      grad.addColorStop(0,'rgba(65,59,49,.18)');grad.addColorStop(1,'rgba(65,59,49,0)');
      ctx.fillStyle=grad;ctx.fillRect(x,y,1+r()*5,h);
    }
  }
  const tex=new THREE.CanvasTexture(canvas);
  tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
  tex.anisotropy=4;return tex;
}
function getUrbanPalette() {
  if(urbanPalette)return urbanPalette;
  urbanPalette={};
  for(const [key,def] of Object.entries(URBAN_SURFACES)){
    const tx=makeUrbanTexture(key);
    const options={color:0xffffff,vertexColors:true,roughness:def.roughness,metalness:def.metalness||0};
    if(tx){options.map=tx;if(def.bump){options.bumpMap=tx;options.bumpScale=def.bump;}}
    urbanPalette[key]=def.unlit?new THREE.MeshBasicMaterial({color:0xffffff,vertexColors:true}):new THREE.MeshStandardMaterial(options);
  }
  protectTrackResources(Object.values(urbanPalette));
  return urbanPalette;
}
function urbanFrame(seg, s, side, lat) {
  const sm=seg.sample(s);
  return { origin:sm.pos.clone().addScaledVector(sm.right,side*lat), yaw:sm.yaw-side*Math.PI/2 };
}
function urbanFrameAt(sm) { return {origin:sm.pos.clone(),yaw:sm.yaw}; }
function urbanLocalPoint(frame,x,y,z) {
  const c=Math.cos(frame.yaw),s=Math.sin(frame.yaw);
  return new THREE.Vector3(frame.origin.x+c*x+s*z,frame.origin.y+y,frame.origin.z-s*x+c*z);
}
class EnvironmentBatch {
  constructor(){
    this.data=new Map();
    this.box=new THREE.BoxGeometry(1,1,1);
    this.foliage=new THREE.IcosahedronGeometry(1,1);
    this.cylinder=new THREE.CylinderGeometry(.5,.5,1,12);
    this.cone=new THREE.ConeGeometry(.5,1,9);
  }
  wildCrownGeometry(){
    if(this.wildCrown)return this.wildCrown;
    const g=new THREE.IcosahedronGeometry(1,1),pos=g.attributes.position;
    for(let i=0;i<pos.count;i++){
      const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
      const f=1+.13*Math.sin(6*x+4*z)+.10*Math.cos(8*y-5*z)+.065*Math.sin(8*z+3*x);
      pos.setXYZ(i,x*f,y*f,z*f);
    }
    g.computeVertexNormals();this.wildCrown=g;return g;
  }
  shape(frame,key,x,y,z,w,h,d,tint,{rx=0,ry=0,rz=0,foliage=false,cylinder=false,cone=false,crown=false,geometry=null,alleyFacade=0}={}){
    const geom=geometry||(crown?this.wildCrownGeometry():foliage?this.foliage:cone?this.cone:cylinder?this.cylinder:this.box), p=geom.attributes.position, n=geom.attributes.normal,uv=geom.attributes.uv;
    const q=new THREE.Quaternion().setFromEuler(new THREE.Euler(rx,ry+frame.yaw,rz,'YXZ'));
    const pos=urbanLocalPoint(frame,x,y,z);
    const m=URBAN_SURFACES[key], scale=m.size;
    let out=this.data.get(key);
    if(!out){out={pos:[],normal:[],uv:[],color:[],indices:[]};this.data.set(key,out);}
    const weather=this.alleyWeather&&['brick','plaster','concrete'].includes(key);
    if(weather&&!out.alleyFace)out.alleyFace=[];
    const off=out.pos.length/3,col=new THREE.Color(tint),v=new THREE.Vector3(),normal=new THREE.Vector3();
    for(let i=0;i<p.count;i++){
      v.set(p.getX(i)*w,p.getY(i)*h,p.getZ(i)*d).applyQuaternion(q).add(pos);
      normal.set(n.getX(i)/w,n.getY(i)/h,n.getZ(i)/d).normalize().applyQuaternion(q);
      out.pos.push(v.x,v.y,v.z);out.normal.push(normal.x,normal.y,normal.z);
      if(weather)out.alleyFace.push(p.getX(i),v.y-frame.origin.y,h,alleyFacade&&n.getZ(i)>.5?alleyFacade:0);
      const faceX=Math.abs(n.getX(i))>.5, faceY=Math.abs(n.getY(i))>.5;
      out.uv.push((uv?uv.getX(i):0)*(key.endsWith('Sign')?1:(faceX?d:w)/scale),(uv?uv.getY(i):0)*(key.endsWith('Sign')?1:(faceY?d:h)/scale));
      // Slight baked occlusion beneath cornices/on undersides, no costly per-lamp shadows.
      const shade=normal.y<-.4?.72:normal.y>.6?1.04:.93;
      out.color.push(Math.min(1,col.r*shade),Math.min(1,col.g*shade),Math.min(1,col.b*shade));
    }
    if(geom.index)for(let i=0;i<geom.index.count;i++)out.indices.push(off+geom.index.getX(i));
    else for(let i=0;i<p.count;i++)out.indices.push(off+i);
  }
  boxAt(...args){this.shape(...args);}
  finish(group,name='urban-environment'){
    const palette=getUrbanPalette();
    const root=new THREE.Group();root.name=name;
    let triangles=0;
    for(const [key,out] of this.data){
      const g=new THREE.BufferGeometry();
      for(const [k,data,n] of [['position',out.pos,3],['normal',out.normal,3],['uv',out.uv,2],['color',out.color,3]])g.setAttribute(k,new THREE.Float32BufferAttribute(data,n));
      if(out.alleyFace)g.setAttribute('alleyFace',new THREE.Float32BufferAttribute(out.alleyFace,4));
      g.setIndex(out.indices);g.computeBoundingSphere();
      const mesh=new THREE.Mesh(g,palette[key]);mesh.name='urban-surface-'+key;if(out.alleyFace)applyAlleyMaterial(mesh,key);root.add(mesh);
      triangles+=out.indices.length/3;
    }
    root.userData.triangles=triangles;root.userData.batches=root.children.length;
    group.add(root);
    for(const car of this.parkedCars||[])group.add(car);
    for(const prop of this.townProps||[])group.add(prop);
    this.box.dispose();this.foliage.dispose();this.cylinder.dispose();this.cone.dispose();if(this.wildCrown)this.wildCrown.dispose();return root;
  }
}
function urbanWindow(add,x,y,w,h,accent,curtains=false){
  add('concrete',x,y,.045,w+.15,h+.16,.12,0x5b594f);
  add('glass',x,y,.12,w,h,.044,0x263a43);
  if(curtains){
    for(const side of [-1,1])add('timber',x+side*w*.30,y,.15,w*.28,h*.92,.025,0xb3ada0);
  }
  add('timber',x,y,.158,.055,h,.055,accent);
  add('timber',x,y+h*.19,.16,w,.055,.055,accent);
  add('concrete',x,y-h*.5-.07,.11,w+.24,.10,.25,0xa5a39a);
  add('concrete',x,y+h*.5+.065,.065,w+.16,.09,.18,0xb2a99a);
}
function urbanDoor(add,x,accent,w=1.05){
  add('concrete',x,1.10,.07,w+.18,2.23,.16,0x77736b);
  add('timber',x,1.08,.17,w,2.10,.10,accent);
  add('glass',x,1.68,.23,w*.72,.48,.025,0x293537);
  add('metal',x+w*.34,1.02,.255,.10,.065,.085,0xb9a787);
  add('concrete',x,.11,.19,w+.26,.22,.62,0x918a7c);
}
function urbanPlant(batch,frame,x,z,r){
  const h=1.9+r()*1.3;
  batch.shape(frame,'timber',x,h*.5,z,.12,h,.13,0x635044);
  for(let i=0;i<3;i++)batch.shape(frame,'foliage',x+(r()-.5)*.54,h+i*.28,z+(r()-.5)*.5,
    .67+r()*.3,.65+r()*.32,.69+r()*.3,[0x586750,0x718263,0x465747][i],{foliage:true});
}
function buildUrbanLot(batch,seg,lot,district,townArt=false) {
  const r=environmentRandom(lot.seed), frame=urbanFrame(seg,lot.s,lot.side,lot.setback);
  const add=(key,x,y,z,w,h,d,tint,rot)=>batch.shape(frame,key,x,y,z,w,h,d,tint,rot);
  const {type,width:w,depth:d,height:h}=lot;
  // Lots have ground of their own; the neutral terrain never reads as a void.
  const garden=type==='house'||type==='garden', gap=lot.setback-4.10;
  add(garden?'foliage':'concrete',0,-.055,(gap-d)/2,w+.15,.10,d+gap,garden?0x727b5f:0x8d8b80);
  if(lot.car)add('concrete',0,-.002,gap*.50,w*.73,.016,gap,0x939084);
  const accent=[0x46575b,0x756454,0x615b42,0x786a61,0x535e48][Math.floor(r()*5)];
  const color=[0xc4b7a1,0xb1b0a0,0xa6a9a5,0xbcaf9a,0xbca394][Math.floor(r()*5)];
  if(type==='garden'){
    add('foliage',0,.36,-d*.45,w,.72,d*.8,0x687451);
    add('concrete',0,.34,.02,w,.68,.25,0x837e70);
    add('concrete',0,.73,.02,w+.06,.13,.33,0xb2ad9d);
    urbanPlant(batch,frame,-w*.22,-1.5,r);urbanPlant(batch,frame,w*.24,-2.5,r);
    return;
  }
  const brick=type==='rowhouse'||type==='workshop'||r()<.30;
  const facade=brick?'brick':'plaster',wallColor=brick?[0xa6785d,0x9c7368,0xa98670][Math.floor(r()*3)]:color;
  const alleyFacade=type==='house'||type==='rowhouse'?1:type==='shop'?2:type==='office'?4:3;
  add(facade,0,h*.5,-d*.5,w,h,d,wallColor,{alleyFacade});
  // Dark plinth, articulated facade/cornice and varied rooflines.
  add('concrete',0,.23,.035,w+.025,.46,.12,0x807569);
  add('concrete',0,h-.14,.025,w+.025,.19,.18,0x8a8477);
  if(type==='house'||type==='rowhouse'){
    const rise=type==='house'?1.05+r()*.45:.68;
    const half=d/2+.22, pitch=Math.atan2(rise,half);
    add('roof',0,h+rise*.5,-d*.25,w+.34,.15,Math.hypot(half,rise),0x73645d,{rx:pitch});
    add('roof',0,h+rise*.5,-d*.75,w+.34,.15,Math.hypot(half,rise),0x73645d,{rx:-pitch});
    add('plaster',0,h+rise*.36,-d*.5,w-.12,rise*.73,d*.42,wallColor);
    add('timber',0,h+.04,.13,w+.29,.13,.20,0x57594f);
    if(r()<.6)add('brick',w*.31,h+rise*.67,-d*.69,.48,1.28,.53,0x92735e);
    urbanDoor(add,-w*.29,accent);
    urbanWindow(add,w*.19,1.62,Math.min(1.55,w*.36),1.37,0xc2bdb1,true);
    if(h>4.7){
      for(const x of [-w*.26,w*.26])urbanWindow(add,x,h-1.10,Math.min(1.2,w*.29),1.4,0xbab9ae,r()<.65);
      add('concrete',0,2.92,.045,w,.11,.15,0x908a7d);
    }
    // Yard boundary, gate gap, front steps and garden vegetation.
    if(type==='house'&&!lot.car){
      const dz=Math.min(1.55,lot.setback-4.65);
      add('concrete',w*.23,.36,dz,w*.48,.72,.26,0x938b7d);
      add('concrete',-w*.30,.36,dz,w*.23,.72,.26,0x938b7d);
      for(const x of [-w*.42,-w*.16,w*.02,w*.42])add('concrete',x,.54,dz,.20,1.08,.24,0xb5aa99);
      add('foliage',w*.20,.30,dz-.37,w*.35,.62,.64,0x647657);
      if(r()<.65)urbanPlant(batch,frame,w*.37,.40,r);
    }
  }else{
    add('concrete',0,h+.06,-d*.5,w+.20,.24,d+.20,0x8a8781);
    add('concrete',0,h+.39,.04,w+.12,.56,.25,wallColor);
    for(const x of [-w*.46,w*.46])add('concrete',x,h+.39,-d*.45,.19,.56,d,wallColor);
    if(type==='shop'){
      const doorX=w*.32;urbanDoor(add,doorX,accent,.85);
      const x=-w*.17,glw=w*.50;
      urbanWindow(add,x,1.57,glw,1.90,0xa7a397,false);
      add('glass',x,1.53,.19,glw*.91,1.6,.033,0x43565a);
      for(const offset of [-.22,.22])add('metal',x+glw*offset,1.52,.216,.048,1.74,.047,0xa4a49a);
      add('glass',x,1.93,.212,glw*.88,.27,.026,0x667c80);
      if(r()<.40)add('metal',x,2.02,.235,glw*.95,.64,.067,accent);
      else add('timber',x,1.14,.215,glw*.88,.09,.045,0xaaa291);
      // Display shelf and a closed awning; no interactive signage/obstacle.
      add('timber',x,.62,.23,glw,.09,.13,0x8c8071);
      add('metal',0,2.82,.36,w*.91,.23,.87,accent,{rx:.15});
      add(['marketSign','laundrySign','pharmacySign'][Math.floor(r()*3)],0,3.22,.10,w*.87,.47,.10,0xffffff);
    }else if(type==='garage'||type==='workshop'){
      const doorW=w*.64;
      add('concrete',-w*.08,1.38,.05,doorW+.12,2.8,.16,0x8f8c81);
      add('metal',-w*.08,1.36,.15,doorW,2.67,.13,accent);
      for(let j=1;j<9;j++)add('metal',-w*.08,j*.27,.23,doorW,.028,.045,0x585a54);
      add('metal',w*.38,.80,.13,.65,1.62,.16,0x555b56);
      add('concrete',0,2.93,.08,w*.79,.16,.29,0xaba395);
      if(type==='workshop'&&r()<.69)add('repairSign',-w*.08,3.26,.08,w*.61,.36,.11,0xffffff);
    }else{
      urbanDoor(add,0,accent);
      for(const x of [-w*.33,w*.33])urbanWindow(add,x,1.67,Math.min(1.2,w*.29),1.25,0xbabdb5,false);
    }
    if(h>4.8)for(const x of [-w*.29,w*.29])urbanWindow(add,x,h-1.34,Math.min(1.45,w*.36),1.65,0xb1b3a9,r()<.32);
    if(type==='office')add('metal',w*.27,h+.65,-d*.55,.85,1.15,.78,0x858c88);
  }
  // Pipe and cap, patch repairs and inset shadow beneath the trim.
  add('metal',w*.44,h*.47,.085,.09,h*.90,.12,0x77766e);
  add('metal',w*.38,h*.07,.09,.22,.10,.14,0x77766e);
  add('concrete',-w*.36,.56,.072,w*.15,.36+r()*.33,.028,0x77786b);
  if(lot.car)buildUrbanCar(batch,seg,lot);
  if(townArt)buildTownLotDressing(batch,seg,lot);
}
function buildUrbanCar(batch,seg,lot){
  // Parked entirely behind the 4m sidewalk edge, never a lane obstacle.
  const frame=urbanFrame(seg,lot.s,lot.side,4.98);
  const r=environmentRandom(lot.seed^0xa5612c), paint=[0x707e80,0x887b64,0x596976,0x897d75][Math.floor(r()*4)];
  const fallback=new THREE.Group(), carBatch=new EnvironmentBatch();
  const localFrame={origin:new THREE.Vector3(),yaw:-Math.PI/2};
  const add=(...args)=>carBatch.shape(localFrame,...args);
  add('metal',0,.53,0,3.75,.62,1.55,paint);
  add('metal',-.12,.99,-.02,1.96,.48,1.38,paint);
  add('glass',-.12,1.00,.70,1.65,.32,.055,0x34434d);
  add('glass',-.12,1.00,-.72,1.65,.32,.055,0x34434d);
  add('metal',-.12,1.00,.74,.07,.36,.045,paint);
  for(const x of [-1.18,1.18])for(const z of [-.76,.76]){
    add('concrete',x,.30,z,.60,.24,.60,0x292b29,{rx:Math.PI/2,cylinder:true});
    add('metal',x,.30,z*1.17,.35,.035,.35,0x777d7d,{rx:Math.PI/2,cylinder:true});
  }
  for(const x of [-1.85,1.85]){
    add('metal',x,.40,0,.14,.18,1.59,0x565b59);
    for(const z of [-.55,.55])add('glass',x,.70,z,.09,.20,.30,x>0?0xc3bc9f:0x824a3d);
  }
  carBatch.finish(fallback,'parked-car-fallback');
  const vehicle=emergencyVehicle('vehicle_sedan',fallback,[1.55,1.23,3.75]);
  vehicle.position.copy(frame.origin);vehicle.rotation.y=frame.yaw+Math.PI/2;
  (batch.parkedCars ||= []).push(vehicle);
}
function buildUrbanStreetFurniture(batch,seg,layout){
  if(layout.junction||seg.isBranchStart||seg.type==='curve')return;
  for(const side of [-1,1]){
    const r=environmentRandom(environmentSeed('street-furniture',Math.round(seg.trackStart||0),side));
    const sm=seg.sample(seg.len*(side===1?.77:.23)), frame=urbanFrameAt(sm);
    const x=side*4.26,add=(...args)=>batch.shape(frame,...args);
    add('metal',x,2.27,0,.13,4.53,.13,0x6e7878);
    if(batch.alleyWeather)batch.alleyContacts.push({s:seg.len*(side===1?.77:.23),side,lat:4.26,width:.62,depth:.62});
    add('metal',x-side*.29,4.49,0,.74,.105,.12,0x6e7878);
    add('metal',x-side*.64,4.36,0,.41,.17,.32,0x626d6e);
    add('glass',x-side*.64,4.26,0,.30,.05,.23,0xc1bd9e);
    // Occasional utility cabinet or tree, not scenery scattered in the road.
    if(r()<.55){
      add('metal',side*4.72,.47,1.7,.55,.95,.45,0x667067);
      if(batch.alleyWeather)batch.alleyContacts.push({s:Math.max(0,seg.len*(side===1?.77:.23)-1.7),side,lat:4.72,width:.90,depth:1.05});
      add('metal',side*4.72,.99,1.7,.61,.12,.51,0x8d9180);
    }
  }
}
// Continuous world-scaled ground strips, following the real lane ribbon.
function urbanStrip(seg,samples,offset,width,y,key,tint,name){
  const positions=[],uv=[],colors=[],indices=[],col=new THREE.Color(),scale=URBAN_SURFACES[key].size;
  for(let i=0;i<samples.length;i++){
    const sm=samples[i],u=(sm.s||0)/seg.len,lat=typeof offset==='function'?offset(u):offset;
    const w=typeof width==='function'?width(u):width;
    col.set(typeof tint==='function'?tint(u):tint);
    for(const side of [-1,1]){
      const v=sm.pos.clone().addScaledVector(rightVec(sm.yaw),lat+side*w*.5);
      positions.push(v.x,v.y+y,v.z);uv.push((lat+side*w*.5)/scale,((seg.trackStart||0)+(sm.s||0))/scale);
      colors.push(col.r,col.g,col.b);
    }
    if(i<samples.length-1){const b=2*i;indices.push(b,b+1,b+2,b+1,b+3,b+2);}
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.setIndex(indices);g.computeVertexNormals();
  const mesh=new THREE.Mesh(g,getUrbanPalette()[key]);mesh.name=name;return mesh;
}
function buildUrbanGround(seg,g,sp,funnel,roadW,walkW){
  const size=(value,u)=>typeof value==='function'?value(null,u):value;
  g.add(urbanStrip(seg,sp,0,u=>size(roadW,u),.026,'asphalt',0x676966,'urban-asphalt'));
  g.add(urbanStrip(seg,sp,0,u=>size(walkW,u),.008,'paving',0xb0a99d,'urban-sidewalk'));
  // Narrow raised curb tops, always outside the driveable width.
  for(const side of [-1,1]){
    g.add(urbanStrip(seg,sp,u=>side*(size(roadW,u)*.5+.08),.16,.075,'concrete',0xbcb8ae,'urban-curb'));
    g.add(urbanStrip(seg,sp,u=>side*(size(roadW,u)*.5-.09),.16,.029,'asphalt',0x494b48,'urban-gutter'));
  }
}
function buildUrbanStreet(seg,g,townArt=false,alleyWeather=false){
  const layout=planUrbanLots(seg,GOAL), batch=new EnvironmentBatch();
  batch.alleyWeather=alleyWeather;batch.alleyContacts=[];
  for(const lot of layout.lots){
    buildUrbanLot(batch,seg,lot,layout.district,townArt);
    if(alleyWeather&&lot.car)batch.alleyContacts.push({s:lot.s,side:lot.side,lat:4.98,width:4.05,depth:1.95});
    if(alleyWeather&&['house','rowhouse','shop','office'].includes(lot.type)){
      const x=lot.type==='shop'?lot.width*.32:lot.type==='office'?0:-lot.width*.29;
      batch.alleyContacts.push({s:lot.s-lot.side*x,side:lot.side,lat:lot.setback-.42,width:1.5,depth:.90});
    }
  }
  buildUrbanStreetFurniture(batch,seg,layout);
  buildUrbanContactShadows(seg,g,layout.lots.filter(l=>l.type!=='garden').map(l=>({s:l.s,side:l.side,lat:l.setback-.44,width:l.width+.35,depth:2.8})),batch.alleyContacts,alleyWeather);
  const root=batch.finish(g);
  root.userData.district=layout.district;root.userData.lots=layout.lots;
  return root;
}
function buildUrbanFunnelRoofline(seg,g){
  // The existing variable-width wall remains authoritative. Add occupied
  // volumes above/behind it: roof parapets, chimneys, vents and conduits.
  const batch=new EnvironmentBatch(),shadows=[];
  for(const side of [-1,1]){
    const layout=alleyFacadeLayout(seg.trackStart,seg.len,side);
    for(const bay of layout){
      const s=(bay.from+bay.to)*.5, w=(bay.to-bay.from)*.91,
        frame=urbanFrame(seg,s,side,alleyWallHalfWidth(seg,s/seg.len)+.30);
      const r=environmentRandom(environmentSeed('funnel-roof',seg.trackStart,side,bay.from));
      const add=(...args)=>batch.shape(frame,...args);
      const depth=2.3+r()*1.4,h=bay.height;
      shadows.push({s,side,lat:alleyWallHalfWidth(seg,s/seg.len)-.20,width:w+.2,depth:2.2});
      add('concrete',0,h+.08,-depth*.5,w,.22,depth,0x85837b);
      add('brick',0,h+.36,-.12,w,.66,.24,bay.tint);
      if(bay.type!=='garage'){
        add('plaster',0,h+.59,-depth*.66,w*.78,1.17,depth*.55,0x83867c);
        add('roof',0,h+1.21,-depth*.66,w*.83,.14,depth*.62,0x696861);
      }
      if(r()<.78)add('brick',w*.31,h+1.05,-depth*.77,.44,1.83,.52,0x90766b);
      add('metal',w*.35,h-.20,-.12,.13,.36,.48,0x676b65);
    }
  }
  buildUrbanContactShadows(seg,g,shadows);
  return batch.finish(g,'urban-funnel-roofline');
}
// New material for facade meshes whose UVs are already in metre-scale units.
// Clones are owned by the track; the common texture remains protected.
function urbanFunnelMaterial(type,tint){
  const palette=getUrbanPalette(), key=type==='brick'||type==='boarded'?'brick':type==='stone'?'concrete':'plaster';
  const mat=palette[key].clone();mat.vertexColors=false;mat.color.setHex(tint);mat.bumpScale=.045;
  return mat;
}
function buildUrbanDeadEnd(arch,seg){
  const width=2*alleyWallHalfWidth(seg,.72)+.5;
  const frame={origin:new THREE.Vector3(),yaw:0},batch=new EnvironmentBatch();
  const add=(...args)=>batch.shape(frame,...args);
  add('brick',0,3.25,0,width,6.5,.9,0x927365);
  add('concrete',0,6.52,0,width+.16,.30,1.02,0x86857c);
  add('concrete',0,.25,.46,width,.5,.08,0x706b62);
  for(const x of [-width*.43,width*.43]){
    add('brick',x,3.31,.04,.34,6.5,1.03,0x9b8070);
    add('metal',x,2.8,.61,.075,5.6,.11,0x6c7369);
  }
  add('concrete',0,4.45,.51,1.42,.53,.12,0x797a70);
  for(let i=0;i<6;i++)add('metal',0,4.23+i*.087,.59,1.24,.033,.05,0x444b48);
  add('brick',.3,7.25,-.65,width*.84,1.1,1.6,0x807b72);
  const root=batch.finish(arch,'urban-dead-end-detail');
  root.name='alley-dead-end-wall';
}

// Soft, low-frequency baked contact shadows. This is a single transparent
// batch per segment, not an extra light or a shadow map. It grounds façades
// without obscuring the road or demanding new GPU shadow passes.
let urbanContactMaterial=null;
function buildUrbanContactShadows(seg,group,patches,extra=[],alleyWeather=false){
  if(!patches.length&&!extra.length)return;
  if(!urbanContactMaterial){
    const canvas=document.createElement('canvas');canvas.width=canvas.height=64;
    const ctx=canvas.getContext('2d'),grad=ctx.createRadialGradient(32,32,2,32,32,32);
    grad.addColorStop(0,'rgba(28,29,26,.60)');grad.addColorStop(.42,'rgba(28,29,26,.43)');grad.addColorStop(1,'rgba(28,29,26,0)');
    ctx.fillStyle=grad;ctx.fillRect(0,0,64,64);
    urbanContactMaterial=new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(canvas),transparent:true,opacity:.75,depthWrite:false});
    protectTrackResources(urbanContactMaterial);
  }
  const pos=[],uv=[],idx=[];
  for(const patch of [...patches,...extra]){
    const f=urbanFrame(seg,patch.s,patch.side,patch.lat),o=pos.length/3;
    for(const [x,z,u,v] of [[-1,-1,0,0],[-1,1,0,1],[1,-1,1,0],[1,1,1,1]]){
      const p=urbanLocalPoint(f,x*patch.width/2,.034,z*patch.depth/2);
      pos.push(p.x,p.y,p.z);uv.push(u,v);
    }
    idx.push(o,o+1,o+2,o+1,o+3,o+2);
  }
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geo.setIndex(idx);
  const mesh=new THREE.Mesh(geo,urbanContactMaterial);mesh.name='urban-contact-shadows';
  if(alleyWeather){
    applyAlleyMaterial(mesh,'contact');mesh.userData.g01ShadowCount=patches.length*6;
  }
  group.add(mesh);
}

// One inexpensive camera-centred dome, a baked cloud-noise texture and
// horizon-matched colour. Static cloudy daylight follows the existing fog
// and fear director; other chapters and the title retain their original sky.
let urbanSkyDome=null;
function syncUrbanSky(show=state!=='title'&&supportsUrbanEnvironment(curCfg())){
  const active=show&&scene.background?.isColor;
  if(!active){if(urbanSkyDome)urbanSkyDome.visible=false;return;}
  if(!urbanSkyDome){
    const canvas=document.createElement('canvas'),w=512,h=128;
    canvas.width=w;canvas.height=h;
    const ctx=canvas.getContext('2d'),image=ctx.createImageData(w,h),r=environmentRandom(932171);
    const fields=[[8,4,.56],[24,8,.30],[64,16,.14]].map(([nx,ny,amp])=>({nx,ny,amp,data:Array.from({length:nx*ny},()=>r())}));
    const smooth=(t)=>t*t*(3-2*t);
    function sample(f,x,y){
      const xx=x/w*f.nx,yy=y/h*f.ny,a=Math.floor(xx),b=Math.floor(yy),u=smooth(xx-a),v=smooth(yy-b);
      const at=(i,j)=>f.data[(j%f.ny)*f.nx+i%f.nx];
      return (at(a,b)*(1-u)+at(a+1,b)*u)*(1-v)+(at(a,b+1)*(1-u)+at(a+1,b+1)*u)*v;
    }
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const noise=fields.reduce((a,f)=>a+sample(f,x,y)*f.amp,0);
      const o=(y*w+x)*4;image.data[o]=image.data[o+1]=image.data[o+2]=Math.round(noise*255);image.data[o+3]=255;
    }
    ctx.putImageData(image,0,0);
    const tex=new THREE.CanvasTexture(canvas);tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
    const material=new THREE.ShaderMaterial({
      uniforms:{uBase:{value:new THREE.Color()},uCloud:{value:tex}},
      vertexShader:`
        varying vec3 vDir; varying vec2 vUv;
        void main(){vDir=position;vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}
      `,
      fragmentShader:`
        varying vec3 vDir; varying vec2 vUv;
        uniform vec3 uBase; uniform sampler2D uCloud;
        void main(){
          vec3 ray=normalize(vDir);
          float y=max(0.0,ray.y);
          float fade=smoothstep(0.015,0.36,y);
          // Project a horizontal cloud layer instead of stretching latitude bands.
          vec2 cloudUV=ray.xz*0.48/max(0.30,y+0.26)+vec2(0.43,0.67);
          float cloud=smoothstep(0.33,0.72,texture2D(uCloud,cloudUV).r);
          vec3 blue=uBase*vec3(0.78,0.86,0.92);
          vec3 grey=mix(uBase,vec3(dot(uBase,vec3(0.299,0.587,0.114))),0.58)*1.18;
          vec3 col=mix(uBase,mix(blue,grey,cloud*0.86),fade);
          gl_FragColor=vec4(clamp(col,0.0,1.0),1.0);
        }
      `,
      side:THREE.BackSide,depthWrite:false,toneMapped:false
    });
    urbanSkyDome=new THREE.Mesh(new THREE.SphereGeometry(180,24,12),material);
    urbanSkyDome.name='urban-overcast-sky';urbanSkyDome.renderOrder=-1000;urbanSkyDome.frustumCulled=false;
    scene.add(urbanSkyDome);protectTrackResources(urbanSkyDome);
  }
  urbanSkyDome.visible=true;urbanSkyDome.position.copy(cam.position);
  urbanSkyDome.material.uniforms.uBase.value.copy(scene.background);
}

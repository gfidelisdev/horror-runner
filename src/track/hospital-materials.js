// G03 — baked, metrically repeated ceramic wear. No extra lights, render pass
// or runtime noise. Only the three campaign hospital chapters opt in.
const G03_CHAPTERS=Object.freeze({act4_1_ward:'ward',act4_2_twisted:'twisted',act4_3_courtyard:'courtyard'});
function hospitalMaterialsEligible(cfg,chapter,biome){
  return !!cfg&&Object.hasOwn(G03_CHAPTERS,chapter)&&G03_CHAPTERS[chapter]===biome&&
    cfg.biome===biome&&!cfg.editorLevel&&!cfg.customMapUrl&&!cfg.graphMap&&!cfg.freeRoam;
}
const g03Maps=new Map(),g03Materials=new Map();
function g03Hash(x,y,seed){
  let h=Math.imul(x+seed,374761393)^Math.imul(y+seed,668265263);
  h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967296;
}
function g03Clamp(x){return Math.max(0,Math.min(1,x));}
// Pixel function is deterministic; the fields repeat at exactly the texture
// borders. Chips depend on individual tile corners, not the game RNG.
function g03Pixel(kind,u,v){
  const wall=kind==='tile',plaster=kind==='plaster',yard=kind==='yard',twisted=kind==='twisted';
  u=((u%1)+1)%1;v=((v%1)+1)%1;
  const nx=wall?6:yard?8:16,ny=wall?6:yard?16:32,seed=wall?53:plaster?59:yard?61:twisted?67:71;
  const y=v*ny,j=Math.floor(y),x=u*nx+(yard&&(j%2)? .5:0),rawI=Math.floor(x),i=rawI%nx,a=x-rawI,b=y-j;
  const noise=g03Hash(Math.floor(u*512),Math.floor(v*1024),seed)-.5;
  const broad=.5+.26*Math.sin(2*Math.PI*(3*u+2*v)+1.1*Math.sin(v*6*Math.PI))+.21*Math.cos(2*Math.PI*(7*u-3*v));
  if(plaster){
    const drip=Math.max(0,Math.sin(2*Math.PI*(9*u+.12*Math.sin(2*Math.PI*v)))-.51)*
      (.5+.5*Math.sin(2*Math.PI*(v+u*2)));
    const flake=g03Clamp((broad-.63)*5),base=190-57*drip-36*flake+noise*18;
    return [base+4,base+2,base-6];
  }
  const r=g03Hash(i,j,seed),r2=g03Hash(i,j,seed+7);
  const inset=Math.min(a,1-a,b,1-b);
  const corner=Math.min(a+b,1-a+b,a+1-b,2-a-b);
  const chip=r2<.43&&corner<.18+r2*.24+noise*.045;
  const grout=inset<.035+noise*.015, edge=inset<.072;
  if(grout||chip){
    const d=chip?83+noise*25:79+noise*15;
    return yard?[d+9,d+5,d]:[d+4,d+4,d+1];
  }
  let base=(wall?181:yard?112:165)+r*(yard?45:26)+noise*(yard?32:18)-(broad*19);
  if(edge)base+=(a<.06||b<.06)?12:-11;
  // Fine glaze scratches and chipped hairlines, kept below obstacle contrast.
  if(r<.30&&Math.abs(a-.43-b*.29-.06*Math.sin(b*8))<.018+noise*.009)base-=42;
  if(r<.15&&b>.25&&Math.abs(a-.36+b*.17)<.015)base-=26;
  if(wall)return [base-3,base+4,base];
  if(yard){const moss=g03Clamp((broad-.64)*2.7)*(.35+.65*(Math.abs(u-.5)*2));
    return [base-28*moss,base+7-13*moss,base+14-31*moss];}
  // Twin wheel traces near the service side; interrupted and curved, not
  // painted lane markers. Subtle other end mirrored to avoid a repeating stripe.
  const pair=.16+.025*Math.sin(2*Math.PI*v)+.009*Math.cos(6*Math.PI*v);
  const wheel=(p)=>Math.exp(-(((u-p)*125)**2));
  const scuff=(wheel(pair)+wheel(pair+.085)+.75*wheel(1-pair)+.75*wheel(1-pair-.085))*
    g03Clamp((.47+.40*Math.cos(v*Math.PI*6)+.21*Math.sin(v*14*Math.PI))*1.15);
  const stain=g03Clamp((broad-.63)*3.8)*(.65+.35*Math.cos(2*Math.PI*(u*5-v*2)));
  const dirt=10+14*broad+scuff*41+stain*29;
  // Pools under the two existing fluorescent strips. The twisted ward has
  // an extinguished bay and uneven, shifted pools, but never flickers.
  const bay=Math.floor(v*4),phase=v*4-bay,irregular=twisted?[1,.18,.69,.40][bay]:1;
  const drift=twisted?.036*Math.sin(2*Math.PI*v):0;
  const light=(Math.exp(-(((u-.24-drift)*8)**2))+Math.exp(-(((u-.76+drift)*8)**2)))*
    Math.exp(-(((phase-.5)*3.2)**2))*irregular*(.65+.35*broad);
  const band=i===2||i===13;
  base-=dirt;
  const reflection=light*(twisted?48:61);
  return band?[base*.62+reflection,base*(twisted?.49:.77)+reflection*.9,base*(twisted?.45:.72)+reflection*.78]:
    twisted?[base+reflection,base-10+reflection*.51,base-15+reflection*.32]:
      [base-3+reflection*.76,base+4+reflection,base+1+reflection*.91];
}
function g03Map(kind){
  if(g03Maps.has(kind))return g03Maps.get(kind);
  const w=kind==='ward'||kind==='twisted'?512:256,h=kind==='ward'||kind==='twisted'?512:kind==='yard'?512:256;
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
  const c=canvas.getContext('2d'),im=c.createImageData(w,h);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const rgb=g03Pixel(kind,(x+.5)/w,(y+.5)/h),k=(y*w+x)*4;
    im.data[k]=rgb[0];im.data[k+1]=rgb[1];im.data[k+2]=rgb[2];im.data[k+3]=255;
  }
  c.putImageData(im,0,0);
  const map=new THREE.CanvasTexture(canvas);map.wrapS=map.wrapT=THREE.RepeatWrapping;map.anisotropy=4;
  protectTrackResources(map);g03Maps.set(kind,map);return map;
}
function g03Material(base,kind){
  const key=base.uuid+':'+kind;if(g03Materials.has(key))return g03Materials.get(key);
  const m=base.clone(),map=g03Map(kind);
  m.map=map;m.bumpMap=map;m.bumpScale=kind==='plaster'?.021:kind==='yard'?.026:.014;
  m.roughness=kind==='twisted'?.61:kind==='ward'?.43:kind==='yard'?.82:kind==='tile'?.56:.94;
  protectTrackResources(m);g03Materials.set(key,m);return m;
}
function g03Replace(mesh,kind,repeat){
  if(!mesh?.isMesh||!mesh.geometry.attributes.uv||mesh.userData.g03Material)return;
  const uv=mesh.geometry.attributes.uv,original=mesh.material,changed=g03Material(original,kind);
  const before=repeat?new Float32Array(uv.array):null;
  if(repeat)for(let i=0;i<uv.count;i++)uv.setXY(i,repeat[0]?i%2:uv.getX(i),uv.getY(i)*repeat[1]);
  const after=repeat?new Float32Array(uv.array):null;
  uv.needsUpdate=true;mesh.userData.g03Material={before,after,original,changed};mesh.material=changed;
}
let g03ContactGeometry,g03ContactMaterial;
function g03PrepareContact(){
  if(g03ContactMaterial)return;
  const cv=document.createElement('canvas');cv.width=cv.height=64;
  const c=cv.getContext('2d'),gradient=c.createRadialGradient(32,32,1,32,32,31);
  gradient.addColorStop(0,'rgba(0,0,0,.58)');gradient.addColorStop(.48,'rgba(0,0,0,.43)');
  gradient.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=gradient;c.fillRect(0,0,64,64);
  const map=new THREE.CanvasTexture(cv);
  g03ContactGeometry=new THREE.PlaneGeometry(1,1);g03ContactGeometry.rotateX(-Math.PI/2);
  g03ContactMaterial=new THREE.MeshBasicMaterial({map,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1});
  protectTrackResources([g03ContactGeometry,g03ContactMaterial]);
}
function g03AttachContact(slot){
  const p=slot.userData.asylumProp;
  if(!slot.userData.g03Contact||!slot.userData.installed||slot.userData.g03Shadow||!slot.parent||
      p.inverted||p.y!==0||!['bed','wheelchair','bench','cabinet','locker'].includes(p.kind))return;
  g03PrepareContact();const [w,,d]=ASYLUM_DRESSING[p.kind].size;
  const shadow=new THREE.Mesh(g03ContactGeometry,g03ContactMaterial);
  shadow.name='g03-furniture-contact';shadow.userData.g03Extra=true;
  shadow.position.copy(slot.position);shadow.position.y+=slot.userData.g03Contact==='courtyard'?-.115:.032;
  shadow.rotation.y=slot.rotation.y;shadow.scale.set(w+.35,1,d+.38);
  slot.parent.add(shadow);slot.userData.g03Shadow=true;
}
function applyG03HospitalArt(seg,biome,art){
  if(!art||!hospitalMaterialsEligible(curCfg(),activeStoryChapterId,biome))return;
  const g=seg.group;
  for(const mesh of g.children){
    const n=mesh.name;
    if(n==='madhouse-floor')g03Replace(mesh,biome==='twisted'?'twisted':'ward',[true,.5]);
    else if(n==='madhouse-wall-tile'||n==='madhouse-side-tile')g03Replace(mesh,'tile');
    else if(n==='madhouse-wall-plaster')g03Replace(mesh,'plaster');
    else if(n==='madhouse-courtyard-path')g03Replace(mesh,'yard',[true,1]);
    else if(n==='madhouse-courtyard-walk'||n==='courtyard-arm-walk'||n==='courtyard-arm-path')g03Replace(mesh,'yard');
  }
  const root=g.getObjectByName('asylum-imported-dressing');
  if(root)for(const slot of [...root.children])if(slot.userData.asylumProp){
    slot.userData.g03Contact=biome;g03AttachContact(slot);
  }
}
function setHospitalMaterialsComparison(root,on){
  root.traverse(o=>{
    const m=o.userData.g03Material;if(m){
      o.material=on?m.changed:m.original;
      if(m.before){const uv=o.geometry.attributes.uv;uv.array.set(on?m.after:m.before);uv.needsUpdate=true;}
    }
    if(o.userData.g03Extra)o.visible=on;
  });
}

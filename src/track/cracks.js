// Cracks • The ward comes apart, exposing the cage inside it.
// Only physical metres determine the architecture. The existing tremor
// timer drives the light in the fractures without adding any new events.
function cracksStory(){
  const cfg=curCfg();
  return !usesClassicArt() && cfg.biome==='dream_cracks' && supportsDreamEnvironment(cfg);
}
function cracksPlan(seg,profile){
  const level=['clean-ward','hairline','rupture','collapse'].indexOf(profile.sector);
  const clear=seg.type==='straight'&&!seg.isBranchStart&&seg.len>=21;
  const cycle=level===3?72:120;
  const crosses=Math.floor((seg.trackStart+seg.len)/cycle)>Math.floor(seg.trackStart/cycle);
  return {level,clear,watch:clear&&level>=2&&crosses,
    roof:clear&&level<2,fracture:profile.fracture};
}

// Reusable patterned ceramic and emissive masks. The same branching line
// opens in the glaze and emits light during a tremor.
const cracksMaps=new Map();
function cracksCanvas(w,h){
  const cv=document.createElement('canvas');cv.width=w;cv.height=h;return cv;
}
function cracksGlaze(level){
  const key='tile'+level;
  if(cracksMaps.has(key))return cracksMaps.get(key);
  const n=384,cv=cracksCanvas(n,n),ctx=cv.getContext('2d'),mask=cracksCanvas(n,n),m=mask.getContext('2d');
  const r=environmentRandom(7203+level);
  ctx.fillStyle='#5c6a68';ctx.fillRect(0,0,n,n);
  for(let y=0;y<n;y+=48)for(let x=0;x<n;x+=48){
    const v=184+r()*36;
    ctx.fillStyle='rgb('+v+','+(v+9)+','+(v+5)+')';ctx.fillRect(x+1,y+1,47,47);
    ctx.fillStyle='#f4f1e0';ctx.fillRect(x+1,y+1,47,1.6);
    ctx.fillStyle='#697e7d';ctx.fillRect(x+2,y+43,44,1);
    ctx.fillStyle='rgba(75,105,99,.18)';ctx.fillRect(x+43,y+2,3,43);
  }
  const grain=ctx.getImageData(0,0,n,n);
  for(let i=0;i<grain.data.length;i+=4){
    const v=(r()-.5)*22;
    for(let c=0;c<3;c++)grain.data[i+c]+=v;
  }
  ctx.putImageData(grain,0,0);
  m.fillStyle='#000';m.fillRect(0,0,n,n);
  function split(x,y,angle,len,width){
    const p=new Path2D();p.moveTo(x,y);
    for(let i=0;i<len;i++){
      const a=angle+(r()-.5)*1.36,d=5+r()*16;
      x+=Math.cos(a)*d;y+=Math.sin(a)*d;
      p.lineTo(x,y);
      if(width>1.5&&i%5===3)split(x,y,angle+(r()<.5?1:-1)*.9,5+r()*6,width*.43);
    }
    ctx.strokeStyle='#fff6da';ctx.lineWidth=width*2.2;ctx.stroke(p);
    ctx.strokeStyle='#261522';ctx.lineWidth=width*1.56;ctx.stroke(p);
    m.strokeStyle='#fff';m.lineWidth=width;m.stroke(p);
  }
  if(level)for(let i=0;i<level+1;i++)split(150+r()*80,192,2*Math.PI*i/(level+1)+.64,24,level*1.18);
  const map=new THREE.CanvasTexture(cv),light=new THREE.CanvasTexture(mask);
  for(const tex of [map,light]){tex.wrapS=tex.wrapT=THREE.RepeatWrapping;tex.anisotropy=2;}
  const mat=new THREE.MeshStandardMaterial({map,vertexColors:true,roughness:.54,
    bumpMap:map,bumpScale:.047,emissive:0xff5126,emissiveMap:light,emissiveIntensity:.24*level});
  protectTrackResources(mat);cracksMaps.set(key,mat);return mat;
}
function cracksIris(){
  if(cracksMaps.has('iris'))return cracksMaps.get('iris');
  const cv=cracksCanvas(384,384),c=cv.getContext('2d'),r=environmentRandom(329);
  c.translate(192,192);
  const corona=c.createRadialGradient(0,0,0,0,0,191);
  ['#0c0812','#f99c48','#a9261f','#50192a','#150f20'].forEach((color,i)=>corona.addColorStop(i/4,color));
  c.fillStyle=corona;c.beginPath();c.arc(0,0,191,0,Math.PI*2);c.fill();
  for(let i=0;i<1850;i++){
    c.rotate(r()*6.28);
    const x=30+130*r();c.lineWidth=r()*3+.5;
    c.strokeStyle=i%2?'rgba(255,196,87,.34)':'rgba(30,7,16,.52)';
    c.beginPath();c.moveTo(x,0);c.lineTo(x+12+28*r(),r()*5);c.stroke();
  }
  c.setTransform(1,0,0,1,192,192);
  c.fillStyle='#0b0710';c.beginPath();c.moveTo(0,-128);
  c.bezierCurveTo(-52,-30,-36,43,0,128);c.bezierCurveTo(36,43,52,-30,0,-128);c.fill();
  c.fillStyle='rgba(255,248,219,.9)';c.beginPath();c.ellipse(-32,-49,21,11,-.64,0,6.29);c.fill();
  const mat=new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(cv),alphaTest:.5});
  protectTrackResources(mat);cracksMaps.set('iris',mat);return mat;
}
function finishCracks(b,group,name,level){
  const root=b.finish(group,name);
  for(const mesh of root.children){
    if(mesh.name==='urban-surface-crackedTile')mesh.material=cracksGlaze(level);
    // Use the batch's non-repeating decal UVs for the iris.
    if(mesh.name==='urban-surface-observationSign'){
      mesh.material=cracksIris();mesh.name='cracks-iris';
    }
  }
  return root;
}
function cracksLight(distance,pulse){
  const f=dreamProfile('dream_cracks',distance,GOAL).fracture;
  const strength=pulse*(reduceFlashes?.33:1);
  for(let i=1;i<=3;i++){
    const tile=cracksMaps.get('tile'+i);
    if(tile)tile.emissiveIntensity=.22*i+strength*1.35;
  }
  const eye=cracksMaps.get('iris');
  if(eye)eye.color.setRGB(1,.84+strength*.4,.75+strength*.34);
  scene.background.lerp(_tmpColA.setHex(0x190f26),f*.75);
  scene.background.lerp(_tmpColA.setHex(0x631d22),strength*.55);
  hemi.intensity*=1-.27*f;
  // The doors belong to the ending segment and are freed with it.
  for(let s=curSeg,i=0;s&&i<5;i++,s=s.next){
    if(!s.releaseDoors)continue;
    const remaining=s.trackStart+s.len*.72-distance;
    const open=1-dreamSmooth(4,39,remaining);
    for(const leaf of s.releaseDoors)leaf.rotation.y=-leaf.userData.side*open*1.43;
    if(s.dawn)s.dawn.material.opacity=dreamSmooth(0,.6,open);
    scene.background.lerp(_tmpColA.setHex(0xffd7a1),open*.78);
    break;
  }
}

function cracksBed(add,x,y,z,flip=1){
  // Tube frame, enamel headboard, casters, creased pillow and leather cuffs.
  const metal=0x4a6561;
  const part=(key,u,v,w,a,b,c,tint,opts)=>add(key,x+u,y+flip*v,z+w,a,b,c,tint,opts);
  part('metal',0,.46,0,2.32,.11,.97,metal);
  part('marble',0,.62,0,2.17,.24,.92,0xf6ecd3);
  part('marble',-.72,.8,0,.54,.16,.75,0xd7d7bc,{rz:-flip*.14});
  for(const side of [-1,1]){
    part('rustedMetal',side*.51,.75,0,.16,.042,.97,0x71432c);
    part('metal',side*1.1,1.0,0,.075,.078,.98,metal);
    for(const k of [-1,1]){
      part('metal',side*1.1,.58,k*.43,.068,.92,.068,metal);
      part('metal',side*1.1,.135,k*.43,.21,.21,.078,0x242027);
    }
  }
}
function cracksRoom(b,seg,site,plan){
  const {level,fracture:q}=plan;
  const {side,s}=site,r=environmentRandom(site.seed),w=Math.min(site.width+.34,8.3);
  const frame=urbanFrame(seg,s,side,6.05+(level>=2?q*r()*2:0));
  const add=(...a)=>b.shape(frame,...a);
  const teal=level<2?0x528582:0x414253,ivory=level<2?0xfffcdf:0xbbabac;
  const metal=level<2?0x384844:0x352536;
  const shattered=level===3||level===2&&r()<.55;
  if(!shattered){
    // A continuous dado below a double-height observation bay.
    add('crackedTile',0,2.93,-.22,w,5.9,.5,ivory);
    add('crackedTile',0,.88,.05,w,1.77,.12,teal);
    for(const y of [.18,1.76,4.67,5.8])add('metal',0,y,.14,w,.09,.15,metal);
    const door=r()<.52;
    const width=door?1.8:w*.69,height=door?3.56:1.96,cy=door?1.78:3.18;
    add('metal',0,cy,.18,width+.31,height+.3,.15,metal);
    add(door?'plank':'lightPanel',0,cy,.28,width,height,.13,door?0x495953:level===2?0xe59465:0xc3e2d6);
    if(door){
      add('lightPanel',0,2.72,.36,1.28,.96,.06,level===2?0xf79860:0xaddccc);
      add('metal',.60,1.61,.47,.12,.49,.19,0xd5ab61);
      add('metal',0,.37,.38,1.57,.45,.07,0x938663);
      for(const sign of [-1,1])add('metal',0,4.13,.26,sign<0?.71:.18,sign<0?.18:.71,.1,0x376b62);
    }
    const count=door?5:12;
    for(let i=1;i<count;i++)add('metal',((i/count)-.5)*(door?1.27:width),door?2.72:cy,.41,.058,door?.96:height,.08,metal);
    if(!door){
      add('metal',0,3.5,.42,width,.07,.1,metal);
      add('marble',0,2.1,.36,width+.37,.21,.68,ivory);
      if(plan.clear)cracksBed(add,0,0,1.28);
    }
    if(level>0){
      // Jagged seam with its own black backing so it reads against the light.
      for(let i=0;i<6;i++){
        const a=i%2?-.41:.41;
        add('metal',-w*.373,.5+i*.96,.34,.23,1.1,.11,0x2c1e21,{rz:a});
        add('lightPanel',-w*.373,.5+i*.96,.413,.055,1.05,.04,0xff7848,{rz:a});
      }
    }
  }else{
    // Slabs separate along the margins. Bent bars stay outside all lanes.
    for(let i=0;i<5;i++){
      const a=(r()-.5)*.93;
      const x=(i-2)*w*.197,y=1.3+r()*5.8;
      add('crackedTile',x,y,-1-r(),w*.18,2+r()*4,.48,ivory,{rz:a,rx:a*.6});
      add('metal',x,y,-.47,.109,5+r()*3,.13,metal,{rz:a*.6});
      add('lightPanel',x+.18,y,-.44,.055,2.11,.09,0xed5535,{rz:a*.6});
    }
    if(plan.clear&&r()<.65)cracksBed(add,0,5.22,1.25,-1);
    for(let i=0;i<11;i++){
      const scale=.12+r()*.44;
      add('marble',(r()-.5)*w,.44+r()*7.1,.25+r()*.63,scale,scale*1.38,.16,ivory,{rz:r()*6,rx:r()*5});
    }
    // Distant stacked cells, suspended in the void.
    if(plan.clear){
      const height=14+r()*23;
      add('concrete',0,1,-10,w*.8,height,4.5,0x31273c);
      for(let i=-2;i<=3;i++)for(const j of [-1,0,1]){
        add('lightPanel',j*1.67,i*2.15,-7.7,.5,1.31,.12,r()<.3?0xea7541:0x161622);
      }
    }
  }
  for(const sign of [-1,1]){
    add('marble',sign*(w*.5-.19),2.81,.32,.36,5.71,.78,ivory);
    add('metal',sign*(w*.5-.19),1.06,.49,.47,2.12,.71,teal);
  }
  add('crackedTile',0,-.37,.25,w,.71,2.92,ivory,{rz:shattered?(r()-.5)*.29:0});
}

function cracksVault(b,frame,plan,r){
  const {level}=plan,add=(...a)=>b.shape(frame,...a);
  const iron=level>=2?'rustedMetal':'metal',tint=level>=2?0x6a3e38:0x477673;
  for(const side of [-1,1]){
    add(iron,side*4.95,2.32,0,.31,4.7,.42,tint);
    add('marble',side*4.95,.43,0,.62,.89,.73,0x948887);
    for(let i=0;i<8;i++){
      const a=(i+.5)*Math.PI/16;
      const breakage=level===3?r()*1.57:level===2?r()*.6:0;
      const x=side*(4.95+breakage)*Math.cos(a),y=4.56+(2.88+breakage)*Math.sin(a);
      const rz=Math.atan2(2.88*Math.cos(a),-side*4.95*Math.sin(a));
      const len=Math.hypot(4.95*Math.sin(a),2.88*Math.cos(a))*.208;
      add(iron,x,y,0,len,.33,.5,tint,{rz});
      add('lightPanel',x,y,.27,len*.87,.056,.063,level<2?0xffe0a7:0xfc5936,{rz});
    }
    if(level===3){
      // Long pointed ribs curve inward but end above a jump.
      add(iron,side*4.47,4.56,0,.65,2.45,.57,0x34242b,{cone:true,rz:side*.59});
    }
  }
  if(level<2){
    add('metal',0,6.33,0,4.24,.27,1.15,0x44575b);
    for(const z of [-.3,0,.3])add('lightPanel',0,6.16,z,3.9,.095,.17,0xfffbde);
    for(const x of [-1.88,1.88])add('metal',x,6.68,0,.052,.86,.075,tint);
  }
}
function cracksWatch(b,frame){
  const add=(...a)=>b.shape(frame,...a);
  // A caged iris replacing the fluorescent fitting. Eyelids, bars and
  // spokes occupy separate depth planes, all above the jump envelope.
  add('observationSign',0,7.63,0,5.85,5.85,.1,0xffffff,shutterTemplates().pane);
  for(let i=0;i<32;i++){
    const a=i*Math.PI/16;
    add('rustedMetal',3.0*Math.cos(a),7.63+3*Math.sin(a),.11,.63,.29,.59,0x6a4943,{rz:a+Math.PI/2});
    add('lightPanel',2.88*Math.cos(a),7.63+2.88*Math.sin(a),.42,.49,.057,.062,0xff9d52,{rz:a+Math.PI/2});
    if(i<17)add('metal',3.47*Math.cos(a),7.63+3.47*Math.sin(a),.13,.34,2.26,.35,0x261629,{cone:true,rz:a-Math.PI/2});
  }
  for(const x of [-2.3,-1.66,1.66,2.3])add('metal',x,7.63,.52,.14,2*Math.sqrt(9-x*x),.15,0x281819);
}
function buildFracturedWard(seg,g,sp,trunkSp,layout){
  const {profile,sites}=layout,plan=cracksPlan(seg,profile),b=new EnvironmentBatch();
  dreamGround(seg,g,sp,trunkSp,'dream_cracks',profile);
  const road=g.getObjectByName('dream-path');
  if(road){
    road.material=cracksGlaze(plan.level);
    const uv=road.geometry.attributes.uv;
    for(let i=0;i<uv.count;i++)uv.setXY(i,i%2,uv.getY(i)*URBAN_SURFACES.marble.size/5.4);
  }
  for(const site of sites)cracksRoom(b,seg,site,plan);
  if(plan.clear){
    const mid=urbanFrameAt(seg.sample(seg.len*.5));
    const r=environmentRandom(environmentSeed('cracks-ribs',seg.trackStart));
    for(const s of (plan.watch?[4]:[4,seg.len*.65]))cracksVault(b,urbanFrameAt(seg.sample(s)),plan,r);
    if(plan.watch)cracksWatch(b,urbanFrameAt(seg.sample(seg.len*.77)));
    for(const side of [-1,1]){
      // Edge inlay and handrails pull the eye along the playable strip.
      for(const x of [3.38,3.52])b.shape(mid,'metal',side*x,.026,0,.075,.012,seg.len,0x524338);
      b.shape(mid,'metal',side*4.95,1.02,0,.096,.113,seg.len,0x334344);
      for(let i=0;i<6;i++)b.shape(mid,'metal',side*4.95,.52,seg.len*((i+.5)/6-.5),.083,1,.083,0x384644);
      if(plan.roof){
        b.shape(mid,'crackedTile',side*3.82,6.23,0,4.39,.25,seg.len,0xb6b9ae,{rz:-side*.51});
        b.shape(mid,'metal',side*1.93,7.29,0,.26,.36,seg.len,0x45585a);
        if(!plan.level)b.shape(mid,'lightPanel',side*.93,7.39,0,1.85,.13,seg.len,0xd9eff1);
      }else{
        for(let i=0;i<6;i++){
          const a=r()*.94;
          b.shape(mid,'crackedTile',side*(2.8+r()*4),8+r()*4,(r()-.5)*seg.len,1.25,2.4,.28,0xb1a69b,{rz:a,rx:r()});
        }
      }
    }
  }
  const root=finishCracks(b,g,'dream-environment',plan.level);
  root.userData.cracks=plan;
  return root;
}

// Distinct low, high and lane-blocking silhouettes. Original hit boxes,
// placement, random samples and action cues stay in the obstacle factories.
function cracksHazard(group,kind,seg,s){
  const level=cracksPlan(seg,dreamProfile('dream_cracks',seg.trackStart+s,GOAL)).level;
  const b=new EnvironmentBatch(),frame={origin:new THREE.Vector3(),yaw:0};
  const add=(...a)=>b.shape(frame,...a);
  const iron=0x4b4045;
  if(kind==='cart'){
    add('metal',0,.35,0,1.77,.39,.91,0x405554);
    add('crackedTile',0,.65,0,1.79,.25,1.0,0xf3e1be);
    add('lightPanel',0,.78,.47,1.83,.089,.11,0xffc45c);
    for(const side of [-1,1]){
      add('rustedMetal',side*.55,.54,0,.14,.57,1.03,0x6e3c2a);
      for(const z of [-.34,.34])add('metal',side*.69,.14,z,.29,.11,.29,iron,{cylinder:true,rx:Math.PI/2});
      add('lightPanel',side*.15,.5,.486,.39,.083,.05,0xffcf75,{rz:-side*.64});
    }
  }else if(kind==='lamp'){
    for(const side of [-1,1]){
      add('metal',side*3.9,1.47,0,.23,2.94,.34,iron);
      for(const z of [-.23,.23])add('metal',side*3.43,3.6,z,.042,3.44,.045,iron);
    }
    add('metal',0,1.83,0,7.98,.65,.76,0x364450);
    for(const y of [1.46,2.05])add('lightPanel',0,y,.396,7.9,.096,.09,0x98f9ed);
    for(let i=-3;i<=3;i++)for(const side of [-1,1])
      add('lightPanel',i+side*.138,1.76,.398,.36,.074,.054,0xbdfaf3,{rz:side*.59});
  }else{
    add('metal',0,1.38,0,1.49,2.76,.83,iron);
    for(const side of [-1,1]){
      add('crackedTile',side*.39,1.38,.42,.64,2.6,.12,0x98807a);
      add('lightPanel',side*.708,1.38,.51,.062,2.66,.06,0xff5941);
      add('rustedMetal',0,1.3,.52,.126,2.24,.061,0x783524,{rz:side*.55});
      add('lightPanel',0,1.3,.558,.052,2.19,.027,0xff5836,{rz:side*.55});
    }
    for(const y of [.13,2.66])add('metal',0,y,.45,1.55,.17,.14,iron);
  }
  finishCracks(b,group,'cracks-'+kind,level);
}

function cracksExit(arch,seg){
  const frame={origin:new THREE.Vector3(),yaw:0};
  const b=new EnvironmentBatch(),add=(...a)=>b.shape(frame,...a);
  seg.releaseDoors=[];
  seg.dawn=cracksDawn();
  arch.add(seg.dawn);
  for(const side of [-1,1]){
    const x=side*3.68;
    add('crackedTile',x,3.67,0,1.26,7.4,1.6,0xe7d2ac);
    for(const y of [.47,6.41,7.2])add('marble',x,y,0,1.65,.4,1.93,0xc4b591);
    add('metal',x,7.94,0,.96,1.55,.97,0x594837,{cone:true});
    add('lightPanel',x,3.88,.87,.34,2.86,.08,0xffdc95);
    add('crackedTile',side*9.4,2.89,0,10.2,5.8,.99,0x928074);
    const leafBatch=new EnvironmentBatch();
    for(let i=0;i<8;i++){
      const u=(i+.5)*.38,h=5.04+i*.14;
      leafBatch.shape(frame,'metal',-side*u,h*.5,0,.098,h,.13,0x2d2d32);
      leafBatch.shape(frame,'metal',-side*u,h+.18,0,.28,.51,.29,0xc49e5b,{cone:true});
    }
    for(const y of [.33,1.29,4.68])leafBatch.shape(frame,'metal',-side*1.52,y,0,3.04,.16,.19,0x392a27);
    const leaf=leafBatch.finish(arch,'cracks-release-door');
    leaf.position.x=side*3.04;leaf.userData.side=side;seg.releaseDoors.push(leaf);
    for(let i=0;i<8;i++){
      const h=6+i*.14;
      add('plank',side*3.68,h*.5,-4-i*3,.27,h,.28,0x48372e);
      add('foliage',side*3.68,h,-4-i*3,1.69,2.46,1.71,i%2?0x6a6b49:0x86845b,{crown:true});
    }
  }
  add('marble',0,-.12,-17,7,.26,34,0xffe2b0);
  for(const side of [-1,1]){
    for(let i=0;i<5;i++){
      add('metal',side*3.2,.57,-2-i*5,.075,1.14,.08,0x463328);
      add('lightPanel',side*3.2,1.15,-2-i*5,.18,.33,.18,0xffde8b);
    }
    add('metal',side*3.2,.91,-12,.08,.056,22,0x463328);
  }
  add('marble',0,6.91,0,7.97,.68,1.26,0xd5c8a6);
  add('lightPanel',0,6.51,.13,5.92,.105,.44,0xffdb87);
  finishCracks(b,arch,'dream-haven',2);
}

// A curved skyline behind the 3D avenue, owned by the haven. The perimeter
// dissolves into the fog, leaving no visible edge from either outside lane.
function cracksDawn(){
  const cv=cracksCanvas(768,384),ctx=cv.getContext('2d'),r=environmentRandom(2748);
  const sky=ctx.createLinearGradient(0,0,0,384);
  for(const [v,c] of [[0,'#352338'],[.34,'#8c6175'],[.55,'#f6a86a'],[.69,'#ffe3ae'],[1,'#402d36']])
    sky.addColorStop(v,c);
  ctx.fillStyle=sky;ctx.fillRect(0,0,768,384);
  for(let i=0;i<640;i++){
    ctx.fillStyle=i%3?'rgba(102,57,79,.08)':'rgba(254,210,159,.12)';
    ctx.beginPath();ctx.ellipse(768*r(),55+r()*180,6+r()*72,1+r()*5,-.03,0,6.3);ctx.fill();
  }
  const glow=ctx.createRadialGradient(384,226,3,384,226,160);
  glow.addColorStop(0,'#fffde4');glow.addColorStop(.12,'#fffbe5');
  glow.addColorStop(.14,'#ffdc93');glow.addColorStop(1,'rgba(255,151,55,0)');
  ctx.fillStyle=glow;ctx.fillRect(0,0,768,384);
  for(let i=0;i<4;i++){
    ctx.fillStyle=['#d89b79','#ab7470','#795269','#4e354b'][i];
    ctx.beginPath();ctx.moveTo(0,384);
    for(let x=0;x<=768;x+=2){
      const y=245+11*i+8*Math.cos(x*.032+3*i)+4*Math.sin(x*.063+i);
      ctx.lineTo(x,y-r()*(2+i*3));
    }
    ctx.lineTo(768,384);ctx.fill();
  }
  ctx.globalCompositeOperation='destination-in';
  const fade=ctx.createRadialGradient(384,220,80,384,220,190);
  fade.addColorStop(0,'white');fade.addColorStop(1,'transparent');
  ctx.fillStyle=fade;ctx.fillRect(0,0,768,384);
  const geo=new THREE.PlaneGeometry(104,52,24,1),a=geo.attributes.position;
  for(let i=0;i<a.count;i++){
    const angle=a.getX(i)/42;
    a.setXYZ(i,42*Math.sin(angle),a.getY(i)+9.2,-42*Math.cos(angle));
  }
  const skyMesh=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({
    map:new THREE.CanvasTexture(cv),transparent:true,opacity:0,depthWrite:false,fog:false
  }));
  skyMesh.name='cracks-dawn';return skyMesh;
}

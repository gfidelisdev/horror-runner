// Frosted Glass — an island sanatorium at the last change of watch.
// Distances refer to physical track metres. The route, triggers and lighting
// remain shared with Sprint 12, including its alternate branch surfaces.
function shutterPlan(seg, profile) {
  const start=seg.trackStart, sector=profile.sector;
  const flat=seg.type==='straight' && !seg.isBranchStart && seg.len>=22;
  const coast=sector==='cliffwalk', ward=sector==='infirmary', last=sector==='fogbound';
  // A single segment owns each landmark, including on non-aligned tracks.
  const crosses=(offset,period)=>Math.floor((start-offset)/period)!==Math.floor((start+seg.len-offset)/period);
  return {coast,ward,last,flat,
    beacon:flat && coast && crosses(69,192),
    gallery:flat && !coast && crosses(18,ward?96:last?120:192),
    tower:flat && !coast && crosses(54,144),
    lampSide:Math.floor(start/24)%2===0?-1:1};
}

let shutterRoadMaterial,shutterCoastRoad,shutterHaloMaterial,shutterSky;
function shutterRoad(coastal=false){
  const cached=coastal?shutterCoastRoad:shutterRoadMaterial;
  if(cached)return cached;
  // Salt-stained setts, twin drains and a broken sheen in the wheel ruts.
  const cv=document.createElement('canvas'),w=512,h=1024;
  cv.width=w;cv.height=h;
  const ctx=cv.getContext('2d'),r=environmentRandom(12502);
  ctx.fillStyle='#313d43';ctx.fillRect(0,0,w,h);
  for(let row=0;row<40;row++){
    const y=row*h/40;
    for(let j=-1;j<9;j++){
      const x=(j+(row%2)*.5)*64,v=91+r()*41;
      ctx.fillStyle='rgb('+v+','+(v+9)+','+(v+12)+')';
      ctx.fillRect(x+1,y+1,62.7,24.5);
      ctx.fillStyle='rgba(200,225,239,.29)';ctx.fillRect(x+1,y+1,62,1.35);
    }
  }
  const img=ctx.getImageData(0,0,w,h),p=img.data;
  const ripple=coastal?Float32Array.from({length:h},()=>r()):null;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=(y*w+x)*4,u=x/w,v=y/h*Math.PI*2,edge=Math.abs(u-.5);
    const swell=Math.sin(u*31+Math.sin(v*2)*1.5)+Math.cos(v*3+Math.sin(u*48))+.45*Math.sin(v*13+u*29);
    const wet=dreamSmooth(.35,1.25,swell+(r()-.5)*.55);
    const shade=coastal?.76-.42*dreamSmooth(.27,.5,edge):1-.46*dreamSmooth(.32,.5,edge),grain=(r()-.5)*(coastal?33:29);
    if(coastal){
      // Break the lamplight into short wet glints and long, uneven seams.
      const scatter=ripple[(y+Math.round(3*Math.sin(x*.044+v*6))+h)%h];
      const reflection=wet*scatter*scatter*dreamSmooth(.46,.97,swell);
      const lamp=reflection*dreamSmooth(.14,.44,edge);
      p[i]+=lamp*69;p[i+1]+=lamp*43;p[i+2]+=reflection*9;
    }
    for(let c=0;c<3;c++)p[i+c]=(p[i+c]+grain)*shade*(1-.24*wet)+wet*(22+c*15);
  }
  ctx.putImageData(img,0,0);
  for(const x of [12,w-26]){
    ctx.fillStyle='#26333c';ctx.fillRect(x,0,14,h);
    ctx.fillStyle='#657379';for(let y=0;y<h;y+=8)ctx.fillRect(x,y,14,3);
    ctx.fillStyle='#a0a5a0';ctx.fillRect(x-2,0,2,h);
  }
  const map=new THREE.CanvasTexture(cv);map.wrapT=THREE.RepeatWrapping;map.anisotropy=4;
  const mat=new THREE.MeshStandardMaterial({map,bumpMap:map,bumpScale:.055,roughness:.46,metalness:.09});
  if(coastal)shutterCoastRoad=mat;else shutterRoadMaterial=mat;
  protectTrackResources(mat);return mat;
}
function shutterGlow(g,pos,size,opacity){
  if(!shutterHaloMaterial){
    const cv=document.createElement('canvas');cv.width=cv.height=128;
    const ctx=cv.getContext('2d'),grad=ctx.createRadialGradient(64,64,0,64,64,64);
    for(const [stop,alpha] of [[0,1],[.10,.58],[.28,.23],[.6,.06],[1,0]])grad.addColorStop(stop,'rgba(255,184,95,'+alpha+')');
    ctx.fillStyle=grad;ctx.fillRect(0,0,128,128);
    shutterHaloMaterial=new THREE.SpriteMaterial({map:new THREE.CanvasTexture(cv),transparent:true,depthWrite:false,blending:THREE.AdditiveBlending});
    protectTrackResources(shutterHaloMaterial);
  }
  const halo=new THREE.Sprite(shutterHaloMaterial);
  halo.name='shutter-lantern-halo';halo.position.copy(pos);halo.scale.setScalar(size*opacity);g.add(halo);
}
function shutterLantern(batch,g,frame,lit=true,glow=3.8){
  const add=(...a)=>batch.shape(frame,...a);
  add('stoneRough',0,.34,0,.45,.68,.45,0x484a46);
  add('metal',0,1.94,0,.13,3.66,.13,0x293336,{cylinder:true});
  add('metal',0,3.67,.35,.10,.10,.87,0x333d3e);
  add('metal',0,3.41,.28,.07,.75,.07,0x333d3e,{rx:.87});
  add('roof',0,3.57,.74,.64,.26,.64,0x303834,{cone:true});
  add(lit?'lightPanel':'glass',0,3.21,.74,.32,.48,.32,lit?0xffb557:0xb6c2c1);
  for(const dx of [-.17,.17])for(const dz of [-.17,.17])add('metal',dx,3.21,.74+dz,.035,.53,.035,0x362e28);
  add('metal',0,2.95,.74,.47,.08,.47,0x332d28);
  if(lit)shutterGlow(g,urbanLocalPoint(frame,0,3.22,.78),glow,1);
}
// CPU-only templates. EnvironmentBatch copies them into the existing material
// batches. Leave the backs of flush panes and the buried grass bases out.
let shutterDetails;
function shutterTemplates(){
  if(!shutterDetails)shutterDetails={
    pane:{geometry:new THREE.PlaneGeometry(1,1).translate(0,0,.5)},
    grass:{geometry:new THREE.ConeGeometry(.5,1,4,1,true)},
    foam:{geometry:new THREE.IcosahedronGeometry(1,0)}
  };
  return shutterDetails;
}
function shutterWindow(add,x,y,w,h,lit,r){
  const {pane}=shutterTemplates();
  add('stoneRough',x,y,.08,w+.28,h+.32,.19,0x454741);
  const tone=lit?r():0;
  add(lit&&tone<.25?'observationSign':'wardSign',x,y,.20,w,h,.08,
    lit?(tone<.5?0xbce1d9:0xffbf74):0x263c51,pane);
  for(const k of [-.30,0,.30])add('metal',x+k*w,y,.24,.063,h+.06,.04,0x293135,pane);
  add('metal',x,y+.19*h,.25,w,.065,.052,0x222c2c,pane);
  add('saltStone',x,y-h/2-.08,.25,w+.42,.15,.44,0x99938a);
  add('saltStone',x,y+h/2+.11,.16,w+.34,.21,.27,0xa69f91);
  if(!lit&&r()<.27)for(const sign of [-1,1])add('plank',x,y+sign*.28,.35,w+.09,.19,.10,0x77614a,{rz:sign*.19});
}
function shutterWing(batch,frame,site,plan,r){
  const add=(...a)=>batch.shape(frame,...a),w=Math.min(site.width,7.75);
  const rows=plan.ward?3+(r()<.32):plan.last?3:2+(r()<.31);
  const h=rows*3.05+1.05,d=4.5;
  const brick=r()<.67,wall=brick?'brick':'saltStone';
  const tint=brick?(plan.last?0x725248:0x84584a):0x948d7c;
  add(wall,0,h*.5,-d*.5,w,h,d,tint);
  add('stoneRough',0,.48,.08,w+.12,.96,.32,0x504f47);
  for(const side of [-1,1]){
    add('saltStone',side*(w*.5-.18),h*.5,.10,.39,h,.36,0x9d9280);
    add('metal',side*(w*.5-.48),h*.5,.18,.09,h,.16,0x59473c);
  }
  const entrance=site.width>6&&r()<.32;
  for(let level=0;level<rows;level++){
    const y=2.18+level*3.05;
    for(const j of [-1,0,1]){
      if(!level&&entrance&&!j){
        add('plank',0,1.52,.16,1.67,3.1,.16,0x463f38);
        add('glass',0,2.12,.29,1.15,.68,.13,0x243039);
        add('metal',0,3.28,.63,2.49,.15,1.35,0x394144,{rx:.18});
        for(let i=0;i<3;i++)add('saltStone',0,.08+i*.13,1.08-i*.32,2.04,.17,.6,0x736e63);
      }else shutterWindow(add,j*w*.292,y,Math.min(1.18,w*.18),1.89,r()<(plan.last?.09:.23),r);
    }
    add('saltStone',0,y+1.46,.08,w+.14,.15,.25,0x887d6c);
  }
  for(const sign of [-1,1])add('roof',0,h+.73,-d*.5+sign*d*.25,w+.44,.22,2.94,0x333f47,{rx:sign*.54});
  add('brick',w*.26,h+1.25,-1.52,.72,3.1,.72,0x6f5145);
  add('saltStone',w*.26,h+2.8,-1.52,.91,.22,.91,0x98836c);
}
function shutterGallery(batch,seg,s,plan,coastal=false){
  const add=(...a)=>batch.shape(urbanFrameAt(seg.sample(s)),...a);
  // Raised glazed passage. Even the underside of the arch is above the jump.
  for(const side of [-1,1]){
    add('brick',side*5.12,3.33,0,1.30,6.66,2.45,0x805548);
    for(const y of [.41,4.38,6.43])add('saltStone',side*5.12,y,0,1.62,.39,2.71,0x9a8f7a);
  }
  for(let i=0;i<17;i++){
    const a=(i+.5)*Math.PI/17;
    add('saltStone',4.62*Math.cos(a),4.28+2.06*Math.sin(a),0,1.0,.46,2.50,i===8?0xc2b59b:0x998e79,
      {rz:Math.atan2(-2.06*Math.cos(a),4.62*Math.sin(a))});
  }
  add('brick',0,7.8,0,14.6,2.85,2.39,0x6d5149);
  add('roof',0,9.30,0,15,.28,2.92,0x3c494d);
  add('saltStone',0,6.5,0,15,.23,2.88,0x998d77);
  for(let i=-6;i<=6;i++){
    if(!coastal){
      add(i%4===0&&!plan.last?'lightPanel':'glass',i,7.85,1.22,.81,1.87,.12,plan.last?0x30434a:0xc39e6c);
    }else{
      const watch=plan.last?Math.abs(i)===2:i===0||i===-4;
      const color=plan.last?(watch?0xf79b71:0x375570):plan.ward?0xa2e7d8:0xeec382;
      add(watch?'observationSign':'wardSign',i,7.85,1.22,.86,1.87,.12,color,shutterTemplates().pane);
      if(plan.last&&i%3===0)add('plank',i,7.75,1.46,.2,2.2,.12,0x654936,{rz:.47});
    }
    add('metal',i,8.15,1.34,.84,.07,.10,0x30393a);
    add('metal',i,7.85,1.34,.056,1.86,.10,0x30393a);
  }
  if(!coastal)return;
  // Ward clock above the span. In the last sector its hands have fallen.
  add('metal',0,7.87,1.55,2.48,.24,2.48,0x40352d,{cylinder:true,rx:Math.PI/2});
  add('lightPanel',0,7.87,1.69,2.19,.09,2.19,plan.last?0xff8554:0xffd79c,{cylinder:true,rx:Math.PI/2});
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6;
    add('metal',.91*Math.sin(a),7.87+.91*Math.cos(a),1.75,.07,.19,.04,0x251e1c,{rz:-a});
  }
  for(const [a,len] of [[plan.last?3.28:.24,.78],[plan.last?2.95:-1.9,.55]])
    add('metal',Math.sin(a)*len*.5,7.87+Math.cos(a)*len*.5,1.8,.109,len,.06,0x130f0e,{rz:-a});
}
function shutterBeacon(batch,g,frame,r){
  const add=(...a)=>batch.shape(frame,...a);
  for(let i=0;i<9;i++){
    const a=i*2.4,k=i===0?0:2.8+r()*1.3;
    add('stoneRough',k*Math.sin(a),-1.45,k*Math.cos(a),2.2+r(),1.4+r()*1.46,2.2,0x454e51,{crown:true,ry:a});
  }
  for(let i=0;i<8;i++){
    const w=4.05-i*.20;
    add('saltStone',0,.88+i*1.50,0,w,1.53,w,i===4||i===5?0x9f3e29:0xc0bcaa,{cylinder:true});
  }
  for(const y of [12.13,12.45,14.45])add('metal',0,y,0,4.22,.24,4.22,0x383932,{cylinder:true});
  add('lightPanel',0,13.48,0,2.47,1.83,2.47,0xffc068,{cylinder:true});
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6;
    add('metal',Math.cos(a)*1.35,13.5,Math.sin(a)*1.35,.12,2.1,.12,0x272c2b);
  }
  add('roof',0,15.31,0,4.51,1.67,4.51,0x603b32,{cone:true});
  add('metal',0,16.43,0,.13,1.26,.13,0x282926);
  for(const y of [2.5,5.3,8.1,10.9])add('glass',0,y,2.05-y*.068,.52,1.02,.20,0x222e33);
  shutterGlow(g,urbanLocalPoint(frame,0,13.45,1.47),17,1);
  shutterLightBeam(g,frame);
}

function shutterPine(batch,f,r){
  const add=(...a)=>batch.shape(f,...a),h=5.5+4.2*r();
  add('plank',-.46,h*.43,0,.28,h*.91,.29,0x3d332b,{rz:.12});
  // Wind shears the crowns away from the water.
  for(let i=0;i<7;i++){
    const radius=(1-i*.095)*(1+r()*.48);
    add('foliage',-.43-i*.15,h*(.34+i*.087),r()*.23,radius,h*.15,radius*.86,
      [0x273b37,0x35473d,0x243938][i%3],{crown:true,rz:.13+r()*.32});
  }
}
function shutterCoastalFir(batch,f,r){
  const add=(...a)=>batch.shape(f,...a),h=5.5+4.2*r();
  add('plank',-.46,h*.43,0,.28,h*.91,.29,0x3d332b,{rz:.12});
  const angle=r()*Math.PI;
  for(let i=0;i<3;i++){
    const w=h*(.39+r()*.13);
    add('serviceSign',-.52,h*.54,0,w,h*.96,.01,i===1?0x879491:0xcdd9dc,
      {...shutterTemplates().pane,ry:angle+i*Math.PI/3,rz:.08});
  }
}
function shutterRail(batch,seg,site,open,r){
  const f=urbanFrame(seg,site.s,site.side,4.94),w=Math.min(8.04,site.width+.32);
  const add=(...a)=>batch.shape(f,...a);
  add('stoneRough',0,.18,0,w,.36,.38,0x565d57);
  const h=open?1.12:1.57;
  for(let i=0;i<4;i++){
    const x=w*(i/4-.5);
    add('metal',x,h*.5,0,.12,h+.19,.14,0x473e34);
    if(!i){
      add('saltStone',x,h*.44,0,.46,h*.88,.53,0x858779);
      add('stoneRough',x,h*.86,0,.62,.18,.65,0x545449);
    }
  }
  for(const y of [.58,h])add('metal',0,y,0,w,.065,.09,0x323938);
  if(!open)for(let i=0;i<16;i++)add('metal',w*(i/16-.5),.99,0,.042,1.21,.06,0x354041);
  for(let i=0;i<10;i++){
    const x=(r()-.5)*w;
    add('foliage',x,.12,.34+r()*.16,.13+r()*.28,.13+r()*.38,.17,0x45523a,{...shutterTemplates().grass,rz:.2+r()*.5});
  }
}
function shutterSeaStacks(batch,seg,site,r){
  const f=urbanFrame(seg,site.s,1,9+r()*3);
  for(let i=0;i<4;i++){
    const x=(r()-.5)*5,z=-r()*4;
    batch.shape(f,'stoneRough',x,-1.61,z,1.1+r()*1.35,.73+r()*1.36,1.64,0x424d50,{crown:true,ry:r()*5});
    batch.shape(f,'water',x,-1.79,z,2.69,.08,2.40,0xc4d8d4,shutterTemplates().foam);
  }
  if(r()<.47)for(let i=0;i<4;i++){
    const h=2+r()*4;
    batch.shape(f,'stoneRough',i*1.6,-2+h*.35,-10-i,2.8,h,2.5,0x414e53,{crown:true,rz:.31});
  }
}
function buildShutterCoast(seg,g,sp,trunkSp,layout){
  const {profile,sites}=layout,plan=shutterPlan(seg,profile),b=new EnvironmentBatch();
  dreamGround(seg,g,sp,trunkSp,'dream_shutter',profile);
  const road=g.getObjectByName('dream-path');
  if(road){
    const uv=road.geometry.attributes.uv;
    for(let i=0;i<uv.count;i++)uv.setXY(i,i%2,uv.getY(i)*URBAN_SURFACES.paving.size/12);
    road.material=shutterRoad(true);
  }
  // Continuous shoreline, including on slopes. Keep the original verge and
  // branch aprons. Shallow water reaches the foot of the basalt retaining wall.
  const ocean=urbanStrip(seg,sp,0,92,-1.85,'water',0x567785,'shutter-ocean');
  if(!shutterSeaMaterial){
    shutterSeaMaterial=ocean.material.clone();
    const water=ocean.material.map.clone();water.needsUpdate=true;
    water.repeat.set(.66,2.65);
    shutterSeaMaterial.map=shutterSeaMaterial.bumpMap=water;
    shutterSeaMaterial.bumpScale=.075;
    protectTrackResources(shutterSeaMaterial);
  }
  ocean.material=shutterSeaMaterial;g.add(ocean);
  for(const side of [-1,1]){
    const width=u=>shIslandEdge(dreamProfile('dream_shutter',seg.trackStart+u*seg.len,GOAL),side)-4.45;
    g.add(urbanStrip(seg,sp,u=>side*(4.45+width(u)*.5),width,-.065,'stoneRough',0x555d57,'shutter-island'));
    shCliff(seg,g,sp,side);
  }
  for(const site of sites){
    const {side,s}=site,r=environmentRandom(site.seed);
    const open=side===1&&(plan.coast||plan.last);
    const approach=profile.sector==='arrival'&&side===1;
    const wing=!open&&!approach&&(plan.ward||plan.gallery||r()<(plan.last?.52:.68));
    const frame=urbanFrame(seg,s,side,wing?7.05+r()*.56:6.7+r()*.48);
    if(wing)shutterWing(b,frame,site,plan,r);
    else if(open){
      if(plan.flat)shutterSeaStacks(b,seg,site,r);
      if(plan.last&&r()<.51)shutterCoastalFir(b,frame,r);
    }else{
      shutterCoastalFir(b,frame,r);
      if(plan.flat)shutterCoastalFir(b,urbanFrame(seg,s+1,side,10+r()*2),r);
      if(approach)for(let i=0;i<3;i++){
        const x=(i-1)*1.8,h=1+r()*.71;
        b.shape(frame,'saltStone',x,h*.5,-1,.76,h,.27,0x898d80,{rz:(r()-.5)*.24});
        b.shape(frame,'stoneRough',x,.15,-1,1.1,.34,.6,0x50554d);
        b.shape(frame,'metal',x,h+.37,-1,.095,.91,.095,0x423d34);
        b.shape(frame,'metal',x,h+.53,-1,.61,.092,.09,0x423d34);
      }
    }
    shutterRail(b,seg,site,open,r);
    if(s===sites.find(a=>a.side===side)?.s&&(!plan.last||side===plan.lampSide))
      shutterLantern(b,g,urbanFrame(seg,s,side,4.67),true,6.2);
  }
  if(plan.gallery)shutterGallery(b,seg,seg.len*.68,plan,true);
  if(plan.beacon)shutterBeacon(b,g,urbanFrame(seg,seg.len*.96,1,14.8),environmentRandom(environmentSeed('phare',seg.trackStart)));
  if(plan.tower){
    const f=urbanFrame(seg,seg.len*.52,-1,11.9),add=(...a)=>b.shape(f,...a);
    add('brick',0,6.65,0,4.25,13.45,4.25,0x76554b);
    add('saltStone',0,12.95,0,4.75,.4,4.75,0x998678);
    add('roof',0,15.34,0,6.1,4.4,6.1,0x2e393f,{cone:true});
    for(const x of [-1,0,1])add('glass',x,11.29,2.15,.56,2.16,.2,0x15262d);
  }
  if(plan.flat)shutterMist(g,seg,plan);
  const root=finishShutterBatch(b,g,'dream-environment');
  Object.assign(root.userData,{sector:profile.sector,sites:sites.length,fracture:profile.fracture,shutter:plan});
  return root;
}

// One world-oriented cloud deck, shared across retries. Horizon fades to the
// precise live fog colour so the sight distance and silhouette contrast match.
function syncShutterSky(show=!usesClassicArt()&&state!=='title'&&curCfg().biome==='dream_shutter'&&supportsDreamEnvironment(curCfg())){
  if(!show){if(shutterSky)shutterSky.visible=false;return;}
  if(!shutterSky){
    const r=environmentRandom(12503),n=128,data=new Uint8Array(n*n*4);
    for(let i=0;i<data.length;i+=4)data[i]=data[i+1]=data[i+2]=r()*255,data[i+3]=255;
    const noise=new THREE.DataTexture(data,n,n,THREE.RGBAFormat);
    noise.wrapS=noise.wrapT=THREE.RepeatWrapping;
    noise.minFilter=noise.magFilter=THREE.LinearFilter;noise.needsUpdate=true;
    const mat=new THREE.ShaderMaterial({
      uniforms:{haze:{value:new THREE.Color()},noiseTile:{value:noise},drift:{value:0}},
      side:THREE.BackSide,depthWrite:false,toneMapped:false,
      vertexShader:`
        varying vec3 dir;
        void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
      `,
      fragmentShader:`
        varying vec3 dir;
        uniform vec3 haze;
        uniform sampler2D noiseTile;
        uniform float drift;
        float cloud(vec2 uv){
          vec2 high=uv+vec2(-1.,.29)*drift,low=uv+vec2(-1.61,.12)*drift;
          return texture2D(noiseTile,high).r*.49+texture2D(noiseTile,high*2.13).r*.27+
            texture2D(noiseTile,low*4.07).r*.16+texture2D(noiseTile,low*8.31).r*.08;
        }
        void main(){
          vec3 d=normalize(dir);
          vec2 st=d.xz*vec2(.033,.062)/(max(d.y,0.)+.24);
          float density=smoothstep(.18,.77,cloud(st));
          float radius=length(d-normalize(vec3(.49,.32,-1.)));
          vec3 sky=mix(vec3(.33,.43,.50),vec3(.075,.125,.18),density);
          sky+=vec3(.63,.66,.61)*(.22*exp(-6.*radius)+.7*(1.-smoothstep(.044,.051,radius)))*(1.-.85*density);
          gl_FragColor=vec4(mix(haze,sky,smoothstep(.0,.21,d.y)),1.);
        }
      `
    });
    shutterSky=new THREE.Mesh(new THREE.SphereGeometry(180,24,12),mat);
    shutterSky.name='shutter-overcast';shutterSky.renderOrder=-1000;shutterSky.frustumCulled=false;
    scene.add(shutterSky);protectTrackResources([shutterSky,noise]);
  }
  shutterSky.visible=true;shutterSky.position.copy(cam.position);
  if(shutterBeamMaterial)shutterBeamMaterial.uniforms.phase.value=cloudDrift*770;
  if(shutterSeaMaterial)shutterSeaMaterial.map.offset.x=cloudDrift*19;
  shutterSky.material.uniforms.haze.value.copy(scene.fog.color);
  shutterSky.material.uniforms.drift.value=cloudDrift;
}

// Pane UVs must span one whole print, regardless of the size of the frame.
// These sign slots already have unit UVs in EnvironmentBatch. They are
// remapped only in the local batch; the urban palette is never modified.
const shutterPaneCache=new Map();
function shutterPaneMaterial(watcher){
  if(shutterPaneCache.has(watcher))return shutterPaneCache.get(watcher);
  const cv=document.createElement('canvas');cv.width=256;cv.height=384;
  const ctx=cv.getContext('2d'),rng=environmentRandom(watcher?7307:7308);
  const glow=ctx.createRadialGradient(123,100,4,128,172,223);
  glow.addColorStop(0,'#f5fff0');glow.addColorStop(.59,'#abcaca');glow.addColorStop(1,'#354852');
  ctx.fillStyle=glow;ctx.fillRect(0,0,256,384);
  if(watcher){
    // Backlit head and shoulders, one palm close enough to clear the mist.
    function shadow(x,y,w,h,a){
      ctx.beginPath();ctx.ellipse(x,y,w,h,a,0,Math.PI*2);ctx.fill();
    }
    ctx.fillStyle='#13242c';ctx.filter='blur(9px)';
    shadow(144,147,42,63,.23);shadow(157,222,24,66,-.2);
    shadow(159,355,101,132,-.18);shadow(62,314,21,104,-.15);
    ctx.filter='blur(3px)';
    shadow(52,205,23,30,-.22);
    for(let i=0;i<5;i++)shadow(27+i*14,174+Math.abs(1.7-i)*10,5,i===4?17:27,(i-2)*.27);
    ctx.filter='none';
  }
  const img=ctx.getImageData(0,0,256,384),pixels=img.data;
  for(let y=0;y<384;y++)for(let x=0;x<256;x++){
    const i=4*(y*256+x),frost=1-dreamSmooth(0,48,Math.min(x,y,255-x,383-y));
    const ice=(rng()-.5)*44+frost*(rng()*96-25)+9*Math.sin(x*.43+y*.02);
    for(let j=0;j<3;j++)pixels[i+j]+=ice;
  }
  ctx.putImageData(img,0,0);
  for(let i=0;i<420;i++){
    const x=256*rng(),y=384*rng(),h=1+Math.pow(rng(),8)*102;
    ctx.fillStyle='rgba(16,44,53,.24)';ctx.fillRect(x,y,1.6,h);
    ctx.fillStyle='rgba(255,255,247,.46)';ctx.fillRect(x+1,y+h,1.5,1.4);
  }
  const map=new THREE.CanvasTexture(cv);map.anisotropy=2;
  const material=new THREE.MeshBasicMaterial({map,vertexColors:true});
  protectTrackResources(material);shutterPaneCache.set(watcher,material);return material;
}
function finishShutterBatch(batch,group,name){
  const root=batch.finish(group,name);
  for(const mesh of root.children){
    if(mesh.name==='urban-surface-serviceSign'){
      mesh.material=shutterFirMaterial();
      mesh.name='shutter-fir';
    }
    if(mesh.name==='urban-surface-wardSign'||mesh.name==='urban-surface-observationSign'){
      const watcher=mesh.name.endsWith('observationSign');
      mesh.material=shutterPaneMaterial(watcher);
      mesh.name=watcher?'shutter-watcher':'shutter-condensation';
    }
  }
  return root;
}

function shutterStory(){
  return !usesClassicArt() && curCfg().biome==='dream_shutter' && supportsDreamEnvironment(curCfg());
}
function shutterDoor(add,x,watcher){
  add('metal',x,1.38,0,1.49,2.76,.62,0x435455);
  add('rustedMetal',x,.69,.34,1.26,1.09,.10,0x885941);
  add(watcher?'observationSign':'wardSign',x,1.95,.325,1.19,1.29,.08,0xb9ebdc,shutterTemplates().pane);
  for(const side of [-1,1]){
    add('metal',x+side*.715,1.4,.32,.092,2.8,.25,0xb2b29b);
    add('metal',x+side*.36,1.95,.39,.033,1.37,.04,0x222f32);
  }
  for(const y of [.18,1.26,2.68])add('lightPanel',x,y,.42,1.45,.067,.09,0xef6441);
  add('metal',x+.46,1.05,.48,.08,.32,.11,0xe6e1c1);
  for(let i=0;i<4;i++)add('metal',x,.41+i*.11,.415,.85,.062,.065,0x202c32);
}
function shutterBarrier(g,halfW){
  const batch=new EnvironmentBatch(),frame={origin:new THREE.Vector3(),yaw:0};
  const add=(...a)=>batch.shape(frame,...a);
  if(!halfW)shutterDoor(add,0,true);
  else{
    for(const side of [-1,1]){
      add('rustedMetal',side*halfW,1.61,0,.19,3.22,.35,0x65584c);
      add('metal',side*(halfW-.19),2.68,0,.06,1.18,.08,0x81796d);
    }
    const w=halfW*2;
    for(const y of [1.45,2.13])add('metal',0,y,0,w,.15,.37,0x445053);
    for(let i=0;i<18;i++)add('rustedMetal',w*((i+.5)/18-.5),1.79,0,.09,.59,.17,0x8d695a);
    for(const x of [-.33*w,0,.33*w])for(const s of [-1,1])
      add('lightPanel',x+s*.18,1.82,.14,.49,.105,.08,0x9cd7d9,{rz:s*.67});
    add('lightPanel',0,1.39,.19,w,.077,.07,0xb0f4ee);
  }
  finishShutterBatch(batch,g,halfW?'shutter-grille':'shutter-isolation');
}
function shutterHaven(arch){
  const batch=new EnvironmentBatch(),frame={origin:new THREE.Vector3(),yaw:0};
  const add=(...a)=>batch.shape(frame,...a);
  for(const side of [-1,1]){
    add('brick',side*5.1,4,-.8,7,8,1.5,0x684233);
    shutterDoor(add,side*.78,side<0);
    add('saltStone',side*1.81,1.6,.09,.45,3.2,1.2,0x9e9b89);
    for(let i=0;i<4;i++)shutterWindow(add,side*(2.86+1.55*i),2.2,1.15,2.66,i!==2,environmentRandom(i+54));
  }
  add('brick',0,5.41,-.8,3.3,5.23,1.5,0x654130);
  add('metal',0,3.2,.44,4.65,.29,2.6,0x405155);
  add('lightPanel',0,3.04,1.04,2.79,.085,.29,0xffd290);
  add('saltStone',0,4.18,.12,17.4,.36,.77,0x908e82);
  for(let x=-7;x<=7;x++)add(x===0?'observationSign':'wardSign',x,5.97,.09,.91,2.5,.16,
    Math.abs(x)<2?0xd9fffc:0x426479,shutterTemplates().pane);
  for(const w of [1.26,.33])add('lightPanel',0,5.95,.28,w,w<1?1.26:.33,.14,0xc13826);
  finishShutterBatch(batch,arch,'dream-haven');
  shutterGlow(arch,new THREE.Vector3(0,3,1.1),5,1);
}

// One low-opacity, feathered sheet well below eye height. Its centre is
// nearly clear so the crouch cue and lane markers keep their contrast.
let shutterMistMaterial,shutterBeamMaterial,shutterSeaMaterial;
function shutterMist(group,seg,plan){
  if(!shutterMistMaterial){
    const cv=document.createElement('canvas');cv.width=256;cv.height=64;
    const ctx=cv.getContext('2d'),rng=environmentRandom(2925);
    for(let i=0;i<150;i++){
      const x=rng()*256,y=25+rng()*20;
      const fog=ctx.createRadialGradient(x,y,1,x,y,19);
      fog.addColorStop(0,'rgba(172,212,222,'+(.04+.24*Math.abs(x-128)/128)+')');
      fog.addColorStop(1,'rgba(172,212,222,0)');
      ctx.fillStyle=fog;ctx.fillRect(x-19,y-19,38,38);
    }
    shutterMistMaterial=new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(cv),
      transparent:true,depthWrite:false,opacity:.44,blending:THREE.AdditiveBlending});
    protectTrackResources(shutterMistMaterial);
  }
  const sm=seg.sample(seg.len*.76);
  const vapor=new THREE.Mesh(new THREE.PlaneGeometry(19,plan.last?3.6:1.7),shutterMistMaterial);
  vapor.name='shutter-sea-mist';vapor.position.copy(sm.pos);vapor.position.y+=.34;
  vapor.rotation.y=sm.yaw;group.add(vapor);
}
function shutterLightBeam(group,frame){
  if(!shutterBeamMaterial){
    shutterBeamMaterial=new THREE.ShaderMaterial({
      uniforms:{phase:{value:0}},transparent:true,depthWrite:false,
      blending:THREE.AdditiveBlending,side:THREE.DoubleSide,
      vertexShader:`
        uniform float phase;
        varying vec2 st;
        void main(){
          st=uv;
          float a=sin(phase)*1.15;
          float lengthAlong=uv.x*38.;
          vec3 ray=vec3(sin(a)*lengthAlong,position.y*(1.2+uv.x*6.)-lengthAlong*.13,cos(a)*lengthAlong);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(ray,1.);
        }`,
      fragmentShader:`
        varying vec2 st;
        void main(){
          float fade=1.-smoothstep(.0,.5,abs(st.y-.5));
          gl_FragColor=vec4(1.,.81,.47,.4*fade*(1.-st.x));
        }`
    });
    protectTrackResources(shutterBeamMaterial);
  }
  const geo=new THREE.PlaneGeometry(1,1,5,1);
  geo.boundingSphere=new THREE.Sphere(new THREE.Vector3(),40);
  const beam=new THREE.Mesh(geo,shutterBeamMaterial);
  beam.name='shutter-beacon-sweep';beam.rotation.y=frame.yaw;
  beam.position.copy(urbanLocalPoint(frame,0,13.45,0));group.add(beam);
}

// Sparse coastal firs. Crossed cutouts give branches depth from the side
// as the runner passes. Alpha testing keeps them in the opaque pass.
let shutterFir;
function shutterFirMaterial(){
  if(shutterFir)return shutterFir;
  const cv=document.createElement('canvas');cv.width=256;cv.height=512;
  const ctx=cv.getContext('2d'),r=environmentRandom(1815);
  ctx.lineCap='round';
  function line(x,y,u,v,w,color){
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.lineWidth=w;
    ctx.strokeStyle=color;ctx.stroke();
  }
  line(129,496,127,7,5,'#453d35');
  for(let k=0;k<80;k++){
    const y=415-k*5+r()*4,side=k%2?1:-1;
    const span=(.50+.49*r())*(12+y*.237),slope=.28+r()*.36;
    const col=['#192c2c','#233a34','#2f4b43','#152b28'][k%4];
    const tip=128+side*span;
    line(128,y,tip,y+span*slope,2.3,col);
    for(let i=0;i<34;i++){
      const t=r(),x=128+side*span*t,h=y+(x-128)*side*slope;
      const dx=(.03+r()*.13)*span*side,dy=(.1+r()*.29)*span*(r()<.25?-1:1);
      line(x,h,x+dx,h+dy,2.6,col);
      for(let j=0;j<8;j++){
        const f=r(),u=x+dx*f,v=h+dy*f;
        line(u,v,u+side*(2+r()*5),v+dy*.19+r()*8-4,1.9,j%4?col:'#496053');
      }
    }
  }
  const map=new THREE.CanvasTexture(cv);
  shutterFir=new THREE.MeshBasicMaterial({map,alphaTest:.35,side:THREE.DoubleSide,vertexColors:true});
  protectTrackResources(shutterFir);
  return shutterFir;
}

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

let shutterRoadMaterial,shutterHaloMaterial,shutterSky;
function shutterRoad(){
  if(shutterRoadMaterial)return shutterRoadMaterial;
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
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=(y*w+x)*4,u=x/w,v=y/h*Math.PI*2,edge=Math.abs(u-.5);
    const swell=Math.sin(u*31+Math.sin(v*2)*1.5)+Math.cos(v*3+Math.sin(u*48))+.45*Math.sin(v*13+u*29);
    const wet=dreamSmooth(.35,1.25,swell+(r()-.5)*.55);
    const shade=1-.46*dreamSmooth(.32,.5,edge),grain=(r()-.5)*29;
    for(let c=0;c<3;c++)p[i+c]=(p[i+c]+grain)*shade*(1-.24*wet)+wet*(22+c*15);
  }
  ctx.putImageData(img,0,0);
  for(const x of [12,w-26]){
    ctx.fillStyle='#26333c';ctx.fillRect(x,0,14,h);
    ctx.fillStyle='#657379';for(let y=0;y<h;y+=8)ctx.fillRect(x,y,14,3);
    ctx.fillStyle='#a0a5a0';ctx.fillRect(x-2,0,2,h);
  }
  const map=new THREE.CanvasTexture(cv);map.wrapT=THREE.RepeatWrapping;map.anisotropy=4;
  shutterRoadMaterial=new THREE.MeshStandardMaterial({map,bumpMap:map,bumpScale:.055,roughness:.46,metalness:.09});
  protectTrackResources(shutterRoadMaterial);return shutterRoadMaterial;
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
function shutterLantern(batch,g,frame,lit=true){
  const add=(...a)=>batch.shape(frame,...a);
  add('stoneRough',0,.34,0,.45,.68,.45,0x484a46);
  add('metal',0,1.94,0,.13,3.66,.13,0x293336,{cylinder:true});
  add('metal',0,3.67,.35,.10,.10,.87,0x333d3e);
  add('metal',0,3.41,.28,.07,.75,.07,0x333d3e,{rx:.87});
  add('roof',0,3.57,.74,.64,.26,.64,0x303834,{cone:true});
  add(lit?'lightPanel':'glass',0,3.21,.74,.32,.48,.32,lit?0xffb557:0xb6c2c1);
  for(const dx of [-.17,.17])for(const dz of [-.17,.17])add('metal',dx,3.21,.74+dz,.035,.53,.035,0x362e28);
  add('metal',0,2.95,.74,.47,.08,.47,0x332d28);
  if(lit)shutterGlow(g,urbanLocalPoint(frame,0,3.22,.78),3.8,1);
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
  add(lit?'lightPanel':'glass',x,y,.20,w,h,.08,lit?(r()<.5?0xa67d4c:0xd3b57b):0x192b35,pane);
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
function shutterGallery(batch,seg,s,plan){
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
    add(i%4===0&&!plan.last?'lightPanel':'glass',i,7.85,1.22,.81,1.87,.12,plan.last?0x30434a:0xc39e6c);
    add('metal',i,8.15,1.34,.84,.07,.10,0x30393a);
    add('metal',i,7.85,1.34,.056,1.86,.10,0x30393a);
  }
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
  shutterGlow(g,urbanLocalPoint(frame,0,13.45,1.47),10,1);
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
    road.material=shutterRoad();
  }
  // Continuous shoreline, including on slopes. Keep the original verge and
  // branch aprons. Shallow water reaches the foot of the basalt retaining wall.
  g.add(urbanStrip(seg,sp,0,92,-1.85,'water',0x61808d,'shutter-ocean'));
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
      if(plan.last&&r()<.51)shutterPine(b,frame,r);
    }else{
      shutterPine(b,frame,r);
      if(plan.flat)shutterPine(b,urbanFrame(seg,s+1,side,10+r()*2),r);
      if(approach)for(let i=0;i<3;i++){
        const x=(i-1)*1.8,h=1+r()*.71;
        b.shape(frame,'saltStone',x,h*.5,-1,.76,h,.27,0x898d80,{rz:(r()-.5)*.24});
        b.shape(frame,'stoneRough',x,.15,-1,1.1,.34,.6,0x50554d);
      }
    }
    shutterRail(b,seg,site,open,r);
    if(s===sites.find(a=>a.side===side)?.s&&(!plan.last||side===plan.lampSide))
      shutterLantern(b,g,urbanFrame(seg,s,side,4.67));
  }
  if(plan.gallery)shutterGallery(b,seg,seg.len*.68,plan);
  if(plan.beacon)shutterBeacon(b,g,urbanFrame(seg,seg.len*.79,1,14.8),environmentRandom(environmentSeed('phare',seg.trackStart)));
  if(plan.tower){
    const f=urbanFrame(seg,seg.len*.52,-1,11.9),add=(...a)=>b.shape(f,...a);
    add('brick',0,6.65,0,4.25,13.45,4.25,0x76554b);
    add('saltStone',0,12.95,0,4.75,.4,4.75,0x998678);
    add('roof',0,15.34,0,6.1,4.4,6.1,0x2e393f,{cone:true});
    for(const x of [-1,0,1])add('glass',x,11.29,2.15,.56,2.16,.2,0x15262d);
  }
  const root=b.finish(g,'dream-environment');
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
  shutterSky.material.uniforms.haze.value.copy(scene.fog.color);
  shutterSky.material.uniforms.drift.value=cloudDrift;
}

// The Calling — a station clock, its abandoned markers and the drowned dial.
function supportsCallingArt(cfg){
  return cfg?.id==='act3_1_calling' && cfg.biome==='act3_calling' &&
    !cfg.editorLevel&&!cfg.customMapUrl&&!cfg.graphMap&&!cfg.freeRoam;
}
function callingPlan(seg){
  const d=seg.trackStart||0, mid=d+seg.len*.5;
  const open=seg.type==='straight'&&!seg.isBranchStart&&!seg.special&&seg.len>=20;
  const crosses=(offset,period)=>Math.ceil((d-offset)/period)!==Math.ceil((d+seg.len-offset)/period);
  const district=mid<640?'city':mid<1240?'fringe':mid<1840?'rainwood':mid<2260?'drowned':'mire';
  const side=Math.floor(d/24)%2?-1:1;
  return {district,side,open,clock:open&&district==='city'&&crosses(50,192),
    gate:open&&mid>=1840&&crosses(60,168),haven:seg.type==='haven',
    lanterns:open&&mid<2120,mark:open&&mid>=800&&crosses(10,mid<1600?96:48)};
}

// One batch per material, even for the masonry and ticks on the dial.
// All the objects in the ring lie in a plane facing the approach.
function callingDial(add,x,y,z,r,tint,broken=false,hands=[.88,2.93]){
  const n=broken?36:24;
  for(let i=0;i<n;i++){
    if(broken&&[2,3,12,19,20,21,27,28,33].includes(i))continue;
    const a=i*2*Math.PI/n,c=Math.cos(a),s=Math.sin(a);
    const k=broken?1+.018*Math.sin(i*17):1;
    add(broken?'stoneRough':'metal',x+r*k*c,y+r*k*s,z,r*(broken?.17:.27),r*.135,r*.285,
      broken?(i%3?0x514956:0x716366):0x37383a,{rz:a+Math.PI/2});
    if(i%2===0||broken){
      add(broken?'lightPanel':'metal',x+r*.86*c,y+r*.86*s,z+r*.15,r*(i%3===0?.175:.085),r*.040,r*.036,
        broken?tint:0x322a23,{rz:a});
    }
  }
  if(!broken){
    add('lightPanel',x,y,z,r*1.92,r*.12,r*1.92,tint,{cylinder:true,rx:Math.PI/2});
    for(const [i,a] of hands.entries()){
      const l=r*(i===0?.81:.6);
      add('metal',x+Math.cos(a)*l*.5,y+Math.sin(a)*l*.5,z+r*.12,l,r*.072,r*.06,0x2d2422,{rz:a});
    }
  }
}
function callingStation(batch,seg){
  const f=urbanFrameAt(seg.sample(seg.len*.71)),add=(...args)=>batch.shape(f,...args);
  for(const side of [-1,1]){
    const x=side*4.64;
    add('brick',x,2.72,0,.94,5.5,1.03,0x794c3e);
    for(const y of [.44,4.86,5.42])add('saltStone',x,y,0,1.22,.32,1.38,0xad997e);
    add('metal',side*3.56,5.43,0,.16,2.72,.25,0x263334,{rz:side*.84});
  }
  for(const y of [6.18,6.95])add('metal',0,y,0,11,.16,.28,0x293435);
  for(let i=-6;i<=6;i++)add('metal',i*.8,6.57,0,.08,1.12,.11,0x3b3933,{rz:i%2?.8:-.8});
  callingDial(add,0,6.77,.29,1.06,0xffdb97);
}
function callingStreet(seg,g,sp,trunkSp){
  const b=new EnvironmentBatch(),district=seg.trackStart<360?'commercial':'mixed';
  g.add(urbanStrip(seg,sp,0,86,-.14,'soil',0x566150,'calling-foundation'));
  g.add(urbanStrip(seg,trunkSp,0,12.4,.008,'paving',0x938779,'calling-walk'));
  g.add(urbanStrip(seg,trunkSp,0,6.4,.026,'asphalt',0x686a66,'calling-road'));
  for(const side of [-1,1]){
    g.add(urbanStrip(seg,trunkSp,side*3.26,.17,.037,'saltStone',0xaaa18c,'calling-kerb'));
  }
  const {lots,junction}=planUrbanLots(seg,GOAL,district);
  if(!junction)for(const lot of lots){
    const r=environmentRandom(lot.seed);
    if(!wildSiteClear(seg,lot.s,lot.side,lot.setback+1.8,3.9))continue;
    buildUrbanLot(b,seg,lot,district);
    // Offset chimney stacks and extra storeys break the silhouette behind shops.
    if(lot.type==='garden'||seg.type!=='straight')continue;
    const f=urbanFrame(seg,lot.s,lot.side,lot.setback+lot.depth+1.9);
    const add=(...args)=>b.shape(f,...args),h=lot.height+1.2+r()*4;
    add('brick',0,h*.5,0,lot.width*.96,h,3.8,r()<.5?0x744c42:0x765b4f);
    add('concrete',0,h,0,lot.width,.27,4,0xb8a488);
    for(const x of [-1.8,0,1.8]){
      add('glass',x,h-1.34,1.93,1.04,1.62,.13,0x243643);
      add('concrete',x,h-2.18,2.04,1.28,.11,.33,0xac997d);
    }
    add('brick',1.9,h+.82,0,.67,1.9,.8,0x845341);
    add('concrete',1.9,h+1.71,0,.81,.23,.88,0x9a8774);
  }
  b.finish(g,'calling-street');
}

let callingMist;
function callingHaze(g,f,r){
  if(!callingMist){
    const cv=document.createElement('canvas');cv.width=256;cv.height=64;
    const ctx=cv.getContext('2d'),noise=environmentRandom(418);
    for(let i=0;i<36;i++){
      const x=36+noise()*184,y=26+noise()*13,rad=8+noise()*17;
      const grad=ctx.createRadialGradient(x,y,0,x,y,rad);
      grad.addColorStop(0,'rgba(186,224,212,.23)');grad.addColorStop(1,'rgba(147,190,188,0)');
      ctx.fillStyle=grad;ctx.fillRect(0,0,256,64);
    }
    callingMist=new THREE.SpriteMaterial({map:new THREE.CanvasTexture(cv),opacity:.54,transparent:true,depthWrite:false});
    protectTrackResources(callingMist);
  }
  const fog=new THREE.Sprite(callingMist);fog.name='calling-bank-mist';fog.position.copy(f.origin);
  fog.position.y+=.48+r()*.47;fog.scale.set(8+r()*4,1.8+r()*1.6,1);g.add(fog);
}
function callingMarker(b,f,r,d,sunken){
  const add=(...args)=>b.shape(f,...args),h=sunken?3.3+r()*2.7:1.7+r()*1.4;
  const stone=sunken?0x51494d:0x776957,light=d<1500?0xe7a35b:d<2100?0x9bc4aa:0x75ebc9;
  for(let j=0;j<3;j++)add('stoneRough',0,j*.21,0,1.71-j*.28,.33,1.54-j*.24,stone,{ry:.14*j});
  add('stoneRough',0,h*.5,0,.93,h,.92,stone);
  add('stoneRough',0,h+.29,0,1.25,.92,1.25,stone,{cone:true});
  for(const side of [-1,1]){
    add('stoneRough',side*.46,h*.5,0,.17,h*.91,1.09,0x6b6660);
    add('lightPanel',side*.48,h-.34,0,.055,.12,1.12,light);
  }
  // A split hour mark faces the approach.
  for(const a of [0,Math.PI*.5,Math.PI,Math.PI*1.5]){
    const x=.21*Math.cos(a),y=h-.88+.33*Math.sin(a);
    add('lightPanel',x,y,.478,.047,.46,.036,light,{rz:Math.atan2(-x,.33*Math.sin(a))});
  }
  for(let j=0;j<4;j++){
    const side=j%2?-1:1;
    add('forestBark',side*(.59+r()*.27),.43,r()*.72,.15+r()*.14,1+r()*.8,.21,0x43342c,{rz:side*.56});
  }
}
function callingRuin(b,seg,s,finale){
  const f=urbanFrameAt(seg.sample(s)),add=(...args)=>b.shape(f,...args);
  const z=finale?-9:0,x=finale?9:5.85,h=finale?12:6.4;
  for(const side of [-1,1]){
    const broken=side===1&&!finale;
    for(let i=0;i<(broken?4:6);i++){
      const w=1.66-.085*i;
      add('stoneRough',x*side,h*(i+.5)/6,z,w,h/6+.015,w,0x544e52,{ry:i*.08});
      add('stoneRough',x*side,h*(i+1)/6,z,w+.16,.2,w+.14,0x69645c);
      if(i===1||i===3)add('lightPanel',x*side,h*(i+1)/6-.15,z,w+.22,.062,w+.18,0x67c1ab);
    }
    const top=broken?h*2/3:h;
    add('stoneRough',side*(x-.8),top+.33,z,3.64,.71,2.04,0x645a56,{rz:broken?.24:0});
    for(let j=0;j<6;j++)add('reed',side*(x-.54-j*.28),top-.21-.18*Math.sin(j*7),z+1,.1,1.35+Math.sin(j*4),.11,0x355746);
  }
  if(finale)callingDial(add,0,9.15,z,9.4,0x83ddc5,true);
  else{
    for(let i=0;i<7;i++){
      const a=.31+i*.156;
      add('stoneRough',-5.58*Math.cos(a),6.37+3.16*Math.sin(a),0,1.02,.61,1.46,0x6b625f,{rz:Math.atan2(3.16*Math.cos(a),5.58*Math.sin(a))});
    }
  }
}

// A few pale, split trunks and long curtains of moss connect the open fringe
// to the flooded forest. The crowns can overhang the road above the runner.
function callingGrove(b,f,r,wet){
  const add=(...args)=>b.shape(f,...args),h=6.4+r()*2.6;
  const bark=wet?0x574e46:0x948675,leaf=wet?0x334a3d:0x354e40;
  const lean=.43+r()*.67;
  wildLimb(add,'forestBark',[0,-.28,0],[.24,h*.48,lean],.33,bark);
  wildLimb(add,'forestBark',[.24,h*.46,lean],[-.32,h,lean+.54],.22,bark);
  for(let i=0;i<5;i++){
    const a=i*1.257;
    wildLimb(add,'forestBark',[0,.61,0],[Math.cos(a)*1.42,-.23,Math.sin(a)*1.2],.17,0x493f38);
  }
  for(let j=0;j<3;j++){
    const x=j===0?-2.1:j===1?1.88:.22,y=h*(.75+.11*j),z=1.45+r()*1.8;
    wildLimb(add,'forestBark',[0,y-1.8,lean+.15],[x,y,z],.135,bark);
    add('forestLeaf',x,y+.42,z,1.87,.78+r()*.56,1.8,leaf,{crown:true,ry:r()*6});
    add('forestLeaf',x*.86,y+.78,z-.97,1.57,1.13,1.65,0x496247,{crown:true});
    for(let k=0;k<6;k++){
      const length=.48+r()*(wet?2.62:1.54);
      add('forestLeaf',x+(k-2.5)*.36,y-length*.5+.10,z+.24+r()*.63,.05+r()*.14,length,.10,
        k%2?leaf:0x526341,{rz:(r()-.5)*.17});
    }
  }
}
function callingBank(b,f,r,wet){
  for(let i=0;i<11;i++){
    const x=(i-5)*.84+(r()-.5)*.44,z=r()*.98;
    for(let j=0;j<5;j++){
      const a=j*1.25,h=.33+r()*(wet?.94:.59);
      b.shape(f,'forestLeaf',x+.18*Math.cos(a),h*.26,z+.21*Math.sin(a),.13,h,.065,
        [0x526340,0x677646,0x334e39,0x887243,0x445b3f][j],
        {geometry:shutterTemplates().grass.geometry,ry:a,rz:.26+.8*r()});
    }
    if(i%3===1)b.shape(f,'stoneRough',x,.05,z,.63,.21+r()*.38,.59,0x635f4f,{crown:true,ry:r()*5});
  }
}

function buildCallingDetails(seg,g){
  const plan=callingPlan(seg);
  if(!plan.open&&!plan.haven)return;
  const b=new EnvironmentBatch(),d=seg.trackStart||0;
  const r=environmentRandom(environmentSeed('calling',d,Math.round(seg.startPos.x),Math.round(seg.startPos.z)));
  const wet=plan.district==='drowned'||plan.district==='mire';
  const clearBoth=(s,lat,radius)=>[-1,1].every(side=>wildSiteClear(seg,s,side,lat,radius));
  if(plan.clock&&clearBoth(seg.len*.71,4.64,1))callingStation(b,seg);
  if(plan.gate&&clearBoth(seg.len*.72,5.85,2.1))callingRuin(b,seg,seg.len*.72,false);
  if(plan.haven)callingRuin(b,seg,seg.len*.72,true);
  if(!plan.haven)for(const side of [-1,1]){
    const s=seg.len*(side===plan.side?.28:.52);
    if(d>=810){
      const flora=environmentRandom(environmentSeed('calling-grove',d,side));
      const groveS=seg.len*(side===plan.side?.46:.75);
      if(wildSiteClear(seg,groveS,side,7.65,3.92)&&(!wet||side===plan.side&&flora()<.68)){
        callingGrove(b,urbanFrame(seg,groveS,side,7.65),flora,wet);
      }
      for(const t of [.26,.74]){
        const bankS=seg.len*t;
        if(wildSiteClear(seg,bankS,side,5.31,1.76)){
          callingBank(b,urbanFrame(seg,bankS,side,5.31),flora,wet);
        }
      }
    }
    if(plan.lanterns&&(d<690||side===plan.side)&&wildSiteClear(seg,s,side,4.93,1.14)){
      shutterLantern(b,g,urbanFrame(seg,s,side,4.93));
    }
    if((plan.mark&&side!==plan.side||wet&&(plan.gate||side===plan.side))&&wildSiteClear(seg,seg.len*.21,side,5.45,1.62)){
      const f=urbanFrame(seg,seg.len*.21,side,5.45);
      f.yaw+=side*.72;
      callingMarker(b,f,r,d,wet);
    }
    if(d>=1000&&wildSiteClear(seg,s,side,10,5.9)){
      callingHaze(g,urbanFrame(seg,s,side,10),r);
    }
    if(d>=1250&&wildSiteClear(seg,seg.len*.58,side,5.6,1.91)){
      const f=urbanFrame(seg,seg.len*.58,side,5.6);
      // Roots and broken slabs stay outside the two shoulders.
      for(let i=0;i<6;i++){
        const x=(i-2.5)*.48,z=r()*.7;
        b.shape(f,'stoneRough',x,.06,z,.35+r()*.36,.24+r()*.38,.53,0x464940,{crown:true,rz:r()});
        if(wet||r()<.29){
          const h=.33+r()*1.24;
          b.shape(f,'reed',x,h*.5,z+.29,.042,h,.05,0x62653f);
          b.shape(f,'lightPanel',x,h,z+.29,.083,.15,.092,wet?0x7ee8cb:0xefbc73,{cone:true});
        }
      }
    }
  }
  const root=b.finish(g,'calling-details');root.userData.district=plan.district;
}

// A fixed celestial direction, so a turn reveals a different part of the sky.
// Cloud strata descend and the sun is gradually occulted as the forest floods.
let callingSky;
// Integrate rather than multiplying elapsed time by a changing speed. Pausing
// or toggling reduced motion never causes the cloud layer to jump.
let cloudDrift=0;
function advanceCloudDrift(dt,chapter,reduced){
  const speed=chapter==='act4_finale'?.0028:chapter==='act2_0_freefall'?.0021:.00145;
  cloudDrift+=dt*speed*(reduced?.16:1);
}
function syncCallingSky(show=!usesClassicArt()&&state!=='title'&&supportsCallingArt(curCfg()),distance){
  if(!show){if(callingSky)callingSky.visible=false;return;}
  if(!callingSky){
    const r=environmentRandom(31147),bytes=new Uint8Array(128*128*4);
    for(let i=0;i<bytes.length;i+=4){
      bytes[i]=bytes[i+1]=bytes[i+2]=Math.floor(256*r());bytes[i+3]=255;
    }
    const field=new THREE.DataTexture(bytes,128,128,THREE.RGBAFormat);
    field.wrapS=field.wrapT=THREE.RepeatWrapping;
    field.magFilter=field.minFilter=THREE.LinearFilter;field.needsUpdate=true;
    const mat=new THREE.ShaderMaterial({
      uniforms:{field:{value:field},drift:{value:0},haze:{value:new THREE.Color()},dusk:{value:0},sunset:{value:0},rain:{value:0},afternoon:{value:0},night:{value:0},eclipse:{value:0},coast:{value:0}},
      side:THREE.BackSide,depthWrite:false,toneMapped:false,
      vertexShader:`varying vec3 ray;
        void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec3 ray;
        uniform sampler2D field;
        uniform vec3 haze;
        uniform float drift, dusk, sunset, rain, afternoon, night, eclipse, coast;
        void main(){
          vec3 d=normalize(ray);
          vec2 uv=d.xz*vec2(.039,.076)/(max(0.,d.y)+.27);
          // Separate wind shear for high cloud and the lower shreds. The
          // celestial disc and the atmospheric horizon remain world-fixed.
          vec2 wind=vec2(-1.,.29)*drift;
          vec2 high=uv+wind,low=uv+vec2(-1.61,.12)*drift;
          float n=.52*texture2D(field,high).r+.28*texture2D(field,high*2.09).r+
                  .14*texture2D(field,low*4.21).r+.06*texture2D(field,low*8.74).r;
          vec3 light=mix(vec3(.99,.90,.74),vec3(.25,.37,.37),dusk);
          vec3 dark=mix(vec3(.22,.34,.44),vec3(.026,.04,.074),dusk);
          light=mix(light,vec3(1.,.56,.28),sunset);
          dark=mix(dark,vec3(.22,.14,.22),sunset);
          light=mix(light,vec3(.45,.55,.60),rain);
          dark=mix(dark,vec3(.07,.13,.17),rain);
          float cloud=smoothstep(.22,.78,n+.07*dusk+.10*rain);
          vec3 sky=mix(light,dark,cloud);
          vec3 sun=normalize(vec3(-.34,.32,-1.));
          if(afternoon+coast>0.){
            // Higher sun, blue zenith and separated banks of bright cumulus.
            float h=smoothstep(0.,.75,d.y);
            vec3 blue=mix(vec3(.75,.86,.94),vec3(.14,.45,.75),sqrt(h));
            float mass=smoothstep(.48,.67,n);
            sky=mix(blue,mix(vec3(1.,.985,.93),vec3(.65,.74,.82),smoothstep(.60,.86,n)),mass);
            sun=normalize(mix(vec3(-.24,.68,-1.),vec3(.43,.24,-1.),coast));
            if(coast>0.)sky=mix(sky,vec3(1.,.72,.42),.56*exp(-4.*max(d.y,0.)));
          }
          float radius=length(d-sun);
          float disk=1.-smoothstep(.053,.056,radius);
          float cover=1.-smoothstep(.045,.048,length(d-sun+vec3(.13*(1.-dusk),0.,0.)));
          vec3 glow=mix(vec3(1.,.73,.34),vec3(.42,.95,.81),dusk);
          sky+=glow*(.50*exp(-9.*radius)+disk*(1.-cover))*(1.-.7*cloud)*(1.-rain);
          sky=mix(sky,dark*.48,disk*cover*.93);
          if(night>0.){
            vec3 moon=normalize(vec3(.16,.30,-1.));
            float m=length(d-moon);
            vec3 halo=mix(vec3(.42,.76,.84),vec3(1.,.39,.19),eclipse);
            float edge=1.-smoothstep(.084,.087,m);
            float shadow=1.-smoothstep(.076,.079,length(d-moon+vec3(.19*(1.-eclipse),0.,0.)));
            sky=mix(vec3(.026,.051,.103),halo*.52,smoothstep(.32,.82,n));
            sky+=halo*(.64*exp(-6.*m)+.32*exp(-56.*abs(m-.087)));
            sky=mix(sky,mix(halo*1.38,vec3(.044,.023,.06),shadow),edge);
            sky*=1.-.66*smoothstep(.53,.79,n);
          }
          gl_FragColor=vec4(mix(haze,sky,smoothstep(.0,mix(.225,.085,coast),d.y)),1.);
        }`
    });
    callingSky=new THREE.Mesh(new THREE.SphereGeometry(180,24,12),mat);
    callingSky.name='calling-eclipse';callingSky.renderOrder=-1000;callingSky.frustumCulled=false;
    scene.add(callingSky);protectTrackResources([callingSky,field]);
  }
  callingSky.visible=true;callingSky.position.copy(cam.position);
  const u=callingSky.material.uniforms;
  u.haze.value.copy(scene.fog.color);
  u.drift.value=cloudDrift;
  const d=distance??(curSeg?curSeg.trackStart+segS:dist),id=curCfg().id;
  u.dusk.value=id==='act3_1_calling'?wildSmooth(650,2200,d):0;
  u.afternoon.value=id==='ch2_to_school'?1:0;
  u.coast.value=id==='act2_0_freefall'?1:0;
  u.night.value=id==='act4_finale'?1:0;
  u.eclipse.value=u.night.value?finaleEclipse(d):0;
  u.rain.value=id==='ch3_police_escape'?wildSmooth(1460,2190,d):0;
  u.sunset.value=id==='ch3_police_escape'?1-u.rain.value:0;
}

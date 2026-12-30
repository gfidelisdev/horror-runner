// Cloud Walk campaign art. No input, spawning or collision state.
function flightArtEnabled(){
  return !usesClassicArt() && supportsDreamFlight(curCfg());
}

let flightSky, flightVapor;
function flightSkyState(distance){
  const fade=dreamSmooth(1800,2000,distance);
  const visitor=dreamSmooth(1400,1530,distance)*(1-dreamSmooth(1630,1770,distance));
  return {fade,visitor};
}

// Bake five octaves once. Both the dome and the opaque cloud banks sample
// this seamless field instead of tracing volumes or stacking alpha layers.
function flightNoise(){
  const n=256, bytes=new Uint8Array(n*n*4), random=environmentRandom(19377);
  const grid=Float32Array.from({length:n*n},random);
  const smooth=x=>x*x*(3-2*x);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    let value=0;
    for(let step=16;step>=1;step/=2){
      const a=x-x%step,b=y-y%step,c=(a+step)%n,d=(b+step)%n;
      const u=smooth((x-a)/step),v=smooth((y-b)/step);
      value+=Math.sqrt(step)*((1-v)*lerp(grid[b*n+a],grid[b*n+c],u)+v*lerp(grid[d*n+a],grid[d*n+c],u));
    }
    const k=4*(y*n+x);
    bytes[k]=bytes[k+1]=bytes[k+2]=Math.round(value*22.6);
    bytes[k+3]=255;
  }
  const tex=new THREE.DataTexture(bytes,n,n,THREE.RGBAFormat);
  tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
  tex.magFilter=THREE.LinearFilter;tex.minFilter=THREE.LinearMipMapLinearFilter;
  tex.generateMipmaps=true;tex.needsUpdate=true;
  return tex;
}

function ensureFlightArt(){
  if(flightSky)return;
  const uniforms={
    field:{value:flightNoise()}, storm:{value:0}, clock:{value:0},
    dawn:{value:0}, visitor:{value:0}, mist:{value:new THREE.Color()}
  };
  const dome=new THREE.ShaderMaterial({
    uniforms,side:THREE.BackSide,depthWrite:false,toneMapped:false,
    vertexShader:`varying vec3 ray;
      void main(){
        ray=position;
        vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
        gl_Position=p.xyww;
      }`,
    fragmentShader:`varying vec3 ray;
      uniform sampler2D field;
      uniform float clock,storm,dawn,visitor;
      uniform vec3 mist;
      void main(){
        vec3 d=normalize(ray);
        vec2 uv=d.xz*.19/(.33+abs(d.y))+vec2(clock*.0017,0.);
        float cloud=texture2D(field,uv).r;
        float detail=texture2D(field,uv*2.7-vec2(clock*.004,0.)).r;
        float n=smoothstep(.34,.69,cloud*.73+detail*.27);
        float h=smoothstep(.0,.75,d.y);
        vec3 sky=mix(vec3(1.,.85,.64),vec3(.14,.38,.69),h);
        sky=mix(sky,vec3(.99,.96,.90),n*.84);
        vec3 fire=mix(vec3(.94,.26,.09),vec3(.09,.055,.13),h);
        fire=mix(fire,vec3(.088,.049,.086),n);
        sky=mix(sky,fire,smoothstep(.14,.94,storm));
        float radius=distance(d,normalize(vec3(-.21,.29,-1.)));
        float glow=exp(-6.*radius)+.6*exp(-23.*radius);
        sky+=vec3(1.,.74,.39)*(glow*.57+1.-smoothstep(.057,.060,radius))*(1.-n*.68)*(1.-storm);
        // A bowed head and two vast folded wings, obscured by the storm.
        vec2 q=d.xy-vec2(.28,.27);
        float head=length(q*vec2(1.4,1.))-.083;
        float mantle=abs(q.x)+q.y*.60-.055;
        float wing=abs(q.y-.76*abs(q.x)+.12)+.27*abs(q.x)-.13+.06*detail;
        float shape=min(head,min(max(mantle,q.y+.052),wing));
        sky=mix(sky,vec3(.037,.021,.045),visitor*step(d.z,0.)*(1.-smoothstep(-.01,.01,shape))*(1.-.84*n));
        sky=mix(sky,vec3(.92,.99,1.),dawn*.85);
        gl_FragColor=vec4(mix(mist,sky,smoothstep(-.04,.17,d.y)),1.);
      }`
  });
  flightSky=new THREE.Mesh(new THREE.SphereGeometry(1,32,18),dome);
  flightSky.name='flight-false-dawn';flightSky.frustumCulled=false;
  flightSky.visible=false;flightSky.renderOrder=-999;scene.add(flightSky);
  flightVapor=new THREE.ShaderMaterial({
    uniforms,
    vertexShader:`varying vec3 world;
      varying float light;
      void main(){
        vec4 p=instanceMatrix*vec4(position,1.);
        world=p.xyz;
        light=dot(normalize(position),normalize(vec3(-.36,.82,-.44)))*.5+.5;
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader:`varying vec3 world;
      varying float light;
      uniform float storm,clock,dawn;
      uniform vec3 mist;
      uniform sampler2D field;
      void main(){
        vec2 uv=(world.xz+world.y*vec2(.41,.78))*.036+vec2(clock*.002,0.);
        float n=texture2D(field,uv).r;
        float l=smoothstep(.14,.97,light+.62*(n-.50));
        vec3 pearl=mix(vec3(.39,.51,.70),vec3(1.,.954,.82),l);
        vec3 ash=mix(vec3(.51,.072,.037),vec3(.104,.065,.119),l);
        ash+=vec3(.45,.09,.03)*smoothstep(.53,.73,n)*(1.-l);
        vec3 col=mix(pearl,ash,storm);
        float fog=length(cameraPosition-world)*(.015+.014*storm);
        gl_FragColor=vec4(mix(mist,mix(col,vec3(.88,.95,1.),dawn*.5),exp(-fog*fog)),1.);
      }`
  });
  protectTrackResources([flightSky,flightVapor,uniforms.field.value]);
}
function syncFlightArt(h,distance,time){
  if(!flightArtEnabled()){
    if(flightSky)flightSky.visible=false;
    return;
  }
  ensureFlightArt();
  flightSky.visible=true;
  const u=flightSky.material.uniforms,p=flightSkyState(distance);
  u.mist.value.copy(scene.background);u.clock.value=time;
  u.dawn.value=p.fade;u.visitor.value=p.visitor;u.storm.value=h;
}

// Alternate open vistas with a ruined basilica or a fragment of the ward.
function flightLandmark(seg){
  const index=Math.floor(seg.trackStart/24);
  if(seg.type!=='straight'||index%3===1)return null;
  const sector=dreamProfile('dream_clouds',seg.trackStart+seg.len*.5,2000).sector;
  return {side:index%2?-1:1,sector,ward:sector==='memory'||sector==='intrusion'};
}
function buildFlightLandmark(seg,g){
  const plan=flightLandmark(seg);
  if(!plan)return;
  const {side,sector,ward}=plan,ruin=sector==='fissures'||sector==='intrusion';
  const frame=urbanFrame(seg,seg.len*.5,side,15.8);
  const batch=new EnvironmentBatch(),add=(...args)=>batch.shape(frame,...args);
  const stone=ward?'saltStone':'marble',tint=ruin?0x907979:0xf6e8ce;
  const trim=ward?0x364747:0xb79458,glow=ruin?0xe07143:ward?0xbad9cb:0xffe5a1;
  add(stone,0,-1.3,0,18,1.3,5,tint);
  for(let j=0;j<9;j++)add(stone,-8+j*.73,-4.6+j*.44,3, .76,.5,2.6,tint);
  for(let i=-1;i<=1;i++){
    const x=i*5.6,broken=ruin&&i===side;
    const y=broken?4.6:8.5;
    add(stone,x,y/2-.7,0,.95,y,1.2,tint,{cylinder:!ward});
    for(const level of [-.36,y-.8])add(stone,x,level,0,1.46,.42,1.55,trim);
    if(broken)continue;
    add(stone,x,9.4,0,.94,3.2,.95,tint);
    add(stone,x,13.1,0,1.45,4.3,1.45,trim,{cone:true});
    if(i===1)continue;
    if(ward){
      add(stone,x+2.8,3.9,-.72,5.6,9,.5,tint);
      add('lightPanel',x+2.8,4,-.42,3.45,4.5,.12,glow);
      for(let j=-2;j<=2;j++)add(stone,x+2.8+j*.61,4,-.26,.11,4.6,.12,trim);
      add(stone,x+2.8,4.4,-.26,3.56,.16,.17,trim);
    }
    for(let j=0;j<12;j++){
      const a=(j+.5)*Math.PI/12;
      add(stone,x+2.8+2.8*Math.cos(a),7.67+2.8*Math.sin(a),0,.76,.62,1.03,j===5?trim:tint,{rz:a+Math.PI/2});
    }
    if(!ward){
      add(stone,x+2.8,7.6,0,.1,5.1,.1,trim);
      add(stone,x+2.8,5,0,1.64,2,1.64,trim,{cone:true});
      add('lightPanel',x+2.8,4,0,.47,.53,.47,glow,{cylinder:true});
    }
  }
  batch.finish(g,'flight-'+sector);
}

// Bake rigid parts once per pose joint, sharing the buffers between actors.
const flightParts=new Map();
function flightPart(key,build){
  if(!flightParts.has(key)){
    const batch=new EnvironmentBatch(),frame={origin:new THREE.Vector3(),yaw:0};
    build((...args)=>batch.shape(frame,'marble',...args));
    const data=batch.data.get('marble'),geo=new THREE.BufferGeometry();
    for(const [name,values] of [['position',data.pos],['normal',data.normal],['color',data.color]])
      geo.setAttribute(name,new THREE.Float32BufferAttribute(values,3));
    geo.setIndex(data.indices);
    const mat=new THREE.MeshLambertMaterial({vertexColors:true,emissive:0x151017});
    const mesh=new THREE.Mesh(geo,mat);
    protectTrackResources(mesh);flightParts.set(key,mesh);
  }
  return flightParts.get(key).clone();
}
function flightWing(side,dark){
  const wing=flightPart(dark?'membrane':'feathers',add=>{
    if(dark){
      for(let i=0;i<5;i++){
        const x=.07+i*.105,h=.26+.20*Math.sin(i*.75);
        add(x,.13+i*.045,0,.15,h,.06,0x761d32,{rz:-.26});
        add(x+.06,.12+i*.045,.035,.022,h+.10,.04,0x291a28,{rz:-.26});
      }
    }else{
      for(let i=0;i<7;i++){
        add(.27-i*.017,.27-i*.065,0,.34-i*.019,.062,.048,i%2?0xf5e4b9:0xfffdf1,{foliage:true,rz:.69-i*.12});
      }
    }
  });
  wing.scale.x=side;wing.position.set(.125*side,.095,-.08);
  return wing;
}
function flightActor(g,dark){
  const ivory=0xffefd5,skin=dark?0x842339:ivory,trim=dark?0x281627:0xc59742;
  const body=flightPart(dark?'imp':'robe',add=>{
    add(0,-.09,0,.18,.25,.135,skin,{foliage:true});
    if(!dark)add(0,-.18,0,.48,.54,.42,ivory,{cone:true});
    add(0,-.12,0,.36,.05,.31,trim,{cylinder:true});
    for(const s of [-1,1]){
      add(.19*s,-.03,0,.054,.17,.055,skin,{foliage:true,rz:s*.44});
      add(.085*s,-.36,0,.06,.14,.063,skin,{foliage:true,rz:s*.16});
    }
  });
  const head=flightPart(dark?'horns':'porcelain',add=>{
    add(0,0,0,.18,.205,.17,skin,{foliage:true});
    for(const s of [-1,1]){
      add(s*.067,.01,.155,.036,.024,.018,dark?0xffae45:0x181526,{foliage:true,rz:s*.25});
      if(dark)add(.133*s,.185,0,.11,.25,.12,trim,{cone:true,rz:-s*.35});
      else for(let i=0;i<4;i++)add(s*(.15-.032*i),.083+i*.031,-.04,.069,.065,.13,trim,{foliage:true});
    }
    add(0,-.075,.151,.051,.009,.012,trim);
  });
  head.position.y=.22;
  const wings=[flightWing(-1,dark),flightWing(1,dark)];
  g.add(body,head,...wings);g.userData.wings=wings;g.userData.headGrp=head;
  if(!dark){
    const halo=new THREE.Mesh(new THREE.TorusGeometry(.19,.022,5,18),_mCherubHalo.clone());
    halo.position.y=.28;halo.rotation.x=1.25;head.add(halo);
    g.userData.haloMat=halo.material;
    const hidden=[flightWing(-1,true),flightWing(1,true)];
    for(const w of hidden)w.visible=false;
    g.add(...hidden);g.userData.darkWings=hidden;
  }
  return g;
}
function flightBedTrim(g){
  g.add(flightPart('rails',add=>{
    for(const s of [-1,1]){
      add(0,.44,.64*s,2.54,.052,.05,0x626266);
      for(let j=-3;j<=3;j++)add(j*.37,.27,.64*s,.034,.34,.038,0x555357);
      add(.57*s,.38,0,.13,.048,1.18,0x754428);
    }
    add(-.87,.42,0,.34,.094,.46,0xebe4d2,{foliage:true});
  }));
}
function flightWardTrim(g,z){
  const block=flightPart('ward',add=>{
    for(const s of [-1,1]){
      add(s*3.96,1.3,-12,.13,.16,24,0x426461);
      for(let i=0;i<4;i++){
        const at=-3-i*6;
        add(s*3.99,3.4,at,.12,3,2.7,0x739492);
        for(let j=-2;j<=2;j++)add(s*3.88,3.4,at+j*.49,.11,3.15,.08,0x182a2b);
        add(s*3.93,4.95,at,.2,.18,3,0xa5a092);
      }
    }
  });
  block.position.z=z;g.add(block);
}

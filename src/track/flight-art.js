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
    g07Rim:{value:1}, dawn:{value:0}, visitor:{value:0}, mist:{value:new THREE.Color()}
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
      uniform float clock,storm,dawn,visitor,g07Rim;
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
        // Silver lining in the existing density transition, facing dawn.
        float cloudEdge=smoothstep(.10,.36,n)*(1.-smoothstep(.65,.94,n));
        sky+=g07Rim*cloudEdge*glow*mix(vec3(.21,.14,.07),vec3(.11,.035,.022),storm);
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
      varying float light, rim;
      void main(){
        vec4 p=instanceMatrix*vec4(position,1.);
        world=p.xyz;
        vec3 N=normalize(mat3(instanceMatrix)*position);
        light=dot(N,normalize(vec3(-.36,.82,-.44)))*.5+.5;
        rim=pow(max(0.,1.-abs(dot(N,normalize(cameraPosition-world)))),2.)*smoothstep(.34,.84,light);
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader:`varying vec3 world;
      varying float light, rim;
      uniform float storm,clock,dawn,g07Rim;
      uniform vec3 mist;
      uniform sampler2D field;
      void main(){
        vec2 uv=(world.xz+world.y*vec2(.41,.78))*.036+vec2(clock*.002,0.);
        float n=texture2D(field,uv).r;
        float ridges=texture2D(field,uv*3.23+vec2(0.,clock*.003)).r;
        float l=smoothstep(.14,.97,light+.78*(n-.50)+.37*(ridges-.5));
        vec3 pearl=mix(vec3(.39,.51,.70),vec3(1.,.954,.82),l);
        vec3 ash=mix(vec3(.51,.072,.037),vec3(.104,.065,.119),l);
        ash+=vec3(.45,.09,.03)*smoothstep(.53,.73,n)*(1.-l);
        vec3 col=mix(pearl,ash,storm);
        col+=vec3(.22,.14,.085)*smoothstep(.55,.76,n)*smoothstep(.41,.73,ridges);
        col+=g07Rim*rim*mix(vec3(.20,.17,.11),vec3(.23,.06,.035),storm)*(.52+.48*n)*(1.-.55*dawn);
        float fog=length(cameraPosition-world)*(.015+.014*storm);
        gl_FragColor=vec4(mix(mist,mix(col,vec3(.88,.95,1.),dawn*.5),exp(-fog*fog)),1.);
      }`
  });
  protectTrackResources([flightSky,flightVapor,uniforms.field.value]);
}
function flightContrast(storm,boost){
  return dreamSmooth(.52,.92,storm)*(boost?1.28:1);
}
const flightRelief={value:0};

function syncFlightArt(h,distance,time){
  if(!flightArtEnabled()){
    flightRelief.value=0;
    if(flightSky)flightSky.visible=false;
    return;
  }
  flightRelief.value=flightContrast(h,highContrast);
  ensureFlightArt();
  flightSky.visible=true;
  const u=flightSky.material.uniforms,p=flightSkyState(distance);
  u.mist.value.copy(scene.background);u.clock.value=time;
  u.dawn.value=p.fade*(1-dreamSmooth(.2,.52,h));u.visitor.value=Math.max(p.visitor*.35,dreamSmooth(.72,.98,h));u.storm.value=h;
}

// The nearest stonework is outboard of x=7.3. Spans and ornaments
// cross the route only above 10 m. Keep the inside of a bend open.
function flightPassagePlan(seg){
  if(!['straight','curve','hill'].includes(seg.type))return null;
  const d=seg.trackStart, i=Math.floor(d/24);
  const sector=dreamProfile('dream_clouds',d+seg.len*.5,2000).sector;
  const bend=seg.type==='curve';
  const side=bend?Math.sign(Math.sin(seg.endYaw-seg.startYaw))||1:(i%2?1:-1);
  const ward=sector==='memory',red=sector==='intrusion',broken=sector==='fissures';
  return {sector,side,ward,red,broken,i,span:!bend && (i%3===1||sector==='false-dawn')};
}

function flightRose(add,x,y,z,r,trim,glow){
  for(let i=0;i<24;i++){
    const a=i*Math.PI/12,s=Math.sin(a),c=Math.cos(a);
    add('stone',x+c*r,y+s*r,z,.27*r,.105*r,.24,trim,{rz:a+Math.PI/2});
    if(i%2)continue;
    add('lit',x+c*r*.55,y+s*r*.55,z,.63*r,.046*r,.15,glow,{rz:a});
    add('stone',x+c*r*.83,y+s*r*.83,z+.14,.29*r,.11*r,.14,trim,{rz:a});
  }
  add('lit',x,y,z,r*.36,r*.36,.28,glow,{cylinder:true,rx:Math.PI/2});
}

// Frame the sun with a rose window, then turn the same span into an
// illuminated hospital gallery. After the rupture only ribs remain.
function flightSpan(add,p,stone,trim,glow){
  if(p.ward){
    add('stone',0,13.1,0,18.2,4.7,3,stone);
    for(const y of [10.7,15.5])add('stone',0,y,0,19,.38,3.7,trim);
    for(let j=-5;j<=5;j++){
      const x=j*1.54;
      add('lit',x,13.1,1.53,1.16,2.74,.13,j%3?glow:0x314346);
      add('stone',x,13.1,1.66,.083,2.8,.13,trim);
      add('stone',x,13.68,1.66,1.21,.09,.13,trim);
    }
    for(let j=-2;j<=2;j++)add('lit',3*j,10.42,0,1.93,.14,.64,glow);
    return;
  }
  for(const s of [-1,1]){
    const stop=p.red?6:p.broken&&s===1?5:10;
    for(let j=0;j<stop;j++){
      const a=(j+.5)*Math.PI/20,x=s*8.7*Math.cos(a),y=9.1+8.7*Math.sin(a);
      add('stone',x,y,0,1.41,1.09,1.8,stone,{rz:Math.PI/2+s*a});
      add('lit',x,y,.93,1.28,.092,.10,glow,{rz:Math.PI/2+s*a});
      if(p.red)add('stone',x*1.16,y+.55,.2,.82,3.55,1,trim,{cone:true,rz:-s*(1.12-a)});
    }
  }
  if(!p.broken&&!p.red){
    flightRose(add,0,14.05,0,3,trim,glow);
    for(const s of [-1,1])for(let i=0;i<6;i++)
      add('stone',s*(3.18+i*.62),13.5-i*.28,.12,2.14-i*.13,.28,.42,stone,{rz:s*.56});
  }
}

function buildFlightLandmark(seg,g){
  const p=flightPassagePlan(seg);
  if(!p)return;
  const b=new EnvironmentBatch(),rand=environmentRandom(environmentSeed('choir',seg.trackStart));
  const stone=p.red?0x584350:p.ward?0x84928a:p.broken?0xb6a497:0xffedcc;
  const trim=p.red?0x281c29:p.ward?0x263640:0x926332;
  const glow=p.red?0xff5424:p.ward?0xbef3e8:p.sector==='false-dawn'?0xf4ffff:0xffd878;
  const paint=f=>(key,...args)=>{
    const material=args[6]===trim?(p.ward||p.red?'rustedMetal':'metal'):p.ward?'saltStone':p.red?'stoneRough':'marble';
    b.shape(f,key==='lit'?'lightPanel':material,...args);
  };
  const front=paint(urbanFrameAt(seg.sample(seg.len*.52)));
  if(p.span)flightSpan(front,p,stone,trim,glow);
  for(const side of p.span?[-1,1]:[p.side]){
    const x=side*(p.span?8.7:10.2),h=p.span?10:8+rand()*9;
    // Paired buttresses and vertical gold seams remain legible against mist.
    front('stone',x,h*.5-2,0,1.92,h+4,2.7,stone);
    for(const dx of [-.8,.8])front('stone',x+dx,h*.5-1,1.35,.32,h+2,.42,trim);
    for(const y of [.1,h*.63,h-.45,h])front('stone',x,y,0,2.64,.34,3.32,trim);
    front('lit',x,4.5,1.39,.34,6,.12,glow);
    if(!p.ward){
      front('stone',x,h+3.2,0,2.38,6.4,2.38,trim,{cone:true});
      front('lit',x,h+6.24,0,.16,1.9,.16,glow);
    }
    if(p.red){
      for(let j=0;j<5;j++){
        const a=.3*j;
        front('stone',x+side*(.8+j*.85),3+j*1.78,0,.84,4.6-j*.39,.9,stone,{cone:true,rz:-side*(.23+a*.52)});
        front('lit',x+side*(.8+j*.85),3+j*1.78,.52,.16,2.7,.18,glow,{rz:-side*(.23+a*.52)});
      }
    }
  }
  const f=paint(urbanFrame(seg,seg.len*.5,p.side,13.5));
  if(p.ward||p.sector==='false-dawn'){
    // Inverted upper story, grated windows and a split pipe.
    f('stone',0,6,-.5,16,16,3,stone);
    for(const y of [1,6.5,12,14])f('stone',0,y,1.1,16.6,.38,.8,trim);
    for(let i=-2;i<=2;i++)for(const y of [3.7,9.2]){
      const x=i*3.1;
      f('lit',x,y,1.08,2.12,3.5,.15,rand()<.32?0x233642:glow);
      for(const dx of [-.55,0,.55])f('stone',x+dx,y,1.26,.092,3.65,.22,trim);
      f('stone',x,y+.61,1.28,2.21,.12,.19,trim);
    }
    for(const x of [-7.6,7.6])f('stone',x,6,1.65,.33,20,.33,trim,{cylinder:true});
  }else if(!p.span){
    // Terraces with steep staircases, tapering cypresses and hanging shards.
    f('stone',0,1,0,15,1.2,5.5,stone);
    for(let j=0;j<12;j++){
      const x=(j-6)*1.12;
      f('stone',x,1.6+j*.42,2.7,1.16,.44,2.4,stone,{rz:p.broken?rand()*.24:0});
      const drop=rand()*7+1.2;
      f('stone',x,.5-drop*.5,.9,.87,drop,1.35,trim,{cone:true,rz:Math.PI});
    }
    for(let i=-2;i<=2;i++){
      const h=4+rand()*8;
      f('stone',i*2.86,1.5+h*.5,0,1.88,h,1.98,p.red?0x30172c:0x304c49,{cone:true});
      f('lit',i*2.86,1.08,2.82,1.38,.12,.11,glow);
    }
    if(p.broken||p.red)flightRose(f,0,9,1.82,4.4,trim,glow);
  }
  return finishFlightStone(b,g,'flight-passage-'+p.sector);
}

// Bake rigid parts once per pose joint, sharing the buffers between actors.
// Shared by the moving obstacle batches only. A cool reflected edge and
// pale metalwork remain readable against the red cloud bank in grayscale.
// Apply before fog so distant hazards still recede into the storm.
function flightHazardShader(shader){
  shader.uniforms.relief=flightRelief;
  shader.vertexShader='varying float edgeLight;\n'+shader.vertexShader.replace('#include <project_vertex>',`
    #include <project_vertex>
    float grazing=1.-abs(dot(normalize(transformedNormal),normalize(mvPosition.xyz)));
    edgeLight=grazing*grazing;
  `);
  shader.fragmentShader='uniform float relief; varying float edgeLight;\n'+shader.fragmentShader.replace('#include <fog_fragment>',`
    float metal=smoothstep(.09,.72,dot(diffuseColor.rgb,vec3(.3,.59,.11)));
    gl_FragColor.rgb+=relief*(vec3(.22,.32,.36)*metal+vec3(.12,.18,.20)*edgeLight);
    #include <fog_fragment>
  `);
}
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
    if(!['feathers','robe','porcelain'].includes(key))mat.onBeforeCompile=flightHazardShader;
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
// Reuse the same two colored meshes for the entire moving swarm.
function medicationSwarm(){
  const capsule=flightPart('capsule',add=>{
    for(const s of [-1,1]){
      const color=s>0?0xff243b:0xfff9d4;
      add(0,s*.104,0,.254,.21,.254,color,{cylinder:true});
      add(0,s*.209,0,.127,.127,.127,color,{foliage:true});
    }
    add(0,0,0,.261,.019,.261,0xffcb74,{cylinder:true});
  });
  const syringe=flightPart('syringe',add=>{
    add(0,0,0,.177,.58,.177,0x4accb7,{cylinder:true});
    for(const y of [-.3,.3])add(0,y,0,.225,.071,.225,0xad7131,{cylinder:true});
    add(0,-.48,0,.023,.32,.023,0xe1ece0);
    add(0,.39,0,.062,.22,.062,0x5b4234);
    add(0,.49,0,.31,.052,.16,0xffead0);
    for(let i=0;i<4;i++)add(0,-.18+i*.1,.089,.12,.023,.018,0x152c38);
  });
  const g=new THREE.Group(),dummy=new THREE.Object3D();
  const pills=new THREE.InstancedMesh(capsule.geometry,capsule.material,22);
  const needles=new THREE.InstancedMesh(syringe.geometry,syringe.material,5);
  for(const m of [pills,needles]){
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.frustumCulled=false;
    g.add(m);
  }
  // A soft, layered vapor boundary sized from the same bounds as collision.
  const {hw,halfHeight,hd}=FLIGHT_MED;
  const material=new THREE.MeshBasicMaterial({map:makeDreamMistTexture(),color:0x73ffcb,
    transparent:true,opacity:.73,depthWrite:false,side:THREE.DoubleSide});
  const sheet=new THREE.PlaneGeometry(hw*2.55,halfHeight*2.65);
  for(const z of [-hd*.75,0,hd*.75]){
    const veil=new THREE.Mesh(sheet,material);
    veil.position.z=z;g.add(veil);
  }
  let age=0;
  function animate(dt){
    age+=dt;
    for(const m of [pills,needles]){
      for(let i=0;i<m.count;i++){
        const a=i*2.39996+age*(m===pills?1.15:-.83);
        const r=m===needles?.69:i%4===0?.4:.91;
        dummy.position.set((hw-.16)*Math.cos(a)*r,(halfHeight-.1)*Math.sin(a)*r,
          (hd-.38)*Math.sin(i*1.73+age*.98));
        dummy.rotation.set(a*.79,age+i,a+age*.6);
        dummy.updateMatrix();m.setMatrixAt(i,dummy.matrix);
      }
      m.instanceMatrix.needsUpdate=true;
    }
  }
  animate(0);
  return {g,animate};
}

// Ribbed bronze shell and a suspended iron crown around the moving clapper.
function flightBell(){
  return flightPart('bell',add=>{
    for(let i=0;i<9;i++){
      const w=.85+.7*Math.pow(i/8,3);
      add(0,.82-i*.135,0,w,.145,w,i===1||i===7?0xe0b057:0x976031,{cylinder:true});
    }
    for(let j=0;j<12;j++){
      const a=j*Math.PI/6;
      add(.49*Math.cos(a),.15,.49*Math.sin(a),.082,.25,.084,0xffce6a,{rz:.4});
    }
    add(0,.97,0,.34,.32,.34,0x422e21,{cylinder:true});
  });
}
function flightSeal(){
  return flightPart('seal',add=>{
    // Brass feathers surrounding a closed, sun-shaped reliquary.
    for(const s of [-1,1]){
      for(let i=0;i<7;i++){
        add(s*(1.26-i*.056),.82-i*.26,0,1.64-i*.09,.235,.31,i%2?0xe2b970:0xffe6ba,{rz:s*(.48-i*.135)});
        add(s*(1.30-i*.056),.82-i*.26,.17,1.41-i*.09,.034,.052,0x8e4d23,{rz:s*(.48-i*.135)});
      }
    }
    add(0,0,0,1.86,1.97,.44,0x462939,{cylinder:true,rx:Math.PI/2});
    for(let i=0;i<24;i++){
      const a=i*Math.PI/12;
      add(.96*Math.cos(a),.96*Math.sin(a),.27,i%2?.24:.55,.103,.12,0xeaa74c,{rz:a});
    }
    add(0,0,.34,.72,.36,.13,0xf3da99,{foliage:true});
    add(0,0,.45,.22,.31,.13,0x8f1519,{foliage:true});
    add(0,0,.55,.065,.29,.05,0x1f1224,{foliage:true});
  });
}
function flightCell(){
  return flightPart('cell',add=>{
    // Floating isolation cell, deep recess and long hands behind the bars.
    add(0,0,-.25,3.9,2.46,.36,0x3b383b);
    for(const s of [-1,1]){
      add(1.61*s,0,.03,.71,2.47,.56,0x908671);
      add(0,s*1.13,.04,4.06,.29,.67,0x675244);
      add(1.59*s,.77,.36,.35,.14,.09,0xff9f52);
      add(s*.68,-.23,.11,.19,1.17,.19,0xcdb396,{rz:-s*.42});
      for(let i=0;i<4;i++)add(s*(.77+i*.09),.45,.3,.058,.36-i*.035,.11,0xffdab1,{rz:-s*.14});
    }
    add(0,.28,.01,.39,.54,.22,0x18151f,{foliage:true});
    add(0,-.59,.02,.79,.6,.21,0x161520,{foliage:true});
    for(const s of [-1,1])add(.133*s,.33,.21,.12,.055,.05,0xff4513);
    for(let j=-3;j<=3;j++)add(j*.39,0,.26,.064,2.1,.09,0x82796a);
  });
}
function flightRestraint(vertical){
  const mesh=flightPart(vertical?'cuff-short':'cuff-long',add=>{
    const len=vertical?4.4:6.4;
    add(0,0,0,len,.31,.14,0x73371e);
    for(const s of [-1,1])add(0,s*.13,.08,len,.031,.034,0xd69558);
    for(let x=-1.8;x<=1.81;x+=.3)add(x,0,.088,.09,.09,.043,0x170f18,{cylinder:true,rx:Math.PI/2});
    for(const x of [-1.5,0,1.5])for(const s of [-1,1]){
      add(x,s*.21,.12,.59,.073,.16,0xdaa65f);
      add(x+s*.27,0,.12,.081,.43,.16,0xf8ce86);
    }
  });
  if(vertical)mesh.rotation.z=Math.PI/2;
  return mesh;
}
function flightIris(){
  return flightPart('iris',add=>{
    for(let i=0;i<16;i++){
      const a=i*Math.PI/8;
      add(.98*Math.cos(a),.98*Math.sin(a),.04,.83,.16,.14,i%2?0xd8502a:0x63203c,{rz:a+1.11});
    }
    add(0,0,.09,.59,.59,.12,0xe99f39,{foliage:true});
    add(0,0,.18,.125,.54,.07,0x181020,{foliage:true});
  });
}

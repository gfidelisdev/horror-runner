// G01: presentation-only weathering for ordinary straight segments of The Bullies.
// Mask data is generated once. Materials and masks are shared across these
// segments, while the geometry (including its local facade data) is track-owned.
function alleyMaterialsEligible(cfg,seg,story) {
  return !!(story&&cfg?.id==='ch1_alley'&&cfg.biome==='alley'&&!cfg.editorLevel&&
    !cfg.customMapUrl&&!cfg.graphMap&&!cfg.freeRoam&&seg?.type==='straight'&&
    !seg.special&&!seg.isBranchStart&&seg.len>=20&&(seg.lanes||3)===3);
}

function alleyMaskNoise(seed,cols,rows) {
  const rnd=environmentRandom(seed),grid=Float32Array.from({length:cols*rows},rnd);
  const at=(x,y)=>grid[((y%rows+rows)%rows)*cols+(x%cols+cols)%cols];
  return (u,v)=>{
    const x=u*cols,y=v*rows,i=Math.floor(x),j=Math.floor(y);
    let a=x-i,b=y-j;a=a*a*(3-2*a);b=b*b*(3-2*b);
    return (at(i,j)*(1-a)+at(i+1,j)*a)*(1-b)+(at(i,j+1)*(1-a)+at(i+1,j+1)*a)*b;
  };
}
function alleySmooth(a,b,x) {
  const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);
}

// R = patch/dirt tone, G = moisture, B = tar seams. The longitudinal axis
// wraps periodically; the mask covers 113 physical metres, independent of the
// segment boundaries. Fine mineral aggregate is still provided by the base map.
const ALLEY_ROAD_REPEAT=113;
function alleyRoadMask(width=256,height=1024) {
  const rnd=environmentRandom(environmentSeed('g01-road-v2'));
  const coarse=alleyMaskNoise(environmentSeed('g01-road-cloud'),7,49);
  const fine=alleyMaskNoise(environmentSeed('g01-road-edge'),39,263);
  const patches=Array.from({length:41},(_,i)=>({
    x:(rnd()-.5)*4.8,y:(i+rnd()*.8)*ALLEY_ROAD_REPEAT/41,
    w:.38+rnd()*1.25,h:.65+rnd()*2.3,tone:.22+rnd()*.66,angle:(rnd()-.5)*.22
  }));
  const data=new Uint8Array(width*height*4);
  for(let j=0;j<height;j++){
    const v=(j+.5)/height,y=v*ALLEY_ROAD_REPEAT;
    const near=patches.map(p=>({p,dy:((y-p.y+ALLEY_ROAD_REPEAT*1.5)%ALLEY_ROAD_REPEAT)-ALLEY_ROAD_REPEAT*.5})).filter(({p,dy})=>Math.abs(dy)<=p.h+1);
    for(let i=0;i<width;i++){
    const u=(i+.5)/width,x=(u-.5)*6.4;
    const cloud=coarse(u,v),grain=fine(u,v),edge=alleySmooth(1.3,2.75,Math.abs(x));
    let tone=.13+.24*cloud,tar=0;
    for(const {p,dy} of near){
      const dx=x-p.x;
      if(Math.abs(dx)>p.w+1)continue;
      const a=dx+p.angle*dy,b=dy-p.angle*dx;
      const distance=Math.max(Math.abs(a)/p.w,Math.abs(b)/p.h)+(grain-.5)*.22+(cloud-.5)*.15;
      const patch=1-alleySmooth(.91,1.04,distance);
      tone=Math.max(tone,patch*p.tone);
      tar=Math.max(tar,1-alleySmooth(.025,.075,Math.abs(distance-1)));
    }
    // Asymmetric wet islands track the gutter, not the centre line. No bright
    // artificial lane markings. The periodic cloud field softens the edges.
    const wet=alleySmooth(.42,.81,cloud*.73+grain*.16+edge*.31)*(.15+.85*edge);
    const drain=edge*alleySmooth(.48,.86,cloud);
    const k=4*(j*width+i);
    data[k]=Math.round(255*Math.min(1,tone+drain*.20));
    data[k+1]=Math.round(255*wet);
    data[k+2]=Math.round(255*tar);
    data[k+3]=255;
    }
  }
  return data;
}

// An independent vertical mineral/stain pattern; no borrowed photo assets.
// R = porous plaster, G = runoff breakup, B = chipped surface.
function alleyFacadeMask(width=256,height=256) {
  const cloud=alleyMaskNoise(environmentSeed('g01-wall-cloud'),9,11);
  const streak=alleyMaskNoise(environmentSeed('g01-wall-streak'),49,7);
  const grain=alleyMaskNoise(environmentSeed('g01-wall-grain'),83,93);
  const data=new Uint8Array(width*height*4);
  for(let j=0;j<height;j++)for(let i=0;i<width;i++){
    const u=(i+.5)/width,v=(j+.5)/height,c=cloud(u,v),s=streak(u,v),g=grain(u,v);
    const k=4*(j*width+i);
    data[k]=Math.round(255*(c*.76+g*.24));
    data[k+1]=Math.round(255*(s*.82+g*.18));
    data[k+2]=Math.round(255*alleySmooth(.48,.78,c*.75+g*.25));
    data[k+3]=255;
  }
  return data;
}

const alleyMaterials=new Map();
let alleyRoadWearTexture=null,alleyFacadeWearTexture=null;
function alleyMaskTexture(data,w,h){
  const tx=new THREE.DataTexture(data,w,h,THREE.RGBAFormat);
  tx.wrapS=tx.wrapT=THREE.RepeatWrapping;
  tx.magFilter=THREE.LinearFilter;tx.minFilter=THREE.LinearMipmapLinearFilter;
  tx.generateMipmaps=true;tx.anisotropy=2;tx.needsUpdate=true;
  protectTrackResources(tx);return tx;
}
function alleyMaterial(base,kind){
  const key=kind+':'+base.uuid;
  if(alleyMaterials.has(key))return alleyMaterials.get(key);
  const m=base.clone();
  m.name='g01-'+kind;
  if(kind==='contact'){
    m.opacity=Math.min(1,base.opacity*1.23);
  }else if(kind==='road'||kind==='walk'){
    alleyRoadWearTexture ||= alleyMaskTexture(alleyRoadMask(),256,1024);
    m.customProgramCacheKey=()=>'g01-road-v2-'+kind;
    m.onBeforeCompile=shader=>{
      shader.uniforms.g01Wear={value:alleyRoadWearTexture};
      shader.fragmentShader='uniform sampler2D g01Wear;\n'+shader.fragmentShader
        .replace('#include <map_fragment>',`#include <map_fragment>
          vec2 g01Coord=vec2(vUv.x * ${kind==='road'?'4.0':'2.4'} / 6.4 + .5,vUv.y * ${kind==='road'?'4.0':'2.4'} / ${ALLEY_ROAD_REPEAT.toFixed(1)});
          vec3 g01Mask=texture2D(g01Wear,g01Coord).rgb;
          float g01Wet=g01Mask.g * ${kind==='road'?'1.0':'.47'};
          diffuseColor.rgb *= mix(vec3(1.08,1.05,1.01),vec3(.52,.56,.57),g01Mask.r*.88);
          diffuseColor.rgb *= mix(vec3(1.0),vec3(.56,.69,.74),g01Wet);
          diffuseColor.rgb *= 1.0-g01Mask.b*${kind==='road'?'.37':'.12'};
        `)
        .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
          roughnessFactor=mix(roughnessFactor,.38,g01Wet);
        `)
        .replace('#include <lights_physical_fragment>',`
          // A subdued sky reflection at grazing angles. The actual specular
          // response still comes from the existing scene lights and roughness.
          float g01Angle=1.0-clamp(dot(normal,normalize(vViewPosition)),0.0,1.0);
          float g01Grazing=g01Angle*g01Angle*g01Angle;
          diffuseColor.rgb += vec3(.050,.066,.073)*g01Wet*g01Grazing;
          #include <lights_physical_fragment>
        `);
    };
  }else{
    alleyFacadeWearTexture ||= alleyMaskTexture(alleyFacadeMask(),256,256);
    m.customProgramCacheKey=()=>'g01-facade-v2-'+kind;
    m.onBeforeCompile=shader=>{
      shader.uniforms.g01Wear={value:alleyFacadeWearTexture};
      shader.vertexShader='attribute vec4 alleyFace; varying vec4 vG01Face; varying vec3 vG01Position;\n'+shader.vertexShader
        .replace('#include <project_vertex>',`#include <project_vertex>
          vG01Face=alleyFace;
          vG01Position=(modelMatrix*vec4(transformed,1.0)).xyz;
        `);
      shader.fragmentShader=`
        uniform sampler2D g01Wear; varying vec4 vG01Face; varying vec3 vG01Position;
        float g01Drip(float x,float y,float cx,float sill,float width,float length){
          float below=sill-y;
          return (1.0-smoothstep(width*.30,width,abs(x-cx)))*
            smoothstep(-.035,.06,below)*(1.0-smoothstep(length*.23,length,below));
        }
      `+shader.fragmentShader
        .replace('#include <map_fragment>',`#include <map_fragment>
          float g01Axis=vG01Position.x+vG01Position.z*.83;
          vec3 g01Mask=texture2D(g01Wear,vec2(g01Axis*.115,vG01Face.y*.19)).rgb;
          float g01Base=(1.0-smoothstep(.09,.96,vG01Face.y))*smoothstep(.18,.75,g01Mask.r);
          float g01Streak=0.0;
          if(vG01Face.w>.5){
            float x=vG01Face.x,y=vG01Face.y,h=vG01Face.z,profile=vG01Face.w;
            // Existing drainage pipe at x=.44, roof edge, and actual sills.
            g01Streak=g01Drip(x,y,.44,h,.095,h);
            g01Streak=max(g01Streak,(1.0-smoothstep(.03,.75,h-y))*g01Mask.g*.60);
            if(profile<1.5){
              g01Streak=max(g01Streak,g01Drip(x,y,.19,.935,.10,.78));
              if(h>4.7)g01Streak=max(g01Streak,max(g01Drip(x,y,-.26,h-1.80,.085,1.32),g01Drip(x,y,.26,h-1.80,.085,1.32)));
            }else{
              if(profile<2.5)g01Streak=max(g01Streak,g01Drip(x,y,-.17,.62,.21,.55));
              if(profile>3.5)g01Streak=max(g01Streak,max(g01Drip(x,y,-.33,1.045,.09,.88),g01Drip(x,y,.33,1.045,.09,.88)));
              if(h>4.8)g01Streak=max(g01Streak,max(g01Drip(x,y,-.29,h-2.165,.095,1.42),g01Drip(x,y,.29,h-2.165,.095,1.42)));
            }
          }
          g01Streak*=.27+.73*g01Mask.g;
          diffuseColor.rgb *= .80+.32*g01Mask.r;
          diffuseColor.rgb *= mix(vec3(1.0),vec3(.48,.51,.43),g01Streak*.88);
          diffuseColor.rgb *= mix(vec3(1.0),vec3(.43,.56,.35),g01Base*.83);
          ${kind==='plaster'?`
          // Discontinuous exposed masonry beneath flaking render. The
          // irregular mask controls both the material and its chipped rim.
          float g01Flake=smoothstep(.62,.85,g01Mask.b)*(.38+.62*max(g01Base,g01Streak));
          float g01Row=floor(vG01Face.y/.19);
          vec2 g01Brick=fract(vec2(g01Axis/.39+mod(g01Row,2.0)*.5,vG01Face.y/.19));
          float g01Mortar=step(.09,g01Brick.x)*step(.14,g01Brick.y);
          vec3 g01Exposed=mix(vec3(.20,.18,.15),vec3(.40,.26,.19),g01Mortar);
          diffuseColor.rgb=mix(diffuseColor.rgb,g01Exposed*diffuseColor.rgb*2.0,g01Flake*.82);
          `:''}
        `)
        .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
          roughnessFactor=mix(roughnessFactor,.50,max(g01Streak*.7,g01Base*.45));
        `);
    };
  }
  protectTrackResources(m);
  alleyMaterials.set(key,m);return m;
}

function applyAlleyMaterial(mesh,kind) {
  const base=mesh.material;
  mesh.userData.g01BaseMaterial=base;
  mesh.userData.g01Material=alleyMaterial(base,kind);
  mesh.material=mesh.userData.g01Material;
}

// Internal comparison hook. Restores the original palette on existing meshes
// without rebuilding segments, resampling RNG, changing camera, or ticking gameplay.
function setAlleyMaterialComparison(root,enabled) {
  root.traverse(mesh=>{
    if(!mesh.userData.g01Material)return;
    mesh.material=enabled?mesh.userData.g01Material:mesh.userData.g01BaseMaterial;
    if(mesh.userData.g01ShadowCount!==undefined)
      mesh.geometry.setDrawRange(0,enabled?mesh.geometry.index.count:mesh.userData.g01ShadowCount);
  });
}


// Add support shadows only after the encounter planner has removed rejected
// crates. Extend the existing contact batch; no new mesh/collider/draw call.
function appendAlleyCrateContacts(seg,obstacles){
  const mesh=seg.group.getObjectByName('urban-contact-shadows');
  if(!mesh?.userData.g01Material)return;
  const crates=obstacles.filter(o=>o.seg===seg&&o.m.userData.g01Crate&&!o._removed);
  if(!crates.length)return;
  const geo=mesh.geometry,pos=Array.from(geo.attributes.position.array),uv=Array.from(geo.attributes.uv.array),idx=Array.from(geo.index.array);
  for(const o of crates){
    const f=urbanFrame(seg,o.s,o.x<0?-1:1,Math.abs(o.x)),off=pos.length/3;
    for(const [x,z,u,v] of [[-1,-1,0,0],[-1,1,0,1],[1,-1,1,0],[1,1,1,1]]){
      const point=urbanLocalPoint(f,x*.74,.038,z*1.03);
      pos.push(point.x,point.y,point.z);uv.push(u,v);
    }
    idx.push(off,off+1,off+2,off+1,off+3,off+2);
  }
  // The geometry object is already tracked by the segment owner. Dispose
  // unused GPU buffers (if any) before replacing its attributes in place.
  geo.dispose();geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geo.setIndex(idx);
  geo.setDrawRange(0,idx.length);geo.computeBoundingSphere();
}

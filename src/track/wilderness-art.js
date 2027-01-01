// Presentation only. All offsets are sampled from existing track frames.
function useWildArt(cfg) {
  return supportsWildernessEnvironment(cfg) && !usesClassicArt();
}
const wildModels = new Map();
function wildModel(name) {
  if (!wildModels.has(name)) {
    const url='assets/wilderness/'+name+'.glb';
    wildModels.set(name,new Promise(resolve=>{
      new THREE.GLTFLoader().load(url,({scene:model})=>{
        if(name.startsWith('wooden_')){
          const wood=getUrbanPalette().plank.clone();
          wood.vertexColors=false;
          wood.color.setHex(0x836147);
          model.traverse(o=>{if(o.isMesh){o.material.dispose();o.material=wood;}});
        }
        protectTrackResources(model);
        resolve(model);
      },undefined,err=>{console.warn('Scenery omitted',url,err);resolve(null);});
    }));
  }
  return wildModels.get(name);
}
function wildPlace(art,frame,name,x,y,z,scale,turn=0,tilt=0){
  const epoch=trackEpoch;
  wildModel(name).then(model=>{
    if(!model || epoch!==trackEpoch || art.seg.deadStub)return;
    const obj=model.clone();
    obj.name='wild-'+name;
    obj.position.copy(urbanLocalPoint(frame,x,y,z));
    obj.scale.setScalar(scale);
    obj.rotation.set(0,frame.yaw+turn,tilt,'YXZ');
    art.detail.add(obj);
  });
}

// Eight tiles with padding for mipmaps. Draw once, share across all biomes.
function wildAtlas(){
  const canvas=document.createElement('canvas');
  canvas.width=1024;canvas.height=512;
  const c=canvas.getContext('2d'),r=environmentRandom(19375);
  function line(x,y,X,Y,w,shade){
    c.strokeStyle='rgb('+[shade,shade,shade].join(',')+')';
    c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke();
  }
  function leaf(x,y,a,l,w,v){
    c.fillStyle='rgb('+[v,v,v].join(',')+')';
    c.beginPath();c.ellipse(x,y,w,l,a,0,Math.PI*2);c.fill();
  }
  for(let tile=0;tile<8;tile++){
    c.save();c.translate(tile%4*256,tile<4?0:256);
    c.beginPath();c.rect(4,4,248,248);c.clip();
    if(tile===0){ // broadleaf sprays
      function fork(x,y,a,l,n){
        const X=x+Math.sin(a)*l,Y=y-Math.cos(a)*l;
        line(x,y,X,Y,n+1,110);
        if(n)for(const s of [-1,1])fork(X,Y,a+s*(.31+r()*.46),l*.76,n-1);
        if(n<3)for(let i=0;i<18;i++)leaf(X+r()*39-20,Y+r()*40-20,a+r()*2,6+r()*9,3+r()*3,105+r()*150);
      }
      for(let i=-1;i<=1;i++)fork(128,251,i*.52,66,4);
    }else if(tile===1){ // spruce
      for(let i=0;i<24;i++){
        const f=i/24,s=i%2?1:-1,Y=225-f*204;
        line(128,Y,128,Y-18,6,160);
        const span=(1-f*.84)*(76+r()*56);
        for(let j=0;j<50;j++){
          const u=j/50,x=128+s*span*u,y=Y+u*32-u*u*18;
          line(x,y,x+s*(4+r()*12),y-16+r()*39,2+r()*5,80+r()*172);
        }
      }
    }else if(tile===2){ // fern
      for(let k=-4;k<=4;k++){
        const h=207-Math.abs(k)*29;
        for(let i=0;i<22;i++){
          const u=i/22,x=128+k*28*u,y=248-h*(1.45*u-.45*u*u);
          line(x,y,x+k*1.35,y-h*(1.45-.9*u)/22,2,170);
          for(const s of [-1,1])leaf(x+s*8,y-3,s*.99,4+12*Math.sin(u*3.14),2.5,125+r()*130);
        }
      }
    }else if(tile===3 || tile===4){
      for(let i=0;i<88;i++){
        const x=29+r()*198,h=42+r()*170,lean=(x-128)*.28+r()*35-16;
        const tone=75+r()*178;
        line(x,252,x+lean*.32,252-h*.64,4,tone);
        line(x+lean*.32,252-h*.64,x+lean,252-h,2,tone);
        if(i%5===0)leaf(x+lean,252-h,-lean/h,16,tile===3?3:5,tile===3?245:87);
      }
    }else if(tile===5){ // hanging moss
      for(let i=0;i<45;i++){
        const x=r()*241,h=45+r()*196;
        line(x,5,x+7,h,2,120);
        for(let y=8;y<h;y+=8)leaf(x+7*y/h+r()*7,y,r()*1.3,9,3,88+r()*136);
      }
    }else if(tile===6){
      for(let i=0;i<66;i++)leaf(r()*256,r()*256,r()*3.14,5+r()*9,4,95+r()*156);
    }else{
      for(let i=0;i<16;i++){
        const x=r()*208+24,y=r()*208+24;
        c.fillStyle=i%3?'#999':'#ddd';c.beginPath();c.moveTo(x,y);
        c.arc(x,y,12+r()*19,.5+r(),6.6);c.fill();
      }
    }
    c.restore();
  }
  return new THREE.CanvasTexture(canvas);
}
let wildPalette;
function wildMaterials(){
  if(wildPalette)return wildPalette;
  const shared={seconds:{value:0},pressure:{value:0},lightLevel:{value:1}};
  const foliage=new THREE.MeshBasicMaterial({map:wildAtlas(),alphaTest:.37,side:THREE.DoubleSide});
  foliage.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,shared);
    shader.vertexShader='attribute vec4 sprig; attribute vec3 basePt, tint; uniform float seconds, lightLevel; varying vec3 pigment;\n'+shader.vertexShader
      .replace('#include <uv_vertex>',`#include <uv_vertex>
        vUv=(uv+vec2(mod(sprig.w,4.),1.-floor(sprig.w/4.)))*vec2(.25,.5);`)
      .replace('#include <begin_vertex>',`
        float a=sprig.z;
        float u=(uv.x-.5)*sprig.x;
        float h=uv.y*sprig.y;
        vec3 across=vec3(cos(a),0.,-sin(a));
        vec3 transformed=basePt+across*u;
        if(sprig.w>=6.) transformed+=vec3(sin(a),0.,cos(a))*(h-sprig.y*.5);
        else {
          transformed.y+=h;
          float wt=sprig.w==5.?1.-uv.y:uv.y;
          transformed.x+=min(sprig.y,2.)*.067*wt*sin(seconds*1.6+basePt.x*.62+basePt.z*.45);
        }
        pigment=tint*lightLevel*(sprig.w>=6.?1.:.51+.66*uv.y);`);
    shader.fragmentShader='varying vec3 pigment;\n'+shader.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\n diffuseColor.rgb*=pigment;');
  };
  const water=getUrbanPalette().water.clone();
  water.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,shared);
    shader.fragmentShader='uniform float seconds, pressure;\n'+shader.fragmentShader.replace('gl_FragColor = vec4( outgoingLight, diffuseColor.a );',`
      vec2 p=vUv*7.5;
      float noiseWave=texture2D(map,vec2(p.y*.45,p.x*.063+seconds*.019)).r;
      float ripple=sin(p.x*12.+sin(p.y*4.1+seconds)+seconds*1.7+noiseWave*16.);
      float glint=pow(max(0.,ripple),6.)*smoothstep(.57,.82,noiseWave);
      float tree=sin(p.y*1.8+.23*ripple+sin(p.y*6.)+sin(p.x*.68));
      float wake=mod(seconds*.68+floor(p.y/13.)*2.7,5.);
      float radius=length(vec2(abs(p.x)-8.6,mod(p.y,13.)-6.5));
      float ring=smoothstep(.76,1.,cos(20.*(radius-wake)))*max(0.,1.-abs(radius-wake)*1.8)*(1.-wake*.2);
      outgoingLight=outgoingLight*.48+vec3(.13,.24,.24)*(.16+.12*tree+.39*glint+ring*(.43+pressure*.41));
      gl_FragColor = vec4( outgoingLight, diffuseColor.a );`);
  };
  const bark=getUrbanPalette().forestBark.clone();
  bark.bumpScale=.017;
  const roads={};
  for(const key of ['trailDirt','wetMud','field']){
    const road=roads[key]=getUrbanPalette()[key==='field'?'trailDirt':key].clone();
    road.bumpScale=.019;
    road.defines={...road.defines,FIELD_TRACK:key==='trailDirt'?0:1};
    road.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
        vec2 p=vUv*4.;
        vec2 shadow=p+vec2(sin(p.y*1.66+p.x),cos(p.x*2.6-p.y*.55))*.47;
        float canopy=texture2D(map,shadow*.108).r;
        float falloff=1.-.43*smoothstep(1.32,2.72,abs(p.x)+canopy-.64);
        float canopyLight=sin(shadow.x*2.4+shadow.y*1.4)*cos(shadow.y*1.3);
        diffuseColor.rgb*=falloff*(.57+.18*canopyLight+.32*smoothstep(.57,.85,canopy));
        diffuseColor.rgb+=vec3(.035,.045,.055)*smoothstep(.43,.75,canopyLight)*falloff;
        #if FIELD_TRACK == 1
          float rut=abs(abs(p.x+.13*sin(p.y*.31)+.05*sin(p.y*.73))-1.13);
          float tread=smoothstep(.0,.6,sin(33.*p.y+rut*19.));
          float wet=smoothstep(.22,.71,sin(p.y*.92)+.33*cos(p.x*9.));
          diffuseColor.rgb*=1.-(1.-smoothstep(.10,.26,rut))*(.12+.26*tread+.18*wet);
          diffuseColor.rgb+=vec3(.08,.09,.1)*wet*(1.-smoothstep(.17,.34,rut));
        #endif`);
    };
  }
  wildPalette={shared,foliage,water,bark,roads};
  protectTrackResources([water,foliage,bark,...Object.values(roads)]);
  return wildPalette;
}

// One instanced draw, with an explicit bounding sphere for Three r128.
function wildSprigs(art,group){
  const n=art.tiles.length/4;
  if(!n)return;
  const geo=new THREE.InstancedBufferGeometry();
  const plane=new THREE.PlaneGeometry(1,1);
  geo.setIndex(plane.index);
  for(const key of ['position','uv'])geo.setAttribute(key,plane.attributes[key]);
  for(const [k,v,w] of [['basePt',art.points,3],['sprig',art.tiles,4],['tint',art.colors,3]])
    geo.setAttribute(k,new THREE.InstancedBufferAttribute(new Float32Array(v),w));
  geo.instanceCount=n;
  const bounds=new THREE.Box3().setFromBufferAttribute(geo.attributes.basePt).expandByScalar(10);
  geo.boundingSphere=bounds.getBoundingSphere(new THREE.Sphere());
  const mesh=new THREE.Mesh(geo,wildMaterials().foliage);
  mesh.name='wild-understory';group.add(mesh);
}
function wildSpray(art,f,x,y,z,w,h,angle,tile,color){
  const p=urbanLocalPoint(f,x,y,z),c=new THREE.Color(color);
  art.points.push(p.x,p.y,p.z);
  art.tiles.push(w,h,f.yaw+angle,tile);
  art.colors.push(c.r,c.g,c.b);
}

// Joined, tapered rings follow the cambium instead of stacking cylinders.
function wildBough(batch,f,path,tint,sides=6){
  // Write straight into the bark batch. No per-twig geometry or GPU buffer.
  let out=batch.data.get('forestBark');
  if(!out){
    out={pos:[],indices:[],color:[],uv:[],normal:[]};
    batch.data.set('forestBark',out);
  }
  const shade=new THREE.Color(tint),cs=Math.cos(f.yaw),sn=Math.sin(f.yaw);
  const axis=new THREE.Vector3(),right=new THREE.Vector3(),forward=new THREE.Vector3();
  const unit=URBAN_SURFACES.forestBark.size;
  let length=0;
  for(let i=0;i<path.length;i++){
    const [x,y,z,rad]=path[i],a=path[Math.max(0,i-1)],b=path[Math.min(path.length-1,i+1)];
    axis.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize();
    right.set(-axis.y,axis.x,0).normalize();
    forward.crossVectors(axis,right);
    length+=Math.hypot(x-a[0],y-a[1],z-a[2]);
    for(let j=0;j<=sides;j++){
      const theta=2*Math.PI*j/sides+i*.17,R=rad*(1+.12*Math.sin(theta*3+i*.6));
      const u=Math.cos(theta),v=Math.sin(theta);
      const nx=u*right.x+v*forward.x,ny=u*right.y+v*forward.y,nz=u*right.z+v*forward.z;
      const X=x+nx*R,Z=z+nz*R;
      const k=out.pos.length/3;
      out.pos.push(f.origin.x+cs*X+sn*Z,f.origin.y+y+ny*R,f.origin.z-sn*X+cs*Z);
      out.normal.push(cs*nx+sn*nz,ny,cs*nz-sn*nx);
      out.uv.push(j/sides*path[0][3]*5/unit,length/unit);
      const occlusion=.73+.19*ny+.12*Math.min(y,1);
      out.color.push(shade.r*occlusion,shade.g*occlusion,shade.b*occlusion);
      if(i&&j<sides)out.indices.push(k-sides-1,k-sides,k,k,k-sides,k+1);
    }
  }
}
function wildSpine(points){
  // Two corner-cutting passes round the bends of the nearest trunks.
  for(let pass=0;pass<2;pass++){
    const smooth=[points[0]];
    for(let i=1;i<points.length;i++){
      for(const t of [.24,.76])smooth.push(points[i].map((v,k)=>points[i-1][k]*(1-t)+v*t));
    }
    smooth.push(points.at(-1));
    points=smooth;
  }
  return points;
}
function wildOldTree(art,batch,f,r,slot,sector){
  const wet=slot.habitat==='swamp',near=slot.band===0;
  const gnarled=sector==='nightmare-grove'||sector==='ancient-mire';
  const pine=!wet&&r()<.34,dead=r()<(wet?.44:gnarled?.38:.17);
  const h=(wet?6:8)+r()*6+(pine?2:0),rad=.21+r()*.37+(wet?.10:0);
  const bark=[0x685446,0x493e38,0x746452,0x403d39][Math.floor(r()*4)];
  const lean=(r()-.5)*(pine?.8:2.4),curl=(wet||gnarled?1.18:.82)*(r()-.5);
  const tip=near?(gnarled?3.2:1.45)+r()*1.54:r()-.5;
  const limb=(p,n)=>wildBough(batch,f,p,bark,n);
  const spine=[[0,-.52,0,rad*1.74],[0,.47,0,rad*1.17],[curl,h*.27,.16,rad],
    [lean*.55,h*.48,tip*.32,rad*.79],[lean+curl*.68,h*.73,tip*.57,rad*.44],[lean,h,tip,.028]];
  limb(near?wildSpine(spine):spine,near?9:6);
  if(near)for(let i=0;i<6;i++){
    const a=i*1.047+r()*.45,x=Math.cos(a),z=Math.sin(a),l=1.1+r()*1.43;
    limb([[curl*.28,wet?1.65:1,0,rad*.65],[x*l*.62,wet?.89:.23,z*l*.62,rad*.43],
      [x*l,wet?-.64:-.19,z*l,.042]],5);
  }
  const leaf=wet?0x446446:pine?0x284639:gnarled?0x354437:0x49633c;
  if(pine&&!dead){
    for(let i=0;i<3;i++)wildSpray(art,f,lean*.7,h*.24,tip*.4,5.6,h*.86,i*1.047,1,leaf);
  }
  const count=near?7:4;
  for(let i=0;i<count;i++){
    const [x,y,z]=spine[i%2+3],a=i*2.4+r()*.67;
    const L=(pine?1.8:2.9)*(r()*.62+.6),dx=Math.cos(a)*L,dz=Math.sin(a)*L;
    const X=x+dx,Y=y+.8+r()*2,Z=z+dz;
    limb([[x,y,z,rad*.41],[x+dx*.58,y+.48,z+dz*.6,rad*.26],[X,Y,Z,.026]],5);
    if(near||dead)limb([[x+dx*.58,y+.48,z+dz*.6,.094],[X-.32,Y-.83,Z+.52,.034],[X-.67,Y-.62,Z+.69,.009]],4);
    if(dead||pine)continue;
    for(let k=0;k<(near?3:2);k++)wildSpray(art,f,X,Y-1,Z,3.6+r()*2,2+r()*2,a+k*1.27,0,leaf);
    if(wet||gnarled&&r()<.44)wildSpray(art,f,X,Y-3.3,Z,1.7,3.6,a,5,0x68734c);
  }
}
function wildBank(art,batch,cfg,plan,side){
  const seg=art.seg,d=seg.trackStart,r=environmentRandom(environmentSeed('seed-bank',cfg.id,d,side));
  const span=seg.len-plan.from;
  for(let i=0;i<Math.ceil(span/2.7);i++){
    const s=plan.from+(i+.17+r()*.66)*span/Math.ceil(span/2.7);
    const mix=wildernessMix(cfg,d+s),wet=r()<mix.swamp,rural=!wet&&r()<mix.rural;
    const lat=5.05+r()*1.08;
    const pool=wet&&mix.swamp>.85&&Math.sin((d+s)*.31+side*1.92)>.03;
    if(!wildSiteClear(seg,s,side,lat,1.49))continue;
    const f=urbanFrame(seg,s,side,lat);
    for(let k=0;k<(pool?1:5);k++){
      const w=pool?.39:.62+r()*1.45;
      wildSpray(art,f,r()*2-1,-.16,r()-.5,w,w*(wet?1.08:.54),r()*3.14,wet?4:rural?3:2,wet?0x738650:rural?0xb3a264:0x64894f);
    }
    if(wet && mix.swamp>.84){
      wildSpray(art,f,0,-.249,-3-r()*4,2.6,2.5,r()*6,7,0x47634c);
    }else if(rural){
      for(let j=0;j<8;j++){
        const high=1.25+r()*.86;
        wildSpray(art,f,r()*4-2,-.28,-1-j*1.7,4.8,high,r()*3.14,3,j%2?0xa38a55:0x8d874c);
      }
    }else{
      if(r()<.72)wildSpray(art,f,0,.037,1.25+r()*.98,1.1+r()*2,2.4,r()*6,6,0x966234);
      if(r()<.6)wildSpray(art,f,0,-.12,1.17,2.7,1.02,r()*3,2,0x58804a);
      if(r()<.25)for(let j=0;j<4;j++){
        const x=r()-.5,h=.13+r()*.3;
        batch.shape(f,'stoneRough',x,h*.34,.54,.056,h,.06,0xd7bf97,{cylinder:true});
        batch.shape(f,'stoneRough',x,h*.84,.54,h*.45,.062,h*.45,0xb5592e,{foliage:true});
      }
    }
  }
  const s=plan.from+span*(.18+.64*r());
  if(!wildSiteClear(seg,s,side,6.64,2.6))return;
  const f=urbanFrame(seg,s,side,6.64);
  if(plan.mix.swamp>.7){
    if(r()<.32)wildPlace(art,f,'wooden_boat_01',0,-.64,-1,.74,1.42+r()*.35,.31);
    else wildPlace(art,f,'stump',0,-.41,0,1.45,r()*6);
  }else if(plan.mix.rural>.55){
    if(r()<.42)wildPlace(art,f,'wooden_wheelbarrow',0,-.15,0,1.2,r()*6,.23);
    else wildPlace(art,f,'rock_set_3',0,-.19,0,.62,r()*6);
  }else{
    const name=['dead_tree_a','branches','stump','rock_set_3'][Math.floor(r()*4)];
    wildPlace(art,f,name,0,name==='branches'?-.10:-.18,0,name==='dead_tree_a'?1.12:1.37,r()*.9-.45);
  }
}

function wildWreck(add,truck){
  for(const s of [-1,1])for(const end of [-1,1]){
    const R=truck?.43:end<0?.78:.42;
    add('metal',end*1.27,R-.14,s*.86,2*R,.39,2*R,0x242422,{rx:Math.PI/2,cylinder:true});
    add('rustedMetal',end*1.27,R-.14,s*1.075,1.2*R,.08,1.2*R,0x915e39,{rx:Math.PI/2,cylinder:true});
    if(!truck)for(let j=0;j<12;j++){
      const a=j*Math.PI/6;
      add('metal',end*1.27+R*Math.sin(a),R-.14+R*Math.cos(a),s*.86,R*.28,.073,.44,0x332d28,{rz:-a});
    }
  }
  add('rustedMetal',0,.5,0,3.9,.42,1.38,0x865236);
  add('rustedMetal',1.09,1,0,1.75,.62,1.48,0x75432e,{rz:-.048});
  for(let j=-4;j<5;j++)add('metal',1.98,.97,j*.108,.06,.43,.053,0x292c28);
  for(const s of [-1,1]){
    add('glass',2,1.13,s*.61,.25,.085,.25,0xcfae78,{cylinder:true,rz:1.57});
    add('rustedMetal',-1.26,truck?.97:1.48,s*.82,1.73,truck?.64:.12,.42,0x764930,{rz:s*.077});
    for(const end of [-1,1])add('metal',-.32+end*.58,1.64,s*.76,.08,1.5,.073,0x73462c,{rz:end*.12});
  }
  add('rustedMetal',-.29,2.38,0,1.41,.11,1.8,0x78533a,{rz:.058});
  add('plank',-.71,1.23,0,.18,.89,1.14,0x49342a,{rz:.23});
  if(!truck)add('rustedMetal',1.11,1.75,.52,.15,1.58,.15,0x47362c,{cylinder:true,rz:.09});
  else add('glass',-.29,1.62,.75,1.03,1.18,.04,0x243736);
}
function wildEstate(art,batch,f,r,plan){
  const add=(...args)=>batch.shape(f,...args);
  if(r()<.46){
    const verge={origin:urbanLocalPoint(f,0,0,3.2),yaw:f.yaw-.24};
    wildWreck((...args)=>batch.shape(verge,...args),r()<.5);
    return;
  }
  const gate=plan.sector==='madhouse-approach',barn=!gate&&r()<.6;
  wildRuralBuilding(batch,f,r,gate?'gatehouse':barn?'barn':'cottage');
  if(!gate){
    // A sliver of warm window behind broken shutters.
    const x=barn?-1.86:1.47,y=(barn?4.8:3.4)*.65;
    add('lightPanel',x,y,.207,.53,.62,.016,0x9f7140);
    add('plank',x+.11,y,.26,.058,.82,.07,0x514335,{rz:.07});
    for(const s of [-1,1])add('plank',x+s*.49,y,.26,.2,.97,.07,0x493a33,{rz:s*.12});
  }
  if(barn){
    add('rustedMetal',-4.65,3.55,-3,3.16,7.6,3.16,0x907e65,{cylinder:true});
    for(let i=0;i<8;i++)add('metal',-4.65,.56+i*.91,-3,3.23,.067,3.23,0x504639,{cylinder:true});
    add('roof',-4.65,8.1,-3,3.47,1.6,3.47,0x595443,{cone:true});
    for(let j=-3;j<=3;j++)add('plank',j*.86,4.22,.08,.094,1.8,.11,0x463a2e);
  }
  for(let i=0;i<6;i++)wildSpray(art,f,r()*4.8-2.4,.32,.39,1.3,1+r()*2,.12,5,0x56653d);
  for(const s of [-1,1]){
    add('plank',s*1.28,.62,2.13,.17,1.65,.16,0x605744,{rz:s*.11});
    for(const h of [.38,.95])add('plank',s*.68,h,2.13,1.31,.16,.082,0x77644d,{rz:s*.24});
  }
}
function wildShrine(art,batch,f,r){
  const add=(...args)=>batch.shape(f,...args);
  for(const s of [-1,1]){
    for(let j=0;j<6;j++)add('stoneRough',s*1.86,j*.51,.05,.92+r()*.13,.498,1.1,0x767669,{rz:r()*.057});
    for(let j=1;j<=4;j++){
      const n=Math.ceil(5-j+r()*2);
      for(let k=0;k<n;k++)add('stoneRough',s*(1.9+j*.83),k*.48,-.4,.81,.47,.8,0x67685e,{rz:r()*.08});
      wildSpray(art,f,s*(1.85+j*.83),n*.48-1.9,.052,1.18,1.7,.02,5,0x54633d);
    }
  }
  // Leave a broken voussoir suspended over the gap. Its transform follows Dread.
  for(let i=0;i<=10;i++){
    if(i===4||i===6)continue;
    const a=i*Math.PI/10;
    if(i===5){
      const key=new THREE.Mesh(new THREE.BoxGeometry(.68,.97,1.09),getUrbanPalette().stoneRough);
      const colors=new Float32Array(key.geometry.attributes.position.count*3).fill(.47);
      key.geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));
      key.position.copy(urbanLocalPoint(f,0,4.68,0));key.rotation.y=f.yaw;
      art.stone=key;art.rest=key.position.y;art.detail.add(key);
    }else add('stoneRough',1.86*Math.cos(a),2.92+1.86*Math.sin(a),0,.84,.56,1.03,0x7f7a6f,{rz:a});
  }
  add('stoneRough',0,.26,.13,1.94,1.03,1.84,0x605e54);
  for(let i=0;i<5;i++){
    const x=r()*1.63-.8,h=.11+r()*.25;
    add('stoneRough',x,.77+h*.5,.98,.069,h,.069,0xdfc799,{cylinder:true});
    add('lightPanel',x,.804+h,.98,.022,.054,.022,0xffb158,{foliage:true});
  }
  wildPlace(art,f,'statue',0,.77,.1,1.39,.06,-.075);
  for(let i=0;i<7;i++)wildSpray(art,f,r()*5-2.5,-.14,.95,1.64,1.39,r()*3,2,0x52683f);
}
function wildJetty(art,batch,f,r){
  const add=(...args)=>batch.shape(f,...args);
  for(let i=0;i<18;i++){
    if(i===6||i===14)continue;
    add('plank',i*.4-3.4,.06-r()*.14,0,.375,.14,1.7+r()*.32,0x7a6348,{rx:r()*.13,rz:r()*.15});
  }
  for(const s of [-1,1])for(let i=0;i<4;i++)
    add('forestBark',-3+i*2,.12,s*.82,.16,1.3+r(),.17,0x54463b,{cylinder:true,rz:r()*.28});
  if(r()<.55){
    const hut={origin:urbanLocalPoint(f,-1.5,.14,-.96),yaw:f.yaw};
    wildRuralBuilding(batch,hut,r,'hut');
    for(let i=0;i<3;i++)add('forestBark',-2.85+i*1.31,-.23,-1.1,.21,1.5,.21,0x574e38);
    wildSpray(art,f,-1.5,1.55,-.42,3.3,1.7,0,5,0x66653c);
  }
}
function wildLines(art,batch,plan){
  const seg=art.seg;
  if(plan.mix.rural<.54||plan.from||seg.type!=='straight'||seg.len<14)return;
  const f=urbanFrame(seg,0,-1,7.5);
  if(!wildSiteClear(seg,0,-1,7.5,1.55))return;
  const add=(...args)=>batch.shape(f,...args);
  add('forestBark',0,3.06,0,.21,6.61,.22,0x574837,{cylinder:true});
  add('plank',0,6.03,0,.18,.16,2.32,0x63523e);
  for(const z of [-.88,.88]){
    add('glass',0,6.23,z,.17,.39,.17,0x617772,{cylinder:true});
    for(let i=0;i<6;i++){
      const point=u=>[seg.len*u,6.37-3.4*u*(1-u),z];
      wildLimb(add,'metal',point(i/6),point((i+1)/6),.025,0x252321);
    }
  }
}

// Soft shafts and pools of mist use one transparent batch, no shadow passes.
function wildVeil(art,plan,r){
  const seg=art.seg,wet=plan.mix.swamp;
  const pos=[],params=[],idx=[];
  function veil(f,x,y,w,h,lean,kind,alpha){
    const i=pos.length/3;
    for(const u of [-1,1])for(const v of [0,1]){
      const p=urbanLocalPoint(f,x+w*u*(kind===1?1-v*.79:1)+lean*v,y+h*v,0);
      pos.push(p.x,p.y,p.z);params.push(u,v,kind,alpha);
    }
    idx.push(i,i+1,i+2,i+1,i+2,i+3);
  }
  for(const side of [-1,1]){
    const s=plan.from+(seg.len-plan.from)*(.27+.51*r());
    const sm=seg.sample(s),f=urbanFrameAt(sm);
    veil(f,side*(7+r()*6),-.33,8+r()*7,1.65+wet*1.4,.18,0,.15+wet*.21);
    if(r()<.76-plan.mix.rural*.53){
      const x=side*(3+r()*6);
      veil(f,x,-.32,2.6,12,4.3,1,.21);
      veil(f,x+.97,-.32,.57,12,4.3,1,.14);
    }
    if(wet>.6)for(let i=0;i<13;i++){
      const p=urbanFrameAt(seg.sample(r()*seg.len));
      veil(p,side*(6+r()*8),r()*.64,.044,.085,0,2,.58);
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute('veil',new THREE.Float32BufferAttribute(params,4));geo.setIndex(idx);
  const palette=wildMaterials();
  if(!palette.mist){
    palette.mist=new THREE.ShaderMaterial({
      transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,
      uniforms:palette.shared,
      vertexShader:`
        attribute vec4 veil;
        varying vec4 uvw;
        varying float depth;
        uniform float seconds;
        void main(){
          uvw=veil;
          vec3 p=position;
          if(veil.z>1.5) p.y+=.11*sin(seconds+p.x*2.);
          vec4 view=modelViewMatrix*vec4(p,1.);
          depth=-view.z;
          gl_Position=projectionMatrix*view;
        }`,
      fragmentShader:`
        varying vec4 uvw;
        varying float depth;
        uniform float seconds,pressure;
        void main(){
          float u=uvw.x, v=uvw.y;
          float edge=max(0.,1.-u*u);
          float fade=smoothstep(1.,6.,depth)*(1.-smoothstep(18.,54.,depth));
          float w=edge*edge*4.*v*(1.-v);
          vec3 color=vec3(.44,.68,.73);
          if(uvw.z<.5){
            w*=.63+.21*sin(13.*u+seconds*.31+sin(v*7.))+.12*cos(25.*u-v*12.);
            color=mix(color,vec3(.51,.29,.58),pressure);
          }else if(uvw.z<1.5)w*=.74+.24*cos(u*15.);
          else color=vec3(.78,.91,.54);
          gl_FragColor=vec4(color,w*fade*uvw.w);
        }`
    });
    protectTrackResources(palette.mist);
  }
  art.veil=new THREE.Mesh(geo,palette.mist);art.veil.name='wild-veil';
  art.group.add(art.veil);
}
// A distant tree line behind the fields. The hills fade into the existing fog,
// so the empty area above the short mobile draw distance never needs extra trees.
function wildRidge(){
  if(wildPalette.ridge)return wildPalette.ridge.clone();
  const c=document.createElement('canvas');c.width=1024;c.height=256;
  const ctx=c.getContext('2d'),r=environmentRandom(4265);
  const glow=ctx.createRadialGradient(490,210,8,490,210,347);
  glow.addColorStop(0,'#947b58');glow.addColorStop(.4,'#475357');glow.addColorStop(1,'rgba(43,55,56,0)');
  ctx.fillStyle=glow;ctx.fillRect(0,0,1024,256);
  for(let layer=0;layer<3;layer++){
    ctx.fillStyle=['#384546','#263536','#112121'][layer];
    for(let x=0;x<1024;x+=2){
      const y=143+layer*24+15*Math.sin(x*.013+layer*2)+7*Math.cos(x*.029);
      ctx.fillRect(x,y,2,256-y);
      const h=(4+r()*r()*24)*(1+layer*.2);
      ctx.beginPath();ctx.moveTo(x-5,y+4);ctx.lineTo(x,y-h);ctx.lineTo(x+6,y+4);ctx.fill();
    }
  }
  // Broken fan and lattice of an old wind pump.
  ctx.strokeStyle='#142124';ctx.lineWidth=2;
  ctx.beginPath();
  ctx.moveTo(578,216);ctx.lineTo(589,115);ctx.lineTo(603,216);
  for(let i=0;i<7;i++){
    const w=2+1.38*i,y=128+i*12;
    ctx.moveTo(589-w,y);ctx.lineTo(589+w,y);ctx.lineTo(588-w,y+12);
  }
  ctx.moveTo(614,115);ctx.arc(589,115,25,0,2*Math.PI);ctx.stroke();
  for(let i=0;i<12;i++){
    if(i===4||i===10)continue;
    ctx.save();ctx.translate(589,115);ctx.rotate(i*Math.PI/6);
    ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(0,-27);ctx.lineTo(7,-25);ctx.fill();ctx.restore();
  }
  ctx.globalCompositeOperation='destination-in';
  const fade=ctx.createLinearGradient(0,0,0,256);
  fade.addColorStop(0,'transparent');fade.addColorStop(.38,'black');fade.addColorStop(.72,'black');fade.addColorStop(.92,'transparent');
  ctx.fillStyle=fade;ctx.fillRect(0,0,1024,256);
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(190,48),new THREE.MeshBasicMaterial({
    map:new THREE.CanvasTexture(c),transparent:true,depthWrite:false,fog:false
  }));
  mesh.name='wild-ridge';mesh.visible=false;mesh.renderOrder=-4;
  protectTrackResources(mesh);wildPalette.ridge=mesh;
  return mesh.clone();
}
function wildHorizon(){
  if(wildPalette.skyline)return wildPalette.skyline.clone();
  const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=512;
  const c=canvas.getContext('2d'),r=environmentRandom(7804);
  const fog=c.createLinearGradient(0,25,0,512);
  fog.addColorStop(0,'#03070a');fog.addColorStop(.62,'#081016');fog.addColorStop(1,'rgba(9,17,20,0)');
  for(let i=-3;i<=3;i++){
    const x=512+i*138,y=i===0?126:Math.abs(i)===2?185:245;
    c.fillStyle=fog;c.fillRect(x-69,y,138,512-y);
    c.beginPath();c.moveTo(x-78,y);c.lineTo(x-46,y-44);c.lineTo(x+46,y-44);c.lineTo(x+78,y);c.fill();
    for(const side of [-1,1]){
      c.fillRect(x+side*48-6,y-74,12,52);
      c.fillRect(x+side*48-1,y-93,2,22);
    }
    for(let j=0;j<5;j++)for(let k=0;k<6;k++){
      c.fillStyle=r()<.046?'#9b774b':'#111d20';
      c.fillRect(x-56+k*21,y+j*28+10,7,16);
    }
  }
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(75,36),new THREE.MeshBasicMaterial({
    map:new THREE.CanvasTexture(canvas),transparent:true,depthWrite:false,fog:false,side:THREE.DoubleSide
  }));
  mesh.name='wild-asylum';mesh.visible=false;mesh.renderOrder=-3;
  protectTrackResources(mesh);wildPalette.skyline=mesh;
  return mesh.clone();
}
function wildArtStart(seg,g,plan,boardwalk){
  const palette=wildMaterials();
  for(const obj of g.children){
    if(obj.name==='wilderness-water')obj.material=palette.water;
    // Wet tracks are shaded directly on the mud instead of overlaying hard strips.
    if(obj.name==='wilderness-rut')obj.visible=false;
    if(obj.name==='wilderness-path'&&!boardwalk)
      obj.material=palette.roads[plan.mix.rural>.32?'field':plan.mix.swamp>.62?'wetMud':'trailDirt'];
  }
  const group=new THREE.Group(),detail=new THREE.Group();
  group.name='wild-canopy';group.add(detail);g.add(group);
  const art={seg,group,detail,tiles:[],colors:[],points:[]};
  seg.wildArt=art;
  return art;
}
function wildArtFinish(art,batch,cfg,plan){
  const seg=art.seg,d=seg.trackStart,r=environmentRandom(environmentSeed('moors',cfg.id,d));
  if(!wildIsJunction(seg)&&seg.special!=='clearing'&&seg.len-plan.from>5){
    for(const side of [-1,1])wildBank(art,batch,cfg,plan,side);
    wildLines(art,batch,plan);
    wildVeil(art,plan,r);
    wildSprigs(art,art.group);
    if(plan.mix.rural>.14){
      art.ridge=wildRidge();art.group.add(art.ridge);
    }
    if(plan.mix.rural>.8 && d>=cfg.goal-710 && d<cfg.goal-75){
      art.horizon=wildHorizon();art.group.add(art.horizon);
    }
  }
  // Release construction arrays. Keep only the live nodes used by the LOD pass.
  delete art.points;delete art.tiles;delete art.colors;
}
function wildArtFrame(cfg,d){
  if(!wildPalette)return;
  const low=adaptiveGraphics.effective==='low',u=wildPalette.shared;
  u.seconds.value=reduceMotion?0:t;
  u.pressure.value=wildSmooth(.27,.96,dread);
  u.lightLevel.value=Math.min(1.1,.36+hemi.intensity*.48);
  let nearest=Infinity,host=null,ridge=null;
  const range=Math.max(low?48:72,(low?1.68:2.15)/Math.max(.012,scene.fog.density));
  for(const seg of segs){
    const art=seg.wildArt;
    if(!art)continue;
    const ahead=seg.trackStart-d;
    // Do not draw distant batches once the fog is effectively opaque.
    art.scenery.visible=ahead> -seg.len-12&&ahead<range;
    art.group.visible=art.scenery.visible&&ahead<(low?48:76);
    art.detail.visible=ahead<(low?27:48);
    if(art.veil)art.veil.visible=ahead<(low?22:44);
    if(art.stone){
      art.stone.position.y=art.rest+u.pressure.value*(.91+.16*Math.sin(u.seconds.value));
      art.stone.rotation.z=u.pressure.value*.87;
    }
    if(art.horizon)art.horizon.visible=false;
    if(art.ridge){
      art.ridge.visible=false;
      if(art.group.visible&&Math.abs(ahead)<nearest){
        nearest=Math.abs(ahead);host=art.horizon;ridge=art.ridge;
      }
    }
  }
  if(!ridge)return;
  const approach=wildSmooth(cfg.goal-660,cfg.goal-145,d);
  const yaw=Math.atan2(cam.matrixWorld.elements[8],cam.matrixWorld.elements[10]);
  ridge.visible=true;ridge.position.copy(cam.position);ridge.position.y+=14;
  ridge.rotation.y=yaw;ridge.translateZ(-78);ridge.translateX(6*Math.sin(d*.006));
  ridge.material.opacity=.72*wildernessMix(cfg,d).rural*(1-approach);
  if(host){
    host.visible=approach>0;
    host.position.copy(cam.position);
    host.position.y+=5+approach*3;
    host.rotation.y=yaw;
    host.translateZ(-73+approach*21);
    host.material.opacity=approach*.76*(1-wildSmooth(cfg.goal-160,cfg.goal-70,d));
  }
}

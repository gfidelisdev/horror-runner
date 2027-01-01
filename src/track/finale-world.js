// All scenery is owned by its segment, including the unusable half of a fork.
function finalBatch(seg,build){
  const b=new EnvironmentBatch(),frame={origin:seg.startPos.clone(),yaw:seg.startYaw};
  build((...args)=>b.shape(frame,...args),environmentRandom(8811+seg.trackStart));
  b.finish(seg.group,'Finale · '+seg.lastSection);
}
function buildFinalExit(seg){
  const d=seg.trackStart;
  finalBatch(seg,(add,r)=>{
    add('paving',0,-.18,-12,8,.36,24,0x989181);
    add('field',0,-.38,-12,64,.48,24,0x4e624c);
    for(const side of [-1,1]){
      if(d<=24){
        add('brick',side*11,5,-12,9,11,24,0x886256);
        for(const h of [0,4,8,10.5])add('saltStone',side*11,h,-12,9.6,.34,24,0xab9982);
        for(let j=0;j<6;j++)for(const h of [2,6,9]){
          const z=-2-j*4;
          add(r()>.38?'lightPanel':'glass',side*6.45,h,z,.16,2.25,1.45,0xffc487);
          for(const off of [-.72,0,.72])add('metal',side*6.29,h,z+off,.14,2.38,.08,0x201e27);
        }
      }
      for(let j=0;j<3;j++){
        const x=side*4.86,z=-j*8-4;
        add('metal',x,1.8,z,.14,3.6,.14,0x2a2b29);
        add('lightPanel',x,3.7,z,.39,.76,.39,0xffd990);
        add('roof',x,4.22,z,.69,.36,.69,0x473934,{cone:true});
        if(d>24)add('forestLeaf',side*(7+r()*6),1,z,2,1+r(),3,0x637249,{crown:true});
      }
      if(d!==24)continue;
      const x=side*4.6;
      add('brick',x,3,-18,1,6,1,0x976755);
      for(const h of [1,5.5,6])add('saltStone',x,h,-18,1.35,.28,1.35,0xc3ab88);
      for(let j=0;j<15;j++){
        const z=-18+j*.28;
        add('metal',side*4,2,z,.084,4,.084,0x181526);
        add('metal',side*4,4.12,z,.18,.38,.18,0x332832,{cone:true});
      }
      for(const h of [.35,3.6])add('metal',side*4,h,-16,.13,.12,4.2,0x25222a);
      add('metal',side*2.3,6.74,-18,5,.23,.28,0x413338,{rz:-side*.33});
    }
    if(d===24)callingDial(add,0,7.3,-17.9,1.16,0xffcd88);
  });
}
// A continuous dirt surface extends through the junction. Both arms use the
// same materials as the neighbouring woodland/rural roads. The occupied arm
// continues away into the fog and never contributes to the playable route.
function finalGroundStrip(seg,f,mix){
  const key=mix.rural>.58?'field':'soil';
  // Tuck both ends under the sloping woodland banks. The surface must
  // meet the road even where the two meshes have different elevations.
  const samples=[-4,0,48,64,112].map(s=>({pos:finalPoint(f.origin,0,s<0?-.34:0,s),s,yaw:f.origin.yaw}));
  const followsY=seg.parent?.finalFork;
  const ground=urbanStrip(seg,samples,0,154,followsY?-.074:-.095,key,wildGroundTint(mix),'finale-junction-ground');
  if(useWildArt(curCfg()))ground.material=wildMaterials()[key];
  seg.group.add(ground);
}
function finalNaturalPath(seg,samples,mix,name,level=0){
  seg.group.add(urbanStrip(seg,samples,0,9.1,.008+level,'soil',wildVergeTint(mix),name+'-verge'));
  seg.group.add(urbanStrip(seg,samples,0,wildernessRoadWidth(mix),.026+level,'trailDirt',wildRoadTint(mix),name+'-trail'));
}
function finalForkPlant(batch,pose,r,mix,art,near){
  const frame={origin:finalPoint(pose,0,-.09),yaw:pose.yaw};
  const rural=mix.rural>.65;
  if(r()<(rural?.36:.72)){
    const sector=rural?'farmsteads':'broken-forest';
    if(art)wildOldTree(art,batch,frame,r,{habitat:'woods',band:near?0:2},sector);
    else wildTree(batch,frame,r,'woods',sector,!near);
  }else if(r()<.5)wildShrub(batch,frame,r);
  else if(rural)wildReeds(batch,frame,r,false);
  else wildRock(batch,frame,r,true);
}
function buildFinalApproach(seg){
  buildWildernessEnvironment(seg,seg.group,seg.samples,seg.samples,curCfg());
}
// The body and head belong to the road, independently of the pursuer.
// The world-space portal depth-tests against scenery, unlike the fullscreen
// absorption effect, which would otherwise shine through the inside bank.
function buildFinalWatcher(seg,f){
  const pose=finalForkPose(f,FINAL_WATCH_POSITION,f.blocked);
  const body=cloneAsset('old_one_vortex',1,'Idle')||new THREE.Group();
  body.name='finale-old-one';
  body.position.copy(finalPoint(pose));
  body.rotation.y=pose.yaw;
  let portal=null;
  body.traverse(o=>{if(o.isBone&&o.name==='Portal')portal=o;});
  const anchor=portal||new THREE.Object3D();
  if(portal)portal.scale.setScalar(.0001);
  else{
    anchor.position.y=11;body.add(anchor);
    if(!body.userData.assetKey){
      const torso=new THREE.Mesh(new THREE.SphereGeometry(1,14,10),mBlack);
      torso.scale.set(3.2,5.8,2.4);torso.position.y=5;body.add(torso);
      for(let i=0;i<8;i++){
        const leg=new THREE.Mesh(new THREE.ConeGeometry(.9,6,8),mBlack);
        const a=i*Math.PI/4;
        leg.position.set(Math.sin(a)*3,1.25,Math.cos(a)*3);
        leg.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),
          new THREE.Vector3(-Math.sin(a),.55,-Math.cos(a)).normalize());
        body.add(leg);
      }
    }
  }
  const eye=makeFinalEye(3.6);
  eye.name='finale-watcher-portal';
  seg.group.add(body,eye);
  anchor.getWorldPosition(eye.position);
  seg.finalWatcher={body,anchor,portal,eye};
}
// A continuous rock face on the inside of the bend cuts the sightline.
// Build it on every approach, including empty ones. Its near edge stays
// outside the verge and its uneven crest rises above the portal's sightline.
function buildFinalCutbank(seg,poseAt,side,from,to){
  const batch=new EnvironmentBatch(),r=environmentRandom(4017+seg.trackStart+side);
  for(let s=from;s<=to;s+=2.5){
    const p=poseAt(s),h=10.5+r()*3.4;
    const frame={origin:finalPoint(p,-side*(8.1+r()*.45)),yaw:p.yaw};
    batch.shape(frame,'stoneRough',0,h*.42,0,3.35,h*.6,3.5,0x48514a,{crown:true});
    batch.shape(frame,'stoneRough',0,h*.43,0,4.6,h,4.4,0x343d39);
    batch.shape(frame,'forestLeaf',0,h*.94,0,3.6,2.7,3.5,0x354d32,{crown:true});
    if(r()<.68)wildRock(batch,{origin:finalPoint(p,-side*6.3),yaw:p.yaw},r);
  }
  const root=batch.finish(seg.group,'finale-cutbank');
  if(useWildArt(curCfg()))wildArtBindMaterials({seg},root);
}
function buildFinalFork(seg,f){
  const mix=wildernessMix(curCfg(),f.d),r=environmentRandom(17371+f.d),batch=new EnvironmentBatch();
  finalGroundStrip(seg,f,mix);
  if(!f.ordinary)buildFinalWatcher(seg,f);
  if(f.bend)buildFinalCutbank(seg,s=>finalPose(f.d+s),Math.sign(f.bend),-51,-21);
  if(f.pair)for(const dir of [-1,1])buildFinalCutbank(seg,s=>finalForkPose(f,s,dir),-dir,26,51);
  const art=useWildArt(curCfg())?wildArtStart(seg,seg.group,{mix},false):null;
  for(const dir of [-1,1]){
    const samples=finalForkSamples(f,dir);
    const start=seg.group.children.length;
    finalNaturalPath(seg,samples,mix,'finale-arm');
    const edge=wildernessRoadWidth(mix)*.5+.10;
    seg.group.add(urbanStrip(seg,samples,-dir*edge,.29,.030,'soil',wildVergeTint(mix).multiplyScalar(.92),'finale-arm-shoulder'));
    if(art){
      // Use the same low foliage and leaf litter along both outer banks.
      const bank=environmentRandom(f.d+dir*109);
      for(let s=1;s<seg.len;s+=2.6){
        const pose=finalForkPose(f,s,dir);
        const frame={origin:finalPoint(pose,-dir*(5.1+bank()),-.09),yaw:pose.yaw};
        for(let n=0;n<4;n++)wildSpray(art,frame,bank()-.5,-.04,bank()-.5,
          .7+bank()*1.4,.46+bank()*.52,bank()*Math.PI,mix.rural>.65?3:2,mix.rural>.65?0xa8975c:0x5b7f48);
        wildSpray(art,frame,0,.04,0,2.8,2.6,bank()*Math.PI,6,0x855933);
      }
    }
    for(const mesh of seg.group.children.slice(start)){
      splitJunctionMesh(mesh,f.origin.yaw,finalPoint(f.origin),dir);
      if(art)mesh.material=mesh.name.endsWith('-trail')?
        wildMaterials().roads[mix.rural>.32?'field':'trailDirt']:wildMaterials().verge;
    }
  }

  // Keep the second Y free of trees from the first, whichever arm wins.
  const adjacent=!!f.pair;
  const paths=[-1,1].map(dir=>finalForkSamples(f,dir,112));
  for(let z=6;z<(adjacent?31:108);z+=7.5){
    for(let x=-65;x<=65;x+=8.5){
      const v=finalPoint(f.origin,x+(r()-.5)*4,-.12,z+(r()-.5)*5);
      let clearance=Infinity;
      for(const path of paths)for(const s of path)clearance=Math.min(clearance,Math.hypot(s.pos.x-v.x,s.pos.z-v.z));
      if(clearance<7.9)continue;
      if(Math.abs(x)<10&&z<31)continue;
      if(r()<.32)continue;
      finalForkPlant(batch,{x:v.x,z:v.z,yaw:f.origin.yaw},r,mix,art,clearance<16);
    }
  }
  const root=batch.finish(seg.group,'finale-junction-vegetation');
  if(art){
    art.scenery=root;
    wildArtBindMaterials(art,root);
    wildSprigs(art,art.group);
    wildBuildContactShadows(art);
    delete art.points;delete art.tiles;delete art.colors;delete art.shadows;
  }
}
function makeFinalEye(radius){
  const mat=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,side:THREE.DoubleSide,
    uniforms:{clock:{value:0},gain:{value:1}},
    vertexShader:`varying vec2 plane;
      void main(){plane=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 plane; uniform float clock,gain;
      void main(){
        float r=length(plane);
        float a=atan(plane.y,plane.x)+4.5*log(.08+r)-clock;
        float bands=sin(7.*a+2.3*sin(3.*a-clock)+sin(30.*r+clock));
        float thread=pow(.5+.5*cos(31.*a+bands*3.+clock),5.);
        float edge=exp(-abs(r-.34)*31.);
        float disk=smoothstep(.25,.39,r)*(1.-smoothstep(.39,1.,r));
        vec3 col=vec3(.012,.003,.04)+vec3(.5,.12,.93)*disk*(.57+.34*bands+thread)
          +vec3(1.9,1.14,.75)*edge*(.94+.41*bands);
        gl_FragColor=vec4(col,gain*(1.-smoothstep(.72,1.,r)));
      }`
  });
  const m=new THREE.Mesh(new THREE.PlaneGeometry(radius*2,radius*2),mat);
  m.rotation.x=-Math.PI/2;
  m.onBeforeRender=()=>{mat.uniforms.clock.value=t*(reduceMotion?.3:1.61);};
  return m;
}
// Unlike the eye in the mandatory descent, this is a single circular
// body beneath a real opening. Project each fragment's sightline back to
// the running plane: the vortex cannot shine through intact road or terrain,
// even where other streamed segments don't have a continuous ground mesh.
function makeFinalPitEye(seg,mask){
  const road=finalPose(seg.trackStart),{depth,radius,halfWidth,laneWidth}=FINAL_PIT;
  const mat=new THREE.ShaderMaterial({
    side:THREE.DoubleSide,
    uniforms:{
      clock:{value:0},opening:{value:finalPoint(road,0,.025)},
      right:{value:new THREE.Vector2(Math.cos(road.yaw),-Math.sin(road.yaw))},
      forward:{value:new THREE.Vector2(-Math.sin(road.yaw),-Math.cos(road.yaw))},
      holes:{value:new THREE.Vector3(mask&1?1:0,mask&2?1:0,mask&4?1:0)},
      dimensions:{value:new THREE.Vector3(halfWidth,laneWidth,seg.len)},
      reveal:{value:0}
    },
    vertexShader:`varying vec2 plane; varying vec3 worldPos;
      void main(){
        plane=uv*2.-1.;
        worldPos=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`varying vec2 plane; varying vec3 worldPos;
      uniform float clock,reveal;
      uniform vec3 opening,holes,dimensions;
      uniform vec2 right,forward;
      void main(){
        if(reveal<.5||cameraPosition.y>opening.y){
          if(cameraPosition.y<=opening.y)discard;
          float q=(cameraPosition.y-opening.y)/(cameraPosition.y-worldPos.y);
          vec2 hit=mix(cameraPosition.xz,worldPos.xz,q)-opening.xz;
          float x=dot(hit,right),z=dot(hit,forward);
          if(abs(x)>dimensions.x||z<0.||z>dimensions.z)discard;
          float hole=x<-.5*dimensions.y?holes.x:(x<.5*dimensions.y?holes.y:holes.z);
          if(hole<.5)discard;
        }
        float r=length(plane);
        if(r>1.)discard;
        float a=atan(plane.y,plane.x)+5.2*log(.065+r)-clock;
        float arms=.5+.5*cos(4.*a+1.7*sin(3.*a+clock)+2.5*sin(r*19.));
        float wisps=pow(.5+.5*cos(19.*a+8.*sin(r*13.-clock)),5.);
        float gas=smoothstep(.055,.17,r)*(1.-smoothstep(.5,.98,r));
        float rim=exp(-abs(r-.16)*37.);
        float corona=exp(-abs(r-.31)*10.);
        vec3 col=vec3(.012,.005,.024)+gas*(vec3(.14,.028,.37)*(.25+1.8*arms)+
          vec3(.31,.105,.68)*wisps*arms)+rim*vec3(.88,.48,.92)*(.55+.45*arms)+
          corona*vec3(.15,.045,.3)*arms;
        col*=smoothstep(.022,.075,r);
        gl_FragColor=vec4(col,1.);
      }`
  });
  const eye=new THREE.Mesh(new THREE.PlaneGeometry(radius*2,radius*2),mat);
  eye.name='finale-pit-vortex';
  eye.rotation.x=-Math.PI/2;
  eye.position.copy(finalPoint(road,0,-depth,seg.len*.5));
  eye.onBeforeRender=()=>{
    mat.uniforms.clock.value=t*(reduceMotion?.25:1.05);
    mat.uniforms.reveal.value=finalRun?.scene?.kind==='pit'&&finalRun.scene.hazard===seg.finalGap?1:0;
  };
  return eye;
}
// Stitch one closed contour per contiguous opening. Fracture lines spread
// into the bank, while the unsupported edge curls down inside the cut.
// Lane centres and every layer of the solid track stay at their original x.
function finalPitContour(left,right,len,seed){
  const rand=environmentRandom(seed),points=[],w=right-left;
  const add=(x,z,nx,nz,along,length)=>{
    const corner=1-finalSmooth(0,.81,Math.min(along,length-along));
    const wave=.5+.5*Math.sin(z*1.63+x*2.7+seed*.11);
    const bite=.035+.12*wave+.13*rand()+corner*.21;
    const span=.16+.28*wave+.24*rand();
    points.push({x,z,nx,nz,bite,span});
  };
  for(const [x,z,dx,dz] of [[left,0,w,0],[right,0,0,len],[right,len,-w,0],[left,len,0,-len]]){
    const length=Math.hypot(dx,dz),steps=Math.ceil(length/.29);
    for(let i=0;i<steps;i++){
      const u=(i+(i?rand()*.44-.22:0))/steps;
      const nx=dz/length, nz=-dx/length;
      add(x+u*dx,z+u*dz,i?nx:nx+ nz,i?nz:nz-nx,u*length,length);
    }
  }
  return points;
}
function finalPitLip(seg,holes){
  const pos=[],uv=[],colors=[],indices=[],road=finalPose(seg.trackStart);
  const r=environmentRandom(seg.trackStart+77);
  const soil=new THREE.Color(0x615043),rock=new THREE.Color(0x40313a);
  const shadow=new THREE.Color(0x1a1122),deep=new THREE.Color(0x06040e);
  function vertex(x,y,z,col,k){
    const v=finalPoint(road,x,y,z);
    pos.push(v.x,v.y,v.z);uv.push(x*.56,(z+y)*.56);
    colors.push(col.r*k,col.g*k,col.b*k);
    return pos.length/3-1;
  }
  for(const {left,right} of holes){
    const ring=finalPitContour(left,right,seg.len,seg.trackStart+left*73);
    const base=pos.length/3;
    ring.forEach(({x,z,nx,nz,bite,span},i)=>{
      const point=(off,y,c,k)=>vertex(x+nx*off,y,z+nz*off,c,k);
      const tone=.58+.58*r();
      point(span,-.014,soil,tone);
      point(span*.54,.046+.055*r(),soil,tone);
      point(-bite*.57,.035+.13*r(),rock,tone);
      point(-bite,-.12-r()*.32,rock,tone*.8);
      point(.14+.41*r(),-.7-r()*.68,shadow,tone);
      point(.64+r(),-2.6-r()*1.8,deep,1);
      for(let k=0;k<5;k++){
        const a=base+6*i+k,b=base+6*((i+1)%ring.length)+k;
        indices.push(a,b,a+1,b,b+1,a+1);
      }
    });
    // Radial hairline cracks and dangling splinters share the rim draw.
    for(const {x,z,nx,nz,span} of ring){
      if(r()>.33)continue;
      const a=vertex(x,.074,z,deep,1),bend=r()*.45-.22;
      vertex(x+nz*.09,.09,z-nx*.09,deep,1);
      vertex(x+nx*span+nz*bend,.034,z+nz*span-nx*bend,deep,1);
      vertex(x-nx*.26,-.38-r()*.88,z-nz*.26,soil,.65);
      indices.push(a,a+1,a+2,a,a+1,a+3);
    }
  }
  const g=new THREE.BufferGeometry();
  for(const [name,data,n] of [['position',pos,3],['uv',uv,2],['color',colors,3]])
    g.setAttribute(name,new THREE.Float32BufferAttribute(data,n));
  g.setIndex(indices);g.computeVertexNormals();
  const mat=getUrbanPalette().stoneRough.clone();mat.side=THREE.DoubleSide;
  const m=new THREE.Mesh(g,mat);m.name='finale-pit-lip';seg.group.add(m);
  return m;
}
function buildFinalPit(seg,mask){
  // Cut every layer of the actual woodland floor. Interpolating the original
  // cross sections preserves its material, shading and kilometre-based UVs.
  buildWildernessEnvironment(seg,seg.group,seg.samples,seg.samples,curCfg());
  const holes=finalPitSpans(mask);
  for(const mesh of [...seg.group.children]){
    if(!['wilderness-ground-base','wilderness-path','wilderness-verge','wilderness-shoulder'].includes(mesh.name))continue;
    const geo=mesh.geometry,attrs=geo.attributes,axis=rightVec(seg.startYaw);
    const at=i=>new THREE.Vector3().fromBufferAttribute(attrs.position,i).sub(seg.startPos).dot(axis);
    const left=at(0),right=at(1);
    let start=left;
    for(const hole of [...holes,{left:right,right:right}]){
      const end=Math.min(right,hole.left);
      if(end>start+.0001){
        const copy=geo.clone();
        for(const [name,a] of Object.entries(attrs)){
          const b=copy.attributes[name];
          for(let i=0;i<a.count;i++){
            const lo=i-i%2,u=((i%2?end:start)-left)/(right-left);
            for(let k=0;k<a.itemSize;k++){
              const n=lo*a.itemSize+k;
              b.array[i*a.itemSize+k]=a.array[n]+u*(a.array[n+a.itemSize]-a.array[n]);
            }
          }
        }
        copy.computeBoundingSphere();
        const part=new THREE.Mesh(copy,mesh.material);
        part.name=mesh.name==='wilderness-path'?'finale-pit-solid':'finale-pit-bank';
        seg.group.add(part);
      }
      start=Math.max(start,hole.right);
    }
    seg.group.remove(mesh);geo.dispose();
  }
  seg.group.add(makeFinalPitEye(seg,mask));
  return finalPitLip(seg,holes);
}
function buildBrokenRoad(seg,mask){
  const r=environmentRandom(seg.trackStart),fragments=[];
  const shape=new THREE.BufferGeometry();
  shape.setAttribute('position',new THREE.Float32BufferAttribute([-1.2,0,-1.5,1.2,0,-1.5,-1.2,0,1.5],3));
  shape.computeVertexNormals();
  const shards=new THREE.InstancedMesh(shape,new THREE.MeshLambertMaterial({color:0x776c64,side:THREE.DoubleSide}),48);
  shards.frustumCulled=false;
  for(let i=0;i<3;i++){
    if(!(mask&(1<<i)))continue;
    const x=LANES[i];
    for(let j=0;j<8;j++)for(let k=0;k<2;k++)fragments.push({x,z:-seg.trackStart-j*3-1.5,k,delay:r()*.39,spin:(r()-.5)*9});
  }
  const covers=[];
  if(mask!==7){
    seg.pitRim=buildFinalPit(seg,mask);
    // Before the fracture even the doomed lanes use the neighbouring trail.
    const mix=wildernessMix(curCfg(),seg.trackStart);
    for(const {left,right} of finalPitSpans(mask)){
      for(const [half,key,y,tint,material] of [
        [3.6,'soil',.008,wildVergeTint(mix),'verge'],
        [wildernessRoadWidth(mix)/2,'trailDirt',.026,wildRoadTint(mix),'road']]){
        const a=Math.max(-half,left),b=Math.min(half,right);
        if(b<=a)continue;
        const cover=urbanStrip(seg,seg.samples,(a+b)/2,b-a,y,key,tint,'finale-fracture-cover');
        if(useWildArt(curCfg()))cover.material=material==='road'?wildMaterials().roads.trailDirt:wildMaterials().verge;
        covers.push(cover);seg.group.add(cover);
      }
    }
  }
  shards.count=fragments.length;
  seg.group.add(shards);
  seg.fracture={fragments,shards,covers,object:new THREE.Object3D()};
  updateBrokenRoad(seg,-999);
}
function updateBrokenRoad(seg,d,collapse=0){
  const {shards,fragments,object}=seg.fracture;
  const p=seg.finalGap?(d-seg.trackStart+49)/19:collapse;
  for(const cover of seg.fracture.covers)cover.visible=p<=0;
  if(seg.pitRim)seg.pitRim.visible=p>0;
  shards.visible=p>0&&p<=1.4;
  if(!shards.visible)return;
  if(p>0&&!seg.cracked){seg.cracked=true;thump(.48);}
  for(const [i,f] of fragments.entries()){
    const u=Math.max(0,p-f.delay);
    object.position.copy(finalPoint(finalPose(seg.trackStart),f.x+u*f.spin*.17,.029-13*u*u,-f.z-seg.trackStart-u*f.spin));
    object.rotation.set(f.spin*u,seg.startYaw+f.k*Math.PI+u*.9,u*3,'YXZ');
    object.updateMatrix();
    shards.setMatrixAt(i,object.matrix);
  }
  shards.instanceMatrix.needsUpdate=true;
}
// Full suspended span: two plank decks, load-bearing cable curves, hangers,
// towers and rock anchors. Each half pivots at its own anchorage as the
// centre fails. All parts are attached to the streamed bridge segment.
function buildFinalBridge(seg){
  const len=seg.len,road=finalPose(seg.trackStart),r=environmentRandom(46311);
  const root=new THREE.Group();root.name='finale-suspension-bridge';
  root.position.copy(finalPoint(road));root.rotation.y=road.yaw;
  seg.group.add(root);
  const frame={origin:new THREE.Vector3(),yaw:0};
  const fixed=new EnvironmentBatch(),halves=[],cables=[];
  for(const end of [0,len]){
    const z=-end,dir=end===0?1:-1;
    for(const side of [-1,1]){
      const x=side*4.05;
      fixed.shape(frame,'stoneRough',x,-4.6,z,3.2,9.3,3.8,0x666767,{crown:true});
      fixed.shape(frame,'saltStone',x,.35,z,1.35,.7,1.72,0x7b7770);
      fixed.shape(frame,'plank',x,3.45,z,.66,6.2,.66,0x8f6b4b);
      fixed.shape(frame,'rustedMetal',x,5.9,z,.78,.28,.78,0x655650);
      fixed.shape(frame,'plank',x,6.53,z,.88,.48,.88,0x9f7c57);
      fixed.shape(frame,'stoneRough',side*7,-3,z-dir*1.5,6,7,9,0x59605c,{crown:true,rz:side*.23});
    }
    fixed.shape(frame,'plank',0,5.58,z,8.8,.44,.52,0x94795c);
    fixed.shape(frame,'plank',0,6.1,z,8.7,.31,.34,0x82654e);
    if(end===len){
      fixed.shape(frame,'stoneRough',0,-4.25,z-5,16,8.5,8,0x5b5e5d);
      fixed.shape(frame,'soil',0,-.12,z-5,16,.24,10,0x555a4d);
    }
  }
  fixed.finish(root,'bridge-towers');
  for(const side of [0,1]){
    const end=side?len:0,dir=side?-1:1;
    const deck=new THREE.Group();deck.name='bridge-deck-half';deck.position.z=-end;root.add(deck);
    const batch=new EnvironmentBatch(),n=30,mid=len/2;
    for(let j=0;j<n;j++){
      const s=(j+.5)*mid/n,ds=end+dir*s,z=-dir*s,y=finalBridgeDeck(seg.trackStart+ds);
      for(const x of [-2.5,0,2.5]){
        batch.shape(frame,'plank',x,y-.135,z,2.48,.27,mid/n-.035,
          new THREE.Color(0xa27c58).lerp(new THREE.Color(0x5c4437),r()*.65));
      }
      if(j%3===0){
        batch.shape(frame,'plank',0,y-.31,z,8.05,.32,.47,0x684b34);
        for(const lat of [-3.8,3.8]){
          batch.shape(frame,'plank',lat,y+.52,z,.19,1.30,.19,0x9a7451);
          batch.shape(frame,'rustedMetal',lat,y+.06,z,.32,.14,.28,0x514843);
        }
      }
      for(const lat of [-3.84,3.84])
        batch.shape(frame,'forestBark',lat,y+.95,z,.08,.082,mid/n+.023,0x9f8c6b);
    }
    batch.finish(deck,'weathered-deck');halves.push(deck);
    // Dynamic, cylindrical cables share an instance buffer. The main
    // suspension line stays anchored to the tower; its hangers follow the
    // moving deck, so the broken ends actually fall away.
    const mesh=new THREE.InstancedMesh(new THREE.CylinderGeometry(1,1,1,7),
      new THREE.MeshStandardMaterial({color:0x85745d,roughness:.97}),2*(24+12));
    mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    root.add(mesh);cables.push(mesh);
  }
  const debris=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),
    new THREE.MeshStandardMaterial({color:0x927358,roughness:.92}),18);
  debris.frustumCulled=false;debris.instanceMatrix.setUsage(THREE.DynamicDrawUsage);root.add(debris);
  const splinters=Array.from({length:18},(_,i)=>({x:(r()-.5)*7.3,z:(r()-.5)*1.2,
    w:.12+r()*.55,h:.11+r()*.1,length:.36+r()*.86,dx:(r()-.5)*2.6,dz:(r()-.5)*3.3,spin:r()*6-3}));
  seg.finalBridge={root,halves,cables,debris,splinters,object:new THREE.Object3D(),up:new THREE.Vector3(0,1,0)};
  updateFinalBridge(seg,0);
}
function updateFinalBridge(seg,age){
  const {halves,cables,debris,splinters,object,up}=seg.finalBridge,len=seg.len;
  const release=finalSmooth(.15,.95,age),fold=finalSmooth(.30,1.65,age);
  const tilt=(.36*release+1.03*fold);
  for(let side=0;side<2;side++){
    const deck=halves[side],mesh=cables[side],dir=side?-1:1,end=side?len:0;
    deck.rotation.x=-dir*tilt*(side?.87:1);
    deck.updateMatrix();
    const mid=len*.5;
    let index=0;
    function line(a,b,r){
      object.position.copy(a).lerp(b,.5);
      const delta=b.clone().sub(a);object.scale.set(r,delta.length(),r);
      object.quaternion.setFromUnitVectors(up,delta.normalize());object.updateMatrix();
      mesh.setMatrixAt(index++,object.matrix);
    }
    for(const x of [-3.84,3.84]){
      let last=null;
      for(let i=0;i<=24;i++){
        const u=i/24,s=mid*u;
        const bottom=new THREE.Vector3(x,finalBridgeDeck(seg.trackStart+end+dir*s),-dir*s).applyMatrix4(deck.matrix);
        const h=6.3-(6.3-1.3)*(2*u-u*u);
        const top=bottom.clone();top.y+=h*(1-.62*release*u);
        top.z+=dir*1.9*release*u*u;
        if(i===0)top.set(x,6.3,-end);
        if(last)line(last,top,.075);
        if(i%2===1)line(top,bottom,.035);
        last=top;
      }
    }
    mesh.count=index;mesh.instanceMatrix.needsUpdate=true;
  }
  const u=Math.max(0,age-.16);
  debris.visible=u>0&&age<1.92;
  if(debris.visible){
    for(const [i,p] of splinters.entries()){
      object.position.set(p.x+u*p.dx,finalBridgeDeck(LAST_ROAD.drop)-8*u*u,-len*.5+p.z+u*p.dz);
      object.rotation.set(u*p.spin,u*2.3,u*p.spin*.42);
      object.scale.set(p.w,p.h,p.length);object.updateMatrix();debris.setMatrixAt(i,object.matrix);
    }
    debris.instanceMatrix.needsUpdate=true;
  }
}
// Sweep the actual road cross section, using exactly the runner's bank angle.
function finalRibbon(seg,x,w,lift,key,tint,tintAt){
  const pos=[],uv=[],indices=[],colors=[],col=new THREE.Color(tint);
  for(let i=0;i<=24;i++){
    const d=seg.trackStart+i;
    for(const side of [-1,1]){
      const u=x+side*w*.5;
      const p=finalBankedPoint(d,u,lift+(seg.lastSection==='beach'?finalBeachHeight(d):0));
      pos.push(p.x,p.y,p.z);
      uv.push(u*.31,d*.31);
      const tint=typeof tintAt==='function'?tintAt(d):col;
      colors.push(tint.r,tint.g,tint.b);
    }
    if(i<24){const j=2*i;indices.push(j,j+1,j+2,j+1,j+3,j+2);}
  }
  const geo=new THREE.BufferGeometry();
  for(const [name,data,n] of [['position',pos,3],['uv',uv,2],['color',colors,3]])
    geo.setAttribute(name,new THREE.Float32BufferAttribute(data,n));
  geo.setIndex(indices);geo.computeVertexNormals();
  const mat=getUrbanPalette()[key].clone();
  mat.side=THREE.DoubleSide;
  const mesh=new THREE.Mesh(geo,mat);seg.group.add(mesh);return mesh;
}
// Reuse the normal runner collision system (lane/height/depth in road
// coordinates) and rotate ONLY the presentation with the actual ribbon.
function placeFinalTwistHazard(o){
  const d=o.seg.trackStart+o.s,pose=finalPose(d),bank=finalBank(d,reduceMotion);
  o.m.position.copy(finalBankedPoint(d,o.x,0));
  o.m.rotation.set(0,pose.yaw,bank,'YXZ');
}
function buildFinalTwistHazard(seg,spec){
  const g=new THREE.Group(),r=environmentRandom(seg.trackStart+917),frame={origin:new THREE.Vector3(),yaw:0};
  g.name='finale-twist-'+spec.kind;
  const o={kind:'finale_'+spec.kind,hw:.82,hd:.62,yb:0,yt:2.2,finalTwist:true};
  let body=null,anim=null;
  if(spec.kind==='stalker'){
    const slot=new THREE.Group();g.add(slot);
    body=cloneAsset('monster_stalker',1);
    if(body){slot.add(body);body.rotation.y=Math.PI;}
    else{
      // A proper silhouette rather than floating eyes when the model is
      // still loading. The authored encounter keeps the same bounds.
      const draft=new EnvironmentBatch();
      draft.shape(frame,'stoneRough',0,1.05,0,.76,1.25,.6,0x302735,{crown:true});
      draft.shape(frame,'stoneRough',0,1.99,.02,.48,.51,.43,0x47353e,{crown:true});
      for(const side of [-1,1]){
        draft.shape(frame,'stoneRough',side*.34,.54,.06,.24,.95,.30,0x302635,{rz:side*.15});
        draft.shape(frame,'stoneRough',side*.60,1.12,.12,.22,1.2,.22,0x42313c,{rz:side*.35});
        draft.shape(frame,'lightPanel',side*.095,2.03,.24,.10,.045,.035,0xffac64);
      }
      draft.finish(slot,'stalker-body');
      o.pendingEnemy=pendingEnemy(slot,['monster_stalker'],m=>{body=m;body.rotation.y=Math.PI;});
    }
    // Telegraph the attack with a lean into the player's lane. It stays
    // within its own lane; lateral collision is never invisible.
    anim=(o,dt,ds)=>{
      const phase=finalSmooth(26,6,ds),pulse=.06*Math.sin(t*5+seg.id);
      if(body){body.rotation.x=.18*phase;body.rotation.z=pulse;}
    };
  }else if(spec.kind==='imp'){
    const demon=flightActor(new THREE.Group(),true);
    demon.scale.setScalar(2.55);demon.position.y=1.27;g.add(demon);
    o.hw=.70;o.yb=.40;o.yt=2.15;o.hd=.55;
    anim=()=>{
      demon.position.y=1.27+.14*Math.sin(t*3.5+seg.id);
      for(const [i,w] of demon.userData.wings.entries())w.rotation.y=(i?1:-1)*(.32+.55*Math.sin(t*8.5));
    };
  }else{
    const b=new EnvironmentBatch(),add=(...args)=>b.shape(frame,...args);
    if(spec.kind==='rubble'){
      o.hw=.91;o.yt=.87;
      for(let i=0;i<5;i++)add('stoneRough',(r()-.5)*1.32,.18+r()*.14,(r()-.5)*.73,.49+r()*.53,.38+r()*.42,.42+r()*.51,0x9d8589,{crown:true,ry:r()*3,rz:(r()-.5)*.6});
      add('marble',0,.38,0,1.75,.42,.69,0x917985,{rx:.13,rz:-.12});
      add('lightPanel',0,.65,.35,1.47,.055,.05,0xe9bb84,{rz:-.12});
    }else{
      // A suspended masonry fragment: duck below it or sidestep.
      o.hw=.88;o.yb=1.26;o.yt=2.55;o.hd=.42;
      add('marble',0,1.66,0,1.78,.65,.82,0xa08895,{rz:.08});
      add('saltStone',0,2.11,0,1.95,.30,.69,0x7f6875);
      add('lightPanel',0,1.33,.39,1.67,.08,.06,0x95dbdb,{rz:.08});
      for(const side of [-1,1]){
        add('rustedMetal',side*.68,2.78,0,.075,1.04,.08,0x594c58);
        add('stoneRough',side*.65,2.39,-.03,.37,.43,.38,0x8f8394,{crown:true});
      }
    }
    b.finish(g,'rotating-road-debris');
  }
  o.upd=(o,dt,ds)=>{placeFinalTwistHazard(o);anim?.(o,dt,ds);};
  addObs(g,seg,spec.s,LANES[spec.lane],o);
  placeFinalTwistHazard(o);
}
// Overlap the scenery on either side of a boundary. Use route coordinates so
// both ends of adjacent pieces sample the same bank height, width and colour.
function finalEcotone(seg){
  const d=seg.trackStart,L=LAST_ROAD;
  if(d>=48&&d<144){
    finalBatch(seg,(add,r)=>{
      for(const side of [-1,1])for(let i=0;i<12;i++){
        const s=r()*24,u=finalSmooth(48,144,d+s);
        const x=side*(4.5+r()*4);
        if(r()<u){
          add('forestBark',x,2.2,-s,.29,5.3,.31,0x53473b,{cylinder:true,rz:side*.15});
          add('forestLeaf',x,4.8,-s,1.6,1.8,1.4,0x405436,{crown:true});
        }else add('stoneRough',x,.12,-s,.86,.38,.72,0x706b59,{crown:true});
        add('soil',side*(3.95-u*1.17+r()*.6),-.05,-s,.46,.11,1.1,0x554839,{foliage:true});
      }
    });
  }
  if(d>=L.bridge-72&&d<L.bridge){
    finalBatch(seg,(add,r)=>{
      for(const side of [-1,1])for(let i=0;i<9;i++){
        const s=r()*24,k=finalSmooth(L.bridge-72,L.bridge,d+s);
        const h=.36+k*r()*2.1;
        add('stoneRough',side*(6.2+r()*3),-.25,-s,h,h*.86,h*1.22,0x635f57,{crown:true,ry:r()*3});
      }
    });
  }
  if(d<L.fields-120||d>=L.fields)return;
  const rise=s=>finalSmooth(L.fields-120,L.fields,s);
  const samples=seg.samples.map(sm=>{
    const k=rise(d+sm.s);
    return {...sm,pos:sm.pos.clone().add(new THREE.Vector3(0,-.09-6.6*(1-k),0))};
  });
  const width=u=>8+50*rise(d+seg.len*u);
  const bank=urbanStrip(seg,samples,0,width,0,'field',u=>new THREE.Color(0x574957)
    .lerp(new THREE.Color(0x767447),rise(d+seg.len*u)),'finale-estuary');
  seg.group.add(bank);
  finalBatch(seg,(add,r)=>{
    for(const side of [-1,1])for(let i=0;i<20;i++){
      const s=r()*24,k=rise(d+s),x=side*(5.2+r()*k*11),y=-.12-6.6*(1-k);
      if(r()<k){
        for(let j=0;j<4;j++)add('reed',x+r()*.6,y+.28,-s,.055,.78+r()*.66,.07,0xa58e54,{rz:r()*.48-.24});
      }else add('saltStone',x,y,-s,.8,1+r(),.95,0x74696c,{crown:true});
    }
  });
}
function buildImpossibleShore(seg){
  const d=seg.trackStart,r=environmentRandom(d),g=seg.group;
  const glass=seg.lastSection==='glass',beach=seg.lastSection==='beach';
  if(glass){
    const pane=new THREE.Mesh(new THREE.PlaneGeometry(7.4,24),new THREE.MeshPhongMaterial({
      color:0x8ddfff,emissive:0x163c56,opacity:.39+.51*(1-finalSmooth(LAST_ROAD.glass,LAST_ROAD.glass+96,d+12))-.28*finalSmooth(LAST_ROAD.fields-96,LAST_ROAD.fields,d+12),transparent:true,shininess:104,side:THREE.DoubleSide,depthWrite:false}));
    pane.rotation.set(-Math.PI/2,seg.startYaw,0,'YXZ');pane.position.copy(finalPoint(finalPose(d+12)));g.add(pane);
    seg.choir=[];
  }else{
    const sand=new THREE.Color(0xffce96),marble=new THREE.Color(0xc39c9b),ice=new THREE.Color(0x91c7da);
    const ramp=s=>sand.clone().lerp(marble,finalSmooth(LAST_ROAD.twist-96,LAST_ROAD.twist+24,s))
      .lerp(ice,finalSmooth(LAST_ROAD.glass-96,LAST_ROAD.glass,s));
    finalRibbon(seg,0,7.4,0,beach?'trailDirt':'marble',0xffffff,ramp).name='finale-ribbon-floor';
    if(!beach){
      for(const side of [-1,1])finalRibbon(seg,side*1.2,.047,.014,'lightPanel',0xe9be9a);
      const hazard=finalTwistHazard(d);
      const lat=LANES[hazard?(hazard.lane+1)%3:Math.floor(d/48)%3];
      const ring=new THREE.Mesh(gRing,mSig);
      ring.position.copy(finalBankedPoint(d+12,lat,1.15));
      scene.add(ownTrackRoot(ring));sigs.push({m:ring,seg,s:12,x:lat});
    }
  }
  if(beach&&d<LAST_ROAD.beach+72){
    const samples=seg.samples.map(sm=>({...sm,pos:sm.pos.clone().add(new THREE.Vector3(0,finalBeachHeight(d+sm.s),0))}));
    const width=u=>19+16*finalSmooth(LAST_ROAD.beach,LAST_ROAD.beach+30,d+u*seg.len)-23*finalSmooth(LAST_ROAD.beach+42,LAST_ROAD.beach+72,d+u*seg.len);
    g.add(urbanStrip(seg,samples,0,width,-.025,'trailDirt',0xe2bb8e,'finale-shore-slope'));
  }
  if(!beach)for(const side of [-1,1])finalRibbon(seg,side*3.65,.12,.02,'lightPanel',side>0?0x9edfff:0xffb57c);
  finalBatch(seg,add=>{
    if(beach){
      if(d!==LAST_ROAD.beach)add('trailDirt',0,-1.13,-12,8,2.23,24,0xdbae82);
      for(const side of [-1,1]){
        if(d!==LAST_ROAD.beach)add('trailDirt',6.5*side,-1.7,-12,6,2,24,0xe4c593,{rz:-side*.24});
        for(let j=0;j<8;j++){
          const x=side*(4.4+r()*4),z=-r()*24;
          add('saltStone',x,-.41+finalBeachHeight(d-z),z,.45+r(),.36+r(),.48+r(),0x846c65,{crown:true,ry:r()*3});
          if(j%3===1)add('plank',x,.21,z,.15,1.8+r()*2,.16,0x755340,{rz:(r()-.5)*1.8});
        }
      }
    }
    if(d>=LAST_ROAD.twist-96&&d<LAST_ROAD.twist+48){
      const rng=environmentRandom(737+d);
      for(let j=0;j<36;j++){
        const s=rng()*24,k=finalSmooth(LAST_ROAD.twist-96,LAST_ROAD.twist+48,d+s);
        if(rng()>k)continue;
        const side=j%2?1:-1,x=side*(3.5+rng()*3);
        add('marble',x,-.78,-s,.4+rng()*.7,1.3+rng()*1.1,.5+rng(),0xa68f84,{rz:side*.37});
      }
    }
    for(let j=0;j<7;j++){
      const side=j%2?1:-1;
      add('stoneRough',side*(13+32*r()),-5,-24*r(),2+4*r(),r()*11+3,r()*6+2,0x494559,{crown:true,rz:side*r()*.44});
    }
    if([2640,2976,3312,3744].includes(d)){
      const x=d%5?10:-10;
      add('brick',x,1,-12,5.4,24,5.4,0x875549);
      for(const h of [0,4,8,13])add('saltStone',x,h,-12,6,.46,6,0xc49e79);
      for(const y of [2,6])finaleLancet(add,x,y,-9.29,true);
      callingDial(add,x,10.6,-9.13,2.24,0xffdd91,false,[d/97,-d/143]);
      add('roof',x,16.7,-12,8,7.4,8,0x47373e,{cone:true});
      add('metal',x,20,-12,.15,4,.15,0x3b2b38);
    }
    if(glass){
      // Missing bays gradually admit daylight as the marsh rises below.
      for(let j=0;j<6;j++){
        const s=d+j*4+2;
        const roof=finalSmooth(LAST_ROAD.glass,LAST_ROAD.glass+72,s)*(1-finalSmooth(LAST_ROAD.fields-96,LAST_ROAD.fields,s));
        if(roof>.025)add('crackedTile',0,9.7,-j*4-2,14*roof,.46,4,0x513d53);
      }
      for(let i=0;i<=6;i++)add('lightPanel',0,-.05,-4*i,7.39,.06,.045,0xb4dcff);
      for(const side of [-1,1]){
        add('metal',side*1.2,-.1,-12,.065,.15,24,0xafceef);
        for(let i=0;i<3;i++){
          const z=-i*8;
          if(d-z>=LAST_ROAD.fields-48&&i%2===0)continue;
          add('marble',side*5,0,z,.46,12,.46,0x83656a,{cylinder:true});
          add('saltStone',side*2.6,7.62,z,.43,6.2,.45,0xeeae85,{rz:side*.94});
          add('lightPanel',side*2.6,7.39,z,.07,6.2,.16,side<0?0xe9d7ff:0xff6c4c,{rz:side*.94});
        }
        const dark=side===1;
        const actor=flightActor(new THREE.Group(),dark);
        actor.scale.setScalar(3.45);
        actor.rotation.set(0,seg.startYaw,Math.PI+side*.21,'YXZ');
        actor.position.copy(finalPoint(finalPose(d),side*2.47,5.87,dark?15:5));
        g.add(actor);seg.choir.push(actor);
        add('lightPanel',side*2.47,-2.26,-12,.21,.18,24,dark?0xff6041:0x88caee);
      }
    }
  });
  if([2832,3168,3576,3888].includes(d)){
    const tower=new THREE.Group(),b=new EnvironmentBatch();
    shutterBeacon(b,tower,{origin:new THREE.Vector3(),yaw:0},r);
    b.finish(tower,'Inverted lighthouse');
    tower.position.copy(finalPoint(finalPose(d),d%5?-10:10,18,12));
    tower.rotation.set(0,seg.startYaw,Math.PI,'YXZ');g.add(tower);
  }
}

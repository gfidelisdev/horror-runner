// All scenery is owned by its segment, including the unusable half of a fork.
function finalBatch(seg,build){
  const b=new EnvironmentBatch(),frame={origin:new THREE.Vector3(0,0,-seg.trackStart),yaw:0};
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
function buildFinalFork(seg,f){
  for(const dir of [1,-1]){
    const path=finalForkSamples(f.d,dir),bad=dir===f.blocked;
    const light=bad?0xff503c:0xbefdeb;
    const strip=(offset,width,y,key,tint)=>seg.group.add(urbanStrip(seg,path,offset,width,y+(bad?.012:0),key,tint,'Fork'));
    strip(0,7.35,0,'crackedTile',bad?0x9a685e:0x99afb0);
    strip(-dir*3.55,.12,.03,'lightPanel',light);
    finalBatch(seg,add=>{
      for(let s=4;s<72;s+=6){
        const x=finalForkOffset(s,dir)-dir*3.7;
        add('rustedMetal',x,-3,-s,.22,8,.22,0x41333c);
        add('lightPanel',x,1.06,-s,.27,.3,.27,light);
        if(s%12===4)add('stoneRough',x-dir*5,-6,-s,3,7,3,0x62516a,{crown:true,rz:dir*.24});
      }
      for(const side of [-1,1]){
        const x=-dir*10+side*4;
        add('brick',x,1,-36,1,11,1.5,0x755956);
        add('saltStone',x,6.6,-36,1.5,.45,1.9,0xc4aa8c);
        add('lightPanel',x,3.9,-35.17,.23,4,.2,light);
        add('terrazzo',x-side*2,8,-36,.48,5.3,1,0x988273,{rz:side*.94});
      }
    });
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
function buildBrokenRoad(seg,mask){
  const r=environmentRandom(seg.trackStart),fragments=[];
  const shape=new THREE.BufferGeometry();
  shape.setAttribute('position',new THREE.Float32BufferAttribute([-1.2,0,-1.5,1.2,0,-1.5,-1.2,0,1.5],3));
  shape.computeVertexNormals();
  const shards=new THREE.InstancedMesh(shape,new THREE.MeshLambertMaterial({color:0xb394a6,side:THREE.DoubleSide}),48);
  shards.frustumCulled=false;
  finalBatch(seg,add=>{
    for(let i=0;i<3;i++){
      const x=LANES[i];
      if(mask&(1<<i)){
        for(let j=0;j<8;j++)for(let k=0;k<2;k++)fragments.push({x,z:-seg.trackStart-j*3-1.5,k,delay:r()*.39,spin:(r()-.5)*9});
        if(mask!==7){
          const eye=makeFinalEye(1.85);
          eye.scale.y=6.75;
          eye.position.set(x,-1.08,-seg.trackStart-12);
          seg.group.add(eye);
          add('metal',x,-1.6,-12,2.4,.16,24,0x080319);
        }
      }else{
        add('crackedTile',x,-.28,-12,2.4,.56,24,0xb7b3a0);
        for(const side of [-1,1])add('lightPanel',x+side*1.13,.01,-12,.071,.025,24,0x8bffdf);
        for(let j=0;j<6;j++)for(const side of [-1,1])
          add('lightPanel',x+side*.28,.012,-2-j*4,.08,.02,.81,0xd4ffe2,{ry:side*.79});
      }
    }
  });
  shards.count=fragments.length;
  seg.group.add(shards);
  seg.fracture={fragments,shards,object:new THREE.Object3D()};
  updateBrokenRoad(seg,-999);
}
function updateBrokenRoad(seg,d,collapse=0){
  const {shards,fragments,object}=seg.fracture;
  const p=seg.finalGap?(d-seg.trackStart+49)/19:collapse;
  if(p>1.4){shards.visible=false;return;}
  if(p>0&&!seg.cracked){seg.cracked=true;thump(.48);}
  for(const [i,f] of fragments.entries()){
    const u=Math.max(0,p-f.delay);
    object.position.set(f.x+u*f.spin*.17,.007-13*u*u,f.z+u*f.spin);
    object.rotation.set(f.spin*u,f.k*Math.PI+u*.9,u*3);
    object.updateMatrix();
    shards.setMatrixAt(i,object.matrix);
  }
  shards.instanceMatrix.needsUpdate=true;
}
// Sweep the actual road cross section, using exactly the runner's bank angle.
function finalRibbon(seg,x,w,lift,key,tint){
  const pos=[],uv=[],indices=[],colors=[],col=new THREE.Color(tint);
  for(let i=0;i<=24;i++){
    const d=seg.trackStart+i,a=finalBank(d,reduceMotion),c=Math.cos(a),s=Math.sin(a);
    for(const side of [-1,1]){
      const u=x+side*w*.5;
      pos.push(c*u-s*lift,s*u+c*lift,-d);
      uv.push(u*.31,d*.31);
      colors.push(col.r,col.g,col.b);
    }
    if(i<24){const j=2*i;indices.push(j,j+1,j+2,j+1,j+3,j+2);}
  }
  const geo=new THREE.BufferGeometry();
  for(const [name,data,n] of [['position',pos,3],['uv',uv,2],['color',colors,3]])
    geo.setAttribute(name,new THREE.Float32BufferAttribute(data,n));
  geo.setIndex(indices);geo.computeVertexNormals();
  const mat=getUrbanPalette()[key].clone();
  mat.side=THREE.DoubleSide;
  seg.group.add(new THREE.Mesh(geo,mat));
}
function buildImpossibleShore(seg){
  const d=seg.trackStart,r=environmentRandom(d),g=seg.group;
  const glass=seg.lastSection==='glass',beach=seg.lastSection==='beach';
  if(glass){
    const pane=new THREE.Mesh(new THREE.PlaneGeometry(7.4,24),new THREE.MeshPhongMaterial({
      color:0x8ddfff,emissive:0x163c56,opacity:.39,transparent:true,shininess:104,side:THREE.DoubleSide,depthWrite:false}));
    pane.rotation.x=-Math.PI/2;pane.position.set(0,0,-d-12);g.add(pane);
    seg.choir=[];
  }else{
    finalRibbon(seg,0,7.4,0,beach?'trailDirt':'marble',beach?0xffce96:0xc39c9b);
    if(!beach){
      for(const side of [-1,1])finalRibbon(seg,side*1.2,.047,.014,'lightPanel',0xe9be9a);
      const lat=LANES[Math.floor(d/48)%3],angle=finalBank(d+12,reduceMotion);
      const ring=new THREE.Mesh(gRing,mSig);
      ring.position.set(lat,1.15,0).applyAxisAngle(new THREE.Vector3(0,0,1),angle);
      ring.position.z=-d-12;
      scene.add(ownTrackRoot(ring));sigs.push({m:ring,seg,s:12,x:lat});
    }
  }
  if(!beach)for(const side of [-1,1])finalRibbon(seg,side*3.65,.12,.02,'lightPanel',side>0?0x9edfff:0xffb57c);
  finalBatch(seg,add=>{
    if(beach){
      add('trailDirt',0,-1.13,-12,8,2.23,24,0xdbae82);
      for(const side of [-1,1]){
        add('trailDirt',6.5*side,-1.7,-12,6,2,24,0xe4c593,{rz:-side*.24});
        for(let j=0;j<8;j++){
          const x=side*(4.4+r()*4),z=-r()*24;
          add('saltStone',x,-.41,z,.45+r(),.36+r(),.48+r(),0x846c65,{crown:true,ry:r()*3});
          if(j%3===1)add('plank',x,.21,z,.15,1.8+r()*2,.16,0x755340,{rz:(r()-.5)*1.8});
        }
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
      add('crackedTile',0,9.7,-12,14,.46,24,0x513d53);
      for(let i=0;i<=6;i++)add('lightPanel',0,-.05,-4*i,7.39,.06,.045,0xb4dcff);
      for(const side of [-1,1]){
        add('metal',side*1.2,-.1,-12,.065,.15,24,0xafceef);
        for(let i=0;i<3;i++){
          const z=-i*8;
          add('marble',side*5,0,z,.46,12,.46,0x83656a,{cylinder:true});
          add('saltStone',side*2.6,7.62,z,.43,6.2,.45,0xeeae85,{rz:side*.94});
          add('lightPanel',side*2.6,7.39,z,.07,6.2,.16,side<0?0xe9d7ff:0xff6c4c,{rz:side*.94});
        }
        const dark=side===1;
        const actor=flightActor(new THREE.Group(),dark);
        actor.scale.setScalar(3.45);
        actor.rotation.z=Math.PI+side*.21;
        actor.position.set(side*2.47,5.87,-d-(dark?15:5));
        g.add(actor);seg.choir.push(actor);
        add('lightPanel',side*2.47,-2.26,-12,.21,.18,24,dark?0xff6041:0x88caee);
      }
    }
  });
  if([2832,3168,3576,3888].includes(d)){
    const tower=new THREE.Group(),b=new EnvironmentBatch();
    shutterBeacon(b,tower,{origin:new THREE.Vector3(),yaw:0},r);
    b.finish(tower,'Inverted lighthouse');
    tower.position.set(d%5?-10:10,18,-d-12);
    tower.rotation.z=Math.PI;g.add(tower);
  }
}

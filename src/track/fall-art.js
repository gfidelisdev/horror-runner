// Imprint sunlit ridges, a soft shadow and a torn edge on three independent
// banks. The scratch height field never leaves the CPU.
function fallCloudTexture(field,variant){
  const n=field.image.width,bytes=field.image.data;
  const pixel=(x,y)=>bytes[4*((y&255)*n+(x&255))]/255;
  const map=new Uint8Array(bytes.length),mass=new Float32Array(n*n);
  const r=environmentRandom(715+variant);
  const lobes=Array.from({length:13},(_,j)=>({
    x:(j%5-2)*.228+r()*.14-.07,y:r()*.62-.31,radius:.22+r()*.26
  }));
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const u=x/128-1,v=y/128-1,a=x+57*variant,b=y-89*variant;
    let height=0;
    for(const l of lobes)height=Math.max(height,l.radius*l.radius-(u-l.x)**2-(v-l.y)**2);
    const grain=.58*pixel(a,b)+.31*pixel(a>>1,b>>1)+.11*pixel(a*2,b*2);
    mass[y*n+x]=(Math.sqrt(height)+.54*(grain-.51))*(1-dreamSmooth(.71,.965,Math.hypot(u,v)));
  }
  for(let i=0;i<mass.length;i++){
    const h=mass[i],light=dreamSmooth(-.17,.21,h-(mass[i+n*11-8]||0));
    const sun=light*.58+.42*Math.floor(i/n)/n,edge=light*(1-dreamSmooth(.06,.32,h));
    map[i*4]=Math.min(255,63+189*sun+80*edge);
    map[i*4+1]=Math.min(255,92+161*sun+62*edge);
    map[i*4+2]=Math.min(255,122+131*sun+29*edge);
    map[i*4+3]=255*dreamSmooth(.04,.28,h);
  }
  const tex=new THREE.DataTexture(map,n,n,THREE.RGBAFormat);
  tex.generateMipmaps=true;tex.minFilter=THREE.LinearMipMapLinearFilter;
  tex.magFilter=THREE.LinearFilter;tex.needsUpdate=true;
  return tex;
}
function fallCloudOpacity(progress){
  return .76*(1-dreamSmooth(.14,.97,progress));
}
function fallMemory(b,frame,i){
  const add=(...args)=>b.shape(frame,...args);
  if(i%3===0){
    callingDial(add,0,0,0,6.1,0xfce5ac,true);
    for(let k=0;k<2;k++){
      const a=k?.42:2.34,l=k?4.7:3.2;
      add('metal',l*.5*Math.cos(a),l*.5*Math.sin(a),.14,l,.24,.2,0x242532,{rz:a});
    }
  }else if(i%3===1){
    // Torn school frontage and cornice drifting away together.
    add('brick',0,0,-.62,10,6.25,1,0x92523e);
    add('saltStone',0,3.12,0,10.51,.51,1.5,0xbca580);
    for(let j=-1;j<=1;j++)finaleLancet(add,3*j,.03,0,j===0);
  }else{
    // A section of the iron gate, seen again at the far end of Finale.
    finaleFence(b,frame,10.8);
  }
}
function buildFallCoast(group){
  const b=new EnvironmentBatch(),r=environmentRandom(49820);
  const f={origin:new THREE.Vector3(4,0,2),yaw:0};
  const add=(...a)=>b.shape(f,...a);
  for(const h of [24,28,32])add('brick',0,h,0,3.7,1.48,3.7,0xa53523,{cylinder:true});
  add('metal',0,34.1,0,5.76,.54,5.76,0x383739,{cylinder:true});
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6;
    add('metal',2.2*Math.cos(a),35.8,2.2*Math.sin(a),.16,3.45,.16,0x282b2f);
  }
  shutterGlow(group,new THREE.Vector3(4,35.9,4.45),23,1);
  // Break up the old spherical hillside with a wooded rim and basalt.
  for(let i=0;i<21;i++){
    const a=i*2.4,x=Math.cos(a)*23-4,z=Math.sin(a)*15-4;
    const y=4.5+17.28*Math.sqrt(Math.max(0,1-((x+4)/32.4)**2-((z+4)/25.2)**2));
    const frame={origin:new THREE.Vector3(x,y-2.8,z),yaw:a};
    b.shape(frame,'stoneRough',0,-1,0,6+r()*2,4+r()*1.4,5,0x475648,{crown:true});
    if(i%4!==0)shutterPine(b,frame,r);
  }
  buildFallRocks(b,r);
  fallLanding(b,r);
  b.finish(group,'freefall-beacon');
}
function buildFallRocks(b,r){
  for(let j=0;j<16;j++){
    const a=2*Math.PI*j/16;
    const f={origin:new THREE.Vector3(Math.cos(a)*34,0,Math.sin(a)*27),yaw:-a};
    const h=2.4+5.5*r();
    b.shape(f,'stoneRough',0,.22,0,5+r()*4,h,5+r()*5,0x55575c,{crown:true});
    if(j%3!==0){f.origin.y=h*.72;shutterPine(b,f,r);}
  }
}
// The island starts 290 m away, outside the standard 260 m frustum.
// Restore the original clipping plane on submersion, retry and exit.
function setFallHorizon(surface){
  if(surface){
    if(FF.savedFar==null)FF.savedFar=cam.far;
    cam.far=Math.max(FF.savedFar,390);
  }else{
    if(FF.savedFar==null)return;
    cam.far=FF.savedFar;FF.savedFar=null;
  }
  cam.updateProjectionMatrix();
}

// Keep each silhouette centred on the contact sphere. Templates share VBOs
// and the environment palette, even in the last multi-object waves.
const fallPropCache = new Map();
function fallProp(kind) {
  if (fallPropCache.has(kind)) return fallPropCache.get(kind).clone();
  const root = new THREE.Group(), batch = new EnvironmentBatch();
  const frame = {origin:new THREE.Vector3(),yaw:0};
  const add = (...args) => batch.shape(frame,...args);
  const iron=0x333a3c, brass=0xcc9452, enamel=0x486774;
  const pipe=(x,y,z,w,h,d,tint=iron,rot={})=>add('metal',x,y,z,w,h,d,tint,{cylinder:true,...rot});
  switch (kind) {
    case 'chair':
      for (const side of [-1,1]) {
        for (const z of [-.36,.36]) {
          pipe(side*.41,-.42,z,.064,.88,.064,iron,{rz:side*.066});
          pipe(side*.44,-.85,z,.082,.11,.082,0x221e22);
        }
        pipe(side*.39,.32,-.38,.057,1.05,.057);
        pipe(side*.39,-.23,0,.044,.78,.044,brass,{rx:Math.PI/2});
        for(const y of [.43,.71]) pipe(side*.39,y,-.30,.048,.19,.048,brass,{rx:Math.PI/2});
      }
      for(let i=0;i<4;i++)add('plank',0,0,i*.216-.32,1.01,.092,.207,0xac6236);
      for(const y of [.43,.71])add('plank',0,y,-.34,1.03,.26,.092,0xb66b40);
      pipe(.41,.21,.34,.06,.44,.06);
      add('timber',.24,.44,.43,1.21,.092,.72,0xd49050);
      for(let i=0;i<2;i++){
        add('timber',.32,.55+i*.112,.46,.47,.11,.5,i?0x285065:0x932e20,{ry:.25*i});
        add('plaster',.33,.55+i*.112,.46,.47,.068,.51,0xefdebc,{ry:.25*i});
      }
      break;
    case 'locker':
      add('metal',0,0,-.08,1.12,2.84,.84,enamel);
      add('metal',0,0,.345,1,2.71,.031,0x121a23);
      for(const y of [-1.32,-.34,.71,1.32])add('rustedMetal',0,y,.42,1.05,.042,.23,brass);
      for(const y of [-1,.1,1])pipe(-.51,y,.49,.084,.26,.084,brass);
      add('metal',-.06,0,.77,1,2.68,.064,0x7396a0,{ry:-.57});
      for(const y of [-1.12,.74])for(let j=0;j<5;j++)
        add('metal',-.088,y+j*.076,.818,.65,.041,.056,iron,{ry:-.57,rx:.14});
      add('metal',.21,-.06,1.035,.1,.33,.09,brass,{ry:-.57});
      add('lightPanel',-.09,.42,.82,.31,.144,.018,0xdcc591,{ry:-.57});
      for(const x of [-.49,.49])add('rustedMetal',x,0,-.525,.054,2.78,.043,iron);
      break;
    case 'gate':
      for(const y of [-.67,.43,.62])add('rustedMetal',0,y,0,3.5,.085,.119,iron);
      for(let j=-5;j<=5;j++){
        const x=j*.334,h=1.86-.018*j*j;
        pipe(x,h*.5-.86,0,.068,h,.068);
        add('metal',x,h-.77,0,.17,.25,.17,brass,{cone:true});
        for(const y of [-.67,.62])pipe(x,y,.064,.095,.044,.095,brass,{rx:Math.PI/2});
      }
      add('metal',0,-.05,.07,.84,.84,.069,brass,{rz:Math.PI/4});
      add('metal',0,-.05,.11,.72,.72,.035,0x732d23,{rz:Math.PI/4});
      for(const rz of [-.78,.78])add('lightPanel',0,-.05,.15,.68,.12,.02,0xffd692,{rz});
      break;
    case 'clock':
      pipe(0,0,0,2.7,.34,2.7,brass,{rx:Math.PI/2});
      for(const sign of [-1,1]){
        frame.yaw=sign<0?Math.PI:0;
        callingDial(add,0,0,.24,1.24,0xffdf96,false,[-Math.PI/2,-Math.PI/12]);
      }
      break;
    case 'stretcher':
      add('metal',0,-.16,0,1.38,.13,3.21,iron);
      add('plaster',0,0,0,1.32,.24,3.08,0xbec5b0);
      add('plaster',0,.19,-1.09,.57,.14,.38,0xede3cd,{foliage:true});
      for (const x of [-.63,.63]) {
        for(const z of [-1.46,1.46]){
          pipe(x,-.2,z,.077,1.32,.077,brass);
          pipe(x,-.9,z,.32,.09,.32,iron,{rz:Math.PI/2});
          pipe(x,-.9,z,.17,.12,.17,brass,{rz:Math.PI/2});
        }
        for(const y of [-.55,.36])pipe(x,y,0,.054,3,.054,iron,{rx:Math.PI/2});
      }
      for(const z of [-.41,.68])add('timber',0,.13,z,1.35,.05,.16,0x6d3d28);
      break;
    default: throw Error('Unknown Free Fall prop '+kind);
  }
  const parts=batch.finish(root,'fall-'+kind);
  const box=new THREE.Box3().setFromObject(parts);
  parts.position.sub(box.getCenter(new THREE.Vector3()));
  protectTrackResources(root);
  fallPropCache.set(kind,root);
  return root.clone();
}

function fallLanding(b,r){
  const f={origin:new THREE.Vector3(),yaw:0}, add=(...a)=>b.shape(f,...a);
  // A lantern in the keeper's house and a broken stair climbing out of the surf.
  add('plaster',-10,21,6,9,5,6,0xdbbc91);
  for(const side of [-1,1]){
    add('roof',-10+side*2.5,24.5,6,5.92,.55,7.4,0x7d3024,{rz:-side*.43});
    for(const z of [4.6,7.4])add('lightPanel',-10+side*4.52,21.3,z,.09,1.7,1.26,0xffbd66);
    for(const x of [-13,-7]){
      add('timber',x,21.2,9.05,1.85,2,.18,0x352927);
      add('lightPanel',x+side*.36,21.2,9.18,.56,1.63,.09,0xffd98b);
    }
  }
  add('brick',-12.5,25,4.5,1.18,4,1.26,0x813f30);
  add('timber',-10,20.4,9.04,1.35,3.54,.28,0x594236);
  // Risers and stone supports follow the steps all the way to the door.
  for(let j=0;j<40;j++){
    const u=j/39,z=32-22.7*u,x=-6-4*u;
    const slope=1-((x+4)/32.4)**2-((z+4)/25.2)**2;
    const y=Math.max(2.7+u*19,slope>0?4.86+17.28*Math.sqrt(slope):0);
    add('saltStone',x,y/2-.4,z,3.18,y+.48,.73,0x706656);
    add('plank',x,y,z,3.43,.24,.74,0xb58d66);
    if(j%4===0)for(const side of [-1,1])add('plank',x+side*1.52,y-.23,z,.22,3.46,.24,0x504038);
  }
  for(let j=0;j<86;j++){
    const a=r()*Math.PI*2,dist=.45+.54*r(),x=-4+32.4*dist*Math.cos(a),z=-4+25.2*dist*Math.sin(a);
    if(z>6 && Math.abs(x+10-(z-9)*.18)<3.9)continue;
    const y=4.5+17.28*Math.sqrt(1-dist*dist);
    add('stoneRough',x,y-.68,z,2+r()*3,1.65+r()*2,2+r()*2,
      [0x33493c,0x465843,0x536248,0x424a46][j%4],{crown:true,rz:r()*.5});
  }
  for(let j=0;j<41;j++){
    const a=j*2.4,h=2+r()*6;
    add('stoneRough',Math.cos(a)*32,h*.27,Math.sin(a)*28,2+r()*3,h,2+r()*2,
      j%3===0?0x4d545a:0x353e45,{crown:true,rz:r()*.5});
  }
  // The undertow uncovers the rock below the beach. Carry each basalt
  // column well below the deepest water displacement.
  add('stoneRough',0,-14,0,70,28,70,0x202e35,{cylinder:true});
  for(let i=0;i<43;i++){
    const a=i*Math.PI*2/43;
    add('stoneRough',34*Math.cos(a),-10,34*Math.sin(a),3+r()*2,11+r()*3,4+r()*2,
      i%3===0?0x313e43:0x252e37,{crown:true,rz:.08*r()});
  }
  // Catwalk rails and windows on the lighthouse.
  for(let i=0;i<16;i++){
    const a=Math.PI*i/8,x=4+2.75*Math.cos(a),z=2+2.75*Math.sin(a);
    add('metal',x,34.83,z,.102,1.35,.102,0x302c2a);
    add('metal',x,35.46,z,.13,.14,1.16,0x403e38,{ry:-a});
  }
  for(const y of [22,26,30])add('glass',4,y,4.18,.85,1.4,.42,0x192c37);
}

// Allocate more vertices near the swimmer and the vortex without increasing
// the old 120 x 120 grid's triangle count. The outer edge remains at 380 m.
function fallOceanGrid(){
  const geo=new THREE.PlaneGeometry(760,760,120,120);
  const pos=geo.attributes.position;
  const warp=v=>v*(.105+.895*(v/380)**2);
  for(let i=0;i<pos.count;i++)pos.setXY(i,warp(pos.getX(i)),warp(pos.getY(i)));
  geo.rotateX(-Math.PI/2);
  return geo;
}

// Recycle spray inwards, rather than rotating a rigid disk of points.
// Vertical displacement follows the same raised lip as the water mesh.
function fallSpindrift(time,amount,radius,depth){
  const spray=FF.surfSpray,xyz=FF.surfSprayPos;
  for(let i=0;i<xyz.length;i+=3){
    const phase=(i*.618034+time*(.13+.014*(i%7)))%1;
    const a=i*2.4+phase*phase*4.8+time*.54;
    const f=.79-.68*phase,r=radius*f;
    const rim=.22*Math.exp(-((f-.58)**2)*12.96);
    xyz[i]=r*Math.cos(a);
    xyz[i+1]=amount*depth*(rim-Math.exp(-f*f*5.2))+.34+Math.sin(Math.PI*phase)*(1+i%9*.44);
    xyz[i+2]=r*Math.sin(a);
  }
  spray.geometry.attributes.position.needsUpdate=true;
}

// One abyssal animal. The vertical axis runs from the neck into the ankle.
// Four hinged plates around a lamprey throat share the same geometry.
function buildFallMaw(){
  const head=new THREE.Group(), jaws=[], tendrils=[];
  const pores=FF.oceanMat.uniforms.uField.value;
  const skin=new THREE.MeshStandardMaterial({color:0x192431,map:pores,bumpMap:pores,bumpScale:.044,roughness:.37,metalness:.19});
  const gum=new THREE.MeshStandardMaterial({color:0x54182c,map:pores,bumpMap:pores,bumpScale:.024,roughness:.42,emissive:0x100414});
  const iris=new THREE.MeshBasicMaterial({color:0xd7d978});
  const pupil=new THREE.MeshBasicMaterial({color:0x130b19});
  const orb=new THREE.SphereGeometry(1,22,16);
  function bulb(group,mat,x,y,z,w,h,d){
    const m=new THREE.Mesh(orb,mat);
    m.position.set(x,y,z);m.scale.set(w,h,d);group.add(m);
    return m;
  }
  // Flared neck with contracting rings and a dark recessed centre.
  const profile=[[.48,-7],[.32,-3],[.52,-1.6],[.71,-1.2],[.82,-.85],
    [.76,-.69],[.83,-.63],[.76,-.56],[.82,-.48],[.77,-.31],[.58,-.24],[.24,-.65],[.01,-.67]];
  const neck=new THREE.Mesh(new THREE.LatheGeometry(profile.map(([r,y])=>new THREE.Vector2(r,y)),40),skin);
  head.add(neck);
  bulb(head,pupil,0,-.36,0,.6,.19,.6);
  for(let i=0;i<3;i++){
    const ring=new THREE.Mesh(new THREE.TorusGeometry(.31+i*.13,.046,8,36),gum);
    ring.rotation.x=Math.PI/2;ring.position.y=-.18+i*.054;head.add(ring);
  }
  const plate=new THREE.Group();
  bulb(plate,skin,0,.25,0,.45,.48,.234);
  bulb(plate,gum,0,.34,-.14,.385,.399,.16);
  // Two irregular rows of curved, inward-pointing hooks in one batch.
  const b=new EnvironmentBatch(), f={origin:new THREE.Vector3(),yaw:0};
  const tooth=new THREE.ConeGeometry(.5,1,8,4);
  const pos=tooth.attributes.position;
  for(let i=0;i<pos.count;i++)pos.setZ(i,pos.getZ(i)-1.22*(.5+pos.getY(i))**2);
  tooth.computeVertexNormals();
  for(let i=-4;i<=4;i++){
    const h=i%2===0?.375:.24;
    b.shape(f,'saltStone',i*.074,.75-.014*i*i,-.17,.109,h,.108,0xbeab89,
      {geometry:tooth,rx:-.54,rz:i*.075});
    b.shape(f,'saltStone',i*.068,.52-.011*i*i,-.28,.065,h*.62,.063,0xe9be93,
      {geometry:tooth,rx:-.75,rz:i*.075});
  }
  b.finish(plate,'barbs');tooth.dispose();
  // Rows of small recessed photophores break up the ridged shell.
  for(const side of [-1,1]){
    for(let i=0;i<3;i++){
      const x=side*(.092+i*.073), y=.49-i*.061;
      const ridge=bulb(plate,skin,x,y-.122,.147,.073,.267,.083);
      ridge.rotation.z=side*.29;
      bulb(plate,pupil,x,y,.206,.065,.071,.042);
      bulb(plate,iris,x,y+.008,.239,.021,.046,.012).rotation.z=side*.41;
    }
  }
  for(let j=0;j<4;j++){
    const mount=new THREE.Group(),jaw=plate.clone();
    mount.rotation.y=j*Math.PI*.5+.18;
    jaw.position.set(0,-.29,.61);
    mount.add(jaw);head.add(mount);jaws.push(jaw);
  }
  for(let i=0;i<8;i++){
    const root=new THREE.Group(),path=[];
    root.rotation.y=i*Math.PI*.25+.49;
    const dir=i%2?1:-1;
    for(let j=0;j<=14;j++){
      const v=j/14;
      path.push(new THREE.Vector3(dir*(.48*Math.sin(5*v)+.47*v),
        -1.42+v*(i%3===0?1.98:1.44)+.3*Math.sin(8*v+i),
        .34+1.32*v+.32*Math.sin(4*v)));
    }
    const tube=new THREE.TubeGeometry(new THREE.CatmullRomCurve3(path),32,.187,9,false);
    const p=tube.attributes.position;
    for(let j=0;j<=32;j++){
      const center=tube.parameters.path.getPointAt(j/32),scale=1-.97*(j/32)**1.42;
      for(let k=0;k<=9;k++){
        const idx=j*10+k,v=new THREE.Vector3().fromBufferAttribute(p,idx).sub(center).multiplyScalar(scale).add(center);
        p.setXYZ(idx,v.x,v.y,v.z);
      }
    }
    tube.computeVertexNormals();
    root.add(new THREE.Mesh(tube,skin));
    for(const j of [6,8,10]){
      const v=path[j];
      bulb(root,iris,v.x,v.y+.084,v.z,.036,.031,.042);
    }
    head.add(root);tendrils.push(root);
  }
  const lure=new THREE.PointLight(0x42ced1,1.32,4);
  lure.position.set(.85,.86,-.6);head.add(lure);
  head.userData={jaws,tendrils};
  return head;
}
function animateFallMaw(head,seconds,thrash){
  const {jaws,tendrils}=head.userData;
  const lunge=dreamSmooth(.34,1.04,seconds),grip=dreamSmooth(.94,1.17,seconds);
  head.position.set(.22,-1.56-3.9*(1-lunge),0);
  head.rotation.y=.36*(1-grip)+Math.sin(seconds*2.8)*.064;
  for(let i=0;i<4;i++)jaws[i].rotation.x=.51-.91*grip+.065*Math.sin(5*seconds+i)+thrash*.15;
  for(let i=0;i<tendrils.length;i++){
    const arm=tendrils[i];
    arm.rotation.x=.27*Math.sin(seconds*2.9+i*1.41)-.31*grip;
    arm.rotation.z=.28*Math.cos(seconds*2.3+i*2.2);
  }
}

// Short real-time shots. No wall-clock callbacks or Free Fall session state.
function updateFinalOcean(time,amount,height,pose,waveHeight,waveS=0){
  if(!finalRun.ocean){
    const ocean=new THREE.Mesh(fallOceanGrid(),createFallOceanMaterial(flightNoise()));
    scene.add(ownTrackRoot(ocean));
    finalRun.ocean=ocean;
  }
  const ocean=finalRun.ocean,u=ocean.material.uniforms;
  ocean.visible=true;
  ocean.position.copy(finalPoint(pose,0,height));
  ocean.rotation.y=pose.yaw;
  u.uTime.value=time;
  u.uFlow.value=time*(reduceMotion?.4:2.4);
  u.uVortex.value=amount;
  u.uVortexCenter.value.set(pose.x,pose.z);
  u.uVortexRad.value=46;
  u.uWaveAmp.value=.46;
  u.uEldritch.value=amount*.57;
  u.uFogColor.value.copy(scene.background);
  u.uFogDensity.value=scene.fog.density*.72;
  const forward=finalPoint(pose,0,0,waveS);
  u.uBreakerDir.value.set(Math.sin(pose.yaw),Math.cos(pose.yaw));
  u.uBreaker.value.set(forward.x*u.uBreakerDir.value.x+forward.z*u.uBreakerDir.value.y,waveHeight);
}
function beginFinalScene(kind,hazard){
  state='final_scene';
  finalRun.scene={kind,hazard,age:0,from:P.position.clone(),fp:FP};
  // The road stays resident during this shot. Keep its actual Meshy actor.
  if(kind==='mistake'){
    finalRun.scene.junction=segs.find(s=>s.finalFork===hazard);
    finalRun.scene.entryCamera=cam.position.clone();
    finalRun.scene.entryView=cam.quaternion.clone();
  }
  if(kind==='pit')finalRun.scene.from=finalPoint(finalPose(dist),px,py);
  FP=false;
  updatePlayerAppearance();
  runnerSprint.cancel();
  P.visible=true;D.visible=false;
  finalRun.watching=false;
  slide=vy=py=0;
  vortexFx.amt=0;
  finalPrompts();
  syncHudVisibility();
  syncHorrorCue(null);
  updatePursuerAudio(0,false);
  thump(.69);
  if(kind==='descent'){
    finalRun.scene.from=finalPoint(finalPose(LAST_ROAD.drop),px,P.position.y);
    finalRun.scene.swimContacts=[{armed:false,age:-1,position:new THREE.Vector3(),entries:0},{armed:false,age:-1,position:new THREE.Vector3(),entries:0}];
    finalRun.eye=makeFinalEye(73);
    scene.add(ownTrackRoot(finalRun.eye));
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.BufferAttribute(new Float32Array(640*3),3));
    const cv=document.createElement('canvas');cv.width=cv.height=32;
    const ctx=cv.getContext('2d'),gradient=ctx.createRadialGradient(16,16,0,16,16,15.5);
    gradient.addColorStop(0,'rgba(255,255,255,.94)');
    gradient.addColorStop(.32,'rgba(228,249,255,.75)');
    gradient.addColorStop(.73,'rgba(192,235,248,.32)');
    gradient.addColorStop(1,'rgba(192,235,248,0)');
    ctx.fillStyle=gradient;ctx.fillRect(0,0,32,32);
    finalRun.surf=new THREE.Points(geo,new THREE.PointsMaterial({
      color:0xd5f4ff,map:new THREE.CanvasTexture(cv),transparent:true,depthWrite:false,size:.11,
      opacity:.82,alphaTest:.025}));
    finalRun.surf.frustumCulled=false;
    scene.add(ownTrackRoot(finalRun.surf));
  }
}
function endFinalScene(){
  const shot=finalRun.scene;
  if(!shot)return;
  FP=shot.fp;
  if(shot.junction)shot.junction.finalWatcher.body.visible=false;
  if(curCfg().id==='act4_finale')D.visible=true;
  updatePlayerAppearance();
  P.rotation.set(0,0,0,'XYZ');
  P.scale.setScalar(1);
  finaleCaptureGroup.visible=false;
  finalRun.watching=false;
  finalRun.scene=null;
}
function updateFinalScene(dt){
  const shot=finalRun.scene;
  shot.age+=dt;t+=dt;phase+=dt*13;
  updateMixers(dt);
  const a=shot.age;
  const flying=shot.kind==='descent'&&a>=FINAL_DESCENT.release&&a<FINAL_DESCENT.impact||shot.kind==='pit';
  animatePlayerFrame(dt,0,{state:'play',py:flying?1.2:0,vy:-5,speed:shot.kind==='mistake'||shot.kind==='descent'&&a<FINAL_DESCENT.release?12:0,pxVel:0});
  if(flying){
    const b=activePlayerModel?.userData.rigBones;
    if(b){
      playerPoseAxes();
      for(const side of ['Left','Right']){
        const w=Math.sin(8*a)*(side==='Left'?1:-1);
        aimPlayerSegment(b,side+'Arm',side+'ForeArm',84+w*35,false,.95,side==='Left'?-42:42);
        aimPlayerSegment(b,side+'ForeArm',side+'Hand',135+w*30,false,.9);
        aimPlayerSegment(b,side+'UpLeg',side+'Leg',17+w*23,false,.74);
      }
    }
  }
  if(shot.kind==='mistake')finalWrongWay(shot,dt);
  else if(shot.kind==='descent')finalDescent(shot,dt);
  else if(shot.kind==='pit')finalSink(shot);
  else{
    updateFinaleCapture(curSeg.sample(segS),a);
    const held=finalSmooth(.72,1.42,a);
    P.rotation.x=-held*.64;
    P.position.y=-held*.21;
    const road=finalPose(dist);
    cam.position.copy(finalPoint(road,px+1.45,2.57,-6+2.6*held));
    cam.lookAt(finalPoint(road,px,1.35,.32));
    if(a>=3.1){endFinalScene();playWinEndingVideo(LV);}
  }
  skyGroup.position.copy(cam.position);
}
function finalWrongWay({age:a,hazard:f,from,junction,entryCamera,entryView},dt){
  const flee=finalSmooth(1.22,2.22,a),caught=finalSmooth(2,3.29,a);
  const s=12*finalSmooth(-.25,1.28,a)-6*flee;
  const road=finalForkPose(f,s,f.blocked);
  const start=finalPoint(road).lerp(from,1-finalSmooth(0,.8,a));
  updateFinalWatcher(junction,f.d,reduceMotion||reduceFlashes,dt,a);
  const {eye}=junction.finalWatcher;
  // Dissolve the depth-tested halo into the protected pass on the same bone.
  eye.material.uniforms.gain.value=1-finalSmooth(0,.64,a);
  eye.visible=a<.64;
  const center=eye.position;
  P.position.copy(start).lerp(center,caught);
  P.rotation.set(-.27*caught,road.yaw+Math.PI*finalSmooth(1,1.56,a),caught*1.7);
  P.scale.setScalar(1-.98*caught);
  // Stay at the mouth when the runner turns back. Following his retreat
  // would make the approaching body shrink on screen halfway through.
  const mouth=finalPoint(f.origin,f.blocked*1.9,2.8+1.6*caught,-1.7);
  cam.position.copy(entryCamera).lerp(mouth,finalSmooth(0,1.45,a));
  const aim=P.position.clone().add(new THREE.Vector3(0,2.15,0)).addScaledVector(fwdVec(road.yaw),3);
  cam.lookAt(aim.lerp(center,caught));
  cam.quaternion.slerp(entryView,1-finalSmooth(0,.48,a));
  if(a>=3.32)die(null,'pursuer_caught');
}
function finalSink({age:a,from,hazard}){
  const road=finalPose(hazard.d),delta=from.clone().sub(finalPoint(road));
  const x=delta.dot(rightVec(road.yaw)),s=delta.dot(fwdVec(road.yaw));
  const fall=Math.min(1,a/2.45),pull=finalSmooth(.64,2.45,a);
  const center=finalPoint(road,0,-FINAL_PIT.depth,12);
  const height=from.y-FINAL_PIT.depth*fall**1.55;
  P.position.copy(finalPoint(road,x*(1-pull),height,s+(12-s)*pull));
  P.rotation.set(-.4-1.1*pull,road.yaw+(reduceMotion?0:pull*5.3),.76*pull);
  P.scale.setScalar(1-.98*finalSmooth(1.85,2.45,a));
  // Follow through the actual opening, then look down into the cavern.
  // No lateral motion across the road until both body and camera clear it.
  const through=finalSmooth(.25,1.18,a),chase=finalSmooth(1.05,2.4,a);
  const camX=x*(1-chase)+.7*chase;
  const camS=s+Math.max(.6,1.9*(1-through))+(12-s)*chase;
  cam.position.copy(finalPoint(road,camX,height+3.8-1.2*through,camS));
  cam.lookAt(P.position.clone().lerp(center,.14+.26*pull));
  if(a>=2.58)die(null,'pursuer_caught');
}
// Sample exactly the position AND crest displacement used by the ocean vertex
// shader. The swimmer is transported by that surface, never a ballistic arc.
function finalWaterAt(road,x,s,wave,waveS,time=t){
  const p=finalPoint(road,x,0,s);
  const lateral=p.dot(rightVec(road.yaw));
  const band=(waveS-s+Math.sin(lateral*.18)+.35*Math.sin(lateral*.54+time))*.19;
  const ridge=wave*Math.exp(-band*band);
  const height=-1.35+.46*ffWave(p.x,p.z,time)+ridge;
  return {s:s+.48*ridge,y:height,ridge};
}
// Third-person freestyle (front crawl) wrist trajectory relative to shoulder
// in units of full arm reach: [phase, out, up, forward].
const FINALE_CRAWL_KEYS=[
  [0.00, .24,  .04,  .88], // water entry ahead of shoulder
  [0.14, .22, -.24,  .76], // catch & forearm pitch down
  [0.34, .28, -.56,  .16], // deep power pull beneath chest
  [0.54, .32, -.34, -.60], // push past hip
  [0.66, .46,  .08, -.48], // clean exit, elbow leading
  [0.80, .52,  .34,  .10], // high-elbow recovery over water
  [0.92, .34,  .22,  .68], // forward reach before entry
  [1.00, .24,  .04,  .88]
];
function finaleCrawlArm(phase,side,upperLen,foreLen){
  const p=((phase%1)+1)%1;
  let i=0;while(i<FINALE_CRAWL_KEYS.length-2&&p>FINALE_CRAWL_KEYS[i+1][0])i++;
  const a=FINALE_CRAWL_KEYS[i],c=FINALE_CRAWL_KEYS[i+1],h=finalSmooth(a[0],c[0],p);
  const reach=upperLen+foreLen;
  const tx=side*(a[1]+(c[1]-a[1])*h)*reach;
  const ty=(a[2]+(c[2]-a[2])*h)*reach;
  const tz=(a[3]+(c[3]-a[3])*h)*reach;
  const rawDist=Math.hypot(tx,ty,tz)||1e-4;
  const minDist=Math.max(.14,Math.abs(upperLen-foreLen)+.05);
  const distClamped=Math.min(reach*.975,Math.max(minDist,rawDist));
  const ax=tx/rawDist,ay=ty/rawDist,az=tz/rawDist;
  const wx=ax*distClamped,wy=ay*distClamped,wz=az*distClamped;
  // Elbow points outward/slightly down during underwater pull, and lifts high
  // above the water during recovery.
  const recovery=finalSmooth(.58,.72,p)*(1-finalSmooth(.90,1,p));
  const px=side*(.92-.22*recovery),py=-.26+1.24*recovery,pz=-.18+.12*recovery;
  const dot=px*ax+py*ay+pz*az;
  let ox=px-dot*ax,oy=py-dot*ay,oz=pz-dot*az;
  const on=Math.hypot(ox,oy,oz)||1e-4;
  ox/=on;oy/=on;oz/=on;
  const along=(upperLen*upperLen-foreLen*foreLen+distClamped*distClamped)/(2*distClamped);
  const bend=Math.sqrt(Math.max(0,upperLen*upperLen-along*along));
  const ex=ax*along+ox*bend,ey=ay*along+oy*bend,ez=az*along+oz*bend;
  return {
    upper:[ex,ey,ez],
    fore:[wx-ex,wy-ey,wz-ez],
    recovery,phase:p
  };
}
function finaleSwimPose(shot,dt,road,strength,wave=0,waveS=0){
  const b=activePlayerModel?.userData.rigBones;
  if(!b)return;
  const time=Math.max(0,shot.age-FINAL_DESCENT.surface),cycle=time*.86;
  const right=rightVec(road.yaw),forward=fwdVec(road.yaw),up=new THREE.Vector3(0,1,0);
  // Authentic front-crawl body roll around the spine axis synchronized with strokes.
  const rollWave=reduceMotion?0:Math.sin((cycle-.5)*Math.PI*2)*strength;
  const surfTilt=reduceMotion?0:Math.sin(time*3.2)*7*(1-strength);
  rotatePlayerBoneWorld(b,'Hips',forward,rollWave*14+surfTilt);
  rotatePlayerBoneWorld(b,'Spine',forward,rollWave*7);
  rotatePlayerBoneWorld(b,'Spine1',forward,rollWave*6);
  rotatePlayerBoneWorld(b,'Spine2',forward,rollWave*5);
  playerPoseAxes();
  // Slight upper-back extension keeps the chin/head skimming the surface.
  aimPlayerSegment(b,'Spine1','Spine2',-5-3*(1-strength),true,.75);
  aimPlayerSegment(b,'Spine2','Neck',-11-5*(1-strength),true,.82);
  // Subtle breathing turn on alternating strokes while keeping gaze forward.
  const breath=reduceMotion?0:finalSmooth(.18,.42,(cycle*.5)%1)*(1-finalSmooth(.46,.68,(cycle*.5)%1))*strength;
  const headDir=forward.clone().multiplyScalar(1).addScaledVector(up,.34+.12*breath).addScaledVector(right,.32*breath);
  aimPlayerDirection(b,'Neck','Head',headDir,.85);
  const toWorld=v=>right.clone().multiplyScalar(v[0]).addScaledVector(up,v[1]).addScaledVector(forward,v[2]);
  for(const [i,side] of ['Left','Right'].entries()){
    const sign=i===0?-1:1;
    const armB=b[side+'Arm']?.bone,foreB=b[side+'ForeArm']?.bone,handB=b[side+'Hand']?.bone;
    const upperLen=armB&&foreB?Math.max(.22,armB.getWorldPosition(new THREE.Vector3()).distanceTo(foreB.getWorldPosition(new THREE.Vector3()))):.30;
    const foreLen=foreB&&handB?Math.max(.20,foreB.getWorldPosition(new THREE.Vector3()).distanceTo(handB.getWorldPosition(new THREE.Vector3()))):.27;
    const k=finaleCrawlArm(cycle+(i===1?.5:0),sign,upperLen,foreLen);
    const upper=toWorld(k.upper),fore=toWorld(k.fore);
    if(strength<1){
      // Smooth dynamic surf-bracing posture as the big wave carries the swimmer.
      const braceUp=right.clone().multiplyScalar(sign*.44).addScaledVector(up,-.08).addScaledVector(forward,.52);
      const braceFore=right.clone().multiplyScalar(sign*.14).addScaledVector(up,-.16).addScaledVector(forward,.76);
      upper.lerp(braceUp,1-strength);
      fore.lerp(braceFore,1-strength);
    }
    // Elevate & protract the clavicle slightly during forward reach/recovery to avoid shoulder pinching.
    const reachAmt=Math.max(0,Math.cos(k.phase*Math.PI*2))*strength;
    rotatePlayerBoneWorld(b,side+'Shoulder',up,-sign*10*reachAmt);
    aimPlayerDirection(b,side+'Arm',side+'ForeArm',upper,1);
    aimPlayerDirection(b,side+'ForeArm',side+'Hand',fore,1);
    // 6-beat flutter kick with natural hip-to-knee-to-ankle phase lag.
    const kp=cycle*Math.PI*6+i*Math.PI;
    const kick=Math.sin(kp);
    const kneeFlex=Math.max(0,Math.sin(kp-.72));
    const thighSwim=-4+kick*(11+8*strength);
    const shinSwim=-11-18*kneeFlex*strength-5*kick*strength;
    const thigh=thighSwim*strength+14*(1-strength);
    const shin=shinSwim*strength-34*(1-strength);
    aimPlayerSegment(b,side+'UpLeg',side+'Leg',thigh,false,.95,sign*3);
    aimPlayerSegment(b,side+'Leg',side+'Foot',shin,false,.95);
    aimPlayerSegment(b,side+'Foot',side+'Toe',-22-7*Math.sin(kp-1.1),false,.85);
    const contact=shot.swimContacts[i];
    if(!handB)continue;
    handB.updateWorldMatrix(true,false);
    const tip=handB.getWorldPosition(new THREE.Vector3()).addScaledVector(fore.clone().normalize(),.12);
    const delta=tip.clone().sub(finalPoint(road));
    const x=delta.dot(right),s=delta.dot(forward),water=finalWaterAt(road,x,s,wave,waveS);
    if(contact.age>=0)contact.age+=dt;
    if(tip.y>water.y+.035)contact.armed=true;
    if(contact.armed&&tip.y<=water.y&&strength>.65){
      contact.armed=false;contact.age=0;contact.entries++;
      contact.position.copy(tip);contact.position.y=water.y;
      runSound?.variation('stroke',.29,i===0?-.32:.32);
    }
  }
}
function finalSpray(shot,road,wave,waveS,water){
  const a=shot.age,q=FINAL_DESCENT,surf=finalRun.surf;
  const pos=surf.geometry.attributes.position;
  let count=0;
  function point(p){if(count<640)pos.setXYZ(count++,p.x,p.y,p.z);}
  if(a>=q.impact&&a<q.surface+.22){
    const age=a-q.impact,rise=Math.sin(Math.PI*Math.min(1,age/1.14));
    for(let i=0;i<220;i++){
      const angle=i*2.4,rad=(.2+age*4.1)*Math.sqrt((i+.5)/220);
      point(finalPoint(road,rad*Math.cos(angle),-1.35+rise*(.55+2.4*(i%13)/12),1.65+rad*Math.sin(angle)));
    }
  }
  if(a>=q.surface&&a<q.catch){
    for(const contact of shot.swimContacts){
      if(contact.age<0||contact.age>.72)continue;
      const age=contact.age;
      for(let i=0;i<56;i++){
        const angle=i*2.4,rad=age*(.45+(i%11)*.13),y=age*(1.25+(i%9)*.22)-4.9*age*age;
        if(y<0)continue;
        point(contact.position.clone().add(new THREE.Vector3(rad*Math.cos(angle),y,rad*Math.sin(angle))));
      }
    }
    // Soft foaming churn tight behind the kicking feet and shoulders.
    if(water)for(let i=0;i<110;i++){
      const u=(i+.5)/110,trail=u*2.8;
      const spread=.18+u*.44,side=(i%2?1:-1)*(.14+.86*((i*37%19)/19));
      const x=side*spread+.12*Math.sin(i*1.9+t*5.5);
      const s=water.s-.12-trail;
      const churn=(1-u)*(.12*Math.abs(Math.sin(i*2.3+t*11))+.02);
      point(finalPoint(road,x,finalWaterAt(road,x,s,0,0).y+.02+churn,s));
    }
  }
  if(wave>.04){
    // Spray hugs the moving crest including its forward displacement.
    for(let i=0;i<260;i++){
      const p=(a*1.37+i*.618)%1,x=28*Math.sin(i*2.396);
      const s=waveS+1.5+3*p,w=finalWaterAt(road,x,s,wave,waveS);
      point(finalPoint(road,x,w.y+.16+wave*.3*Math.sin(Math.PI*p),w.s+1.4*p));
    }
  }
  pos.needsUpdate=true;surf.geometry.setDrawRange(0,count);surf.visible=count>0;
  surf.material.size=a<q.surface?.15:wave>.04?.12:.14;
  surf.material.opacity=a<q.surface?.84:wave>.04?.80:.56;
}
function finalDescent(shot,dt){
  const a=shot.age,q=FINAL_DESCENT,road=finalPose(LAST_ROAD.drop);
  const fall=Math.min(1,Math.max(0,(a-q.release)/(q.impact-q.release)));
  const abyss=1-finalSmooth(1.52,3.74,a);
  const whirl=finalSmooth(.8,2.61,a)*(1-finalSmooth(3.21,4.92,a));
  // Rebase after the camera has fallen well below the bridge. Until that
  // point the bridge and the swimmer occupy the same continuous world.
  const rebase=finalSmooth(1.8,q.impact,a),depth=86*(1-rebase);
  const motion=finalSurfMotion(a),{wave,waveS,sourceS,ride}=motion;
  const surface=a>=q.impact;
  scene.background.setHex(0x180f27).lerp(_tmpColC.setHex(0x716882),1-abyss);
  scene.fog.color.copy(scene.background);
  scene.fog.density=.004+.009*fall-.007*finalSmooth(3,5,a)+.007*finalSmooth(q.carried,q.landing,a);
  hemi.intensity=1.46;
  updateFinalOcean(t,whirl,-1.35-depth,road,wave,waveS);
  // Keep the dense central ocean grid around the moving crest.
  if(surface)finalRun.ocean.position.copy(finalPoint(road,0,-1.35-depth,sourceS));
  const ocean=finalRun.ocean.material.uniforms;
  ocean.uCoast.value.set(road.x,road.z,0);
  const eye=finalRun.eye;
  eye.position.copy(finalPoint(road,0,1-depth));
  eye.material.uniforms.gain.value=abyss;
  eye.visible=abyss>0&&a>.25;
  for(const seg of segs){
    const shore=seg.trackStart>=LAST_ROAD.beach;
    seg.group.visible=shore?a>=3.1:a<1.92;
    seg.group.position.y=shore?-depth:0;
    if(seg.finalBridge)updateFinalBridge(seg,a);
  }
  for(const o of [...obs,...sigs])o.m.visible=surface&&o.seg.trackStart>=LAST_ROAD.beach;
  if(a<q.release){
    const x=shot.from.clone().sub(finalPoint(road)).dot(rightVec(road.yaw));
    const move=1.45*finalSmooth(0,q.release,a),tilt=finalSmooth(.15,.95,a)*.36+finalSmooth(.30,1.65,a)*1.03;
    P.position.copy(finalPoint(road,x,shot.from.y-24*Math.sin(tilt),move));
    P.rotation.set(-tilt,road.yaw,.12*Math.sin(a*17),'YXZ');
    cam.position.copy(finalPoint(road,x*.6,P.position.y+3.4,-6+1.2*move));
    cam.lookAt(P.position.clone().add(new THREE.Vector3(0,1.07,0)).addScaledVector(fwdVec(road.yaw),3.4));
    if(!shot.snapped&&a>=.16){shot.snapped=true;thump(.84);}
  }else if(a<q.impact){
    const dive=finalSmooth(q.release,1.35,a),x=shot.from.clone().sub(finalPoint(road)).dot(rightVec(road.yaw));
    const tilt=finalSmooth(.15,.95,q.release)*.36+finalSmooth(.30,1.65,q.release)*1.03;
    const releaseY=shot.from.y-24*Math.sin(tilt);
    const y=releaseY-(86+releaseY+1.75)*fall**1.7+86*rebase;
    P.position.copy(finalPoint(road,x*(1-dive),y,1.45+.20*dive));
    P.rotation.set(-1.5*dive,road.yaw+(reduceMotion?0:.47*Math.sin(a*2)*dive),.36*dive*Math.sin(a*4),'YXZ');
    cam.position.copy(finalPoint(road,x*.6*(1-dive)+1.33*dive,y+3.4+3.6*dive,-4.3+4.1*dive));
    cam.lookAt(P.position.clone().add(new THREE.Vector3(0,.4-3*dive,0)).addScaledVector(fwdVec(road.yaw),3.25));
  }else if(a<q.surface){
    const rise=finalSmooth(q.impact,q.surface,a),sink=Math.sin(Math.PI*rise);
    const w=finalWaterAt(road,0,1.65,0,0);
    P.position.copy(finalPoint(road,0,w.y-.16-1.6*sink-.32*(1-rise),1.65));
    P.rotation.set(-1.46-.22*sink,road.yaw,0,'YXZ');
    const entry=finalSmooth(q.impact,q.impact+.6,a);
    cam.position.copy(finalPoint(road,1.33+1.6*entry,w.y+4.1-2.5*entry,1.65-3.4*entry));
    cam.lookAt(finalPoint(road,0,w.y-.2,1.75));
  }else if(a<q.landing){
    const w=finalWaterAt(road,0,sourceS,wave,waveS);
    const wTorso=finalWaterAt(road,0,sourceS+.95,wave,waveS);
    const s=Math.min(132,w.s),ground=s>=120?finalBeachHeight(LAST_ROAD.drop+s-96): -100;
    const shore=finalSmooth(124,132,s);
    const crest=Math.min(w.y+.11,Math.max(w.y-.09,Math.max(w.y,wTorso.y)-.07));
    const height=Math.max(crest,ground+.065);
    const slope=Math.max(-.22,Math.min(.28,Math.atan2(wTorso.y-w.y,.95)))*(1-shore);
    const pitch=-1.41+slope*.55-.06*ride+(reduceMotion?0:.04*Math.sin((a-q.surface)*Math.PI*1.72)*(1-ride));
    const yawSway=reduceMotion?0:.045*Math.sin((a-q.surface)*Math.PI*1.72)*(1-ride);
    P.position.copy(finalPoint(road,0,height,s));
    P.rotation.set(pitch,road.yaw+yawSway,0,'YXZ');
    finaleSwimPose(shot,dt,road,1-ride,wave,waveS);
    const side=finalSmooth(q.wave-.8,q.catch,a);
    const coastView=finalSmooth(q.carried,q.carried+1.5,a)*(1-finalSmooth(q.landing-2,q.landing,a));
    const cx=2.93+4.0*side,cs=s-3.4+6.2*side-9*coastView;
    const cw=finalWaterAt(road,cx,cs,wave,waveS);
    const camY=Math.max(height+1.85,cw.y+1.45,1.65*shore);
    cam.position.copy(finalPoint(road,cx,camY,cs));
    cam.lookAt(finalPoint(road,0,height+.4,s+.9+8*coastView));
    finalSpray(shot,road,wave,waveS,w);
    return;
  }else{
    const stand=finalSmooth(q.landing+.28,q.stand,a),turn=finalSmooth(q.stand+.7,q.escape-.12,a);
    const angle=Math.PI*(1-turn),body=finalSmooth(q.landing,q.stand,a);
    P.position.copy(finalPoint(road,0,.065*(1-stand),132));
    // First brace hands and draw a knee under the body, then stand and
    // turn to look at the monster. The player stays on the sand.
    const pitch=-1.51*(1-stand);
    P.rotation.set(pitch,road.yaw+Math.PI*finalSmooth(q.landing+.32,q.stand,a)*(1-turn),0,'YXZ');
    const b=activePlayerModel?.userData.rigBones;
    if(b&&stand<.999){
      playerPoseAxes();
      for(const [i,side] of ['Left','Right'].entries()){
        aimPlayerSegment(b,side+'Arm',side+'ForeArm',55,false,1-stand,i===0?-24:24);
        aimPlayerSegment(b,side+'ForeArm',side+'Hand',112,false,1-stand);
        aimPlayerSegment(b,side+'UpLeg',side+'Leg',i===0?58*body:24*body,false,1-stand);
        aimPlayerSegment(b,side+'Leg',side+'Foot',-74*body,false,1-stand);
      }
    }
    const old=finalPoint(road,0,-7+5*stand,97+14*finalSmooth(q.landing,q.escape,a));
    finalOldOne(old.x,old.y,old.z,road.yaw+Math.PI,dt);
    const reveal=finalSmooth(q.landing,q.stand,a);
    const camX=(6.93*(1-reveal)+1.6*reveal)*(1-turn)+6.2*Math.sin(angle);
    const camS=132+(2.8*(1-reveal)+6.2*reveal)*(1-turn)-6.2*turn;
    cam.position.copy(finalPoint(road,camX,1.82+1.48*turn,camS));
    cam.lookAt(finalPoint(road,0,.465+2.36*reveal-1.43*turn,132+(.9-6.9*reveal)*(1-turn)+6*turn));
    if(a>=q.escape)resumeFinalBeach();
  }
  if(finalRun.surf)finalSpray(shot,road,wave,waveS,null);
}
function resumeFinalBeach(){
  while(curSeg.trackStart<LAST_ROAD.beach){
    recordTrackTransition(curSeg,curSeg.next);
    curSeg=curSeg.next;
  }
  segS=FINAL_BEACH_CHECKPOINT-curSeg.trackStart;dist=FINAL_BEACH_CHECKPOINT;
  lane=1;px=py=vy=pxVel=slide=0;speed=9;inv=.72;
  releaseTrackRoot(finalRun.surf);releaseTrackRoot(finalRun.eye);
  finalRun.surf=finalRun.eye=null;
  endFinalScene();
  setTrackYaw(finalPose(dist).yaw);camB=1;
  state='play';
  if(checkpointsEnabled){
    captureRunCheckpoint(FINAL_BEACH_CHECKPOINT);
    const banner=$('tutBanner');
    if(banner){
      banner.textContent=LANG==='pt-BR'?'✦ Checkpoint alcançado · Praia':'✦ Checkpoint reached · Beach';
      banner.classList.add('on');
      scheduleRunTask(()=>banner.classList.remove('on'),2600);
    }
  }
  ensureTrackAhead();
  syncHudVisibility();
}

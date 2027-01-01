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
    finalRun.eye=makeFinalEye(73);
    scene.add(ownTrackRoot(finalRun.eye));
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.BufferAttribute(new Float32Array(420*3),3));
    finalRun.surf=new THREE.Points(geo,new THREE.PointsMaterial({
      color:0xc9f8ff,transparent:true,depthWrite:false,size:.14,blending:THREE.AdditiveBlending}));
    finalRun.surf.frustumCulled=false;
    scene.add(ownTrackRoot(finalRun.surf));
  }
}
function endFinalScene(){
  const shot=finalRun.scene;
  if(!shot)return;
  FP=shot.fp;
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
  const flying=shot.kind==='descent'&&a<9.5||shot.kind==='pit';
  animatePlayerFrame(dt,0,{state:'play',py:flying?1.2:0,vy:-5,speed:shot.kind==='mistake'?12:0,pxVel:0});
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
function finalWrongWay({age:a,hazard:f,from},dt){
  const flee=finalSmooth(1.22,2.22,a),caught=finalSmooth(2,3.29,a);
  const s=20*finalSmooth(-.25,1.28,a)-6*flee;
  const road=finalForkPose(f,s,f.blocked),monster=finalForkPose(f,29-flee*5,f.blocked);
  const start=finalPoint(road).lerp(from,1-finalSmooth(0,.8,a));
  finalOldOne(monster.x,0,monster.z,monster.yaw,dt);
  const center=vortexModel?.userData.bones?.Portal?.getWorldPosition(new THREE.Vector3())||
    finalPoint(monster,0,10);
  P.position.copy(start).lerp(center,caught);
  P.rotation.set(-.27*caught,road.yaw+Math.PI*finalSmooth(1,1.56,a),caught*1.7);
  P.scale.setScalar(1-.98*caught);
  cam.position.copy(finalPoint(road,f.blocked*2.2,2.8+3*caught,-6.5-6*caught));
  cam.lookAt(P.position.clone().add(new THREE.Vector3(0,1.85,0)).addScaledVector(fwdVec(road.yaw),3));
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
function finalSpray(a,pose,ridge,waveS){
  const surf=finalRun.surf;
  surf.visible=a>=5.17&&a<=9.75;
  if(!surf.visible)return;
  const pos=surf.geometry.attributes.position;
  for(let i=0;i<pos.count;i++){
    const p=(a*1.64+i*.618)%1,angle=i*2.4;
    const splash=a<5.98,rad=.64+4*p;
    const x=splash?rad*Math.cos(angle):32*Math.sin(angle);
    const pos3=finalPoint(pose,x,-1.2+11*p*(1-p)+(splash?0:ridge),
      splash?-rad*Math.sin(angle):waveS+ridge*.48-Math.sin(.18*x)-2*p);
    pos.setXYZ(i,pos3.x,pos3.y,pos3.z);
  }
  pos.needsUpdate=true;
  surf.material.opacity=.82*(1-finalSmooth(9,9.75,a));
}
function finalDescent({age:a,from},dt){
  const road=finalPose(LAST_ROAD.drop),impact=5.2;
  const fall=Math.min(1,a/impact),abyss=1-finalSmooth(1.42,3.74,a);
  const whirl=finalSmooth(.8,2.61,a)*(1-finalSmooth(3.21,4.92,a));
  // Translate the sea upward as the camera dives. By impact the beach and
  // sea are in their permanent coordinates, with the funnel fully closed.
  const depth=121*(1-fall*fall);
  const lift=finalSmooth(7.22,9.54,a);
  const wave=10.2*finalSmooth(5.78,7.12,a)*(1-finalSmooth(7.73,9.38,a));
  const waveS=-29+(a-5.6)*14.2;
  scene.background.setHex(0x180f27).lerp(_tmpColC.setHex(0x716882),1-abyss);
  scene.fog.color.copy(scene.background);
  scene.fog.density=.004+.009*fall;
  hemi.intensity=1.46;
  updateFinalOcean(t,whirl,-1.35-depth*.83,road,wave,waveS);
  const eye=finalRun.eye;
  eye.position.copy(finalPoint(road,0,1-depth*.83));
  eye.material.uniforms.gain.value=abyss;
  eye.visible=abyss>0;
  const surface=a>4.9;
  for(const seg of segs){
    seg.group.visible=surface?seg.trackStart>=LAST_ROAD.beach:a<1.08&&seg.trackStart<=LAST_ROAD.drop;
    if(seg.lastSection==='fall')updateBrokenRoad(seg,dist,a*1.68);
  }
  for(const o of [...obs,...sigs])o.m.visible=surface&&o.seg.trackStart>=LAST_ROAD.beach;
  finalSpray(a,road,wave,waveS);
  if(a<impact){
    const dive=finalSmooth(.06,1.09,a);
    P.position.copy(finalPoint(road,px*(1-dive),-fall*fall*20.57,1.65*dive));
    // Keep both the falling body and the closing funnel in frame.
    P.position.y+=20.57*fall**5;
    P.rotation.set(-1.5*dive,road.yaw+(reduceMotion?0:.47*Math.sin(a*2)),.36*dive*Math.sin(a*4));
    cam.position.copy(finalPoint(road,1.33*dive,P.position.y+3+4*dive,-6.2+6*dive));
    cam.lookAt(finalPoint(road,0,P.position.y+.4-3*dive,3.06));
  }else if(a<7.5){
    P.position.copy(finalPoint(road,0,-2.34+.28*Math.cos(a*5)));
    P.rotation.set(-.44,road.yaw+Math.PI,.16);
    cam.position.copy(finalPoint(road,2,.51,5));
    cam.lookAt(finalPoint(road,0,1.15+wave*.19,-4));
  }else if(a<9.54){
    const arc=Math.sin(Math.PI*lift);
    P.position.copy(finalPoint(road,0,-2.2*(1-lift)+10.4*arc+.27*lift,36*lift));
    P.rotation.set(-1.53*lift,road.yaw+Math.PI,reduceMotion?0:Math.PI*2*lift);
    cam.position.copy(finalPoint(road,7.1,3+7*arc,36*lift+6));
    cam.lookAt(P.position.clone().add(new THREE.Vector3(0,1,0)));
  }else{
    const stand=finalSmooth(9.94,11.4,a),turn=finalSmooth(12.52,14.02,a);
    const angle=Math.PI*(1-turn);
    P.position.copy(finalPoint(road,0,.27*(1-stand),36));
    P.rotation.set(-1.53*(1-stand),road.yaw+angle,0);
    const old=finalPoint(road,0,-7+5*stand,1+14*finalSmooth(9.5,14,a));
    finalOldOne(old.x,old.y,old.z,road.yaw+Math.PI,dt);
    cam.position.copy(finalPoint(road,6.2*Math.sin(angle)+1.6*(1-turn),1.52+1.78*turn,36-6.2*Math.cos(angle)));
    cam.lookAt(finalPoint(road,0,2.83-1.43*turn,36+6*Math.cos(angle)));
    if(a>=14.04)resumeFinalBeach();
  }
}
function resumeFinalBeach(){
  while(curSeg.trackStart<LAST_ROAD.beach){
    recordTrackTransition(curSeg,curSeg.next);
    curSeg=curSeg.next;
  }
  segS=12;dist=curSeg.trackStart+segS;
  lane=1;px=py=vy=pxVel=slide=0;speed=9;inv=.72;
  releaseTrackRoot(finalRun.surf);releaseTrackRoot(finalRun.eye);
  finalRun.surf=finalRun.eye=null;
  endFinalScene();
  setTrackYaw(finalPose(dist).yaw);camB=1;
  state='play';
  ensureTrackAhead();
  syncHudVisibility();
}

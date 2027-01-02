// Dedicated Finale suite. The caller supplies a fresh page with RAF drained.
const assert=require('node:assert/strict');
module.exports=async function finaleSmoke(page,saveImage){
  const errors=[];
  page.on('console',msg=>{if(msg.type()==='error'&&/shader|WebGLProgram/i.test(msg.text()))errors.push(msg.text());});
  const frames=await page.evaluate(async()=>{
    const frames={},g07=[];
    function g07Pair(label,targets){
      const quality=adaptiveGraphics.effective,size=R.getSize(new THREE.Vector2()),aspect=cam.aspect;
      const cost=()=>({calls:R.info.render.calls,triangles:R.info.render.triangles});
      try{
        for(const profile of ['low','high']){
          adaptiveGraphics.effective=profile;
          const [w,h]=profile==='low'?[390,844]:[960,540];
          R.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix();
          for(const enabled of [false,true]){
            for(const [root,kind] of targets)finalG07Skin(root,kind,enabled);
            R.info.reset();R.render(scene,cam);
            frames['g07-'+label+'-'+profile+'-'+(enabled?'after':'before')]=R.domElement.toDataURL('image/jpeg',.92);
            if(enabled){const after=cost(),before=g07.at(-1).before;
              if(after.calls!==before.calls||after.triangles!==before.triangles)throw Error('G07 added rendering batches');
              g07.at(-1).after=after;
            }else g07.push({label,profile,seed:runTrace.seed,distance:dist,before:cost()});
          }
        }
      }finally{
        for(const [root,kind] of targets)finalG07Skin(root,kind,true);
        adaptiveGraphics.effective=quality;R.setSize(size.x,size.y,false);cam.aspect=aspect;cam.updateProjectionMatrix();
      }
    }
    for(const id of ['mc_hat','old_one_vortex','monster_stalker'])await assetQueue.request(id,0,true);
    refreshEntityModels();
    // Recreate an encounter via the same F9 controls available to players.
    const preferences=[immortal,reduceMotion,highContrast,FP].join();
    toggleDebugMenu(true);
    $('debugLevel').value='act4_finale';$('debugLevel').onchange();
    $('debugStyle').value='story';$('debugOffset').value=340;$('debugSeed').value=0;
    $('debugStart').click();
    const expected=JSON.stringify(captureFinalRoadCheckpoint());
    dodge(-1);jump();update(.016);
    toggleDebugMenu(true);
    const frozen=t;update(.04);
    if(t!==frozen)throw Error('Debug did not suspend simulation');
    $('debugExport').click();
    const json=$('debugJson').value,packet=JSON.parse(json);
    if(packet.actions.map(e=>e.action).join()!=='left,jump'||packet.seed!==0||packet.offset!==340)
      throw Error('Missing run diagnostics');
    $('debugJson').value='{';$('debugImport').click();
    if(!isDebugOpen()||t!==frozen)throw Error('Invalid JSON restarted the game');
    $('debugJson').value=json;$('debugImport').click();
    if(isDebugOpen()||!debugRun||runTrace.actions.length||dist!==340||
        JSON.stringify(captureFinalRoadCheckpoint())!==expected||
        [immortal,reduceMotion,highContrast,FP].join()!==preferences)throw Error('Encounter mismatch');
    retryRun();
    if(dist!==340||runTrace.seed!==0||!debugRun)throw Error('Debug retry lost its start');
    start(13,false,'act4_finale');
    if(debugRun)throw Error('Debug flag leaked into normal play');
    setView(false);
    const originalVideo=playVideoCutscene;
    let video;
    playVideoCutscene=paths=>{
      video=paths[0];
      const expected=video.endsWith('/absorbed.mp4')?
        ['assets/videos/absorbed.mp4','assets/videos/ending-message.mp4']:['assets/videos/ending-manicomio.mp4'];
      if(JSON.stringify(paths)!==JSON.stringify(expected))throw Error('Wrong ending queue '+paths);
      state='video_cutscene';
    };
    function at(d){
      video=null;reset(d,{seed:13013});state='play';immortal=false;camB=1;update(.016);
    }
    function until(test,limit=500){
      for(let i=0;i<limit;i++){
        if(test())return;
        update(.04);
      }
      throw Error('Finale stuck at '+[dist,state,finalRun.scene?.kind,video]);
    }
    function frame(label){
      R.info.reset();renderMainFrame();
      if(!P.visible||!activePlayerModel?.visible||!P.matrixWorld.elements.every(Number.isFinite))throw Error('Invalid player at '+label);
      frames[label]=R.domElement.toDataURL('image/jpeg',.9);
    }
    at(22);frame('01-exit');
    // Set the fixture before streaming the junction. No actor is injected
    // once the road has been built.
    const originalPlan=planFinalForks;
    function approach(ordinary=false,blocked=1){
      planFinalForks=(...args)=>{
        const forks=originalPlan(...args);
        const first=forks[0];
        first.bend=1.62;
        for(const [key,value] of Object.entries({ordinary,blocked,gesture:first.gesture})){
          Object.defineProperty(first,key,{get(){
            if(dist<first.d-FINAL_INPUT_METERS)throw Error('Early encounter read: '+key);
            return value;
          }});
        }
        return forks;
      };
      try{at(340);}finally{planFinalForks=originalPlan;}
      return finalRun.forks[0];
    }
    // Stream a near junction before the primary GLB decodes. Re-read the
    // actual file and let the ordinary loader/mixer path finish the actor.
    delete ASSETS.old_one_vortex;
    const cold=approach(false,1);
    const pending=segs.find(s=>s.finalFork===cold).finalWatcher;
    if(pending.body.children.length||pending.eye.visible)throw Error('Temporary Old One');
    if(!await readCatalogAsset('old_one_vortex')||!finalMeshReady())throw Error('Meshy decode failed');
    until(()=>pending.body.visible);
    if(!pending.body.getObjectByName('NhalVeyrMesh')?.isSkinnedMesh||
       pending.anchor!==pending.body.getObjectByName('Portal')||pending.actor.currentClip!=='Pursue')
      throw Error('Wrong rig on first frame after cold load');
    frame('02-cold-first');
    // Reject any read during streaming, simulation, audio or rendering.
    // Test all three outcomes through the last frame before input opens.
    const cue=playForkAppearSfx;
    let cues=0;
    playForkAppearSfx=()=>{cues++;cue();};
    let f,junction,watcher,baseline;
    try{
      for(const [empty,side] of [[true,1],[false,-1],[false,1]]){
        f=approach(empty,side);
        junction=segs.find(s=>s.finalFork===f);
        watcher=junction.finalWatcher;
        if(junction.next||!watcher.eye.material.depthTest||
           !junction.wildArt?.group.getObjectByName('wild-understory')||
           !junction.group.getObjectByName('finale-cutbank'))throw Error('Incomplete fork');
        if(!empty&&side===1)frame('02a-before-reveal');
        until(()=>dist>=365);
        if(watcher.body.visible||watcher.eye.visible||cues||pendingFinalFork(dist)||
           chooseBranch(1)||$('forkTouchZones').classList.contains('on'))throw Error('Premature reveal');
        const snapshot=JSON.stringify([dist,cam.position,cam.quaternion,cam.fov,scene.fog.density,
          scene.background,hemi.intensity,vortexFx.amt,junction.samples,watcher.body.position,watcher.eye.position]);
        baseline??=snapshot;
        if(snapshot!==baseline)throw Error('Approach changed before reveal');
        until(()=>dist>=367);
        if(watcher.body.visible===empty||watcher.eye.visible===empty||
           !$('forkTouchZones').classList.contains('on')||cues!==1)throw Error('Incorrect reveal');
        if(!empty){
          const checkCharge=()=>{
            const s=finalChargeDistance(f.d-dist),p=finalForkPose(f,s,side);
            const pos=watcher.body.position;
            if(Math.hypot(pos.x-p.x,pos.z-p.z)>.001||watcher.actor.pose.records.length!==64||
               watcher.actor.currentClip!=='Pursue'||watcher.anchor!==watcher.body.getObjectByName('Portal'))throw Error('Wrong charge path or missing rig');
            return s;
          };
          const first=checkCharge();
          if(first<34)throw Error('Old One started too near');
          frame(side===1?'02-charge-start-left':'02-charge-start-right');
          junction.group.updateMatrixWorld(true);
          const bank=junction.group.getObjectByName('finale-cutbank');
          const ray=new THREE.Raycaster();
          const hidden=[watcher.body.position.clone().setY(4),watcher.eye.position].every(point=>{
            const delta=point.clone().sub(cam.position);
            ray.far=delta.length();ray.set(cam.position,delta.normalize());
            return ray.intersectObject(bank,true).length>0;
          });
          if(hidden)throw Error('Cutbank obscures reveal');
          until(()=>dist>=372);
          if(checkCharge()>=first-2)throw Error('Old One did not advance');
          frame(side===1?'02-left':'02-right');
        }
        cues=0;
      }
    }finally{playForkAppearSfx=cue;}
    const view=cam.position.clone(),fog=scene.fog.density,tint=scene.background.clone(),fov=cam.fov;
    vortexFx.amt=1;
    updateFinalRoad(0);
    if(vortexFx.amt!==0)throw Error('Pursuit vortex covered the fork');
    if(!view.equals(cam.position)||fog!==scene.fog.density||!tint.equals(scene.background)||fov!==cam.fov)
      throw Error('Old One changed the approach camera or atmosphere');
    until(()=>dist>=373);
    frame('02-fork');
    until(()=>dist>=381);
    const mesh=watcher.body.getObjectByName('NhalVeyrMesh'),portal=watcher.anchor;
    if(!mesh?.isSkinnedMesh||!pendingFinalFork(dist))throw Error('Missing Meshy or choice');
    let last=finalChargeDistance(f.d-dist);
    if(last<=24||last>=27)throw Error('Old One did not leave time to choose');
    frame('02-decision');
    // No input commits at the crossing, without switching to the D pursuer.
    let firstSample=true;
    until(()=>{
      if(finalRun.scene?.kind==='mistake')return true;
      const s=finalChargeDistance(f.d-dist),pose=finalForkPose(f,s,f.blocked);
      const pos=watcher.body.position;
      if((s>=last&&!firstSample)||last-s>1.5||Math.hypot(pos.x-pose.x,pos.z-pose.z)>.001||
          watcher.body.getObjectByName('NhalVeyrMesh')!==mesh||watcher.anchor!==portal)
        throw Error('Discontinuity before crossing at '+dist);
      firstSample=false;
      last=s;
      return false;
    },24);
    if(!f.done||f.choice!==f.blocked||finalRun.scene.junction!==junction)
      throw Error('Timeout failed to commit');
    let midRange;
    for(let i=0;i<=82;i++){
      const age=finalRun.scene.age,s=finalChargeDistance(0,age),pose=finalForkPose(f,s,f.blocked);
      const pos=watcher.body.position,fx=finalVortex(cam);
      if(!watcher.body.visible||watcher.eye.visible!==(age<.64)||D.visible||!fx?.protectBody||
          Math.abs(watcher.eye.material.uniforms.gain.value+fx.amt/((reduceMotion||reduceFlashes)?.66:.96)-1)>1e-6||
          fx.root!==watcher.body||!fx.anchor.equals(portal.getWorldPosition(new THREE.Vector3()))||
          watcher.body.getObjectByName('NhalVeyrMesh')!==mesh||watcher.anchor!==portal||
          Math.hypot(pos.x-pose.x,pos.z-pose.z)>.001||s>=last||last-s>1.5||
          watcher.actor.currentClip!==(age>=.35?'Capture':'Pursue'))
        throw Error('Capture discontinuity '+JSON.stringify({age,s,last,body:watcher.body.visible,
          eye:watcher.eye.visible,chaser:D.visible,fx:fx?.protectBody,clip:watcher.actor.currentClip,
          error:Math.hypot(pos.x-pose.x,pos.z-pose.z),portal:fx?.anchor.distanceTo(watcher.eye.position)}));
      last=s;
      if(i===0){
        if(!cam.position.equals(finalRun.scene.entryCamera)||
           cam.quaternion.angleTo(finalRun.scene.entryView)>.0001)throw Error('Camera cut on crossing');
        frame('03-crossing');
      }
      if(i===8)frame('03-blend');
      if(i===32)midRange=cam.position.distanceTo(pos);
      if(i>=55&&cam.position.distanceTo(pos)>=midRange)throw Error('Camera backed away from Nhal');
      if(i===46)frame('03-turn');
      if(i===69)frame('03-pull');
      if(i===82)frame('03-portal');
      update(.04);
    }
    until(()=>video?.endsWith('/absorbed.mp4'));
    const wrong=approach(false,-1);
    until(()=>dist>=369);
    if(!chooseBranch(-wrong.blocked))throw Error('Explicit mistake lost');
    until(()=>finalRun.scene?.kind==='mistake',30);
    until(()=>video?.endsWith('/absorbed.mp4'));
    const second=approach(false,-1);
    until(()=>dist>=367);
    if(!chooseBranch(-second.blocked))throw Error('Initial input lost');
    until(()=>dist>=382);
    if(!chooseBranch(second.blocked))throw Error('Could not revise choice');
    until(()=>dist>390);frame('03-escape');
    until(()=>dist>453);
    frame('02b-safe-turn');
    until(()=>dist>465);
    if(!second.done||second.choice===second.blocked||
      Math.abs(curSeg.startYaw-finalForkPose(second,72,-second.blocked).yaw)>.0001)
      throw Error('Safe route lost late input or heading');
    const empty=approach(true);
    until(()=>dist>=368);
    vortexFx.amt=1;
    updateFinalRoad(0);
    if(vortexFx.amt!==0)throw Error('Pursuit overlay gives away an empty fork');
    until(()=>dist>390);
    if(!empty.done||!empty.choice||state!=='play')throw Error('Passive ordinary choice stalled');
    // Test the floor itself, not just the collision masks. The ray through a
    // broken lane must hit only the distant disk; an intact lane and both
    // banks must physically occlude it, independent of shader clipping.
    function checkPit(gap){
      const seg=segs.find(s=>s.finalGap===gap),objects=seg.group.children;
      seg.group.updateMatrixWorld(true);
      const rim=seg.pitRim;
      if(!rim?.visible||!rim.geometry.attributes.position.array.every(Number.isFinite))throw Error('Missing fractured rim');
      const eyes=objects.filter(o=>o.name==='finale-pit-vortex');
      const eye=eyes[0];
      if(eyes.length!==1||eye.position.y>-12||eye.geometry.parameters.width<80||
        eye.geometry.parameters.width!==eye.geometry.parameters.height||
        eye.scale.x!==eye.scale.y)throw Error('Pit vortex must be large, circular, shared and deep');
      const holes=eye.material.uniforms.holes.value.toArray();
      if(holes.some((h,i)=>!!h!==!!(gap.mask&(1<<i))))throw Error('Aperture mask disagrees with collision');
      const ground=objects.filter(o=>o.name==='finale-pit-solid'||o.name==='finale-pit-bank');
      const ray=new THREE.Raycaster(),road=finalPose(gap.d);
      for(const x of [-8,...LANES,8]){
        ray.set(finalPoint(road,x,5,12),new THREE.Vector3(0,-1,0));
        const hit=ray.intersectObjects([...ground,eye],false)[0];
        const broken=Math.abs(x)<3.6&&finalLaneFalls(gap.mask,x,0);
        if(!hit||(broken?hit.object!==eye:hit.object===eye))
          throw Error('Incorrect pit floor at '+[gap.d,x,gap.mask]);
      }
    }
    for(const dir of [-1,1]){
      planFinalForks=(...args)=>{
        const forks=originalPlan(...args);
        Object.assign(forks[1],{ordinary:true,pair:dir===1?'T':'Y'});
        Object.assign(forks[2],{d:960,bend:0,ordinary:false,blocked:dir});
        return forks;
      };
      try{at(858);}finally{planFinalForks=originalPlan;}
      until(()=>dist>=871);
      const normal=pendingFinalFork(dist);
      if(!chooseBranch(dir))throw Error('No ordinary choice');
      until(()=>dist>=943);
      const next=pendingFinalFork(dist);
      if(!next||next.choice||next.ordinary||!chooseBranch(next.blocked))throw Error('Second fork lost input');
      frame('02c-'+normal.pair+'-to-Y');
      until(()=>dist>962);
      if(!normal.done||Math.abs(curSeg.startYaw-finalForkPose(normal,72,-dir).yaw)>.001)
        throw Error('Ordinary fork did not follow input');
    }
    at(693);
    const bad=[0,1,2].find(i=>finalRun.gaps[0].mask&(1<<i));
    checkPit(finalRun.gaps[0]);
    lane=bad;px=LANES[bad];
    until(()=>dist>=714);frame('04-fracture');
    until(()=>finalRun.scene?.kind==='pit'&&finalRun.scene.age>.5);
    frame('05-pit');
    until(()=>finalRun.scene?.age>1.38);frame('05b-abyss');
    if(P.position.y>=-3||cam.position.y>=0)throw Error('Pit did not descend into the cavern');
    until(()=>video?.endsWith('/absorbed.mp4'));
    at(1484);
    const doubleGap=finalRun.gaps[2];
    checkPit(doubleGap);
    const dry=[0,1,2].find(i=>!(doubleGap.mask&(1<<i)));
    lane=dry;px=LANES[dry];
    until(()=>dist>=1507);frame('05c-double-gap');
    until(()=>dist>1537);
    if(state!=='play')throw Error('Intact road did not remain traversable');
    // Make sure the bridge is an actually traversable segment, and that
    // the central break articulates the two anchored halves.
    const oldCheckpointSetting=checkpointsEnabled;
    checkpointsEnabled=true;clearRunCheckpoint();
    at(2266);frame('06a-bridge-approach');
    until(()=>dist>=LAST_ROAD.bridge+10);
    const bridge=curSeg;
    if(!bridge.finalBridge||bridge.len!==LAST_ROAD.beach-LAST_ROAD.bridge)
      throw Error('No walkable suspension bridge');
    frame('06b-bridge-crossing');
    g07Pair('bridge',[[bridge.finalBridge.root,'bridge']]);
    until(()=>finalRun.scene?.kind==='descent');
    if(Math.abs(dist-LAST_ROAD.drop)>1.1||_checkpointDist)throw Error('Bridge broke before midpoint');
    pauseGame();const pausedAt=finalRun.scene.age;update(.04);
    if(finalRun.scene.age!==pausedAt)throw Error('Cinematic did not pause');
    resumeGame();
    until(()=>finalRun.scene.age>=.67);frame('06c-bridge-break');
    if(bridge.finalBridge.halves[0].rotation.x>=-.1||bridge.finalBridge.halves[1].rotation.x<=.1)
      throw Error('Bridge halves did not separate');
    let genuineSwim=0,prevSwimS=null,contactCount=0,ridgeSeen=0;
    for(const [age,label] of [[1.6,'06-eye'],[3.75,'07-sea'],[5.45,'07b-impact'],[7.6,'07c-swim'],[10.9,'07d-swim'],[13.6,'08-wave'],[15.7,'09-carry'],[19.5,'09b-carry'],[23.1,'09c-wash'],[25.9,'10-hunt']]){
      for(let i=0;finalRun.scene?.age<age&&i<800;i++){
        const prior=finalRun.scene.age;
        update(.04);
        const a=finalRun.scene?.age??0;
        if(a>=FINAL_DESCENT.surface&&a<FINAL_DESCENT.wave){
          genuineSwim+=a-Math.max(prior,FINAL_DESCENT.surface);
          const road=finalPose(LAST_ROAD.drop),p=P.position.clone().sub(finalPoint(road));
          const s=p.dot(fwdVec(road.yaw));
          if(prevSwimS!==null&&s<prevSwimS-.01)throw Error('Swimmer moved backwards');
          prevSwimS=s;
          contactCount=finalRun.scene.swimContacts.reduce((sum,c)=>sum+c.entries,0);
        }
        if(a>=FINAL_DESCENT.surface&&a<FINAL_DESCENT.landing){
          const motion=finalSurfMotion(a),water=finalWaterAt(finalPose(LAST_ROAD.drop),0,motion.sourceS,motion.wave,motion.waveS);
          const road=finalPose(LAST_ROAD.drop),s=P.position.clone().sub(finalPoint(road)).dot(fwdVec(road.yaw));
          const floor=s>=120?finalBeachHeight(LAST_ROAD.drop+s-96):-100;
          ridgeSeen=Math.max(ridgeSeen,water.ridge);
          if(P.position.y>Math.max(water.y,floor)+.14||P.position.y<Math.max(water.y-.16,floor+.065)-.04)
            throw Error('Swimmer detached from surface at '+a);
        }
      }
      if(finalRun.scene?.age<age)throw Error('Descent scene stuck');
      frame(label);
      if(age>5.2&&finalRun.ocean.material.uniforms.uVortex.value!==0)throw Error('Funnel still active');
    }
    if(genuineSwim<6||contactCount<4||ridgeSeen<2)throw Error('Missing swim time, hand contact or wave '+[genuineSwim,contactCount,ridgeSeen]);
    until(()=>state==='play');
    if(dist!==FINAL_BEACH_CHECKPOINT||curSeg.lastSection!=='beach'||FF.active||_checkpointDist!==dist)
      throw Error('Incorrect beach handoff/checkpoint');
    update(.016);
    if(inv>0 && !P.visible)until(()=>P.visible,5);
    frame('11-beach');
    const saved=JSON.stringify(captureFinalRoadCheckpoint());
    // The actual retry API (not a debug start) restores the same course.
    state='dead';
    retryRun(LV,true);
    if(dist!==FINAL_BEACH_CHECKPOINT||finalRun.scene||curSeg.lastSection!=='beach'||
      JSON.stringify(captureFinalRoadCheckpoint())!==saved)throw Error('Checkpoint did not restore beach and route');
    if(_checkpointDist!==FINAL_BEACH_CHECKPOINT)throw Error('Lost beach checkpoint');
    checkpointsEnabled=oldCheckpointSetting;clearRunCheckpoint();
    // Assert the real rendered camera respects the rotating surface normal
    // and cannot hide the runner behind the two-sided ribbon. Check both
    // views, all three lanes, jumps and both exact upside-down positions.
    function checkBankCamera(){
      const up=finalRoadUp(dist);
      cam.updateMatrixWorld(true);
      const viewUp=new THREE.Vector3(0,1,0).transformDirection(cam.matrixWorld);
      if(viewUp.dot(up)<.93)throw Error('Camera lost track up at '+dist);
      if(cam.up.distanceTo(new THREE.Vector3(0,1,0))>1e-6)throw Error('Camera up leaked to other scenes');
      const p=finalBankedPoint(dist,px,py);
      if(P.position.distanceTo(p)>.01)throw Error('Bank pose detached');
      const camD=dist+(FP?.2:-6.2),base=finalBankedPoint(camD,0,0);
      if(cam.position.clone().sub(base).dot(finalRoadUp(camD))<.6)
        throw Error('Camera below road at '+dist);
      if(FP)return;
      const chest=p.clone().addScaledVector(up,1.2);
      const projected=chest.clone().project(cam);
      if(Math.abs(projected.x)>.95||Math.abs(projected.y)>.95||Math.abs(projected.z)>1)
        throw Error('Runner out of frame at '+dist);
      const delta=chest.clone().sub(cam.position),ray=new THREE.Raycaster(cam.position,delta.clone().normalize(),0,delta.length()-.1);
      const floors=segs.flatMap(s=>s.group.children.filter(o=>o.name==='finale-ribbon-floor'));
      if(ray.intersectObjects(floors,false).length)throw Error('Road hides player at '+dist);
    }
    function inversion(turn){
      let d=LAST_ROAD.twist;
      while(finalBank(d,false)<turn*Math.PI)d+=.5;
      return d;
    }
    // Encounters must have real collision records and visual transforms
    // in the same local coordinate system as the rotating deck.
    at(2753);immortal=true;
    const hazards=obs.filter(o=>o.finalTwist);
    if(hazards.length<3)throw Error('No threats on corkscrew');
    for(const o of hazards){
      const d=o.seg.trackStart+o.s;
      if(o.m.position.distanceTo(finalBankedPoint(d,o.x,0))>.01)
        throw Error('Obstacle not attached to rotating road');
      const up=new THREE.Vector3(0,1,0).applyQuaternion(o.m.quaternion);
      if(up.dot(finalRoadUp(d))<.99)throw Error('Hazard bank detached');
      if(o.hw>=1.8)throw Error('Hazard blocks multiple lanes');
    }
    // A deliberately contacted enemy must actually raise dread.
    const target=hazards.find(o=>o.seg.trackStart+o.s>dist+5);
    if(!target)throw Error('Missing upcoming enemy');
    lane=LANES.indexOf(target.x);px=target.x;immortal=false;
    until(()=>target.hit||state!=='play');
    if(!target.hit||inv<=0&&state==='play')throw Error('Banked hazard had no consequence');
    // The first ordinary hazard ahead at 2753 is rubble. Exercise both
    // actual attackers separately, from streaming to a hit or a real dodge.
    for(const [kind,plane] of [['stalker',2748],['imp',2844]]){
      for(const evade of [false,true]){
        at(plane-42);
        const enemy=obs.find(o=>o.kind==='finale_'+kind&&o.seg.trackStart+o.impactS===plane);
        if(!enemy)throw Error('Missing '+kind);
        const start=enemy.s,locked=enemy.x;
        lane=LANES.indexOf(locked);px=locked;pxVel=0;
        until(()=>dist>plane-17);
        if(enemy.hit||enemy.s>=start-2||enemy.s<=enemy.impactS)throw Error('No wind-up '+kind);
        if(evade)dodge(lane===2?-1:1);
        else frame('225-'+kind+'-windup');
        until(()=>dist>plane-8);
        if(enemy.hit||enemy.x!==locked||enemy.m.position.distanceTo(
            finalBankedPoint(enemy.seg.trackStart+enemy.s,locked,0))>.01)
          throw Error('Early or detached attack '+kind);
        if(!evade)frame('225-'+kind+'-attack');
        until(()=>dist>plane+2||state!=='play');
        if(evade ? enemy.hit||inv>0 : !enemy.hit||inv<=0)
          throw Error('Attack result '+[kind,evade,enemy.hit,inv]);
      }
    }
    for(const d of [2706,2802]){
      at(d);
      const threats=obs.filter(o=>o.finalTwist&&['finale_stalker','finale_imp'].includes(o.kind));
      g07Pair('twist-'+d,threats.map(o=>[o.m,o.kind==='finale_imp'?'imp':'stalker']));
    }
    at(2770);frame('12a-twist-threat');
    const wasReduced=reduceMotion;
    reduceMotion=false;
    for(const fp of [false,true]){
      setView(fp);
      at(LAST_ROAD.twist-8);immortal=true;
      let nextCapture=0;
      const captures=[inversion(.5),inversion(1),inversion(2),inversion(3),inversion(3.5)];
      for(let step=0;dist<FINAL_TWIST_END+1&&step<2000;step++){
        if(step%36===0)lane=(lane+1)%3;
        if(step%129===0)jump();
        update(.04);
        if(dist>=LAST_ROAD.twist&&dist<=FINAL_TWIST_END){
          if(step%4===0)checkBankCamera();
          if(nextCapture<captures.length&&dist>=captures[nextCapture]){
            checkBankCamera();
            const label='12-bank-'+(fp?'fp':'tp')+'-'+nextCapture;
            if(fp){renderMainFrame();frames[label]=R.domElement.toDataURL('image/jpeg',.9);}
            else frame(label);
            nextCapture++;
          }
        }
      }
      if(dist<FINAL_TWIST_END||nextCapture!==captures.length)throw Error('Incomplete bank test '+dist);
    }
    setView(false);reduceMotion=wasReduced;
    at(2878);frame('12-bank');checkBankCamera();
    at(3134);frame('13-beacon');checkBankCamera();
    for(const d of [78,2665,3336,3940,3992,4030]){
      at(d);frame('transition-'+d);
    }
    at(3375);frame('14-vault');
    at(3708);frame('15-clock');
    at(4120);frame('16-fields');
    at(4960);until(()=>finalRun.scene?.kind==='capture'&&finalRun.scene.age>1.2);
    if(!finaleCaptureGroup.visible)throw Error('Missing capture');
    frame('17-nurses');
    until(()=>video?.endsWith('/ending-manicomio.mp4'));
    // Traverse the streamed course without debug warps. Avoid ordinary
    // obstacle damage to isolate the authored hazards and transitions.
    at(0);
    if(!finalRun.forks.some((f,i,a)=>i&&f.d===a[i-1].d+72))throw Error('Missing consecutive Ys');
    let drops=0;
    for(let step=0;step<8000&&!video;step++){
      const fork=pendingFinalFork(dist);
      if(fork&&!fork.choice&&dist>=fork.d-16){
        if(!!segs.find(s=>s.finalFork===fork)?.finalWatcher?.body.visible===fork.ordinary)throw Error('Incorrect encounter at '+fork.d);
        chooseBranch(fork.ordinary?1:fork.blocked);
      }
      const gap=finalRun.gaps.find(g=>dist>g.d-36&&dist<g.d+24);
      immortal=!gap;
      if(gap)lane=[0,1,2].find(i=>!(gap.mask&(1<<i)));
      const wasPlaying=state==='play';
      update(.05);
      if(wasPlaying&&finalRun.scene?.kind==='descent')drops++;
      if(!Number.isFinite(dist)||Math.abs(curSeg.trackStart+segS-dist)>1.5)
        throw Error('Lost physical position at '+[dist,curSeg.trackStart,segS]);
    }
    if(drops!==1||!video?.endsWith('/ending-manicomio.mp4')||!finalRun.forks.every(f=>f.done))
      throw Error('Incomplete full run '+[drops,dist,video]);
    playVideoCutscene=originalVideo;
    clearTrack();
    if(finalRun)throw Error('Leaked Finale');
    return {frames,g07};
  });
  assert.equal(frames.g07.length,6);
  console.log('G07 Finale:',JSON.stringify(frames.g07));
  for(const [name,data] of Object.entries(frames.frames))saveImage('last-'+name+'.jpg',data);
  assert.deepEqual(errors,[]);
  console.log('Finale: bridge collapse, surface swim, grounded wave ride, beach checkpoint, deep apertures, banked camera (both views) and gate capture verified');
};

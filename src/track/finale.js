// The authored beats use physical route distance. Each Y permanently changes
// the heading of the surviving road. The other road is scenery only.
const LAST_ROAD = Object.freeze({
  ordinary:[888,1656,4248], forks:[384,1080,1824,4440], gaps:[720,1344,1512,2112,2208],
  bridge:2280, drop:2304, beach:2328, twist:2712, glass:3360, fields:4008, gate:4992
});
let finalRun=null;
function finalRoadSection(d){
  if(d<96)return 'exit';
  if(d<LAST_ROAD.bridge)return 'forest';
  if(d<LAST_ROAD.beach)return 'fall';
  if(d<LAST_ROAD.twist)return 'beach';
  if(d<LAST_ROAD.glass)return 'twist';
  if(d<LAST_ROAD.fields)return 'glass';
  return d<LAST_ROAD.gate?'rural':'gate';
}
function finalSmooth(a,b,d){
  const x=Math.min(1,Math.max(0,(d-a)/(b-a)));
  return x*x*(3-2*x);
}
const FINAL_TWIST_END=3312;
// Authored, spaced encounters on the rotating ribbon. Each occupies one
// lane and leaves at least two alternatives, including at both inversions.
function finalTwistHazard(d){
  const i=(d-(LAST_ROAD.twist+24))/24;
  if(i<0||d>=FINAL_TWIST_END||!Number.isInteger(i)||i%2!==0)return null;
  const n=i/2,types=['stalker','rubble','imp','stalker','arch','rubble'];
  const lanes=[1,0,2,1,2,0,1,2,0,1,0,2];
  return {kind:types[n%types.length],lane:lanes[n%lanes.length],s:12};
}
const FINAL_BEACH_CHECKPOINT=LAST_ROAD.beach+12;
const FINAL_DESCENT=Object.freeze({
  release:.42, impact:5.2, surface:6.12, wave:13.12,
  catch:15.12, carried:16.55, landing:23.45, stand:25.35, escape:27.75
});
function finalBridgeDeck(d){
  const u=Math.min(1,Math.max(0,(d-LAST_ROAD.bridge)/(LAST_ROAD.beach-LAST_ROAD.bridge)));
  return -.42*Math.sin(Math.PI*u);
}
function finalBeachHeight(d){
  return -1.2*(1-finalSmooth(LAST_ROAD.beach,LAST_ROAD.beach+10,d));
}
function finalDescentStage(a){
  const q=FINAL_DESCENT;
  return a<q.release?'bridge':a<q.impact?'fall':a<q.surface?'sink':
    a<q.wave?'swim':a<q.landing?'wave':a<q.stand?'recover':'escape';
}
// Authored time and parametric water positions for the cinematic and tests.
function finalSurfMotion(a){
  const q=FINAL_DESCENT;
  const swimS=1.65+1.58*Math.max(0,a-q.surface);
  const contact=1.65+1.58*(q.catch-q.surface);
  const u=Math.min(1,Math.max(0,(a-q.catch)/(q.landing-q.catch)));
  // Hermite runout matches swimming velocity at contact and stops on sand.
  const sourceS=a<q.catch?swimS:contact+(132-contact)*u*u*(3-2*u)+
    1.58*(q.landing-q.catch)*u*(1-u)*(1-u);
  const waveS=sourceS-2.1-28*(1-finalSmooth(q.wave,q.catch,a));
  const wave=8.4*finalSmooth(q.wave,q.catch,a)*(1-finalSmooth(q.landing-2.6,q.landing,a));
  const ride=finalSmooth(q.catch,q.carried,a);
  return {sourceS,waveS,wave,ride};
}
function captureFinalRoadCheckpoint(){
  if(!finalRun)return null;
  return {forks:finalRun.forks.map(({d,blocked,choice,done,ordinary})=>({d,blocked,choice,ordinary,done:!!done})),
    gaps:finalRun.gaps.map(({d,mask})=>({d,mask}))};
}
const FINAL_FORK_LENGTH=72;
const FINAL_FORK_TURN=18;
const FINAL_FORK_ANGLE=Math.PI*.205;
// Pure planar pose helpers, also used by the geometry and the cinematics.
function finalAdvance(p,s,yawDelta=0){
  const yaw=p.yaw+yawDelta;
  if(Math.abs(yawDelta)<1e-9)return {
    x:p.x-Math.sin(p.yaw)*s,z:p.z-Math.cos(p.yaw)*s,yaw
  };
  const r=s/yawDelta;
  return {x:p.x+r*(Math.cos(yaw)-Math.cos(p.yaw)),
    z:p.z-r*(Math.sin(yaw)-Math.sin(p.yaw)),yaw};
}
function finalForkPose(f,s,dir){
  const turn=Math.min(FINAL_FORK_TURN,Math.max(0,s));
  const angle=dir*FINAL_FORK_ANGLE*turn/FINAL_FORK_TURN;
  return finalAdvance(finalAdvance(f.origin,turn,angle),s-turn);
}
// A bend upstream of the later decisions hides the split behind the trees.
// Its direction is independent of the occupied side.
function finalApproachPose(pose,at,d,fork){
  const water=d>=LAST_ROAD.beach&&at<LAST_ROAD.beach?96:0;
  const bend=fork&&!fork.ordinary&&fork.d>384&&d>fork.d-72;
  if(!bend)return finalAdvance(pose,d-at+water);
  const start=finalAdvance(pose,fork.d-72-at+water);
  const length=Math.min(48,d-fork.d+72);
  const arc=finalAdvance(start,length,(fork.d===1824?-.84:.84)*length/48);
  return finalAdvance(arc,Math.max(0,d-fork.d+24));
}
function finalLayOut(forks){
  let pose={x:0,z:0,yaw:0},at=0;
  for(const fork of forks){
    fork.origin=finalApproachPose(pose,at,fork.d,fork);
    pose=finalForkPose(fork,FINAL_FORK_LENGTH,-fork.blocked);
    at=fork.d+FINAL_FORK_LENGTH;
  }
}
function finalRoutePose(forks,d){
  let pose={x:0,z:0,yaw:0},at=0;
  for(const fork of forks){
    if(d<fork.d)return finalApproachPose(pose,at,d,fork);
    if(d<fork.d+FINAL_FORK_LENGTH)return finalForkPose(fork,d-fork.d,-fork.blocked);
    pose=finalForkPose(fork,FINAL_FORK_LENGTH,-fork.blocked);
    at=fork.d+FINAL_FORK_LENGTH;
  }
  return finalApproachPose(pose,at,d,null);
}
function finalPose(d){return finalRoutePose(finalRun.forks,d);}
function finalPoint(p,x=0,y=0,forward=0){
  return new THREE.Vector3(p.x+Math.cos(p.yaw)*x-Math.sin(p.yaw)*forward,y,
    p.z-Math.sin(p.yaw)*x-Math.cos(p.yaw)*forward);
}
function finalForkSamples(f,dir,len=FINAL_FORK_LENGTH){
  const count=Math.ceil(len/1.5);
  return Array.from({length:count+1},(_,i)=>{
    const s=i*len/count,p=finalForkPose(f,s,dir);
    return {pos:finalPoint(p),s,yaw:p.yaw};
  });
}
function finalRoll(d,comfort){
  if(comfort)return 0;
  for(const fork of LAST_ROAD.forks){
    if(d>=fork-102 && d<fork-32)return Math.PI*2*finalSmooth(fork-102,fork-32,d);
  }
  return 0;
}
function finalBank(d,comfort){
  const u=finalSmooth(LAST_ROAD.twist,FINAL_TWIST_END,d);
  if(comfort)return Math.sin(u*4*Math.PI)*.18;
  return 4*Math.PI*u;
}
// A shared local cross-section: lateral position, height and the local
// surface normal follow the corkscrew independently of the world horizon.
function finalBankOffset(d,x,y,comfort){
  const a=finalBank(d,comfort),c=Math.cos(a),s=Math.sin(a);
  return {x:c*x-s*y,y:s*x+c*y};
}
function finalBankedPoint(d,x,y,comfort=reduceMotion){
  const p=finalBankOffset(d,x,y,comfort);
  return finalPoint(finalPose(d),p.x,p.y);
}
function finalRoadUp(d){
  const road=finalPose(d);
  const a=finalBank(d,reduceMotion);
  return new THREE.Vector3(-Math.sin(a)*Math.cos(road.yaw),Math.cos(a),Math.sin(a)*Math.sin(road.yaw));
}
function followFinalBankCamera(){
  // Sample the bank at BOTH the camera and its look-ahead position, not
  // only at the runner. The local up vector prevents lookAt from flipping
  // the camera back towards world-up at 90/180 degrees.
  const back=FP?.2:-6.2,look=FP?13:9;
  const height=FP?eyeY+py:3.3+py*.3;
  const targetHeight=FP?eyeY+py-.52:1.4+py*.3;
  cam.position.copy(finalBankedPoint(dist+back,px*(FP?1:.55),height));
  const target=finalBankedPoint(dist+look,px*(FP?.85:.3),targetHeight);
  const originalUp=cam.up.clone();
  cam.up.copy(finalRoadUp(dist));
  cam.lookAt(target);
  // Only the resulting orientation is banked; other cameras and shots
  // must continue to use their own normal world-up conventions.
  cam.up.copy(originalUp);
}
// One aperture across the road, one much larger vortex far beneath it.
const FINAL_PIT=Object.freeze({depth:14,radius:92,halfWidth:3.6,laneWidth:2.4});
function finalPitSpans(mask){
  const spans=[];
  for(let i=0;i<3;){
    if(!(mask&(1<<i))){i++;continue;}
    const left=-FINAL_PIT.halfWidth+i*FINAL_PIT.laneWidth;
    do{i++;}while(i<3&&(mask&(1<<i)));
    spans.push({left,right:-FINAL_PIT.halfWidth+i*FINAL_PIT.laneWidth});
  }
  return spans;
}
function finalLaneFalls(mask,x,y){
  const laneIndex=Math.max(0,Math.min(2,Math.round(x/2.4)+1));
  return y<.08 && !!(mask & (1<<laneIndex));
}
function finalSpawnAllowed(d){
  if(d<96||d>=4896||d>=2256&&d<2448||d>=2640&&d<3384)return false;
  if(LAST_ROAD.ordinary.some(f=>d>=f-72&&d<f+96))return false;
  if(LAST_ROAD.forks.some(f=>d>=f-144&&d<f+120))return false;
  return !LAST_ROAD.gaps.some(g=>d>=g-72&&d<g+72);
}
function finalSpeed(d,target){
  const cap=(start,end,v)=>v+(target-v)*(1-finalSmooth(start-38,start,d)*(1-finalSmooth(end,end+24,d)));
  for(const f of LAST_ROAD.ordinary)if(d>=f-100&&d<f+72)target=Math.min(target,cap(f-60,f+48,19));
  for(const f of LAST_ROAD.forks)if(d>=f-140&&d<f+96)return Math.min(target,cap(f-102,f+72,16));
  for(const g of LAST_ROAD.gaps)if(d>=g-86&&d<g+48)return Math.min(target,cap(g-48,g+24,18));
  if(d>2256&&d<2424)return Math.min(17,target);
  if(d>2670&&d<4008)return Math.min(26,target);
  if(d>4910)return Math.min(target,cap(4970,5010,12));
  return target;
}
function clearFinalRoad(){
  if(!finalRun)return;
  if(finalRun.scene)endFinalScene();
  if(finalRun.ocean){
    finalRun.ocean.material.uniforms.uField.value.dispose();
    releaseTrackRoot(finalRun.ocean);
  }
  if(finalRun.surf)releaseTrackRoot(finalRun.surf);
  if(finalRun.eye)releaseTrackRoot(finalRun.eye);

  finalRun=null;
  $('forkTouchZones')?.classList.remove('on');
  $('turnHint')?.classList.remove('on');
}
function initFinalRoad(offset){
  const masks=[1,4,2,6,5,3];
  const first=rnd()<.5?1:-1;
  finalRun={forks:[...LAST_ROAD.forks,...LAST_ROAD.ordinary].sort((a,b)=>a-b).map(d=>({
    d,ordinary:LAST_ROAD.ordinary.includes(d),blocked:d===384?first:rnd()<.5?-1:1,choice:0})),
    gaps:LAST_ROAD.gaps.map((d,i)=>({d,mask:masks[(i<2?0:3)+Math.floor(rnd()*3)]})),
    scene:null,watching:false};
  const saved=offset===checkpointSnapshot?.distance&&checkpointSnapshot?.finalRoad;
  if(saved){
    finalRun.forks=saved.forks.map(f=>({...f}));
    finalRun.gaps=saved.gaps.map(g=>({...g}));
  }
  finalLayOut(finalRun.forks);
  // A debug start inside a hazard backs up to its readable approach.
  for(const h of [...finalRun.forks,...finalRun.gaps]){
    if(offset>=h.d-12&&offset<h.d+(h.blocked?72:24))offset=h.d-58;
  }
  if(offset>=LAST_ROAD.drop&&offset<LAST_ROAD.beach)offset=LAST_ROAD.bridge-12;
  trackStartOffset=dist=offset;
  let d=Math.floor(offset/24)*24-24;
  if(d>=LAST_ROAD.bridge&&d<LAST_ROAD.beach)d=offset>=LAST_ROAD.beach?LAST_ROAD.beach:LAST_ROAD.bridge;
  for(const f of finalRun.forks)if(d>=f.d&&d<f.d+72)d=f.d;
  curSeg=nextFinalPiece(null,d);
  while(curSeg.trackStart+curSeg.len<=offset){
    curSeg.next=nextFinalPiece(curSeg,curSeg.trackStart+curSeg.len);
    curSeg=curSeg.next;
  }
  segS=offset-curSeg.trackStart;
  setTrackYaw(curSeg.sample(segS).yaw);
  ensureTrackAhead();
}
function nextFinalPiece(prev,d){
  const fork=finalRun.forks.find(f=>f.d===d);
  const gap=finalRun.gaps.find(g=>g.d===d);
  const end=d===LAST_ROAD.gate;
  const sector=finalRoadSection(d);
  const len=sector==='fall'?LAST_ROAD.beach-d:fork?FINAL_FORK_LENGTH:end?(5000-d)/.52:24;
  const pose=finalPose(d);
  const bend=LAST_ROAD.forks.some(v=>v>384&&d>=v-72&&d<v-24);
  const arc=bend?Array.from({length:17},(_,i)=>{
    const s=len*i/16,p=finalPose(d+s);
    return {pos:finalPoint(p),yaw:p.yaw,s};
  }):null;
  const seg=makeSeg(end?'haven':'straight',finalPoint(pose),pose.yaw,{
    trackStart:d,len,parent:prev,samples:fork?finalForkSamples(fork,-fork.blocked):arc,noMesh:true
  });
  seg.finalFork=fork;seg.finalGap=gap;seg.lastSection=sector;
  if(fork)buildFinalFork(seg,fork);
  else if(sector==='fall')buildFinalBridge(seg);
  else if(gap)buildBrokenRoad(seg,gap.mask);
  else if(finalRun.forks.some(f=>d>=f.d-48&&d<f.d||d>=f.d+72&&d<f.d+96))buildFinalApproach(seg);
  else if(sector==='exit')buildFinalExit(seg);
  else if(['beach','twist','glass'].includes(sector))buildImpossibleShore(seg);
  else buildSegMesh(seg);
  scene.add(ownTrackRoot(seg.group));
  nextSegDist=d+len;
  if(end)havenSpawned=true;
  if(sector==='twist'){
    const hazard=finalTwistHazard(d);
    if(hazard&&d+hazard.s>=trackStartOffset+16)buildFinalTwistHazard(seg,hazard);
  }else if(d>=trackStartOffset+48&&finalSpawnAllowed(d))spawnOnSeg(seg);
  return seg;
}
function pendingFinalFork(d){
  return finalRun?.forks.find(f=>!f.done&&d>=f.d-46&&d<=f.d+.001);
}
function selectFinalFork(dir){
  const f=pendingFinalFork(dist);
  if(!f||paused)return false;
  f.choice=dir;
  playForkConfirmSfx(false);
  return true;
}
function finalPrompts(){
  const f=pendingFinalFork(dist);
  const gap=finalRun.gaps.find(g=>dist>=g.d-43&&dist<g.d+4);
  const th=$('turnHint'),zones=$('forkTouchZones');
  const active=state==='play'&&!paused;
  zones.classList.toggle('on',active&&!!f);
  th.classList.toggle('on',active&&!!(f||gap));
  if(!active)return;
  if(f){
    if(!f.cued){f.cued=true;playForkAppearSfx();}
    th.textContent=(LANG==='pt-BR'?'Escolha o caminho':'Choose a path')+
      '   '+(f.choice===1?'[← Q]':'← Q')+'     '+(f.choice===-1?'[E →]':'E →');
    $('forkTouchL').classList.toggle('chosen',f.choice===1);
    $('forkTouchR').classList.toggle('chosen',f.choice===-1);
  }else if(gap)th.textContent=LANG==='pt-BR'?'Fique no piso intacto':'Stay on solid ground';
}
// Never silently pick a fatal route on timeout. Keep the clock running at
// the lip of the split, so even a late touch can make a deliberate choice.
function finalMovement(d,mv,dt){
  for(const f of finalRun.forks){
    if(f.done||d>f.d||d+mv<f.d)continue;
    if(!f.choice){
      dread=Math.max(dread,Math.min(.95,dread+dt*.08));
      return Math.max(0,f.d-d-.02);
    }
    f.done=true;
    if(f.ordinary){
      // The segment sampler closes over its samples array. Keep that identity.
      f.blocked=-f.choice;
      finalLayOut(finalRun.forks);
      const seg=segs.find(s=>s.finalFork===f),points=finalForkSamples(f,f.choice);
      seg.samples.splice(0,seg.samples.length,...points);
      seg.endPos.copy(points.at(-1).pos);seg.endYaw=points.at(-1).yaw;
      ensureTrackAhead();
      continue;
    }
    if(f.choice===f.blocked){
      beginFinalScene('mistake',f);
      return 0;
    }
    routeMemory.flight++;
    const fragment=pickNextFragmentId();
    if(fragment)pendingFragmentRewards.push({id:fragment,atDist:f.d+72});
  }
  if(d<LAST_ROAD.drop&&d+mv>=LAST_ROAD.drop){
    beginFinalScene('descent');
    return 0;
  }
  return mv;
}
function finalContact(){
  const gap=curSeg.finalGap;
  if(!gap||segS<.12||segS>curSeg.len-.1)return;
  if(finalLaneFalls(gap.mask,px,py)){
    if(immortal)return;
    beginFinalScene('pit',gap);
  }
}
function finalOldOne(x,y,z,yaw,dt){
  D.visible=true;
  D.position.set(x,y,z);
  D.rotation.set(0,yaw+Math.PI,0);
  if(vortexModel){
    vortexModel.userData.actorAnimation?.update(dt,'pursue',10);
    vortexModel.visible=true;
    vortexModel.position.set(0,0,0);
    vortexModel.rotation.set(0,Math.PI,.024*Math.sin(t*2));
    const bones=vortexModel.userData.bones;
    if(bones?.Portal)bones.Portal.scale.setScalar(.0001);
    if(vortexFaceModel)vortexFaceModel.visible=false;
  }
  finalRun.watching=true;
  vortexFx.amt=0;
}
function finalVortex(camera){
  if(!finalRun?.watching||!D.visible)return null;
  const portal=vortexModel?.userData.bones?.Portal;
  const anchor=portal||D;
  return projectedPortal(camera,{body:D,anchor,radius:1.9,model:!!portal},
    reduceMotion?.66:.96,portal?null:D.position.clone().add(new THREE.Vector3(0,11,0)));
}
function finalRevealDistance(f,v){
  const authored=({384:85,1080:42,1824:36,4440:31})[f.d]||36;
  return Math.max(authored,Math.max(16,v)*1.8);
}
function updateFinalRoad(dt){
  finalRun.watching=false;
  const f=finalRun.forks.find(f=>!f.ordinary&&dist>=f.d-finalRevealDistance(f,speed)&&dist<f.d+34);
  if(!f&&finalRun.forks.some(h=>dist>=h.d-95&&dist<h.d+34))D.visible=false;
  if(f){
    const monster=finalForkPose(f,29,f.blocked);
    finalOldOne(monster.x,0,monster.z,monster.yaw,dt);
    scene.fog.density=Math.min(scene.fog.density,.012);
    // Keep both branches and their occupant in the portrait field of view.
    if(!f.done){
      const u=finalSmooth(f.d-finalRevealDistance(f,speed),f.d-14,dist);
      const framing=cam.aspect<.85?Math.min(20,9/cam.aspect):0;
      const approach=finalPose(dist);
      const framePos=finalPoint(approach,0,cam.position.y+(FP?2.2:1.1)*u,-(FP?5:6)-u*framing);
      cam.position.lerp(framePos,u);
      const target=finalPoint(f.origin,0,2.1+u*2,22);
      cam.lookAt(target);
    }
  }
  if(dist>=LAST_ROAD.beach-1&&dist<LAST_ROAD.fields){
    const depth=4.6*finalSmooth(2620,2720,dist);
    updateFinalOcean(t,0,-1.35-depth,finalPose(dist),0);
    scene.fog.density=.014;
    scene.background.setHex(0x655269);
    scene.fog.color.copy(scene.background);
    hemi.intensity=1.24;
  }else if(finalRun.ocean)finalRun.ocean.visible=false;
  if(curSeg.finalBridge){
    const strain=finalSmooth(LAST_ROAD.bridge,LAST_ROAD.drop,dist);
    const tremor=reduceMotion?0:strain*strain*.065*Math.sin(t*22);
    curSeg.finalBridge.root.position.y=tremor;
    const dip=finalBridgeDeck(dist)+tremor;
    P.position.y+=dip;
    cam.position.y+=dip;
  }
  if(dist>=LAST_ROAD.twist&&dist<=FINAL_TWIST_END){
    const road=finalPose(dist),a=finalBank(dist,reduceMotion);
    P.position.copy(finalBankedPoint(dist,px,py));
    P.rotation.set(0,road.yaw,a,'YXZ');
    followFinalBankCamera();
    vortexFx.amt=0;
  }
  const roll=finalRoll(dist,reduceMotion);
  if(roll)cam.rotateZ(roll);
  for(const seg of segs){
    if(seg.fracture)updateBrokenRoad(seg,dist);
    if(seg.choir)for(const actor of seg.choir){
      const wings=actor.userData.wings;
      wings[0].rotation.y=Math.sin(t*2.8+seg.id)*.48;
      wings[1].rotation.y=-wings[0].rotation.y;
    }
  }
  finalPrompts();
}

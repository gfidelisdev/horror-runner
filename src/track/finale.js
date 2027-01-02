// The authored beats use physical route distance. Each Y permanently changes
// the heading of the surviving road. The other road is scenery only.
const LAST_ROAD = Object.freeze({
  forks:[384,888,1080,1656,1824,4248,4440], gaps:[720,1344,1512,2112,2208],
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
  return {forks:finalRun.forks.map(({d,blocked,gesture,choice,done,ordinary,bend,pair})=>({d,blocked,gesture,choice,ordinary,bend,pair,done:!!done})),
    rolls:finalRun.rolls.map(r=>({...r})),
    gaps:finalRun.gaps.map(({d,mask})=>({d,mask}))};
}
const FINAL_FORK_LENGTH=72;
const FINAL_FORK_TURN=18;
const FINAL_FORK_ANGLE=Math.PI*.205;
const FINAL_INPUT_METERS=18;
// The last 18 m are straight, so both arms are readable during input.
const FINAL_BEND_START=54,FINAL_BEND_END=18;
// Choose the road first. Neither the curve nor the spacing knows who is there.
function planFinalForks(random,side=random,pose=random){
  const pair=2+2*Math.floor(random()*3);
  const forks=LAST_ROAD.forks.map((d,i)=>{
    const fork={
      d:i===pair?LAST_ROAD.forks[i-1]+FINAL_FORK_LENGTH:d,
      bend:i===pair?0:(random()<.5?-1:1)*(1.48+random()*.32),
      pair:i===pair-1?(random()<.5?'T':'Y'):null,
      choice:0,ordinary:true
    };
    // Keep the old route slot so bends, rolls and pits retain their seeded layout.
    random();
    return fork;
  });
  // Vary the count too, so counting encounters doesn't give away the last Y.
  const pool=forks.slice(),count=3+Math.floor(random()*3);
  for(let i=0;i<count;i++)pool.splice(Math.floor(random()*pool.length),1)[0].ordinary=false;
  // Fixed draws for every junction, independent of its role and the player's input.
  for(const fork of forks){
    fork.blocked=side()<.5?-1:1;
    fork.gesture=pose()<.5?'lean':'rise';
  }
  return forks;
}
// Only a committed input can change the continuation. Before that, the
// sampler is provisional and streaming stops at the two identical arms.
function finalDirection(f){return f.done?f.choice:1;}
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
  const turnAngle=f.pair==='T'?Math.PI/2:f.pair?1.1:FINAL_FORK_ANGLE;
  const angle=dir*turnAngle*turn/FINAL_FORK_TURN;
  const arm=finalAdvance(f.origin,turn,angle);
  if(!f.pair||s<=24)return finalAdvance(arm,s-turn);
  // The selected arm itself rounds a blind corner before the next split.
  // Both arms curve back towards the original heading.
  const length=Math.min(30,s-24);
  const corner=finalAdvance(arm,24-turn);
  const arc=finalAdvance(corner,length,-dir*(f.pair==='T'?1.51:1.24)*length/30);
  return finalAdvance(arc,s-24-length);
}
// A bend upstream of the later decisions hides the split behind the trees.
// Its direction is independent of the occupied side.
function finalApproachPose(pose,at,d,fork){
  const water=d>=LAST_ROAD.beach&&at<LAST_ROAD.beach?96:0;
  const bend=fork?.bend&&d>fork.d-FINAL_BEND_START;
  if(!bend)return finalAdvance(pose,d-at+water);
  const start=finalAdvance(pose,fork.d-FINAL_BEND_START-at+water);
  const span=FINAL_BEND_START-FINAL_BEND_END;
  const length=Math.min(span,d-fork.d+FINAL_BEND_START);
  const arc=finalAdvance(start,length,fork.bend*length/span);
  return finalAdvance(arc,Math.max(0,d-fork.d+FINAL_BEND_END));
}
function finalLayOut(forks){
  let pose={x:0,z:0,yaw:0},at=0;
  for(const fork of forks){
    fork.origin=finalApproachPose(pose,at,fork.d,fork);
    pose=finalForkPose(fork,FINAL_FORK_LENGTH,finalDirection(fork));
    at=fork.d+FINAL_FORK_LENGTH;
  }
}
function finalRoutePose(forks,d){
  let pose={x:0,z:0,yaw:0},at=0;
  for(const fork of forks){
    if(d<fork.d)return finalApproachPose(pose,at,d,fork);
    if(d<fork.d+FINAL_FORK_LENGTH)return finalForkPose(fork,d-fork.d,finalDirection(fork));
    pose=finalForkPose(fork,FINAL_FORK_LENGTH,finalDirection(fork));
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
// Distance schedules only the onset. Leave the banked road to its own rig.
function planFinalRolls(random){
  const rolls=[];
  for(const [from,to] of [[100,LAST_ROAD.bridge-152],[LAST_ROAD.fields+32,LAST_ROAD.gate-170]]){
    for(let d=from+random()*220;d<to;d+=165+random()*168){
      rolls.push({d,seconds:2.8+random()*.9,dir:random()<.5?-1:1});
    }
  }
  return rolls;
}
function finalRoll(run,d,dt,comfort){
  while(run.rolls[run.nextRoll]?.d<=d){
    const roll=run.rolls[run.nextRoll++];
    if(!comfort)run.spin={...roll,age:0};
  }
  const spin=run.spin;
  if(!spin)return 0;
  spin.age+=dt;
  if(comfort||spin.age>=spin.seconds){run.spin=null;return 0;}
  return spin.dir*2*Math.PI*finalSmooth(0,spin.seconds,spin.age);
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
function finalSpawnAllowed(d,forks=finalRun.forks){
  if(d<96||d>=4896||d>=2256&&d<2448||d>=2640&&d<3384)return false;
  if(forks.some(f=>d>=f.d-72&&d<f.d+96))return false;
  return !LAST_ROAD.gaps.some(g=>d>=g-72&&d<g+72);
}
function finalSpeed(d,target,forks=finalRun.forks){
  const cap=(start,end,v)=>v+(target-v)*(1-finalSmooth(start-38,start,d)*(1-finalSmooth(end,end+24,d)));
  for(const f of forks)if(d>=f.d-100&&d<f.d+72)target=Math.min(target,cap(f.d-60,f.d+48,18));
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
  const rnd = runRandom.route;
  const masks=[1,4,2,6,5,3];
  const saved=offset===checkpointSnapshot?.distance&&checkpointSnapshot?.finalRoad;
  finalRun={
    forks:saved?saved.forks.map(f=>({...f})):planFinalForks(rnd,runRandom.finaleSide,runRandom.finalePose),
    rolls:saved?saved.rolls.map(r=>({...r})):planFinalRolls(rnd),
    nextRoll:0,spin:null,
    gaps:saved?saved.gaps.map(g=>({...g})):LAST_ROAD.gaps.map((d,i)=>({d,mask:masks[(i<2?0:3)+Math.floor(rnd()*3)]})),
    scene:null,watching:false};
  // A debug start inside a hazard backs up to its readable approach.
  for(const h of [...finalRun.forks,...finalRun.gaps]){
    if(offset>=h.d-12&&offset<h.d+('bend' in h?FINAL_FORK_LENGTH:24))offset=h.d-58;
  }
  if(offset>=LAST_ROAD.drop&&offset<LAST_ROAD.beach)offset=LAST_ROAD.bridge-12;
  for(const f of finalRun.forks){
    if(f.d<offset&&!f.done){f.choice=-f.blocked;f.done=true;}
  }
  finalLayOut(finalRun.forks);
  while(finalRun.rolls[finalRun.nextRoll]?.d<offset)finalRun.nextRoll++;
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
  const bend=finalRun.forks.some(f=>f.bend&&d+len>f.d-FINAL_BEND_START&&d<f.d-FINAL_BEND_END);
  const arc=bend?Array.from({length:17},(_,i)=>{
    const s=len*i/16,p=finalPose(d+s);
    return {pos:finalPoint(p),yaw:p.yaw,s};
  }):null;
  const seg=makeSeg(end?'haven':'straight',finalPoint(pose),pose.yaw,{
    trackStart:d,len,parent:prev,samples:fork?finalForkSamples(fork,finalDirection(fork)):arc,noMesh:true
  });
  seg.finalFork=fork;seg.finalGap=gap;seg.lastSection=sector;
  if(fork)buildFinalFork(seg,fork);
  else if(sector==='fall')buildFinalBridge(seg);
  else if(gap)buildBrokenRoad(seg,gap.mask);
  else if(finalRun.forks.some(f=>d>=f.d-72&&d<f.d||d>=f.d+72&&d<f.d+96))buildFinalApproach(seg);
  else if(sector==='exit')buildFinalExit(seg);
  else if(['beach','twist','glass'].includes(sector))buildImpossibleShore(seg);
  else buildSegMesh(seg);
  if(!fork&&!gap)finalEcotone(seg);
  scene.add(ownTrackRoot(seg.group));
  nextSegDist=d+len;
  if(end)havenSpawned=true;
  if(sector==='twist'){
    const hazard=finalTwistHazard(d);
    if(hazard&&d+hazard.s>=trackStartOffset+16)buildFinalTwistHazard(seg,hazard);
  }else if(d>=trackStartOffset+48&&finalSpawnAllowed(d))spawnOnSeg(seg);
  return seg;
}
function pendingFinalFork(d,forks=finalRun?.forks){
  return forks?.find(f=>!f.done&&d>=f.d-FINAL_INPUT_METERS&&d<f.d);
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
// Crossing the node commits once. On an empty road the pre-rolled side
// is harmless. On an occupied road, hesitation leads to the Old One.
function finalMovement(d,mv){
  for(const f of finalRun.forks){
    if(f.done||d>f.d||d+mv<f.d)continue;
    if(!f.choice)f.choice=f.blocked;
    f.done=true;
    if(!f.ordinary&&f.choice===f.blocked){
      beginFinalScene('mistake',f);
      return 0;
    }
    finalLayOut(finalRun.forks);
    // The segment sampler closes over its samples array. Keep that identity.
    const seg=segs.find(s=>s.finalFork===f),points=finalForkSamples(f,f.choice);
    seg.samples.splice(0,seg.samples.length,...points);
    seg.endPos.copy(points.at(-1).pos);seg.endYaw=points.at(-1).yaw;
    ensureTrackAhead();
    if(f.ordinary)continue;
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
  const w=finalRun?.scene?.junction?.finalWatcher;
  if(w?.body.visible)return projectedPortal(camera,{body:w.body,anchor:w.anchor,radius:1.9,model:true},
    ((reduceMotion||reduceFlashes)?.66:.96)*finalSmooth(0,.64,finalRun.scene.age));
  if(!finalRun?.watching||!D.visible)return null;
  const portal=vortexModel?.userData.bones?.Portal;
  const anchor=portal||D;
  return projectedPortal(camera,{body:D,anchor,radius:1.9,model:!!portal},
    reduceMotion?.66:.96,portal?null:D.position.clone().add(new THREE.Vector3(0,11,0)));
}
function updateFinalRoad(dt){
  finalRun.watching=false;
  // Keep the pursuit overlay out of the decision area on every branch.
  // This mask depends only on road geometry, never on the occupied side.
  for(const f of finalRun.forks){
    const lead=f.d-dist;
    if(lead>=-26&&lead<=55)
      vortexFx.amt*=finalSmooth(29,55,lead)+1-finalSmooth(-26,-7,lead);
  }
  // The shore inherits the light at the end of the wave ride. Let the
  // meadow reclaim the horizon while the vault is still breaking up.
  if(dist>=LAST_ROAD.beach-1&&dist<LAST_ROAD.fields+64){
    const inland=finalSmooth(LAST_ROAD.fields-120,LAST_ROAD.fields+48,dist);
    const dusk=finalSmooth(LAST_ROAD.beach,LAST_ROAD.beach+144,dist);
    const sea=_tmpColA.setHex(0x716882).lerp(_tmpColB.setHex(0x655269),dusk);
    scene.background.lerp(sea,1-inland);
    scene.fog.color.copy(scene.background);
    scene.fog.density+=(.013+.001*dusk-scene.fog.density)*(1-inland);
    hemi.intensity+=(1.46-.22*dusk-hemi.intensity)*(1-inland);
    const depth=4.6*finalSmooth(2620,2720,dist)+36*inland*inland;
    updateFinalOcean(t,0,-1.35-depth,finalPose(dist),0);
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
  const roll=finalRoll(finalRun,dist,dt,reduceMotion);
  if(roll)cam.rotateZ(roll);
  for(const seg of segs){
    if(seg.finalWatcher)updateFinalWatcher(seg,dist,reduceMotion||reduceFlashes,dt);
    if(seg.fracture)updateBrokenRoad(seg,dist);
    if(seg.choir)for(const actor of seg.choir){
      const wings=actor.userData.wings;
      wings[0].rotation.y=Math.sin(t*2.8+seg.id)*.48;
      wings[1].rotation.y=-wings[0].rotation.y;
    }
  }
  finalPrompts();
}

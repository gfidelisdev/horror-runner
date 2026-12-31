// One physical timeline for scenery, input and foot contact. Branches split
// for 72 m and rejoin with zero lateral velocity at both ends.
const LAST_ROAD = Object.freeze({
  forks:[384,1080,1824,4440], gaps:[720,1344,1512,2112,2208],
  drop:2304, beach:2328, twist:2712, glass:3360, fields:4008, gate:4992
});
let finalRun=null;
function finalRoadSection(d){
  if(d<96)return 'exit';
  if(d<LAST_ROAD.drop)return 'forest';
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
function finalForkOffset(s,dir){
  return -dir*10*Math.sin(Math.PI*s/72)**2;
}
function finalForkSamples(d,dir){
  return Array.from({length:49},(_,i)=>{
    const s=i*1.5;
    return {pos:new THREE.Vector3(finalForkOffset(s,dir),0,-d-s),s,
      yaw:Math.atan(dir*10*Math.PI/72*Math.sin(2*Math.PI*s/72))};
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
  const u=finalSmooth(LAST_ROAD.twist,3312,d);
  if(comfort)return Math.sin(u*4*Math.PI)*.18;
  return 4*Math.PI*u;
}
function finalLaneFalls(mask,x,y){
  const laneIndex=Math.max(0,Math.min(2,Math.round(x/2.4)+1));
  return y<.08 && !!(mask & (1<<laneIndex));
}
function finalSpawnAllowed(d){
  if(d<96||d>=4896||d>=2256&&d<2448||d>=2640&&d<3384)return false;
  if(LAST_ROAD.forks.some(f=>d>=f-144&&d<f+120))return false;
  return !LAST_ROAD.gaps.some(g=>d>=g-72&&d<g+72);
}
function finalSpeed(d,target){
  const cap=(start,end,v)=>v+(target-v)*(1-finalSmooth(start-38,start,d)*(1-finalSmooth(end,end+24,d)));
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
  finalRun={forks:LAST_ROAD.forks.map((d,i)=>({d,blocked:i<2?(i?-first:first):rnd()<.5?-1:1,choice:0})),
    gaps:LAST_ROAD.gaps.map((d,i)=>({d,mask:masks[(i<2?0:3)+Math.floor(rnd()*3)]})),
    scene:null,watching:false};
  // A debug start inside a hazard backs up to its readable approach.
  for(const h of [...finalRun.forks,...finalRun.gaps]){
    if(offset>=h.d-12&&offset<h.d+(h.blocked?72:24))offset=h.d-58;
  }
  if(offset>=LAST_ROAD.drop&&offset<LAST_ROAD.beach)offset=LAST_ROAD.drop-40;
  trackStartOffset=dist=offset;
  let d=Math.floor(offset/24)*24-24;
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
  const len=fork?72:end?(5000-d)/.52:24;
  const seg=makeSeg(end?'haven':'straight',new THREE.Vector3(0,0,-d),0,{
    trackStart:d,len,parent:prev,samples:fork?finalForkSamples(d,-fork.blocked):null,noMesh:true
  });
  seg.finalFork=fork;seg.finalGap=gap;seg.lastSection=sector;
  if(fork)buildFinalFork(seg,fork);
  else if(gap||sector==='fall')buildBrokenRoad(seg,gap?.mask||7);
  else if(sector==='exit')buildFinalExit(seg);
  else if(['beach','twist','glass'].includes(sector))buildImpossibleShore(seg);
  else buildSegMesh(seg);
  scene.add(ownTrackRoot(seg.group));
  nextSegDist=d+len;
  if(end)havenSpawned=true;
  if(d>=trackStartOffset+48&&finalSpawnAllowed(d))spawnOnSeg(seg);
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
    th.textContent=(LANG==='pt-BR'?'Fuja do Antigo':'Evade the Old One')+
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
function updateFinalRoad(dt){
  finalRun.watching=false;
  const f=finalRun.forks.find(f=>dist>=f.d-85&&dist<f.d+34);
  if(f){
    const x=finalForkOffset(29,f.blocked);
    finalOldOne(x,0,-f.d-29,Math.atan2(-x,29),dt);
    scene.fog.density=Math.min(scene.fog.density,.012);
    // Keep both branches and their occupant in the portrait field of view.
    if(!f.done){
      const u=finalSmooth(f.d-82,f.d-38,dist);
      const framing=cam.aspect<.85?Math.min(20,9/cam.aspect):0;
      const z=cam.position.z+u*(framing+(FP?5:1));
      cam.position.set(cam.position.x*(1-u),cam.position.y+(FP?2.2:1.1)*u,z);
      cam.lookAt(0,2.1+u*2,-f.d-24);
    }
  }
  if(dist>=LAST_ROAD.beach-1&&dist<LAST_ROAD.fields){
    const depth=4.6*finalSmooth(2620,2720,dist);
    updateFinalOcean(t,0,-1.35-depth,-dist,0);
    scene.fog.density=.014;
    scene.background.setHex(0x655269);
    scene.fog.color.copy(scene.background);
    hemi.intensity=1.24;
  }else if(finalRun.ocean)finalRun.ocean.visible=false;
  if(dist>=LAST_ROAD.twist&&dist<=3312){
    const a=finalBank(dist,reduceMotion),c=Math.cos(a),s=Math.sin(a);
    P.position.set(c*px-s*py,s*px+c*py,-dist);
    P.rotation.order='ZXY';P.rotation.z=a;
    // The horizon stays level. The camera follows the centre of the road.
    cam.position.set(FP?c*px-s*(py+eyeY):0,FP?s*px+c*(py+eyeY):3.2,-dist+(FP?-.2:6.2));
    cam.lookAt(0,FP?0:1,-dist-12);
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

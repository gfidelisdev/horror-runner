// Runs after the Shutter/Frosted Glass captures, with RAF drained.
const assert=require('node:assert/strict');
module.exports=async function finaleSmoke(page,saveImage){
  const errors=[];
  page.on('console',msg=>{if(msg.type()==='error'&&/shader|WebGLProgram/i.test(msg.text()))errors.push(msg.text());});
  const frames=await page.evaluate(async()=>{
    const frames={};
    for(const id of ['mc_hat','old_one_vortex'])await assetQueue.request(id,0,true);
    refreshEntityModels();
    start(13,false,'act4_finale');
    setView(false);
    const originalVideo=playVideoCutscene;
    let video;
    playVideoCutscene=paths=>{video=paths[0];state='video_cutscene';};
    function at(d){
      video=null;reset(d);state='play';immortal=false;camB=1;update(.016);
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
    at(360);
    const f=pendingFinalFork(dist);
    if(!f||!finalVortex(cam)||!D.visible)throw Error('Missing Old One');
    until(()=>dist>=373);
    frame('02-fork');
    chooseBranch(-f.blocked);
    until(()=>finalRun.scene?.kind==='mistake'&&finalRun.scene.age>=1.83);
    frame('03-turn');
    until(()=>video?.endsWith('/absorbed.mp4'));
    at(350);until(()=>dist>383.9);
    if(!chooseBranch(pendingFinalFork(dist).blocked))throw Error('Late input lost');
    const safe=pendingFinalFork(dist);
    until(()=>dist>453);
    frame('02b-safe-turn');
    until(()=>dist>465);
    if(Math.abs(curSeg.startYaw-finalForkPose(safe,72,-safe.blocked).yaw)>.0001)
      throw Error('Safe route returned to original heading');
    at(693);frame('04-fracture');
    const bad=[0,1,2].find(i=>finalRun.gaps[0].mask&(1<<i));
    lane=bad;px=LANES[bad];
    until(()=>finalRun.scene?.kind==='pit'&&finalRun.scene.age>.5);
    frame('05-pit');until(()=>video?.endsWith('/absorbed.mp4'));
    at(2280);
    until(()=>finalRun.scene?.kind==='descent');
    pauseGame();const pausedAt=finalRun.scene.age;update(.04);
    if(finalRun.scene.age!==pausedAt)throw Error('Cinematic did not pause');
    resumeGame();
    for(const [age,label] of [[1.4,'06-eye'],[3.75,'07-sea'],[6.97,'08-wave'],[8.56,'09-throw'],[12,'10-hunt']]){
      until(()=>finalRun.scene?.age>=age);frame(label);
      if(age>5.2&&finalRun.ocean.material.uniforms.uVortex.value!==0)throw Error('Funnel still active');
    }
    until(()=>state==='play');
    if(dist!==2340||curSeg.lastSection!=='beach'||FF.active)throw Error('Incorrect beach handoff');
    update(.016);
    // resumeFinalBeach grants .72 s of blinking invulnerability. Sample the
    // next visible frame without forcing visibility or skipping model checks.
    if(inv>0 && !P.visible)until(()=>P.visible,5);
    frame('11-beach');
    at(2878);frame('12-bank');
    if(P.position.distanceTo(finalPoint(finalPose(dist),Math.cos(finalBank(dist,reduceMotion))*px-Math.sin(finalBank(dist,reduceMotion))*py,Math.sin(finalBank(dist,reduceMotion))*px+Math.cos(finalBank(dist,reduceMotion))*py))>.01)throw Error('Bank pose detached');
    at(3134);frame('13-beacon');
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
    let drops=0;
    for(let step=0;step<8000&&!video;step++){
      const fork=pendingFinalFork(dist);
      if(fork&&!fork.choice)chooseBranch(fork.blocked);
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
    return frames;
  });
  for(const [name,data] of Object.entries(frames))saveImage('last-'+name+'.jpg',data);
  assert.deepEqual(errors,[]);
  console.log('Finale: two deaths, escape, ocean, glass vault and gate capture verified');
};

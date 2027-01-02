// G01: take paired images of the actual seeded run. No simulated frames
// advance between material variants. Capture warm GPU-readback timings.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
module.exports=async function(page,saveImage,dir){
  const errors=[],listen=m=>{if(/THREE.WebGLProgram|GL_INVALID|WebGL: INVALID/.test(m.text()))errors.push(m.text());};
  page.on('console',listen);
  await page.exposeFunction('g01SaveImage',saveImage);
  const result=await page.evaluate(async()=>{
    window.requestAnimationFrame=()=>0;
    const originalEligible=alleyMaterialsEligible,originalQuality=adaptiveGraphics.effective;
    const former={FP,highContrast,reduceMotion,reduceFlashes,quality:originalQuality};
    const progress=JSON.stringify(getStoryProgress()),pairs=[],cycles=[],isolation=[];
    console.log('[smoke] G01 asset preloading');
    const needed=['mc_boy','delinquent_teen','bully_malachai','vehicle_sedan',...Object.keys(ASSET_DEFS).filter(k=>k.startsWith('town_'))];
    assetFullPreload=true;
    const ready=await Promise.all(needed.map(key=>assetQueue.request(key,0,true)));
    if(ready.some(x=>x!=='ready'))throw Error('Missing alley asset '+needed.filter((k,i)=>ready[i]!=='ready'));
    console.log('[smoke] G01 assets ready');
    const signature=()=>JSON.stringify({
      segs:segs.map(s=>[s.type,s.special,s.trackStart,s.len,s.startYaw,s.lanes,...s.startPos.toArray()]),
      obs:obs.map(o=>[o.kind,o.seg.trackStart,o.s,o.x,o.hw,o.hd,o.yb,o.yt]),
      sigs:sigs.map(o=>[o.seg.trackStart,o.s,o.x])
    });
    const artCount=root=>{let count=0;root.traverse(o=>{if(o.userData.g01Material)count++;});return count;};
    const totalArt=()=>segs.reduce((n,s)=>n+artCount(s.group),0);
    const cfgStart=(offset=0,chapter='ch1_alley',n=4)=>{
      difficultyMode="normal";start(n,false,chapter,{debug:true,seed:225,offset});immortal=true;
      refreshEntityModels();updatePlayerAppearance(curCfg().charForm);
    };
    const pose=(fp,profile,portrait)=>{
      FP=fp;updatePlayerAppearance(curCfg().charForm);
      adaptiveGraphics.effective=profile;
      R.setPixelRatio(1);R.setSize(portrait?390:960,portrait?844:540,false);
      cam.aspect=portrait?390/844:960/540;cam.updateProjectionMatrix();
      // Use game camera, not a bespoke cinematic lens.
      for(let i=0;i<14;i++)update(.016);
    };
    const gl=R.getContext(),pixel=new Uint8Array(4);
    const draw=()=>{
      R.info.reset();const then=performance.now();renderMainFrame();
      gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
      return {calls:R.info.render.calls,triangles:R.info.render.triangles,textures:R.info.memory.textures,ms:performance.now()-then};
    };
    async function pair(label,profile,fp,control=false,comfort=false){
      const saved=signature(),camState=[...cam.position.toArray(),...cam.quaternion.toArray(),cam.fov,cam.aspect];
      const samples=[[],[]],shots=[];
      // Warm both variants, then alternate order to reduce drift.
      for(const enable of [false,true]){setAlleyMaterialComparison(scene,enable);draw();draw();}
      for(let i=0;i<3;i++)for(const enable of i%2?[true,false]:[false,true]){
        setAlleyMaterialComparison(scene,enable);samples[+enable].push(draw());
      }
      for(const enable of [false,true]){
        setAlleyMaterialComparison(scene,enable);const stat=draw();
        const ms=samples[+enable].map(x=>x.ms).sort((a,b)=>a-b);
        shots.push({...stat,p50:ms[1],p95:ms[2],samples:ms,picture:R.domElement.toDataURL('image/jpeg',.92)});
      }
      if(signature()!==saved||JSON.stringify(camState)!==JSON.stringify([...cam.position.toArray(),...cam.quaternion.toArray(),cam.fov,cam.aspect]))throw Error('Comparison changed gameplay or camera');
      const stem='g01-'+label+'-'+(fp?'fp':'tp')+'-'+profile;
      if(!control&&shots[0].picture===shots[1].picture)throw Error('Material visibility '+stem);
      for(let i=0;i<2;i++){
        await window.g01SaveImage(stem+(i?'-after.jpg':'-before.jpg'),shots[i].picture);
        delete shots[i].picture;
      }
      console.log('[smoke] '+stem+' '+shots.map(s=>s.calls+'/'+s.p95.toFixed(1)).join(' -> '));
      pairs.push({label,profile,camera:fp?'fp':'tp',seed:runTrace.seed,physical:curSeg.trackStart+segS,segment:curSeg.type,special:curSeg.special||null,
        resolution:[R.domElement.width,R.domElement.height],control,comfort,cameraState:camState,before:shots[0],after:shots[1]});
    }
    try{
      // Construction off/on separately, not just the comparison switch:
      // identical seeded path, hazards, rings and lane dimensions.
      for(const offset of [0,288,720]){
        alleyMaterialsEligible=()=>false;cfgStart(offset);const old=signature();
        alleyMaterialsEligible=originalEligible;cfgStart(offset);
        if(signature()!==old||!totalArt())throw Error('G01 changed generated data '+offset);
        if(offset===0){pose(false,'high',false);await pair('arrival','high',false);continue;}
        for(const fp of [false,true])for(const profile of ['low','high']){
          cfgStart(offset);pose(fp,profile,profile==='low');
          await pair('at'+offset,profile,fp);
        }
      }
      cfgStart(720);highContrast=reduceMotion=reduceFlashes=true;
      pose(true,'low',true);await pair('comfort','low',true,false,true);
      highContrast=reduceMotion=reduceFlashes=false;
      // Three sequential gameplay frames, including sprint. A live regular
      // run is kept running to avoid comparing different obstacle layouts.
      cfgStart(288);pose(false,'high',false);const motion=[];
      for(let i=0;i<3;i++){
        if(i===1){dread=.25;if(!requestRunnerSprint())throw Error('Sprint fixture did not activate');}
        for(let f=0;f<15;f++)update(1/60);
        draw();motion.push({distance:curSeg.trackStart+segS,speed,picture:R.domElement.toDataURL('image/jpeg',.92)});
      }
      // Existing protected alley finale art. Force the same comparison hook
      // while looking down a fully protected funnel segment.
      cfgStart(1692);
      const funnel=segs.find(s=>s.special==='alley_funnel_2');
      if(!funnel||artCount(funnel.group))throw Error('Funnel altered or unavailable');
      isolation.push({chapter:'funnel',art:artCount(funnel.group)});
      curSeg=funnel;segS=10;pose(true,'high',false);await pair('funnel','high',true,true);
      for(const [n,id] of [[4,null],[5,'ch2_to_school'],[6,'ch3_police_escape'],[10,'act2_4_cracks']]){
        cfgStart(0,id,n);isolation.push({chapter:id||'classic',art:totalArt()});
        if(totalArt())throw Error('G01 escaped chapter '+id);
      }
      // Verify lifetime after warm allocation, real retry and menu cycles.
      for(let i=0;i<5;i++){
        cfgStart(288);retryRun(4,false,false);
        const live=trackResourceStats();
        exitToMenu();clearTrack();
        cycles.push({live,cleared:trackResourceStats()});
      }
      return {pairs,cycles,isolation,motion,progressUnchanged:progress===JSON.stringify(getStoryProgress())};
    }finally{
      alleyMaterialsEligible=originalEligible;setAlleyMaterialComparison(scene,true);
      FP=former.FP;highContrast=former.highContrast;
      reduceMotion=former.reduceMotion;reduceFlashes=former.reduceFlashes;
      adaptiveGraphics.effective=former.quality;immortal=false;exitToMenu();
    }
  });
  page.off('console',listen);
  for(const pair of result.pairs){
    const stem='g01-'+pair.label+'-'+pair.camera+'-'+pair.profile;
    assert.ok(pair.after.calls<=pair.before.calls+(pair.profile==='low'?2:4),stem+' draw calls');
    assert.ok(Number.isFinite(pair.before.p95)&&Number.isFinite(pair.after.p95));
  }
  for(const [i,shot] of result.motion.entries()){saveImage('g01-motion-'+i+'.jpg',shot.picture);delete shot.picture;}
  fs.writeFileSync(path.join(dir,'g01-cost.json'),JSON.stringify(result,null,2));
  assert.equal(result.pairs.filter(p=>/^at/.test(p.label)).length,8);
  assert.ok(result.progressUnchanged);
  assert.ok(result.cycles.every(x=>x.cleared.roots===result.cycles[0].cleared.roots&&x.cleared.disposableResources===result.cycles[0].cleared.disposableResources));
  assert.deepEqual(errors,[]);
  console.log('G01 evidence:',JSON.stringify(result.pairs.map(({label,camera,profile,before,after})=>({label,camera,profile,before:before.calls,after:after.calls,p95:[before.p95,after.p95]}))));
};

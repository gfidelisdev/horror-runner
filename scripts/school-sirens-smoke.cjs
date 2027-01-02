// G02: same seeded geometry, camera and lighting across each before/after pair.
// All captures come from the built game, including the existing Sirens intro.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
module.exports=async function(page,saveImage,dir){
  const shaderErrors=[],onConsole=m=>{if(/THREE.WebGLProgram|GL_INVALID|WebGL: INVALID/.test(m.text()))shaderErrors.push(m.text());};
  page.on('console',onConsole);
  await page.exposeFunction('g02SaveImage',saveImage);
  const result=await page.evaluate(async()=>{
    window.requestAnimationFrame=()=>0;
    const original=schoolSirensArtEligible,prior={FP,quality:adaptiveGraphics.effective,highContrast,reduceMotion,reduceFlashes};
    const progress=JSON.stringify(getStoryProgress()),pairs=[],isolation=[],cycles=[],routes=[];
    assetFullPreload=true;
    const keys=['mc_boy','vehicle_police','vehicle_sedan',...Object.keys(ASSET_DEFS).filter(k=>k.startsWith('town_'))];
    console.log('[smoke] G02 asset preloading');
    const ready=await Promise.all(keys.map(k=>assetQueue.request(k,0,true)));
    if(ready.some(x=>x!=='ready'))throw Error('G02 missing asset '+keys.filter((k,i)=>ready[i]!=='ready'));
    console.log('[smoke] G02 assets ready');
    const signature=()=>JSON.stringify({
      segs:segs.map(s=>[s.type,s.special,s.trackStart,s.lanes,s.len,...s.startPos.toArray(),s.startYaw,s.sideDir,s.police?.side,s.police?.deadline]),
      obs:obs.map(o=>[o.kind,o.seg.trackStart,o.s,o.x,o.hw,o.hd,o.yb,o.yt]),sigs:sigs.map(o=>[o.seg.trackStart,o.s,o.x])
    });
    const artCount=root=>{let count=0;root.traverse(o=>{if(o.userData.g02Material||o.userData.g02Extra)count++;});return count;};
    const total=()=>segs.reduce((n,s)=>n+artCount(s.group),0);
    const begin=(n,id,offset=0)=>{
      difficultyMode='normal';start(n,false,id,{debug:true,seed:225,offset});immortal=true;
      refreshEntityModels();updatePlayerAppearance(curCfg().charForm);
    };
    const until=(fn,label,limit=900)=>{
      for(let i=0;i<limit;i++){if(fn())return;update(1/60);}
      throw Error('G02 timeout '+label+' '+[state,curSeg.type,segS,dist]);
    };
    const size=(fp,quality)=>{
      FP=fp;updatePlayerAppearance(curCfg().charForm);adaptiveGraphics.effective=quality;
      const w=quality==='low'?390:960,h=quality==='low'?844:540;
      R.setPixelRatio(1);R.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix();
    };
    const gl=R.getContext(),pixel=new Uint8Array(4);
    const draw=()=>{
      R.info.reset();const now=performance.now();renderMainFrame();
      gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
      return {calls:R.info.render.calls,triangles:R.info.render.triangles,textures:R.info.memory.textures,ms:performance.now()-now};
    };
    const warning=()=>segs.filter(s=>s.police).map(s=>[s.trackStart,s.police.root.visible,s.police.side,s.police.deadline,s.police.lamps.map(l=>l.pool.material.opacity)]);
    async function pair(label,fp,quality,control=false){
      const snapshot=()=>JSON.stringify([signature(),warning(),state,dist,segS,t,...cam.position.toArray(),...cam.quaternion.toArray()]);
      const old=snapshot(),samples=[[],[]],shots=[];
      for(const on of [false,true]){setSchoolSirensComparison(scene,on);draw();draw();}
      for(let i=0;i<3;i++)for(const on of i%2?[true,false]:[false,true]){
        setSchoolSirensComparison(scene,on);samples[+on].push(draw());
      }
      for(const on of [false,true]){
        setSchoolSirensComparison(scene,on);const stat=draw(),times=samples[+on].map(x=>x.ms).sort((a,b)=>a-b);
        shots.push({...stat,p50:times[1],p95:times[2],picture:R.domElement.toDataURL('image/jpeg',.91)});
      }
      if(snapshot()!==old)throw Error('G02 changed run during capture '+label);
      if(!control&&shots[0].picture===shots[1].picture)throw Error('G02 not visible '+label);
      const stem='g02-'+label+'-'+(fp?'fp':'tp')+'-'+quality;
      for(let i=0;i<2;i++){await window.g02SaveImage(stem+(i?'-after.jpg':'-before.jpg'),shots[i].picture);delete shots[i].picture;}
      pairs.push({label,profile:quality,camera:fp?'fp':'tp',seed:runTrace.seed,physical:curSeg.trackStart+segS,
        special:curSeg.special||null,segment:curSeg.type,resolution:[R.domElement.width,R.domElement.height],control,before:shots[0],after:shots[1]});
      console.log('[smoke] '+stem+' '+shots.map(s=>s.calls+'/'+s.p95.toFixed(1)).join(' -> '));
    }
    try{
      for(const [n,id,offset] of [[5,'ch2_to_school',1904],[6,'ch3_police_escape',0],[6,'ch3_police_escape',480]]){
        schoolSirensArtEligible=()=>false;begin(n,id,offset);const old=signature();
        schoolSirensArtEligible=original;begin(n,id,offset);
        if(signature()!==old||!total())throw Error('G02 changed generated data '+id+' '+offset);
      }
      // Actual School end sequence, not a synthetic scene; capture gate and
      // courtyard in both camera profiles on the same generated seed.
      for(const [fp,q] of [[true,'low'],[false,'high']]){
        begin(5,'ch2_to_school',1904);size(fp,q);
        until(()=>curSeg.special==='school_gate','school gate');
        for(let i=0;i<9;i++)update(1/60);
        await pair('school-gate',fp,q);
        until(()=>curSeg.special==='school_courtyard','courtyard');
        for(let i=0;i<10;i++)update(1/60);
        await pair('school-courtyard',fp,q);
      }
      // Opening sequence is unchanged: no new warning, gate follows the
      // exact existing angle, and input becomes available at 12 physical m.
      begin(6,'ch3_police_escape');size(false,'high');
      const first=curSeg,second=first.next,fork=second.next,exit=first.schoolExit;
      if(state!=='sirens_intro'||!exit.g02Shadow||!fork.police||fork.police.root.visible)throw Error('G02 intro');
      until(()=>exit.elapsed>2.6,'closed gate');
      await pair('sirens-gate-closed',false,'high');
      until(()=>exit.elapsed>3.52,'opening gate');
      await pair('sirens-gate-opening',false,'high');
      until(()=>state==='play','handoff');
      if(segS!==12||dist!==0||exit.gate.rotation.y<1.56)throw Error('G02 handoff changed');
      await pair('sirens-one-lane',false,'high');
      until(()=>curSeg===second,'two lane');
      size(true,'low');for(let i=0;i<10;i++)update(1/60);
      if(fork.police.root.visible)throw Error('G02 early warning');
      await pair('sirens-two-lanes',true,'low');
      until(()=>fork.police.root.visible,'T warning');
      const eta=(fork.trackStart+fork.police.deadline-curSeg.trackStart-segS)/speed;
      if(Math.abs(eta-1)>.05)throw Error('G02 changed warning time '+eta);
      await pair('sirens-T-warning',true,'low');
      const dir=-fork.police.side;if(!chooseBranch(-dir))throw Error('G02 T input');
      until(()=>fork.chosen||state==='dead','clear T');if(state!=='play'||curSeg!==fork.branches[dir])throw Error('G02 clear route');
      routes.push({type:'fork',result:'escape',eta,side:dir});
      begin(6,'ch3_police_escape');size(false,'high');
      const blocked=curSeg.next.next;
      until(()=>blocked.police.root.visible,'blocked T warning');
      if(!chooseBranch(-blocked.police.side))throw Error('G02 blocked T input');
      until(()=>state==='dead','blocked T capture');
      if(lastDeathCause!=='pursuer_caught')throw Error('wrong T capture');
      routes.push({type:'fork',result:'capture',side:blocked.police.side});
      // Optional side exits: check both capture and straight path using real
      // generator, forcing only the existing procedural segment kind.
      for(const choice of ['capture','straight']){
        const gen=nextSegType;
        try{nextSegType=()=> 'sideexit';begin(6,'ch3_police_escape',504);}finally{nextSegType=gen;}
        const side=curSeg.next;if(side.type!=='sideexit'||side.police?.side!==side.sideDir||side.police.cars.length)throw Error('G02 optional branch');
        size(choice==='straight','high');
        until(()=>side.police.root.visible,'side warning');
        if(choice==='capture'){await pair('sirens-sideexit',false,'high');if(!chooseBranch(-side.police.side))throw Error('side input');until(()=>state==='dead','side capture');if(lastDeathCause!=='pursuer_caught')throw Error('wrong capture');}
        else{until(()=>side.chosen,'side straight');if(state!=='play')throw Error('straight route lost');}
        routes.push({type:'sideexit',result:choice,side:side.police.side});
      }
      highContrast=reduceMotion=reduceFlashes=true;
      begin(6,'ch3_police_escape');size(true,'low');until(()=>state==='play','comfort gate');await pair('sirens-comfort',true,'low');
      const steadyFork=curSeg.next.next;
      until(()=>steadyFork.police.root.visible,'comfort warning');
      const lamps=steadyFork.police.lamps.map(l=>l.pool.material.opacity);
      update(1/60);
      if(JSON.stringify(lamps)!==JSON.stringify(steadyFork.police.lamps.map(l=>l.pool.material.opacity)))throw Error('G02 comfort warning flashes');
      highContrast=reduceMotion=reduceFlashes=false;
      for(const [n,id,offset] of [[4,'ch1_alley',288],[5,null,0],[6,null,0],[6,'ch3_police_escape',1968],[6,'ch3_police_escape',2520],[10,'act2_4_cracks',0]]){
        begin(n,id,offset);const count=total();if(count)throw Error('G02 leaked '+id+' '+offset);
        isolation.push({chapter:id||'classic-'+n,offset,count});
      }
      for(let i=0;i<5;i++){
        begin(6,'ch3_police_escape');retryRun(6,false,false);const live=trackResourceStats();
        exitToMenu();clearTrack();cycles.push({live,cleared:trackResourceStats()});
      }
      return {pairs,isolation,routes,cycles,progressUnchanged:progress===JSON.stringify(getStoryProgress())};
    }finally{
      schoolSirensArtEligible=original;setSchoolSirensComparison(scene,true);
      FP=prior.FP;adaptiveGraphics.effective=prior.quality;highContrast=prior.highContrast;
      reduceMotion=prior.reduceMotion;reduceFlashes=prior.reduceFlashes;immortal=false;exitToMenu();
    }
  });
  page.off('console',onConsole);
  fs.writeFileSync(path.join(dir,'g02-cost.json'),JSON.stringify(result,null,2));
  assert.equal(result.pairs.length,11);assert.ok(result.progressUnchanged);
  assert.ok(result.cycles.every(c=>c.cleared.roots===0&&c.cleared.disposableResources===0));
  assert.deepEqual(shaderErrors,[]);
  for(const p of result.pairs){
    assert.ok(p.after.calls<=p.before.calls+8,'G02 draw budget '+p.label+' '+JSON.stringify(p));
    assert.ok(Number.isFinite(p.before.p95)&&Number.isFinite(p.after.p95));
  }
  console.log('G02 evidence:',JSON.stringify(result.pairs.map(p=>({label:p.label,profile:p.profile,calls:[p.before.calls,p.after.calls],p95:[p.before.p95,p.after.p95]}))));
};

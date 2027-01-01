// Paired Sprint 12 / 12.5 renders. Deliberately bypass legacyDream, which
// points to the much older pre-Sprint-12 route.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
module.exports=async function compareShutter(page,dir,saveImage){
  const errors=[];
  page.on('console',msg=>{if(msg.type()==='error'&&/shader|WebGLProgram/i.test(msg.text()))errors.push(msg.text());});
  const result=await page.evaluate(async()=>{
    // Replacing RAF does not cancel the game's already scheduled update.
    // Drain it before recording positions across an asynchronous GLB load.
    const drained=new Promise(resolve=>window.requestAnimationFrame(resolve));
    window.requestAnimationFrame=()=>0;
    await drained;
    assetFullPreload=true;
    if(await assetQueue.request('mc_boy',0,true)!=='ready')throw Error('Protagonist unavailable');
    start(8,false,'act2_2_shutter');immortal=true;
    refreshEntityModels();updatePlayerAppearance('boy');
    for(let i=0;i<18;i++)update(.016);
    renderMainFrame();
    const liveSky=shutterSky?.visible;
    clearTrack();syncUrbanSky(false);
    const cfg=curCfg(),initial=trackResourceStats(),pairs=[];
    P.position.set(0,0,-6.2);P.rotation.set(0,0,0);P.visible=true;D.visible=false;
    cam.position.set(0,3.3,0);cam.lookAt(0,1.4,-15.2);cam.fov=68;cam.updateProjectionMatrix();
    function frame(d,baseline){
      clearTrack();window.__pacingSetSeed(12500+d);
      let parent=null;
      for(let i=0;i<3;i++){
        const seg=makeSeg('straight',new THREE.Vector3(0,0,-i*TL),0,{noMesh:true,trackStart:d+i*TL,parent});
        buildSegMesh(seg,{shutterBaseline:baseline});scene.add(ownTrackRoot(seg.group));
        if(parent)parent.next=seg;
        parent=seg;
      }
      scene.background.setHex(cfg.bg);scene.fog.density=cfg.fog;hemi.intensity=cfg.hemi[2];moonL.intensity=.75;
      applyDreamAtmosphere(cfg,d);scene.fog.color.copy(scene.background);
      syncShutterSky(!baseline);
      R.info.reset();R.render(scene,cam);
      const cv=document.createElement('canvas');cv.width=64;cv.height=36;
      const ctx=cv.getContext('2d');ctx.drawImage(R.domElement,0,0,64,36);
      const metrics={calls:R.info.render.calls,triangles:R.info.render.triangles};
      const picture=R.domElement.toDataURL('image/png');
      const plans=segs.map(s=>s.group.getObjectByName('dream-environment').userData.shutter||null);
      return {picture,pixels:ctx.getImageData(0,0,64,36).data,metrics,plans};
    }
    for(const [label,d] of [['arrival',144],['infirmary',672],['cliffwalk',1200],['fogbound',1920]]){
      const a=frame(d,true),b=frame(d,false);
      let changed=0;
      for(let i=0;i<a.pixels.length;i+=4){
        if(Math.abs(a.pixels[i]-b.pixels[i])+Math.abs(a.pixels[i+1]-b.pixels[i+1])+Math.abs(a.pixels[i+2]-b.pixels[i+2])>24)changed++;
      }
      pairs.push({label,d,changed,before:a.picture,after:b.picture,base:a.metrics,experiment:b.metrics,
        switched:a.plans.every(p=>!p)&&b.plans.every(Boolean),gallery:b.plans.some(p=>p.gallery),beacon:b.plans.some(p=>p.beacon)});
    }
    // Force a genuine cold obstacle before requesting its GLB. Keep the
    // simulation stopped but let the normal catalog loader resolve.
    clearTrack();
    const testSeg=makeSeg('straight',new THREE.Vector3(),0,{trackStart:672});
    curSeg=testSeg;segS=0;
    mkStaff(testSeg,13,0,'infirmier');
    const first=obs.at(-1),root=first.m;
    if(!first.pendingEnemy)throw Error('Expected a cold surgeon fixture');
    assetFullPreload=false;
    if(!waitingForOpeningEnemies(0))throw Error('First enemy was not prioritized');
    if(waitingForOpeningEnemies(3501))throw Error('Opening timed out but simulation is still waiting');
    if(!root.children.some(c=>c.geometry===shadowCoat))throw Error('Missing slow-network silhouette');
    first.upd(first,.016,14);
    const firstX=first.x;
    if(await assetQueue.request('surgeon')!=='ready')throw Error('Surgeon unavailable');
    if(waitingForOpeningEnemies(3600))throw Error('Opening restarted after timeout');
    if(first.pendingEnemy||first.m!==root||!root.children.some(c=>c.userData.assetKey==='surgeon'))
      throw Error('Unresolved first enemy');
    if(first.x!==firstX||!first.go)throw Error('Attack changed during load '+JSON.stringify({firstX,x:first.x,go:first.go}));
    first.upd(first,.016,12);
    assetFullPreload=true;
    clearTrack();
    const hazards=makeSeg('straight',new THREE.Vector3(),0,{trackStart:672});
    mkStone(hazards,10,-1.8);mkArch(hazards,17);
    const [door,grille]=obs.slice(-2);
    if(!door.m.getObjectByName('shutter-isolation')||!grille.m.getObjectByName('shutter-grille')||
        door.hw!==.8||door.yt!==2.8||grille.yb!==1.35||grille.yt!==2.2)throw Error('Shutter hazard mismatch');
    R.info.reset();R.render(scene,cam);
    const encounter=R.domElement.toDataURL('image/png');
    clearTrack();
    const end=makeSeg('haven',new THREE.Vector3(),0,{trackStart:2200});
    if(!end.group.getObjectByName('shutter-watcher'))throw Error('Missing ward doors');
    R.info.reset();R.render(scene,cam);
    const finale=R.domElement.toDataURL('image/png');
    clearTrack();const after=trackResourceStats();
    exitToMenu();syncShutterSky();
    return {pairs,initial,after,encounter,finale,liveSky,hidden:!shutterSky.visible};
  });
  for(const id of ['encounter','finale']){
    saveImage('shutter-'+id+'.png',result[id]);delete result[id];
  }
  for(const p of result.pairs){
    saveImage('shutter-'+p.label+'-12.png',p.before);
    saveImage('shutter-'+p.label+'-125.png',p.after);
    delete p.before;delete p.after;
  }
  fs.writeFileSync(path.join(dir,'shutter-metrics.json'),JSON.stringify(result,null,2)+'\n');
  console.log('Shutter A/B',JSON.stringify(result));
  // Use the actual campaign, renderer and streamed meshes, including the
  // overlapping school/ward and a continuous traversal of the roundabout.
  const frames=await page.evaluate(async()=>{
    const frames={};
    for(const id of ['delinquent_teen','monster_stalker','bully_malachai','mc_straitjacket','monster_nurse','mad_doctor_v2']) await assetQueue.request(id,0,true);
    refreshEntityModels();setView(false);
    start(16,false,'act2_2_frost');
    immortal=true;
    // RAF is suspended. Advance Three's skinning cache exactly as the
    // normal multipass render loop does, including after a chapter reset.
    function draw() { R.info.reset(); renderMainFrame(); }
    function capture(name) {
      draw();
      if(FP || !P.visible || !activePlayerModel?.visible || !P.parent ||
          !P.matrixWorld.elements.every(Number.isFinite)) throw Error('Invalid runner in '+name);
      const sample=()=> {
        const canvas=document.createElement('canvas');
        canvas.width=128;canvas.height=72;
        const ctx=canvas.getContext('2d');
        ctx.drawImage(R.domElement,0,0,128,72);
        return ctx.getImageData(48,24,32,48).data;
      };
      if(name==='ward'||name==='school'||name==='cell'||name==='shore'){
        const a=sample();
        activePlayerModel.visible=false;draw();
        const b=sample();
        activePlayerModel.visible=true;draw();
        const delta=a.reduce((sum,v,i)=>sum+Math.abs(v-b[i]),0);
        if(delta<500)throw Error('Runner missing from '+name+' frame, delta '+delta);
      }
      frames[name]=R.domElement.toDataURL('image/jpeg',.92);
    }
    for(let i=0;i<25;i++)update(.016);
    camB=1;update(.016);capture('arrival');
    for(const [name,d] of [['ward',62],['garden',645],['gate',1061],['school',1100],['memory',1110],['turn',1528]]){
      reset(d);camB=1;state='play';immortal=true;
      for(let i=0;i<8;i++)update(.016);
      capture(name);
      if(name==='garden' && (!curSeg.group.getObjectByName('lawn') || !curSeg.group.getObjectByName('garden-path')))
        throw Error('Missing garden surfaces');
      if(name==='school' || name==='memory'){
        const m=segs.find(s=>s.trackStart===1104)?.memory;
        if(!m?.person || !m.creature || m.person.visible!==(name==='school') ||
            m.creature.visible!==(name==='memory')) throw Error('Missing school transformation '+name);
      }
    }
    const exit=curSeg.endPos.clone(),heading=curSeg.endYaw;
    let passed=false;
    for(let i=0;i<460 && dist<1642;i++){
      update(.04);
      if(!passed && dist>=1586){capture('fountain');passed=true;}
      if(dist>=1614 && !frames.return)capture('return');
    }
    if(!passed || curSeg.trackStart!==1632 || curSeg.startPos.distanceTo(exit)>.001 ||
        Math.abs(Math.cos(curSeg.startYaw-heading)+1)>.001)throw Error('Unclosed loop '+dist);
    reset(2168);camB=1;state='play';immortal=true;
    for(let i=0;i<250 && state==='play';i++)update(.04);
    if(state!=='win'||curSeg.type!=='haven')throw Error('Cell not reached '+state+' '+dist);
    capture('cell');
    start(17,false,'act4_4_shore');
    reset(1230);camB=1;state='play';update(.016);
    if(!shutterStory())throw Error('Missing coast');
    capture('shore');
    exitToMenu();
    return frames;
  });
  for(const [name,data] of Object.entries(frames))saveImage('frost-'+name+'.jpg',data);
  const route=await page.evaluate(()=>{
    const result={counts:{},encounters:{},metrics:[]},photos={};
    const cfg=LVC[16];
    const saved={lang:LANG,checkpoints:checkpointsEnabled,mode:difficultyMode};
    checkpointsEnabled=true;difficultyMode='normal';LANG='pt-BR';
    function begin(){
      start(16,false,cfg.id);immortal=false;camB=1;
    }
    function take(name){
      R.info.reset();renderMainFrame();
      photos[name]=R.domElement.toDataURL('image/jpeg',.91);
      result.metrics.push([name,R.info.render.calls,R.info.render.triangles]);
    }
    begin();
    update(.05);pauseGame();
    if(!$('pauseStatus').textContent.includes('Vidro Fosco')||!tCutscene('act2_2_end').btn.includes('II.4'))throw Error('Chapter labels');
    resumeGame();
    if(!requestRunnerSprint())throw Error('Initial burst unavailable');
    for(let i=0;i<51;i++)update(.05);
    const fill=()=>parseInt($('runnerSprintBtn').style.getPropertyValue('--sprint-fill'));
    const first=fill();update(.05);update(.05);
    if(!(fill()>first))throw Error('Missing sprint recovery');
    // Start the burst as the enemy crosses, then sample the contact frame.
    begin();
    const threat=obs.find(o=>o.frostTarget===0);
    if(!threat)throw Error('No opening attack');
    const contact=threat.seg.trackStart+threat.s;
    let accelerated=false;
    for(let i=0;i<190 && state==='play' && !threat.hit;i++){
      if(!accelerated && contact-dist<30)accelerated=requestRunnerSprint();
      update(.04);
    }
    if(!accelerated || !threat.hit || !(stumbleT>0 && inv>0 && $('frostNotice').dataset.kind==='hit' && !$('frostNotice').hidden && $('frostNotice').textContent.includes('Impacto'))){
      throw Error('Opening contact '+JSON.stringify({contact,dist,state,accelerated,hit:threat.hit,
        actor:threat.x,px,inv,stumbleT,dread,speed,segS,notice:$('frostNotice').textContent}));
    }
    result.hitAt=dist;
    // A real ring through the normal pickup code. It never grants extra metres.
    const ring=new THREE.Mesh(gRing,mSig);
    scene.add(ownTrackRoot(ring));sigs.push({m:ring,seg:curSeg,s:segS+.4,x:px});
    const before=dread,meters=dist;
    update(.05);
    if(dread>before-.19 || dist>meters+2 || $('frostNotice').dataset.kind!=='ring' || $('frostNotice').hidden)throw Error('Ring feedback');
    begin();
    for(let i=0;i<400 && state==='play';i++)update(.05);
    if(state==='play')throw Error('Center lane still automatic '+dist);
    result.idleDeath=dist;
    function traverse(retry,route="ground"){
      const seen=new Set(),attacks=[];
      let peak=0,ambushes=0;
      for(let i=0;i<5100 && state==='play';i++){
        peak=Math.max(peak,speed);
        const fork=schoolApproach();
        if(fork && !fork.schoolChoice && route!=='ground' && fork.trackStart-dist<34){
          if(!$('forkTouchZones').classList.contains('school'))throw Error('Missing school controls');
          if(fork.frostFork===1){
            $('forkTouchR').click();
            pauseGame();update(.04);
            if($('forkTouchZones').classList.contains('on'))throw Error('School controls during pause');
            resumeGame();
            if(fork.schoolChoice!==1)throw Error('Lost decision on pause');
          }
          else if(!chooseBranch(route==='tower'?-1:1))throw Error('Missing upper landing');
          if(!fork.schoolChoice)throw Error('Lost school choice');
        }
        const next=obs.find(o=>!o.hit && (o.seg.trackStart+o.s-dist)>0);
        if(next){
          const seg=next.seg,action=seg.frostAction,ds=seg.trackStart+(next.impactS??next.s)-dist;
          if(!seen.has(seg)&&ds<18){
            seen.add(seg);
            if(next.attack){
              attacks.push(Math.round(seg.trackStart+next.impactS));
              if(action==='ambush'){
                const blocker=obs.find(o=>o.seg===seg && o.frostProp);
                if(!blocker || blocker.x===seg.frostSafe || next.frostTarget!==0)throw Error('Broken ambush');
                ambushes++;
              }
            }
            if(!retry)result.counts[action]=(result.counts[action]||0)+1;
          }
          if(ds<Math.max(15,speed*.8) && seg.frostSafe!=null){
            const delta=LANES.indexOf(seg.frostSafe)-lane;
            if(delta)dodge(Math.sign(delta));
          }
          if(action==='jump' && ds/speed<.34 && py===0)jump();
          if(action==='duck' && ds/speed<.42 && !slide)duck();
          if(next.frostProp && ds<13 && ds>9 && !photos[next.frostProp])take(next.frostProp);
          if(!retry && !photos[action] && ds<17 && ds>12 && action!=='enemy')take(action);
        }
        update(.05);
        if(stumbleT>0)throw Error('Unavoidable hit at '+dist+' '+next?.seg.frostAction);
        if(curSeg.parent?.overhead?.visible)throw Error('Camera blocked by a passed doorway');
        if(!retry && !photos.greenhouse && dist>=442)take('greenhouse');
        if(!retry && !photos.cloister && dist>=827)take('cloister');
        if(next?.attack && next.seg.trackStart+next.impactS-dist<6 && !photos[next.attack]){
          if(next.x===next.seg.frostSafe || next.s<=next.impactS)throw Error('Invalid charge '+next.attack);
          take(next.attack);
        }
        if(curSeg.trackStart===1536 && result[route]===undefined){
          const h=curSeg.startPos.y;
          const expected={ground:0,upper:6,tower:60}[route];
          if(curSeg.schoolRoute!==route || Math.abs(h-expected)>.01)throw Error('Wrong school exit '+[route,curSeg.schoolRoute,h]);
          result[route]=h;
          take('rotunda-'+route);
        }
        if(route==='tower'){
          for(const [key,m] of [['lobby',1156],['first-flight',1181],['library',1210],['landing',1277],['stairs',1326],['six',1436],['exit',1503]]){
            if(dist>=m && !photos[key]){
              take(key);
              if(key==='stairs'){setView(true);update(.016);take('stairs-fp');setView(false);}
            }
          }
        }
        if(!retry && !photos.warning && segs.some(seg=>seg.warning?.mesh.visible && seg.warning.mesh.material.opacity>.8)){
          take('warning');setView(true);take('warning-fp');setView(false);
        }
        if(!retry && !photos.arcade && dist>=247){
          const mode=adaptiveGraphics.mode;
          applyGraphicsQuality('high');updateFrost(dist);take('arcade');
          const high=result.metrics.at(-1);
          applyGraphicsQuality('low');updateFrost(dist);take('arcade-low');
          const low=result.metrics.at(-1);
          if(low[1]>=high[1] || low[2]>=high[2] || frostUniforms.motion.value>.3)
            throw Error('Frost low profile '+JSON.stringify({high,low}));
          applyGraphicsQuality(mode);updateFrost(dist);
        }
        if(!retry && !result.checkpoint && dist>=1100){
          if(state!=='play'||_checkpointDist!==1100 || frostSector(curSeg.trackStart)!=='school')throw Error('Invalid midpoint '+dist);
          result.checkpoint=_checkpointDist;
        }
      }
      const longestGap=Math.max(...attacks.slice(1).map((d,i)=>d-attacks[i]));
      result.encounters[route]={from:retry?1100:0,attacks:attacks.length,ambushes,longestGap,peak};
      if(attacks.length<(retry?10:25) || longestGap>215 || !ambushes || peak<22.6)throw Error('Attack pacing '+JSON.stringify(result.encounters));
      if(state!=='win'||dist!==2200||curSeg.trackStart!==2184)throw Error('Wrong ending '+[state,dist,curSeg.trackStart]);
      return dist;
    }
    begin();result.finish=traverse(false);
    retryRun(16,true);
    result.resume=dist;
    if(dist!==1100 || curSeg.trackStart+segS!==1100)throw Error('Wrong retry '+dist);
    result.retryFinish=traverse(true,'tower');
    retryRun(16,true);
    result.galleryFinish=traverse(true,'upper');
    if(result.tower!==60 || result.upper!==6 || result.ground!==0)throw Error('School bypass');
    exitToMenu();LANG=saved.lang;checkpointsEnabled=saved.checkpoints;difficultyMode=saved.mode;
    return {result,photos};
  });
  console.log('Frost route',JSON.stringify(route.result));
  for(const [key,data] of Object.entries(route.photos))saveImage('frost-'+key+'.jpg',data);
  for(const action of ['enemy','ambush','jump','duck','passage','hurdle','lintel','split'])assert.ok(route.result.counts[action]>=3,action);
  assert.ok(route.photos.warning && route.photos.arcade);
  assert.deepEqual(errors,[]);
  assert.equal(result.initial.roots,result.after.roots);
  assert.equal(result.initial.disposableResources,result.after.disposableResources);
  assert.ok(result.liveSky&&result.hidden);
  for(const p of result.pairs){
    assert.ok(p.switched&&p.changed>350&&p.experiment.calls<85&&p.experiment.triangles<45000,JSON.stringify(p));
  }
  assert.ok(result.pairs[1].gallery&&result.pairs[2].beacon);
};

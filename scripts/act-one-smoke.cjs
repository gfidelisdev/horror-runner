// Run against the built game. The classic checks exercise actual menu actions.
// Only capture the new campaign scenery.
const assert=require('node:assert/strict');
exports.menu=async function(page){
  const result=await page.evaluate(async()=>{
    window.requestAnimationFrame=()=>0;
    const list=()=>Array.from(document.querySelectorAll('#classicBtns button'),b=>b.textContent);
    setLang('en-US');const en=list();setLang('pt-BR');const pt=list();
    const saved=localStorage.getItem('oldone-progress'),levels=[];
    for(const [id,n] of Object.entries(CLASSIC_RUNS)){
      const button=document.getElementById(id);
      localStorage.setItem('oldone-best'+n,String(100+n));syncMenuRecords();
      if(!button.dataset.best?.includes(String(100+n)))throw Error('Record mismatch '+id);
      button.click();
      if(n===6){
        if(state!=='sirens_intro'||!curSeg.schoolExit||!usesClassicArt())throw Error('Missing classic Sirens opening');
        for(let frame=0;frame<330&&state==='sirens_intro';frame++)update(1/60);
        if(dist!==0||curSeg.lanes!==1||curSeg.schoolExit.gate.rotation.y<1.56)
          throw Error('Classic Sirens control before gate');
      }
      if(state!=='play'||LV!==n||!usesClassicArt())throw Error('Classic start '+id);
      const root=curSeg.group;
      if(root.getObjectByName('act1-details')||root.getObjectByName('calling-details')||
        root.getObjectByName('dream-environment')?.userData.shutter||
        root.getObjectByName('madhouse-interior')?.userData.art||
        root.getObjectByName('madhouse-courtyard')?.userData.art)throw Error('Unexpected art '+id);
      if([4,5,6,8,11].includes(n)){
        win();
        if([4,6,11].includes(n)){beatT=4;update(.016);}
        else await new Promise(resolve=>setTimeout(resolve,1050));
        if(!document.getElementById('gameOverOv').open||!usesClassicArt())throw Error('Standalone ending '+id+' '+state);
        document.getElementById('goRetryBtn').click();
        if(!usesClassicArt()||state!=='play'||LV!==n)throw Error('Standalone retry '+id);
      }
      levels.push(n);exitToMenu();
    }
    const unchanged=localStorage.getItem('oldone-progress')===saved;
    document.getElementById('goCh1').click();
    return {levels,en,pt,unchanged,campaign:!usesClassicArt()&&activeStoryChapterId==='ch1_alley'};
  });
  assert.deepEqual(result.levels,[0,4,5,6,8,11,1,2,3]);
  assert.ok(result.unchanged&&result.campaign&&result.en.length===9&&result.pt.length===9);
  assert.ok(result.en[1].includes('Bullies')&&result.pt[1].includes('Valentões'));
  console.log('Classic scenarios',JSON.stringify(result));
};
exports.scenes=async function(page,saveImage){
  const errors=[];
  page.on('console',m=>{if(m.type()==='error'&&/shader|WebGLProgram/i.test(m.text()))errors.push(m.text());});
  const shots=await page.evaluate(async()=>{
    window.requestAnimationFrame=()=>0;assetFullPreload=true;
    if(await assetQueue.request('mc_boy',0,true)!=='ready')throw Error('Missing player');
    const shots=[];
    for(const [n,id,scenes] of [
      [4,'ch1_alley',[['block',96],['dead-end',1752,['alley_funnel_2','alley_funnel_1','alley_deadend']]]],
      [5,'ch2_to_school',[['school-road',840],['school-gate',1944,['school_gate','school_courtyard','school_entrance']]]],
      [6,'ch3_police_escape',[['sunset',480],['bridge',1968,['bridge','bridge',null]],['woods',2520]]]
    ]){
      start(n,false,id);immortal=true;
      refreshEntityModels();updatePlayerAppearance('boy');
      for(let i=0;i<18;i++)update(.016);
      renderMainFrame();
      if(!callingSky?.visible||urbanSkyDome?.visible)throw Error('Mismatched sky '+id);
      clearTrack();const cfg=curCfg(),base=trackResourceStats();
      for(const [label,d,specials=[]] of scenes){
        clearTrack();window.__pacingSetSeed(d+71);
        let parent=null,details=0;
        for(let i=0;i<3;i++){
          const special=specials[i],end=special==='school_entrance'||special==='alley_deadend';
          const seg=makeSeg(end?'haven':'straight',new THREE.Vector3(0,0,-i*TL),0,
            {special,trackStart:d+i*TL,parent,lanes:label==='dead-end'?(i?1:2):3});
          if(parent)parent.next=seg;parent=seg;
          const root=seg.group.getObjectByName('act1-details');
          if(root)details++;
          root?.traverse(o=>{
            if(!o.isMesh)return;
            const pos=o.geometry.attributes.position;
            for(let j=0;j<pos.count;j++){
              const x=Math.abs(pos.getX(j)),y=pos.getY(j);
              if(!Number.isFinite(x+y+pos.getZ(j))||x<3.25&&y>.1&&y<3.25)throw Error('Clearance '+label+' '+x+' '+y);
            }
          });
        }
        if(!details)throw Error('Art missing '+label);
        scene.background.setHex(cfg.bg);scene.fog.density=cfg.fog;hemi.intensity=cfg.hemi[2];moonL.intensity=.75;
        applyWoodlandFringeAtmosphere(cfg,d);applyWildernessAtmosphere(cfg,d);
        if(n===5)applySchoolAfternoon();
        scene.fog.color.copy(scene.background);
        cam.position.set(0,3.02,.3);cam.lookAt(0,1.72,-19);cam.fov=67;cam.updateProjectionMatrix();
        P.position.set(0,0,-6.3);P.rotation.set(0,0,0);P.visible=true;D.visible=false;
        syncCallingSky(true,d);R.info.reset();R.render(scene,cam);
        shots.push({label,calls:R.info.render.calls,triangles:R.info.render.triangles,picture:R.domElement.toDataURL('image/png')});
      }
      clearTrack();const end=trackResourceStats();
      if(base.roots!==end.roots||base.disposableResources!==end.disposableResources)throw Error('Leaked segment '+id);
    }
    exitToMenu();renderMainFrame();
    if(callingSky.visible)throw Error('Sky left on in menu');
    return shots;
  });
  for(const shot of shots){saveImage('act1-'+shot.label+'.png',shot.picture);delete shot.picture;}
  console.log('Act I campaign',JSON.stringify(shots));
  assert.equal(shots.length,7);assert.deepEqual(errors,[]);
};

// G03: compare the current master materials and G03 on the same game frame.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
module.exports=async function(page,saveImage,dir){
  const errors=[],onConsole=m=>{if(/THREE.WebGLProgram|GL_INVALID|WebGL: INVALID/.test(m.text()))errors.push(m.text());};
  page.on('console',onConsole);await page.exposeFunction('g03SaveImage',saveImage);
  const result=await page.evaluate(async()=>{
    window.requestAnimationFrame=()=>0;assetFullPreload=true;
    const keys=['mc_straitjacket',...Object.keys(ASSET_DEFS).filter(k=>k.startsWith('asylum_'))];
    const loaded=await Promise.all(keys.map(k=>assetQueue.request(k,0,true)));
    if(loaded.some(v=>v!=='ready'))throw Error('G03 missing assets '+keys.filter((k,i)=>loaded[i]!=='ready'));
    const original=hospitalMaterialsEligible,prior={FP,quality:adaptiveGraphics.effective,highContrast,reduceMotion,reduceFlashes};
    const progress=JSON.stringify(getStoryProgress()),pairs=[],isolation=[],cycles=[];
    const begin=(n,id,offset=0)=>{
      difficultyMode='normal';start(n,false,id,{debug:true,seed:225,offset});immortal=true;
      refreshEntityModels();updatePlayerAppearance(curCfg().charForm);
    };
    const size=(fp,q)=>{
      FP=fp;updatePlayerAppearance(curCfg().charForm);adaptiveGraphics.effective=q;
      const w=q==='low'?390:960,h=q==='low'?844:540;R.setPixelRatio(1);R.setSize(w,h,false);
      cam.aspect=w/h;cam.updateProjectionMatrix();
    };
    const sig=()=>JSON.stringify({segs:segs.map(s=>[s.type,s.special,s.trackStart,s.lanes,s.len,...s.startPos.toArray(),s.startYaw,s.sideDir]),
      obs:obs.map(o=>[o.kind,o.seg.trackStart,o.s,o.x,o.hw,o.hd,o.yb,o.yt]),sigs:sigs.map(o=>[o.seg.trackStart,o.s,o.x]),
      galleries:segs.map(s=>{const g=s.group.getObjectByName('impossible-architecture');return g?g.children.map(m=>m.geometry.attributes.position.count):null;})});
    const count=()=>{let mats=0,contacts=0,beds=0,galleries=0;for(const s of segs)s.group.traverse(o=>{
      if(o.userData.g03Material)mats++;if(o.userData.g03Extra)contacts++;
      if(o.userData.asylumProp?.kind==='bed'&&o.userData.g03Shadow)beds++;
      if(o.name==='impossible-architecture')galleries++;
    });return {mats,contacts,beds,galleries};};
    const gl=R.getContext(),pixel=new Uint8Array(4);
    const draw=()=>{R.info.reset();const now=performance.now();renderMainFrame();
      gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
      return {calls:R.info.render.calls,triangles:R.info.render.triangles,textures:R.info.memory.textures,ms:performance.now()-now};};
    async function pair(label,fp,q){
      const snap=()=>JSON.stringify([sig(),state,dist,segS,t,...cam.position.toArray(),...cam.quaternion.toArray(),hemi.intensity,moonL.intensity,scene.fog.density]);
      const before=snap(),samples=[[],[]],shots=[];
      for(const on of [false,true]){setHospitalMaterialsComparison(scene,on);draw();draw();}
      for(let i=0;i<3;i++)for(const on of i%2?[true,false]:[false,true]){setHospitalMaterialsComparison(scene,on);samples[+on].push(draw());}
      for(const on of [false,true]){
        setHospitalMaterialsComparison(scene,on);const stat=draw(),times=samples[+on].map(x=>x.ms).sort((a,b)=>a-b);
        shots.push({...stat,p50:times[1],p95:times[2],picture:R.domElement.toDataURL('image/jpeg',.91)});
      }
      if(snap()!==before||shots[0].picture===shots[1].picture)throw Error('G03 comparison '+label);
      const stem='g03-'+label+'-'+(fp?'fp':'tp')+'-'+q;
      for(let i=0;i<2;i++){await window.g03SaveImage(stem+(i?'-after.jpg':'-before.jpg'),shots[i].picture);delete shots[i].picture;}
      const row={label,camera:fp?'fp':'tp',profile:q,seed:runTrace.seed,physical:curSeg.trackStart+segS,segment:curSeg.type,
        resolution:[R.domElement.width,R.domElement.height],counts:count(),before:shots[0],after:shots[1]};
      pairs.push(row);console.log('[smoke] '+stem+' '+shots.map(s=>s.calls+'/'+s.p95.toFixed(1)).join(' -> '));
    }
    try{
      for(const [n,id,offset,label] of [[1,'act4_1_ward',120,'ward'],[1,'act4_1_ward',2400,'treatment'],[2,'act4_2_twisted',1560,'twisted'],[3,'act4_3_courtyard',1440,'courtyard']]){
        hospitalMaterialsEligible=()=>false;begin(n,id,offset);const old=sig();
        hospitalMaterialsEligible=original;begin(n,id,offset);
        if(old!==sig()||!count().mats)throw Error('G03 generation '+id);
        if(n===2&&!count().galleries)throw Error('G03 gallery missing');
        if(label==='treatment'&&!count().beds)throw Error('G03 grounded bed shadow missing');
        for(const [fp,q] of [[true,'low'],[false,'high']]){
          size(fp,q);for(let i=0;i<12;i++)update(1/60);
          if(state!=='play')throw Error('G03 not in gameplay '+id+' '+state);
          await pair(label,fp,q);
        }
      }
      // Dedicated contact close-up, in the actual treatment run. The bed may
      // be behind the gameplay camera at the default seeded offset.
      begin(1,'act4_1_ward',2400);size(false,'high');for(let i=0;i<12;i++)update(1/60);
      let bed=null,bedSeg=null;
      for(const s of segs)s.group.traverse(o=>{if(!bed&&o.userData.asylumProp?.kind==='bed'&&o.userData.g03Shadow){bed=o;bedSeg=s;}});
      if(!bed)throw Error('G03 contact close-up missing bed');
      const bp=bed.getWorldPosition(new THREE.Vector3()),prop=bed.userData.asylumProp,sm=bedSeg.sample(prop.s);
      cam.position.copy(bp).addScaledVector(sm.right,-prop.side*2.3).addScaledVector(sm.fwd,-2.5);cam.position.y+=2.2;
      cam.lookAt(bp.clone().add(new THREE.Vector3(0,.25,0)));await pair('bed-contact',false,'high');
      highContrast=reduceMotion=reduceFlashes=true;
      begin(2,'act4_2_twisted',1560);size(true,'low');for(let i=0;i<12;i++)update(1/60);await pair('comfort',true,'low');
      highContrast=reduceMotion=reduceFlashes=false;
      for(const [n,id,offset] of [[1,null,120],[2,null,1560],[3,null,1440],[10,'act2_4_cracks',0],[4,'ch1_alley',288],[6,'ch3_police_escape',0]]){
        begin(n,id,offset);const c=count();if(c.mats||c.contacts)throw Error('G03 leaked '+id);isolation.push({id:id||'classic-'+n,...c});
      }
      // Late-loaded grounded bed gets exactly one contact plane.
      const holder=new THREE.Group(),slot=new THREE.Group(),asset=ASSETS.asylum_bed;
      slot.userData.asylumProp={kind:'bed',twisted:false,inverted:false,y:0};slot.userData.g03Contact='ward';
      holder.add(slot);scene.add(ownTrackRoot(holder));delete ASSETS.asylum_bed;
      const absent=!installAsylumDressing(slot);ASSETS.asylum_bed=asset;refreshAsylumDressing('asylum_bed');refreshAsylumDressing('asylum_bed');
      const late=absent&&slot.userData.installed&&holder.children.filter(x=>x.userData.g03Extra).length===1;releaseTrackRoot(holder);
      for(let i=0;i<5;i++){
        begin(1,'act4_1_ward',2400);retryRun(1,false,false);const live=trackResourceStats();exitToMenu();clearTrack();cycles.push({live,cleared:trackResourceStats()});
      }
      return {pairs,isolation,cycles,late,progressUnchanged:progress===JSON.stringify(getStoryProgress()),maps:g03Maps.size,materials:g03Materials.size};
    }finally{
      hospitalMaterialsEligible=original;setHospitalMaterialsComparison(scene,true);
      FP=prior.FP;adaptiveGraphics.effective=prior.quality;highContrast=prior.highContrast;reduceMotion=prior.reduceMotion;reduceFlashes=prior.reduceFlashes;
      immortal=false;exitToMenu();
    }
  });
  page.off('console',onConsole);fs.writeFileSync(path.join(dir,'g03-cost.json'),JSON.stringify(result,null,2));
  assert.equal(result.pairs.length,10);assert.ok(result.progressUnchanged&&result.late);
  assert.ok(result.cycles.every(c=>c.cleared.roots===0&&c.cleared.disposableResources===0));
  assert.ok(result.maps<=5&&result.materials<=12,JSON.stringify({maps:result.maps,materials:result.materials}));
  assert.deepEqual(errors,[]);
  for(const p of result.pairs)assert.ok(p.after.calls<=p.before.calls+6&&p.after.triangles<=p.before.triangles+12,'G03 budget '+JSON.stringify(p));
  console.log('G03 evidence:',JSON.stringify(result.pairs.map(p=>({label:p.label,profile:p.profile,calls:[p.before.calls,p.after.calls],p95:[p.before.p95,p.after.p95]}))));
};

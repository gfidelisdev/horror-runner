const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
module.exports=async function(page,dir,saveImage){
  const result=await page.evaluate(async()=>{
    window.requestAnimationFrame=()=>0;assetFullPreload=true;
    const keys=Object.keys(ASSET_DEFS).filter(k=>k.startsWith('town_'));
    const loaded=await Promise.all(keys.map(k=>assetQueue.request(k,0,true)));
    if(loaded.some(s=>s!=='ready'))throw Error('Urban asset load '+JSON.stringify(loaded));
    await assetQueue.request('mc_boy',0,true);
    const seen=new Set(),metrics=[],snapshots=[];let clearance=Infinity;
    for(const [n,id,distances] of [[4,'ch1_alley',[96,600,1392]],[5,'ch2_to_school',[120,840,1440]],[6,'ch3_police_escape',[480,1200,1800,2520]]]){
      start(n,false,id);clearTrack();immortal=true;
      const cfg=curCfg(),before=trackResourceStats();
      P.visible=true;P.position.set(0,0,-6.2);P.rotation.set(0,0,0);D.visible=false;
      cam.position.set(0,3.0,1.0);cam.lookAt(0,1.6,-18);
      cam.fov=68;cam.updateProjectionMatrix();
      for(const d of distances){
        clearTrack();let slots=0;
        for(let i=0;i<3;i++){
          const seg=makeSeg('straight',new THREE.Vector3(0,0,-i*TL),0,{noMesh:true,trackStart:d+i*TL});
          buildSegMesh(seg);scene.add(ownTrackRoot(seg.group));
          seg.group.updateMatrixWorld(true);
          seg.group.traverse(o=>{
            const p=o.userData.townProp;if(!p)return;
            if(!o.userData.installed)throw Error('Missing '+p.kind);
            if(id==='ch3_police_escape'&&d>=2200)throw Error('Urban in forest');
            slots++;seen.add(p.kind);
            const b=new THREE.Box3().setFromObject(o);
            if(![b.min.x,b.min.y,b.min.z,b.max.x,b.max.y,b.max.z].every(Number.isFinite))throw Error('Non-finite prop');
            const c=b.min.x>0?b.min.x:b.max.x<0?-b.max.x:0;
            clearance=Math.min(clearance,c);
          });
        }
        scene.background.setHex(cfg.bg);scene.fog.density=cfg.fog;scene.fog.color.copy(scene.background);
        hemi.intensity=cfg.hemi[2];moonL.intensity=.75;
        applyWoodlandFringeAtmosphere(cfg,d);applyWildernessAtmosphere(cfg,d);
        if(id==='ch2_to_school')applySchoolAfternoon();
        scene.fog.color.copy(scene.background);syncCallingSky(true,d);
        R.info.reset();R.render(scene,cam);
        metrics.push({id,d,slots,calls:R.info.render.calls,triangles:R.info.render.triangles});
        snapshots.push({name:'town-'+id+'-'+d+'.png',picture:R.domElement.toDataURL('image/png')});
      }
      clearTrack();const after=trackResourceStats();
      if(before.roots!==after.roots||before.disposableResources!==after.disposableResources)throw Error('Track resources leaked');
      const seg=makeSeg('straight',new THREE.Vector3(),0,{noMesh:true,trackStart:120});
      buildSegMesh(seg,{legacyUrban:true,legacyTransition:true,legacyWilderness:true});
      seg.group.traverse(o=>{if(o.userData.townProp)throw Error('Classic has urban model');});
      scene.add(ownTrackRoot(seg.group));clearTrack();
    }
    const key='town_bench',asset=ASSETS[key],holder=new THREE.Group(),slot=new THREE.Group();
    slot.userData.townProp={kind:'bench',tint:0};
    holder.add(slot);scene.add(ownTrackRoot(holder));
    delete ASSETS[key];const absent=!installTownDressing(slot);
    ASSETS[key]=asset;refreshTownDressing(key);refreshTownDressing(key);
    const late=absent&&slot.userData.installed===true&&slot.children.length===1;
    releaseTrackRoot(holder);exitToMenu();
    return {seen:[...seen],loaded,clearance,late,metrics,snapshots};
  });
  for(const s of result.snapshots)saveImage(s.name,s.picture);
  delete result.snapshots;
  fs.writeFileSync(path.join(dir,'town-assets-metrics.json'),JSON.stringify(result,null,2)+'\n');
  assert.ok(result.seen.length>=8,JSON.stringify(result));
  assert.ok(result.clearance>=3.5,JSON.stringify(result));
  assert.equal(result.late,true);
  console.log('Urban assets:',JSON.stringify(result));
};

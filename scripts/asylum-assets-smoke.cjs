// Exercise the actual GLTFLoader, normalized meshes, world positions,
// late attachment and resource ownership in the complete Pages checkout.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
module.exports=async function (page,dir,saveImage){
  const result=await page.evaluate(async()=>{
    window.requestAnimationFrame=()=>0;
    assetFullPreload=true;
    const keys=Object.keys(ASSET_DEFS).filter(k=>k.startsWith('asylum_'));
    const loaded=await Promise.all(keys.map(k=>assetQueue.request(k,0,true)));
    if(loaded.some(s=>s!=='ready'))throw Error('Failed asylum asset '+JSON.stringify(loaded));
    await assetQueue.request('mc_straitjacket',0,true);
    const snapshots=[],models=new Set(),metrics=[];
    let minClearance=Infinity,overhead=Infinity;
    for(const [n,chapter,distances] of [[1,'act4_1_ward',[120,936,1584,2400]],[2,'act4_2_twisted',[240,1560,2880]],[3,'act4_3_courtyard',[192,1440,2304,3360]]]){
      start(n,false,chapter);clearTrack();immortal=true;
      const cfg=curCfg(),before=trackResourceStats();
      P.visible=true;P.position.set(0,0,-6.2);P.rotation.set(0,0,0);D.visible=false;
      cam.position.set(0,2.85,.8);cam.lookAt(0,1.6,-18);
      cam.fov=68;cam.updateProjectionMatrix();
      for(const d of distances){
        clearTrack();
        const group=[];
        for(let i=0;i<3;i++){
          const seg=makeSeg('straight',new THREE.Vector3(0,0,-i*TL),0,{noMesh:true,trackStart:d+i*TL});
          buildSegMesh(seg,{madhouseBaseline:false});
          scene.add(ownTrackRoot(seg.group));group.push(seg.group);
          seg.group.updateMatrixWorld(true);
          seg.group.traverse(o=>{
            if(!o.userData.asylumProp)return;
            const p=o.userData.asylumProp;
            if(!o.userData.installed)throw Error('Missing '+p.kind);
            models.add(p.kind);
            const b=new THREE.Box3().setFromObject(o);
            if(![b.min.x,b.min.y,b.min.z,b.max.x,b.max.y,b.max.z].every(Number.isFinite))throw Error('Non-finite prop');
            if(b.min.y<3.25){
              const clearance=b.min.x>0?b.min.x:b.max.x<0?-b.max.x:0;
              minClearance=Math.min(minClearance,clearance);
            }
            if(b.min.x<3.25&&b.max.x>-3.25)overhead=Math.min(overhead,b.min.y);
          });
        }
        scene.background.setHex(cfg.bg);scene.fog.density=cfg.fog;scene.fog.color.copy(scene.background);
        hemi.intensity=cfg.hemi[2];moonL.intensity=.75;syncShutterSky(n===3);
        R.info.reset();R.render(scene,cam);
        metrics.push({chapter,d,calls:R.info.render.calls,triangles:R.info.render.triangles});
        snapshots.push({name:'asylum-'+chapter+'-'+d+'.png',picture:R.domElement.toDataURL('image/png')});
      }
      clearTrack();
      const after=trackResourceStats();
      if(before.roots!==after.roots||before.disposableResources!==after.disposableResources)throw Error('Track resources leaked');
      const seg=makeSeg('straight',new THREE.Vector3(),0,{noMesh:true,trackStart:120});
      buildSegMesh(seg,{madhouseBaseline:true});
      if(seg.group.getObjectByName('asylum-imported-dressing'))throw Error('Classic art changed');
      scene.add(ownTrackRoot(seg.group));clearTrack();
    }
    // Simulate the normal asynchronous upgrade without rebuilding a track.
    const key='asylum_bed',asset=ASSETS[key];
    const holder=new THREE.Group(),slot=new THREE.Group();
    slot.userData.asylumProp={kind:'bed',twisted:false,inverted:false};
    holder.add(slot);scene.add(ownTrackRoot(holder));
    delete ASSETS[key];const absent=!installAsylumDressing(slot);
    ASSETS[key]=asset;refreshAsylumDressing(key);refreshAsylumDressing(key);
    const late=absent&&slot.userData.installed===true&&slot.children.length===1;
    releaseTrackRoot(holder);exitToMenu();
    return {models:[...models],loaded,minClearance,overhead,late,metrics,snapshots};
  });
  for(const s of result.snapshots)saveImage(s.name,s.picture);
  delete result.snapshots;
  fs.writeFileSync(path.join(dir,'asylum-assets-metrics.json'),JSON.stringify(result,null,2)+'\n');
  assert.ok(result.loaded.every(s=>s==='ready'));
  assert.ok(result.models.length>=7,JSON.stringify(result.models));
  assert.ok(result.minClearance>=3.25&&result.overhead>=3.25,JSON.stringify(result));
  assert.equal(result.late,true);
  console.log('Asylum assets:',JSON.stringify(result));
};

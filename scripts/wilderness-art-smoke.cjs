const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');

module.exports=async function compareWildArt(page,saveImage,dir){
  const errors=[];
  const listen=m=>{if(/THREE.WebGLProgram|GL_INVALID|WebGL: INVALID/.test(m.text()))errors.push(m.text());};
  page.on('console',listen);
  const result=await page.evaluate(async()=>{
    const keys=['branches','statue','dead_tree_a','stump','rock_set_3','wooden_wheelbarrow','wooden_boat_01','pallet_01','walking_trail_fence','roll_top_chimney','outdoor_wall_lamp_01'];
    const models=await Promise.all(keys.map(wildModel));
    if(models.includes(null))throw Error('Missing model '+keys[models.indexOf(null)]);
    const snapshots=[],original=useWildArt,quality=adaptiveGraphics.effective;
    const progress=JSON.stringify(getStoryProgress());
    const cases=[
      [0,'woods',456,'woods'],[0,'woods',2550,'deep-woods'],
      [6,'ch3_police_escape',2520,'rainwood'],[11,'act3_1_calling',1980,'drowned'],[12,'act3_2_swamp_escape',312,'mire'],
      [12,'act3_2_swamp_escape',864,'ruins'],[12,'act3_2_swamp_escape',1810,'drainage'],
      [12,'act3_2_swamp_escape',2160,'farm'],[13,'act4_finale',4784,'gates']
    ];
    async function render(d,mode,save,label){
      const portrait=mode==='mobile'&&save;
      const size=R.getSize(new THREE.Vector2()),aspect=cam.aspect,fov=cam.fov;
      if(portrait){
        R.setSize(390,844,false);cam.aspect=390/844;cam.fov=84;cam.updateProjectionMatrix();
      }
      clearTrack();state='title';
      const cfg=curCfg(),before=trackResourceStats();
      // Disable only this layer for the master reference. Keep other chapter art.
      useWildArt=mode==='base'?()=>false:original;
      adaptiveGraphics.effective=mode==='mobile'?'low':quality;
      let prev=null,instances=0;
      for(let i=0;i<3;i++){
        const seg=makeSeg('straight',new THREE.Vector3(0,0,-i*TL),0,{noMesh:true,trackStart:d+i*TL,parent:prev});
        buildSegMesh(seg);scene.add(ownTrackRoot(seg.group));
        if(prev)prev.next=seg;
        prev=seg;
        const mesh=seg.group.getObjectByName('wild-understory');
        if(mesh)instances+=mesh.geometry.instanceCount;
      }
      await Promise.resolve();
      const dusk=cfg.biome==='act3_calling';
      scene.background.setHex(dusk?0x172624:cfg.bg);
      scene.fog.density=dusk?.037:cfg.fog;
      hemi.intensity=dusk?.62:cfg.hemi[2];moonL.intensity=.75;
      cam.position.set(0,2.67,1.5);cam.lookAt(0,1.88,-25);cam.updateMatrixWorld();
      P.position.set(0,0,-5.8);P.rotation.y=0;P.visible=true;D.visible=false;
      syncUrbanSky(false);dread=.84;applyWildernessAtmosphere(cfg,d);scene.fog.color.copy(scene.background);
      R.info.reset();R.render(scene,cam);
      const image=save?R.domElement.toDataURL('image/jpeg',.93):null;
      const stats={calls:R.info.render.calls,triangles:R.info.render.triangles,instances};
      if(portrait){
        cam.aspect=aspect;cam.fov=fov;cam.updateProjectionMatrix();R.setSize(size.x,size.y,false);
      }
      if(mode==='art'&&save&&['ruins','farm','mire'].includes(label)){
        P.visible=false;
        const farm=label==='farm';
        cam.position.set(-2.1,2.04,farm?-9:-5);
        cam.lookAt(-11,1.65,farm?-16:-12);
        R.render(scene,cam);
        stats.side=R.domElement.toDataURL('image/jpeg',.94);
      }
      clearTrack();
      const after=trackResourceStats();
      if(after.roots!==before.roots||after.disposableResources!==before.disposableResources)throw Error('Retained track resources');
      return {image,...stats,textures:after.textures,geometries:after.geometries};
    }
    try{
      for(const [n,chapter,d,label] of cases){
        start(n,false,chapter);immortal=true;
        refreshEntityModels();updatePlayerAppearance(curCfg().charForm);
        for(let i=0;i<19;i++)animatePlayerFrame(.016,0,{state:'play',py:0,vy:0,speed:12,stumble:0});
        const base=await render(d,'base',true,label),art=await render(d,'art',true,label);
        const mobile=await render(d,'mobile',true,label);
        snapshots.push({label,base,art,mobile});
      }
      const cycles=[];
      for(let i=0;i<4;i++)cycles.push(await render(4784,'art',false));
      start(0);const classic=segs.some(seg=>seg.wildArt);
      return {snapshots,cycles,classic,progressUnchanged:progress===JSON.stringify(getStoryProgress())};
    }finally{
      useWildArt=original;adaptiveGraphics.effective=quality;
      D.visible=true;immortal=false;exitToMenu();syncUrbanSky();
    }
  });
  page.off('console',listen);
  for(const {label,base,art,mobile} of result.snapshots){
    for(const [key,stats] of Object.entries({base,art,mobile})){
      saveImage('wild-'+label+'-'+key+'.jpg',stats.image);delete stats.image;
    }
    if(art.side){saveImage('wild-'+label+'-side.jpg',art.side);delete art.side;}
    console.log('Wild art',label,JSON.stringify({base,art,mobile}));
  }
  fs.writeFileSync(path.join(dir,'wild-profile.json'),JSON.stringify(result,null,2));
  assert.deepEqual(errors,[]);
  assert.equal(result.classic,false);
  assert.ok(result.progressUnchanged);
  for(const {label,base,art,mobile} of result.snapshots){
    assert.ok(!base.instances&&art.instances>0,label);
    assert.ok(art.calls<350&&mobile.calls<=art.calls,label);
  }
  assert.equal(result.cycles[0].geometries,result.cycles.at(-1).geometries);
  assert.equal(result.cycles[0].textures,result.cycles.at(-1).textures);
};

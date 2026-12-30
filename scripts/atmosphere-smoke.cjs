// Capture live materials from the built game. Fixed cameras make the light
// and skyline reproducible while leaving actor and ocean code running.
const assert=require('node:assert/strict');
module.exports=async function(page,saveImage){
  const errors=[];
  page.on('console',m=>{if(m.type()==='error'&&/shader|WebGLProgram/i.test(m.text()))errors.push(m.text());});
  await page.evaluate(()=>{window.requestAnimationFrame=()=>0;});
  const shots=await page.evaluate(async()=>{
    R.setPixelRatio(1);R.setSize(960,540,false);
    const shots=[];
    const save=label=>{
      R.info.reset();renderMainFrame();
      shots.push({label,calls:R.info.render.calls,triangles:R.info.render.triangles,picture:R.domElement.toDataURL('image/png')});
    };
    for(const k of ['mc_boy','mc_hat'])await assetQueue.request(k,0,true);
    const far=cam.far;
    start(14,false,'act2_0_freefall');immortal=true;FF.spawnTimer=100;
    const bank=FF.clouds[0],from=bank.position.clone();
    for(const [label,p] of [['clouds',.11],['maelstrom',.55],['splash',.91]]){
      FF.alt=FF.maxAlt*(1-p);
      for(let i=0;i<12;i++)updateFreefall(.016);
      save(label);
    }
    if(bank.position.x===from.x||bank.position.y===from.y)throw Error('Stationary clouds');
    if(FF.obs.length)throw Error('Unexpected fall obstacles');
    enterUnderwater();FF.subPhase='swim';FF.uwY=-.2;FF.uwVy=3.8;updateFreefall(.016);
    FF.subT=1;updateFreefall(0);save('beacon');
    if(cam.far<338||!FF.surfArms.root.visible||!FF.islandGroup.getObjectByName('freefall-beacon')||
      !callingSky.visible||callingSky.material.uniforms.coast.value!==1)throw Error('Surface horizon');
    const beacon=new THREE.Vector3(4,35.9,2).applyMatrix4(FF.islandGroup.matrixWorld).project(cam);
    if(![beacon.x,beacon.y,beacon.z].every(x=>Math.abs(x)<1))throw Error('Beacon not in view');
    FF.uwZ=FF.islandZ+95;updateFreefall(0);save('island');
    exitToMenu();renderMainFrame();
    if(cam.far!==far||callingSky.visible)throw Error('Leaked horizon');
    start(5,false,'ch2_to_school');immortal=true;
    for(let i=0;i<36;i++)update(.016);
    save('afternoon');
    const u=callingSky.material.uniforms;
    if(u.rain.value!==0||u.afternoon.value!==1||u.coast.value!==0||hemi.intensity<1)throw Error('Afternoon');
    // Hold the camera and sun still. The sky itself must change over time.
    const cv=document.createElement('canvas');cv.width=112;cv.height=30;
    const ctx=cv.getContext('2d');
    function skyPixels(){
      R.render(scene,cam);
      ctx.drawImage(R.domElement,0,0,960,155,0,0,112,30);
      return ctx.getImageData(0,0,112,30).data;
    }
    const before=skyPixels(),clock=cloudDrift;
    paused=true;update(.05);paused=false;
    if(cloudDrift!==clock)throw Error('Wind running while paused');
    for(let i=0;i<60;i++)advanceCloudDrift(1/30,'ch2_to_school',false);
    syncCallingSky(true);const movedSky=skyPixels();
    const changed=before.filter((c,i)=>Math.abs(c-movedSky[i])>8).length;
    if(changed<80)throw Error('Still sky '+changed);
    console.log('[smoke] Sky changed samples',changed);
    start(6,false,'ch3_police_escape');update(.016);renderMainFrame();
    if(u.sunset.value!==1||u.afternoon.value!==0)throw Error('Sunset');
    start(13,false,'act4_finale');immortal=true;update(.016);renderMainFrame();
    if(!callingSky.visible||u.night.value!==1||u.sunset.value)throw Error('Finale sky');
    clearTrack();const cfg=curCfg(),baseline=trackResourceStats();
    for(const [label,d] of [['forest',96],['ruins',1656],['eclipse',3192],['farm',4320],['return',4752],['gates',5000]]){
      clearTrack();window.__pacingSetSeed(d+108);
      const gate=label==='gates';
      let parent=null;
      for(let i=0;i<(gate?1:3);i++){
        const seg=makeSeg(gate?'haven':'straight',new THREE.Vector3(0,0,-i*TL),0,{trackStart:d+i*TL,parent});
        if(parent)parent.next=seg;parent=seg;
        const root=seg.group.getObjectByName(gate?'finale-clock-towers':'finale-road');
        if(!root||!root.userData.triangles)throw Error('No details '+label);
        root.traverse(o=>{
          if(!o.isMesh)return;
          const p=o.geometry.attributes.position;
          for(let j=0;j<p.count;j++){
            const x=p.getX(j),y=p.getY(j),z=p.getZ(j);
            if(!Number.isFinite(x+y+z)||(!gate&&Math.abs(x)<3.25&&y<3.25))throw Error('Clearance '+label);
          }
        });
      }
      scene.background.setHex(cfg.bg);scene.fog.density=cfg.fog;hemi.intensity=cfg.hemi[2];
      applyWildernessAtmosphere(cfg,d);applyFinaleLight(d);scene.fog.color.copy(scene.background);
      cam.position.set(0,2.9,gate?6:1);cam.lookAt(0,gate?4.4:1.83,-21);cam.fov=68;cam.updateProjectionMatrix();
      P.position.set(0,0,gate?-.5:-5.5);P.rotation.set(0,0,0);P.visible=true;D.visible=false;
      curSeg=parent;segS=0;
      save(label);
    }
    clearTrack();const after=trackResourceStats();
    if(after.roots!==baseline.roots||after.disposableResources!==baseline.disposableResources)throw Error('Leaked roots');
    exitToMenu();renderMainFrame();if(callingSky.visible)throw Error('Menu sky');
    return shots;
  });
  for(const s of shots){saveImage('art-'+s.label+'.png',s.picture);delete s.picture;}
  console.log('Atmosphere checks',JSON.stringify(shots));
  assert.equal(shots.length,12);assert.deepEqual(errors,[]);
};

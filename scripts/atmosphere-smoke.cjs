// Capture live materials from the built game. Fixed cameras make the light
// and skyline reproducible while leaving actor and ocean code running.
const assert=require('node:assert/strict');
module.exports=async function(page,saveImage){
  const errors=[];
  page.on('console',m=>{if(m.type()==='error'&&/shader|WebGLProgram/i.test(m.text()))errors.push(m.text());});
  await page.evaluate(()=>{window.requestAnimationFrame=()=>0;});
  // Settle async loads before capturing large frame buffers synchronously.
  await page.evaluate(async()=>{
    R.setPixelRatio(1);R.setSize(960,540,false);
    for(const k of ['mc_boy','mc_hat'])await assetQueue.request(k,0,true);
  });
  const shots=await page.evaluate(()=>{
    const shots=[];
    const save=label=>{
      R.info.reset();renderMainFrame();
      shots.push({label,calls:R.info.render.calls,triangles:R.info.render.triangles,picture:R.domElement.toDataURL('image/jpeg',.94)});
    };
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
    // Start a separate run with enough altitude to wait past the inversion timer.
    start(14,false,'act2_0_freefall');FF.spawnTimer=100;FF.alt=1800;
    for(let i=0;i<30;i++)updateFreefall(.016);
    const debris=FF_DEBRIS.map(([kind,scale,radius])=>{
      const obj=fallProp(kind);
      obj.scale.setScalar(scale);
      const box=new THREE.Box3().setFromObject(obj);
      if(box.getCenter(new THREE.Vector3()).length()>.01||box.isEmpty())throw Error('Off-centre '+kind);
      return obj;
    });
    const display=new THREE.Group();
    debris.forEach((o,i)=>{
      o.rotation.set(-1.08,.28,-.18);
      o.position.set((i%3-1)*5+(i>2?2.5:0),-4,i<3?-3.2:3.2);
      display.add(o);
    });
    display.position.set(FF.px,0,FF.pz);FF.fallGroup.add(display);
    save('debris');FF.fallGroup.remove(display);
    registerFFImpact({hit:false});
    for(let i=0;i<80;i++)updateFreefall(.033);
    const dir=new THREE.Vector3();
    if(!FF.flipped||FF.invertT||cam.getWorldDirection(dir).y<.92)throw Error('Auto recovery');
    save('skyward');
    window.dispatchEvent(new KeyboardEvent('keydown',{key:' ',code:'Space'}));
    window.dispatchEvent(new KeyboardEvent('keyup',{key:' ',code:'Space'}));
    for(let i=0;i<22;i++)updateFreefall(.033);
    if(FF.subPhase!=='fall'||FF.flipped||FF.rollProgress||cam.getWorldDirection(dir).y>-.92)throw Error('Cannot right the player');
    // Reduced-motion keeps the sea visible during the same gameplay state.
    const previousMotion=reduceMotion;
    reduceMotion=true;
    registerFFImpact({hit:false});
    for(let i=0;i<26;i++)updateFreefall(.033);
    if(!FF.flipped||cam.getWorldDirection(dir).y>-.96)throw Error('Comfort camera flipped');
    reduceMotion=previousMotion;
    enterUnderwater();
    if(FF.flipped||FF.rollProgress||FF.invertT)throw Error('Roll leaked underwater');
    // Play the sink and climb in real time instead of teleporting past them.
    immortal=false;
    for(let i=0;i<90;i++){
      updateFreefall(1/30);
      if(i===30)save('plunge');
      if(i===85)save('drowned-school');
    }
    if(FF.subPhase!=='swim'||!FF.deepWater.root.visible)throw Error('Missing ascent');
    keysDown.w=true;
    for(let i=0;i<300&&FF.subPhase==='swim';i++){
      updateFreefall(1/30);
      if(i===58)save('ascent');
      if(i===138)save('shallows');
    }
    if(FF.subPhase!=='surface_swim'||FF.air>=1||FF.air<=0||FF.deepWater.root.visible)throw Error('Invalid ascent or air');
    let splash=false;
    for(let i=0;i<170;i++){
      updateFreefall(1/60);
      if(!splash&&FF.strokeWater.drops.count>4&&FF.strokeWater.hands.some(h=>h.wake.z>.08&&h.wake.z<.14)){
        save('splash-entry');splash=true;
      }
    }
    if(!splash||FF.strokeWater.hands.some(h=>h.entries<2))throw Error('Missing splashes '+FF.strokeWater.hands.map(h=>h.entries));
    delete keysDown.w;
    save('beacon');
    if(cam.far<338||!FF.surfArms.root.visible||!FF.islandGroup.getObjectByName('freefall-beacon')||
      !callingSky.visible||callingSky.material.uniforms.coast.value!==1)throw Error('Surface horizon');
    const beacon=new THREE.Vector3(4,35.9,2).applyMatrix4(FF.islandGroup.matrixWorld).project(cam);
    if(![beacon.x,beacon.y,beacon.z].every(x=>Math.abs(x)<1))throw Error('Beacon not in view');
    FF.uwZ=FF.islandZ+95;updateFreefall(0);save('island');
    // Check the lower portion of the frame for uncovered sky below the sea.
    const frame=document.createElement('canvas');frame.width=96;frame.height=54;
    const painter=frame.getContext('2d');painter.drawImage(R.domElement,0,0,96,54);
    const floor=painter.getImageData(0,41,96,13).data,colorsUnder=new Set();
    for(let i=0;i<floor.length;i+=4)colorsUnder.add((floor[i]<<16)|(floor[i+1]<<8)|floor[i+2]);
    if(colorsUnder.size<45)throw Error('Missing foreground waves');
    const wide=cam.aspect;
    cam.aspect=9/16;cam.fov=84;cam.updateProjectionMatrix();R.setSize(450,800,false);
    keysDown.w=true;
    const hands=FF.strokeWater.hands,entries=hands.map(h=>h.entries);
    let portrait=0;
    for(let i=0;i<90;i++){
      updateFreefall(1/60);
      hands.forEach((hand,j)=>{
        if(hand.entries===entries[j])return;
        entries[j]=hand.entries;
        cam.updateMatrixWorld();
        const pt=hand.tip.clone().project(cam);
        if(Math.abs(pt.x)>.93||Math.abs(pt.y)>.94)throw Error('Offscreen hand '+pt.toArray());
        if(!(portrait&(1<<j)))save('portrait-'+j);
        portrait|=1<<j;
      });
    }
    if(portrait!==3)throw Error('Missing portrait contact');
    delete keysDown.w;
    cam.aspect=wide;cam.fov=68;cam.updateProjectionMatrix();R.setSize(960,540,false);
    FF.uwZ=FF.islandZ+41.9;updateFreefall(.016);
    if(FF.subPhase!=='surface_vortex')throw Error('Missing vortex');
    for(let i=1;i<=482;i++){
      if(i===402)keysDown.w=true;
      updateFreefall(1/30);
      if(i===59)save('lip');
      if(i===122)save('undertow');
      if(i===166)save('lantern');
      if(i===255)save('eye');
      if(i===344)save('ebb');
      if(i===427){
        save('reprieve');
        if(FF.subPhase!=='surface_vortex'||FF.maelstromAmt||FF.uwBiteGroup.visible||!FF.surfArms.root.visible||
           FF.islandGroup.visible||FF.uwY<-.6||FF.uwY>.9)throw Error('No surface reprieve');
      }
      if(![...cam.position.toArray(),...cam.quaternion.toArray()].every(Number.isFinite))throw Error('Bad funnel view');
    }
    delete keysDown.w;
    if(FF.subPhase!=='bite'||FF.uwBiteHead.userData.jaws.length!==4)throw Error('Missing jaws');
    for(let i=0;i<25;i++)updateFreefall(1/30);
    save('lunge');
    const open=FF.uwBiteHead.userData.jaws[0].rotation.x;
    if(FF.uwY<-1.1)throw Error('Dragged before bite');
    for(let i=0;i<16;i++)updateFreefall(1/30);
    save('grip');
    if(FF.uwBiteHead.userData.jaws[0].rotation.x>=open-.4)throw Error('Jaw stationary');
    for(let i=0;i<60;i++)updateFreefall(1/30);
    if(FF.uwY>-10)throw Error('No descent after bite');
    for(const preview of ['ff_swim','ff_island','ff_vortex','ff_bite']){
      runDebugCutscene3D(preview);
      for(let i=0;i<4;i++)updateFreefall(1/30);
      if(![...cam.position.toArray(),...cam.quaternion.toArray(),FF.uwY].every(Number.isFinite))
        throw Error('Invalid preview '+preview);
      if(preview==='ff_vortex'&&!FF.orbit)throw Error('No preview orbit');
    }
    exitToMenu();renderMainFrame();
    if(cam.far!==far||callingSky.visible)throw Error('Leaked horizon');
    start(5,false,'ch2_to_school');immortal=true;
    for(let i=0;i<80;i++){
      update(.016);
      if(![curYaw,camYaw,...P.position.toArray(),...P.quaternion.toArray(),...cam.position.toArray(),...cam.quaternion.toArray()].every(Number.isFinite))
        throw Error('Invalid view '+i+' camera '+camYaw+' player '+curYaw+' xyz '+cam.position.toArray()+' quat '+cam.quaternion.toArray()+
          ' segment '+[curSeg.type,segS,curSeg.sample(segS).pos.toArray()]+' motion '+[speed,px,py,phase,camB,shake,FP]+
          ' player xyz '+P.position.toArray()+' orientation '+P.quaternion.toArray()+' state '+state);
    }
    // Exercise the rare invalid frame even if Chromium did not reproduce it.
    const savedEye=cam.position.clone(),savedRotation=cam.quaternion.clone();
    const runner=P.position.clone(),orientation=P.quaternion.clone(),progress=segS;
    recoverSchoolView();
    if(!cam.position.equals(savedEye)||!cam.quaternion.equals(savedRotation)||!P.quaternion.equals(orientation))throw Error('Valid street camera changed');
    P.quaternion.set(NaN,NaN,NaN,NaN);
    cam.position.set(NaN,NaN,NaN);cam.quaternion.set(NaN,NaN,NaN,NaN);
    recoverSchoolView();
    if(![...cam.position.toArray(),...cam.quaternion.toArray(),...P.quaternion.toArray()].every(Number.isFinite)||
       !runner.equals(P.position)||progress!==segS)throw Error('Street view recovery');
    cam.position.copy(savedEye);cam.quaternion.copy(savedRotation);P.quaternion.copy(orientation);
    save('afternoon');
    const street=document.createElement('canvas');street.width=80;street.height=45;
    const view=street.getContext('2d');view.drawImage(R.domElement,0,0,80,45);
    shots.at(-1).colors=new Set(new Uint32Array(view.getImageData(0,0,80,45).data.buffer)).size;
    const u=callingSky.material.uniforms;
    if(u.rain.value!==0||u.afternoon.value!==1||u.coast.value!==0||hemi.intensity<1)throw Error('Afternoon');
    // Exclude rooftops, actors, camera easing and postprocessing. Sample
    // the actual framebuffer in a fixed view from above the school.
    cam.position.set(0,36,0);cam.lookAt(0,52,-25);
    const clock=cloudDrift;
    paused=true;update(.05);paused=false;
    if(cloudDrift!==clock)throw Error('Wind running while paused');
    const gl=R.getContext();
    function skyPixels(label){
      syncCallingSky(true);save(label);
      const data=new Uint8Array(224*128*4);
      gl.readPixels(Math.floor(gl.drawingBufferWidth/2)-112,Math.floor(gl.drawingBufferHeight/2)-64,
        224,128,gl.RGBA,gl.UNSIGNED_BYTE,data);
      return data;
    }
    const before=skyPixels('wind-0s');
    for(let i=0;i<60;i++)advanceCloudDrift(1/30,'ch2_to_school',false);
    const movedSky=skyPixels('wind-2s');
    const changed=before.filter((c,i)=>Math.abs(c-movedSky[i])>8).length;
    shots.at(-1).changed=changed;
    console.log('[smoke] Sky changed samples',changed,'drift',clock,u.drift.value);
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
  // Compare two draws of the same frame, including the camera and loaded
  // assets. No simulation step or level reconstruction between the draws.
  const pairs=await page.evaluate(()=>{
    const data=[];
    for(const [level,chapter,d] of [[4,'ch1_alley',288],[1,'act4_1_ward',360],
        [11,'act3_1_calling',1980],[12,'act3_2_swamp_escape',312]]){
      start(level,false,chapter,{seed:225,offset:d});camB=1;immortal=true;update(.016);
      for(const mode of ['high','low']){
        applyGraphicsQuality(mode);
        R.setPixelRatio(1);R.setSize(960,540,false);
        const light=()=>JSON.stringify([hemi.intensity,moonL.intensity,moonL.color,moonL.position,scene.fog]);
        const initial=light();
        const take=draw=>{
          R.info.reset();draw();
          return {picture:R.domElement.toDataURL('image/jpeg',.91),
            calls:R.info.render.calls,triangles:R.info.render.triangles};
        };
        const before=take(renderLitFrame),after=take(renderMainFrame);
        if(initial!==light()||nightRig.mist?.mesh.visible)throw Error('Story light escaped '+chapter);
        const extra=mode==='high'?1:0;
        if(after.calls>before.calls+extra||after.triangles>before.triangles+32*extra)
          throw Error('Mist budget '+chapter+' '+mode);
        data.push({chapter,d,mode,before,after});
      }
    }
    exitToMenu();
    return data;
  });
  for(const row of pairs){
    assert.notEqual(row.before.picture===row.after.picture,true,row.chapter);
    for(const side of ['before','after']){
      saveImage('night225-'+row.chapter+'-'+row.mode+'-'+side+'.jpg',row[side].picture);
      delete row[side].picture;
    }
  }
  console.log('Night lighting pairs',JSON.stringify(pairs));
  for(const s of shots){saveImage('art-'+s.label+'.jpg',s.picture);delete s.picture;}
  console.log('Atmosphere checks',JSON.stringify(shots));
  assert.equal(shots.length,31);
  assert.ok(shots.find(s=>s.label==='afternoon').colors>60,'Blank street after leaving the sea');
  assert.ok(shots.find(s=>s.label==='wind-2s').changed>500,'No visible cloud movement');assert.deepEqual(errors,[]);
};

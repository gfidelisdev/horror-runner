// Compare the actual merged chapter against the new environment. Render the
// final two frames with the same animated rig, postprocess clock and camera.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
module.exports=async function compareCalling(page,dir,saveImage){
  const errors=[];
  page.on('console',m=>{if(m.type()==='error'&&/shader|WebGLProgram/i.test(m.text()))errors.push(m.text());});
  const result=await page.evaluate(async()=>{
    window.requestAnimationFrame=()=>0;assetFullPreload=true;assetQueue.limit=1;
    for(const k of ['old_one_vortex','mc_adult'])if(await assetQueue.request(k,0,true)!=='ready')throw Error(k);
    window.__pacingSetSeed(3211);
    start(11,false,'act3_1_calling');immortal=true;
    for(let i=0;i<12;i++)update(.016);
    renderMainFrame();
    const live=callingSky?.visible;
    clearTrack();syncUrbanSky(false);syncShutterSky(false);
    const initial=trackResourceStats(),pairs=[],cfg=curCfg();
    const cv=document.createElement('canvas');cv.width=96;cv.height=54;
    const ctx=cv.getContext('2d',{willReadFrequently:true});
    let nearest=Infinity;
    function capture(render){
      R.info.autoReset=false;R.info.reset();render();R.info.autoReset=true;
      const stats={calls:R.info.render.calls,triangles:R.info.render.triangles};
      ctx.drawImage(R.domElement,0,0,96,54);
      return {stats,picture:R.domElement.toDataURL('image/png'),pixels:ctx.getImageData(0,0,96,54).data};
    }
    function pair(label,d,a,b){
      let changed=0;
      for(let i=0;i<a.pixels.length;i+=4){
        if(Math.abs(a.pixels[i]-b.pixels[i])+Math.abs(a.pixels[i+1]-b.pixels[i+1])+Math.abs(a.pixels[i+2]-b.pixels[i+2])>18)changed++;
      }
      pairs.push({label,d,changed,base:a.stats,experiment:b.stats,before:a.picture,after:b.picture});
    }
    function frame(d,baseline){
      clearTrack();window.__pacingSetSeed(4310+d);
      let parent=null;
      for(let i=0;i<3;i++){
        const seg=makeSeg('straight',new THREE.Vector3(0,0,-i*TL),0,{noMesh:true,parent,trackStart:d+i*TL});
        buildSegMesh(seg,{callingBaseline:baseline});scene.add(ownTrackRoot(seg.group));
        if(parent)parent.next=seg;parent=seg;
        const root=seg.group.getObjectByName('calling-details');
        if(!!root===baseline)throw Error('Incorrect scenery variant');
        root?.traverse(o=>{
          if(!o.isMesh)return;
          const p=o.geometry.attributes.position;
          for(let j=0;j<p.count;j++){
            if(!Number.isFinite(p.getX(j)+p.getY(j)+p.getZ(j)))throw Error('Nonfinite geometry');
            if(p.getY(j)<3.3)nearest=Math.min(nearest,Math.abs(p.getX(j)));
          }
        });
      }
      const dusk=wildSmooth(1000,2160,d);
      scene.background.setHex(cfg.bg).lerp(new THREE.Color(0x0c1412),.94*dusk);
      scene.fog.density=cfg.fog+.024*dusk;hemi.intensity=cfg.hemi[2]*(d>=1000?.72:1)*(1-.35*dusk);
      moonL.intensity=.75;applyWoodlandFringeAtmosphere(cfg,d);applyWildernessAtmosphere(cfg,d);
      scene.fog.color.copy(scene.background);
      cam.position.set(0,3.15,0);cam.lookAt(0,1.7,-17);cam.fov=67;cam.updateProjectionMatrix();
      P.position.set(0,0,-6.3);P.rotation.set(0,0,0);P.visible=true;D.visible=false;
      syncCallingSky(!baseline,d);
      return capture(()=>R.render(scene,cam));
    }
    for(const [label,d] of [['city',48],['fringe',960],['forest',1512],['mire',2400]]){
      pair(label,d,frame(d,true),frame(d,false));
    }
    clearTrack();window.__pacingSetSeed(3211);
    dist=GOAL-24;initTrack(GOAL-24);curSeg=curSeg.next;
    if(!curSeg?.callingVortex?.model)throw Error('Missing Old One');
    segS=curSeg.len*.52;curYaw=camYaw=curSeg.startYaw;
    py=vy=px=shake=0;camB=1;FP=false;state='skid_turn';beatT=1.1;
    update(.016);applyGraphicsQuality('high');
    if(!callingVortexFrame(cam))throw Error('Missing vortex');
    // Only supplemental scenery and sky differ in the haven.
    const details=segs.map(s=>s.group.getObjectByName('calling-details')).filter(Boolean);
    const skyParent=callingSky.parent;skyParent.remove(callingSky);
    details.forEach(o=>o.visible=false);
    const before=capture(()=>renderMainFrame());
    skyParent.add(callingSky);details.forEach(o=>o.visible=true);
    pair('finale',GOAL,before,capture(()=>renderMainFrame()));
    exitToMenu();syncCallingSky();clearTrack();
    return {pairs,initial,after:trackResourceStats(),live,hidden:!callingSky.visible,nearest};
  });
  for(const p of result.pairs){
    saveImage('calling-'+p.label+'-before.png',p.before);
    saveImage('calling-'+p.label+'-after.png',p.after);
    delete p.before;delete p.after;
  }
  fs.writeFileSync(path.join(dir,'calling-metrics.json'),JSON.stringify(result,null,2)+'\n');
  console.log('Calling A/B',JSON.stringify(result));
  assert.deepEqual(errors,[]);
  assert.ok(result.live&&result.hidden&&result.nearest>=3.4);
  assert.equal(result.initial.roots,result.after.roots);
  assert.equal(result.initial.disposableResources,result.after.disposableResources);
  for(const p of result.pairs){
    assert.ok(p.changed>45&&p.experiment.triangles<p.base.triangles+23000&&p.experiment.calls<p.base.calls+45,JSON.stringify(p));
  }
};

// Compare the previous merged generator, not the older legacyMadhouse fallback.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
module.exports=async function compareMadhouse(page,dir,saveImage,n){
  const errors=[];
  page.on('console',m=>{if(m.type()==='error'&&/shader|WebGLProgram/i.test(m.text()))errors.push(m.text());});
  const result=await page.evaluate(async n=>{
    window.requestAnimationFrame=()=>0;assetFullPreload=true;
    if(await assetQueue.request('mc_straitjacket',0,true)!=='ready')throw Error('Missing protagonist');
    const chapter=['act4_1_ward','act4_2_twisted','act4_3_courtyard'][n-1];
    const samples=[[120,936,1584,2400],[240,1560,2880],[192,1440,2304,3360]][n-1];
    start(n,false,chapter);immortal=true;
    refreshEntityModels();updatePlayerAppearance('straitjacket');
    for(let i=0;i<18;i++)update(.016);
    renderMainFrame();
    const live=!!shutterSky?.visible;
    clearTrack();syncUrbanSky(false);syncCallingSky(false);
    const cfg=curCfg(),initial=trackResourceStats(),pairs=[];
    P.position.set(0,0,-6.2);P.rotation.set(0,0,0);P.visible=true;D.visible=false;
    cam.position.set(0,2.78,.8);cam.lookAt(0,1.78,-22);cam.fov=68;cam.updateProjectionMatrix();
    let nearest=Infinity,overhead=Infinity;
    const cv=document.createElement('canvas');cv.width=80;cv.height=45;
    const ctx=cv.getContext('2d',{willReadFrequently:true});
    function frame(d,baseline){
      clearTrack();window.__pacingSetSeed(n*10000+d);
      let parent=null;
      for(let i=0;i<3;i++){
        const seg=makeSeg('straight',new THREE.Vector3(0,0,-i*TL),0,{noMesh:true,trackStart:d+i*TL,parent});
        buildSegMesh(seg,{madhouseBaseline:baseline});scene.add(ownTrackRoot(seg.group));
        if(parent)parent.next=seg;
        parent=seg;
        const root=seg.group.getObjectByName(n===3?'madhouse-courtyard':'madhouse-interior');
        if(!root||root.userData.art!==!baseline)throw Error('Incorrect generator '+chapter);
        if(!baseline)root.traverse(o=>{
          if(!o.isMesh)return;
          const p=o.geometry.attributes.position;
          for(let k=0;k<p.count;k++){
            const x=Math.abs(p.getX(k)),y=p.getY(k);
            if(!Number.isFinite(x+y+p.getZ(k)))throw Error('Nonfinite vertex');
            if(y<3.25)nearest=Math.min(nearest,x);
            if(x<3.25)overhead=Math.min(overhead,y);
          }
        });
      }
      scene.background.setHex(cfg.bg);scene.fog.density=cfg.fog;hemi.intensity=cfg.hemi[2];moonL.intensity=.75;
      scene.fog.color.copy(scene.background);syncShutterSky(n===3&&!baseline);
      R.info.reset();R.render(scene,cam);ctx.drawImage(R.domElement,0,0,80,45);
      const metrics={calls:R.info.render.calls,triangles:R.info.render.triangles};
      return {picture:R.domElement.toDataURL('image/png'),pixels:ctx.getImageData(0,0,80,45).data,metrics};
    }
    for(const d of samples){
      const a=frame(d,true),b=frame(d,false);
      let changed=0;
      for(let i=0;i<a.pixels.length;i+=4){
        if(Math.abs(a.pixels[i]-b.pixels[i])+Math.abs(a.pixels[i+1]-b.pixels[i+1])+Math.abs(a.pixels[i+2]-b.pixels[i+2])>18)changed++;
      }
      pairs.push({label:madhouseSector(cfg.biome,d,GOAL),d,changed,before:a.picture,after:b.picture,base:a.metrics,experiment:b.metrics});
    }
    clearTrack();const after=trackResourceStats();
    exitToMenu();renderMainFrame();
    return {chapter,pairs,initial,after,nearest,overhead,live,hidden:!shutterSky?.visible};
  },n);
  for(const p of result.pairs){
    saveImage('mh-'+p.label+'-before.png',p.before);
    saveImage('mh-'+p.label+'-after.png',p.after);
    delete p.before;delete p.after;
  }
  fs.writeFileSync(path.join(dir,'mh-'+n+'.json'),JSON.stringify(result,null,2)+'\n');
  console.log('Madhouse A/B',JSON.stringify(result));
  assert.deepEqual(errors,[]);
  assert.equal(result.initial.roots,result.after.roots);
  assert.equal(result.initial.disposableResources,result.after.disposableResources);
  assert.ok(result.live===(n===3)&&result.hidden&&result.nearest>=3.25&&result.overhead>=3.25);
  for(const p of result.pairs)assert.ok(p.changed>100&&p.experiment.calls<p.base.calls+40&&p.experiment.triangles<p.base.triangles+30000,JSON.stringify(p));
};

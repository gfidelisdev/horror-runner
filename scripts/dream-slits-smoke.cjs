const fs=require('node:fs');
const path=require('node:path');

module.exports=async(page,saveImage,dir)=>{
  await page.evaluate(async()=>{
    window.requestAnimationFrame=()=>0;
    await assetFocusPromise;
    await assetQueue.request('mc_boy',0,true);
  });
  const report=[];
  for (const mobile of [true,false]) {
    await page.setViewportSize(mobile?{width:390,height:844}:{width:960,height:540});
    for (const fp of [true,false]) for (const level of [7,8]) {
      const result=await page.evaluate(({mobile,fp,level})=>{
        const name=level===7?'jacob':'shutter';
        safeStorageSet('oldone-gfx',mobile?'low':'high');
        applySettings(); resize();
        start(level,false,level===7?'act2_1_jacob':'act2_2_shutter',{debug:true,seed:62,offset:1250});
        cam.position.set(0,0,0); cam.up.set(0,1,0); cam.quaternion.identity();
        camB=1; eyeY=fp?2.15:1.7; setView(fp);
        const first=curSeg, images={}, rows=[];
        const wells=()=>segs.map(s=>s.group.getObjectByName('dream-light-wells')).filter(Boolean);
        const well=first.group.getObjectByName('dream-light-wells');
        if (!well?.visible || well.geometry.index.count/3>160) throw Error('Missing or costly light wells '+name);
        let retired=false;
        well.geometry.addEventListener('dispose',()=>retired=true);
        const ctx=document.createElement('canvas').getContext('2d');
        function measure(active,label) {
          for (const w of wells()) w.visible=active;
          const samples=[];
          for (let i=0;i<4;i++) {
            R.info.reset();
            const t=performance.now();
            R.render(scene,cam);
            ctx.drawImage(R.domElement,0,0,1,1); ctx.getImageData(0,0,1,1);
            if(i) samples.push(performance.now()-t);
          }
          samples.sort((a,b)=>a-b);
          images[label]=R.domElement.toDataURL('image/jpeg',.92);
          return {calls:R.info.render.calls,triangles:R.info.render.triangles,
            textures:R.info.memory.textures,p50:samples[1],p95:samples[2]};
        }
        for (const frames of [19,20]) {
          for(let i=0;i<frames;i++)update(1/60);
          if(first!==curSeg)throw Error('Changed straight');
          const d=runPosition();
          const key=['g05',name,fp?'fp':'tp',mobile?'low':'high',frames].join('-');
          const before=measure(false,key+'-before'),after=measure(true,key+'-after');
          if (runPosition()!==d || after.calls<=before.calls || after.calls-before.calls>wells().length ||
              images[key+'-before']===images[key+'-after']) throw Error('Invalid comparison '+key+JSON.stringify({before,after,count:wells().length}));
          rows.push({key,d,obstacle:obs[0]?.s,before,after});
        }
        pauseGame();
        const control=$(fp?'setReduceMotion':'setReduceFlashes');
        control.click();
        if(wells().some(w=>w.visible))throw Error('Comfort');
        control.click(); resumeGame(); retryRun();
        if(!retired)throw Error('Light well buffer leaked');
        return {images,rows};
      },{mobile,fp,level});
      for(const [key,img] of Object.entries(result.images))saveImage(key+'.jpg',img);
      report.push(...result.rows);
    }
  }
  fs.writeFileSync(path.join(dir,'g05-cost.json'),JSON.stringify(report,null,2));
  console.log('G05',JSON.stringify(report));
};

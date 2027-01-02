// Controlled A/B: replay the same track and measure the projected obstacle
// against its own background, not the sky or the average of the frame.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
module.exports=async function contrast(page,dir,saveImage){
  await page.setViewportSize({width:800,height:450});
  const result=await page.evaluate(async()=>{
    const drained=new Promise(resolve=>requestAnimationFrame(resolve));
    window.requestAnimationFrame=()=>0;
    await drained;
    await assetQueue.request('mc_boy',0,true);
    const frames={},rows=[],palette=frostHallPalette;
    const original=(school,back)=>({
      floor:school?0xb5a790:0xadb7ad,wall:school?0xe6cda6:back?0xc4ccc3:0xe1ddca,
      window:school?0xebcfa4:back?0x99bcc0:0xc7dfda,
      pool:school?0xd6b88e:back?0x829fa1:0xb9c9bd,diffuser:0xe1e6ce
    });
    const cv=document.createElement('canvas');
    cv.width=480;cv.height=270;
    const ctx=cv.getContext('2d',{willReadFrequently:true});
    function render(){
      R.info.reset();renderMainFrame();
      ctx.filter=R.domElement.style.filter||'none';
      ctx.drawImage(R.domElement,0,0,480,270);
      const data=ctx.getImageData(96,81,288,135).data;
      const luma=new Float32Array(data.length/4);
      for(let i=0;i<luma.length;i++)
        luma[i]=.2126*data[4*i]+.7152*data[4*i+1]+.0722*data[4*i+2];
      return luma;
    }
    for(const flight of [false,true])for(const quality of ['high','low'])for(const after of [false,true]){
      applyGraphicsQuality(quality);
      setView(false);
      highContrast=reduceFlashes=quality==='low';
      frostHallPalette=after?palette:original;
      const offset=flight?1536:48;
      window.__pacingSetSeed(808);
      start(flight?9:16,false,flight?'act2_3_clouds':'act2_2_frost',{seed:808,offset,debug:true});
      setView(false);immortal=true;camB=1;
      if(flight)setHeavenHellDebug(.98);
      for(let i=0;i<6;i++)update(.016);
      for(const o of [...obs,...sigs])o.m.visible=false;
      if(flight)mkSkyWall(curSeg,segS,0,py);
      else frostObstacle(curSeg,segS,0,'jump');
      const target=obs.at(-1).m;
      if(flight){
        if(flightRelief.value!==flightContrast(.98,highContrast))throw Error('Missing storm relief');
        if(!after)flightRelief.value=0;
      }
      for(const fp of [false,true]){
        setView(fp);
        const sm=curSeg.sample(segS);
        cam.position.copy(sm.pos).addScaledVector(sm.fwd,fp?.2:-6.2);
        cam.position.y+=(flight?py:0)+(fp?(flight?.25:1.55):flight?1.35:3.3);
        const look=sm.pos.clone().addScaledVector(sm.fwd,18);
        look.y+=flight?py+.15:1.3;
        cam.lookAt(look);
        target.visible=false;
        const bg=render();
        target.visible=true;
        for(const distance of [30,20,12]){
          let seg=curSeg,s=segS+distance;
          while(s>seg.len){s-=seg.len;seg=seg.next;}
          placeOnSeg(target,seg,s,flight?1.6:0);
          if(flight)target.position.y+=py;
          const pixels=render();
          const label=['q08',flight?'hell':'ward',quality,fp?'fp':'tp',distance,after?'after':'before'].join('-');
          frames[label]=cv.toDataURL('image/jpeg',.94);
          if(distance===20){
            const gray=document.createElement('canvas');
            gray.width=cv.width;gray.height=cv.height;
            const g=gray.getContext('2d');
            g.filter='grayscale(1)';g.drawImage(cv,0,0);
            frames[label+'-gray']=gray.toDataURL('image/jpeg',.94);
          }
          let total=0,count=0,clipped=0,bright=0;
          for(let i=0;i<pixels.length;i++){
            const delta=Math.abs(pixels[i]-bg[i]);
            if(delta>=4){total+=delta;count++;}
            if(pixels[i]>=250)clipped++;
            if(pixels[i]>=165)bright++;
          }
          rows.push({label,clipped,bright,count,contrast:total/Math.max(1,count),calls:R.info.render.calls,triangles:R.info.render.triangles});
        }
      }
      highContrast=reduceFlashes=false;
      if(flight)setHeavenHellDebug(null);
    }
    frostHallPalette=palette;
    return {frames,rows};
  });
  for(const [name,data] of Object.entries(result.frames))saveImage(name+'.jpg',data);
  fs.writeFileSync(path.join(dir,'q08.json'),JSON.stringify(result.rows,null,2));
  for(const row of result.rows.filter(r=>r.label.endsWith('after'))){
    const base=result.rows.find(r=>r.label===row.label.replace('after','before'));
    assert.ok(row.count>0 && row.calls<=base.calls+1,JSON.stringify({base,row}));
    assert.ok(row.contrast>base.contrast,JSON.stringify({base,row}));
    if(row.label.includes('ward'))assert.ok(row.bright<base.bright && row.clipped<=base.clipped,JSON.stringify({base,row}));
  }
};

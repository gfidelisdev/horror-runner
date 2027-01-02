// Compare exactly the same rendered scene, then exercise the mobile lifecycle
// with normal quality selection and the real visibilitychange listener.
const fs=require('node:fs'), path=require('node:path');
module.exports=async(page,saveImage,dir,bootMs)=>{
  const review={bootMs,views:[],hud:[]};
  await page.evaluate(async()=>{
    window.requestAnimationFrame=()=>0;
    await assetFocusPromise;
    setView(false);
  });
  const chapters=await page.evaluate(()=>{
    const levels=[4,5,6,14,7,16,9,10,11,12,1,2,3,17,13];
    if(STORY_ORDER.length!==levels.length)throw Error('Update the campaign sheet');
    const list=STORY_ORDER.map(({id},i)=>({id,level:levels[i]}));
    list.push({id:'act2_2_shutter',level:8},{id:'woods',level:0});
    return list;
  });
  for(const mobile of [true,false]){
    const mode=mobile?'low':'high';
    await page.setViewportSize(mobile?{width:390,height:844}:{width:960,height:540});
    await page.evaluate(({chapters,mobile,mode})=>{
      applyGraphicsQuality(mode);resize();
      const width=mobile?152:320,height=mobile?329:180;
      const cols=mobile?4:3;
      const sheet=document.createElement('canvas');
      sheet.width=(width*2+16)*cols;sheet.height=(height+36)*Math.ceil(chapters.length/cols);
      const ctx=sheet.getContext('2d');ctx.fillStyle='#12171c';ctx.fillRect(0,0,sheet.width,sheet.height);
      ctx.font='14px monospace';ctx.fillStyle='#e8ede9';
      window.reviewPanel={sheet,ctx,width,height,cols};
    },{chapters,mobile,mode});
    const rows=[];
    for(const [index,{id,level}] of chapters.entries()){
      console.log('Campaign frame',mode,id);
      const offset=({4:288,5:288,6:480,7:1250,8:1250,11:1980,12:312,1:120,2:1560,3:1440,0:456})[level]||0;
      await page.evaluate(({id,level,offset})=>{
        start(level,false,id,{debug:true,seed:225,offset});
      },{id,level,offset});
      await page.evaluate(()=>assetFocusPromise.then(()=>true));
      const row=await page.evaluate(({id,index,offset})=>{
        const {ctx,width,height,cols}=window.reviewPanel;
        immortal=true;camB=1;
        for(let k=0;k<18;k++)update(1/60);
        if(![cam.fov,...cam.position.toArray(),...cam.quaternion.toArray()].every(Number.isFinite))
          throw Error('Bad camera '+id);
        const x=(index%cols)*(width*2+16), y=Math.floor(index/cols)*(height+36);
        ctx.fillText(id+'   A / B',x,y+21);
        function capture(grade){
          const col=x+(grade?width+2:0),samples=[];
          for(let k=0;k<4;k++){
            R.info.reset();
            const time=performance.now();
            renderWithNightLight(renderLitFrame,grade);
            ctx.drawImage(R.domElement,col,y+28,width,height);
            const data=ctx.getImageData(col,y+28,width,height).data;
            if(k)samples.push(performance.now()-time);
            if(k!==3)continue;
            let luma=0,black=0,clipped=0;
            for(let i=0;i<data.length;i+=4){
              const light=.2126*data[i]+.7152*data[i+1]+.0722*data[i+2];
              luma+=light;if(light<12)black++;if(light>=250)clipped++;
            }
            samples.sort((a,b)=>a-b);
            const pixels=width*height;
            return {mean:luma/pixels,black:black/pixels,clipped:clipped/pixels,
              calls:R.info.render.calls,triangles:R.info.render.triangles,
              textures:R.info.memory.textures,p50:samples[1],p95:samples[2]};
          }
        }
        const before=capture(false),after=capture(true);
        if(!(after.mean>0 && after.mean<255) || before.calls!==after.calls || before.triangles!==after.triangles)
          throw Error('Exposure comparison '+JSON.stringify({id,before,after}));
        exitToMenu();
        if(performanceStats().vortexTargets.allocated)throw Error('Target retained after '+id);
        return {id,offset,before,after};
      },{id,index,offset});
      rows.push(row);
    }
    saveImage('g08-'+mode+'.jpg',await page.evaluate(()=>window.reviewPanel.sheet.toDataURL('image/jpeg',.94)));
    review.views.push({mode,rows});
    fs.writeFileSync(path.join(dir,'g08-review.json'),JSON.stringify(review,null,2));
  }
  await page.evaluate(()=>{
    applyGraphicsQuality('low');start(4,false,'ch1_alley',{debug:true,seed:225,offset:288});
    immortal=true;update(.016);
  });
  for (const [width,height] of [[390,844],[360,640],[360,800],[844,390],[667,375],[768,1024],[2560,1080]]) {
    await page.setViewportSize({width,height});
    review.hud.push(await page.evaluate(()=>{
      resize();update(.016);
      const targets=['vw','muteHudBtn','pauseHudBtn'];
      const boxes=targets.map(id=>$(id).getBoundingClientRect().toJSON());
      const overlap=(a,b)=>a.x<b.right && a.right>b.x && a.y<b.bottom && a.bottom>b.y;
      const other=['turnHint','memoryCue','horrorCue','tutBanner','forkTouchZones']
        .filter(id=>$(id)?.classList.contains('on')).map(id=>$(id).getBoundingClientRect());
      const hud=$('hud').getBoundingClientRect(), sprint=$('runnerSprintBtn').getBoundingClientRect();
      if(boxes.some((b,i)=>b.width<44||b.height<44||b.x<0||b.right>innerWidth+.5||
        boxes.slice(i+1).some(c=>overlap(b,c))) || other.some(b=>overlap(b,hud)||overlap(b,sprint)))
        throw Error('Touch geometry '+JSON.stringify({width:innerWidth,boxes,other}));
      return {width:innerWidth,height:innerHeight,fov:cam.fov,boxes};
    }));
  }
  await page.setViewportSize({width:390,height:844});
  fs.writeFileSync(path.join(dir,'g08-review.json'),JSON.stringify(review,null,2));
  console.log('G08 lifecycle');
  review.lifecycle=await page.evaluate(async()=>{
    resize();exitToMenu();
    const transitions=[];
    const sample=()=>({...trackResourceStats(),heap:performance.memory?.usedJSHeapSize});
    for(let n=0;n<2;n++){
      for(const lv of [4,5,6,7,8,9,12,16]){
        start(lv,false,LVC[lv].id,{debug:true,seed:225,offset:lv===6?480:0});
        await assetFocusPromise;
        for(let k=0;k<10;k++)update(1/60);
        if(!Number.isFinite(cam.position.x+cam.position.y+cam.position.z))throw Error('Bad transition '+lv);
        renderMainFrame();exitToMenu();renderMainFrame();releaseDetachedMixers();
        if(_vortexRT||_monsterRT)throw Error('Retained targets');
        transitions.push({lv,...sample()});
      }
    }
    const firstCycle=transitions[7].textures,secondCycle=transitions[15].textures;
    if(secondCycle>firstCycle)throw Error('Growing texture count '+JSON.stringify(transitions));
    start(12,false,'act3_2_swamp_escape',{debug:true,seed:225,offset:312});
    await assetFocusPromise;
    immortal=true;
    const times=[];
    let peak=0;
    for(let i=0;i<300;i++){
      const startTime=performance.now();
      update(1/30);times.push(performance.now()-startTime);
      if(i%30===0)renderMainFrame();
      peak=Math.max(peak,segs.length);
      if(i===149){
        const d=dist;
        keysDown.w=true;
        const hide=hidden=>{
          Object.defineProperty(document,'hidden',{configurable:true,value:hidden});
          document.dispatchEvent(new Event('visibilitychange'));
        };
        hide(true);update(.05);hide(false);delete document.hidden;
        if(!paused || d!==dist || keysDown.w || runnerSprint.active)throw Error('Background pause');
        resumeGame();
        if(paused)throw Error('Resume failed');
      }
    }
    if(peak>14||!(dist>312)||state!=='play')throw Error('Long run '+JSON.stringify({dist,peak,state}));
    times.sort((a,b)=>a-b);
    return {transitions,peak,dist,steps:times.length,updateP50:times[149],updateP95:times[284],
      pauseResume:true,resources:sample()};
  });
  fs.writeFileSync(path.join(dir,'g08-review.json'),JSON.stringify(review,null,2));
  console.log('G08',review.bootMs,review.hud.length,JSON.stringify(review.lifecycle));
};

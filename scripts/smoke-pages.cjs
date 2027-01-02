// Full-build startup check with the same pinned Three.js version as index.html.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

(async () => {
  const suite=process.argv[2]||'all';
  const suites=['startup','atmosphere','act-one','school-sirens','classics','madhouse-art','hospital-materials','calling-art','shutter','finale','urban','madhouse','wilderness','dreams','alley','actors','nhal-veyr','calling','pacing','asylum-assets','response-assets','town-assets'];
  assert.ok(suite==='all'||suites.includes(suite),'Unknown smoke suite: '+suite);
  const enabled=name=>suite==='all'||suite===name;
  const root = path.resolve(__dirname, '../dist');
  const rigs = require('./inspect-rigs.cjs').inspectRigs(root);
  console.log('Rig contracts:', JSON.stringify(rigs));
  const threeRoot = path.resolve(path.dirname(require.resolve('three')), '..');
  const mime = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css',
    '.mp3':'audio/mpeg', '.json': 'application/json', '.glb': 'model/gltf-binary', '.png': 'image/png', '.jpg': 'image/jpeg' };
  const server = http.createServer((req, res) => {
    const pathname = new URL(req.url, 'http://localhost').pathname;
    const file = path.resolve(root, '.' + (pathname === '/' ? '/index.html' : pathname));
    if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
      res.writeHead(404).end(); return;
    }
    res.setHeader('Content-Type', mime[path.extname(file)] || 'application/octet-stream');
    fs.createReadStream(file).pipe(res);
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  let browser;
  try {
    const launch=()=>chromium.launch({args:['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
    const errors=[];
    async function openGame(seed=null,hasTouch=false){
      const page=await browser.newPage({hasTouch});
      page.on('pageerror',error=>errors.push(error.message));
      page.on('console',msg=>{if(msg.text().startsWith('[smoke]'))console.log(msg.text());});
      page.on('crash',()=>console.error('Chromium page crashed'));
      page.on('framenavigated',f=>{if(f===page.mainFrame())console.log('Browser navigation:',f.url());});
      if(seed!==null)await page.addInitScript(seed=>{
        let x=seed>>>0;
        window.__pacingSetSeed=value=>{
          x=value>>>0;
          // Some matrix fixtures build segments directly, without a run reset.
          runRandom=createRunRandom(x);
        };
        Math.random=()=>((x=(Math.imul(x,1664525)+1013904223)>>>0)/4294967296);
      },seed);
    // No CDN availability dependency in CI; serve byte-equivalent pinned Three scripts.
    await page.route(/^https:\/\/(cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net)\//, async route => {
      const p = new URL(route.request().url()).pathname;
      const file = p.includes('/three.min.js') ? 'build/three.min.js' : p.slice(p.indexOf('/examples/') + 1);
      await route.fulfill({ path: path.join(threeRoot, file), contentType: 'application/javascript' });
    });
    await page.goto('http://127.0.0.1:' + server.address().port + '/', { waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => document.documentElement.dataset.gameReady, null, { timeout: 90000 });
      return page;
    }
    const evidenceDir=path.resolve(__dirname,'../artifacts/playtest');
    fs.mkdirSync(evidenceDir,{recursive:true});
    const saveImage=(name,data)=>{if(data)fs.writeFileSync(path.join(evidenceDir,name),Buffer.from(data.split(',')[1],'base64'));};
    let page;
    async function fresh(seed=null,hasTouch=false){
      if(browser)await browser.close();
      browser=await launch();page=await openGame(seed,hasTouch);
    }
    if(enabled('startup')){
    await fresh();
    const readiness = await page.evaluate(() => ({
      ready: document.documentElement.dataset.gameReady,
      detail: document.getElementById('bootDetail').textContent
    }));
    assert.equal(readiness.ready, 'true', readiness.detail + '\n' + errors.join('\n'));
    assert.equal(await page.locator('#customWrap').count(), 0);
    const startup = await page.evaluate(() => assetLoadingStats());
    assert.equal(startup.catalog, 108);
    assert.ok(startup.queued + startup.loading + startup.ready + startup.failed <= 11, JSON.stringify(startup));
    assert.ok(startup.peakActive <= 3);
    assert.equal(await page.evaluate(() =>
      JSON.parse(document.getElementById('game-script-manifest').textContent)
        .some(e => e.src.includes('assets-data.js'))), false);
    console.log('Title asset plan:', startup);
    const quality = await page.evaluate(() => {
      applyGraphicsQuality('low');
      ensureVortexPost();
      const low = { ...performanceStats(), rtW: _vortexRT.width, rtH: _vortexRT.height,
        otherW: _monsterRT.width, otherH: _monsterRT.height };
      applyGraphicsQuality('high');
      ensureVortexPost();
      return { low, high: { ...performanceStats(), rtW: _vortexRT.width, rtH: _vortexRT.height } };
    });
    assert.equal(quality.low.rtW, Math.max(1, Math.round(quality.low.width * .65)));
    assert.equal(quality.low.rtH, Math.max(1, Math.round(quality.low.height * .65)));
    assert.equal(quality.low.otherW, quality.low.rtW);
    assert.equal(quality.low.otherH, quality.low.rtH);
    assert.equal(quality.high.rtW, quality.high.width);
    assert.equal(quality.high.rtH, quality.high.height);
    console.log('Vortex quality targets:', {low: [quality.low.rtW,quality.low.rtH], high: [quality.high.rtW,quality.high.rtH]});
    await page.locator('#go').evaluate(button => button.click());
    assert.equal(await page.evaluate(() => state), 'play');
    await page.waitForTimeout(500);
    assert.deepEqual(errors, []);
    console.log('Pages started and classic run entered play state.');
    const checkpoint = await page.evaluate(() => {
      // Act III.1 transitions from the city to the woods at 1 km.
      start(11);
      dist = 1500;
      captureRunCheckpoint();
      retryRun(11, true);
      return { state, dist, offset: curSeg.trackStart,
        biome: resolveBiome(curCfg().biome, curSeg.trackStart), stats: trackResourceStats() };
    });
    assert.equal(checkpoint.state, 'play');
    assert.equal(checkpoint.dist, 1500);
    assert.equal(checkpoint.offset, 1500);
    assert.equal(checkpoint.biome, 'woods');
    console.log('Checkpoint:', checkpoint);
    await page.waitForTimeout(350);
    const resets = await page.evaluate(() => {
      const samples = [];
      for (let i = 0; i < 3; i++) {
        retryRun(11, true);
        samples.push({ segments: segs.length, ...trackResourceStats() });
      }
      exitToMenu();
      return samples;
    });
    for (const sample of resets) {
      assert.ok(sample.segments > 0 && sample.segments <= 20);
      assert.ok(sample.roots < 100, JSON.stringify(sample));
    }
    console.log('Checkpoint retry resource samples:', resets);
    const impacts = await page.evaluate(() => {
      // Actual fall and collision loop: two obstacles crossing the contact band
      // in different frames, before the first inversion can expire.
      start(14);
      immortal = false;
      dread = .8;
      FF.spawnTimer = 100;
      const make = y => {
        const mesh = new THREE.Group();
        mesh.position.set(FF.px, y, FF.pz);
        FF.fallGroup.add(ownTrackRoot(mesh));
        const obstacle = {mesh, radius: 2, vx:0, vz:0, rx:0, ry:0, rz:0, hit:false,nearMissed:false};
        FF.obs.push(obstacle);
        return obstacle;
      };
      const a = make(-1);
      updateFreefall(.016);
      const first = FF.hitCount;
      const b = make(-1);
      updateFreefall(.016);
      const result = {first, hits:FF.hitCount, a:a.hit, b:b.hit, remaining:FF.invertT, dread, state};
      exitToMenu();
      return result;
    });
    assert.equal(impacts.first, 1);
    assert.equal(impacts.hits, 2);
    assert.ok(impacts.a && impacts.b);
    assert.ok(impacts.remaining > 2);
    assert.ok(impacts.dread <= .95 && impacts.state === 'play');
    console.log('Consecutive freefall impacts:', impacts);
    // Use the actual Pages URLs, MP3 decoder and Web Audio graph. No speaker required.
    const sound = await page.evaluate(async () => {
      window.requestAnimationFrame=()=>0;
      const mix = new RunSoundscape(AC,_audioOut());
      const p = {epoch:1,lang:'pt-BR',fear:.46,music:1,effects:1,phase:0};
      const tick = (index,fall=null) => mix.update(.016,soundScene(LVC[index],0,fall),p);
      const settle = async () => {
        await Promise.all([...mix.buffers.values()].map(s=>s.ready));
        for (const [name,s] of mix.buffers) {
          if (!s.buffer?.duration) throw Error('Audio failed to decode: '+name);
        }
      };
      tick(1);await settle();mix.untilEvent=0;tick(1);
      const voices=[...mix.shots].length;
      p.lang='en-US';tick(1);await settle();
      const english=mix.lines.every(line=>line.startsWith('en'));
      p.epoch++;const swim={subPhase:'surface_swim'};
      tick(14,swim);await settle();tick(14,swim);
      mix.variation('stroke',.25,-.35);
      const hands=mix.shots.size;
      const water=mix.loops.has('sea') && mix.loops.has('tide');
      tick(10);
      return {voices,english,hands,water,remaining:mix.loops.size+mix.buffers.size+mix.shots.size};
    });
    assert.deepEqual(sound,{voices:1,english:true,hands:1,water:true,remaining:0});
    console.log('Localized Web Audio playback and cleanup:',sound);
    // Startup's freefall/checkpoint stress retains large streamed assets.
    // Use an independent browser for the offline/live spatial-audio fixture:
    // the baseline CI can lose its execution context after those stresses.
    await fresh(19);
    // Drain the title frame before the gesture. Let both pack changes settle
    // before handing the same AudioContext to the offline and live checks.
    await page.evaluate(async()=>{
      await assetFocusPromise;
      await new Promise(done=>{
        const raf=window.requestAnimationFrame.bind(window);
        window.requestAnimationFrame=()=>0;
        raf(()=>done());
      });
    });
    await page.locator('#go').evaluate(button => button.click());
    await page.evaluate(async()=>{await assetFocusPromise;exitToMenu();await assetFocusPromise;});
    const spatial=await require('./spatial-audio-smoke.cjs')(page);
    fs.writeFileSync(path.join(evidenceDir,'spatial-audio19.json'),JSON.stringify(spatial,null,2)+'\n');
    // Freefall and checkpoint stress tests have streamed many assets already.
    // Isolate the lane-runner fixture in a fresh software-renderer process.
    }
    if(enabled('urban')){
    console.log('Smoke suite: urban');
    await fresh(3209);
    assert.equal(await page.evaluate(()=>document.documentElement.dataset.gameReady),'true');
    // Compare the previous presentation and the new street composer on
    // identical authored fixtures, camera, light, character and path geometry.
    // No visual comparison flag is exposed through the game UI.
    // These are manually stepped visual fixtures; avoid concurrent RAF work during asset preload.
    await page.evaluate(()=>{window.requestAnimationFrame=()=>0;});
    const environment=await page.evaluate(async()=>{
      // Legacy streaming legitimately renders with only a portion of the
      // catalog resident. Keeping every alternative GLB decoded at once
      // exceeded Chromium memory on the baseline master workflow.
      assetFullPreload=true;assetQueue.limit=1;
      const originalKeys=['mc_boy','bld_brick','bld_concrete','bld_lbrick','fence_wood','fence_brick','fence_metal','fence_drystone','fence_plaster','fence_plackard','urban_trashcan','urban_busstop','lamp_real','tree_bare'];
      for(const key of originalKeys){
        const status=await assetQueue.request(key,0,true);
        console.log('[smoke] urban asset '+key+': '+status);
      }
      start(4,false,'ch1_alley');immortal=true;
      refreshEntityModels();updatePlayerAppearance('boy');
      for(let i=0;i<20;i++)animatePlayerFrame(.016,0,{py:0,vy:0,speed:12,stumble:0});
      function install(seg,legacy){
        buildSegMesh(seg,{legacyUrban:legacy});scene.add(ownTrackRoot(seg.group));return seg;
      }
      const readPixels=()=>{
        const cv=document.createElement('canvas');cv.width=64;cv.height=36;
        const ctx=cv.getContext('2d');ctx.drawImage(R.domElement,0,0,64,36);
        return Array.from(ctx.getImageData(0,0,64,36).data);
      };
      function fixture(label,d,legacy){
        clearTrack();state='title';GOAL=1800;window.__pacingSetSeed(3209+d);
        let prev=null,first=null;
        for(let i=0;i<3;i++){
          const last=label==='funnel'&&i===2,opts={len:TL,noMesh:true,trackStart:d+i*TL,parent:prev};
          if(label==='funnel'){opts.lanes=i===0?2:1;opts.special=i===0?'alley_funnel_2':i===1?'alley_funnel_1':'alley_deadend';}
          const seg=install(makeSeg(last?'haven':'straight',new THREE.Vector3(0,0,-i*TL),0,opts),legacy);
          if(prev)prev.next=seg;else first=seg;prev=seg;
        }
        // Fixed daylight with cooler late-funnel exposure; identical for
        // both members of each pair. Geometry is the only changed variable.
        scene.background.setHex(label==='funnel'?0x657586:0x94aec2);
        scene.fog.color.copy(scene.background);scene.fog.density=label==='funnel'?.026:.016;
        hemi.intensity=label==='funnel'?.75:1.05;
        moonL.intensity=.75;cam.position.set(0,2.65,1.5);cam.lookAt(0,1.7,-25);
        P.position.set(0,0,-5.8);P.rotation.y=0;P.visible=true;D.visible=false;
        syncUrbanSky(!legacy);
        R.info.reset();R.render(scene,cam);
        const pixels=readPixels(), stats={calls:R.info.render.calls,triangles:R.info.render.triangles};
        return {picture:R.domElement.toDataURL('image/png'),pixels,stats};
      }
      const pairs=[];
      for(const [label,d] of [['residential',96],['commercial',600],['service',1416],['funnel',1752]]){
        const before=fixture(label,d,true),after=fixture(label,d,false);
        let changed=0;const colors=new Set();
        for(let i=0;i<after.pixels.length;i+=4){
          if(Math.abs(after.pixels[i]-before.pixels[i])+Math.abs(after.pixels[i+1]-before.pixels[i+1])+Math.abs(after.pixels[i+2]-before.pixels[i+2])>24)changed++;
          colors.add((after.pixels[i]<<16)|(after.pixels[i+1]<<8)|after.pixels[i+2]);
        }
        pairs.push({label,before:before.picture,after:after.picture,changedPixels:changed,colors:colors.size,beforeStats:before.stats,afterStats:after.stats});
      }
      clearTrack();const baseline=trackResourceStats();
      let streetCount=0,maxBatches=0,maxTriangles=0,minClearance=Infinity,nearLaneVertices=0;
      // Actual generated vertex clearance from the sampled centreline, including
      // tight curves and entry into junctions. Only non-road vertices below
      // actor height count; curbs/grounds are intentionally walk surfaces.
      function pointDistance(x,z,samples){
        let best=Infinity;
        for(let j=1;j<samples.length;j++){
          const a=samples[j-1].pos,b=samples[j].pos,dx=b.x-a.x,dz=b.z-a.z,l=dx*dx+dz*dz;
          const u=l?Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/l)):0;
          best=Math.min(best,Math.hypot(x-a.x-u*dx,z-a.z-u*dz));
        }
        return best;
      }
      for(const [d,type,extra] of [[100,'straight',{}],[600,'straight',{}],[1250,'straight',{}],[1400,'straight',{}],
        [240,'curve',{len:30,dYaw:Math.PI/2}],[760,'curve',{len:30,dYaw:-Math.PI/2}],[1490,'curve',{len:24,dYaw:.5}],
        [480,'fork',{len:16}],[850,'sideexit',{len:20,sideDir:1}],[1160,'straight',{isBranchStart:true}]]){
        for(let k=0;k<2;k++){
          const seg=install(makeSeg(type,new THREE.Vector3(k*30,0,-d),0,{noMesh:true,trackStart:d, ...extra}),false);
          const root=seg.group.getObjectByName('urban-environment');
          if(!root)throw Error('urban environment missing');
          streetCount++;maxBatches=Math.max(maxBatches,root.userData.batches);maxTriangles=Math.max(maxTriangles,root.userData.triangles);
          root.traverse(o=>{
            if(!o.isMesh)return;
            const pos=o.geometry.attributes.position;
            for(let i=0;i<pos.count;i++){
              if(pos.getY(i)>3.2)continue;
              const dd=pointDistance(pos.getX(i),pos.getZ(i),seg.samples);
              minClearance=Math.min(minClearance,dd);if(dd<3.25)nearLaneVertices++;
            }
          });
          clearTrack();
        }
      }
      const after=trackResourceStats();
      D.visible=true;immortal=false;exitToMenu();syncUrbanSky();
      const skyHiddenAfterExit=!!urbanSkyDome&&!urbanSkyDome.visible;
      return {skyHiddenAfterExit,pairs,streetCount,minClearance,nearLaneVertices,maxBatches,maxTriangles,baseline,after};
    });
    for(const p of environment.pairs){
      saveImage('s9-'+p.label+'-before.png',p.before);saveImage('s9-'+p.label+'-after.png',p.after);
      delete p.before;delete p.after;
      assert.ok(p.changedPixels>400&&p.colors>30,JSON.stringify(p));
      assert.ok(p.afterStats.calls<350,JSON.stringify(p));
    }
    console.log('Sprint 9 environment:',JSON.stringify(environment));
    fs.writeFileSync(path.join(evidenceDir,'sprint9-environment.json'),JSON.stringify(environment,null,2)+'\n');
    assert.equal(environment.streetCount,20);
    assert.equal(environment.skyHiddenAfterExit,true);
    assert.equal(environment.nearLaneVertices,0,JSON.stringify(environment));
    assert.ok(environment.maxBatches<=12&&environment.maxTriangles<22000,JSON.stringify(environment));
    assert.equal(environment.baseline.roots,environment.after.roots);
    assert.equal(environment.baseline.disposableResources,environment.after.disposableResources);
    // Release the visual fixture and start the original playtest fresh.
    }
    if(enabled('madhouse')){
    console.log('Smoke suite: madhouse');
    await fresh();
    assert.equal(await page.evaluate(()=>document.documentElement.dataset.gameReady),'true');
    // Sprint 10: real renderer evidence on the same route, camera and lighting.
    // These are manually stepped visual fixtures; avoid concurrent RAF work during asset preload.
    await page.evaluate(()=>{window.requestAnimationFrame=()=>0;});
    await page.evaluate(async()=>{
      for(const form of ['straitjacket','boy','adult'])await assetQueue.request('mc_'+form,0,true);
    });
    const madhouse=await page.evaluate(()=>{
      const cases=[
        {n:1,chapter:'act4_1_ward',label:'ward',d:120,root:'madhouse-interior'},
        {n:1,chapter:'act4_1_ward',label:'ward-observation',d:936,root:'madhouse-interior'},
        {n:2,chapter:'act4_2_twisted',label:'twisted',d:2664,root:'madhouse-interior'},
        {n:3,chapter:'act4_3_courtyard',label:'courtyard',d:1440,root:'madhouse-courtyard'},
        {n:6,chapter:'ch3_police_escape',label:'city-woods',d:1944,root:'woodland-fringe'},
        {n:11,chapter:'act3_1_calling',label:'calling-fringe',d:960,root:'woodland-fringe'}
      ];
      function install(type,pos,opts,legacy=false){
        const seg=makeSeg(type,pos,0,{noMesh:true,...opts});
        buildSegMesh(seg,{legacyMadhouse:legacy,legacyTransition:legacy,legacyWilderness:legacy});
        scene.add(ownTrackRoot(seg.group));return seg;
      }
      function fixture(c,legacy){
        clearTrack();state='title';
        let prev=null,roots=0;
        for(let i=0;i<3;i++){
          const seg=install('straight',new THREE.Vector3(0,0,-i*TL),{trackStart:c.d+i*TL,parent:prev},legacy);
          if(prev)prev.next=seg;prev=seg;
          if(seg.group.getObjectByName(c.root))roots++;
        }
        const cfg=curCfg();
        scene.background.setHex(cfg.bg);scene.fog.color.copy(scene.background);
        scene.fog.density=cfg.fog;hemi.intensity=cfg.hemi[2];moonL.intensity=.75;
        cam.position.set(0,2.65,1.5);cam.lookAt(0,1.85,-25);
        P.position.set(0,0,-5.8);P.rotation.y=0;P.visible=true;D.visible=false;
        syncUrbanSky(false);
        R.info.reset();R.render(scene,cam);
        const cv=document.createElement('canvas');cv.width=64;cv.height=36;
        const ctx=cv.getContext('2d');ctx.drawImage(R.domElement,0,0,64,36);
        const pixels=Array.from(ctx.getImageData(0,0,64,36).data);
        return {picture:R.domElement.toDataURL('image/png'),pixels,roots,stats:{calls:R.info.render.calls,triangles:R.info.render.triangles}};
      }
      const pairs=[];
      for(const c of cases){
        start(c.n,false,c.chapter);immortal=true;
        refreshEntityModels();updatePlayerAppearance(curCfg().charForm);
        for(let i=0;i<20;i++)animatePlayerFrame(.016,0,{py:0,vy:0,speed:12,stumble:0});
        const before=fixture(c,true),after=fixture(c,false),colors=new Set();
        let changedPixels=0;
        for(let i=0;i<after.pixels.length;i+=4){
          const p=after.pixels,b=before.pixels;
          if(Math.abs(p[i]-b[i])+Math.abs(p[i+1]-b[i+1])+Math.abs(p[i+2]-b[i+2])>24)changedPixels++;
          colors.add((p[i]<<16)|(p[i+1]<<8)|p[i+2]);
        }
        pairs.push({label:c.label,before:before.picture,after:after.picture,changedPixels,colors:colors.size,roots:after.roots,beforeStats:before.stats,afterStats:after.stats});
      }
      function pointDistance(x,z,samples){
        let best=Infinity;
        for(let j=1;j<samples.length;j++){
          const a=samples[j-1].pos,b=samples[j].pos,dx=b.x-a.x,dz=b.z-a.z,l=dx*dx+dz*dz;
          const u=l?Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/l)):0;
          best=Math.min(best,Math.hypot(x-a.x-u*dx,z-a.z-u*dz));
        }
        return best;
      }
      const checks=[
        [1,'act4_1_ward','madhouse-interior',[[120,'straight'],[936,'curve',{len:30,dYaw:Math.PI/2}],[1560,'straight'],[2400,'sideexit',{sideDir:1}]]],
        [2,'act4_2_twisted','madhouse-interior',[[96,'straight'],[2664,'curve',{len:30,dYaw:-Math.PI/2}],[3000,'stairs'],[3240,'turn',{turnDir:-1}]]],
        [3,'act4_3_courtyard','madhouse-courtyard',[[240,'straight'],[1440,'curve',{len:30,dYaw:Math.PI/2}],[2600,'fork'],[3200,'yfork']]],
        [6,'ch3_police_escape','woodland-fringe',[[1700,'straight'],[1944,'curve',{len:30,dYaw:-Math.PI/2}],[2100,'sideexit',{sideDir:1}],[2184,'straight',{isBranchStart:true}]]]
      ];
      let segments=0,minClearance=Infinity,invalidVertices=0,nearLaneVertices=0,maxBatches=0,maxTriangles=0;
      const checksBySegment=[];
      const resources=[];
      for(const [n,chapter,name,fixtures] of checks){
        start(n,false,chapter);clearTrack();state='title';
        const baseline=trackResourceStats();
        for(const [d,type,extra] of fixtures){
          const seg=install(type,new THREE.Vector3(0,0,-d),{trackStart:d,...extra});
          const root=seg.group.getObjectByName(name);
          if(!root)throw Error('Sprint 10 missing '+name+' '+type+' '+d);
          segments++;maxBatches=Math.max(maxBatches,root.userData.batches);maxTriangles=Math.max(maxTriangles,root.userData.triangles);
          let clearance=Infinity,near=0;
          root.traverse(o=>{
            if(!o.isMesh)return;
            const pos=o.geometry.attributes.position;
            for(let i=0;i<pos.count;i++){
              const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
              if(!Number.isFinite(x+y+z))invalidVertices++;
              // Stair treads are walkable; the existing turn/fork end wall
              // intentionally closes the unused forward stub.
              if(['stairs','turn','fork','yfork'].includes(type)||y>3.2)continue;
              const dist=pointDistance(x,z,seg.samples);clearance=Math.min(clearance,dist);
              if(dist<3.25)near++;
            }
          });
          minClearance=Math.min(minClearance,clearance);nearLaneVertices+=near;
          checksBySegment.push({name,type,d,clearance:Number.isFinite(clearance)?clearance:null,near});
          clearTrack();
        }
        resources.push({chapter,baseline,after:trackResourceStats()});
      }
      D.visible=true;immortal=false;exitToMenu();syncUrbanSky();
      return {pairs,segments,minClearance,invalidVertices,nearLaneVertices,maxBatches,maxTriangles,checksBySegment,resources};
    });
    for(const p of madhouse.pairs){
      saveImage('s10-'+p.label+'-before.png',p.before);saveImage('s10-'+p.label+'-after.png',p.after);
      delete p.before;delete p.after;
    }
    console.log('Sprint 10 environment:',JSON.stringify(madhouse));
    fs.writeFileSync(path.join(evidenceDir,'sprint10-environment.json'),JSON.stringify(madhouse,null,2)+'\n');
    for(const p of madhouse.pairs){
      assert.equal(p.roots,3,JSON.stringify(p));
      assert.ok(p.changedPixels>300&&p.colors>30&&p.afterStats.calls<400,JSON.stringify(p));
    }
    assert.equal(madhouse.segments,16);
    assert.equal(madhouse.invalidVertices,0);
    assert.equal(madhouse.nearLaneVertices,0,JSON.stringify(madhouse.checksBySegment));
    assert.ok(madhouse.maxBatches<=18&&madhouse.maxTriangles<30000,JSON.stringify(madhouse));
    for(const r of madhouse.resources){
      assert.equal(r.after.roots,r.baseline.roots,JSON.stringify(r));
      assert.equal(r.after.disposableResources,r.baseline.disposableResources,JSON.stringify(r));
    }
    }
    if(enabled('wilderness')){
    console.log('Smoke suite: wilderness');
    await fresh();
    assert.equal(await page.evaluate(()=>document.documentElement.dataset.gameReady),'true');
    // Sprint 11: before/after renders of the real natural track generators,
    // including the continuous biome boundary and unchanged story setpieces.
    // These are manually stepped visual fixtures; avoid concurrent RAF work during asset preload.
    await page.evaluate(()=>{window.requestAnimationFrame=()=>0;});
    await page.evaluate(async()=>{
      for(const f of ['hat','boy','adult'])await assetQueue.request('mc_'+f,0,true);
    });
    const wilderness=await page.evaluate(()=>{
      const cases=[
        {n:6,chapter:'ch3_police_escape',label:'rainwood',d:2520},
        {n:11,chapter:'act3_1_calling',label:'drowned-forest',d:1968},
        {n:12,chapter:'act3_2_swamp_escape',label:'swamp',d:864},
        {n:12,chapter:'act3_2_swamp_escape',label:'swamp-to-rural',d:1752},
        {n:12,chapter:'act3_2_swamp_escape',label:'rural',d:2448},
        {n:13,chapter:'act4_finale',label:'nightmare-grove',d:3120},
        {n:6,chapter:'ch3_police_escape',label:'police-clearing',d:3000,ending:'wilderness-clearing'},
        {n:13,chapter:'act4_finale',label:'madhouse-gates',d:5000,ending:'wilderness-gate-wings'}
      ];
      function install(type,pos,opts,legacy=false){
        const seg=makeSeg(type,pos,0,{noMesh:true,...opts});
        buildSegMesh(seg,{legacyWilderness:legacy});
        scene.add(ownTrackRoot(seg.group));return seg;
      }
      function fixture(c,legacy){
        clearTrack();state='title';
        let prev=null,roots=0,ending=false,trees=0,water=0;
        for(let i=0;i<(c.ending?1:3);i++){
          const special=c.ending==='wilderness-clearing'?'clearing':null;
          const seg=install(c.ending?'haven':'straight',new THREE.Vector3(0,0,-i*TL),{trackStart:c.d+i*TL,parent:prev,special},legacy);
          if(prev)prev.next=seg;prev=seg;
          const root=seg.group.getObjectByName('wilderness-environment');
          if(root){roots++;trees+=root.userData.trees;}
          if(seg.group.getObjectByName('wilderness-water'))water++;
          if(c.ending)ending=!!seg.group.getObjectByName(c.ending);
        }
        const cfg=curCfg(),dusk=cfg.biome==='act3_calling'&&c.d>=1800;
        scene.background.setHex(dusk?0x172624:cfg.bg);
        scene.fog.density=dusk?.037:cfg.fog;hemi.intensity=dusk?.62:cfg.hemi[2];moonL.intensity=.75;
        if(!legacy)applyWildernessAtmosphere(cfg,c.d);
        scene.fog.color.copy(scene.background);
        cam.position.set(0,2.85,2);cam.lookAt(0,1.8,-25);
        P.position.set(0,0,-5.8);P.rotation.y=0;P.visible=true;D.visible=false;
        syncUrbanSky(false);
        R.info.reset();R.render(scene,cam);
        const cv=document.createElement('canvas');cv.width=64;cv.height=36;
        const ctx=cv.getContext('2d');ctx.drawImage(R.domElement,0,0,64,36);
        return {picture:R.domElement.toDataURL('image/png'),pixels:Array.from(ctx.getImageData(0,0,64,36).data),roots,ending,trees,water,stats:{calls:R.info.render.calls,triangles:R.info.render.triangles}};
      }
      const pairs=[];
      for(const c of cases){
        start(c.n,false,c.chapter);immortal=true;
        refreshEntityModels();updatePlayerAppearance(curCfg().charForm);
        for(let i=0;i<20;i++)animatePlayerFrame(.016,0,{py:0,vy:0,speed:12,stumble:0});
        const before=fixture(c,true),after=fixture(c,false),colors=new Set();
        let changedPixels=0;
        for(let i=0;i<after.pixels.length;i+=4){
          const p=after.pixels,b=before.pixels;
          if(Math.abs(p[i]-b[i])+Math.abs(p[i+1]-b[i+1])+Math.abs(p[i+2]-b[i+2])>24)changedPixels++;
          colors.add((p[i]<<16)|(p[i+1]<<8)|p[i+2]);
        }
        pairs.push({label:c.label,before:before.picture,after:after.picture,changedPixels,colors:colors.size,roots:after.roots,ending:c.ending?after.ending:null,trees:after.trees,water:after.water,beforeStats:before.stats,afterStats:after.stats});
      }
      function nearest(x,z,samples){
        let best=Infinity,y=0;
        for(let j=1;j<samples.length;j++){
          const a=samples[j-1].pos,b=samples[j].pos,dx=b.x-a.x,dz=b.z-a.z,l=dx*dx+dz*dz;
          const u=l?Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/l)):0,v=Math.hypot(x-a.x-u*dx,z-a.z-u*dz);
          if(v<best){best=v;y=a.y+u*(b.y-a.y);}
        }
        return {d:best,y};
      }
      const fixtures=[
        [6,'ch3_police_escape',[[2304,'straight'],[2500,'curve',{len:30,dYaw:Math.PI/2}],[2740,'hill',{hillH:3.7}],[2904,'straight',{denseWoods:true}],[2800,'yfork']]],
        [11,'act3_1_calling',[[1536,'straight'],[1950,'curve',{len:30,dYaw:-Math.PI/2}],[2300,'straight'],[2700,'hill',{hillH:3.0}]]],
        [12,'act3_2_swamp_escape',[[312,'straight'],[1000,'curve',{len:30,dYaw:Math.PI/2}],[1770,'straight'],[2304,'straight'],[2770,'straight',{isBranchStart:true}],[2976,'yfork']]],
        [13,'act4_finale',[[120,'straight'],[1600,'curve',{len:30,dYaw:-Math.PI/2}],[3200,'hill',{hillH:4.1}],[3900,'straight'],[4100,'straight'],[4752,'straight']]]
      ];
      let segments=0,maxBatches=0,maxTriangles=0,maxTrees=0,minClearance=Infinity,invalid=0,nearLaneVertices=0,wetSegments=0;
      const details=[],resources=[];
      for(const [n,chapter,types] of fixtures){
        start(n,false,chapter);clearTrack();state='title';const baseline=trackResourceStats();
        for(const [d,type,extra] of types){
          const seg=install(type,new THREE.Vector3(0,0,-d),{trackStart:d,...extra});
          const root=seg.group.getObjectByName('wilderness-environment');
          if(!root)throw Error('Wilderness composer missing '+chapter+' '+d);
          segments++;maxBatches=Math.max(maxBatches,root.userData.batches);maxTriangles=Math.max(maxTriangles,root.userData.triangles);
          maxTrees=Math.max(maxTrees,root.userData.trees);
          let clearance=Infinity,near=0;
          seg.group.traverse(o=>{
            if(!o.isMesh)return;
            const p=o.geometry.attributes.position;
            if(!p)return;
            const isDetail=o.parent===root;
            for(let i=0;i<p.count;i++){
              const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
              if(!Number.isFinite(x+y+z))invalid++;
              if(!isDetail)continue;
              const pos=nearest(x,z,seg.samples);
              if(y-pos.y>3.2)continue;
              clearance=Math.min(clearance,pos.d);if(pos.d<3.25)near++;
            }
          });
          const water=!!seg.group.getObjectByName('wilderness-water');if(water)wetSegments++;
          details.push({chapter,d,type,sector:root.userData.sector,trees:root.userData.trees,triangles:root.userData.triangles,near,clearance:Number.isFinite(clearance)?clearance:null,water});
          minClearance=Math.min(minClearance,clearance);nearLaneVertices+=near;clearTrack();
        }
        resources.push({chapter,baseline,after:trackResourceStats()});
      }
      D.visible=true;immortal=false;exitToMenu();syncUrbanSky();
      return {pairs,segments,maxBatches,maxTriangles,maxTrees,minClearance,invalid,nearLaneVertices,wetSegments,details,resources};
    });
    for(const p of wilderness.pairs){
      saveImage('s11-'+p.label+'-before.png',p.before);saveImage('s11-'+p.label+'-after.png',p.after);delete p.before;delete p.after;
    }
    console.log('Sprint 11 wilderness:',JSON.stringify(wilderness));
    fs.writeFileSync(path.join(evidenceDir,'sprint11-wilderness.json'),JSON.stringify(wilderness,null,2)+'\n');
    for(const p of wilderness.pairs){
      assert.equal(p.roots,p.ending===null?3:1,JSON.stringify(p));
      if(p.ending!==null)assert.equal(p.ending,true,JSON.stringify(p));
      assert.ok(p.changedPixels>250&&p.colors>30&&p.afterStats.calls<350,JSON.stringify(p));
    }
    assert.equal(wilderness.segments,21);
    assert.equal(wilderness.invalid,0);
    assert.equal(wilderness.nearLaneVertices,0,JSON.stringify(wilderness.details));
    assert.ok(wilderness.maxBatches<=16&&wilderness.maxTriangles<55000&&wilderness.wetSegments>=5,JSON.stringify(wilderness));
    for(const r of wilderness.resources){
      assert.equal(r.after.roots,r.baseline.roots,JSON.stringify(r));assert.equal(r.after.disposableResources,r.baseline.disposableResources,JSON.stringify(r));
    }
    // Isolate the second visual matrix from the preceding geometry stress.
    await fresh();
    await page.evaluate(async()=>{
      window.requestAnimationFrame=()=>0;
      for(const f of ['hat','boy','adult'])await assetQueue.request('mc_'+f,0,true);
    });
    await require("./wilderness-art-smoke.cjs")(page,saveImage,evidenceDir);
    await fresh(15,true);
    await require("./swamp-spider-smoke.cjs")(page,saveImage);
    }
    if(enabled('atmosphere')){
      await fresh(6119);
      await require('./atmosphere-smoke.cjs')(page,saveImage);
      const boot=Date.now();
      await fresh(225,true);
      await require('./campaign-review.cjs')(page,saveImage,evidenceDir,Date.now()-boot);
    }
    if(enabled('act-one')){
      await fresh(5101);
      await require('./act-one-smoke.cjs').scenes(page,saveImage);
      await fresh(225);
      await require('./alley-materials-smoke.cjs')(page,saveImage,evidenceDir);
    }
    if(enabled('act-one')||enabled('school-sirens')){
      await fresh(225);
      await require('./school-sirens-smoke.cjs')(page,saveImage,evidenceDir);
    }
    if(enabled('classics')){
      await fresh(5102);
      await require('./act-one-smoke.cjs').menu(page);
    }
    if(enabled('town-assets')){
      await fresh(8101);
      await require('./town-assets-smoke.cjs')(page,evidenceDir,saveImage);
    }
    if(enabled('asylum-assets')){
      await fresh(7901);
      await require('./asylum-assets-smoke.cjs')(page,evidenceDir,saveImage);
    }
    if(enabled('madhouse-art')){
      for(const n of [1,2,3]){
        await fresh(4400+n);
        await require('./madhouse-comparison.cjs')(page,evidenceDir,saveImage,n);
      }
    }
    if(enabled('madhouse-art')||enabled('hospital-materials')){
      await fresh(225);
      await require('./hospital-materials-smoke.cjs')(page,saveImage,evidenceDir);
    }
    if(enabled('calling-art')){
      await fresh(3211);
      await require('./calling-comparison.cjs')(page,evidenceDir,saveImage);
    }
    if(enabled('shutter')){
      await fresh(12502);
      await require('./shutter-comparison.cjs')(page,evidenceDir,saveImage);
    }
    if(enabled('finale')){
      await fresh(13013);
      assert.equal(await page.evaluate(()=>document.documentElement.dataset.gameReady),'true');
      await page.evaluate(()=>new Promise(resolve=>{
        const frame=window.requestAnimationFrame.bind(window);
        window.requestAnimationFrame=()=>0;
        frame(()=>resolve());
      }));
      await require('./finale-smoke.cjs')(page,saveImage);
    }
    if(enabled('dreams')){
    console.log('Smoke suite: dreams');
    await fresh(3217,true);
    await require('./impossible-architecture-smoke.cjs')(page,saveImage);
    await fresh(62,true);
    await require('./dream-slits-smoke.cjs')(page,saveImage,evidenceDir);
    await fresh(3212);
    assert.equal(await page.evaluate(()=>document.documentElement.dataset.gameReady),'true');
    // Sprint 12: actual rendering of all five Act II chapters, visual-only
    // clearances and a full freefall lifecycle (including existing hit regression).
    // These are manually stepped visual fixtures; avoid concurrent RAF work during asset preload.
    await page.evaluate(()=>{window.requestAnimationFrame=()=>0;});
    await page.evaluate(async()=>{
      await assetQueue.request('mc_boy',0,true);
    });
    const dreams=await page.evaluate(()=>{
      const cases=[
        {n:7,chapter:'act2_1_jacob',label:'jacob-intake',d:120},
        {n:7,chapter:'act2_1_jacob',label:'jacob-inversion',d:1752},
        {n:8,chapter:'act2_2_shutter',label:'shutter-infirmary',d:690},
        {n:8,chapter:'act2_2_shutter',label:'shutter-coast',d:1200},
        {n:10,chapter:'act2_4_cracks',label:'cracks-clean',d:120},
        {n:10,chapter:'act2_4_cracks',label:'cracks-hairline',d:696},
        {n:10,chapter:'act2_4_cracks',label:'cracks-rupture',d:1416},
        {n:10,chapter:'act2_4_cracks',label:'cracks-collapse',d:2208},
        {n:9,chapter:'act2_3_clouds',label:'clouds-paradise',d:168,flight:0.05},
        {n:9,chapter:'act2_3_clouds',label:'clouds-seal',d:528,flight:.29,hazard:'seal'},
        {n:9,chapter:'act2_3_clouds',label:'clouds-medication',d:1008,flight:.46,hazard:'med'},
        {n:9,chapter:'act2_3_clouds',label:'clouds-intrusion',d:1536,flight:.96},
        {n:9,chapter:'act2_3_clouds',label:'clouds-ward',d:1872,flight:.32,hazard:'wall'}
      ];
      function install(type,pos,opts,legacy=false){
        const seg=makeSeg(type,pos,0,{noMesh:true,...opts});buildSegMesh(seg,{legacyDream:legacy});
        scene.add(ownTrackRoot(seg.group));return seg;
      }
      function render(){
        R.info.reset();R.render(scene,cam);
        const cv=document.createElement('canvas');cv.width=64;cv.height=36;
        const ctx=cv.getContext('2d');ctx.drawImage(R.domElement,0,0,64,36);
        return {picture:R.domElement.toDataURL('image/png'),pixels:Array.from(ctx.getImageData(0,0,64,36).data),stats:{calls:R.info.render.calls,triangles:R.info.render.triangles}};
      }
      function fixture(c,legacy){
        clearTrack();state='title';
        if(typeof window.__pacingSetSeed==='function')window.__pacingSetSeed(63291+c.d);
        let prev=null,first=null,roots=0;
        for(let i=0;i<3;i++){
          const seg=install('straight',new THREE.Vector3(0,0,-i*TL),{trackStart:c.d+i*TL,parent:prev},legacy);
          if(prev)prev.next=seg;else first=seg;prev=seg;
          if(seg.group.getObjectByName(c.flight!==undefined?'dream-flight-vista':'dream-environment'))roots++;
        }
        const cfg=curCfg();scene.background.setHex(cfg.bg);scene.fog.density=cfg.fog;hemi.intensity=cfg.hemi[2];moonL.intensity=.75;
        P.visible=true;D.visible=false;syncUrbanSky(false);
        if(c.flight!==undefined){
          setHeavenHellDebug(c.flight);dist=c.d;updateHeavenHellAtmosphere(.016,first.sample(0));
          P.position.set(0,3.3,-6.8);P.rotation.set(-1.10,0,0);
          cam.position.set(0,5.3,1.8);cam.lookAt(0,2.9,-33);
          if(c.hazard){
            const spawn={seal:mkCelestialGate,med:mkMedCloud,wall:mkSkyWall}[c.hazard];
            spawn(first,16,-.65,4.55);
            const hazard=obs[obs.length-1];
            if(hazard.upd)hazard.upd(hazard,.016,10);
            if(c.hazard==='med'){
              if(legacy && hazard.hw!==1.65)throw Error('Classic cloud changed');
              if(!legacy){
                if(hazard.hw!==FLIGHT_MED.hw || hazard.blurSeconds!==4.2)throw Error('Cloud bounds or duration');
                if(hazard.m.children.filter(m=>m.isInstancedMesh).length!==2)throw Error('Medication batches');
                triggerFlightSedation(2.6,hazard.blurSeconds);
                if(FLIGHT_FX.sedatedT!==2.6 || FLIGHT_FX.blurT!==4.2)throw Error('Flight timers');
              }
            }
          }
        }else{
          if(!legacy)applyDreamAtmosphere(cfg,c.d);
          if(!legacy&&c.n===10){
            curSeg=first;segS=0;
            cracksLight(c.d,0);
            const plan=first.group.getObjectByName('dream-environment').userData.cracks;
            if(!plan || plan.watch!==!!first.group.getObjectByName('cracks-iris'))throw Error('Missing Cracks art');
          }
          scene.fog.color.copy(scene.background);
          P.position.set(0,0,-5.8);P.rotation.set(0,0,0);
          cam.position.set(0,2.80,1.5);cam.lookAt(0,1.95,-28);
        }
        return {...render(),roots};
      }
      function compare(label,before,after,roots,flight=false){
        let changedPixels=0;const colors=new Set();
        for(let i=0;i<after.pixels.length;i+=4){
          const p=after.pixels,b=before.pixels;
          if(Math.abs(p[i]-b[i])+Math.abs(p[i+1]-b[i+1])+Math.abs(p[i+2]-b[i+2])>24)changedPixels++;
          colors.add((p[i]<<16)|(p[i+1]<<8)|p[i+2]);
        }
        return {label,before:before.picture,after:after.picture,changedPixels,colors:colors.size,roots,flight,beforeStats:before.stats,afterStats:after.stats};
      }
      const pairs=[],g07=[];
      function g07Pair(label,uniform){
        const quality=adaptiveGraphics.effective,original=uniform.value;
        const size=R.getSize(new THREE.Vector2()),aspect=cam.aspect;
        try{
          for(const profile of ['low','high']){
            adaptiveGraphics.effective=profile;
            const [w,h]=profile==='low'?[390,844]:[960,540];
            R.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix();
            uniform.value=0;const before=render();
            uniform.value=1;const after=render();
            g07.push({profile,...compare(label,before,after,1)});
          }
        }finally{uniform.value=original;adaptiveGraphics.effective=quality;
          R.setSize(size.x,size.y,false);cam.aspect=aspect;cam.updateProjectionMatrix();}
      }
      for(const c of cases){
        start(c.n,false,c.chapter);immortal=true;
        refreshEntityModels();updatePlayerAppearance('boy');
        for(let i=0;i<20;i++)animatePlayerFrame(.016,0,{py:0,vy:0,speed:12,stumble:0});
        const chapter=activeStoryChapterId;
        if(c.flight!==undefined)activeStoryChapterId=null;
        const before=fixture(c,true);
        activeStoryChapterId=chapter;
        const after=fixture(c,false);
        if(c.flight!==undefined){
          if(!flightSky?.visible || !flightVapor)throw Error('Flight art missing');
          if(['clouds-paradise','clouds-intrusion'].includes(c.label))g07Pair(c.label,flightSky.material.uniforms.g07Rim);
          const angel=ownTrackRoot(mkCherub()),imp=ownTrackRoot(flightActor(new THREE.Group(),true));
          if(!angel.userData.haloMat || !angel.userData.darkWings || !imp.userData.wings)throw Error('Missing flight rig');
          releaseTrackRoot(angel);releaseTrackRoot(imp);
        }
        pairs.push(compare(c.label,before,after,after.roots,c.flight!==undefined));
        if(c.flight!==undefined){
          resetFlightPresentation();
          if(flightSky.visible || FLIGHT_FX.sedatedT || FLIGHT_FX.blurT)throw Error('Flight state leaked after reset');
        }
      }
      const fractures=[];
      {
        start(10,false,'act2_4_cracks');clearTrack();state='title';
        const baseline=trackResourceStats();
        const a=install('straight',new THREE.Vector3(),{trackStart:1416});
        a.next=install('straight',new THREE.Vector3(0,0,-24),{trackStart:1440,parent:a});
        curSeg=a;segS=0;P.visible=true;D.visible=false;
        P.position.set(0,0,-5.8);P.rotation.set(0,0,0);
        cam.position.set(0,2.8,1.5);cam.lookAt(0,1.95,-28);
        function light(d,pulse){
          const cfg=curCfg();scene.background.setHex(cfg.bg);scene.fog.density=cfg.fog;
          hemi.intensity=cfg.hemi[2];applyDreamAtmosphere(cfg,d);cracksLight(d,pulse);
          scene.fog.color.copy(scene.background);
        }
        mkCloud(a,11,-1.8);mkStone(a,13,1.8);mkDreamArch(a,21);
        for(const [i,name,hw,hd,yb,yt] of [[0,'cart',.95,.55,0,.88],[1,'locker',.8,.55,0,2.8],[2,'lamp',4.2,.45,1.35,2.15]]){
          const o=obs[i];
          if(!o.m.getObjectByName('cracks-'+name)||o.hw!==hw||o.hd!==hd||o.yb!==yb||o.yt!==yt)
            throw Error('Cracks hazard bounds '+name);
        }
        light(1416,0);const steady=render();
        light(1416,1);const tremor=render();
        if(steady.picture===tremor.picture)throw Error('No visible fracture response');
        fractures.push({label:'obstacles',...steady},{label:'tremor',...tremor});
        clearTrack();
        const gate=install('haven',new THREE.Vector3(),{trackStart:2500});
        curSeg=gate;segS=0;light(2460,0);
        if(!gate.releaseDoors.every(o=>o.rotation.y===0))throw Error('Early release');
        light(2502,0);
        if(!gate.releaseDoors.every(o=>Math.abs(o.rotation.y)>.95))throw Error('Gate stayed shut');
        fractures.push({label:'release',...render()});
        clearTrack();const end=trackResourceStats();
        if(baseline.roots!==end.roots||baseline.disposableResources!==end.disposableResources)throw Error('Leaked Cracks resources');
        start(9,false,'act2_3_clouds');clearTrack();resetFlightPresentation();
      }
      const judgment=[];
      {
        clearTrack();state='title';dist=2000;
        const before=trackResourceStats();
        const seg=install('haven',new THREE.Vector3(),{trackStart:GOAL});
        curSeg=seg;segS=0;
        P.visible=false;D.visible=false;
        cam.position.set(0,4.5,6);cam.lookAt(0,6.3,-17);
        for(const [value,label] of [[.5,'heaven'],[.501,'hell'],[.3,'heaven'],[.91,'hell']]){
          dread=value;
          for(let k=0;k<32;k++)updateHeavenHellAtmosphere(.05,seg.sample(0));
          if(!seg.flightGate[label].visible || seg.flightGate.hell.visible===seg.flightGate.heaven.visible)throw Error('Wrong gate');
          if(value===.3||value===.91)judgment.push({label,...render()});
        }
        clearTrack();resetFlightPresentation();dist=1200;dread=.57;
        const entry=install('straight',new THREE.Vector3(),{trackStart:1140});
        entry.next=install('curve',new THREE.Vector3(0,0,-24),{trackStart:1164,len:30,dYaw:.65,parent:entry});
        curSeg=entry;segS=0;
        ensureFlightVisuals();FLIGHT_FX.group.visible=true;
        buildFlightTunnel(10,34,true);
        const tunnel=FLIGHT_FX.setpieces.find(sp=>sp.path);
        if(!tunnel||tunnel.path.length!==35||tunnel.path.at(-1).yaw<.3)throw Error('Detached corridor');
        for(const side of [-1,1]){
          px=side*5.4;flyVx=side*9;segS=16;
          constrainFlightWalls();
          if(Math.abs(px)>4.1||flyVx!==0)throw Error('Wall penetration');
        }
        px=0;segS=0;
        cam.position.set(0,4.5,-11);cam.lookAt(0,4.5,-28);
        updateHeavenHellAtmosphere(.016,entry.sample(0));
        judgment.push({label:'tunnel',...render()});
        clearTrack();resetFlightPresentation();
        const after=trackResourceStats();
        if(after.roots!==before.roots||after.disposableResources!==before.disposableResources)throw Error('Leaked gate or tunnel');
        P.visible=true;
      }
      const fixtures=[
        [7,'act2_1_jacob',[[120,'straight'],[620,'curve',{len:30,dYaw:Math.PI/2}],[1180,'stairs',{dy:-4.5}],[1850,'straight'],[2050,'yfork'],[2080,'straight',{isBranchStart:true}]]],
        [8,'act2_2_shutter',[[132,'straight'],[804,'curve',{len:30,dYaw:-Math.PI/2}],[1200,'straight'],[1500,'hill',{hillH:3.5}],[1800,'sideexit',{sideDir:1}]]],
        [10,'act2_4_cracks',[[120,'straight'],[850,'curve',{len:30,dYaw:Math.PI/2}],[1380,'stairs'],[2184,'straight'],[2304,'yfork']]],
        [9,'act2_3_clouds',[[120,'straight'],[780,'curve',{len:30,dYaw:.65}],[1480,'hill',{hillH:3.0}],[1896,'straight']]]
      ];
      function nearest(x,z,samples){
        let best=Infinity,y=0;
        for(let j=1;j<samples.length;j++){
          const a=samples[j-1].pos,b=samples[j].pos,dx=b.x-a.x,dz=b.z-a.z,l=dx*dx+dz*dz;
          const u=l?Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/l)):0,v=Math.hypot(x-a.x-u*dx,z-a.z-u*dz);
          if(v<best){best=v;y=a.y+u*(b.y-a.y);}
        }
        return {d:best,y};
      }
      let segments=0,invalid=0,near=0,minClearance=Infinity,minFlight=Infinity,minCloud=Infinity,maxBatches=0,maxTriangles=0,ends=0;
      const details=[],resources=[];
      for(const [n,chapter,types] of fixtures){
        start(n,false,chapter);clearTrack();state='title';const before=trackResourceStats();const flight=n===9;
        for(const [d,type,extra] of types){
          const seg=install(type,new THREE.Vector3(0,0,-d),{trackStart:d,...extra});
          const root=seg.group.getObjectByName(flight?'dream-flight-vista':'dream-environment');
          if(!root)throw Error('Dream composer missing '+chapter+' '+d);
          segments++;maxBatches=Math.max(maxBatches,root.userData.batches);maxTriangles=Math.max(maxTriangles,root.userData.triangles);
          let localNear=0,localClearance=Infinity;
          if(flight){
            const passage=seg.group.children.find(o=>o.name.startsWith('flight-passage-'));
            // Two solid finishes (masonry and metal), plus emissive accents.
            if(!passage || passage.userData.batches>3 || passage.userData.triangles>3000)throw Error('Missing or costly passage');
            passage.traverse(o=>{
              if(!o.isMesh)return;
              const pos=o.geometry.attributes.position;
              for(let i=0;i<pos.count;i++){
                const hit=nearest(pos.getX(i),pos.getZ(i),seg.samples);
                if(!Number.isFinite(hit.d+pos.getY(i)))invalid++;
                if(hit.d<6.8 && pos.getY(i)-hit.y<9.3)localNear++;
              }
            });
          }
          root.traverse(o=>{
            if(!o.isMesh)return;
            if(o.isInstancedMesh){
              const m=new THREE.Matrix4(),p=new THREE.Vector3(),q=new THREE.Quaternion(),sc=new THREE.Vector3();
              for(let i=0;i<o.count;i++){
                o.getMatrixAt(i,m);m.decompose(p,q,sc);
                if(!Number.isFinite(p.x+p.y+p.z+sc.x+sc.y+sc.z))invalid++;
                const dist=nearest(p.x,p.z,seg.samples).d-Math.max(sc.x,sc.z);
                minCloud=Math.min(minCloud,dist);if(dist<6.8)localNear++;
              }
              return;
            }
            const p=o.geometry.attributes.position;
            for(let i=0;i<p.count;i++){
              const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
              if(!Number.isFinite(x+y+z))invalid++;
              const nd=nearest(x,z,seg.samples);
              if(!flight&&y-nd.y>3.2)continue;
              if(!flight&&y-nd.y<-.80)continue; // floating platform understructure below the route
              localClearance=Math.min(localClearance,nd.d);
              if(nd.d<(flight?6.8:3.25))localNear++;
            }
          });
          if(flight)minFlight=Math.min(minFlight,localClearance);else minClearance=Math.min(minClearance,localClearance);
          near+=localNear;details.push({chapter,type,d,sector:root.userData.sector,localNear,clearance:Number.isFinite(localClearance)?localClearance:null});
          clearTrack();
        }
        if(!flight){
          const seg=install('haven',new THREE.Vector3(),{trackStart:GOAL});
          if(seg.group.getObjectByName('dream-haven'))ends++;clearTrack();
        }
        resources.push({chapter,before,after:trackResourceStats()});
      }
      // Same exact fall camera and moment, only the new peripheral layer toggled.
      start(14,false,'act2_0_freefall');FF.spawnTimer=100;FF.alt=FF.maxAlt*.47;immortal=true;
      updateFreefall(.016);
      const vista=FF.dreamVista,entries=vista.entries.length;
      const visibleMemories=vista.entries.filter(x=>x.memory&&x.mesh.visible).length;
      const minRadius=Math.min(...vista.entries.map(a=>Math.hypot(a.mesh.position.x,a.mesh.position.z)));
      const obsBefore=FF.obs.length;
      vista.root.visible=false;const fallBefore=render();vista.root.visible=true;const fallAfter=render();
      pairs.push(compare('freefall-memory',fallBefore,fallAfter,1));
      g07Pair('fall-control',FF.oceanMat.uniforms.uG07Foam);
      const noNewHazards=FF.obs.length===obsBefore&&!FF.obs.some(o=>vista.entries.some(a=>o.mesh===a.mesh));
      enterUnderwater();const rig=FF.surfArms,hiddenUnderwater=!FF.fallGroup.visible&&!rig.root.visible;
      // Exercise the actual surfacing transition, then WASD stroke cadence.
      FF.subPhase='swim';FF.uwY=-.2;FF.uwVy=3.8;keysDown.w=true;
      updateFreefall(.016);
      const surfaced=FF.subPhase==='surface_swim';
      FF.subT=1;FF.swimKickT=0;updateFreefall(0);
      const firstWrist=rig.arms.map(a=>a.hand.position.clone());
      const matchingShirt=!!rig.shirt.map&&rig.source===ASSETS.mc_boy;
      const visible=rig.root.visible&&rig.root.position.distanceTo(cam.position)<1e-6&&rig.root.quaternion.angleTo(cam.quaternion)<1e-6;
      rig.root.visible=false;const swimBefore=render();rig.root.visible=true;const swimAfter=render();
      pairs.push(compare('surface-swim',swimBefore,swimAfter,1));
      const swimZ=FF.uwZ;updateFreefall(.1);
      const advancing=FF.uwZ<swimZ&&FF.swimKickT>0;
      FF.swimKickT=Math.PI;updateFreefall(0);
      const alternate=rig.arms[0].hand.position.z>firstWrist[0].z+.20&&rig.arms[1].hand.position.z<firstWrist[1].z-.20;
      const lengths=rig.arms.every(a=>Math.abs(a.upper.position.distanceTo(a.fore.position)-.43)<1e-6&&Math.abs(a.fore.position.distanceTo(a.hand.position)-.42)<1e-6);
      rig.root.visible=false;const oppositeBefore=render();rig.root.visible=true;
      const opposite=render();pairs.push(compare('surface-swim-opposite',oppositeBefore,opposite,1));
      delete keysDown.w;
      // 65 m is safely outside the existing 42 m whirlpool trigger.
      FF.uwX=FF.islandX;FF.uwZ=FF.islandZ+65;updateFreefall(0);
      if(FF.subPhase!=='surface_swim')throw Error('G07 changed island approach');
      g07Pair('island-surf',FF.oceanMat.uniforms.uG07Foam);
      // The actual swim eye is 0.315 m above the waves: a distant shore
      // can occupy less than a pixel. Inspect the same water from above
      // without advancing simulation, then restore the gameplay camera.
      const shorePos=cam.position.clone(),shoreRot=cam.quaternion.clone(),armsVisible=rig.root.visible;
      try{
        rig.root.visible=false;
        cam.position.set(FF.islandX+8,9,FF.islandZ+57);
        cam.lookAt(FF.islandX,0,FF.islandZ+39);
        g07Pair('island-surf-detail',FF.oceanMat.uniforms.uG07Foam);
      }finally{cam.position.copy(shorePos);cam.quaternion.copy(shoreRot);rig.root.visible=armsVisible;}
      FF.subT=121;updateFreefall(.016);
      const hiddenVortex=FF.subPhase==='surface_vortex'&&!rig.root.visible;
      exitToMenu();const hiddenAfterExit=!FF.root.visible&&!FF.active&&!rig.root.visible;
      start(14,false,'act2_0_freefall');
      const reused=FF.dreamVista===vista&&vista.entries.length===entries&&vista.entries.every(a=>a.mesh.position.y===a.y);
      const armsReused=FF.surfArms===rig&&!rig.root.visible;
      exitToMenu();D.visible=true;immortal=false;syncUrbanSky();
      return {g07,fractures,judgment,pairs,segments,invalid,near,minClearance,minFlight,minCloud,maxBatches,maxTriangles,ends,details,resources,swimArms:{surfaced,matchingShirt,visible,advancing,alternate,lengths,hiddenVortex,armsReused},freefall:{entries,visibleMemories,minRadius,noNewHazards,hiddenUnderwater,hiddenAfterExit,reused}};
    });
    assert.equal(dreams.g07.length,10);
    for(const p of dreams.g07){
      assert.deepEqual(p.beforeStats,p.afterStats,p.label+' '+p.profile);
      if(p.label==='island-surf-detail')assert.ok(p.changedPixels>10,JSON.stringify({label:p.label,profile:p.profile,changed:p.changedPixels}));
      if(p.label==='fall-control')assert.equal(p.changedPixels,0);
      saveImage('g07-'+p.label+'-'+p.profile+'-before.png',p.before);
      saveImage('g07-'+p.label+'-'+p.profile+'-after.png',p.after);
      delete p.before;delete p.after;
    }
    console.log('G07 sky and water:',JSON.stringify(dreams.g07));
    for(const shot of dreams.fractures){
      saveImage('cracks-'+shot.label+'.png',shot.picture);
      assert.ok(new Set(shot.pixels).size>40 && shot.stats.calls<125 && shot.stats.triangles<50000,JSON.stringify(shot.stats));
      delete shot.picture;delete shot.pixels;
    }
    for(const shot of dreams.judgment){
      saveImage('flight-'+shot.label+'.png',shot.picture);
      assert.ok(new Set(shot.pixels).size>40 && shot.stats.calls<200);
      delete shot.picture;delete shot.pixels;
    }
    for(const p of dreams.pairs){
      saveImage('s12-'+p.label+'-before.png',p.before);saveImage('s12-'+p.label+'-after.png',p.after);delete p.before;delete p.after;
    }
    console.log('Sprint 12 dreamscapes:',JSON.stringify(dreams));
    fs.writeFileSync(path.join(evidenceDir,'sprint12-dreamscapes.json'),JSON.stringify(dreams,null,2)+'\n');
    for(const p of dreams.pairs){
      const ff=p.label==='freefall-memory',swim=p.label.startsWith('surface-swim');assert.equal(p.roots,ff||swim?1:3,JSON.stringify(p));
      assert.ok(p.changedPixels>(ff||swim?40:p.flight?80:250)&&p.colors>30&&p.afterStats.calls<650,JSON.stringify(p));
    }
    assert.equal(dreams.segments,20);assert.equal(dreams.ends,3);
    assert.equal(dreams.invalid,0);assert.equal(dreams.near,0,JSON.stringify(dreams.details));
    assert.ok(dreams.maxBatches<=15&&dreams.maxTriangles<40000,JSON.stringify(dreams));
    assert.ok(dreams.freefall.entries===25&&dreams.freefall.visibleMemories>0&&dreams.freefall.minRadius>=22&&dreams.freefall.noNewHazards&&dreams.freefall.hiddenUnderwater&&dreams.freefall.hiddenAfterExit&&dreams.freefall.reused,JSON.stringify(dreams.freefall));
    assert.ok(Object.values(dreams.swimArms).every(Boolean),JSON.stringify(dreams.swimArms));
    for(const r of dreams.resources){
      assert.equal(r.after.roots,r.before.roots,JSON.stringify(r));assert.equal(r.after.disposableResources,r.before.disposableResources,JSON.stringify(r));
    }
    }
    if(enabled('alley')){
    console.log('Smoke suite: alley');
    await fresh(3206,true);
    assert.equal(await page.evaluate(()=>document.documentElement.dataset.gameReady),'true');
    await page.evaluate(()=>{window.requestAnimationFrame=()=>0;});
    const keyboard=await page.evaluate(async()=>{
      // All movement in this fixture is manually stepped below. Don't
      // decode unrelated city assets concurrently with its fixed camera.
      assetFullPreload=true;assetQueue.limit=1;
      await assetQueue.request('mc_boy',0,true);
      window.__pacingSetSeed(3206);
      start(4,false,'ch1_alley');
      immortal=true;dread=.32;dist=100;
      speed=curCfg().base*(.88+.12*100/300);
      // Keep randomly placed collectibles from masking the measured panic cost.
      for(const sig of sigs)releaseTrackRoot(sig.m);
      sigs.length=0;
      // Live keyboard and button dispatch must enter the same optional burst.
      syncHudVisibility();
      const initial={speed,dread,visible:!$('runnerSprintBtn').hidden};
      window.dispatchEvent(new KeyboardEvent('keydown',{key:'Shift'}));
      const activated=runnerSprint.active;
      for(let i=0;i<4;i++)update(.05);
      const speedAt200=speed;
      for(let i=4;i<32;i++)update(.05);
      const active={speed,dread,remaining:runnerSprint.remaining,status:$('runnerSprintBtn').dataset.status};
      window.dispatchEvent(new KeyboardEvent('keydown',{key:'Shift',repeat:true}));
      const repeat=runnerSprint.remaining;
      pauseGame();
      const pausedSample={active:runnerSprint.active,cooldown:runnerSprint.cooldown,hidden:$('runnerSprintBtn').hidden};
      resumeGame();runnerSprint.reset();slow=stumbleT=slide=py=vy=0;dread=.32;
      syncRunnerSprintHud();
      return {initial,active,activated,speedAt200,repeat,pausedSample};
    });
    const button=await page.locator('#runnerSprintBtn').boundingBox();
    assert.ok(button,'Sprint button must be visible after resume');
    await page.touchscreen.tap(button.x+button.width/2,button.y+button.height/2);
    const alley=await page.evaluate(keyboard=>{
      const buttonActivated=runnerSprint.active && !touchGesture && py===0 && vy===0;
      runnerSprint.reset();dread=.9;
      const highPanicRejected=!requestRunnerSprint();
      runnerSprint.reset();
      const sprint={...keyboard,buttonActivated,highPanicRejected};
      dread=.1;dist=1799;
      resetHorrorDirector();update(.016);
      const early={fog:scene.fog.density,hemi:hemi.intensity,bg:scene.background.getHex()};
      initTrack(1670);
      const stages=[];let seg=curSeg;
      while(seg){
        stages.push({special:seg.special,lanes:seg.lanes,trackStart:seg.trackStart,
          wallMeshes:seg.group.children.filter(o=>o.name==='alley-funnel-wall').length,
          facades:seg.group.children.filter(o=>o.name==='alley-funnel-wall').map(o=>o.userData.facadeLayout),
          batches:seg.group.children.filter(o=>o.name==='alley-facade-detail-batch').length});
        if(seg.type==='haven')break;seg=seg.next;
      }
      let target=curSeg;
      while(target.next&&target.special!=='alley_funnel_1')target=target.next;
      curSeg=target;segS=4;dread=.1;dist=1799;
      // Advance deterministic presentation to the funnel without skipping its geometry.
      for(let i=0;i<100;i++)horrorDirector.update(.1,{chapter:'ch1_alley',dread:.1,distance:1799,pathDistance:target.trackStart,goal:GOAL,funnel:true});
      update(.016);
      const late={fog:scene.fog.density,hemi:hemi.intensity,bg:scene.background.getHex(),atmosphere:horrorDirectorStats().atmosphere};
      // Deterministic chase-camera framing of the real built funnel. The
      // teleported test player must not inherit yaw from the old checkpoint.
      const view=target.sample(2),front=target.sample(20),character=target.sample(7);
      cam.position.copy(view.pos).add(new THREE.Vector3(0,2.8,0));
      cam.lookAt(front.pos.clone().add(new THREE.Vector3(0,1.5,0)));
      refreshEntityModels();updatePlayerAppearance('boy');
      P.position.copy(character.pos);P.rotation.y=character.yaw;P.visible=true;
      for(let i=0;i<20;i++)animatePlayerFrame(.016,0,{py:0,vy:0,speed:12,stumble:0});
      R.info.reset();R.render(scene,cam);
      const screenshot=R.domElement.toDataURL('image/png');
      const probe=document.createElement('canvas');probe.width=64;probe.height=36;
      const ctx=probe.getContext('2d');ctx.drawImage(R.domElement,0,0,64,36);
      const pixels=ctx.getImageData(0,0,64,36).data,colors=new Set();
      for(let i=0;i<pixels.length;i+=4)colors.add((pixels[i]<<16)|(pixels[i+1]<<8)|pixels[i+2]);
      // The police escape uses held Shift and stamina, never the timed burst.
      start(LVC.findIndex(c=>c.freeRoam));
      const startX=frX,startZ=frZ;
      FP=false;
      window.dispatchEvent(new KeyboardEvent('keydown',{key:'w'}));
      window.dispatchEvent(new KeyboardEvent('keydown',{key:'Shift'}));
      for(let i=0;i<12;i++)update(1/60);
      sprint.roam={state:actorAnimationStats().active?.state,stamina,burst:runnerSprint.active,dist,speed,travel:Math.hypot(frX-startX,frZ-startZ)};
      window.dispatchEvent(new KeyboardEvent('keyup',{key:'Shift'}));
      for(let i=0;i<12;i++)update(1/60);
      sprint.roam.released=actorAnimationStats().active?.state;
      window.dispatchEvent(new KeyboardEvent('keyup',{key:'w'}));
      immortal=false;exitToMenu();
      return {stages,early,late,sprint,screenshot,colors:colors.size};
    },keyboard);
    saveImage('alley-finale.png',alley.screenshot);delete alley.screenshot;
    console.log('Alley finale and presentation:',JSON.stringify(alley));
    console.log('Runner sprint playtest:',JSON.stringify(alley.sprint));
    assert.ok(alley.sprint.initial.visible&&alley.sprint.activated&&alley.sprint.buttonActivated&&alley.sprint.highPanicRejected,JSON.stringify(alley.sprint));
    assert.ok(alley.sprint.speedAt200>alley.sprint.initial.speed*1.35,JSON.stringify(alley.sprint));
    assert.ok(alley.sprint.active.speed>alley.sprint.initial.speed*1.4,JSON.stringify(alley.sprint));
    assert.ok(alley.sprint.active.dread>alley.sprint.initial.dread+.045,JSON.stringify(alley.sprint));
    assert.equal(alley.sprint.active.status,'active');
    assert.ok(alley.sprint.roam.dist>2 && alley.sprint.roam.travel>3 && alley.sprint.roam.speed>24,JSON.stringify(alley.sprint.roam));
    assert.equal(alley.sprint.roam.state,'sprint');
    assert.ok(alley.sprint.roam.stamina<1 && !alley.sprint.roam.burst);
    assert.equal(alley.sprint.roam.released,'run');
    assert.equal(alley.sprint.repeat,alley.sprint.active.remaining);
    assert.ok(!alley.sprint.pausedSample.active&&alley.sprint.pausedSample.cooldown>0&&alley.sprint.pausedSample.hidden);
    assert.ok(alley.colors>30,'Alley evidence must contain visible scenery');
    const funnelStages=alley.stages.filter(s=>s.special);
    assert.ok(funnelStages.some(s=>s.special==='alley_funnel_2'&&s.lanes===2&&s.wallMeshes===2));
    assert.ok(funnelStages.some(s=>s.special==='alley_funnel_1'&&s.lanes===1&&s.wallMeshes===2));
    assert.equal(funnelStages.at(-1).special,'alley_deadend');
    for(const segment of funnelStages.filter(s=>s.wallMeshes===2)){
      assert.equal(segment.facades.length,2);
      assert.ok(new Set(segment.facades.flat().map(b=>b.type)).size>=4);
      assert.notDeepEqual(segment.facades[0],segment.facades[1]);
      assert.ok(segment.batches>=4&&segment.batches<=9);
    }
    assert.ok(alley.late.fog>alley.early.fog&&alley.late.hemi<alley.early.hemi*.75&&alley.late.bg!==alley.early.bg,JSON.stringify(alley));
    // Real touch input (not a direct chooseBranch call) on the optional
    // side street and plaza, in portrait and short landscape viewports.
    const originalViewport=page.viewportSize();
    for(const fixture of [
      {type:'sideexit',chapter:'ward',size:{width:390,height:844}},
      {type:'plaza',chapter:'courtyard',size:{width:844,height:390}}
    ]){
      await page.setViewportSize(fixture.size);
      const target=await page.evaluate(fixture=>{
        const original=nextSegType;
        try{
          nextSegType=()=>fixture.type;
          start(LVC.findIndex(c=>c.id===fixture.chapter),false,fixture.chapter,{debug:true,seed:225,offset:240});
        }finally{nextSegType=original;}
        immortal=true;setInputMode('touch');
        const junction=curSeg.next;
        if(junction?.type!==fixture.type)throw Error('Missing optional fixture '+junction?.type);
        window.__optionalJunction=junction;
        const dir=fixture.type==='sideexit'?junction.sideDir:-1;
        window.__optionalBranch=junction.branches[dir];
        update(.016);
        if(!$('forkTouchZones').classList.contains('on'))throw Error('No touch route on approach');
        if(fixture.type==='sideexit'&&!$(dir===1?'forkTouchR':'forkTouchL').disabled)throw Error('Invalid side enabled');
        pauseGame();
        if($('forkTouchZones').classList.contains('on'))throw Error('Touch route visible in pause');
        resumeGame();update(.016);
        return {id:dir===1?'forkTouchL':'forkTouchR',dir,lane,vy,actions:runTrace.actions.length};
      },fixture);
      const button=page.locator('#'+target.id);
      const bounds=await button.boundingBox();
      assert.ok(bounds&&bounds.width>=72&&bounds.height>=54);
      assert.ok(bounds.x>=0&&bounds.y>=0&&bounds.x+bounds.width<=fixture.size.width&&bounds.y+bounds.height<=fixture.size.height);
      await page.touchscreen.tap(bounds.x+bounds.width/2,bounds.y+bounds.height/2);
      const outcome=await page.evaluate(target=>{
        const junction=window.__optionalJunction,branch=window.__optionalBranch;
        const action=runTrace.actions.slice(target.actions).map(x=>x.action);
        const queued=junction.queuedTurn===target.dir;
        const isolated=lane===target.lane&&vy===target.vy&&!touchGesture;
        let entered=false;
        for(let i=0;i<240;i++){
          if(curSeg===branch){entered=true;break;}
          update(.025);
        }
        exitToMenu();immortal=false;
        delete window.__optionalJunction;delete window.__optionalBranch;
        return {queued,isolated,entered,action};
      },target);
      assert.ok(outcome.queued&&outcome.isolated&&outcome.entered,JSON.stringify(outcome));
      assert.deepEqual(outcome.action,[target.dir===1?'branch-left':'branch-right']);
      console.log('Optional mobile fork:',fixture.type,JSON.stringify(outcome));
    }
    await page.setViewportSize(originalViewport);
    // Hold the camera at the same physical spot. Advance only the director,
    // then let the real frame loop apply lighting and comfort preferences.
    const director=await page.evaluate(()=>{
      start(4,false,'ch1_alley',{seed:0,offset:220,debug:true});
      immortal=true;dread=.1;
      for(let i=0;i<30;i++)update(.016);
      const input={chapter:activeStoryChapterId,pathDistance:runPosition(),goal:GOAL,dread,random:runRandom.director};
      for(let i=0;i<116;i++)horrorDirector.update(.1,input);
      const shot=()=>{
        update(.001);
        R.render(scene,cam);
        return {image:R.domElement.toDataURL('image/png'),shade:horrorDirectorStats().shade,
          light:hemi.intensity,beat:debugSnapshot().director.beat};
      };
      const normal=shot();
      reduceFlashes=true;
      const comfort=shot();
      reduceFlashes=false;immortal=false;exitToMenu();
      return {normal,comfort};
    });
    for(const [mode,frame] of Object.entries(director)){
      saveImage('director14-'+mode+'.png',frame.image);delete frame.image;
    }
    assert.equal(director.normal.beat,'shade');
    assert.ok(director.normal.shade>.95&&director.normal.light<director.comfort.light,JSON.stringify(director));
    assert.equal(director.comfort.shade,0);
    // Fresh browser process isolates the high-memory software-rendering
    // actor gallery from track streaming, freefall and graph stress tests.
    // Retain all actual page errors from both sessions.
    }
    if(enabled('response-assets')){
      await fresh(225);
      await require('./officer-a-smoke.cjs')(page,saveImage,evidenceDir);
      await fresh();
      const results=await page.evaluate(async()=>{
        const keys=['mc_boy','mc_adult','vehicle_police','vehicle_sedan','vehicle_ambulance'];
        const loaded=await Promise.all(keys.map(k=>assetQueue.request(k,0,true)));
        const cruiser=buildPoliceCruiser();
        const car=emergencyVehicle('vehicle_sedan',new THREE.Group(),[1.85,1.65,3.2]);
        const ambulance=emergencyVehicle('vehicle_ambulance',new THREE.Group(),[2.15,2.6,5]);
        const boxes=[cruiser,car,ambulance].map(o=>{
          const model=o.children.find(m=>m.name.endsWith('-glb'));
          if(!model)return null;
          return new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3()).toArray();
        });
        const officers=cops.map(c=>({rigged:!!c.model?.userData.actorAnimation,fallback:c.fb.visible}));
        const review=new THREE.Scene();review.background=new THREE.Color(0x394249);
        review.add(new THREE.HemisphereLight(0xe1e7ff,0x83796a,1.6));
        const key=new THREE.DirectionalLight(0xffecd0,1.4);key.position.set(3,7,5);review.add(key);
        const cop=makeResponseStaff('police',1),orderly=makeResponseStaff('orderly');
        cop.rotation.y=0;orderly.rotation.y=0;
        cop.position.set(-1.8,0,1.6);orderly.position.set(1.6,0,1.6);
        cruiser.position.set(-2.4,0,-2.0);ambulance.position.set(2.3,0,-2);
        cruiser.rotation.y=-.5;ambulance.rotation.y=.5;
        review.add(cop,orderly,cruiser,ambulance);
        // One street patrol stride on the real skinned GLB. A planted
        // ankle must stay at the same world position as the actor advances.
        const gait=[];
        for(const yaw of [0,Math.PI/2,-Math.PI/2]){
          cop.rotation.y=yaw;cop.position.set(0,0,0);
          cop.userData.responseCycle=0;cop.userData.actorAnimation.reset();
          const forward=new THREE.Vector3(Math.sin(yaw),0,Math.cos(yaw));
          const b=cop.userData.rigBones;
          let previous=null, contacts=0, worstSlide=0, worstHeight=0, highestSwing=0;
          for(let i=0;i<180;i++){
            cop.position.addScaledVector(forward,2.7/60);
            updateResponseStaff(cop,1/60,true,2.7);
            const cycle=cop.userData.responseCycle;
            const sample=['Left','Right'].map((side,j)=>{
              const phase=(cycle+j*.5)%1;
              const foot=b[side+'Foot'].bone.getWorldPosition(new THREE.Vector3());
              return {phase,foot};
            });
            for(let j=0;j<2;j++){
              const {phase,foot}=sample[j];
              if(phase>.08&&phase<.42&&previous&&previous[j].phase<phase&&previous[j].phase>.08){
                contacts++;
                worstSlide=Math.max(worstSlide,foot.distanceTo(previous[j].foot));
                worstHeight=Math.max(worstHeight,Math.abs(foot.y-.092));
              }
              highestSwing=Math.max(highestSwing,foot.y);
            }
            previous=sample;
          }
          gait.push({yaw,contacts,worstSlide,worstHeight,highestSwing});
        }
        cop.rotation.y=0;cop.position.set(-1.8,0,1.6);
        updateResponseStaff(cop,.05,true,13);updateResponseStaff(orderly,.05,false,0,.65);
        const reviewCam=new THREE.PerspectiveCamera(46,R.domElement.width/R.domElement.height,.1,60);
        reviewCam.position.set(7,4.4,10);reviewCam.lookAt(0,1.1,-.6);
        R.info.reset();R.render(review,reviewCam);
        return {loaded,boxes,officers,gait,orderly:!!gateOrderlyModel?.userData.actorAnimation,picture:R.domElement.toDataURL('image/png')};
      });
      saveImage('emergency-vehicles-staff.png',results.picture);delete results.picture;
      assert.ok(results.loaded.every(x=>x==='ready'),JSON.stringify(results));
      assert.ok(results.boxes.every(box=>box&&box.every(n=>n>0&&Number.isFinite(n))));
      assert.ok(results.officers.every(c=>c.rigged&&!c.fallback)&&results.orderly,JSON.stringify(results));
      assert.ok(results.gait.every(g=>g.contacts>60&&g.worstSlide<.025&&g.worstHeight<.025&&g.highestSwing>.16),JSON.stringify(results.gait));
      console.log('Response assets:',JSON.stringify(results));
      const sirens=await page.evaluate(()=>{
        const shots={};
        const snap=id=>{R.info.reset();renderMainFrame();shots[id]=R.domElement.toDataURL('image/jpeg',.9);};
        for(const choice of ['blocked','escape','side','straight','forward','divert','free']){
          start(6,false,'ch3_police_escape',{seed:225,debug:true});
          immortal=choice==='blocked'||choice==='escape';
          const first=curSeg,exit=first.schoolExit,second=first.next,fork=second?.next;
          if(!exit||state!=='sirens_intro'||first.lanes!==1||second.lanes!==2||fork.type!=='fork'||!fork.police||fork.police.root.visible)
            throw Error('Bad Sirens layout '+JSON.stringify({choice,exit:!!exit,state,lanes:[first.lanes,second?.lanes],type:fork?.type,police:!!fork?.police,visible:fork?.police?.root.visible}));
          const until=fn=>{
            for(let n=0;n<900;n++){if(fn())return;update(1/60);}
            throw Error('Sirens timeout '+[choice,dist,state,curSeg.type]);
          };
          if(choice==='blocked'){
            until(()=>exit.elapsed>.6);
            snap('01-main');
            pauseGame();const frozen=exit.elapsed;update(.05);resumeGame();
            if(frozen!==exit.elapsed)throw Error('Opening moved while paused');
            until(()=>exit.elapsed>2.3);
            dodge(1);jump();duck();
            if(chooseBranch(1)||lane||vy||slide||dist||exit.gate.rotation.y)throw Error('Early control');
            snap('02-gate');
            until(()=>exit.elapsed>3.49);
            if(!(exit.gate.rotation.y>0&&exit.gate.rotation.y<1.57))throw Error('Gate did not swing');
            snap('03-opening');
          }
          until(()=>state==='play');
          if(dist||t||segS!==12||exit.gate.rotation.y<1.56||P.position.distanceTo(first.sample(12).pos)>.01)
            throw Error('Bad playable handoff');
          if(choice==='blocked')snap('04-one-lane');
          until(()=>curSeg===second);
          if(choice==='blocked')snap('05-two-lanes');
          if(choice!=='blocked'&&choice!=='escape'){
            // Exercise an optional branch later in the district using the real generator.
            const original=nextSegType;
            try{
              nextSegType=()=> 'sideexit';
              start(6,false,'ch3_police_escape',{seed:225,debug:true,offset:choice==='free'?576:['forward','divert'].includes(choice)?480:504});
            }finally{nextSegType=original;}
            const side=curSeg.next;
            const forward=choice==='forward'||choice==='divert';
            if(side.type!=='sideexit'||!side.sirensChoice||side.police?.root.visible)throw Error('Side street revealed early');
            if(forward){
              until(()=>side.police.root.visible);
              if(side.sirensChoice.open||side.police.cars.some(c=>c.car.position.z>-40||c.door.visible||c.officer.actor.visible))
                throw Error('Convoy did not approach from a distance');
              snap('forward-distant');
            }
            until(()=>side.sirensChoice.open);
            if(choice==='free'){
              if(side.police||!chooseBranch(-side.sideDir))throw Error('Missing free choice');
              until(()=>side.chosen);
              if(curSeg!==side.branches[side.sideDir]||state!=='play')throw Error('Free street failed');
              continue;
            }
            const eta=(side.trackStart+side.sirensChoice.deadline-curSeg.trackStart-segS)/speed;
            if(Math.abs(eta-1)>.05||!side.police.root.visible)throw Error('Side warning '+eta);
            if(forward){
              if(side.police.side!==0||side.police.cars.length!==2)throw Error('Forward blockade missing');
              if(side.police.cars.some(c=>c.car.position.z<=-40))throw Error('Convoy failed to advance');
              snap('forward');
              if(choice==='forward'){
                until(()=>side.police.cars.every(c=>c.door.visible));
                if(side.police.cars.some(c=>Math.abs(c.car.position.z+15)>.001))throw Error('Wrong stop position');
                snap('forward-doors');
                until(()=>side.police.cars.every(c=>c.officer.actor.visible));
                if(state!=='play')throw Error('Late disembarkation');
                snap('forward-exit');
              }
              if(choice==='divert'){
                if(!chooseBranch(-side.sideDir))throw Error('Escape input');
                until(()=>side.chosen);
                if(curSeg!==side.branches[side.sideDir]||state!=='play')throw Error('Missed diversion');
                continue;
              }
            }else{
              if(side.police.side!==side.sideDir||side.police.cars.length)throw Error('Side warning contains car');
              if(choice==='straight'){
                until(()=>side.chosen);
                if(state!=='play')throw Error('Straight path lost');
                continue;
              }
              snap('side');
              if(!chooseBranch(-side.police.side))throw Error('Side input');
            }
            until(()=>state==='sirens_capture');
          }else{
            until(()=>fork.police.root.visible);
            const eta=(fork.trackStart+fork.police.deadline-curSeg.trackStart-segS)/speed;
            if(Math.abs(eta-1)>.05)throw Error('Bad T warning '+eta);
            if(fork.police.cars.length||fork.police.root.getObjectByName('vehicle_police'))throw Error('Parked car at T');
            snap('06-T');
            const red=fork.police.lamps[0].glow.material.opacity;
            for(let i=0;i<14;i++)update(1/60);
            if(red===fork.police.lamps[0].glow.material.opacity)throw Error('No colour change');
            snap('06-T-blue');
            const dir=choice==='escape'?-fork.police.side:fork.police.side;
            if(!chooseBranch(-dir))throw Error('T input');
            until(()=>state==='dead'||fork.chosen);
            if(choice==='escape'&&(state!=='play'||curSeg!==fork.branches[dir]))throw Error('Clear road failed');
          }
          if(choice!=='escape'){
            const shot=sirensCapture;
            if(state!=='sirens_capture'||shot.cars.length!==2||shot.officers.length!==4||
              shot.officers.filter(o=>o.rear).length!==2||shot.forward!==(choice==='forward'))throw Error('Bad cordon '+choice);
            if(shot.forward&&shot.cars.some(c=>!shot.officers.includes(c.officer)||!c.officer.actor.visible))
              throw Error('Front officers replaced during capture');
            const frozen=dist;
            if(chooseBranch(1))throw Error('Input during arrest');
            until(()=>shot.age>.78);
            const approach=shot.cars[0].car.position.z;
            snap(choice+'-arrival');
            pauseGame();const pausedAt=shot.age;update(.05);
            if(!paused||shot.age!==pausedAt)throw Error('Arrest not paused');
            resumeGame();
            until(()=>shot.age>1.85);
            if((shot.cars[0].car.position.z===approach)!==shot.forward)throw Error('Wrong vehicle motion');
            snap(choice+'-cordon');
            until(()=>shot.age>3.74);
            for(const {actor,rear} of shot.officers){
              if(!actor.visible||rear!==(actor.position.z>-8)||Math.abs(actor.position.z+8)>1)
                throw Error('Officer failed to reach runner');
            }
            snap(choice+'-capture');
            until(()=>state==='dead');
            if(dist!==frozen)throw Error('Run progressed during arrest');
            if(state!=='dead'||lastDeathCause!=='pursuer_caught'||dist>=GOAL)throw Error('Police blockade failed');
            retryRun();
            if(state!=='play'||sirensCapture||scene.getObjectByName('sirens-cordon'))throw Error('Arrest leaked on retry');
          }
        }
        exitToMenu();
        return shots;
      });
      for(const [name,data] of Object.entries(sirens))saveImage('sirens-'+name+'.jpg',data);

    }
    if(enabled('actors')||enabled('nhal-veyr')){
      await fresh(225);
      await require('./nhal-veyr-smoke.cjs')(page,saveImage,evidenceDir);
    }
    if(enabled('actors')){
    console.log('Smoke suite: actors');
    await fresh();
    assert.equal(await page.evaluate(()=>document.documentElement.dataset.gameReady),'true');
    const actorLoads = await page.evaluate(() => {
      const keys = ['mc_boy','mc_adult','mc_hat','mc_straitjacket','old_one_vortex'];
      return Promise.all(keys.map(k=>assetQueue.request(k,0,true)));
    });
    const actors = await page.evaluate(loads => {
      const before = actorAnimationStats();
      const results = [];
      // Pose contact sheet from the real skinned protagonist, not a mock rig.
      const sheet=document.createElement('canvas');sheet.width=960;sheet.height=660;
      const paint=sheet.getContext('2d');paint.fillStyle='#222a2f';paint.fillRect(0,0,960,660);
      const reviewScene=new THREE.Scene();reviewScene.background=new THREE.Color(0x394249);
      reviewScene.add(new THREE.HemisphereLight(0xe6f0ff,0x766a58,1.4));
      const key=new THREE.DirectionalLight(0xffe4bc,1.4);key.position.set(4,5,3);reviewScene.add(key);
      const aspect=R.domElement.width/R.domElement.height;
      const reviewCamera=new THREE.OrthographicCamera(-1.25*aspect,1.25*aspect,1.25,-1.25,.1,30);
      reviewCamera.position.set(6,1.7,1.2);reviewCamera.lookAt(0,.95,0);
      // Leave headroom for the taller adult and hat in the comparison.
      const sprintCamera=reviewCamera.clone();
      sprintCamera.position.y+=.2;
      sprintCamera.zoom=.88;
      sprintCamera.updateProjectionMatrix();
      let panel=0;const poseSignatures=[],reactionSignatures=[];
      const sprintSheet=document.createElement('canvas');sprintSheet.width=960;sprintSheet.height=1320;
      const sprintPaint=sprintSheet.getContext('2d');
      sprintPaint.fillStyle='#222a2f';sprintPaint.fillRect(0,0,960,1320);
      const reactionSheet=document.createElement('canvas');reactionSheet.width=960;reactionSheet.height=660;
      const reactionPaint=reactionSheet.getContext('2d');
      reactionPaint.fillStyle='#222a2f';reactionPaint.fillRect(0,0,960,660);
      function capture(label,sprintPanel=null,isReaction=false){
        if(!isReaction&&sprintPanel===null&&(activePlayerForm!=='boy'||panel>=6))return;
        const dest=isReaction?reactionPaint:sprintPanel===null?paint:sprintPaint,slot=sprintPanel??panel;
        const model=activePlayerModel,parent=model.parent;
        try{
          reviewScene.add(model);
          // This game disables renderer auto-reset for multipass rendering.
          // Advancing the frame counter also invalidates cached skin matrices.
          R.info.reset();R.render(reviewScene,sprintPanel===null?reviewCamera:sprintCamera);
          const x=slot%3*320,y=Math.floor(slot/3)*330;
          const source=R.domElement, crop=Math.min(source.width,source.height*320/300);
          dest.drawImage(source,(source.width-crop)/2,0,crop,source.height,x,y,320,300);
          const pixels=dest.getImageData(x,y,320,300).data;
          let hash=0;for(let i=0;i<pixels.length;i+=20)hash=Math.imul(hash^pixels[i],16777619);
          if(isReaction)reactionSignatures.push(hash);
          else if(sprintPanel===null)poseSignatures.push(hash);
          dest.font='16px sans-serif';dest.fillStyle='#eff2f4';dest.fillText(label,x+12,y+320);
          if(!isReaction&&sprintPanel===null)panel++;
        }finally{parent.add(model);P.updateMatrixWorld(true);}
      }
      const oldFP = FP;
      FP = false;
      state = 'play';
      // This isolated fixture samples actor animation without running track
      // update. Establish the same finite root transform used in gameplay.
      P.position.set(0,0,0);P.rotation.set(0,0,0);P.scale.setScalar(1);
      P.updateMatrixWorld(true);
      // Use the same visible actor controller used by the frame loop.
      for (const form of ['boy','adult','hat','straitjacket']) {
        updatePlayerAppearance(form);
        const actor = activePlayerModel && activePlayerModel.userData.actorAnimation;
        if (!actor) { results.push({form,missing:true}); continue; }
        resetActorAnimations();
        const invalid = () => actor.pose.records.filter(({bone})=>![
          bone.position.x,bone.position.y,bone.position.z,bone.quaternion.x,bone.quaternion.y,bone.quaternion.z,bone.quaternion.w
        ].every(Number.isFinite)).map(({bone,rest,clean})=>({name:bone.name,position:bone.position.toArray(),
          quaternion:bone.quaternion.toArray(),rest:rest.quaternion.toArray(),clean:clean.quaternion.toArray()}));
        const atRest = invalid();
        for (let i=0;i<15;i++) animatePlayerFrame(.016,0,{py:0,vy:0,speed:12,stumble:0});
        const run = actor.stats();
        const atRun=invalid();
        const b=actor.pose.bones;
        const point=name=>P.worldToLocal(b[name].bone.getWorldPosition(new THREE.Vector3())).toArray();
        const compare=(a,b)=>Math.hypot(...a.map((n,i)=>n-b[i]));
        const gait=actor.target;
        capture('Running');
        const lower=['Hips','LeftUpLeg','RightUpLeg','LeftLeg','RightLeg','LeftFoot','RightFoot'];
        const lowerPose=()=>lower.map(name=>({p:point(name),q:b[name].bone.quaternion.toArray()}));
        const duckKnees=[];let footDrift=0,lateralDrift=0,kneeCorrection=0,minFlex=180,maxFlex=0,flexIncrease=0,lastKneeAngles=null,kneeStep=0;
        function flex(pose,side){
          const [h,k,f]=side===0?[1,3,5]:[2,4,6];
          const a=new THREE.Vector3(...pose[k].p).sub(new THREE.Vector3(...pose[h].p));
          const z=new THREE.Vector3(...pose[f].p).sub(new THREE.Vector3(...pose[k].p));
          return a.angleTo(z)*180/Math.PI;
        }
        for(let i=0;i<32;i++){
          animatePlayerFrame(.016,Math.min(1,(i+1)/8),{py:0,vy:0,speed:12,stumble:0});
          duckKnees.push(point('LeftLeg')[2]-point('RightLeg')[2]);
          const ducked=lowerPose();
          actor.pose.restoreClean();
          const authored=lowerPose();
          for(let j=1;j<lower.length;j++){
            lateralDrift=Math.max(lateralDrift,Math.abs(ducked[j].p[0]-authored[j].p[0]));
            if(j>=5)footDrift=Math.max(footDrift,compare(ducked[j].p,authored[j].p));
            if(j===3||j===4){
              const delta=new THREE.Quaternion(...ducked[j].q).angleTo(new THREE.Quaternion(...authored[j].q));
              kneeCorrection=Math.max(kneeCorrection,delta*180/Math.PI);
            }
          }
          const angles=[flex(ducked,0),flex(ducked,1)];
          if(lastKneeAngles)kneeStep=Math.max(kneeStep,...angles.map((v,i)=>Math.abs(v-lastKneeAngles[i])));
          lastKneeAngles=angles;
          minFlex=Math.min(minFlex,...angles);maxFlex=Math.max(maxFlex,...angles);
          flexIncrease+=angles[0]+angles[1]-flex(authored,0)-flex(authored,1);
        }
        const duck=actor.stats();
        const continuity=actor.target===gait && gait.getEffectiveTimeScale()>0;
        actor.pose.restoreClean();
        const uprightHead=point('Head'),beforeHip=point('Hips');
        applyRunningDuckPose(1);
        const lowHead=point('Head'),afterHip=point('Hips');
        const spine=point('Spine'),neck=point('Neck');
        const torsoPitch=Math.atan2(Math.abs(neck[2]-spine[2]),neck[1]-spine[1])*180/Math.PI;
        capture('Crouch run');
        const duckMotion=Math.max(...duckKnees)-Math.min(...duckKnees);
        const headDrop=uprightHead[1]-lowHead[1],hipDrop=beforeHip[1]-afterHip[1];
        // Actual 3D joint geometry, not merely the animation-state label.
        const oldPhase=phase; phase=NaN;
        const air=[];
        for (const [height,velocity] of [[.70,6.3],[1.50,3.3],[1.5,0],[.68,-6.5]]) {
          for (let i=0;i<7;i++) animatePlayerFrame(.016,0,{py:height,vy:velocity,speed:12,stumble:0});
          capture(['Takeoff','Forward flight','Apex','Descent'][air.length]);
          const lead=_jumpLead, trail=lead==='Left'?'Right':'Left';
          air.push({lead,kneeGap:point(trail+'Leg')[2]-point(lead+'Leg')[2],
            leadFoot:point(lead+'Foot'),trailFoot:point(trail+'Foot'),
            leadKnee:point(lead+'Leg'),trailKnee:point(trail+'Leg'),trailHip:point(trail+'UpLeg'),head:point('Head'),hips:point('Hips')});
        }
        const jump=actor.stats();
        const invalidJump=invalid();
        phase=oldPhase;
        const finite = !invalidJump.length;
        animatePlayerFrame(.016,0,{py:0,vy:0,speed:12,stumble:0});
        const land = actor.stats();
        for (let i=0;i<30;i++) animatePlayerFrame(.016,0,{py:0,vy:0,speed:12,stumble:0});
        const row=results.length*3;
        capture(form+' / Run',row);
        const sprint={minGap:0,maxGap:0,lean:Infinity,invalid:0};
        for(let i=0;i<48;i++){
          animatePlayerFrame(1/60,0,{speed:23,py:0,vy:0,stumble:0,pxVel:0,sprint:true});
          if(i<10)continue;
          const gap=point('RightLeg')[2]-point('LeftLeg')[2];
          if(gap<sprint.minGap)sprint.minGap=gap;
          if(gap>sprint.maxGap)sprint.maxGap=gap;
          sprint.lean=Math.min(sprint.lean,point('Spine')[2]-point('Neck')[2]);
          sprint.invalid+=invalid().length;
          if(!sprint.push && Math.abs(sprintCycle-.26)<.025){
            capture(form+' / Sprint R',row+1);sprint.push=true;
          }
          if(!sprint.drive && Math.abs(sprintCycle-.76)<.025){
            capture(form+' / Sprint L',row+2);sprint.drive=true;
          }
        }
        sprint.state=actor.stats().state;
        for(let i=0;i<20;i++)animatePlayerFrame(1/60,0,{speed:12,py:0,vy:0,stumble:0,sprint:false});
        sprint.blendAfter=sprintBlend;
        const recovered=actor.stats();
        // Sprint 18: foot grounding, landing absorption, lateral dodge, impact/recovery and multi-FPS check.
        const footClear=()=>{
          let min=Infinity;
          for(const name of ['LeftToe','RightToe','LeftFoot','RightFoot']){
            if(!b[name])continue;
            const y=point(name)[1]-(name.endsWith('Toe')?.038:.092);
            if(y<min)min=y;
          }
          return min;
        };
        const runClearance=Math.abs(footClear());
        // Capture Sprint 18 reaction contact sheet on the adult protagonist rig.
        const captureReaction=(label,slot)=>{
          if(form!=='adult')return;
          capture(label,slot,true);
        };
        captureReaction('Grounded Run',0);
        // Landing absorption (from py=1.5, vy=-8.8 -> touchdown)
        animatePlayerFrame(1/60,0,{py:1.5,vy:-8.8,speed:12,stumble:0,pxVel:0});
        animatePlayerFrame(1/60,0,{py:.35,vy:-8.8,speed:12,stumble:0,pxVel:0});
        for(let i=0;i<4;i++)animatePlayerFrame(1/60,0,{py:0,vy:0,speed:12,stumble:0,pxVel:0});
        const landedHipY=point('Hips')[1];
        const landFootClear=Math.abs(footClear());
        captureReaction('Land Impact',1);
        actor.pose.restoreClean();
        groundPlayerFeet(b,0,1);
        const landHipDrop=point('Hips')[1]-landedHipY;
        for(let i=0;i<22;i++)animatePlayerFrame(1/60,0,{py:0,vy:0,speed:12,stumble:0,pxVel:0});
        // Lateral dodge lean + plant settle
        for(let i=0;i<9;i++)animatePlayerFrame(1/60,0,{py:0,vy:0,speed:12,stumble:0,pxVel:9.5});
        const dodgeSpineX=point('Spine2')[0]-point('Hips')[0];
        captureReaction('Dodge Lean',2);
        animatePlayerFrame(1/60,0,{py:0,vy:0,speed:12,stumble:0,pxVel:0});
        const dodgeSettle=_dodgeState.settle;
        for(let i=0;i<24;i++)animatePlayerFrame(1/60,0,{py:0,vy:0,speed:12,stumble:0,pxVel:0});
        // Impact recoil -> stagger -> smooth recovery (locomotion gait keeps running!)
        animatePlayerFrame(1/60,0,{py:0,vy:0,speed:10,stumble:4.11,pxVel:0});
        const recoilStat=actor.stats();
        const recoilSpineZ=point('Spine2')[2]-point('Hips')[2];
        captureReaction('Hit Recoil',3);
        animatePlayerFrame(1/60,0,{py:0,vy:0,speed:10,stumble:3.55,pxVel:0});
        const staggerSpineZ=point('Spine2')[2]-point('Hips')[2];
        captureReaction('Hit Stagger',4);
        animatePlayerFrame(1/60,0,{py:0,vy:0,speed:12,stumble:2.45,pxVel:0});
        const recoverSpineZ=point('Spine2')[2]-point('Hips')[2];
        captureReaction('Hit Recovery',5);
        // Multi-FPS check (20 FPS vs 60 FPS landing dip at t=0.10s)
        const measureLandAt=(fps)=>{
          resetActorAnimations();
          const step=1/fps;
          animatePlayerFrame(step,0,{py:1.4,vy:-8.8,speed:12,stumble:0,pxVel:0});
          animatePlayerFrame(step,0,{py:0,vy:-8.8,speed:12,stumble:0,pxVel:0});
          for(let i=1;i<Math.round(.10*fps);i++)animatePlayerFrame(step,0,{py:0,vy:0,speed:12,stumble:0,pxVel:0});
          return point('Hips')[1];
        };
        const fpsDiff=Math.abs(measureLandAt(20)-measureLandAt(60));
        const sprint18Invalid=invalid().length;
        results.push({form,run,duck,sprint,continuity,duckMotion,footDrift,lateralDrift,kneeCorrection,minFlex,maxFlex,meanFlexIncrease:flexIncrease/64,kneeStep,torsoPitch,headDrop,hipDrop,air,jump,land,recovered,finite,atRest,atRun,invalidJump,sprint18:{runClearance,landHipDrop,landFootClear,dodgeSpineX,dodgeSettle,recoilState:recoilStat.state,recoilNative:recoilStat.native,recoilSpineZ,staggerSpineZ,recoverSpineZ,fpsDiff,invalid:sprint18Invalid},motion:{phase,t,speed,pxVel,stumbleT}});
      }
      FP = oldFP;
      exitToMenu();
      return {loads,before,results,poseSignatures,reactionSignatures,sprintSheet:sprintSheet.toDataURL('image/png'),sheet:sheet.toDataURL('image/png'),reactionSheet:reactionSheet.toDataURL('image/png')};
    },actorLoads);
    saveImage('protagonist-sprint.png',actors.sprintSheet);delete actors.sprintSheet;
    saveImage('protagonist-poses.png',actors.sheet);delete actors.sheet;
    saveImage('character18-reactions.png',actors.reactionSheet);delete actors.reactionSheet;
    console.log('Actor animation smoke:', JSON.stringify(actors));
    assert.equal(new Set(actors.poseSignatures).size,6,'All captured poses must be visually distinct');
    assert.equal(new Set(actors.reactionSignatures).size,6,'All Sprint 18 reaction poses must be visually distinct');
    assert.deepEqual(actors.loads, ['ready','ready','ready','ready','ready']);
    assert.ok(actors.before.pursuer.bones > 0);
    for (const entry of actors.results) {
      assert.equal(entry.missing,undefined,JSON.stringify(entry));
      const s18=entry.sprint18;
      assert.equal(s18.invalid,0,JSON.stringify(s18));
      assert.ok(s18.runClearance<.045,'Foot must stay grounded during run: '+JSON.stringify(s18));
      assert.ok(s18.landHipDrop>.025&&s18.landFootClear<.045,'Landing must absorb weight with grounded feet: '+JSON.stringify(s18));
      assert.ok(Math.abs(s18.dodgeSpineX)>.02&&s18.dodgeSettle>.4,'Lateral dodge must lean and settle: '+JSON.stringify(s18));
      assert.equal(s18.recoilState,'stumble');
      assert.equal(s18.recoilNative,true,'Stumble must keep gait alive instead of freezing');
      assert.ok(s18.fpsDiff<.045,'20 FPS and 60 FPS landing poses must converge: '+JSON.stringify(s18));
      const sprint=entry.sprint;
      assert.equal(sprint.state,'sprint');
      assert.ok(sprint.push && sprint.drive && sprint.minGap<-.32 && sprint.maxGap>.32 && sprint.lean>.09,JSON.stringify(entry));
      assert.equal(sprint.invalid,0);
      assert.equal(sprint.blendAfter,0);
      assert.ok(entry.run.bones>0 && entry.finite,JSON.stringify(entry));
      assert.equal(entry.atRest.length,0,JSON.stringify(entry));
      assert.equal(entry.atRun.length,0,JSON.stringify(entry));
      assert.equal(entry.recovered.invalidSamples,0,JSON.stringify(entry));
      assert.equal(entry.duck.state,'duck');
      assert.ok(entry.continuity,JSON.stringify(entry));
      assert.ok(entry.duckMotion>.035,JSON.stringify(entry));
      assert.ok(entry.footDrift<.035,JSON.stringify(entry));
      assert.ok(entry.lateralDrift<.02,JSON.stringify(entry));
      assert.ok(entry.kneeCorrection<65&&entry.kneeStep<22,JSON.stringify(entry));
      assert.ok(entry.meanFlexIncrease>8&&entry.maxFlex<125,JSON.stringify(entry));
      assert.ok(entry.torsoPitch>45&&entry.torsoPitch<82,JSON.stringify(entry));
      assert.ok(entry.headDrop>.25&&entry.headDrop<.68,JSON.stringify(entry));
      assert.ok(entry.hipDrop>.045&&entry.hipDrop<.16,JSON.stringify(entry));
      assert.ok(entry.air[1].kneeGap>.18,JSON.stringify(entry));
      assert.ok(entry.air[1].leadFoot[2]<entry.air[1].leadKnee[2]-.08,JSON.stringify(entry));
      assert.ok(entry.air[1].trailFoot[2]>entry.air[1].trailKnee[2]+.13,JSON.stringify(entry));
      for(const pose of entry.air){
        assert.ok(Math.abs(pose.trailKnee[0]-pose.trailHip[0])<.035,JSON.stringify(entry));
        assert.ok(Math.abs(pose.trailFoot[0]-pose.trailKnee[0])<.035,JSON.stringify(entry));
      }
      assert.equal(entry.air[0].lead,entry.air[3].lead);
      const reach=Math.hypot(...entry.air[0].leadFoot.map((n,i)=>n-entry.air[3].leadFoot[i]));
      assert.ok(reach>.04,JSON.stringify(entry));
      assert.equal(entry.jump.state,'jump');
      assert.equal(entry.land.state,'land');
      assert.ok(['run','sprint','walk'].includes(entry.recovered.state));
      assert.ok(entry.recovered.activeActions<=1);
    }
    // The real Calling haven and its rig, through the real gameplay renderer.
    // Isolate the large monster/forest assets in a new WebGL process.
    }
    if(enabled('calling')){
    console.log('Smoke suite: calling');
    await fresh(3211);
    await page.evaluate(()=>{window.requestAnimationFrame=()=>0;});
    const calling=await page.evaluate(async()=>{
      assetFullPreload=true;assetQueue.limit=1;
      await assetQueue.request('old_one_vortex',0,true);
      await assetQueue.request('mc_adult',0,true);
      window.__pacingSetSeed(3211);
      start(11,false,'act3_1_calling');
      immortal=true; dread=.3; dist=GOAL-24; initTrack(GOAL-24);
      const haven=curSeg.next;
      if(!haven || haven.type!=='haven' || !haven.callingVortex)throw Error('Missing Calling finale');
      const target=haven.callingVortex;
      const model=target.model, hasPortal=!!target.portal;
      curSeg=haven;segS=haven.len*.52;curYaw=camYaw=haven.startYaw;
      py=vy=px=shake=0;camB=1;FP=false;state='skid_turn';beatT=1.1;
      update(.016);
      applyGraphicsQuality('high');
      const fx=callingVortexFrame(cam);
      if(!fx)throw Error('No vortex in the actual skid camera: '+JSON.stringify({state,segment:curSeg?.type,segS,beatT,distance:segDistFromPlayer(haven,haven.len*.72+2),camera:cam.position.toArray(),anchor:target.anchor.getWorldPosition(new THREE.Vector3()).project(cam).toArray(),registered:!!findCallingVortex(curSeg)}));
      const anchor=target.anchor.getWorldPosition(new THREE.Vector3()).project(cam);
      renderMainFrame();
      const screenshot=R.domElement.toDataURL('image/png');
      // Isolate the Ancient One in the body-only target. Compare full-opacity
      // pixels with the finished composite and world-only pixels with uScene.
      const playerVisible=P.visible;P.visible=false;
      const beforeMask=cam.layers.mask;
      renderMainFrame();
      const w=_monsterRT.width,h=_monsterRT.height;
      const final=new Uint8Array(w*h*4),body=new Uint8Array(w*h*4),world=new Uint8Array(w*h*4);
      const gl=R.getContext();
      gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,final);
      R.readRenderTargetPixels(_monsterRT,0,0,w,h,body);
      R.readRenderTargetPixels(_vortexRT,0,0,w,h,world);
      let bodyPixels=0,protectedPixels=0,bodyInVortex=0,protectedInVortex=0,changedWorld=0,unchangedOutside=0,outside=0;
      let corePixels=0,blackCorePixels=0,coreBodyPixels=0,hiddenNeckPixels=0;
      const coreInner=fx.core*.36,coreOuter=fx.core*.51;
      const delta=(a,b,i)=>Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]));
      const radius=.06+(fx.outer+fx.dread*.03-.06)*fx.amt;
      for(let y=0;y<h;y++)for(let x=0;x<w;x++){
        const i=(y*w+x)*4,r=Math.hypot(((x+.5)/w-fx.x)*cam.aspect,(y+.5)/h-fx.y);
        if(r<coreInner-.002){
          corePixels++;
          const black=Math.max(final[i],final[i+1],final[i+2])<=3;
          if(black)blackCorePixels++;
          if(body[i+3]===255){
            coreBodyPixels++;
            if(black&&Math.max(body[i],body[i+1],body[i+2])>12)hiddenNeckPixels++;
          }
        }
        // The event horizon intentionally occludes the neck; protection
        // must remain pixel-identical everywhere outside its feathered edge.
        if(r<coreOuter+.002)continue;
        if(body[i+3]===255){
          bodyPixels++;if(delta(final,body,i)<=3)protectedPixels++;
          if(r<radius*.9){bodyInVortex++;if(delta(final,body,i)<=3)protectedInVortex++;}
        }else if(body[i+3]===0){
          if(r<radius*.9&&delta(final,world,i)>8)changedWorld++;
          if(r>radius+.005){outside++;if(delta(final,world,i)<=3)unchangedOutside++;}
        }
      }
      const bodyCanvas=document.createElement('canvas');bodyCanvas.width=w;bodyCanvas.height=h;
      const ctx=bodyCanvas.getContext('2d'),img=ctx.createImageData(w,h);
      for(let y=0;y<h;y++)img.data.set(body.subarray(y*w*4,(y+1)*w*4),(h-1-y)*w*4);
      ctx.putImageData(img,0,0);
      const metrics={model,hasPortal,portalScale:target.portal?.scale.toArray(),amt:fx.amt,
        x:fx.x,y:fx.y,anchorX:(anchor.x+1)/2,anchorY:(anchor.y+1)/2,core:fx.core,outer:fx.outer,
        width:w,height:h,bodyPixels,protectedPixels,bodyInVortex,protectedInVortex,changedWorld,unchangedOutside,outside,
        corePixels,blackCorePixels,coreBodyPixels,hiddenNeckPixels,
        restored:cam.layers.mask===beforeMask&&target.body.visible&&!P.visible,
        protectUniform:_vortexPostMat.uniforms.uProtectBody.value,
        independent:vortexFx.amt===0};
      P.visible=playerVisible;
      state='cutscene';metrics.inactive=callingVortexFrame(cam)===null;
      exitToMenu();metrics.cleared=callingVortexFrame(cam)===null;
      return {metrics,screenshot,body:bodyCanvas.toDataURL('image/png')};
    });
    saveImage('calling-vortex.png',calling.screenshot);
    saveImage('calling-body-pass.png',calling.body);
    const c=calling.metrics;
    console.log('Calling vortex render:', JSON.stringify(c));
    assert.ok(c.model&&c.hasPortal&&c.portalScale.every(s=>s<.001),JSON.stringify(c));
    assert.ok(c.x>.05&&c.x<.95&&c.y>.05&&c.y<.95,JSON.stringify(c));
    assert.ok(Math.abs(c.x-c.anchorX)<1e-5&&Math.abs(c.y-c.anchorY)<1e-5);
    assert.ok(c.amt>.9&&c.protectUniform===1&&c.independent&&c.restored&&c.inactive&&c.cleared,JSON.stringify(c));
    assert.ok(c.bodyPixels>1000&&c.bodyInVortex>100&&c.changedWorld>100,JSON.stringify(c));
    assert.ok(c.protectedPixels/c.bodyPixels>.98&&c.protectedInVortex/c.bodyInVortex>.98,JSON.stringify(c));
    assert.ok(c.corePixels>100&&c.blackCorePixels/c.corePixels>.99,JSON.stringify(c));
    assert.ok(c.coreBodyPixels>100&&c.hiddenNeckPixels>100,JSON.stringify(c));
    if(c.outside>100)assert.ok(c.unchangedOutside/c.outside>.98,JSON.stringify(c));
    // Real runtime obstacle factories across every on-foot story chapter,
    // all three presets and three distance bands. No mocked collision boxes.
    // Seed browser RNG before state.js captures Math.random; not a new game API.
    }
    if(enabled('pacing')){
    console.log('Smoke suite: pacing');
    await fresh(8675309);
    const pacing=await page.evaluate(()=>{
      const modes=['story','normal','nightmare'];
      const indices=[4,5,6,7,8,10,11,12,1,2,3,13];
      const samples=[],started=performance.now();
      clearTrack();state='title';
      const baseline=trackResourceStats();
      for(const index of indices)for(const mode of modes){
        LV=index;difficultyMode=mode;GOAL=curCfg().goal;
        const cfg=curCfg();
        const windows=[0,Math.floor(GOAL*.4/TL)*TL,Math.max(0,GOAL-8*TL)];
        const result={chapter:cfg.id,mode,segments:0,encounters:0,obstacles:0,staticRows:0,reactiveRows:0,
          minClearGapSeconds:null,invalid:0,protectedIntro:0,oneLaneJumps:0,oneLaneDucks:0};
        for(let w=0;w<windows.length;w++){
          clearTrack();
          window.__pacingSetSeed(8675309+index*211+w*97);
          const profile=w===0?null:w===1?FORK_PROFILES.dense_rings:FORK_PROFILES.fast_rush;
          activeForkStretch=profile?{profile}:null;
          let parent=null;
          for(let i=0;i<8;i++){
            const start=windows[w]+i*TL;
            const count=index===4&&start>=GOAL-120?(start>=GOAL-72?1:2):3;
            dist=start;
            speed=physicalRunnerTargetSpeed(cfg,dist,GOAL,getDifficultyPreset().speedMult,profile?.speedMult||1);
            const seg=makeSeg('straight',new THREE.Vector3(0,0,-start),0,{noMesh:true,len:TL,trackStart:start,parent,lanes:count});
            if(parent)parent.next=seg;
            parent=seg;curSeg=seg;segS=0;
            const before=seg.pacingAnchor,lanes=getSegLanes(seg);
            spawnOnSeg(seg);result.segments++;
            const center=seg.pacingSpawnCenter??(start+seg.len*.5);
            const spec=runnerPacingSpec(cfg,{distance:center,score:dist,currentSpeed:speed,preset:getDifficultyPreset(),profile});
            const allowed=runnerCanSpawn({pacingAnchor:before},center,spec);
            const generated=obs.filter(o=>o.seg===seg);
            if(cfg.biome==='act3_calling'&&center<200){
              if(generated.length)result.invalid++;
              result.protectedIntro++;
            }
            if(!generated.length)continue;
            if(!allowed)result.invalid++;
            const plan=planRunnerEncounter(generated,lanes,spec);
            if(plan.removed.length||!plan.rows.length||!seg.pacingAnchor||seg.pacingAnchor===before)result.invalid++;
            result.encounters++;result.obstacles+=generated.length;
            if(before){
              const gap=(center-before.end-2)/spec.recoverySpeed;
              result.minClearGapSeconds=result.minClearGapSeconds===null?gap:Math.min(result.minClearGapSeconds,gap);
              if(gap+1e-6<spec.recoverySeconds)result.invalid++;
            }
            for(const row of plan.rows){
              if(row.reactive)result.reactiveRows++;
              else{
                result.staticRows++;
                if(!row.options.length)result.invalid++;
                if(count===1){
                  if(row.options.some(v=>v.action==='jump'))result.oneLaneJumps++;
                  if(row.options.some(v=>v.action==='duck'))result.oneLaneDucks++;
                }
              }
            }
          }
          clearTrack();
        }
        samples.push(result);
      }
      activeForkStretch=null;
      clearTrack();
      const after=trackResourceStats();
      // Drive the real jump and collision loop through the low funnel crate.
      function crossCrate(doJump){
        difficultyMode='normal';start(4,false,'ch1_alley');immortal=true;
        clearTrack();dist=1700;dread=.1;lane=0;px=pxVel=py=vy=0;slide=inv=0;
        curSeg=makeSeg('straight',new THREE.Vector3(),0,{noMesh:true,len:TL,trackStart:1700,lanes:1});
        const segment=curSeg;
        mkCrate(curSeg,12,0,true);const crate=obs.find(o=>o.seg===segment);
        speed=physicalRunnerTargetSpeed(curCfg(),dist,GOAL);
        segS=12-speed*.31;
        if(doJump)jump();
        let maxY=py,contactFrames=0,longitudinalFrames=0,groundContact=0,invalidFrames=0,invalidContactFrames=0;const invalidSamples=[];
        for(let i=0;i<45&&segS<crate.s+crate.hd+.5;i++){
          update(1/60);maxY=Math.max(maxY,py);
          const valid=[px,pxVel,py,vy,lane,segS].every(Number.isFinite);
          if(!valid){invalidFrames++;invalidSamples.push({step:i,px,pxVel,py,vy,lane,segS});}
          if(Math.abs(segDistFromPlayer(crate.seg,crate.s))<crate.hd+.35){
            longitudinalFrames++;
            if(!valid)invalidContactFrames++;
            if(Math.abs(crate.x-px)<crate.hw+.3){contactFrames++;if(py<crate.yt)groundContact++;}
          }
        }
        return {hit:!!crate.hit,crossed:curSeg===segment&&segS>crate.s+crate.hd+.35,
          maxY,contactFrames,longitudinalFrames,groundContact,invalidFrames,invalidContactFrames,invalidSamples,height:crate.yt,visualScale:crate.m.scale.y,
          state,segS,px,py,stillPresent:obs.includes(crate)};
      }
      const jumping=crossCrate(true),standing=crossCrate(false);
      lane=NaN;px=NaN;pxVel=Infinity;py=NaN;vy=Infinity;
      recoverRunnerMotion();
      const motionRecovered=[lane,px,pxVel,py,vy,segS].every(Number.isFinite)&&px===0;
      const collision={motionRecovered,jumped:jumping.crossed&&!jumping.hit,standingHit:standing.crossed&&standing.hit,
        height:jumping.height,visualScale:jumping.visualScale,maxY:jumping.maxY,jumping,standing};
      exitToMenu();
      return {samples,baseline,after,collision,generationMs:Math.round(performance.now()-started)};
    });
    fs.writeFileSync(path.join(evidenceDir,'runner-pacing-matrix.json'),JSON.stringify(pacing,null,2)+'\n');
    const matrix=pacing.samples;
    console.log('Runtime pacing matrix:', JSON.stringify(matrix.map(s=>({chapter:s.chapter,mode:s.mode,encounters:s.encounters,obstacles:s.obstacles,invalid:s.invalid,minClearGapSeconds:s.minClearGapSeconds}))));
    console.log('Runtime funnel collision:',JSON.stringify(pacing.collision),'resources:',JSON.stringify({before:pacing.baseline,after:pacing.after,generationMs:pacing.generationMs}));
    assert.equal(matrix.length,36);
    assert.equal(matrix.reduce((sum,s)=>sum+s.segments,0),864);
    for(const sample of matrix){
      assert.equal(sample.invalid,0,JSON.stringify(sample));
      assert.ok(sample.encounters>0&&sample.obstacles>=sample.encounters,JSON.stringify(sample));
    }
    assert.equal(pacing.baseline.roots,pacing.after.roots);
    assert.equal(pacing.baseline.disposableResources,pacing.after.disposableResources);
    assert.ok(pacing.collision.motionRecovered&&pacing.collision.jumped&&pacing.collision.standingHit&&pacing.collision.height<1.2&&pacing.collision.visualScale===.72&&pacing.collision.jumping.longitudinalFrames>0&&pacing.collision.jumping.contactFrames===pacing.collision.jumping.longitudinalFrames&&pacing.collision.jumping.groundContact===0&&pacing.collision.standing.groundContact>0&&pacing.collision.jumping.invalidFrames===0&&pacing.collision.standing.invalidFrames===0&&pacing.collision.jumping.invalidContactFrames===0&&pacing.collision.standing.invalidContactFrames===0,JSON.stringify(pacing.collision));
    }
    await page.waitForTimeout(350);
    assert.deepEqual(errors, []);
  } finally {
    if (browser) await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
})().catch(error => { console.error(error); process.exitCode = 1; });

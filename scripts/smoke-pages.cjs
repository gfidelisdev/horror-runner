// Full-build startup check with the same pinned Three.js version as index.html.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

(async () => {
  const root = path.resolve(__dirname, '../dist');
  const rigs = require('./inspect-rigs.cjs').inspectRigs(root);
  console.log('Rig contracts:', JSON.stringify(rigs));
  const threeRoot = path.resolve(path.dirname(require.resolve('three')), '..');
  const mime = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css',
    '.json': 'application/json', '.glb': 'model/gltf-binary', '.png': 'image/png', '.jpg': 'image/jpeg' };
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
    browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'] });
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    // No CDN availability dependency in CI; serve byte-equivalent pinned Three scripts.
    await page.route(/^https:\/\/(cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net)\//, async route => {
      const p = new URL(route.request().url()).pathname;
      const file = p.includes('/three.min.js') ? 'build/three.min.js' : p.slice(p.indexOf('/examples/') + 1);
      await route.fulfill({ path: path.join(threeRoot, file), contentType: 'application/javascript' });
    });
    await page.goto('http://127.0.0.1:' + server.address().port + '/', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => document.documentElement.dataset.gameReady, null, { timeout: 90000 });
    const readiness = await page.evaluate(() => ({
      ready: document.documentElement.dataset.gameReady,
      detail: document.getElementById('bootDetail').textContent
    }));
    assert.equal(readiness.ready, 'true', readiness.detail + '\n' + errors.join('\n'));
    assert.equal(await page.locator('#customWrap').count(), 0);
    const startup = await page.evaluate(() => assetLoadingStats());
    assert.equal(startup.catalog, 80);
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
    const alley=await page.evaluate(()=>{
      start(4,false,'ch1_alley');
      immortal=true;dread=.1;dist=1799;
      resetHorrorDirector();update(.016);
      const early={fog:scene.fog.density,hemi:hemi.intensity,bg:scene.background.getHex()};
      initTrack(1670);
      const stages=[];let seg=curSeg;
      while(seg){
        stages.push({special:seg.special,lanes:seg.lanes,trackStart:seg.trackStart,
          wallMeshes:seg.group.children.filter(o=>o.name==='alley-funnel-wall').length});
        if(seg.type==='haven')break;seg=seg.next;
      }
      let target=curSeg;
      while(target.next&&target.special!=='alley_funnel_1')target=target.next;
      curSeg=target;segS=4;dread=.1;dist=1799;
      // Advance deterministic presentation to the funnel without skipping its geometry.
      for(let i=0;i<100;i++)horrorDirector.update(.1,{chapter:'ch1_alley',dread:.1,distance:1799,pathDistance:target.trackStart,goal:GOAL,funnel:true});
      update(.016);
      const late={fog:scene.fog.density,hemi:hemi.intensity,bg:scene.background.getHex(),atmosphere:horrorDirectorStats().atmosphere};
      immortal=false;exitToMenu();
      return {stages,early,late};
    });
    console.log('Alley finale and presentation:',JSON.stringify(alley));
    const funnelStages=alley.stages.filter(s=>s.special);
    assert.ok(funnelStages.some(s=>s.special==='alley_funnel_2'&&s.lanes===2&&s.wallMeshes===2));
    assert.ok(funnelStages.some(s=>s.special==='alley_funnel_1'&&s.lanes===1&&s.wallMeshes===2));
    assert.equal(funnelStages.at(-1).special,'alley_deadend');
    assert.ok(alley.late.fog>alley.early.fog&&alley.late.hemi<alley.early.hemi*.75&&alley.late.bg!==alley.early.bg,JSON.stringify(alley));
    const actors = await page.evaluate(async () => {
      const keys = ['mc_boy','mc_adult','mc_hat','mc_straitjacket','old_one_vortex'];
      const loads = await Promise.all(keys.map(k=>assetQueue.request(k,0,true)));
      const before = actorAnimationStats();
      const results = [];
      const oldFP = FP;
      FP = false;
      state = 'play';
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
        const duckKnees=[];
        for(let i=0;i<32;i++){
          animatePlayerFrame(.016,1,{py:0,vy:0,speed:12,stumble:0});
          duckKnees.push(point('LeftLeg')[2]-point('RightLeg')[2]);
        }
        const duck=actor.stats();
        const continuity=actor.target===gait && gait.getEffectiveTimeScale()>0;
        actor.pose.restoreClean();
        const uprightHead=point('Head');
        const beforeLegs=['LeftFoot','RightFoot'].map(point);
        const beforeHip=point('Hips');
        applyRunningDuckPose(1);
        const lowHead=point('Head');
        const afterLegs=['LeftFoot','RightFoot'].map(point);
        const afterHip=point('Hips');
        const duckMotion=Math.max(...duckKnees)-Math.min(...duckKnees);
        const legChange=Math.max(...beforeLegs.map((p,i)=>compare(p,afterLegs[i])));
        const headDrop=uprightHead[1]-lowHead[1], hipDrop=beforeHip[1]-afterHip[1];
        // Actual 3D joint geometry, not merely the animation-state label.
        const oldPhase=phase; phase=NaN;
        const air=[];
        for (const [height,velocity] of [[.70,6.3],[1.50,3.3],[1.5,0],[.68,-6.5]]) {
          for (let i=0;i<7;i++) animatePlayerFrame(.016,0,{py:height,vy:velocity,speed:12,stumble:0});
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
        results.push({form,run,duck,continuity,duckMotion,legChange,headDrop,hipDrop,air,jump,land,recovered:actor.stats(),finite,atRest,atRun,invalidJump,motion:{phase,t,speed,pxVel,stumbleT}});
      }
      FP = oldFP;
      exitToMenu();
      return {loads,before,results};
    });
    console.log('Actor animation smoke:', JSON.stringify(actors));
    assert.deepEqual(actors.loads, ['ready','ready','ready','ready','ready']);
    assert.ok(actors.before.pursuer.bones > 0);
    for (const entry of actors.results) {
      assert.equal(entry.missing,undefined,JSON.stringify(entry));
      assert.ok(entry.run.bones>0 && entry.finite,JSON.stringify(entry));
      assert.equal(entry.atRest.length,0,JSON.stringify(entry));
      assert.equal(entry.atRun.length,0,JSON.stringify(entry));
      assert.equal(entry.recovered.invalidSamples,0,JSON.stringify(entry));
      assert.equal(entry.duck.state,'duck');
      assert.ok(entry.continuity,JSON.stringify(entry));
      assert.ok(entry.duckMotion>.035,JSON.stringify(entry));
      assert.ok(entry.legChange<.06,JSON.stringify(entry));
      assert.ok(entry.headDrop>.35,JSON.stringify(entry));
      assert.ok(entry.hipDrop>.05,JSON.stringify(entry));
      assert.ok(entry.air[1].kneeGap>.12,JSON.stringify(entry));
      assert.ok(entry.air[1].leadFoot[2]<entry.air[1].leadKnee[2]-.12,JSON.stringify(entry));
      assert.ok(Math.abs(entry.air[1].trailKnee[0]-entry.air[1].trailHip[0])>.12,JSON.stringify(entry));
      assert.equal(entry.air[0].lead,entry.air[3].lead);
      const reach=Math.hypot(...entry.air[0].leadFoot.map((n,i)=>n-entry.air[3].leadFoot[i]));
      assert.ok(reach>.04,JSON.stringify(entry));
      assert.equal(entry.jump.state,'jump');
      assert.equal(entry.land.state,'land');
      assert.ok(['run','sprint','walk'].includes(entry.recovered.state));
      assert.ok(entry.recovered.activeActions<=1);
    }
    await page.waitForTimeout(350);
    assert.deepEqual(errors, []);
  } finally {
    if (browser) await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
})().catch(error => { console.error(error); process.exitCode = 1; });

const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const read = name => fs.readFileSync(path.join(__dirname,'..',name),'utf8');
const plain = v => JSON.parse(JSON.stringify(v));
const flush = () => new Promise(resolve => setImmediate(resolve));

function assetsContext() {
  const ctx = vm.createContext({ console });
  vm.runInContext(read('src/config.js') + '\n' + read('src/assets.js'), ctx);
  return {ctx, run: code => vm.runInContext(code,ctx)};
}

test('title is a small pack; every built-in level requests valid catalog keys', () => {
  const {run} = assetsContext();
  const plans = plain(run('LVC.map(cfg => ({biome:cfg.biome, ...levelAssetPlan(cfg)}))'));
  const title = plain(run('titleAssetKeys()'));
  const known = new Set(plain(run('Object.keys(ASSET_DEFS)')));
  assert.ok(title.length <= 11 && title.length < known.size);
  assert.ok(title.includes('mc_hat') && title.includes('old_one_vortex'));
  for (const p of plans) {
    assert.ok(p.essential.length > 0, p.biome);
    assert.ok(p.keys.length < known.size, p.biome);
    assert.equal(new Set(p.keys).size, p.keys.length);
    assert.ok(p.keys.every(k => known.has(k)));
    assert.ok(p.essential.every(k => p.keys.includes(k)));
  }
  assert.ok(plans.find(p=>p.biome==='act3_calling').essential.includes('old_one_vortex'));
  const fall = plans.find(p => p.biome === 'dream_freefall');
  for (const k of ['mc_boy','old_one_vortex','school_lockers','school_bus','surgeon','delinquent_teen'])
    assert.ok(fall.keys.includes(k), k);
  assert.ok(plans.find(p => p.biome === 'courtyard').keys.includes('tree_eucalyptus'));
  assert.ok(!title.includes('tree_eucalyptus'));
  assert.ok(!plans.find(p => p.biome === 'woods').keys.includes('tree_eucalyptus'));
});

test('queue bounds active loaders, deduplicates, cancels stale queued packs and prioritizes current level', async () => {
  const {ctx,run} = assetsContext();
  const calls = [], pending = new Map();
  ctx.load = key => { calls.push(key); return new Promise((resolve,reject) => pending.set(key,{resolve,reject})); };
  run("globalThis.q = new PrioritizedAssetQueue(load, 2); globalThis.first = q.focus(['a','b','c'], ['future']);");
  assert.equal(run("q.request('a') === q.request('a')"),true);
  await flush();
  assert.deepEqual(calls,['a','b']);
  assert.equal(run('q.stats().active'),2);
  run("globalThis.next = q.focus(['new'], ['later']);");
  assert.equal(run("q.entries.has('c') || q.entries.has('future')"),false);
  pending.get('a').resolve(true);
  await flush();
  assert.deepEqual(calls,['a','b','new']);
  pending.get('b').reject(Error('broken'));
  await flush();
  assert.deepEqual(calls,['a','b','new','later']);
  pending.get('new').resolve(true);
  pending.get('later').resolve(true);
  await flush();
  assert.deepEqual(plain(await ctx.first),['ready','failed','cancelled']);
  assert.deepEqual(plain(await ctx.next),['ready']);
  const stats = plain(run('q.stats()'));
  assert.deepEqual(stats,{queued:0,loading:0,ready:3,failed:1,active:0,peakActive:2,limit:2});
  assert.equal(await run("q.request('new')"),'ready');
  assert.equal(calls.length,4);
});

test('focused packs keep explicitly requested local assets', async () => {
  const {ctx,run}=assetsContext();
  const calls=[];
  ctx.load = k => { calls.push(k); return Promise.resolve(true); };
  run("globalThis.q=new PrioritizedAssetQueue(load,1); q.request('custom',2,true); q.focus(['current'], ['next']);");
  await flush();
  assert.deepEqual(calls,['current','next','custom']);
});

test('freefall accepts consecutive distinct obstacles, resets inversion, and counts each only once', () => {
  const source=read('src/freefall.js');
  const config=source.match(/const FF_INVERT_CONFIG = \{[\s\S]*?\};/)[0];
  const helpers=source.slice(source.indexOf('function intersectsFFContactBand'),source.indexOf('function initFreefall'));
  const impacts=[];
  const ctx=vm.createContext({ FF:{hitCount:0,invertT:0},dread:.85,immortal:false,
    reduceFlashes:false,screenShakeEnabled:true,reduceMotion:false,flash:0,shake:0,
    rnd:()=>.6,thump:()=>{},playFFHitSfx:()=>impacts.push('hit'),playFFInvertImpact:()=>{} });
  vm.runInContext(config+'\n'+helpers,ctx);
  const run=code=>vm.runInContext(code,ctx);
  assert.equal(run('intersectsFFContactBand(-3,3)'),true);
  assert.equal(run('intersectsFFContactBand(-4,-2)'),false);
  assert.equal(run('intersectsFFContactBand(2,4)'),false);
  run("globalThis.a={hit:false}; globalThis.b={hit:false}; registerFFImpact(a); FF.invertT=.2; registerFFImpact(b); registerFFImpact(a)");
  assert.equal(ctx.FF.hitCount,2);
  assert.equal(ctx.FF.invertT,run('FF_INVERT_CONFIG.INVERT_DURATION'));
  assert.equal(ctx.dread,.95);
  assert.deepEqual(impacts,['hit','hit']);
  assert.doesNotMatch(source,/hitGrace|INVULN_DURATION/);
  assert.match(source,/intersectsFFContactBand\(previousY, o\.mesh\.position\.y\)/);
});

function performanceContext() {
  const changes=[];
  let dpr=2;
  const ctx=vm.createContext({
    R:{getPixelRatio:()=>dpr,setPixelRatio:n=>{dpr=n;changes.push(n)},domElement:{width:800,height:600},info:{render:{calls:8,triangles:90}}},
    devicePixelRatio:2,document:{hidden:false},state:'play',paused:false,immortal:false,
    location:{search:''},$:()=>null,assetLoadingStats:()=>({ready:1}),trackResourceStats:()=>({roots:1})
  });
  vm.runInContext(read('src/game/performance.js'),ctx);
  return {ctx,run:code=>vm.runInContext(code,ctx),changes};
}
test('auto quality downshifts after sustained slow frames, recovers only after sustained fast frames', () => {
  const {run,changes}=performanceContext();
  run("applyGraphicsQuality('auto'); for(let i=0;i<29;i++) recordFramePerformance(100)");
  assert.equal(run('adaptiveGraphics.effective'),'high');
  run('recordFramePerformance(100)');
  assert.equal(run('adaptiveGraphics.effective'),'low');
  assert.equal(run('performanceStats().fps'),10);
  assert.equal(run('performanceStats().postScale'),.65);
  run('for(let i=0;i<450;i++) recordFramePerformance(16)');
  assert.equal(run('adaptiveGraphics.effective'),'low');
  run('for(let i=0;i<70;i++) recordFramePerformance(16)');
  assert.equal(run('adaptiveGraphics.effective'),'high');
  assert.deepEqual(changes,[1,2]);
  assert.equal(run('performanceStats().p95Ms'),16);
});
test('manual graphics preferences override adaptation; pause and background cannot accumulate slow time', () => {
  const {run,changes}=performanceContext();
  run("applyGraphicsQuality('high'); for(let i=0;i<50;i++) recordFramePerformance(100)");
  assert.equal(run('adaptiveGraphics.effective'),'high');
  run("applyGraphicsQuality('auto'); for(let i=0;i<20;i++) recordFramePerformance(100); paused=true; for(let i=0;i<40;i++) recordFramePerformance(100); paused=false; for(let i=0;i<20;i++) recordFramePerformance(100)");
  assert.equal(run('adaptiveGraphics.effective'),'high');
  run('document.hidden=true; for(let i=0;i<40;i++) recordFramePerformance(100); document.hidden=false; for(let i=0;i<20;i++) recordFramePerformance(100)');
  assert.equal(run('adaptiveGraphics.effective'),'high');
  run("applyGraphicsQuality('low'); for(let i=0;i<1000;i++) recordFramePerformance(16)");
  assert.equal(run('adaptiveGraphics.effective'),'low');
  assert.deepEqual(changes,[1]);
});

test('retirement releases lazy bone textures on private rigs only, including late upgrades',()=>{
  const ctx=vm.createContext({});
  vm.runInContext(read('src/game/resources.js')+'\n'+read('src/assets.js'),ctx);
  const run=code=>vm.runInContext(code,ctx);
  run(`
    let releases=0;
    const scene={}, THREE={SkeletonUtils:{}};
    const node=()=>({isSkinnedMesh:true,skeleton:{dispose(){releases++;}}});
    const shared=node();
    const meshRoot=mesh=>({userData:{},traverse(fn){fn(mesh);}});
    ASSETS.demo={clone:()=>meshRoot(shared)};
    const roots=[cloneAsset('demo')];
    const group={traverse(fn){roots.forEach(root=>root.traverse(fn))}};
    ownTrackRoot(group);
    THREE.SkeletonUtils.clone=()=>meshRoot(node());
    roots.push(cloneAsset('demo'));
    const survivor=cloneAsset('demo');
    releaseTrackRoot(group);
    releaseTrackRoot(group);
  `);
  assert.equal(run('releases'),1);
});

const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { buildPages } = require('../scripts/build-pages.cjs');
const root = path.resolve(__dirname, '..');
const read = name => fs.readFileSync(path.join(root, name), 'utf8');
const plain = x => JSON.parse(JSON.stringify(x));

function storyContext(saved = []) {
  const storage = new Map([['oldone-progress', JSON.stringify(saved)]]);
  const context = vm.createContext({
    THREE: { Color: class {} },
    localStorage: { getItem: k => storage.get(k), setItem: (k, v) => storage.set(k, v) },
    document: { activeElement: null },
    LV: 0, curSeg: null, state: 'title', checkpointsEnabled: true, GOAL: 100,
    $: () => ({ style: {}, classList: { add() {}, remove() {}, toggle() {} }, textContent: '' }),
    audio() {}, syncHudVisibility() {}, setTimeout() {}
  });
  vm.runInContext(read('src/game/flow.js'), context);
  vm.runInContext(`
    LVC = Array.from({ length: 18 }, (_, i) => ({ id: 'test' + i, next: null }));
    applyLevel = n => { LV = n; };
    beginSirensOpening = () => { state='sirens_intro'; };
    reset = d => { resetDistance = d || 0; };
    hideGameOverScreen = () => {};
    playCutscene = (id, callback) => { callback(); };
    syncStoryProgressUI = () => {};
    syncHudVisibility = () => {};
    resetDistance = 0;
    `, context);
  return { run: code => vm.runInContext(code, context), storage };
}

test('Act IV stores canonical IDs and advances through all five phases', () => {
  const c = storyContext();
  c.run("STORY_ORDER.slice(0, 10).forEach(ch => markChapterCompleted(ch.id))");
  for (const [phase, id] of [[1,'act4_1_ward'],[2,'act4_2_twisted'],[3,'act4_3_courtyard'],[4,'act4_4_shore'],[5,'act4_finale']]) {
    assert.equal(c.run('getNextStoryChapter().id'), id);
    c.run('startAct4(' + phase + '); completeActiveStoryChapter();');
    assert.ok(plain(c.run('getStoryProgress()')).includes(id));
  }
  assert.equal(plain(c.run('getStoryProgress()')).length, 15);
});

test('retry keeps narrative ID and checkpoint; classic run never inherits them', () => {
  const c = storyContext(['ward']);
  c.run('startAct4(1); _checkpointLv = 1; _checkpointDist = 70; retryRun(1, true)');
  assert.equal(c.run('activeStoryChapterId'), 'act4_1_ward');
  assert.equal(c.run('resetDistance'), 70);
  c.run('start(1, true); completeActiveStoryChapter()');
  assert.equal(c.run('activeStoryChapterId'), null);
  assert.equal(c.run('resetDistance'), 0);
  assert.deepEqual(plain(c.run('getStoryProgress()')), ['ward']);
  c.run('startAct4(1); completeActiveStoryChapter()');
  assert.deepEqual(plain(c.run('getStoryProgress()')), ['ward', 'act4_1_ward']);
});

test('freefall completion is recorded and invalid/duplicate IDs cannot corrupt progress', () => {
  const c = storyContext();
  c.run("LVC[14].id = 'act2_0_freefall'; startAct2(0); completeActiveStoryChapter(); markChapterCompleted('act2_0_freefall'); markChapterCompleted('ward')");
  assert.deepEqual(plain(c.run('getStoryProgress()')), ['act2_0_freefall']);
});

function freefallVideoContext(preview = false) {
  const c = storyContext();
  const source = read('src/freefall.js');
  // Execute the real entry point and completion callback alongside the real video player.
  c.run(source.slice(source.indexOf('function enterBedCutscene()'), source.indexOf('function updateFFBedCutscene(')));
  c.run(source.slice(source.indexOf('function finishFreefallBedCutscene()'), source.indexOf('// Free-fall furniture palette')));
  c.run(`
    var ffVideo = { readyState: 4, pause() {}, load() {}, play() { return Promise.resolve(); },
      removeAttribute(name) { delete this[name]; } };
    var ffOverlay = { classList: { add() {}, remove() {} }, setAttribute() {} };
    var ffSkip = {};
    var ffTimers = new Map(), ffTimerId = 0, ffCleanupCount = 0;
    var ffHandlers = {};
    window = {
      addEventListener(name, handler) { ffHandlers[name] = handler; },
      removeEventListener(name) { delete ffHandlers[name]; }
    };
    performance = { now: () => 1000 };
    setTimeout = fn => { ffTimers.set(++ffTimerId, fn); return ffTimerId; };
    clearTimeout = id => ffTimers.delete(id);
    console = { warn() {} };
    $ = id => ({ videoCutsceneOv: ffOverlay, cutsceneVid: ffVideo, vidSkipBtn: ffSkip }[id] || null);
    cleanupFreefall = () => { ffCleanupCount++; };
    LVC[14].id = 'act2_0_freefall';
    LVC[7].id = 'act2_1_jacob';
    startAct2(0);
    if (${preview}) prepareStoryRun(null);
    muted = true;
  `);
  return c;
}

for (const [label, action] of [
  ['natural end', 'ffVideo.onended()'],
  ['skip button', 'ffSkip.onclick({ preventDefault() {}, stopPropagation() {} })'],
  ['media error', 'ffVideo.onerror()'],
  ['load timeout', 'ffVideo.readyState = 1; [...ffTimers.values()][0]()']
]) test('freefall video preserves chapter progression on ' + label, () => {
  const c = freefallVideoContext();
  c.run('enterBedCutscene(); var ffStaleEnd = ffVideo.onended;');
  assert.equal(c.run('state'), 'video_cutscene');
  assert.equal(c.run('ffVideo.src'), 'assets/videos/freefall-hospital.mp4');
  assert.equal(c.run('ffVideo.muted'), true);
  assert.equal(c.run('ffCleanupCount'), 1);
  assert.deepEqual(plain(c.run('getStoryProgress()')), []);
  c.run(action);
  // A late duplicate browser event must not run the transition again.
  c.run('ffStaleEnd()');
  assert.deepEqual(plain(c.run('getStoryProgress()')), ['act2_0_freefall']);
  assert.equal(c.run('LV'), 7);
  assert.equal(c.run('activeStoryChapterId'), 'act2_1_jacob');
  assert.equal(c.run('state'), 'play');
  assert.equal(c.run('ffCleanupCount'), 1);
});

test('canceling the freefall video does not complete the chapter', () => {
  const c = freefallVideoContext();
  c.run('enterBedCutscene(); var ffStaleEnd = ffVideo.onended; stopVideoCutscene(false); ffStaleEnd();');
  assert.deepEqual(plain(c.run('getStoryProgress()')), []);
  assert.equal(c.run('LV'), 14);
});

test('F9 freefall preview uses the same video without recording freefall progress', () => {
  const c = freefallVideoContext(true);
  assert.match(read('src/debug.js'), /kind === 'ff_bed'[\s\S]*?enterBedCutscene\(\)/);
  c.run('enterBedCutscene(); ffVideo.onended();');
  assert.deepEqual(plain(c.run('getStoryProgress()')), []);
  assert.equal(c.run('LV'), 7);
});

test('freefall cinematic asset is present', () => {
  assert.ok(fs.statSync(path.join(root, 'assets/videos/freefall-hospital.mp4')).size > 0);
});

function touchContext() {
  const handlers = {};
  const actions = [];
  const c = vm.createContext({
    addEventListener: (name, handler) => { handlers[name] = handler; },
    state: 'play', paused: false, LV: 0, cfg: {}, curCfg: () => c.cfg,
    getActiveMods: () => c.mods || {}, keysDown: {}, touchSens: 1,
    jump: () => actions.push('jump'), duck: () => actions.push('duck'), dodge: d => actions.push(d),
    px: 0, py: 3, FF: { subPhase: 'swim', uwX: 0, uwZ: 0, vx: 0, vz: 0, surfSwimYaw: 0, swimKickT: 0, air: 1 }
  });
  const source = read('src/game/input.js');
  vm.runInContext(source.slice(source.indexOf('let touchGesture = null;'), source.indexOf('function resize()')), c);
  const event = (type, id, x, y, control = false) => {
    const touches = [{ identifier: id, clientX: x, clientY: y }];
    handlers[type]({ target: { closest: () => control }, touches, changedTouches: touches });
  };
  return { c, actions, event };
}
test('swipes use original position even after touchmove; taps and vertical swipes work', () => {
  const { event: e, actions, c } = touchContext();
  e('touchstart', 1, 10, 10); e('touchmove', 1, 165, 10); e('touchend', 1, 165, 10);
  e('touchstart', 2, 10, 10); e('touchend', 2, 10, 10);
  e('touchstart', 3, 10, 10); e('touchmove', 3, 10, 90); e('touchend', 3, 10, 90);
  c.mods = { invertLR: true, invertUD: true };
  e('touchstart', 4, 10, 10); e('touchend', 4, 90, 10);
  e('touchstart', 5, 10, 90); e('touchend', 5, 10, 10);
  assert.deepEqual(actions, [1, 'jump', 'duck', -1, 'duck']);
});

test('touch cancel, unrelated fingers, UI and pause cannot trigger actions', () => {
  const { event: e, actions, c } = touchContext();
  e('touchstart', 1, 0, 0); e('touchend', 2, 80, 0); e('touchcancel', 1, 0, 0); e('touchend', 1, 80, 0);
  e('touchstart', 3, 0, 0, true); e('touchend', 3, 80, 0);
  e('touchstart', 4, 0, 0); c.paused = true; e('touchend', 4, 80, 0);
  assert.deepEqual(actions, []);
});

test('continuous flight uses incremental deltas and canceled swimming releases input', () => {
  const { event: e, c, actions } = touchContext();
  c.cfg = { flight: true };
  e('touchstart', 1, 0, 0); e('touchmove', 1, 20, 10); e('touchmove', 1, 40, 20); e('touchend', 1, 40, 20);
  assert.ok(Math.abs(c.px - 1.12) < 1e-8);
  assert.ok(Math.abs(c.py - 2.44) < 1e-8);
  c.cfg = { freefall: true };
  e('touchstart', 2, 0, 0); assert.equal(vm.runInContext('isFreefallSwimTouchHeld()', c), true);
  e('touchcancel', 2, 0, 0); assert.equal(vm.runInContext('isFreefallSwimTouchHeld()', c), false);
  assert.deepEqual(actions, []);
});

test('Free Fall accepts a downward swipe to right the character only after an impact', () => {
  const {event:e,c}=touchContext();
  c.cfg={freefall:true};c.FF.subPhase='fall';
  e('touchstart',1,45,12);e('touchmove',1,45,80);e('touchend',1,45,80);
  assert.ok(c.FF.vz>0 && !c.FF.recoverQueued);
  c.FF.flipped=true;
  e('touchstart',2,0,0);e('touchmove',2,140,58);e('touchend',2,140,58);
  assert.ok(!c.FF.recoverQueued);
  e('touchstart',3,5,1);e('touchmove',3,9,67);
  assert.equal(c.FF.recoverQueued,true);
});

function surfaceSwimContext() {
  const fixture = touchContext();
  const { c } = fixture;
  const source = read('src/freefall.js');
  vm.runInContext(source.slice(source.indexOf('function ffSwimForwardHeld()'), source.indexOf('function updateFFUnderwater(')), c);
  c.cfg = { freefall: true };
  return { ...fixture, run: code => vm.runInContext(code, c) };
}

test('holding a touch across freefall phases swims up and toward the island without lifting the finger', () => {
  const { event: e, c, run } = surfaceSwimContext();
  c.FF.subPhase = 'fall';
  e('touchstart', 1, 50, 70);
  assert.equal(run('ffSwimForwardHeld()'), false);
  c.FF.subPhase = 'sink';
  assert.equal(run('ffSwimForwardHeld()'), false);
  c.FF.subPhase = 'swim';
  assert.equal(run('ffSwimForwardHeld()'), true);
  c.FF.subPhase = 'surface_swim';
  assert.equal(run('ffSwimForwardHeld()'), true);
  run('stepFFSurfaceSwim(1)');
  assert.ok(Math.abs(c.FF.uwZ + 2.15 * 1.15) < 1e-9);
  assert.equal(c.FF.uwX, 0);
  e('touchmove', 1, 90, 70);
  assert.ok(Math.abs(c.FF.surfSwimYaw + 40 * .006) < 1e-9);
  run('stepFFSurfaceSwim(1)');
  assert.ok(c.FF.uwX > 0);
  c.FF.subPhase = 'surface_vortex';
  assert.equal(run('ffSwimForwardHeld()'), true);
  e('touchend', 1, 90, 70);
  const x = c.FF.uwX, z = c.FF.uwZ;
  c.FF.subPhase = 'surface_swim';
  run('stepFFSurfaceSwim(1)');
  assert.equal(c.FF.uwX, x);
  assert.equal(c.FF.uwZ, z);
  assert.equal(run('ffSwimForwardHeld()'), false);
});

test('surface swim hold respects controls, pause, level changes, blur and physical keyboard input', () => {
  const { event: e, c, run } = surfaceSwimContext();
  c.FF.subPhase = 'surface_swim';
  e('touchstart', 1, 0, 0, true);
  assert.equal(run('ffSwimForwardHeld()'), false);
  e('touchstart', 2, 0, 0);
  e('touchend', 99, 0, 0);
  assert.equal(run('ffSwimForwardHeld()'), true);
  c.paused = true;
  assert.equal(run('ffSwimForwardHeld()'), false);
  c.paused = false;
  c.LV++;
  assert.equal(run('ffSwimForwardHeld()'), false);
  run('clearTouchGesture()');
  e('touchstart', 3, 0, 0);
  c.keysDown[' '] = true;
  e('touchcancel', 3, 0, 0);
  // Releasing touch must not release a separately held keyboard/gamepad key.
  assert.equal(c.keysDown[' '], true);
  assert.equal(run('ffSwimForwardHeld()'), true);
  c.keysDown[' '] = false;
  assert.equal(run('ffSwimForwardHeld()'), false);
  e('touchstart', 4, 0, 0);
  assert.equal(run('ffSwimForwardHeld()'), true);
  e('blur', 4, 0, 0);
  assert.equal(run('ffSwimForwardHeld()'), false);
});

test('keyboard surface swimming is also 15 percent faster; idle position remains unchanged', () => {
  const { c, run } = surfaceSwimContext();
  c.FF.subPhase = 'surface_swim';
  run('stepFFSurfaceSwim(1)');
  assert.equal(c.FF.uwZ, 0);
  c.keysDown.w = true;
  run('stepFFSurfaceSwim(1)');
  assert.ok(Math.abs(c.FF.uwZ + 2.15 * 1.15) < 1e-9);
  c.keysDown.w = false;
  c.keysDown.s = true;
  run('stepFFSurfaceSwim(1)');
  assert.ok(Math.abs(c.FF.uwZ) < 1e-9);
  c.keysDown.s = false;
  c.keysDown.d = true;
  run('stepFFSurfaceSwim(1)');
  assert.ok(Math.abs(Math.hypot(c.FF.uwX, c.FF.uwZ) - 1.45 * 1.15) < 1e-9);
});

async function boot(failure) {
  const nodes = Object.fromEntries(['bootOv','bootTitle','bootDetail','bootRetry','ov'].map(id => [id, {}]));
  nodes['game-script-manifest'] = { textContent: JSON.stringify([{src:'one.js'},{src:'two.js'},{src:'three.js'}]) };
  const loaded = [], handlers = new Set(), html = { dataset: {} };
  const logs = [];
  let initialized = 0;
  const context = {
    document: { getElementById: id => nodes[id], documentElement: html, createElement: () => ({}),
      head: { appendChild: script => { loaded.push(script.src); queueMicrotask(() => {
        if (failure === 'network' && script.src === 'two.js') script.onerror();
        else if (failure === 'runtime' && script.src === 'two.js') {
          for (const f of handlers) f({ message: 'ReferenceError' });
          if (script.onload) script.onload();
        } else script.onload();
      }); } } },
    window: { addEventListener: (_, f) => handlers.add(f), removeEventListener: (_, f) => handlers.delete(f) },
    localStorage: { getItem: () => 'pt-BR' },
    setTimeout, clearTimeout, console: { error: (...args) => logs.push(args) },
    initializeGame: () => { initialized++; if (failure === 'init') throw Error('WebGL'); }
  };
  vm.runInNewContext(read('src/bootstrap.js'), context);
  await new Promise(resolve => setImmediate(resolve));
  return { nodes, loaded, html, logs, initialized };
}
test('bootstrap loads sequentially and enables menu only after initialization', async () => {
  const b = await boot();
  assert.deepEqual(b.loaded, ['one.js','two.js','three.js']);
  assert.equal(b.initialized, 1); assert.equal(b.html.dataset.gameReady, 'true');
  assert.equal(b.nodes.ov.inert, false); assert.equal(b.nodes.bootOv.hidden, true);
});
for (const failure of ['network','runtime','init']) test('bootstrap exposes failure: ' + failure, async () => {
  const b = await boot(failure);
  assert.equal(b.html.dataset.gameReady, 'false'); assert.equal(b.nodes.ov.inert, true);
  assert.equal(b.nodes.bootRetry.hidden, false); assert.equal(b.logs.length, 1);
  assert.equal(b.initialized, failure === 'init' ? 1 : 0);
  if (failure !== 'init') assert.deepEqual(b.loaded, ['one.js','two.js']);
});

test('asset loader waits for explicit startup and is idempotent', async () => {
  let calls = 0, tracks = 0;
  const c = vm.createContext({ THREE: { GLTFLoader: class { load(url, ok, progress, fail) { calls++; fail('missing'); fail('duplicate'); } } },
    ASSET_DEFS: { test: ['missing', 1, 1] }, window: {}, state: 'title',
    initTrack: () => tracks++, console: { warn() {} }, setTimeout, clearTimeout });
  vm.runInContext(read('src/assets.js'), c);
  assert.equal(calls, 0);
  await vm.runInContext('Promise.all([startAssetLoading({all:true}), startAssetLoading({all:true})])', c);
  assert.equal(calls, 1); assert.equal(tracks, 1);
});

test('Pages build has no development scripts/links and all local manifest scripts exist', () => {
  const fixture = fs.mkdtempSync(path.join(os.tmpdir(), 'oldone-pages-'));
  try {
    for (const name of ['index.html','styles','src']) fs.cpSync(path.join(root, name), path.join(fixture, name), {recursive:true});
    fs.writeFileSync(path.join(fixture,'assets-data.js'),'// fixture');
    fs.mkdirSync(path.join(fixture,'assets/maps'), {recursive:true});
    const modelPaths = vm.runInNewContext(read('src/config.js') + '\nObject.values(ASSET_DEFS).map(d => d[0])');
    for (const name of modelPaths) {
      const file = path.join(fixture, name);
      fs.mkdirSync(path.dirname(file), {recursive:true});
      fs.writeFileSync(file,'fixture');
    }
    const out = path.join(fixture,'dist');
    buildPages(fixture, out);
    const html = fs.readFileSync(path.join(out,'index.html'),'utf8');
    const entries = JSON.parse(html.match(/id="game-script-manifest">([\s\S]*?)<\/script>/)[1]);
    assert.ok(entries.every(e => !e.devOnly));
    assert.doesNotMatch(html, /customWrap|\/level-editor|\/manage-levels|custom-loader\.js|exporter\.js/);
    assert.ok(fs.existsSync(path.join(out,'.nojekyll')));
    assert.ok(!fs.existsSync(path.join(out,'assets/maps')));
    assert.ok(!fs.existsSync(path.join(out,'src/game/custom-loader.js')));
    assert.ok(!fs.existsSync(path.join(out,'src/exporter.js')));
    assert.ok(!fs.existsSync(path.join(out,'src/editor.js')));
    assert.ok(!fs.existsSync(path.join(out,'assets-data.js')));
    assert.doesNotMatch(html, /assets-data\.js/);
    for (const name of modelPaths) assert.ok(fs.existsSync(path.join(out,name)));
    for (const {src} of entries) if (!src.startsWith('https://')) assert.ok(fs.existsSync(path.join(out,src.split('?')[0])));
    fs.rmSync(path.join(fixture, modelPaths[0]));
    assert.throws(() => buildPages(fixture, out), /Missing model in Pages artifact/);
  } finally { fs.rmSync(fixture, {recursive:true, force:true}); }
});

test('all game scripts parse and share a compatible global scope', () => {
  const manifest = JSON.parse(read('index.html').match(/id="game-script-manifest">([\s\S]*?)<\/script>/)[1]);
  const scripts = manifest.filter(e => e.src.startsWith('src/')).map(e => e.src.split('?')[0]);
  for (const script of [...scripts,'src/bootstrap.js']) assert.doesNotThrow(() => new vm.Script(read(script), {filename:script}));
  assert.doesNotThrow(() => new vm.Script(scripts.map(read).join('\n;\n')));
});

test('classic menu entries select standalone scenery and never write story progress',()=>{
  const c=storyContext(),html=read('index.html');
  const map=plain(c.run('CLASSIC_RUNS'));
  assert.deepEqual(Object.values(map).sort((a,b)=>a-b),[0,1,2,3,4,5,6,8,11]);
  for(const [id,index] of Object.entries(map)){
    assert.equal(html.split('id="'+id+'"').length,2);
    c.run('start('+index+',false,"story");');
    assert.equal(c.run('usesClassicArt()'),false);
    c.run('start('+index+'); retryRun(); completeActiveStoryChapter()');
    assert.equal(c.run('usesClassicArt()'),true);
    assert.equal(c.run('LV'),index);
    assert.deepEqual(plain(c.run('getStoryProgress()')),[]);
  }
  c.run('startChapter3()');
  assert.equal(c.run('state'),'sirens_intro');
  assert.equal(c.run('usesClassicArt()'),false);
});

test('the new ward occupies II.3, Classic retains its own slot and finale stays last', () => {
  const c=storyContext();
  c.run("LVC[16].id='act2_2_frost'; startAct2(2)");
  assert.equal(c.run('LV'),16);
  assert.equal(c.run("activeStoryChapterId"),'act2_2_frost');
  assert.equal(c.run('CLASSIC_RUNS.goClassicShutter'),8);
  c.run('startAct4(4)');
  assert.equal(c.run('LV'),17);
  c.run('startAct4Finale()');
  assert.equal(c.run('LV'),13);
});

test('immortal mode can be toggled from settings and pause UI on mobile and persists safely', () => {
  const html = read('index.html');
  assert.ok(html.includes('id="setImmortal"'));
  assert.ok(html.includes('id="pauseHudBtn"'));
  assert.ok(html.includes('id="btnImmortalPause"'));

  const c = storyContext();
  c.run(`
    document.body = { classList: { toggle() {} } };
    globalThis.gfxQuality = 'auto'; globalThis.touchSens = 1; globalThis.muted = false;
    globalThis.paused = false; globalThis.sfxVol = 1; globalThis.musicVol = 1;
    globalThis.difficultyMode = 'normal'; globalThis.checkpointsEnabled = true;
    globalThis.reduceMotion = false; globalThis.highContrast = false;
    globalThis.screenShakeEnabled = true; globalThis.reduceFlashes = false; globalThis.largeText = false;
    const mkBtn = () => {
      const attrs = {}, cls = new Set();
      return { style: {}, checked: false, textContent: '', attrs,
        setAttribute(k, v) { attrs[k] = v; },
        classList: { toggle(k, on) { if (on) cls.add(k); else cls.delete(k); }, has: k => cls.has(k) } };
    };
    globalThis.__immEl = mkBtn();
    globalThis.__chkEl = mkBtn();
    globalThis.__pauseEl = mkBtn();
    const orig$ = $;
    $ = id => {
      if (id === 'immBadge') return __immEl;
      if (id === 'setImmortal') return __chkEl;
      if (id === 'btnImmortalPause') return __pauseEl;
      const el = orig$(id);
      if (el && !el.setAttribute) el.setAttribute = () => {};
      if (el && !el.dataset) el.dataset = {};
      return el;
    };
    dread = 0.75;
    applySettings();
  `);
  assert.equal(c.run('immortal'), false);
  assert.equal(c.run('dread'), 0.75);
  assert.equal(c.run('__chkEl.checked'), false);
  assert.equal(c.run('__immEl.style.display'), 'none');
  assert.equal(c.run('__pauseEl.attrs["aria-pressed"]'), 'false');

  assert.equal(c.run('setImmortalMode(true)'), true);
  assert.equal(c.run('immortal'), true);
  assert.equal(c.run('dread'), 0.2);
  assert.equal(c.run('localStorage.getItem("oldone-immortal")'), '1');
  assert.equal(c.run('__chkEl.checked'), true);
  assert.equal(c.run('__immEl.style.display'), '');
  assert.equal(c.run('__pauseEl.attrs["aria-pressed"]'), 'true');
  assert.equal(c.run('__pauseEl.classList.has("immortal-on")'), true);

  // Re-applying settings restores persisted immortal state.
  c.run('immortal = false; dread = 0.6; applySettings();');
  assert.equal(c.run('immortal'), true);
  assert.equal(c.run('dread'), 0.2);

  // Toggling off disables immortal mode cleanly.
  assert.equal(c.run('setImmortalMode(false)'), false);
  assert.equal(c.run('immortal'), false);
  assert.equal(c.run('localStorage.getItem("oldone-immortal")'), '0');
  assert.equal(c.run('__chkEl.checked'), false);
  assert.equal(c.run('__immEl.style.display'), 'none');
  assert.equal(c.run('__pauseEl.attrs["aria-pressed"]'), 'false');
});

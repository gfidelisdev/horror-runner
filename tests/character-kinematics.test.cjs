const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const read = rel => fs.readFileSync(path.join(__dirname, '..', rel), 'utf8');
const animSource = read('src/game/animation.js');
const plain = x => JSON.parse(JSON.stringify(x));

class Vec {
  constructor(x = 0, y = 0, z = 0, w = 1) { Object.assign(this, { x, y, z, w }); }
  clone() { return new Vec(this.x, this.y, this.z, this.w); }
  copy(v) { Object.assign(this, v); return this; }
}
class MockAction {
  constructor(clip) { this.clip = clip; this.running = false; this.time = 0; this.weight = 0; this.playCount = 0; }
  reset() { this.time = 0; this.paused = false; return this; }
  play() { this.running = true; this.playCount++; return this; }
  stop() { this.running = false; return this; }
  setLoop(mode, count) { this.loop = mode; this.count = count; return this; }
  setEffectiveWeight(x) { this.weight = x; return this; }
  setEffectiveTimeScale(x) { this.timeScale = x; return this; }
}
class MockMixer {
  constructor(root) { this.root = root; this.actions = []; }
  clipAction(clip) { const a = new MockAction(clip); this.actions.push(a); return a; }
  stopAllAction() { for (const a of this.actions) a.stop(); }
  uncacheRoot() {}
  update(dt) { for (const a of this.actions) if (a.running && !a.paused) a.time += dt * (a.timeScale ?? 1); }
}
function clip(name) {
  return { name, duration: .8, tracks: [], clone() { return clip(name); } };
}
function makeRig() {
  const root = { name: 'Character', uuid: 'r', userData: {}, children: [] };
  const hips = { name: 'mixamorig:Hips', parent: root, isBone: true, position: new Vec(0, 1, 0), quaternion: new Vec(), scale: new Vec(1, 1, 1), rotation: new Vec() };
  root.traverse = fn => [root, hips].forEach(fn);
  return root;
}
function context() {
  const c = vm.createContext({ THREE: { AnimationMixer: MockMixer, LoopOnce: 'once', LoopRepeat: 'repeat' } });
  vm.runInContext(animSource, c);
  return { c, run: code => vm.runInContext(code, c) };
}

test('exponential damping and turn kinematics converge across 20, 30, 60 and 120 FPS', () => {
  const { run } = context();
  const rates = [20, 30, 60, 120];
  const damped = rates.map(fps => {
    const dt = 1 / fps;
    let v = 0;
    for (let i = 0; i < Math.round(.30 * fps); i++) {
      v += (1 - v) * run(`actorDampFactor(11, ${dt})`);
    }
    return v;
  });
  for (const v of damped) assert.ok(Math.abs(v - damped[2]) < 1e-10, `damped mismatch: ${damped}`);

  const turnBlends = rates.map(fps => {
    const dt = 1 / fps;
    let blend = 0;
    for (let i = 0; i < Math.round(.30 * fps); i++) {
      blend = run(`playerTurnKinematics(${1.8 * dt}, ${dt}, ${blend}).blend`);
    }
    return blend;
  });
  for (const b of turnBlends) assert.ok(Math.abs(b - turnBlends[2]) < 1e-5, `turn blend mismatch: ${turnBlends}`);
});

test('foot grounding snaps floating or sunken feet cleanly within safe bounds', () => {
  const { run } = context();
  assert.equal(run('computeFootGroundAdjust([])'), 0);
  assert.equal(run('computeFootGroundAdjust([{height:NaN,isToe:true}])'), 0);
  // Floating toe at y=0.118 (sole=0.038 -> clearance=0.08) lowers hips by -0.08
  const lower = run('computeFootGroundAdjust([{height:.118,isToe:true},{height:.26,isToe:false}], 0)');
  assert.ok(Math.abs(lower - (-.08)) < 1e-9);
  // Sunken foot at y=0.042 (sole=0.092 -> clearance=-0.05) lifts hips by +0.05
  const lift = run('computeFootGroundAdjust([{height:.042,isToe:false},{height:.19,isToe:true}], 0)');
  assert.ok(Math.abs(lift - .05) < 1e-9);
  // Extreme outliers stay clamped to [-0.18, 0.14]
  assert.equal(run('computeFootGroundAdjust([{height:1.5,isToe:true}], 0)'), -.18);
  assert.equal(run('computeFootGroundAdjust([{height:-.8,isToe:true}], 0)'), .14);
});

test('landing weight scales with impact velocity and stays consistent across frame rates', () => {
  function simulateLanding(fps, dropVy, sampleAt) {
    const dt = 1 / fps;
    const { c, run: r } = context();
    c.s = r('createPlayerLandingState()');
    r(`stepPlayerLandingState(s, ${dt}, .85, ${dropVy})`);
    r(`stepPlayerLandingState(s, ${dt}, 0, ${dropVy})`);
    const steps = Math.max(0, Math.round(sampleAt * fps) - 1);
    for (let i = 0; i < steps; i++) r(`stepPlayerLandingState(s, ${dt}, 0, 0)`);
    return plain(r('playerLandingKinematics(s, false)'));
  }
  const heavy60 = simulateLanding(60, -9.2, .08);
  const light60 = simulateLanding(60, -3.0, .08);
  assert.ok(heavy60.active && light60.active);
  assert.ok(heavy60.hipDropFrac > light60.hipDropFrac * 1.6);
  assert.ok(heavy60.torsoPitch > light60.torsoPitch * 1.6);

  // Compare peak/recovery across 20, 30, 60 and 120 FPS at t=0.10s and t=0.20s
  for (const tCheck of [.10, .20]) {
    const samples = [20, 30, 60, 120].map(fps => simulateLanding(fps, -9.0, tCheck));
    for (const k of samples) {
      assert.ok(Math.abs(k.amount - samples[2].amount) < .06, `t=${tCheck}: ${JSON.stringify(samples.map(x => x.amount))}`);
      assert.ok(Math.abs(k.hipDropFrac - samples[2].hipDropFrac) < .008);
    }
  }

  // Settles back to completely inactive after duration
  const done = simulateLanding(60, -9.2, .45);
  assert.equal(done.active, false);
  assert.equal(done.hipDropFrac, 0);
});

test('lateral dodge smooths across frame rates, adds arrival weight settle and stays inert at rest', () => {
  const { c, run } = context();
  c.s = run('createPlayerDodgeState()');
  assert.equal(run('playerDodgePoseKinematics(s, false, false).active'), false);

  function simDodge(fps) {
    const ctx = context();
    ctx.c.s = ctx.run('createPlayerDodgeState()');
    const dt = 1 / fps;
    for (let i = 0; i < Math.round(.20 * fps); i++) ctx.run(`stepPlayerDodgeState(s, ${dt}, 9.5, false)`);
    const mid = plain(ctx.run('playerDodgePoseKinematics(s, false, false)'));
    // Arrive in target lane: pxVel drops to 0, triggering weight-plant settle
    ctx.run(`stepPlayerDodgeState(s, ${dt}, 0, false)`);
    const arrive = plain(ctx.run('playerDodgePoseKinematics(s, false, false)'));
    for (let i = 0; i < Math.round(.50 * fps); i++) ctx.run(`stepPlayerDodgeState(s, ${dt}, 0, false)`);
    const rest = plain(ctx.run('playerDodgePoseKinematics(s, false, false)'));
    return { mid, arrive, rest };
  }
  const results = [20, 30, 60, 120].map(simDodge);
  for (const r of results) {
    assert.ok(r.mid.active && r.mid.spineRoll > 6 && r.mid.plantDropFrac > .015);
    assert.ok(r.arrive.active && r.arrive.settle > .4 && r.arrive.counterRoll < -1.5);
    assert.equal(r.rest.active, false);
    assert.ok(Math.abs(r.mid.spineRoll - results[2].mid.spineRoll) < .6);
  }
  // Airborne dodge has zero ground plant drop
  const airCtx = context();
  airCtx.c.s = airCtx.run('createPlayerDodgeState()');
  airCtx.run('stepPlayerDodgeState(s, .016, 9.5, true)');
  assert.equal(airCtx.run('playerDodgePoseKinematics(s, true, false).plantDropFrac'), 0);
});

test('impact recoil, stagger and recovery transition continuously without snapping and keep gait alive', () => {
  const { c, run } = context();
  const recoil = plain(run('playerImpactKinematics(4.10, 1.0, false)'));
  const beforeHand = plain(run('playerImpactKinematics(3.92, 1.0, false)'));
  const afterHand = plain(run('playerImpactKinematics(3.919, 1.0, false)'));
  const beforeRec = plain(run('playerImpactKinematics(3.10, 1.0, false)'));
  const afterRec = plain(run('playerImpactKinematics(3.099, 1.0, false)'));
  const midRec = plain(run('playerImpactKinematics(2.45, 1.0, false)'));
  const comfortRec = plain(run('playerImpactKinematics(3.60, 1.0, true)'));
  const fullRec = plain(run('playerImpactKinematics(3.60, 1.0, false)'));
  const calm = plain(run('playerImpactKinematics(1.5, 1.0, false)'));

  assert.equal(recoil.phase, 'recoil');
  assert.ok(recoil.active && recoil.hipDropFrac > .04 && recoil.armFlare > 20);
  // Continuous handoff across recoil->stagger (3.92) and stagger->recovery (3.10)
  assert.ok(Math.abs(beforeHand.torsoPitch - afterHand.torsoPitch) < .5);
  assert.ok(Math.abs(beforeRec.torsoPitch - afterRec.torsoPitch) < .5);
  assert.ok(Math.abs(beforeRec.hipDropFrac - afterRec.hipDropFrac) < .002);
  assert.equal(midRec.phase, 'recovery');
  assert.ok(midRec.active && midRec.intensity < beforeRec.intensity);
  assert.ok(Math.abs(comfortRec.spineRoll) < Math.abs(fullRec.spineRoll) + 1e-6);
  assert.equal(calm.active, false);

  // Stumble fallback keeps running gait playing (no frozen held Idle pose)
  c.root = makeRig();
  c.clips = [clip('Idle'), clip('Walk'), clip('Run')];
  run("globalThis.ctrl = new ActorAnimationController(root, clips)");
  run("for (let i = 0; i < 6; i++) ctrl.update(.016, 'run', 12)");
  const gaitBefore = run('ctrl.target');
  const nativeStumble = run("ctrl.update(.016, 'stumble', 10)");
  assert.equal(nativeStumble, true);
  assert.equal(run('ctrl.target === ctrl.actions.get(clips[2])'), true);
  assert.ok(run('ctrl.target.timeScale > 0 && ctrl.target.timeScale < 12 / 8.5'));
  assert.ok(gaitBefore !== null);
});

test('Sprint 18 preserves approved player physical volumes, commands and contact timing', () => {
  const mainSrc = read('src/main.js');
  const flowSrc = read('src/game/flow.js');
  // Hitbox heights and jump/slide physics constants remain untouched
  assert.match(mainSrc, /let bot = py, top = py \+ \(slide > 0 \? \.75 : 1\.9\);/);
  assert.match(mainSrc, /bot = py; top = py \+ \(crouching \? \.82 : 1\.9\);/);
  assert.match(flowSrc, /stumbleT = 4\.2;/);
  assert.match(flowSrc, /inv = 1\.5;/);
});

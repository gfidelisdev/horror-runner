const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { readGlb } = require('../scripts/inspect-rigs.cjs');

const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const plain = v => JSON.parse(JSON.stringify(v));

test('ghoul GLB is self-contained glTF 2.0 with run and attack clips and valid config registration', () => {
  const glbPath = 'assets/monsters/ghoul-animado_512.glb';
  const full = path.join(root, glbPath);
  assert.ok(fs.existsSync(full), 'ghoul GLB must exist');
  const g = readGlb(full);
  assert.equal(g.skins.length, 1);
  assert.equal(g.skins[0].joints.length, 46);
  assert.ok(g.buffers.every(b => !b.uri));
  assert.ok((g.images || []).every(i => !i.uri));
  const clipNames = (g.animations || []).map(a => a.name);
  assert.ok(clipNames.includes('leopard_run_fight_forward'));
  assert.ok(clipNames.includes('leopard_skill_feipu'));
  assert.ok(clipNames.includes('leopard_skill2'));

  const cfg = vm.runInNewContext(read('src/config.js') + '\n({def:ASSET_DEFS.monster_ghoul, tall:TALL_1LANE_OBSTACLES.has("ghoul")})');
  assert.equal(cfg.def[0], glbPath);
  assert.ok(cfg.def[1] > 1.4 && cfg.def[1] < 2.2);
  assert.equal(cfg.tall, true);
});

test('levelAssetPlan includes monster_ghoul for forest/woods/swamp, madhouse, and courtyard stages only', () => {
  const ctx = vm.createContext({ console });
  vm.runInContext(read('src/config.js') + '\n' + read('src/assets.js'), ctx);
  const run = code => vm.runInContext(code, ctx);
  const expectedIds = [
    'woods',
    'ward',
    'twisted',
    'courtyard',
    'ch3_police_escape',
    'act3_1_calling',
    'act3_2_swamp_escape',
    'act4_finale'
  ];
  for (const id of expectedIds) {
    const plan = plain(run(`levelAssetPlan(LVC.find(c => c.id === ${JSON.stringify(id)}))`));
    assert.ok(plan.essential.includes('monster_ghoul'), `${id} essential must include monster_ghoul`);
    assert.ok(plan.keys.includes('monster_ghoul'), `${id} keys must include monster_ghoul`);
  }
  for (const biome of ['swamp', 'rural']) {
    const plan = plain(run(`levelAssetPlan(BIOME_PRESETS[${JSON.stringify(biome)}])`));
    assert.ok(plan.essential.includes('monster_ghoul'), `${biome} preset must include monster_ghoul`);
  }
  const excludedIds = [
    'ch1_alley',
    'ch2_to_school',
    'act2_0_freefall',
    'act2_1_jacob',
    'act2_2_shutter',
    'act2_2_frost',
    'act2_3_clouds',
    'act2_4_cracks',
    'ch3_police_escape_freeroam',
    'act4_4_shore'
  ];
  for (const id of excludedIds) {
    const plan = plain(run(`levelAssetPlan(LVC.find(c => c.id === ${JSON.stringify(id)}))`));
    assert.ok(!plan.keys.includes('monster_ghoul'), `${id} should not load monster_ghoul`);
  }
  assert.ok(!plain(run('titleAssetKeys()')).includes('monster_ghoul'));
});

test('inPlaceRootClip locks root XZ drift while preserving vertical leap and ActorAnimationController drives attack clips', () => {
  const actions = [];
  class FakeAction {
    constructor(clip) {
      this.clip = clip;
      this.time = 0;
      this.weight = 1;
      this.timeScale = 1;
      this.loop = null;
      this.clampWhenFinished = false;
      this.enabled = false;
      this.paused = false;
      this.playing = false;
      actions.push(this);
    }
    reset() { this.time = 0; return this; }
    play() { this.playing = true; return this; }
    stop() { this.playing = false; return this; }
    setLoop(mode) { this.loop = mode; }
    setEffectiveWeight(w) { this.weight = w; }
    setEffectiveTimeScale(s) { this.timeScale = s; }
  }
  class Vec3 {
    constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
    clone() { return new Vec3(this.x, this.y, this.z); }
    copy(v) { this.x = v.x; this.y = v.y; this.z = v.z; return this; }
  }
  class Quat {
    constructor(x = 0, y = 0, z = 0, w = 1) { this.x = x; this.y = y; this.z = z; this.w = w; }
    clone() { return new Quat(this.x, this.y, this.z, this.w); }
    copy(q) { this.x = q.x; this.y = q.y; this.z = q.z; this.w = q.w; return this; }
  }
  const makeClip = (name, duration, tracks = []) => ({
    name,
    duration,
    tracks,
    clone() {
      return makeClip(this.name, this.duration, this.tracks.map(t => ({
        name: t.name,
        times: t.times.slice(),
        values: t.values.slice()
      })));
    }
  });
  const ctx = vm.createContext({
    THREE: {
      LoopOnce: 2200,
      LoopRepeat: 2201,
      AnimationMixer: class {
        clipAction(clip) { return new FakeAction(clip); }
        update() {}
        stopAllAction() {}
        uncacheRoot() {}
      }
    }
  });
  vm.runInContext(read('src/game/animation.js'), ctx);
  const entitiesSrc = read('src/entities.js');
  vm.runInContext(entitiesSrc.slice(entitiesSrc.indexOf('function ghoulActorOptions('), entitiesSrc.indexOf('function mkGhoul(')), ctx);

  const rootBone = {
    name: 'root',
    uuid: 'bone-root',
    isBone: true,
    position: new Vec3(0, 0.15, -0.1),
    quaternion: new Quat(),
    scale: new Vec3(1, 1, 1),
    rotation: { x: 0, y: 0, z: 0 }
  };
  const modelRoot = { name: 'ghoul', traverse(fn) { fn(rootBone); }, userData: {} };
  const skill2Track = {
    name: 'root.position',
    times: [0, 1.47, 2.0],
    values: [0.02, 0.15, -0.10, -1.00, 0.54, 1.91, 0.12, 0.08, -0.40]
  };
  const clips = [
    makeClip('leopard_run_fight_forward', 0.533, []),
    makeClip('leopard_skill_feipu', 1.1, []),
    makeClip('leopard_skill2', 3.333, [skill2Track])
  ];

  const opts = vm.runInContext("ghoulActorOptions('skill2')", ctx);
  const ctrl = new (vm.runInContext('ActorAnimationController', ctx))(modelRoot, clips, opts);
  assert.equal(ctrl.update(1 / 60, 'pursue', 16, { fade: 0.12, timeScale: 1.35 }), true);
  assert.equal(ctrl.currentClip, 'leopard_run_fight_forward');
  assert.equal(actions[0].loop, 2201);
  assert.equal(actions[0].timeScale, 1.35);

  assert.equal(ctrl.update(1 / 60, 'capture', 16, { fade: 0.08, startTime: 0.72, timeScale: 1.35 }), true);
  assert.equal(ctrl.currentClip, 'leopard_skill2');
  const attackAction = actions[1];
  assert.equal(attackAction.loop, 2200);
  assert.equal(attackAction.clampWhenFinished, true);
  assert.equal(attackAction.time, 0.72);
  assert.equal(attackAction.timeScale, 1.35);
  // Cloned root position track locks X and Z to frame 0 while preserving Y jump values
  const stripped = attackAction.clip.tracks[0].values;
  assert.deepEqual(stripped, [0.02, 0.15, -0.10, 0.02, 0.54, -0.10, 0.02, 0.08, -0.10]);
  // Original clip must remain unmutated
  assert.equal(skill2Track.values[3], -1.00);
  assert.equal(skill2Track.values[5], 1.91);
  assert.equal(ctrl.stats().invalidSamples, 0);
});

test('mkGhoul transitions stalk -> charge -> attack -> recover, locks lane on attack, and supports late upgrade with actorOptions', () => {
  const animCalls = [];
  let modelReady = false;
  const makeNode = () => ({
    children: [],
    position: { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; } },
    rotation: { x: 0, y: 0, z: 0 },
    userData: {},
    add(...items) { this.children.push(...items); },
    remove(item) { const i = this.children.indexOf(item); if (i >= 0) this.children.splice(i, 1); }
  });
  const obsList = [];
  const ctx = vm.createContext({
    THREE: { Group: class { constructor() { Object.assign(this, makeNode()); } } },
    LANES: [-2.4, 0, 2.4],
    lane: 1,
    speed: 18,
    reduceMotion: false,
    nextSegDist: 500,
    obs: obsList,
    curCfg: () => ({ id: 'ward', biome: 'ward' }),
    resolveBiome: b => b,
    getCurrentLaneX: () => ctx.LANES[ctx.lane],
    encounterShadow: g => g.add({ name: 'fallback-shadow' }),
    eyes: g => g.add({ name: 'fallback-eyes' }),
    placeOnSeg: (m, seg, s, x) => { m.position.set(x, 0, -s); },
    addObs: (m, seg, s, x, o) => { obsList.push(Object.assign(o, { m, seg, s, x })); },
    cloneAsset: (key, scale, clip, actorOptions) => {
      if (!modelReady) return null;
      const m = makeNode();
      m.userData.actorOptions = actorOptions;
      m.userData.actorAnimation = {
        update(dt, state, spd, opts) { animCalls.push({ state, opts }); return true; }
      };
      return m;
    }
  });
  vm.runInContext(read('src/game/runs.js') + '\n' + read('src/game/animation.js'), ctx);
  const assetsSrc = read('src/assets.js');
  vm.runInContext(assetsSrc.slice(assetsSrc.indexOf('function pendingEnemy('), assetsSrc.indexOf('let openingEpoch')), ctx);
  const entitiesSrc = read('src/entities.js');
  vm.runInContext(entitiesSrc.slice(entitiesSrc.indexOf('function ghoulActorOptions('), entitiesSrc.indexOf('function mkCar(')), ctx);

  vm.runInContext('runRandom = createRunRandom(11); mkGhoul({ trackStart: 500, len: 24 }, 12, 0);', ctx);
  assert.equal(obsList.length, 1);
  const g = obsList[0];
  assert.equal(g.kind, 'ghoul');
  assert.equal(g.phase, 'stalk');
  assert.ok(Math.abs(g.x) === 3.2, 'indoor madhouse ghoul spawns inside corridor bounds');
  assert.ok(g.pendingEnemy, 'unloaded model registers pendingEnemy');

  // Late GLB arrival upgrades fallback and passes actorOptions with inPlaceXZ and attack clips
  modelReady = true;
  vm.runInContext("refreshTrackEnemies('monster_ghoul')", ctx);
  assert.equal(g.pendingEnemy, null);
  const upgraded = g.m.children[0];
  assert.equal(upgraded.userData.actorOptions.inPlaceXZ, true);
  assert.ok(upgraded.userData.actorOptions.clipMap.capture.includes('leopard_skill_feipu'));
  assert.ok(upgraded.userData.actorOptions.clipMap.capture.includes('leopard_skill2'));

  // Approach -> charge -> attack -> recover
  g.upd(g, 1 / 60, 42);
  assert.equal(g.phase, 'stalk');
  g.upd(g, 1 / 60, 27);
  assert.equal(g.phase, 'charge');
  const lockedTarget = g.tx;
  // Runner dodges away right before attack; once attack triggers, target lane stays locked
  ctx.lane = lockedTarget === 0 ? 2 : 1;
  g.upd(g, 1 / 60, 15);
  assert.equal(g.phase, 'attack');
  assert.equal(g.tx, lockedTarget);
  assert.equal(animCalls.at(-1).state, 'capture');
  g.upd(g, 1 / 60, -2);
  assert.equal(g.phase, 'recover');
});

test('spawnOnSeg spawns ghoul in forest/woods/swamp, madhouse, and courtyard stages, and omits it elsewhere', () => {
  const counts = {};
  const bump = name => { counts[name] = (counts[name] || 0) + 1; };
  const segProto = { len: 24, type: 'straight', sample: () => ({ pos: { clone() { return this; }, addScaledVector() { return this; }, add() { return this; } }, right: {}, yaw: 0 }) };
  const ctx = vm.createContext({
    THREE: { Group: class {}, Mesh: class { constructor() { this.position = { copy() { return this; }, addScaledVector() { return this; }, add() { return this; } }; } }, Vector3: class {} },
    gRing: {}, mSig: {}, sigs: [], obs: [], scene: { add() {} }, ownTrackRoot: x => x,
    dist: 0, speed: 18, GOAL: 3000, nextSegDist: 0, _lastObsSpawnDist: -999, _centerSafeStreak: 0,
    weird: () => 0.4, lerp: (a, b, t) => a + (b - a) * t,
    supportsRunnerPacing: () => false,
    validateSegObstacles: () => ({ valid: true, fixed: 0 }),
    getSegLanes: () => [-2.4, 0, 2.4],
    mkRoot: () => bump('root'), mkFallenLog: () => bump('log'), mkStone: () => bump('stone'),
    mkArch: () => bump('arch'), mkMonster: () => bump('monster'), mkGhoul: () => bump('ghoul'),
    mkStaff: () => bump('staff'), mkSpider: () => bump('spider'), mkSnake: () => bump('snake'),
    mkChainHook: () => bump('hook'), mkPatrolCop: () => bump('cop'), mkCrate: () => bump('crate'),
    mkFenceBar: () => bump('fence'), mkClothesline: () => bump('clothesline'), mkBully: () => bump('bully'),
    mkCar: () => bump('car'), mkCloud: () => bump('cloud'), mkDreamArch: () => bump('dream_arch'),
    mkRootTunnelShortcut: () => bump('tunnel'), mkFenceShortcut: () => bump('fshort'),
    spawnFrostEncounter: () => bump('frost'), frostCanSpawn: () => true,
    curCfg: () => ctx._cfg
  });
  vm.runInContext(read('src/config.js') + '\n' + read('src/game/runs.js'), ctx);
  const geomSrc = read('src/track/geometry.js');
  vm.runInContext(geomSrc.slice(geomSrc.indexOf('function resolveBiome('), geomSrc.indexOf('function isBranchBlocked(')), ctx);
  const entitiesSrc = read('src/entities.js');
  vm.runInContext(entitiesSrc.slice(entitiesSrc.indexOf('function spawnOnSeg('), entitiesSrc.indexOf('// Shared geometry/material palette')), ctx);

  function sampleStage(levelId, distance) {
    for (const k of Object.keys(counts)) delete counts[k];
    ctx._cfg = vm.runInContext(`LVC.find(c => c.id === ${JSON.stringify(levelId)})`, ctx);
    ctx.GOAL = ctx._cfg.goal;
    vm.runInContext('runRandom = createRunRandom(12345)', ctx);
    for (let i = 0; i < 200; i++) {
      ctx._lastObsSpawnDist = -999;
      ctx.dist = distance;
      ctx.nextSegDist = distance;
      ctx.spawnOnSeg({ ...segProto, trackStart: distance });
    }
    return { ...counts };
  }

  for (const [id, d] of [
    ['woods', 400],
    ['ch3_police_escape', 2300],
    ['act3_1_calling', 1400],
    ['act3_1_calling', 2400],
    ['act3_2_swamp_escape', 500],
    ['act3_2_swamp_escape', 2200],
    ['act4_finale', 800],
    ['act4_finale', 4300],
    ['ward', 400],
    ['twisted', 400],
    ['courtyard', 400]
  ]) {
    const res = sampleStage(id, d);
    assert.ok((res.ghoul || 0) > 5, `Expected ghoul spawns in ${id} at ${d}m, got ${JSON.stringify(res)}`);
  }

  for (const [id, d] of [
    ['ch1_alley', 400],
    ['ch2_to_school', 400],
    ['ch3_police_escape', 500],
    ['act3_1_calling', 500],
    ['act2_1_jacob', 400],
    ['act2_2_shutter', 400],
    ['act2_4_cracks', 400],
    ['ch3_police_escape_freeroam', 2300]
  ]) {
    const res = sampleStage(id, d);
    assert.equal(res.ghoul || 0, 0, `Did not expect ghoul spawns in ${id} at ${d}m, got ${JSON.stringify(res)}`);
  }
});

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = file => fs.readFileSync(path.resolve(__dirname, '..', file), 'utf8');

// Only the mesh transforms used by the generator. The wilderness browser
// suite separately exercises real Three meshes, gestures and damage.
class Vector {
  set(x,y,z) { Object.assign(this,{x,y,z}); }
  setScalar(k) { this.set(k,k,k); }
}
class Mesh {
  constructor(geometry) {
    this.geometry = geometry;
    this.position = new Vector();
    this.rotation = new Vector();
    this.scale = new Vector();
    this.children = [];
  }
  add(...items) { this.children.push(...items); }
}
class Group extends Mesh { isGroup = true; }
const context = vm.createContext({
  THREE:{Mesh,Group}, gEye:{}, gSph:{}, gSpike:{}, gLegS:{}, gThread:{},
  mEye:{}, mSpider:{}, mRimHigh:{}, mBone:{}, t:1, px:0, reduceMotion:false,
  addObs(m,seg,s,x,o) { context.obstacle = Object.assign(o,{m,seg,s,x}); }
});
const run = script => vm.runInContext(script,context);
for (const file of ['src/config.js','src/game/runs.js','src/game/sprint.js','src/game/pacing.js','src/game/swamp-spider.js']) run(read(file));
const entities = read('src/entities.js');
run(entities.slice(entities.indexOf('function mkSpider('),entities.indexOf('function mkSnake(')));
const api = run(`
  let activeStoryChapterId, cfg, size;
  const curCfg = () => cfg, weird = () => size;
  function make(seed, lane, level = 12, story = true, w = .45) {
    cfg = LVC[level]; activeStoryChapterId = story ? cfg.id : null; size = w;
    runRandom = createRunRandom(seed);
    mkSpider({}, 12, lane);
    return obstacle;
  }
  ({make, runnerContact, planRunnerEncounter, runnerPacingSpec, createRunRandom,
    LVC, LANES, DIFFICULTY_PRESETS, next:()=>[runRandom.enemies(),runRandom.obstacles(),runRandom.reactions()]})
`);
function step(o,ds,x=o.x) {
  context.px = x;
  o.upd(o,1/60,ds);
  return o.phase;
}

test('only III.2 story opts in and its draws match the original generator',()=>{
  for (const w of [.45,.2]) {
    const spider = api.make(7,0,12,true,w);
    const next = api.next();
    assert.equal(spider.kind,'swamp_spider');
    const classic = api.make(7,0,12,false,w);
    assert.deepEqual(api.next(),next);
    assert.deepEqual([spider.hw,spider.hd],[classic.hw,classic.hd]);
    assert.equal(classic.kind,undefined);
  }
  for (const [i,cfg] of api.LVC.entries()) if (cfg.id !== 'act3_2_swamp_escape') {
    const legacy = api.make(7,0,i);
    assert.equal(step(legacy,5),undefined);
    assert.equal(legacy.committed,undefined);
  }
});

test('observe, approach, commit once, then recoil only after the swept contact',()=>{
  const o = api.make(8,0);
  assert.equal(step(o,50),'observe');
  assert.equal(step(o,30),'approach');
  assert.equal(step(o,22),'strike');
  assert.equal(step(o,4,2.4),'strike');
  assert.equal(o.x,0);
  assert.equal(step(o,-1.01),'strike');
  assert.equal(o.yb,1);
  assert.ok(api.runnerContact(-1.01,o.hd+.35,38.5*.05));
  assert.equal(step(o,-4),'recoil');
  const missed = o.yb;
  o.hit = true;
  step(o,-4);
  assert.ok(o.yb > missed);
});

test('an early dodge or insufficient warning keeps the spider clear even if the runner jumps back',()=>{
  for (const [first,x] of [[55,2.4],[35,0],[Infinity,0]]) {
    const o = api.make(9,0);
    step(o,first);
    assert.equal(step(o,21,x),'withdraw');
    assert.equal(step(o,0,0),'withdraw');
    assert.ok(o.yb > 1.9 + 9.2**2/(2*27));
  }
});

test('seeded normal and burst crossings keep both side lanes and the slide available at all presets',()=>{
  const cfg = api.LVC[12];
  for (const preset of Object.values(api.DIFFICULTY_PRESETS)) for (let seed=0;seed<32;seed++) {
    const rng = api.createRunRandom(seed);
    const x = api.LANES[Math.floor(rng.obstacles()*3)];
    const distance = rng.route()*3000;
    const spec = api.runnerPacingSpec(cfg,{distance,preset});
    const create = () => api.make(seed,x,12,true,distance<1800?.45:.2);
    const plan = api.planRunnerEncounter([create()],api.LANES,spec);
    assert.equal(plan.removed.length,0);
    assert.equal(plan.rows[0].options.filter(v=>v.action==='stand').length,2);
    assert.ok(plan.rows[0].options.some(v=>v.x===x && v.action==='duck'));
    for (const speed of [spec.minSpeed,spec.recoverySpeed,38.5]) for (const dt of [.05,1/60,1/120]) {
      const o = create(), repeat = create();
      const travel = speed*dt;
      let contacts = 0;
      for (let ds=42+rng.route(); ds>=-2; ds-=travel) {
        context.reduceMotion = false;
        step(o,ds);
        context.reduceMotion = true;
        step(repeat,ds);
        assert.equal(o.phase,repeat.phase);
        assert.equal(o.yb,repeat.yb);
        assert.ok(o.yb>=o.pacingBounds.yb && o.yt<=o.pacingBounds.yt);
        if (!api.runnerContact(ds,o.hd+.35,travel)) continue;
        contacts++;
        assert.equal(o.phase,'strike');
        assert.ok(o.yb>.75 && o.yb<1.9);
        assert.ok(api.LANES.every(px=>px===x || Math.abs(px-o.x)>o.hw+.3));
        const [body,thread] = o.m.children;
        assert.equal(body.position.y,thread.position.y);
        assert.ok(Math.abs(body.position.y-.4*body.scale.y-o.yb)<1e-8);
        assert.ok(Math.abs(body.position.y+.35*body.scale.y-o.yt)<1e-8);
      }
      assert.ok(contacts>0);
    }
  }
});

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname,'../src/track/impossible-architecture.js'),'utf8');
const chapters = [
  ['dream_jacob','act2_1_jacob',2200],
  ['twisted','act4_2_twisted',3500]
];
const straight = Object.freeze({type:'straight', len:24, trackStart:1200});
const plan = vm.runInNewContext(source+';impossibleArchitecturePlan');

test('only open campaign straights receive the upper galleries', () => {
  for (const [biome,chapter,goal] of chapters) {
    for (const other of [null,'act4_finale','act2_4_cracks','act4_1_ward',
      ...chapters.map(row => row[1]).filter(id => id !== chapter)]) {
      assert.equal(plan(straight,biome,other,goal).length,0);
    }
    for (const type of ['hill','stairs','curve','fork','yfork','sideexit','turn','plaza','haven']) {
      assert.equal(plan({...straight,type},biome,chapter,goal).length,0);
    }
    for (const patch of [{len:16},{trackStart:24},{trackStart:goal-88},
      {isBranchStart:true},{special:'bridge'},{edgeBiome:biome},{mods:{cracks:true}}]) {
      assert.equal(plan({...straight,...patch},biome,chapter,goal).length,0);
    }
  }
});

test('the repeat inverts at the Jacob threshold and the twin wards exchange horizons', () => {
  const early = plan({...straight,trackStart:1055},...chapters[0]);
  const late = plan({...straight,trackStart:1056},...chapters[0]);
  assert.deepEqual(Array.from(early,r => r.inverted),[false,false]);
  assert.deepEqual(Array.from(late,r => r.inverted),[false,true]);
  assert.equal(late[0].drift,late[1].drift);
  const [a,b,c,d] = plan(straight,...chapters[1]);
  assert.equal(a.s,b.s);
  assert.ok(c.s > a.s && c.s === d.s);
  assert.notEqual(a.inverted,b.inverted);
  assert.equal(a.inverted,d.inverted);
  assert.equal(b.inverted,c.inverted);
  assert.equal(a.drift,-c.drift);
});

// CI runs Node tests before Three.js is installed. Inspect every box in
// track coordinates here, then check real world bounds in the browser.
test('all geometry stays above the jump and inside the segment without drawing run RNG', () => {
  for (const [biome,chapter,goal] of chapters) {
    class Batch {
      shapes = [];
      shape(s,key,x,y,z,w,h,d,color) { this.shapes.push([s-z,key,x,y,w,h,d,color]); }
      finish(group) { group.shapes = this.shapes; return group; }
    }
    const build = vm.runInNewContext(source+';buildImpossibleArchitecture',{
      EnvironmentBatch:Batch, urbanFrameAt:s => s, activeStoryChapterId:chapter, GOAL:goal,
      reduceMotion:false, reduceFlashes:false, Math:Object.create(Math,{random:{value:assert.fail}})
    });
    function render(trackStart) {
      const group = {};
      build(Object.freeze({...straight,trackStart,group,sample:s => s}),biome);
      return group.shapes;
    }
    for (let start=48; start<=goal-96; start+=24) {
      const boxes = render(start);
      assert.deepEqual(boxes,render(start));
      assert.ok(boxes.length && boxes.length * 12 <= 3000);
      for (const [s,key,x,y,w,h,d] of boxes) {
        assert.ok(s-d/2 > 0 && s+d/2 < 24 && y-h/2 >= 4.5);
        assert.ok(Math.abs(x)+w/2 < 5.5 && Math.min(w,h,d)>0);
        assert.ok(key === 'metal' || key === 'lightPanel');
      }
    }
  }
});

test('light wells stay outside the playable volume, deterministic and campaign only', () => {
  const slits = vm.runInNewContext(source+';dreamSlitPlan');
  for (const [biome,id] of [['dream_jacob','act2_1_jacob'],['dream_shutter','act2_2_shutter']]) {
    for (const chapter of [null,'act2_4_cracks','act4_2_twisted'])
      assert.equal(slits(straight,biome,chapter,2200).length,0);
    for (const patch of [{type:'fork'},{type:'sideexit'},{type:'stairs'},{isBranchStart:true},
      {special:true},{mods:{}},{edgeBiome:'dream_cracks'},{trackStart:2160}])
      assert.equal(slits({...straight,...patch},biome,id,2200).length,0);
    for (let trackStart=48;trackStart<2100;trackStart+=24) {
      const row={...straight,trackStart}, pair=slits(row,biome,id,2200);
      assert.deepEqual(pair,slits(row,biome,id,2200));
      assert.equal(pair.length,2);
      assert.ok(pair[0].drift*pair[1].drift<0);
      for (const w of pair) assert.ok(w.x-.31>3.6 && w.s>2 && w.s<22);
    }
  }
});

const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const code=fs.readFileSync('src/track/sirens.js','utf8');
const api=vm.runInNewContext(code+';({sirensRoad,sirensApproach,sirensIntercept})');
test('Sirens runner excludes free movement, editor and other chapters',()=>{
  const c={id:'ch3_police_escape'};
  assert.ok(api.sirensRoad(c));
  for(const flag of ['freeRoam','editorLevel','graphMap','customMapUrl'])assert.ok(!api.sirensRoad({...c,[flag]:true}));
  assert.ok(!api.sirensRoad({id:'ch2_to_school'}));
});
test('the last second begins upstream of both junction types, at the actual speed',()=>{
  for(const v of [9,15.5,23,35])for(const deadline of [11.6,15.5]){
    const j={police:{deadline,root:{visible:false}}};
    const on=d=>d>deadline?api.sirensApproach({len:24,next:j},24-(d-deadline),v):api.sirensApproach(j,deadline-d,v);
    assert.equal(on(v+.01),null);
    assert.equal(on(v-.01),j);
    j.police.root.visible=true;
    assert.equal(on(v+.1),j);
    j.chosen=true;
    assert.equal(on(1),null);
  }
});
test('moving patrol closes along the road, commits and leaves adjacent lanes clear',()=>{
  for(const fps of [20,30,60,120])for(const v of [14,23,34]){
    const o={s:21,contactS:12,x:-2.4,runway:9};
    let locked;
    for(let i=0;i<=Math.ceil(38*fps/v);i++){
      const d=38-i*v/fps,before=o.s;
      const reach=api.sirensIntercept(o,1/fps,d+o.s-12,d>11?0:2.4);
      assert.ok(o.s<=before&&o.s>=12);
      if(o.locked){locked??=o.x;assert.equal(o.x,locked);}
      if(d<1){assert.ok(reach);assert.ok(Math.abs(o.x)<.85);assert.equal(o.s,12);}
    }
  }
});
test('reducing flashes or motion holds both lamps steady',()=>{
  for(const comfort of [false,true]){
    const ctx={t:0,reduceMotion:false,reduceFlashes:comfort};
    const signal=vm.runInNewContext(code+';signalSirens',ctx);
    const lamps=[0,1].map(()=>({lamp:{material:{color:{setHex(){return this},multiplyScalar(){}}}},glow:{material:{}},pool:{material:{}}}));
    const seg={police:{root:{visible:false},lamps}};
    signal(seg);
    const a=lamps[0].glow.material.opacity;
    ctx.t=.25;signal(seg);
    assert.equal(lamps[0].glow.material.opacity===a,comfort);
    assert.ok(seg.police.root.visible);
  }
});

test('automatic opening looks right, turns to the gate and crosses only after it opens',()=>{
  const pose=vm.runInNewContext(code+';sirensOpeningPose');
  for(const comfort of [true,false]){
    assert.equal(pose(0,comfort).yaw,-Math.PI/2);
    assert.equal(pose(2.25,comfort).yaw,0);
    assert.equal(pose(3,comfort).opening,0);
    assert.ok(pose(3.1,comfort).reach>.98);
    let previous=pose(0,comfort);
    for(let i=1;i<=600;i++){
      const p=pose(i/100,comfort);
      assert.ok(p.s>=previous.s&&p.opening>=previous.opening);
      if(p.s>=6.3)assert.equal(p.opening,1);
      previous=p;
    }
    assert.equal(previous.s,12);
    assert.equal(previous.reach,0);
  }
});

test('the school T is signalled, later T traps are seeded and never consecutive',()=>{
  const env=fs.readFileSync('src/track/environment.js','utf8');
  const trap=vm.runInNewContext(env.slice(0,env.indexOf('\n}',env.indexOf('function environmentSeed'))+2)+'\n'+code+';sirensTrap');
  const fork={type:'fork',trackStart:480};
  const normal=new Set(),optional=new Set();
  for(let seed=1;seed<=300;seed++){
    assert.ok(Math.abs(trap({...fork,parent:{special:'school_start',lanes:2}},seed))===1);
    assert.equal(trap({...fork,lastSirensForkTrap:true},seed),null);
    const value=trap(fork,seed);
    assert.equal(trap({...fork},seed),value);
    normal.add(value);
    optional.add(trap({...fork,type:'sideexit',sideDir:-1},seed));
  }
  assert.deepEqual(normal,new Set([1,-1,null]));
  assert.deepEqual(optional,new Set([-1,0,null]));
});

test('cars converge only after turning, both pairs reach a stationary runner',()=>{
  const pose=vm.runInNewContext(code+';sirensCapturePose');
  for(const forward of [true,false]){
    let prev=pose(0,forward);
    for(let i=1;i<=250;i++){
      const p=pose(i/60,forward);
      assert.ok(p.runner>=-8.001&&p.runner<=prev.runner);
      assert.ok(p.car>=prev.car && p.car<p.runner-5);
      if(forward)assert.equal(p.car,-15);
      prev=p;
    }
    assert.equal(prev.front,1);assert.equal(prev.rear,1);
    assert.equal(prev.hands,1);assert.equal(prev.reach,1);
    assert.equal(prev.car,forward?-15:-14);
  }
});

test('front blockade approaches from depth, brakes and only then releases both officers',()=>{
  const pose=vm.runInNewContext(code+';sirensConvoyPose');
  for(const lead of [18,35,52])for(const side of [-1,1]){
    let last=pose(lead,lead,side);
    assert.ok(last.depth>=36);
    assert.equal(last.turn,0);
    for(let i=1;i<=200;i++){
      const p=pose(lead*(1-i/200),lead,side);
      assert.ok(p.depth<=last.depth&&p.turn>=last.turn);
      if(p.door>0)assert.equal(p.depth,0);
      if(p.exit>0)assert.ok(p.door>.35);
      last=p;
    }
    assert.equal(last.door,1);
    assert.equal(last.exit,1);
    assert.equal(last.turn,1.36);
  }
});

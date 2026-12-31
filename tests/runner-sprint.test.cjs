const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
function setup(){
  const c=vm.createContext({});
  vm.runInContext(read('src/game/sprint.js'),c);
  return s=>vm.runInContext(s,c);
}
test('runner sprint is a bounded intentional burst with panic and recovery',()=>{
  const run=setup();
  assert.equal(run('runnerSprint.request({enabled:true,dread:.35})'),true);
  assert.equal(run('runnerSprint.request({enabled:true,dread:.35})'),false);
  const result=run(`globalThis.extra=0;globalThis.panic=0;
    for(let i=0;i<24;i++){const x=runnerSprint.step(.1,{enabled:true,base:18,dread:.35+panic});extra+=x.bonus*.1;panic+=x.panic;}
    ({extra,panic,active:runnerSprint.active,cooldown:runnerSprint.cooldown})`);
  assert.ok(Math.abs(result.extra-23.76)<1e-8);
  assert.ok(result.panic>.22&&result.panic<.23);
  assert.equal(result.active,false);
  assert.ok(Math.abs(result.cooldown-4.5)<1e-8);
  assert.equal(run('runnerSprint.request({enabled:true,dread:.35})'),false);
  run('for(let i=0;i<45;i++)runnerSprint.step(.1,{enabled:true,base:18,dread:.35})');
  assert.equal(run('runnerSprint.request({enabled:true,dread:.35})'),true);
});
test('panic is bounded, no cost occurs at rest, and the burst cannot reduce existing dread',()=>{
  const run=setup();
  assert.equal(run('runnerSprint.request({enabled:true,dread:.78})'),false);
  assert.equal(run('runnerSprint.request({enabled:true,dread:NaN})'),false);
  assert.equal(run('runnerSprint.request({enabled:true,blocked:true,dread:.2})'),false);
  assert.equal(run('runnerSprint.request({enabled:true,dread:.7})'),true);
  const x=run('runnerSprint.step(.1,{enabled:true,base:10,dread:.938})');
  assert.ok(x.panic>0&&x.panic<=.00200001);
  assert.equal(x.bonus,5.5);
  assert.equal(run('runnerSprint.step(.1,{enabled:true,base:11,dread:.99}).panic'),0);
  const blocked=run('runnerSprint.step(.1,{enabled:true,blocked:true,base:11,dread:.4})');
  assert.equal(blocked.bonus,0);assert.equal(blocked.panic,0);
  run('runnerSprint.reset()');
  assert.equal(run('runnerSprint.status({enabled:true,dread:.2})'),'ready');
  assert.equal(run('runnerSprint.step(.1,{enabled:true,base:11,dread:.4}).panic'),0);
});
test('special modes retain their own controls, disabled or paused bursts cancel and reset is clean',()=>{
  const run=setup();
  for(const mode of ['flight','freefall','freeRoam']){
    assert.equal(run('sprintModeSupported({'+mode+':true})'),false);
  }
  assert.equal(run('sprintModeSupported({biome:"alley"})'),true);
  assert.equal(run('runnerSprint.request({enabled:false,dread:.1})'),false);
  run('runnerSprint.request({enabled:true,dread:.2});runnerSprint.cancel()');
  assert.equal(run('runnerSprint.status({enabled:true,dread:.1})'),'recover');
  assert.equal(run('runnerSprint.step(.1,{enabled:false,base:12,dread:.2}).bonus'),0);
  assert.equal(run('runnerSprint.cooldown'),4.5);
  run('runnerSprint.reset()');
  assert.equal(run('runnerSprint.status({enabled:true,dread:.9})'),'panic');
  assert.equal(run('runnerSprint.status({enabled:true,blocked:true,dread:.1})'),'blocked');
  assert.equal(run('runnerSprint.status({enabled:false,dread:.1})'),'hidden');
});

test('burst accelerates within 200 ms and recovers consistently at different frame rates',()=>{
  for(const fps of [20,30,60,120]){
    const run=setup();
    const result=run(`const dt=1/${fps};
      runnerSprint.request({enabled:true,dread:.2});
      let speed=18,early,extra=0;
      for(let i=1;i<=Math.round(2.9/dt);i++){
        const {bonus}=runnerSprint.step(dt,{enabled:true,base:18,dread:.25});
        speed+=(18+bonus-speed)*sprintResponse(dt,bonus,runnerSprint.cooldown);
        if(i===Math.round(.2/dt))early=speed;
        if(i<=Math.round(2.4/dt))extra+=(speed-18)*dt;
      }
      ({early,extra,speed})`);
    assert.ok(Math.abs(result.early-27)<.02);
    assert.ok(result.extra>22 && result.extra<23.76);
    assert.ok(Math.abs(result.speed-18)<.45);
  }
});
test('high speeds are capped and thin obstacles cannot be skipped in one frame',()=>{
  const run=setup();
  run('runnerSprint.request({enabled:true,dread:.2})');
  assert.equal(run('runnerSprint.step(.05,{enabled:true,base:43,dread:.2}).bonus'),12);
  assert.equal(run('runnerContact(-1.25,.8,2.75)'),true);
  assert.equal(run('runnerContact(-1.25,.8,.1)'),false);
  assert.equal(run('runnerContact(1.25,.8,2.75)'),false);
  assert.equal(run('runnerContact(.5,.8,0)'),true);
});

test('free-roam sprint follows road spans across subdivisions and stops at endpoints',()=>{
  const main=read('src/main.js');
  const seg={len:10,samples:[0,-5,-10].map(z=>({pos:{x:0,z}})),
    sample:s=>({pos:{x:0,z:-s},fwd:{x:0,z:-1},right:{x:1,z:0}})};
  const project=vm.runInNewContext(main.slice(0,main.indexOf('window.addEventListener'))+'projectFreeRoamToTrack',{segs:[seg]});
  for(const d of [0,2.5,4.9,5,5.1,8.2,10,11]){
    const p=project(1,-d);
    assert.ok(Math.abs(p.s-Math.min(10,d))<1e-8);
    assert.equal(p.lat,1);
  }
  assert.equal(project(0,NaN),null);
});

test('free-roam sprint accelerates from rest, handles diagonal movement and releases Shift',()=>{
  const main=read('src/main.js');
  const step=vm.runInNewContext(main.slice(0,main.indexOf('window.addEventListener'))+'stepFreeRoamMotion');
  for(const [forward,lateral] of [[1,0],[0,-1],[1,1]]){
    let v={x:NaN,z:Infinity},distance=0;
    for(let i=0;i<12;i++){
      v=step(1/60,forward,lateral,.3,27.5,v.x,v.z);
      distance+=v.speed/60;
    }
    assert.ok(distance>3.7 && distance<3.9 && v.speed>25 && v.speed<=27.5);
    for(let i=0;i<12;i++)v=step(1/60,forward,lateral,.3,19.5,v.x,v.z);
    assert.ok(v.speed>19.5 && v.speed<20);
  }
});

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
  assert.ok(result.extra>8&&result.extra<8.5);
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
  assert.equal(x.bonus,2);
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

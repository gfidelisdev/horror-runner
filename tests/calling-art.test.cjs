const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../src/track/calling.js'),'utf8');
const ctx=vm.createContext({});
vm.runInContext(source+'\nMath.random=()=>{throw Error("Gameplay random stream touched")}',ctx);
const plan=(trackStart,opts={})=>ctx.callingPlan({type:'straight',trackStart,len:24,...opts});
test('Calling art is restricted to the campaign, with the original sky in standalone mode',()=>{
  const cfg={id:'act3_1_calling',biome:'act3_calling'};
  assert.ok(ctx.supportsCallingArt(cfg));
  for(const key of ['editorLevel','customMapUrl','graphMap','freeRoam'])assert.ok(!ctx.supportsCallingArt({...cfg,[key]:true}));
  assert.ok(!ctx.supportsCallingArt({...cfg,id:'act2_2_shutter'}));
  const scope=vm.createContext({usesClassicArt:()=>true});
  vm.runInContext(source,scope);
  vm.runInContext('callingSky={visible:true};syncCallingSky()',scope);
  assert.equal(vm.runInContext('callingSky.visible',scope),false);
});
test('Stations, markers and ruins follow physical progress and avoid branch mouths',()=>{
  const runs=Array.from({length:125},(_,i)=>plan(i*24));
  assert.deepEqual([...new Set(runs.map(p=>p.district))],['city','fringe','rainwood','drowned','mire']);
  assert.ok(plan(48).clock&&plan(2400).gate&&plan(3000,{type:'haven'}).haven);
  assert.ok(runs.filter(p=>p.clock).length>=3&&runs.filter(p=>p.gate).length>=5);
  for(let d=0;d<3000;d+=13){
    for(const opts of [{isBranchStart:true},{len:13},{special:'bridge'},...['turn','fork','sideexit','yfork','plaza','hill','curve','stairs'].map(type=>({type}))]){
      const p=plan(d,opts);assert.ok(!p.open&&!p.clock&&!p.gate&&!p.mark&&!p.lanterns);
    }
  }
});

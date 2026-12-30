const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const ctx=vm.createContext({});
for(const file of ['dream-environment','shutter'])vm.runInContext(fs.readFileSync(path.join(__dirname,'../src/track/'+file+'.js'),'utf8'),ctx);
const plan=(d,type='straight',isBranchStart=false,len=24)=>ctx.shutterPlan({trackStart:d,type,isBranchStart,len},ctx.dreamProfile('dream_shutter',d+len/2,2200));
test('Shutter landmark rhythm is stable, sparse and respects all four sectors',()=>{
  vm.runInContext('Math.random=()=>{throw Error("game RNG used")}',ctx);
  const entries=Array.from({length:91},(_,i)=>plan(i*24));
  assert.ok(entries.filter(x=>x.beacon).length>=3);
  assert.ok(entries.filter(x=>x.gallery).length>=8);
  assert.ok(entries.every(x=>!x.beacon||x.coast&&!x.gallery));
  assert.ok(plan(672).gallery&&plan(1200).beacon);
  for(let d=0;d<2200;d+=19)assert.deepEqual(plan(d),plan(d));
});
test('Shutter keeps raised galleries, sea stacks and landmark towers off intersections and slopes',()=>{
  for(let d=0;d<2200;d+=13)for(const args of [['curve'],['hill'],['stairs'],['plaza'],['turn'],['fork'],['yfork'],['sideexit'],['haven'],['straight',true],['straight',false,12]]){
    const p=plan(d,...args);
    assert.ok(!p.flat&&!p.beacon&&!p.gallery&&!p.tower);
  }
});

test('only the explicit Sprint 12 URL opts out of the experiment',()=>{
  const code=fs.readFileSync(path.join(__dirname,'../src/track/shutter.js'),'utf8');
  for(const search of ['', '?shutter=125', '?shutter=12.5','?foo=1&shutter=12']){
    assert.equal(vm.runInNewContext(code+'\nshutterUseBaseline',{URLSearchParams,location:{search}}),search.endsWith('=12'));
  }
});

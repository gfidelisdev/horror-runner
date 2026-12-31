const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
function road(){
  const ctx=vm.createContext({});
  return vm.runInContext(fs.readFileSync('src/track/finale.js','utf8')+
    '\n({LAST_ROAD,finalRoadSection,finalBank,finalRoll,finalLaneFalls,finalSpawnAllowed,finalForkOffset,finalSpeed})',ctx);
}
test('all authored beats align with physical segments and the gate is reachable',()=>{
  const {LAST_ROAD:r,finalRoadSection,finalSpawnAllowed}=road();
  for(const d of [...r.forks,...r.gaps,r.drop,r.beach,r.twist,r.glass,r.fields,r.gate]){
    assert.equal(d%24,0);
    if(r.forks.includes(d)||r.gaps.includes(d)){
      for(let i=-48;i<=48;i+=24)assert.equal(finalSpawnAllowed(d+i),false);
    }
  }
  assert.deepEqual([0,150,r.drop,r.beach,r.twist,r.glass,r.fields,5000].map(finalRoadSection),
    ['exit','forest','fall','beach','twist','glass','rural','gate']);
});
test('hole masks leave one or two lanes and only kill at foot contact',()=>{
  const {finalLaneFalls}=road();
  for(let mask=1;mask<7;mask++){
    for(let i=0;i<3;i++){
      const x=(i-1)*2.4;
      assert.equal(finalLaneFalls(mask,x,0),!!(mask&(1<<i)));
      assert.equal(finalLaneFalls(mask,x,.3),false);
    }
  }
});
test('approach rolls settle before commitment and the corkscrew banks the road alone',()=>{
  const {LAST_ROAD:r,finalBank,finalRoll,finalSpeed,finalForkOffset}=road();
  for(const d of r.forks){
    assert.ok(finalRoll(d-60,false)>0);
    assert.equal(finalRoll(d-60,true),0);
    assert.equal(finalRoll(d-31,false),0);
    assert.equal(finalSpeed(d,43),16);
  }
  for(let d=r.twist;d<r.glass;d++){
    assert.equal(finalRoll(d,false),0);
    assert.ok(Math.abs(finalBank(d,true))<=.18);
  }
  assert.equal(finalBank(r.glass,false),4*Math.PI);
  assert.ok(finalForkOffset(29,1)<-8&&finalForkOffset(29,-1)>8);
  assert.ok(Math.abs(finalForkOffset(72,1))<1e-8);
});

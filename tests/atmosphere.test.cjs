const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const ctx=vm.createContext({cam:{far:260,updateProjectionMatrix(){}},FF:{},usesClassicArt:()=>false});
for(const name of ['wilderness-environment','dream-environment','finale-art','fall-art']){
  vm.runInContext(fs.readFileSync(__dirname+'/../src/track/'+name+'.js','utf8'),ctx);
}
test('The eclipse builds across the woods and retreats at the hospital',()=>{
  const cfg={id:'act4_finale'};
  assert.ok(ctx.finaleArtEnabled(cfg)&&!ctx.finaleArtEnabled({id:'woods'}));
  for(const key of ['freeRoam','editorLevel','customMapUrl','graphMap'])assert.ok(!ctx.finaleArtEnabled({...cfg,[key]:true}));
  assert.equal(ctx.finaleEclipse(500),0);
  assert.ok(ctx.finaleEclipse(2100)>.3);
  assert.equal(ctx.finaleEclipse(3800),1);
  assert.ok(ctx.finaleEclipse(4900)<.3);
});
test('Finale set dressing leaves junctions, branches and scripted volumes alone',()=>{
  const plan=(d,o={})=>ctx.finalePlan({trackStart:d,type:'straight',len:24,...o});
  assert.ok(plan(48).grove&&plan(1728).ruin&&plan(3024).deep&&plan(4300).farm&&plan(4752).gate);
  for(const options of [{special:'bridge'},{isBranchStart:true},{len:15},...['turn','curve','fork','plaza','yfork','sideexit','haven','hill'].map(type=>({type}))]){
    for(let d=0;d<=5000;d+=37)assert.equal(plan(d,options),null);
  }
});
test('Cloud veil thins before splashdown and the long horizon is reversible',()=>{
  assert.ok(ctx.fallCloudOpacity(0)>ctx.fallCloudOpacity(.55));
  assert.equal(ctx.fallCloudOpacity(1),0);
  for(const far of [260,460]){
    ctx.cam.far=far;ctx.setFallHorizon(true);ctx.setFallHorizon(true);
    assert.ok(ctx.cam.far>290+48);
    ctx.setFallHorizon(false);ctx.setFallHorizon(false);assert.equal(ctx.cam.far,far);
  }
});

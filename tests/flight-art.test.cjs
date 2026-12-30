const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const cfg={id:'act2_3_clouds'};
const scope=vm.createContext({curCfg:()=>cfg,usesClassicArt:()=>false});
for(const file of ['dream-environment','flight-art'])
  vm.runInContext(fs.readFileSync(__dirname+'/../src/track/'+file+'.js','utf8'),scope);
vm.runInContext('Math.random=()=>{throw Error("unexpected gameplay random draw")}',scope);
test('False Dawn only runs in Cloud Walk campaign',()=>{
  assert.ok(scope.flightArtEnabled());
  for(const key of ['editorLevel','customMapUrl','graphMap','freeRoam']){
    cfg[key]=true;assert.ok(!scope.flightArtEnabled());delete cfg[key];
  }
  scope.usesClassicArt=()=>true;assert.ok(!scope.flightArtEnabled());
});
test('Sparse landmarks, intrusion and false dawn follow physical distance',()=>{
  const plan=d=>scope.flightLandmark({trackStart:d,len:24,type:'straight'});
  assert.deepEqual([0,432,1008,1440,1872].map(d=>plan(d).sector),['paradise','fissures','memory','intrusion','false-dawn']);
  assert.equal(plan(24),null);
  assert.equal(scope.flightLandmark({trackStart:0,type:'curve'}),null);
  for(let d=0;d<=2000;d++){
    const {visitor,fade}=scope.flightSkyState(d);
    assert.ok(visitor>=0&&visitor<=1&&fade>=0&&fade<=1);
    if(d<1400||d>=1770)assert.equal(visitor,0);
    if(d<=1800)assert.equal(fade,0);
  }
  assert.equal(scope.flightSkyState(2000).fade,1);
});

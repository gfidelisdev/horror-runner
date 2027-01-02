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
test('Flight passages, intrusion and false dawn follow physical distance',()=>{
  const plan=d=>scope.flightPassagePlan({trackStart:d,len:24,type:'straight'});
  assert.deepEqual([0,432,1008,1440,1872].map(d=>plan(d).sector),['paradise','fissures','memory','intrusion','false-dawn']);
  assert.ok(plan(24).span);
  assert.equal(scope.flightPassagePlan({trackStart:0,type:'haven'}),null);
  for(const yaw of [-1,1]){
    const bend=scope.flightPassagePlan({trackStart:24,len:30,type:'curve',startYaw:0,endYaw:yaw});
    assert.equal(bend.side,yaw);
    assert.equal(bend.span,false);
  }
  assert.ok(scope.flightPassagePlan({trackStart:48,len:24,type:'hill'}));
  for(let d=0;d<=2000;d++){
    const {visitor,fade}=scope.flightSkyState(d);
    assert.ok(visitor>=0&&visitor<=1&&fade>=0&&fade<=1);
    if(d<1400||d>=1770)assert.equal(visitor,0);
    if(d<=1800)assert.equal(fade,0);
  }
  assert.equal(scope.flightSkyState(2000).fade,1);
});

test('Medication guides clear the collision zone, even on a center spawn',()=>{
  const ctx=vm.createContext({THREE:undefined});
  const code=fs.readFileSync(__dirname+'/../src/flight.js','utf8');
  const cfg=vm.runInContext(code.slice(code.indexOf('const FLIGHT_MED ='),code.indexOf('function triggerFlightSedation'))+'\nFLIGHT_MED',ctx);
  assert.ok(cfg.hw>1.65 && cfg.halfHeight>1.15 && cfg.hd>1);
  assert.ok(cfg.blurSeconds>2.6);
  for(let i=-36;i<=36;i++){
    const x=i/10, side=x>=0?-1:1;
    for(const offset of [-.85,0,.85]){
      const guide=side*Math.min(4.6,cfg.guide+offset);
      assert.ok(Math.abs(guide-x)>cfg.hw+.3);
    }
  }
});

test('hazard relief is dormant in daylight and ramps smoothly through red sky',()=>{
  const gain=scope.flightContrast;
  assert.equal(gain(.52,false),0);
  assert.equal(gain(.52,true),0);
  for(let i=1;i<=100;i++)assert.ok(gain(i/100,false)>=gain((i-1)/100,false));
  assert.equal(gain(1,false),1);
  assert.equal(gain(1,true),1.28);
});

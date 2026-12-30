const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const source=fs.readFileSync(__dirname+'/../src/track/madhouse-art.js','utf8');
const ctx=vm.createContext({});
vm.runInContext(source,ctx);
test('Madhouse decorations leave exits, turns, branches and stairs clear',()=>{
  for(const [biome,sector] of [['ward','admission'],['twisted','rupture'],['courtyard','cloister'],['courtyard','perimeter']]){
    for(let d=0;d<4000;d+=19)for(const extra of [{len:12},{special:'bridge'},{isBranchStart:true},...['hill','curve','stairs','haven','turn','fork','yfork','plaza','sideexit'].map(type=>({type}))]){
      const p=ctx.madhouseArtPlan({type:'straight',trackStart:d,len:24,...extra},biome,sector);
      assert.ok(!p.span&&!p.clock&&!p.gallery&&!p.tower);
    }
  }
});
test('Madhouse landmarks distinguish sectors and use track distance',()=>{
  const at=(trackStart,biome,sector)=>ctx.madhouseArtPlan({type:'straight',trackStart,len:24},biome,sector);
  assert.ok(at(120,'ward','admission').clock&&at(2880,'twisted','rupture').clock);
  assert.ok(at(192,'courtyard','cloister').gallery&&at(3360,'courtyard','perimeter').tower);
  assert.ok(!at(3360,'courtyard','garden').tower);
});
test('Courtyard sky is scoped and the original setting disables it',()=>{
  for(const search of ['','?madhouse=original','?shutter=12']){
    const cfg={biome:'courtyard'},scope=vm.createContext({URLSearchParams,location:{search},curCfg:()=>cfg,state:'play',supportsMadhouseEnvironment:()=>true});
    vm.runInContext(source,scope);
    assert.equal(scope.madhouseYardSky(),search!=='?madhouse=original');
    scope.state='title';assert.ok(!scope.madhouseYardSky());
    scope.state='play';cfg.biome='twisted';assert.ok(!scope.madhouseYardSky());
  }
});
test('ward and twisted interiors both propagate the comparison flag to decoration and root',()=>{
  const stub={GOAL:3000,EnvironmentBatch:class{finish(){return {userData:{}}}},
    THREE:{DoubleSide:2},ribbonGeo:()=>({}),urbanStrip:()=>({})};
  let decorated;
  vm.createContext(stub);
  vm.runInContext(fs.readFileSync(__dirname+'/../src/track/madhouse-environment.js','utf8')+source,stub);
  Object.assign(stub,{wardDetails:()=>{decorated=true},planMadhouseBays:()=>({sector:'test',distortion:0,bays:[]}),
    madhouseWallSpans:()=>[],madhouseColorGeo:()=>({material:{clone:()=>({})}}),buildHospitalLights:()=>{}});
  for(const biome of ['ward','twisted'])for(const active of [true,false]){
    decorated=false;
    const root=stub.buildHospitalInterior({type:'straight',len:24},{add(){}},biome,[],active);
    assert.equal(root.userData.art,active);
    assert.equal(decorated,active);
  }
});
test('the hanging garden keeps low foliage clear across differently aligned starts',()=>{
  const garden=vm.createContext({});
  for(const name of ['environment','wilderness-environment','shutter','calling','madhouse-art']){
    vm.runInContext(fs.readFileSync(__dirname+'/../src/track/'+name+'.js','utf8'),garden);
  }
  Object.assign(garden,{urbanFrame:(seg,s,side,lat)=>({lat}),shutterLantern(){},shutterRoad:()=>({})});
  let leaves=0;
  const b={shape(f,key,x,y,z,w,h,d,tint,rot={}){
    if(key!=="forestLeaf"||y-h>3.25)return;
    // The strands rotate around Z only, leaving their depth unchanged.
    const reach=rot.crown?1.32*Math.max(w,h,d):d/2;
    assert.ok(f.lat-z-reach>=3.25);
    leaves++;
  }};
  for(let d=1000;d<1960;d+=4){
    const seg={trackStart:d,type:'straight',len:24};
    garden.yardDetails(b,seg,{getObjectByName:()=>null},{},garden.madhouseArtPlan(seg,'courtyard','garden'));
  }
  assert.ok(leaves>0);
});

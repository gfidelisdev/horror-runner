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
test('The school clock reads 15:30, with unlit glass lamps',()=>{
  const lamps=[],parts=[];
  const art=vm.createContext({urbanFrameAt:()=>({}),urbanFrame:()=>({}),
    shutterPine:()=>{},wildShrub:()=>{},curCfg:()=>({id:'ch2_to_school'}),
    shutterLantern:(b,g,f,lit)=>lamps.push(lit)});
  for(const name of ['environment','calling','act-one'])
    vm.runInContext(fs.readFileSync(__dirname+'/../src/track/'+name+'.js','utf8'),art);
  art.urbanFrameAt=art.urbanFrame=()=>({});
  art.actOneCampus({shape:(f,key,x,y,z,w,h,d,tint,rot)=>{if(tint===0x2d2422)parts.push({w,angle:rot.rz});}},
    {len:24,trackStart:1944,special:'school_gate',sample:()=>({})},{});
  assert.deepEqual(lamps,[false,false]);
  assert.ok(parts[0].w>parts[1].w);
  assert.deepEqual(parts.map(p=>p.angle),[-Math.PI/2,-Math.PI/12]);
});
test('Wind integrates consistently at 30/60 FPS and slows without jumps',()=>{
  const run=(id,steps,reduced)=>{
    const art=vm.createContext({});
    vm.runInContext(fs.readFileSync(__dirname+'/../src/track/calling.js','utf8'),art);
    for(let n=0;n<steps;n++)art.advanceCloudDrift(1/steps,id,reduced);
    return vm.runInContext('cloudDrift',art);
  };
  for(const id of ['ch2_to_school','act2_0_freefall','act4_finale']){
    const speed=run(id,60,false);
    assert.ok(speed>0&&Math.abs(speed-run(id,30,false))<1e-10);
    assert.ok(Math.abs(run(id,60,true)/speed-.16)<1e-9);
  }
});
test('A bad previous camera heading cannot blank the next street or reverse a turn',()=>{
  const track=vm.createContext({});
  vm.runInContext(fs.readFileSync(__dirname+'/../src/track/geometry.js','utf8'),track);
  const follow=track.followTrackHeading;
  assert.equal(follow(NaN,.6,0,.016,false),.6);
  assert.equal(follow(NaN,NaN,.3,.016,false),.3);
  assert.equal(follow(0,0,0,.016,false),0);
  assert.ok(follow(Math.PI-.03,-Math.PI+.04,0,.016,false)>Math.PI-.03);
  assert.equal(follow(0,1,0,.05,false),.525);
});

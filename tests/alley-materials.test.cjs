const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const code=fs.readFileSync('src/track/environment.js','utf8')+'\n'+fs.readFileSync('src/track/alley-materials.js','utf8');
const c=vm.createContext({});vm.runInContext(code,c);
const run=source=>vm.runInContext(source,c);
test('G01 only accepts full-width ordinary campaign alleys',()=>{
  assert.equal(run("alleyMaterialsEligible({id:'ch1_alley',biome:'alley'},{type:'straight',len:24,lanes:3},true)"),true);
  for(const cfg of ['{id:"ch2_to_school",biome:"street"}','{id:"act2_4_cracks",biome:"dream_cracks"}','{id:"ch1_alley",biome:"alley",freeRoam:true}','{id:"ch1_alley",biome:"alley",editorLevel:{}}','{id:"ch1_alley",biome:"alley",graphMap:{}}','{id:"ch1_alley",biome:"alley",customMapUrl:"x"}']){
    assert.equal(run(`alleyMaterialsEligible(${cfg},{type:'straight',len:24,lanes:3},true)`),false);
  }
  for(const seg of ['{type:"curve",len:24}','{type:"straight",len:12}','{type:"straight",len:24,isBranchStart:true}','{type:"straight",len:24,lanes:2}','{type:"straight",len:24,special:"alley_funnel_2"}']){
    assert.equal(run(`alleyMaterialsEligible({id:'ch1_alley',biome:'alley'},${seg},true)`),false);
  }
  assert.equal(run("alleyMaterialsEligible({id:'ch1_alley',biome:'alley'},{type:'straight',len:24},false)"),false);
});
test('G01 texture masks are reproducible and have restrained moisture at the centre',()=>{
  const a=run('alleyRoadMask(128,1024)'),b=run('alleyRoadMask(128,1024)');
  assert.deepEqual(a,b);
  const avg=region=>{
    let sum=0,count=0;
    for(let y=0;y<1024;y++)for(let x=0;x<128;x++)if(region(x)){
      sum+=a[(y*128+x)*4+1];count++;
    }
    return sum/count;
  };
  assert.ok(avg(x=>x<18||x>109)>avg(x=>x>45&&x<83)*2.5);
  assert.ok(a.reduce((max,n,i)=>i%4===2?Math.max(max,n):max,0)>190);
  // Longitudinal tile boundary stays close to adjacent texels.
  let seam=0,interior=0;
  for(let x=0;x<128;x++)for(let ch=0;ch<3;ch++){
    seam+=Math.abs(a[4*x+ch]-a[4*(1023*128+x)+ch]);
    interior+=Math.abs(a[4*(511*128+x)+ch]-a[4*(512*128+x)+ch]);
  }
  assert.ok(seam/384<12&&interior/384<20,JSON.stringify({seam:seam/384,interior:interior/384}));
  const wall=run('alleyFacadeMask(64,64)');
  assert.deepEqual(wall,run('alleyFacadeMask(64,64)'));
  assert.ok(new Set(wall.filter((_,i)=>i%4===0)).size>90);
});

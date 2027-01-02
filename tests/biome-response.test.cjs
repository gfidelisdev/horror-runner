const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const env=vm.createContext({usesClassicArt:()=>false});
for(const name of ['wilderness-environment','wilderness-art'])
  vm.runInContext(fs.readFileSync('src/track/'+name+'.js','utf8'),env);
const calling={id:'act3_1_calling',biome:'act3_calling',rainFrom:1000,goal:3000};
const escape={id:'act3_2_swamp_escape',biome:'act3_swamp_rural',goal:3200};
const woods={id:'woods',biome:'woods',goal:3000};
const sample=(cfg,d,t=4,still=false)=>env.wildResponse(cfg,d,env.wildernessMix(cfg,d),1,t,still);

test('light, wind and biome weights are continuous through the wetland and deep forest boundaries',()=>{
  for(const [cfg,at] of [[calling,2000],[escape,1800],[woods,2100]]){
    let previous=sample(cfg,at-240);
    for(let d=at-239;d<=at+240;d++){
      const current=sample(cfg,d);
      assert.ok(Math.abs(current.woods+current.rural+current.swamp-1)<1e-8);
      for(const key of Object.keys(current))assert.ok(Math.abs(previous[key]-current[key])<.006,key+' at '+d);
      assert.ok(current.light>=.94 && current.light<=1.20);
      previous=current;
    }
  }
  assert.ok(sample(escape,2350).wind>sample(woods,450).wind);
  assert.ok(sample(woods,450).wind>sample(escape,500).wind);
});

test('simulation time drives gusts only and comfort keeps the scene still',()=>{
  const first=sample(escape,900);
  assert.deepEqual(first,sample(escape,900));
  assert.notEqual(first.wind,sample(escape,900,9).wind);
  assert.equal(first.light,sample(escape,900,9).light);
  assert.equal(sample(escape,900,3,true).wind,0);
  assert.deepEqual(sample(escape,900,3,true),sample(escape,900,300,true));
});

test('rain opens over 120 metres in campaign only, and protected levels do not opt in',()=>{
  for(const cfg of [calling,{id:'ch3_police_escape',biome:'city_to_woods',rainFrom:2000}]){
    assert.deepEqual([-1,0,60,120,240].map(d=>env.wildRainStrength(cfg,cfg.rainFrom+d)),[0,0,.5,1,1]);
    assert.equal(env.wildRainStrength({...cfg,freeRoam:true},cfg.rainFrom),1);
  }
  assert.equal(env.wildRainStrength(woods,300),0);
  assert.equal(env.useWildArt({id:'act2_4_cracks'}),false);
  assert.equal(sample({id:'act4_finale',biome:'act4_finale'},384),null);
  env.usesClassicArt=()=>true;
  assert.equal(env.wildRainStrength(calling,1000),1);
  env.usesClassicArt=()=>false;
});

test('the waterline stays at the inner edge on both banks through bends and taper',()=>{
  const xs=[0,3,5,5],zs=[0,4,4,6];
  const position={count:4,getX:i=>xs[i],getZ:i=>zs[i]};
  for(const side of [-1,1]){
    const uv={getX:i=>side<0?[-3,-1,-2,-1][i]:[1,3,1,2][i]};
    assert.deepEqual(Array.from(env.wildBankDepth(uv,position)),side<0?[5,0,2,0]:[0,5,0,2]);
  }
});

test('low quality omits fine foam and changing to Finale clears all shared biome controls',()=>{
  const u={biome:{value:{set(...v){this.weights=v;}}},wind:{},fineWater:{},wetWoodland:{value:1}};
  env.adaptiveGraphics={effective:'high'};
  const response=sample(escape,1800);
  env.wildSetResponse(u,response);
  assert.deepEqual(u.biome.value.weights,[0,.5,.5]);
  assert.equal(u.fineWater.value,1);
  env.adaptiveGraphics.effective='low';
  env.wildSetResponse(u,response);
  assert.equal(u.fineWater.value,0);
  assert.equal(u.wind.value,response.wind);
  env.wildSetResponse(u,null);
  assert.deepEqual(u.biome.value.weights,[0,0,0]);
  assert.equal(u.wind.value,0);
  assert.equal(u.wetWoodland.value,0);
});

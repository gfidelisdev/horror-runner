const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../src/track/environment.js'),'utf8');
const c=vm.createContext({});
vm.runInContext(source,c);
const api=vm.runInContext('({urbanDistrict,planUrbanLots,environmentSeed,environmentRandom,supportsUrbanEnvironment,URBAN_LOT_TYPES})',c);
const plain=x=>JSON.parse(JSON.stringify(x));
const seg=(d,extra={})=>({trackStart:d,len:24,type:'straight',startPos:{x:0,z:-d},...extra});
test('urban chapter scope excludes editor, custom, free roam and other chapters',()=>{
  assert.equal(api.supportsUrbanEnvironment({id:'ch1_alley'}),true);
  for(const cfg of [{id:'ch2_to_school'},{id:'act3_1_calling'},{id:'ch1_alley',graphMap:true},{id:'ch1_alley',editorLevel:{}},{id:'ch1_alley',customMapUrl:'map.glb'},{id:'ch1_alley',freeRoam:true}])
    assert.equal(api.supportsUrbanEnvironment(cfg),false);
});
test('land use follows physical progress rather than panic/bonus score; four districts',()=>{
  assert.deepEqual([0,449,450,899,900,1295,1296,1799].map(d=>api.urbanDistrict(d)),['residential','residential','commercial','commercial','mixed','mixed','service','service']);
  for(const [d,type] of [[0,'residential'],[500,'commercial'],[1000,'mixed'],[1450,'service']]){
    const types=new Set();
    for(let i=0;i<20;i++){
      const p=api.planUrbanLots(seg(d+i),1800);
      assert.equal(p.district,type);
      for(const lot of p.lots){assert.ok(api.URBAN_LOT_TYPES[type].includes(lot.type));types.add(lot.type);}
    }
    assert.ok(types.size>=3);
  }
});
test('layouts deterministic, route-sensitive and isolated from Math.random',()=>{
  vm.runInContext('Math.random=()=>{throw Error("game RNG consumed")}',c);
  const a=plain(api.planUrbanLots(seg(360))),b=plain(api.planUrbanLots(seg(360)));
  assert.deepEqual(a,b);
  assert.notDeepEqual(a,plain(api.planUrbanLots(seg(360,{startPos:{x:40,z:-360}}))));
  assert.notDeepEqual(a.lots.filter(l=>l.side===-1).map(l=>l.seed),a.lots.filter(l=>l.side===1).map(l=>l.seed));
  const r=api.environmentRandom(api.environmentSeed('key',42)),s=api.environmentRandom(api.environmentSeed('key',42));
  for(let i=0;i<100;i++)assert.equal(r(),s());
});
test('lot footprints respect segment ends and lateral envelope across 600 cases',()=>{
  for(const type of ['straight','curve','fork','turn','sideexit','plaza'])for(let i=0;i<100;i++){
    const branch=i%3===0, len=type==='turn'||type==='fork'?16:type==='sideexit'?20:type==='plaza'?22:type==='curve'?30:24;
    const p=api.planUrbanLots(seg(i*18,{type,len,isBranchStart:branch,startPos:{x:i*12,z:i*4}}));
    for(const l of p.lots){
      assert.ok(l.width>0&&l.depth>0&&l.height>0);
      assert.ok(l.setback>=5.75&&l.setback+l.depth<=10.900001);
      assert.ok(l.s-l.width/2>=0&&l.s+l.width/2<=len);
      if(branch)assert.ok(l.s-l.width/2>=12);
      if(p.junction)assert.ok(l.s+l.width/2<=5);
      if(type==='curve')assert.ok(l.width<=5.1);
    }
  }
});

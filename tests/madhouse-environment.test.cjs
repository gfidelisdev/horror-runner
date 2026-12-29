const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const c=vm.createContext({});
for(const name of ['environment.js','madhouse-environment.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,'../src/track',name),'utf8'),c);
const a=vm.runInContext('({supportsMadhouseEnvironment,madhouseSector,madhouseDistortion,madhouseWallSpans,planMadhouseBays,madhouseHalfWidth,woodlandBoundary,woodlandBlend,isWoodlandFringe})',c);
const plain=x=>JSON.parse(JSON.stringify(x));
const seg=(d,extra={})=>({trackStart:d,len:24,type:'straight',startPos:{x:0,z:-d},...extra});
test('hospital architecture is scoped to original Madhouse runner chapters',()=>{
  for(const id of ['ward','twisted','courtyard'])assert.equal(a.supportsMadhouseEnvironment({id}),true);
  for(const cfg of [{id:'dream_jacob'},{id:'ward',editorLevel:{}},{id:'ward',customMapUrl:'map'},{id:'ward',freeRoam:true},{id:'ward',graphMap:true}])
    assert.equal(a.supportsMadhouseEnvironment(cfg),false);
});
test('each Madhouse chapter has its own progression of environments',()=>{
  assert.deepEqual([0,750,1500,2250].map(d=>a.madhouseSector('ward',d,3000)),['admission','observation','service','treatment']);
  assert.deepEqual([0,1000,2300].map(d=>a.madhouseSector('twisted',d,3500)),['echo','fracture','rupture']);
  assert.deepEqual([0,1000,2100,3100].map(d=>a.madhouseSector('courtyard',d,4000)),['cloister','garden','service-yard','perimeter']);
  assert.equal(a.madhouseDistortion('ward',1000,3000),0);
  let prev=0;
  for(let d=0;d<=3500;d+=10){const v=a.madhouseDistortion('twisted',d,3500);assert.ok(v>=prev&&v<=1.000001);prev=v;
    for(const side of [-1,1])for(const y of [0,1.6,6.5])assert.ok(a.madhouseHalfWidth(seg(d),12,y,v,side)>4.9);}
});
test('deterministic room bays preserve branch mouths and clear footprint',()=>{
  vm.runInContext('Math.random=()=>{throw Error("game RNG consumed")}',c);
  assert.deepEqual(plain(a.planMadhouseBays(seg(480),'ward',3000)),plain(a.planMadhouseBays(seg(480),'ward',3000)));
  assert.notDeepEqual(plain(a.planMadhouseBays(seg(480),'ward',3000)),plain(a.planMadhouseBays(seg(480,{startPos:{x:18,z:-480}}),'ward',3000)));
  assert.deepEqual(plain(a.madhouseWallSpans(seg(0,{type:'turn',len:16,turnDir:1}),-1)),[[0,5.5]]);
  assert.deepEqual(plain(a.madhouseWallSpans(seg(0,{type:'turn',len:16,turnDir:1}),1)),[[0,16]]);
  assert.deepEqual(plain(a.madhouseWallSpans(seg(0,{type:'sideexit',len:20,sideDir:1}),-1)),[[0,4.5],[15.5,20]]);
  for(const biome of ['ward','twisted','courtyard'])for(const type of ['straight','curve','fork','turn','yfork','sideexit','plaza'])for(let i=0;i<20;i++){
    const fixture=seg(i*160,{type,len:type==='curve'?30:type==='fork'||type==='turn'?16:type==='yfork'?14:24,isBranchStart:i%3===0,sideDir:1,turnDir:-1});
    const layout=a.planMadhouseBays(fixture,biome,3500);
    for(const bay of layout.bays){
      assert.ok(bay.width>0&&Number.isFinite(bay.seed));
      const spans=a.madhouseWallSpans(fixture,bay.side);
      assert.ok(spans.some(([l,r])=>bay.s-bay.width/2>=l-1e-6&&bay.s+bay.width/2<=r+1e-6));
    }
  }
});
test('city-to-forest transitions follow distance, overlap segment boundaries, and exclude custom routes',()=>{
  for(const [biome,b] of [['city_to_woods',2000],['act3_calling',1000]]){
    const cfg={biome};
    assert.equal(a.woodlandBoundary(cfg),b);assert.equal(a.woodlandBlend(cfg,b-360),0);assert.equal(a.woodlandBlend(cfg,b+240),1);
    assert.equal(a.isWoodlandFringe(cfg,seg(b-384)),false);assert.equal(a.isWoodlandFringe(cfg,seg(b-365)),true);
    assert.equal(a.isWoodlandFringe(cfg,seg(b+240)),false);assert.equal(a.isWoodlandFringe(cfg,seg(b+230)),true);
    let last=0;for(let d=b-400;d<b+300;d++){const p=a.woodlandBlend(cfg,d);assert.ok(p>=last&&p>=0&&p<=1);last=p;}
    for(const flag of ['editorLevel','customMapUrl','graphMap','freeRoam'])assert.equal(a.woodlandBoundary({...cfg,[flag]:true}),null);
  }
  assert.equal(a.woodlandBoundary({biome:'woods'}),null);
});

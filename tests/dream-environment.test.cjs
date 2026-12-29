const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const c=vm.createContext({});
for(const name of ['environment.js','madhouse-environment.js','dream-environment.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,'../src/track',name),'utf8'),c);
const a=vm.runInContext('({supportsDreamEnvironment,supportsDreamFlight,dreamProfile,dreamSites,dreamRoadWidth,shIslandEdge,dreamSmooth,surfaceSwimPose})',c);
const plain=x=>JSON.parse(JSON.stringify(x));
const seg=(d,extra={})=>({trackStart:d,len:24,type:'straight',startPos:{x:0,z:-d},...extra});
test('Act II visual composers exclude custom maps, editor and free roam',()=>{
 for(const id of ['act2_1_jacob','act2_2_shutter','act2_4_cracks']){
  assert.equal(a.supportsDreamEnvironment({id}),true);
  for(const flag of ['editorLevel','customMapUrl','graphMap','freeRoam'])assert.equal(a.supportsDreamEnvironment({id,[flag]:true}),false);
 }
 assert.equal(a.supportsDreamEnvironment({id:'ward'}),false);
 assert.equal(a.supportsDreamFlight({id:'act2_3_clouds'}),true);
 for(const flag of ['editorLevel','customMapUrl','graphMap','freeRoam'])assert.equal(a.supportsDreamFlight({id:'act2_3_clouds',[flag]:true}),false);
});
test('five distinct dream visual themes progress on physical distance rather than score',()=>{
 assert.deepEqual([0,560,1150,1850].map(d=>a.dreamProfile('dream_jacob',d,2200).sector),['intake','machinery','inversion','deep-sedation']);
 assert.deepEqual([0,560,1150,1850].map(d=>a.dreamProfile('dream_shutter',d,2200).sector),['arrival','infirmary','cliffwalk','fogbound']);
 assert.deepEqual([0,650,1300,2000].map(d=>a.dreamProfile('dream_cracks',d,2500).sector),['clean-ward','hairline','rupture','collapse']);
 assert.deepEqual([0,560,1000,1580,1900].map(d=>a.dreamProfile('dream_clouds',d,2000).sector),['paradise','fissures','memory','intrusion','false-dawn']);
 for(const biome of ['dream_jacob','dream_cracks']){
  let prev=0;
  for(let d=0;d<=2500;d+=5){const p=a.dreamProfile(biome,d,2500);assert.ok(p.fracture>=prev&&p.fracture<=1);prev=p.fracture;}
 }
 assert.ok(a.dreamProfile('dream_clouds',1980,2000).fracture<a.dreamProfile('dream_clouds',1750,2000).fracture);
});
test('dream scenery seeds do not consume gameplay RNG and preserve junction mouths',()=>{
 vm.runInContext('Math.random=()=>{throw Error("game RNG consumed")}',c);
 for(const biome of ['dream_jacob','dream_shutter','dream_cracks']){
   assert.deepEqual(plain(a.dreamSites(seg(480),biome,2200)),plain(a.dreamSites(seg(480),biome,2200)));
   assert.notDeepEqual(plain(a.dreamSites(seg(480),biome,2200)),plain(a.dreamSites(seg(480,{startPos:{x:20,z:-480}}),biome,2200)));
   for(const type of ['straight','curve','hill','stairs','turn','fork','yfork','sideexit','plaza','haven'])for(let i=0;i<24;i++){
     const q=seg(i*100,{type,len:type==='yfork'?14:type==='turn'||type==='fork'?16:24,isBranchStart:i%3===0,sideDir:1,turnDir:-1});
     const p=a.dreamSites(q,biome,2200);
     for(const s of p.sites){
       assert.ok(s.s-s.width*.5>=0&&s.s+s.width*.5<=q.len&&s.width>0&&Number.isFinite(s.seed));
       if(q.isBranchStart)assert.ok(s.s-s.width*.5>=(biome==='dream_jacob'?10.5:14));
       if(type==='fork'||type==='yfork')assert.ok(s.s+s.width*.5<=5.5);
       if(type==='turn'&&s.side===-q.turnDir)assert.ok(s.s+s.width*.5<=5.5);
     }
     if(biome!=='dream_jacob'&&['turn','fork','yfork','sideexit','plaza'].includes(type))assert.equal(p.sites.length,0);
   }
 }
});
test('Shutter island coast narrows smoothly to a safe seawall setback',()=>{
 let prev=a.shIslandEdge(a.dreamProfile('dream_shutter',0,2200),1);
 for(let d=0;d<=2200;d+=5){
  const p=a.dreamProfile('dream_shutter',d,2200),left=a.shIslandEdge(p,-1),right=a.shIslandEdge(p,1);
  assert.ok(left>=15&&right>=7.19&&right<=13.71&&Math.abs(right-prev)<.3);
  assert.ok(a.dreamRoadWidth('dream_shutter')<right);prev=right;
 }
 assert.ok(a.shIslandEdge(a.dreamProfile('dream_shutter',1320,2200),1)<a.shIslandEdge(a.dreamProfile('dream_shutter',150,2200),1));
});

test('surface crawl alternates sides with fixed-length arms and continuous cyclic joints',()=>{
 const distance=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
 for(let i=0;i<=1000;i++){
   const phase=i/1000;
   const l=a.surfaceSwimPose(phase,-1),r=a.surfaceSwimPose(phase-.5,1);
   for(const p of [l,r]){
     assert.ok([...p.shoulder,...p.elbow,...p.wrist].every(Number.isFinite));
     assert.ok(Math.abs(distance(p.shoulder,p.elbow)-.43)<1e-9);
     assert.ok(Math.abs(distance(p.elbow,p.wrist)-.42)<1e-9);
   }
   for(const joint of ['shoulder','elbow','wrist']){
     assert.ok(distance(l[joint],[-r[joint][0],r[joint][1],r[joint][2]])<1e-9);
     assert.ok(distance(l[joint],a.surfaceSwimPose(phase+.001,-1)[joint])<.012);
   }
 }
 const reaching=a.surfaceSwimPose(0,-1),pulling=a.surfaceSwimPose(0,1);
 assert.ok(reaching.wrist[2]<pulling.wrist[2]-.20);
 assert.ok(a.surfaceSwimPose(.82,-1).wrist[1]>a.surfaceSwimPose(.43,-1).wrist[1]+.35);
});

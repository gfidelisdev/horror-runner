const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const c=vm.createContext({});
for(const name of ['environment.js','wilderness-environment.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,'../src/track',name),'utf8'),c);
const a=vm.runInContext('({supportsWildernessEnvironment,wildernessMix,wildernessSector,wildernessRoadWidth,wildernessPlan,wildSiteClear})',c);
const cfg=(id,biome,goal=3000,extra={})=>({id,biome,goal,...extra});
const cases=[cfg('woods','woods'),cfg('ch3_police_escape','city_to_woods'),cfg('act3_1_calling','act3_calling'),cfg('act3_2_swamp_escape','act3_swamp_rural',3200),cfg('act4_finale','act4_finale',5000)];
const plain=x=>JSON.parse(JSON.stringify(x));
const seg=(d,extra={})=>({trackStart:d,len:24,type:'straight',startPos:{x:0,z:-d},...extra});
test('wilderness redesign is scoped to original runner levels, preserving editors and custom/free roam modes',()=>{
 for(const q of cases){assert.equal(a.supportsWildernessEnvironment(q),true);
  for(const flag of ['editorLevel','customMapUrl','graphMap','freeRoam'])assert.equal(a.supportsWildernessEnvironment({...q,[flag]:true}),false);}
 assert.equal(a.supportsWildernessEnvironment(cfg('ward','ward')),false);
});
test('forest/swamp/rural transitions use continuous physical weights over 320 m',()=>{
 for(const [q,b,from,to] of [[cases[2],2000,'woods','swamp'],[cases[3],1800,'swamp','rural'],[cases[4],4000,'woods','rural']]){
  assert.equal(a.wildernessMix(q,b-160)[from],1);assert.equal(a.wildernessMix(q,b)[to],.5);assert.equal(a.wildernessMix(q,b+160)[to],1);
  let prev=0;
  for(let d=b-200;d<=b+200;d++){
   const m=a.wildernessMix(q,d),w=a.wildernessRoadWidth(m);
   assert.ok(m[to]>=prev&&Math.abs(m.woods+m.swamp+m.rural-1)<1e-8&&w>=4.999999&&w<=5.400001);prev=m[to];
  }
 }
});
test('chapter-specific landmark themes are distinct and approach original endings',()=>{
 assert.deepEqual([100,1400,2600,3900,4500,4850].map(d=>a.wildernessSector(cases[4],d)),['old-growth','broken-forest','nightmare-grove','forest-edge','farmsteads','madhouse-approach']);
 assert.deepEqual([100,950,1800,2500,3050].map(d=>a.wildernessSector(cases[3],d)),['blackwater','ruined-crossing','drainage','farmsteads','madhouse-approach']);
 assert.equal(a.wildernessSector(cases[1],2900),'clearing-approach');
 assert.equal(a.wildernessSector(cases[2],2850),'ancient-mire');
});
test('seeded layouts are independent of gameplay randomness, respect branch mouths, and have depth/biome variation',()=>{
 vm.runInContext('Math.random=()=>{throw Error("game RNG consumed")}',c);
 for(const q of cases){
  const p=a.wildernessPlan(seg(500),q);
  assert.deepEqual(plain(p),plain(a.wildernessPlan(seg(500),q)));
  assert.notDeepEqual(plain(p.slots),plain(a.wildernessPlan(seg(500,{startPos:{x:18,z:-500}}),q).slots));
  for(const type of ['straight','curve','hill','fork','turn','yfork','sideexit','plaza','haven'])for(let i=0;i<36;i++){
   const s=seg(i*q.goal/36,{type,len:type==='yfork'?14:type==='curve'?30:24,isBranchStart:i%4===0});
   const l=a.wildernessPlan(s,q);
   assert.ok(l.slots.length<=40);
   for(const x of l.slots){
    assert.ok(x.lat>=7.5&&x.lat<25&&x.s>=l.from&&x.s<=s.len&&Number.isFinite(x.seed)&&['woods','swamp','rural'].includes(x.habitat));
    assert.ok(!s.isBranchStart||x.s>=14);
   }
   if(['fork','turn','yfork','sideexit','plaza'].includes(type))assert.equal(l.slots.length,0);
  }
 }
 assert.equal(a.wildernessPlan(seg(3000,{special:'clearing'}),cases[1]).slots.length,0);
 const forest=a.wildernessPlan(seg(100),cases[0]);
 assert.ok(new Set(forest.slots.map(x=>x.band)).size===3);
});
test('site clearance excludes unsafe setbacks, junctions and overlap with existing route',()=>{
 assert.equal(a.wildSiteClear(seg(0),10,1,4.1,1),false);
 assert.equal(a.wildSiteClear(seg(0,{type:'yfork'}),10,1,10,1),false);
 assert.equal(a.wildSiteClear(seg(0,{isBranchStart:true}),10,1,10,1),false);
 assert.equal(a.wildSiteClear(seg(0),12,1,8,2),true);
 const makeVector=(x,y,z)=>({x,y,z,clone(){return makeVector(this.x,this.y,this.z)},addScaledVector(v,k){this.x+=v.x*k;this.y+=v.y*k;this.z+=v.z*k;return this;}});
 c.segs=[{startPos:{x:9,y:0,z:0},len:24,samples:[{pos:{x:9,y:0,z:0}},{pos:{x:9,y:0,z:-24}}]}];
 const s=seg(0,{sample:d=>({pos:makeVector(0,0,-d),right:{x:1,y:0,z:0}})});
 assert.equal(a.wildSiteClear(s,12,1,8,2),false);
 assert.equal(a.wildSiteClear(s,12,-1,8,2),true);
});

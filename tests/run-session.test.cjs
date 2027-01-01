const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const plain = value => JSON.parse(JSON.stringify(value));

class Vector3 {
  constructor(x = 0, y = 0, z = 0) { Object.assign(this, { x,y,z }); }
  clone() { return new Vector3(this.x,this.y,this.z); }
  lerpVectors(a,b,t) { this.x=a.x+(b.x-a.x)*t;this.y=a.y+(b.y-a.y)*t;this.z=a.z+(b.z-a.z)*t;return this; }
  addScaledVector(v,n) { this.x+=v.x*n; this.y+=v.y*n; this.z+=v.z*n; return this; }
}
class Group {
  constructor() { this.children=[]; this.parent=null; }
  add(item) { if (item.parent) item.parent.remove(item); this.children.push(item); item.parent=this; }
  remove(item) { this.children=this.children.filter(x=>x!==item); item.parent=null; }
  traverse(fn) { fn(this); for (const item of this.children) item.traverse ? item.traverse(fn) : fn(item); }
}
const geometry = () => ({ isBufferGeometry:true, calls:0, dispose(){this.calls++;} });
const material = map => ({ isMaterial:true, map, calls:0, dispose(){this.calls++;} });
const texture = () => ({ isTexture:true, calls:0, dispose(){this.calls++;} });
const mesh = (geometry,material) => Object.assign(new Group(), { geometry, material });

function trackContext(cfg = {biome:'act3_calling'}) {
  const scene = new Group(), spawned = [], built = [], pending = [];
  const c = vm.createContext({
    THREE:{ Vector3, Group, GLTFLoader:class {load(url,cb){pending.push(cb);}} },
    cfg, scene, GOAL:3000, dist:0, curSeg:null, segS:0, nextSegDist:0, havenSpawned:false,
    segId:0, curYaw:0, camYaw:0, TL:24, N_SUB:2, obs:[], sigs:[],
    curCfg:()=>c.cfg, rnd:()=>.01, buildSegMesh:s=>{s.group.add(mesh(geometry(),material())); built.push(s);},
    spawnOnSeg:s=>spawned.push(s), console
  });
  for (const f of ['src/game/resources.js','src/track/geometry.js','src/track.js']) vm.runInContext(read(f),c);
  return { c, scene, spawned, built, pending, run: expr=>vm.runInContext(expr,c) };
}

test('checkpoint rebuild anchors track in correct biome and provides a safe starting stretch',()=>{
  const {run,spawned} = trackContext();
  run('dist = 1500; initTrack(1500)');
  assert.equal(run('curSeg.trackStart'),1500);
  assert.equal(run('resolveBiome(curCfg().biome,curSeg.trackStart)'),'woods');
  assert.equal(run('curSeg.next.trackStart'),1524);
  assert.ok(spawned.length>0);
  assert.ok(spawned.every(s=>s.trackStart+s.len>1540));
  run('initTrack(0)');
  assert.equal(run('curSeg.trackStart'),0);
  assert.equal(run('resolveBiome(curCfg().biome,curSeg.trackStart)'),'street');
});

test('procedural branch alternatives use the same distance and abandoned lookahead cannot advance a chosen route',()=>{
  const {run}=trackContext({biome:'woods'});
  run(`nextSegDist=200; const fork=makeSeg('fork',new THREE.Vector3(),0);
    spawnNextFrom(fork); const left=fork.branches["1"],right=fork.branches["-1"];
    nextSegDist=2200; const chosenNext=spawnNextFrom(left);`);
  assert.equal(run('left.trackStart'),212);
  assert.equal(run('right.trackStart'),212);
  assert.equal(run('chosenNext.trackStart'),236);
});

test('recent previous segments return signed distance; next segments and cycles are safe',()=>{
  const {run}=trackContext();
  run(`const a={len:24},b={len:24},c1={len:24},d={len:24};
    a.next=b; b.next=c1; c1.next=d; d.next=b;
    curSeg=a; segS=21; recordTrackTransition(a,b); curSeg=b; segS=3;`);
  assert.equal(run('segDistFromPlayer(a,21)'),-6);
  assert.equal(run('segDistFromPlayer(c1,2)'),23);
  assert.equal(run('segDistFromPlayer(d,2)'),47);
  assert.equal(run('segDistFromPlayer({len:10},1)'),Infinity);
  run('recordTrackTransition(b,c1);curSeg=c1;segS=2');
  assert.equal(run('segDistFromPlayer(a,21)'),-29);
  run('const j={len:16,type:"fork"},branch={len:24};recordTrackTransition(j,branch,15.5,1);curSeg=branch;segS=3');
  assert.equal(run('segDistFromPlayer(j,14)'),-3.5);
  run('curSeg=null');
  assert.equal(run('segDistFromPlayer(a,1)'),Infinity);
});

test('track resource reference counting protects shared palettes and disposes exclusive resources exactly once',()=>{
  const {c,run,scene}=trackContext();
  const shared=geometry(), tx=texture(), m=material(tx), exclusive=geometry();
  const a=mesh(shared,m), b=mesh(shared,m), disposable=mesh(exclusive,material());
  Object.assign(c,{a,b,shared,tx,m,exclusive,disposable});
  run('protectTrackResources(shared); scene.add(ownTrackRoot(a));scene.add(ownTrackRoot(b));scene.add(ownTrackRoot(disposable))');
  run('releaseTrackRoot(a)');
  assert.equal(m.calls,0); assert.equal(tx.calls,0); assert.equal(shared.calls,0);
  run('releaseTrackRoot(b);releaseTrackRoot(disposable);releaseTrackRoot(disposable)');
  assert.equal(m.calls,1); assert.equal(tx.calls,1); assert.equal(shared.calls,0);
  assert.equal(exclusive.calls,1); assert.equal(scene.children.length,0);
  assert.equal(run('trackResourceRefs.size'),0);
});

test('retiring old segments removes associated obstacles and collectibles and breaks parent chains',()=>{
  const {c,run,scene}=trackContext({biome:'woods'});
  Object.assign(c,{a:mesh(geometry(),material()),b:mesh(geometry(),material())});
  run(`const old={group:ownTrackRoot(new THREE.Group()),len:24},current={group:ownTrackRoot(new THREE.Group()),len:24,parent:old};
    old.next=current; segs.push(old,current);curSeg=current;scene.add(old.group);scene.add(current.group);
    obs.push({m:ownTrackRoot(a),seg:old}); sigs.push({m:ownTrackRoot(b),seg:old});scene.add(a);scene.add(b);
    recordTrackTransition(old,current); retireTrackSegment(old);`);
  assert.equal(c.obs.length,0); assert.equal(c.sigs.length,0);
  assert.equal(run('segs.length'),1);assert.equal(run('current.parent'),null);
  assert.equal(run('old.next'),null);assert.equal(run('traversedTrack.length'),0);
  assert.equal(c.a.geometry.calls,1);assert.equal(c.b.geometry.calls,1);
  assert.equal(scene.children.length,1);
});

test('hundreds of streamed segments and ten resets keep dynamic ownership bounded',()=>{
  const {run,c,scene}=trackContext({biome:'woods'});
  run(`for(let attempt=0;attempt<10;attempt++){
    dist=0; initTrack();
    for(let step=0; step<150 && curSeg.next; step++){
      const prev=curSeg;curSeg=curSeg.next;recordTrackTransition(prev,curSeg);segS=0;
      ensureTrackAhead();pruneTrackSegments(14);
      if (segs.length>14 || trackResourceRoots.size>14 || traversedTrack.length>8) throw Error('unbounded');
    }
    clearTrack();
    if(trackResourceRoots.size || trackResourceRefs.size || segs.length || traversedTrack.length) throw Error('leak');
  }`);
  assert.equal(scene.children.length,0);assert.equal(c.obs.length,0);
});

test('stale custom map load is discarded after another run begins',()=>{
  const {run,c,pending,scene}=trackContext({biome:'woods',customMapUrl:'test.glb'});
  run('initTrack()');
  const stale=mesh(geometry(),material());
  c.cfg={biome:'woods'};
  run('initTrack()');
  pending[0]({scene:stale});
  assert.equal(stale.parent,null); assert.equal(stale.geometry.calls,1);
  assert.equal(run('customMapGroup'),null);assert.ok(scene.children.length>0);
});

function flowContext(){
  let id=0;
  const timers=new Map(), cleared=new Set(), nodes={};
  const node=()=>({ classList:{add(){},remove(){},toggle(){}}, setAttribute(){}, style:{} });
  const video=Object.assign(node(),{readyState:0,pause(){},load(){},removeAttribute(){this.src='';},play(){return Promise.resolve();}});
  nodes.cutsceneVid=video;
  const c=vm.createContext({THREE:{Color:class{}},GOAL:3000,LV:1,timeLeft:70,state:'play',paused:false,
    setTimeout:fn=>{const n=++id;timers.set(n,fn);return n;},clearTimeout:n=>cleared.add(n),
    $:id=>nodes[id]||(nodes[id]=node()),window:{addEventListener(){},removeEventListener(){}},
    performance:{now:()=>1000},console,document:{activeElement:null},
    localStorage:{getItem:()=>null,setItem(){}},captureForkCheckpoint:()=>({memory:{risk:1,flight:2}})});
  vm.runInContext(read('src/game/flow.js'),c);
  vm.runInContext('syncHudVisibility=()=>{};',c);
  return {run:source=>vm.runInContext(source,c),cleared,timers,video,c};
}

test('session cancellation guards even a queued callback and permits tasks in new run',()=>{
  const {run,timers,cleared}=flowContext();
  run('let hits=0; const old=scheduleRunTask(()=>hits++,100); beginRunSession(); const fresh=scheduleRunTask(()=>hits+=10,100)');
  assert.ok(cleared.has(1));
  timers.get(1)(); timers.get(2)();
  assert.equal(run('hits'),10);
  assert.equal(run('runTimers.size'),0);
});
test('checkpoint snapshot retains route and time, and excludes modes that cannot rebuild safely',()=>{
  const {run}=flowContext();
  run('captureRunCheckpoint()');
  assert.deepEqual(plain(run('checkpointSnapshot')),{distance:1500,timeLeft:70,route:{memory:{risk:1,flight:2}}});
  assert.equal(run('supportsCheckpoint({biome:"woods"})'),true);
  assert.equal(run('supportsCheckpoint({id:"act4_finale",endingOnWin:true})'),true);
  run('captureRunCheckpoint(2340)');
  assert.equal(run('_checkpointDist'),2340);
  assert.equal(run('checkpointSnapshot.distance'),2340);
  for(const flag of ['endingOnWin','freefall','freeRoam','graphMap','editorLevel','customMapUrl']) assert.equal(run('supportsCheckpoint({'+flag+':true})'),false);
  run('clearRunCheckpoint()');
  assert.equal(run('_checkpointDist'),0);assert.equal(run('checkpointSnapshot'),null);
});

test('previous video timers/events cannot skip or finish a newer sequence',async()=>{
  const {run,timers,cleared,video}=flowContext();
  run("let completed=0; playVideoCutscene(['old1','old2'],()=>completed+=1)");
  const staleEnd=video.onended;
  const staleError=video.onerror;
  run("playVideoCutscene(['new1','new2'],()=>completed+=10)");
  assert.equal(video.src,'new1');assert.ok(cleared.has(1));
  timers.get(1)();staleEnd();staleError();
  assert.equal(video.src,'new1');
  const newEnd=video.onended;
  newEnd();assert.equal(video.src,'new2');
  newEnd();assert.equal(video.src,'new2');
  video.onended();
  assert.equal(run('completed'),10);
  assert.equal(run('_vidLoadGuard'),null);
});

test('fork checkpoint restores the snapshot rather than choices made after it',()=>{
  const c=vm.createContext({$:()=>null,document:{querySelector:()=>null},console});
  vm.runInContext(read('src/forks.js'),c);
  const run=source=>vm.runInContext(source,c);
  run('routeMemory={risk:1,flight:2};activeForkStretch={startDist:1400,endDist:1640,fragmentId:"test",profile:{len:240}};const cp=captureForkCheckpoint();routeMemory.risk=9;activeForkStretch=null;restoreForkCheckpoint(cp)');
  assert.deepEqual(plain(run('routeMemory')),{risk:1,flight:2});
  assert.equal(run('activeForkStretch.fragmentId'),'test');
  assert.equal(run('activeForkStretch.endDist'),1640);
});


test('alley score bonuses cannot skip the two-lane and one-lane approaches to the end wall',()=>{
  const {run,c}=trackContext({biome:'alley'});
  c.GOAL=1800;c.dist=1799;
  run("const early=makeSeg('straight',new THREE.Vector3(),0,{trackStart:1450}); const after=spawnNextFrom(early)");
  assert.notEqual(run('after.type'),'haven');
  assert.equal(run('after.special'),null);
  run(`let tail=makeSeg('straight',new THREE.Vector3(),0,{trackStart:1660});
    const sequence=[];
    for(let i=0;i<10&&tail.type!=='haven';i++){tail=spawnNextFrom(tail);sequence.push(tail);}
  `);
  const a=plain(run("sequence.map(s=>({special:s.special,lanes:s.lanes,start:alleyWallHalfWidth(s,0),end:alleyWallHalfWidth(s,1),type:s.type,at:s.trackStart}))"));
  assert.ok(a[0].special==='alley_funnel_2'&&a[0].lanes===2);
  assert.ok(a.some(s=>s.special==='alley_funnel_1'&&s.lanes===1));
  assert.equal(a.at(-1).special,'alley_deadend');
  assert.equal(a.at(-1).type,'haven');
  assert.ok(a.at(-1).at>=1800);
  for(let i=1;i<a.length;i++)assert.ok(Math.abs(a[i].start-a[i-1].end)<1e-6);
  assert.ok(a[0].start>a[0].end&&a.at(-1).end<a[0].end);
});
test('even after a late branch the alley finale cannot bypass either narrowing stage',()=>{
  const {run,c}=trackContext({biome:'alley'});c.GOAL=1800;c.dist=1800;
  run(`const late=makeSeg('straight', new THREE.Vector3(),0,{trackStart:1798,isBranchStart:true});
    const two=spawnNextFrom(late);const one=spawnNextFrom(two);const wall=spawnNextFrom(one)`);
  assert.deepEqual(plain(run('[two.special,one.special,wall.special]')),['alley_funnel_2','alley_funnel_1','alley_deadend']);
  assert.deepEqual(plain(run('[two.lanes,one.lanes,wall.lanes]')),[2,1,1]);
});

test('funnel facades have continuous coverage, asymmetry, varied heights and independent visual rhythm',()=>{
  const c=vm.createContext({});
  vm.runInContext(read('src/track/setpieces.js'),c);
  for(const invalid of ['NaN','undefined','Infinity']){
    assert.deepEqual(plain(vm.runInContext(`alleyFacadeLayout(${invalid},24,1)`,c)),plain(vm.runInContext('alleyFacadeLayout(0,24,1)',c)));
  }
  let previous;
  for(const start of [1670,1694,1718,1742,1766,1790]){
    const layouts=plain(vm.runInContext(`[-1,1].map(s=>alleyFacadeLayout(${start},24,s))`,c));
    const repeat=plain(vm.runInContext(`[-1,1].map(s=>alleyFacadeLayout(${start},24,s))`,c));
    assert.deepEqual(layouts,repeat);
    assert.notDeepEqual(layouts[0],layouts[1]);
    const types=layouts.map(side=>side.map(b=>b.type));
    if(previous)assert.notDeepEqual(types,previous);
    previous=types;
    assert.ok(new Set(layouts.flat().map(b=>b.type)).size>=4);
    for(const layout of layouts){
      assert.equal(layout[0].from,0);
      assert.equal(layout.at(-1).to,24);
      assert.ok(Math.max(...layout.map(b=>b.height))-Math.min(...layout.map(b=>b.height))>.65);
      for(const [i,bay] of layout.entries()){
        assert.ok(bay.to>bay.from && bay.height>=4.2 && bay.height<=7.9);
        if(i){assert.equal(bay.from,layout[i-1].to);assert.notEqual(bay.type,layout[i-1].type);}
      }
    }
  }
});

test('alley smoke start at 1670 keeps physical tile distances through the dead end',()=>{
  const {run,c}=trackContext({biome:'alley'});
  c.GOAL=1800;c.dist=1799;
  run('initTrack(1670)');
  const stages=plain(run('segs.map(s=>[s.trackStart,s.lanes,s.special])'));
  assert.deepEqual(stages.map(s=>s[0]),[1670,1694,1718,1742,1766,1790,1814]);
  assert.deepEqual(stages.map(s=>s[1]),[3,2,2,2,1,1,1]);
  assert.equal(stages.at(-1)[2],'alley_deadend');
});

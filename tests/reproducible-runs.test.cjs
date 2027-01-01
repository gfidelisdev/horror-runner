const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const read = path => fs.readFileSync(path, 'utf8');
const plain = value => JSON.parse(JSON.stringify(value));

function fixture() {
  const nodes = {}, writes = [];
  function element() {
    const classes = new Set();
    return {
      classList:{add:k=>classes.add(k),remove:k=>classes.delete(k),contains:k=>classes.has(k)},
      style:{}, focus(){}, select(){}, reportValidity(){return true;},
      showModal(){this.open=true;},close(){this.open=false;},replaceChildren(){},appendChild(){}
    };
  }
  const c = vm.createContext({
    document:{querySelector:()=>null,createElement:element}, Option:class{}, console,
    $:id=>nodes[id] ||= element(), THREE:{Color:class{}},
    localStorage:{getItem:()=>null,setItem:key=>writes.push(key)},
    state:'title', LV:13, GOAL:5000, difficultyMode:'normal', paused:false, immortal:true,
    checkpointsEnabled:true, FP:false, dist:0, t:0, keysDown:{}, segS:0, obs:[], curSeg:null,
    P:{rotation:{set(){}},scale:{setScalar(){}}},bedGroup:{},finaleCaptureGroup:{},
    wardShadowGroup:{position:{set(){}}},rainLines:{},bullies:[],cops:[],
    audio(){}, clearTouchGesture(){}, setTrackYaw(){}, ensureTrackAhead(){},
    normalizeRunnerLaneIndex:x=>x, writes
  });
  const run = code => vm.runInContext(code, c);
  for(const path of ['src/config.js','src/game/runs.js','src/track/finale.js','src/game/flow.js',
    'src/forks.js','src/debug.js']) run(read(path));
  run(read('src/game/input.js').split('// UI Bindings')[0]);
  // Keep the actual reset, fork planning, action handlers, parser and F9
  // controls. Stub only rendering, audio and the physical segment mesh.
  run(`
    function curCfg(){return LVC[LV]}
    applyLevel=n=>{LV=n;GOAL=curCfg().goal};
    initTrack=offset=>initFinalRoad(offset);
    nextFinalPiece=(prev,d)=>({trackStart:d,len:24,sample:()=>({yaw:0})});
    stopVideoCutscene=syncHudVisibility=syncRouteHud=setHesitationUI=()=>{};
    const TUT={};
  `);
  return run;
}

test('stream draws are stable, isolated, and do not replace Math.random',()=>{
  const run=fixture();
  const sequence=run(`(seed,noise)=>{
    const r=createRunRandom(seed);
    for(let i=0;i<noise;i++){r.scenery();r.effects();r.reactions();}
    return [r.route(),r.obstacles(),r.enemies(),r.events(),r.weapon()];
  }`);
  for(const seed of [0,1,4294967295]){
    const sample=sequence(seed,0);
    assert.deepEqual(sample,sequence(seed,3000));
    assert.ok(sample.every(n=>n>=0&&n<1));
    assert.equal(new Set(sample).size,sample.length);
  }
  assert.notDeepEqual(sequence(1,0),sequence(2,0));
  assert.match(run('String(Math.random)'),/native code/);
});

test('F9 exports physical distance, resets actions, retries the same encounter and leaves settings and saves alone',()=>{
  const run=fixture();
  run(`toggleDebugMenu(true);
    $('debugLevel').value='act4_finale';$('debugLevel').onchange();
    $('debugStyle').value='story';$('debugOffset').value=340;$('debugSeed').value=0;
    $('debugStart').onclick();`);
  const course=run('JSON.stringify(captureFinalRoadCheckpoint())');
  run(`dist=401;t=1.75;dodge(-1);jump();chooseBranch(1);
    toggleDebugMenu(true);$('debugExport').onclick();`);
  const packet=JSON.parse(run("$('debugJson').value"));
  assert.equal(packet.seed,0);
  assert.equal(packet.offset,340);
  assert.equal(packet.snapshot.score,401);
  assert.equal(packet.snapshot.physical,340);
  assert.deepEqual(packet.actions.map(a=>a.action),['left','jump','branch-right']);
  assert.ok(packet.actions.every(a=>a.ms===1750&&a.metres===340));
  run(`$('debugJson').value='{';$('debugImport').onclick();`);
  assert.equal(run('isDebugOpen() && dist===401'),true);
  run(`$('debugJson').value=${JSON.stringify(JSON.stringify(packet))};$('debugImport').onclick();`);
  for(const retry of [false,true]){
    if(retry)run('retryRun()');
    assert.equal(run('JSON.stringify(captureFinalRoadCheckpoint())'),course);
    assert.deepEqual(plain(run('[debugRun,immortal,FP,dist,runTrace.seed,runTrace.actions.length]')),[true,true,false,340,0,0]);
    run("completeActiveStoryChapter();collectFragment('frag_1')");
    assert.deepEqual(plain(run('writes')),[]);
  }
  run("start(13,false,'act4_finale')");
  assert.equal(run('debugRun'),false);
  assert.equal(run('dist'),0);
});

test('checkpoint retry keeps its seed and saved route with ordinary progress enabled',()=>{
  const run=fixture();
  run("start(13,false,'act4_finale',{seed:123});captureRunCheckpoint(2340)");
  const saved=run('JSON.stringify(checkpointSnapshot.finalRoad)');
  run('finalRun.gaps[0].mask=0;retryRun(13,true)');
  assert.deepEqual(plain(run('[debugRun,runTrace.seed,runTrace.checkpoint,dist]')),[false,123,true,2340]);
  assert.equal(run('JSON.stringify(finalRun.gaps)'),JSON.stringify(JSON.parse(saved).gaps));
});

test('invalid packets are rejected, extra JSON never controls the game',()=>{
  const run=fixture(),parse=run('text=>parseEncounter(text,LVC,difficultyMode)');
  const good={version:1,seed:0,level:'woods',chapter:null,difficulty:'normal',offset:0};
  for(const change of [{version:2},{level:'unknown'},{seed:-1},{seed:4294967296},{seed:1.1},{seed:'0'},
    {offset:-1},{offset:2999},{offset:null},{chapter:'act4_finale'},{difficulty:'story'},
    {level:'act2_0_freefall',offset:30}]){
    assert.throws(()=>parse(JSON.stringify({...good,...change})));
  }
  assert.throws(()=>parse(' '.repeat(262145)));
  const params=parse(JSON.stringify({...good,immortal:false,actions:['jump'],speed:999}));
  assert.deepEqual(plain(params),{level:'woods',chapter:null,seed:0,offset:0});
});

test('diagnostics are bounded and suspended when play is paused',()=>{
  const run=fixture();
  run("start(13);paused=true;recordRunAction('jump')");
  assert.equal(run('runTrace.actions.length'),0);
  run("paused=false;for(let i=0;i<3000;i++)recordRunAction('left')");
  assert.equal(run('runTrace.actions.length===RUN_ACTION_LIMIT && runTrace.truncated'),true);
});

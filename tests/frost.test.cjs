const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const api=vm.runInNewContext(['config','track/dream-environment','track/frost-school','track/frost','game/pacing','game/sprint'].map(name=>
  fs.readFileSync(path.join(__dirname,'../src/'+name+'.js'),'utf8')).join('\n')+
  '\n;({LVC,frostProp,schoolLobby,schoolRise,schoolForkAt,schoolFlightAt,frostPiece,frostSector,frostCanSpawn,physicalRunnerTargetSpeed,frostAtExit,frostDistance,frostEnemyX,frostBeat,runnerPacingSpec,planRunnerEncounter,DIFFICULTY_PRESETS})');
const {frostPiece,frostSector,frostCanSpawn,LVC}=api;
test('Frosted Glass has an uninterrupted straight school and a reachable cell at 2.2 km',()=>{
  assert.equal(LVC[7].next,16);
  assert.equal(LVC[16].next,9);
  assert.deepEqual([0,456,1100,1550,1632,2184].map(frostSector),['ward','garden','school','loop','return','cell']);
  for(let d=1080;d<1536;d+=24)assert.equal(frostPiece(d).type,'straight');
  assert.equal(frostPiece(2184).type,'haven');
  assert.equal(2184+frostPiece(2184).len*.52,LVC[16].goal);
  for(const d of [240,1080,1500,1615,1632,2160,2184])assert.equal(frostCanSpawn(d),false);
  for(const d of [120,600,1344,1740])assert.equal(frostCanSpawn(d),true);
});
test('the roundabout reaches the same doorway with a reversed heading',()=>{
  let x=0,z=0,yaw=0,d=1536;
  for(let i=0;i<7;i++){
    const {dYaw,len}=frostPiece(d);
    for(let j=0;j<12;j++){
      x-=Math.sin(yaw+dYaw/24)*len/12;
      z-=Math.cos(yaw+dYaw/24)*len/12;
      yaw+=dYaw/12;
    }
    d+=len;
  }
  assert.ok(Math.hypot(x,z)<1e-8 && Math.abs(yaw-Math.PI)<1e-8 && Math.abs(d-1632)<1e-8);
});
test('Fractured Glass retains the island and sets a faster pace before Finale',()=>{
  assert.equal(LVC[3].next,17);
  assert.equal(LVC[17].biome,LVC[8].biome);
  assert.equal(LVC[17].next,13);
  for(const d of [0,500,1200,2100]){
    const speed=i=>api.physicalRunnerTargetSpeed(LVC[i],d,LVC[i].goal);
    assert.ok(speed(17)>speed(8));
  }
});

test('the garden opens at 240 m and the school checkpoint cannot end the run',()=>{
  assert.equal(frostSector(239.99),'ward');
  assert.equal(frostSector(240),'garden');
  const goal=LVC[16].goal;
  assert.equal(goal,2200);
  assert.equal(api.frostAtExit({type:'haven',trackStart:1080},20,goal),false);
  let d=0;
  for(let i=0;i<110;i++){
    const seg={...frostPiece(d),trackStart:d};
    if(seg.type==='haven'){
      assert.equal(d,2184);
      assert.equal(api.frostAtExit(seg,15.9,goal),false);
      assert.ok(api.frostAtExit(seg,16,goal));
      assert.equal(api.frostDistance(seg,17,goal),goal);
      return;
    }
    assert.equal(api.frostAtExit(seg,seg.len,goal),false);
    d+=seg.len;
    if(Math.abs(d-1632)<.001)d=1632;
  }
  assert.fail('missing room 4B');
});
test('the window commits to the indicated lane well before contact',()=>{
  for(const side of [-1,1])for(let i=0;i<10;i++){
    const beat=api.frostBeat(i,side);
    if(beat.action!=='enemy')continue;
    assert.notEqual(beat.safe,beat.target);
    for(const ds of [22,16,4,.1,-.5])assert.equal(api.frostEnemyX(side,beat.target,ds),beat.target);
  }
});
test('a continuous low rail, suspended gate and partition keep a playable route on each preset',()=>{
  for(const preset of Object.values(api.DIFFICULTY_PRESETS))for(const distance of [60,480,1130,1840,2100]){
    const spec=api.runnerPacingSpec(LVC[16],{distance,preset});
    for(const [hw,x,yb,yt,action] of [[3.79,0,0,.85,'jump'],[3.79,0,1.15,3.3,'duck'],[2.25,1.2,0,2.44,'stand']]){
      const plan=api.planRunnerEncounter([{hw,x,yb,yt,s:12,hd:.37}],[-2.4,0,2.4],spec);
      assert.equal(plan.removed.length,0);
      const options=plan.rows[0].options;
      assert.ok(options.every(o=>o.action===action));
      if(action==='stand')assert.deepEqual(Array.from(options,o=>o.x),[-2.4]);
    }
  }
});

test('school forks are optional and all three paths reach the roundabout',()=>{
  assert.equal(api.schoolForkAt(1152,'ground'),1);
  assert.equal(api.schoolForkAt(1272,'ground'),0);
  assert.equal(api.schoolForkAt(1272,'upper'),-1);
  for(const [route,expected] of [['ground',0],['upper',6],['tower',60]]){
    let elevation=0;
    for(let d=1080;d<1536;d+=24){
      const path=d<1296 && route==='tower'?'upper':route;
      if(api.schoolFlightAt(d,path))elevation+=api.schoolRise(24);
    }
    assert.equal(elevation,expected);
    assert.equal(api.schoolFlightAt(1512,route),false);
  }
  assert.deepEqual([0,2,12,22,24].map(api.schoolRise),[0,0,3,6,6]);
});

test('partial obstacles support evasion or a timed move, paired cabinets leave the middle clear',()=>{
  const actions=new Set(Array.from({length:32},(_,i)=>api.frostBeat(i,1).action));
  assert.deepEqual([...actions].sort(),['ambush','duck','enemy','hurdle','jump','lintel','passage','split']);
  for(const preset of Object.values(api.DIFFICULTY_PRESETS)){
    const spec=api.runnerPacingSpec(LVC[16],{distance:1360,preset});
    for(const side of [-1,1]){
      for(const [yb,yt,move] of [[0,.86,'jump'],[1.14,3.1,'duck']]){
        const plan=api.planRunnerEncounter([{s:12,hd:.49,hw:2.24,x:side*-1.2,yb,yt}],[-2.4,0,2.4],spec);
        assert.equal(plan.removed.length,0);
        assert.ok(plan.rows[0].options.every(o=>o.action===(o.x===side*2.4?'stand':move)));
      }
    }
    const pair=[-2.4,2.4].map(x=>({s:12,hd:.49,hw:.99,x,yb:0,yt:2.8}));
    const plan=api.planRunnerEncounter(pair,[-2.4,0,2.4],spec);
    assert.equal(plan.removed.length,0);
    assert.deepEqual(Array.from(plan.rows[0].options,o=>o.x),[0]);
  }
});

test('Vidro Fosco uses the campaign floor and retains its gradual boost before sprint',()=>{
  const cfg=LVC[16];
  for(const d of [0,120,600,1100,1464,1900,2100]){
    const target=c=>api.physicalRunnerTargetSpeed(c,d,c.goal);
    const intro=d<300?.88+.12*d/300:1;
    const boost=8.4*Math.max(0,Math.min(1,(d-250)/1650));
    assert.ok(Math.abs(target(cfg)-(18*intro+boost))<1e-8);
  }
});
test('each architecture has its own physical barriers, with no route lines in the lobby',()=>{
  for(const [trackStart,schoolRoute,flightSteps,expected] of [
    [120,'ground',false,['stretchers','duct','screens']],
    [504,'ground',false,['flowerbed','arbor','hedge']],
    [1200,'ground',false,['desks','blackboard','lockers']],
    [1320,'upper',false,['books','shelf','bookcase']],
    [1320,'tower',true,['railing','slab','rubble']],
    [1800,'tower',false,['stretchers','pipes','screens']]
  ]){
    assert.deepEqual(['jump','duck','passage'].map(action=>api.frostProp({trackStart,schoolRoute,flightSteps},action)),expected);
  }
  assert.doesNotMatch(api.schoolLobby.toString(),/dreamSmooth|offset\+side/);
});
test('a central attacker and a flanking object leave exactly one reachable side',()=>{
  for(const preset of Object.values(api.DIFFICULTY_PRESETS))for(const side of [-1,1]){
    const spec=api.runnerPacingSpec(LVC[16],{distance:1860,preset});
    const enemy={upd(){},s:11,hd:.55,pacingBounds:{x:0,hw:.7,yb:0,yt:2.15}};
    const prop={s:11,hd:.49,x:side*2.4,hw:.99,yb:0,yt:2.8};
    const plan=api.planRunnerEncounter([enemy,prop],[-2.4,0,2.4],spec);
    assert.equal(plan.removed.length,0);
    assert.deepEqual(Array.from(plan.rows[0].options,o=>o.x),[-side*2.4]);
  }
});

test('forced attacks do not skip a jump in the physical obstacle rotation',()=>{
  let prop=0;
  const actions=[];
  for(let i=0;i<100&&prop<18;i++){
    const {action}=api.frostBeat(i,1,0,i%5===1?120:24,480,prop);
    if(action==='enemy'||action==='ambush')continue;
    actions.push(action);prop++;
  }
  for(const kind of ['jump','duck','passage','split','hurdle','lintel'])
    assert.equal(actions.filter(a=>a===kind).length,3,kind);
});

test('corridor reflections stay below the windows and above the dark rail',()=>{
  const palette=vm.runInNewContext(fs.readFileSync('src/track/frost.js','utf8')+';frostHallPalette');
  const y=c=>.2126*(c>>16)+.7152*((c>>8)&255)+.0722*(c&255);
  for(const [school,back] of [[false,false],[false,true],[true,false]]){
    const p=palette(school,back);
    assert.ok(y(p.pool)<y(p.window)&&y(p.window)<205);
    assert.ok(y(p.floor)>y(p.rail)+70);
  }
});

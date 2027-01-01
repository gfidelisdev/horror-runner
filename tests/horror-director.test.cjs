const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
function setup(chapter='ch1_alley'){
  const c=vm.createContext({});
  vm.runInContext(read('src/game/horror.js'),c);
  c.input={chapter,dread:.1,distance:150,goal:1800};
  const run=s=>vm.runInContext(s,c);
  const step=(seconds,changes={})=>{
    Object.assign(c.input,changes);
    return run(`for(let i=0;i<${Math.ceil(seconds*10)};i++)horrorDirector.update(.1,input);horrorDirector.snapshot(input.comfort)`);
  };
  return {step,c,run};
}
test('director alternates calm, omen, pressure, relief and climax with bounded presentation',()=>{
  const {step}=setup();
  assert.equal(step(2).phase,'calm');
  const omen=step(2.2,{dread:.42});
  assert.equal(omen.phase,'omen');assert.ok(omen.cue.pt);
  assert.equal(step(2.2,{dread:.72}).phase,'pressure');
  assert.equal(step(2.2,{dread:.48}).phase,'relief');
  const climax=step(2.2,{distance:1650,dread:.88});
  assert.equal(climax.phase,'climax');
  assert.ok(climax.vignette<=.10 && climax.audio<=1.12);
});
test('comfort suppresses visual addition, pause freezes cues, stage changes reset and unsupported stages are neutral',()=>{
  const {step,run}=setup('act4_1_ward');
  const s=step(2.4,{dread:.5,comfort:true});
  assert.equal(s.vignette,0);assert.match(s.cue.pt,/portas/);
  const before=run('horrorDirector.cueTime');
  const paused=run('horrorDirector.update(.1,{...input,paused:true})');
  assert.equal(paused.cue,null);assert.equal(run('horrorDirector.cueTime'),before);
  const other=step(.1,{chapter:'act2_0_freefall'});
  assert.equal(other.phase,'calm');assert.equal(other.audio,1);assert.equal(other.cue,null);
});
test('act-scoped fragments respect existing saves and pending rewards, including overlapping routes and checkpoints',()=>{
  const c=vm.createContext({activeStoryChapterId:'ch1_alley',dist:10,state:'play',paused:false,dread:.4,
    $:()=>null,localStorage:{getItem:()=>JSON.stringify(['frag_1'])}});
  vm.runInContext(read('src/forks.js'),c);
  const run=s=>vm.runInContext(s,c);
  assert.equal(run('pickNextFragmentId()'),'frag_3');
  assert.equal(run("pickNextFragmentId(0,'act4_1_ward')"),'frag_4');
  assert.equal(run("pickNextFragmentId(0,'act3_2_swamp_escape')"),'frag_5');
  assert.equal(run("pickNextFragmentId(0,null)"),null);
  run("pendingFragmentRewards=[{id:'frag_3',atDist:240}];activeForkStretch={profile:{dreadRate:0},endDist:350};globalThis.snapshot=captureForkCheckpoint();pendingFragmentRewards=[];restoreForkCheckpoint(snapshot)");
  assert.equal(run('pickNextFragmentId()'),null);
  run("globalThis.received=[];collectFragment=id=>received.push(id);dist=241;updateForkStretch(.016)");
  assert.equal(run('received.join()'),'frag_3');
  assert.ok(run('activeForkStretch!==null'));
  assert.equal(run('pendingFragmentRewards.length'),0);
});


test('low dread and a bonus-inflated score do not suppress or prematurely start alley atmosphere',()=>{
  const {step}=setup();
  const early=step(6,{dread:.08,distance:1799,pathDistance:200});
  assert.ok(early.atmosphere<.05);
  const middle=step(8,{distance:1799,pathDistance:1100});
  assert.ok(middle.atmosphere>.35);
  const funnel=step(8,{distance:1799,pathDistance:1700,funnel:true});
  assert.ok(funnel.atmosphere>.90);
  assert.equal(funnel.phase,'climax');
  const accessible=step(1,{comfort:true});
  assert.ok(accessible.atmosphere<funnel.atmosphere);
  assert.equal(accessible.vignette,0);
});

test('Shutter Island and Calling acquire gradual environmental responses, with the first 200m protected',()=>{
  const shutter=setup('act2_2_shutter');
  const early=shutter.step(5,{distance:80,pathDistance:80,dread:.1,goal:2200});
  assert.equal(early.phase,'calm');assert.ok(early.atmosphere<.04);
  const middle=shutter.step(6,{distance:1000,pathDistance:1000,dread:.2});
  assert.equal(middle.phase,'omen');assert.ok(middle.atmosphere>.25);
  assert.match(middle.cue?.pt||'',/^$|névoa/);
  const calling=setup('act3_1_calling');
  const intro=calling.step(6,{distance:850,pathDistance:190,dread:.9,goal:3000});
  assert.equal(intro.phase,'calm');assert.equal(intro.atmosphere,0);
  const woods=calling.step(7,{distance:1100,pathDistance:1100,dread:.2});
  assert.equal(woods.phase,'omen');assert.ok(woods.atmosphere>.25);
  const swamp=calling.step(7,{distance:2200,pathDistance:2200,dread:.65});
  assert.equal(swamp.phase,'climax');assert.ok(swamp.atmosphere>.9);
  const comfort=calling.step(1,{comfort:true});
  assert.equal(comfort.vignette,0);assert.ok(comfort.atmosphere<swamp.atmosphere);
});

test('rollout covers all thirteen narrative lane chapters, with special flight and freefall kept neutral',()=>{
  const source=read('src/game/flow.js');
  const order=source.slice(source.indexOf('const STORY_ORDER = ['),source.indexOf('function getStoryProgress()'));
  const ids=[...order.matchAll(/id: '([^']+)'/g)].map(m=>m[1]);
  assert.equal(ids.length,15);
  for(const chapter of ids){
    const {step,run}=setup(chapter);
    const special=['act2_0_freefall','act2_3_clouds'].includes(chapter);
    assert.equal(run(`horrorDirectorSupportsChapter('${chapter}')`),!special);
    const onset=step(2.2,{distance:700,pathDistance:700,dread:.5,goal:3000});
    if(special){assert.equal(onset.phase,'calm');assert.equal(onset.audio,1);continue;}
    assert.equal(onset.phase,'omen',chapter);
    assert.ok(onset.cue?.pt&&onset.cue?.en,chapter);
    const pressure=step(2.2,{dread:.77});
    assert.equal(pressure.phase,'pressure');assert.ok(pressure.vignette<=.1&&pressure.audio<=1.12);
    const off=run('horrorDirector.update(.1,{...input,active:false})');
    assert.equal(off.cue,null);assert.equal(off.vignette,0);assert.equal(off.audio,1);
    const end=step(2.2,{distance:2800,pathDistance:2800,dread:.8});
    assert.equal(end.phase,'climax',chapter);
    assert.ok(end.cue?.pt&&end.cue?.en,chapter);
    assert.equal(step(.1,{comfort:true}).vignette,0);
  }
});

test('seeded beats alternate with a cooldown and never draw from gameplay streams',()=>{
  function play(seed){
    const {c,run,step}=setup();
    vm.runInContext(read('src/game/runs.js'),c);
    run(`runRandom=createRunRandom(${seed});input.random=runRandom.director`);
    const beats=[];
    for(let i=0;i<70;i++){
      const s=step(1);
      assert.ok(s.shade>=0&&s.shade<=1&&s.hush>=0&&s.hush<=.84);
      if(s.beat&&s.beat!==beats.at(-1)?.kind)beats.push({kind:s.beat,time:i+1});
    }
    assert.equal(run(`Object.entries(createRunRandom(${seed})).every(([k,r])=>k==='director'||r()===runRandom[k]())`),true);
    for(let i=1;i<beats.length;i++)assert.ok(beats[i].time-beats[i-1].time>=17);
    assert.ok(beats.length>=3);
    return beats;
  }
  const sequence=play(0);
  assert.deepEqual(sequence,play(0));
  assert.equal(sequence[0].kind,'shade');
  assert.equal(play(2)[0].kind,'hush');
});

test('spent effort, recent obstacles, recovery, dread and authored moments postpone the next beat',()=>{
  for(const [block,seconds] of [['encounter',.8],['recovering',2.8],['sprinting',1.8]]){
    const {step}=setup();
    assert.equal(step(14,{[block]:true}).beat,null);
    assert.equal(step(seconds,{[block]:false}).beat,null);
    assert.equal(step(.5).beat,'hush');
  }
  for(const changes of [{protectedArea:true},{dread:.74},{funnel:true},{pathDistance:80,distance:1000},
    {pathDistance:1580},{chapter:'act3_1_calling',pathDistance:190}]){
    assert.equal(setup().step(24,changes).beat,null);
  }
  for(const chapter of ['act4_finale','act2_4_cracks','act2_0_freefall','act2_3_clouds',null]){
    const {step,run}=setup(chapter);
    const s=step(25,{recovering:true,random:()=>assert.fail('unexpected director draw')});
    assert.equal(s.hush,0);assert.equal(s.lastBeat,null);assert.equal(run('horrorDirector.deferAmbient'),false);
    assert.equal(run('horrorDirector.checkpoint()'),null);
  }
});

test('accessibility, pause, interrupted fades and retry do not leak active effects or replay seen cues',()=>{
  const {run,step}=setup();
  const peak=step(12,{dread:.42,random:()=>0});
  assert.ok(peak.shade>.98&&peak.hush>.44);
  const comfort=run('horrorDirector.snapshot(true)');
  assert.equal(comfort.shade,0);assert.equal(comfort.hush,peak.hush);
  const before=run('JSON.stringify(horrorDirector)');
  const paused=run('horrorDirector.update(.1,{...input,paused:true})');
  assert.equal(paused.hush+paused.shade,0);
  assert.equal(before,run('JSON.stringify(horrorDirector)'));
  const interrupted=step(.1,{recovering:true});
  assert.ok(interrupted.shade>0&&interrupted.shade<=peak.shade);
  run('horrorDirector.reset(horrorDirector.checkpoint())');
  const retry=step(2.2,{recovering:false});
  assert.equal(retry.phase,'omen');assert.equal(retry.cue,null);
  assert.equal(retry.rest+retry.hush+retry.shade,0);
  assert.equal(step(9).beat,'hush');
  run('horrorDirector.reset()');
  assert.ok(step(2.2).cue);
});

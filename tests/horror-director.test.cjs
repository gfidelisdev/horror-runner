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

test('Shutter Island and Calling acquire gradual environmental responses, with the first 350m protected',()=>{
  const shutter=setup('act2_2_shutter');
  const early=shutter.step(5,{distance:80,pathDistance:80,dread:.1,goal:2200});
  assert.equal(early.phase,'calm');assert.ok(early.atmosphere<.04);
  const middle=shutter.step(6,{distance:1000,pathDistance:1000,dread:.2});
  assert.equal(middle.phase,'omen');assert.ok(middle.atmosphere>.25);
  assert.match(middle.cue?.pt||'',/^$|névoa/);
  const calling=setup('act3_1_calling');
  const intro=calling.step(6,{distance:850,pathDistance:250,dread:.9,goal:3000});
  assert.equal(intro.phase,'calm');assert.equal(intro.atmosphere,0);
  const woods=calling.step(7,{distance:1100,pathDistance:1100,dread:.2});
  assert.equal(woods.phase,'omen');assert.ok(woods.atmosphere>.25);
  const swamp=calling.step(7,{distance:2200,pathDistance:2200,dread:.65});
  assert.equal(swamp.phase,'climax');assert.ok(swamp.atmosphere>.9);
  const comfort=calling.step(1,{comfort:true});
  assert.equal(comfort.vignette,0);assert.ok(comfort.atmosphere<swamp.atmosphere);
});

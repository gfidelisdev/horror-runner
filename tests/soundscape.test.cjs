const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname,'..');
const read = name => fs.readFileSync(path.join(root,name),'utf8');
const api = vm.runInNewContext(['config','track/environment','track/geometry','track/dream-environment','track/frost','game/soundscape']
  .map(name=>read('src/'+name+'.js')).join('\n')+'\n;({LVC,soundScene,soundBalance,wardLines,RunSoundscape})',{
    fetch: async name=>({ok:true,arrayBuffer:async()=>name})
  });
const {LVC,soundScene,soundBalance,wardLines,RunSoundscape} = api;
const at = (lv,d=0,fall={subPhase:'fall',alt:900,maxAlt:1800})=>soundScene(LVC[lv],d,fall);
const fall = (subPhase,more={})=>at(14,0,{subPhase,air:.3,maelstromAmt:1,...more});
const audioDir = path.join(root,'assets/audio');

test('All stock chapters have scores, with Cracks strictly staged and never requested',()=>{
  assert.equal(at(10),null);
  assert.equal(new Set(LVC.slice(0,15).map((_,i)=>at(i)?.score)).size,15);
  assert.equal(at(15).score,'pursuit');
  const used=new Set();
  const mix=new RunSoundscape(fakeContext(),{});
  mix.load=name=>{ used.add(name);return null; };
  for (const [i,cfg] of LVC.entries()) {
    for(const p of [0,.3,.55,.8,.94]) {
      const scene=at(i,p*cfg.goal);
      if(i===10)continue;
      assert.ok(scene.score && scene.bed);
      for(const lang of ['pt-BR','en-US'])mix.enter(scene,lang);
    }
  }
  for(const stage of ['sink','swim','surface_swim','surface_vortex','bite','blackout','bed'])
    mix.enter(fall(stage),'en-US');
  assert.ok(!used.has('cracks'));
  const shipped=fs.readdirSync(audioDir).filter(f=>f.endsWith('.mp3')).sort();
  assert.deepEqual(shipped,[...used,'cracks'].map(k=>k+'.mp3').sort());
  for(const name of shipped)assert.ok(fs.statSync(path.join(audioDir,name)).size>1000,name);
});

test('Transitions follow the same distances as scenery, rain and the Shutter infirmary',()=>{
  assert.deepEqual([0,999,1000,1999,2000].map(d=>at(11,d).bed),['street','street','woods','woods','swamp']);
  assert.equal(at(11,1000).rain,true);
  assert.equal(at(6,1999).rain,false);
  assert.ok(at(6,2000).events.includes('owl'));
  assert.equal(at(12,1799).step,'mud');
  assert.equal(at(12,1800).step,'leaf');
  assert.equal(at(8,700).bed,'ward');
  assert.equal(at(8,1300).bed,'sea');
  assert.equal(at(9).step,null);
});
test('Normal wards use localized ensembles, nightmare spaces have no intelligible dialogue',()=>{
  for (const i of [1,3]) assert.ok(at(i).events.includes('voice'));
  for (const i of [2,7,8]) {
    assert.ok(at(i,720).events.includes('scream'));
    assert.ok(!at(i,720).events.includes('voice'));
  }
  for(const lang of ['pt-BR','en-US']){
    const lines=wardLines(lang);
    assert.ok(lines.every(k=>k.startsWith(lang.slice(0,2))));
    assert.ok(lines.length>=11 && new Set(lines).size===lines.length);
    const cast=lines.map(line=>line.slice(0,-1));
    assert.equal(new Set(cast).size,4);
    assert.ok(cast.every((voice,i)=>voice!==cast[(i+1)%cast.length]));
    assert.ok(lines.some(k=>/Window|enF/.test(k)) && lines.some(k=>/M/.test(k)));
  }
});
test('Dread narrows ambience, low air increases tension, false calm strips the vortex and both music layers',()=>{
  const low=soundBalance(at(1),.1), high=soundBalance(at(1),.95);
  assert.ok(high.pressure>low.pressure && high.cutoff<low.cutoff && high.bed<low.bed);
  assert.ok(soundBalance(fall('swim'),.1).pressure > 0);
  assert.ok(soundBalance(fall('surface_vortex'),.45).vortex > 0);
  const calm=soundBalance(fall('surface_vortex',{orbit:{calm:true}}),1);
  assert.equal(calm.vortex+calm.pressure+calm.score,0);
  assert.ok(calm.bed > 0);
  assert.equal(fall('bite').bed,'deep');
  assert.ok(fall('blackout').silent);
});
function fakeContext() {
  const param=()=>({value:1,setTargetAtTime(v){this.value=v;}});
  const node=()=>({gain:param(),Q:param(),frequency:param(),playbackRate:param(),
    connect(){},disconnect(){},start(){},stop(){this.stopped=true;}});
  return {currentTime:1,createGain:node,createBufferSource:node,createBiquadFilter:node,decodeAudioData:async data=>data};
}
test('Downloads cannot start playback after a reset, and a paused, muted or abandoned run leaves no audible source',async()=>{
  const mix=new RunSoundscape(fakeContext(),{});
  const p={epoch:1,lang:'pt-BR',fear:.9,music:.8,effects:.6,phase:0};
  const tick=(s,changes={})=>mix.update(.05,s,{...p,...changes});
  const settle=()=>Promise.all([...mix.buffers.values()].map(s=>s.ready));
  tick(at(1));const loading=settle();
  tick(at(10));await loading;
  assert.equal(mix.loops.size+mix.shots.size+mix.buffers.size,0);
  tick(at(1));await settle();tick(at(1));
  assert.equal(mix.loops.size,3);
  mix.untilEvent=0;tick(at(1));
  assert.ok([...mix.shots].some(s=>s.buffer.includes('/pt')));
  tick(at(1),{quiet:true});
  assert.equal(mix.shots.size+mix.music.gain.value+mix.effects.gain.value,0);
  tick(at(1),{lang:'en-US'});await settle();
  assert.ok(![...mix.buffers.keys()].some(k=>k.startsWith('pt')));
  tick(at(1),{effects:0});
  assert.equal(mix.effects.gain.value,0);
  assert.equal(mix.music.gain.value,.8);
  const active=[...mix.loops.values()];
  tick(at(14),{epoch:2});
  assert.ok(active.every(track=>track.source.stopped));
  await settle();
  tick(fall('sink'),{epoch:2});
  assert.ok([...mix.shots].some(s=>s.buffer.includes('plunge')));
});

test('Frosted Glass passes through the garden and school, with a separate shore crescendo',()=>{
  assert.deepEqual([0,550,1100,1580,2120].map(d=>at(16,d).bed),['ward','wind','ward','wind','ward']);
  assert.ok(at(16,1100).events.includes('skitter'));
  assert.ok(at(17,2000).intensity>at(17,250).intensity);
});

test('director quiets the room and score, defers ambience, preserves warnings and gait',async()=>{
  const mix=new RunSoundscape(fakeContext(),{});
  const s=at(1);s.hunter='stalker';s.rain=true;
  const p={epoch:1,lang:'en-US',fear:.9,music:.8,effects:.6,phase:0};
  mix.update(.05,s,p);
  await Promise.all([...mix.buffers.values()].map(slot=>slot.ready));
  const levels=()=>[s.score,s.bed,'rain','pressure'].map(k=>mix.loops.get(k).amp.gain.value);
  mix.update(.05,s,p);
  const normal=levels();
  mix.stopShots();mix.nextHunter=0;mix.untilEvent=10;
  mix.update(.05,s,{...p,hush:.8,deferAmbient:true,phase:4,grounded:true});
  const quiet=levels();
  assert.ok(quiet.slice(0,3).every((v,i)=>Math.abs(v-.2*normal[i])<1e-8));
  assert.equal(quiet[3],normal[3]);
  const shots=[...mix.shots].map(s=>s.buffer);
  assert.ok(shots.some(n=>n.includes('stalker'))&&shots.some(n=>n.includes('shoe')));
  mix.untilEvent=0;
  mix.update(.05,s,{...p,hush:.8,deferAmbient:true});
  assert.equal(mix.eventIndex,0);
  mix.update(.05,s,p);
  assert.deepEqual(levels(),normal);assert.equal(mix.eventIndex,0);
  for(let i=0;i<42;i++)mix.update(.05,s,p);
  assert.equal(mix.eventIndex,1);
});

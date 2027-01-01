const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const c=vm.createContext({});
for(const f of ['src/config.js','src/game/sprint.js','src/game/pacing.js'])vm.runInContext(read(f),c);
const run=s=>vm.runInContext(s,c);
const api=run('({normalizeRunnerLaneIndex,runnerPacingSpec,runnerCanSpawn,runnerEncounterPosition,runnerRowOptions,runnerHazardBounds,planRunnerEncounter,runnerJumpWindow,recordRunnerEncounter,physicalRunnerTargetSpeed,supportsRunnerPacing,LVC,DIFFICULTY_PRESETS})');
const lanes=[-2.4,0,2.4],cfg=api.LVC[4];
const hazard=(x,s=12,extra={})=>({s,x,hw:.9,hd:.55,yb:0,yt:2.5,...extra});
const spec={recoveryGap:20,minSpeed:12};
const option=(p,x,action)=>p.rows.some(r=>r.options.some(v=>v.x===x&&v.action===action));
test('target speed matches the campaign speed floor, including Calling, finale and every preset',()=>{
  for(const cfg of api.LVC)for(const d of [0,100,199,200,299,350,1000,cfg.goal,2*cfg.goal])for(const preset of Object.values(api.DIFFICULTY_PRESETS))for(const f of [.94,1,1.16]){
    const finale=cfg.biome==='act4_finale';
    const base=cfg.biome==='act3_calling'&&d<200?6.5:api.supportsRunnerPacing(cfg)&&!finale&&cfg.biome!=="dream_cracks"?Math.max(cfg.biome==="dream_shutter"?15.4:18,cfg.base):cfg.base;
    const boost=cfg.maxBoost??(finale?22.5:11);
    const intro=!finale&&d<300?.88+.12*d/300:1;
    const ramp=Math.min(1,Math.max(0,(d-(finale?100:250))/Math.max(1200,cfg.goal*(finale?.82:.75))));
    const surge=finale?Math.pow(Math.max(0,(d-2500)/2500),1.4)*3.5:0;
    const expected=Math.min(finale?43:cfg.flight?36:26.5,(base*intro+boost*ramp+surge)*f*preset.speedMult);
    assert.ok(Math.abs(api.physicalRunnerTargetSpeed(cfg,d,cfg.goal,preset.speedMult,f)-expected)<1e-9);
  }
});
test('preset spacing is differentiated and safety floor includes the burst and fast route',()=>{
  const p=api.DIFFICULTY_PRESETS;
  for(const conf of api.LVC.filter(api.supportsRunnerPacing)){
    for(const d of [100,350,Math.floor(conf.goal*.9)]){
      const a=api.runnerPacingSpec(conf,{distance:d,preset:p.story}),b=api.runnerPacingSpec(conf,{distance:d,preset:p.normal}),n=api.runnerPacingSpec(conf,{distance:d,preset:p.nightmare});
      assert.ok(a.desiredGap>b.desiredGap&&b.desiredGap>n.desiredGap);
      for(const s of [a,b,n])assert.ok(s.minGap>=s.recoveryGap+2&&s.recoverySeconds>=.82);
      const fast=api.physicalRunnerTargetSpeed(conf,d,conf.goal,p.nightmare.speedMult,1.16);
      assert.ok(n.recoverySpeed>=fast+Math.min(3.5,fast*.2));
    }
  }
  const finale=api.runnerPacingSpec(api.LVC[13],{distance:4900,preset:p.nightmare,currentSpeed:46.5,profile:{speedMult:1.16,spawnGapMult:.78}});
  assert.ok(finale.recoveryGap>=46.5*.82);
});
test('lane index is finite, discrete and bounded on every layout',()=>{
  for(const count of [1,2,3])for(const invalid of [NaN,Infinity,-Infinity,undefined,1.4,-20,20]){
    const i=api.normalizeRunnerLaneIndex(invalid,count);
    assert.ok(Number.isInteger(i)&&i>=0&&i<count);
  }
  assert.equal(api.normalizeRunnerLaneIndex(NaN,3),1);
  assert.equal(api.normalizeRunnerLaneIndex(NaN,1),0);
});
test('within-segment placement avoids quantizing difficulty into 24m increments',()=>{
  const previous={center:12,end:13};
  const seg={trackStart:24,len:24,pacingAnchor:previous};
  const normal=api.runnerEncounterPosition(seg,12,{minGap:26,recoveryGap:20});
  const nightmare=api.runnerEncounterPosition(seg,12,{minGap:23,recoveryGap:18});
  assert.equal(normal,14);assert.equal(nightmare,11);
  assert.ok(api.runnerCanSpawn(seg,24+normal,{minGap:26,recoveryGap:20}));
  assert.equal(api.runnerEncounterPosition(seg,12,{minGap:48,recoveryGap:36}),null);
});
test('route pacing is inherited immutably and independent between fork alternatives',()=>{
  const root={trackStart:100,pacingAnchor:null},a=hazard(0);
  api.recordRunnerEncounter(root,api.planRunnerEncounter([a],lanes,spec),[a],lanes);
  const left={trackStart:150,pacingAnchor:root.pacingAnchor},right={trackStart:150,pacingAnchor:root.pacingAnchor};
  const gap={minGap:26,recoveryGap:20};
  assert.ok(api.runnerCanSpawn(left,162,gap)&&api.runnerCanSpawn(right,162,gap));
  api.recordRunnerEncounter(left,api.planRunnerEncounter([a],lanes,spec),[a],lanes);
  assert.ok(!api.runnerCanSpawn(left,164,gap)&&api.runnerCanSpawn(right,164,gap));
  assert.equal(root.pacingAnchor,right.pacingAnchor);
  assert.ok(Object.isFrozen(root.pacingAnchor));
  assert.equal(api.supportsRunnerPacing({flight:true}),false);
  assert.equal(api.supportsRunnerPacing({freefall:true}),false);
  assert.equal(api.supportsRunnerPacing({freeRoam:true}),false);
  assert.equal(api.supportsRunnerPacing({graphMap:true}),false);
  assert.equal(api.supportsRunnerPacing({editorLevel:{}}),false);
});
test('one-lane funnel jump is physically possible; tall, contradictory and wide volumes are repaired',()=>{
  const crate=hazard(0,12,{hw:.8,hd:.52,yt:1.044});
  const tall=hazard(0,12,{yt:1.45}),overhead=hazard(0,12,{hw:4.3,yb:1.35,yt:2.15});
  const p=api.planRunnerEncounter([crate],[0],spec);
  assert.equal(p.removed.length,0);assert.ok(option(p,0,'jump'));
  assert.ok(api.runnerJumpWindow(1.044)>2*(crate.hd+.35)/spec.minSpeed);
  assert.equal(api.runnerJumpWindow(1.45),0);
  assert.equal(api.planRunnerEncounter([tall],[0],spec).removed.length,1);
  assert.ok(option(api.planRunnerEncounter([overhead],[0],spec),0,'duck'));
  const conflicting=api.planRunnerEncounter([crate,overhead],[0],spec);
  assert.equal(conflicting.removed.length,2);
  const wide=hazard(0,12,{yt:1.1,hd:3});
  assert.equal(api.planRunnerEncounter([wide],[0],spec).removed.length,1);
});
test('close rows cannot demand incompatible lane changes or opposing vertical actions',()=>{
  const a=hazard(-2.4),b=hazard(0),d=hazard(0,19),e=hazard(2.4,19);
  const p=api.planRunnerEncounter([a,b,d,e],lanes,spec);
  assert.equal(p.rows.length,1);assert.equal(p.removed.length,2);
  const shared=api.planRunnerEncounter([a,b,hazard(-2.4,19)],lanes,spec);
  assert.equal(shared.rows.length,2);assert.equal(shared.removed.length,0);assert.ok(shared.rows.every(r=>r.options.every(o=>o.x===2.4&&o.action==='stand')));
  const jump=hazard(0,12,{hw:4,yt:.9}),duck=hazard(0,19,{hw:4,yb:1.2,yt:3});
  assert.equal(api.planRunnerEncounter([jump,duck],lanes,spec).rows.length,1);
  assert.equal(api.planRunnerEncounter([jump,{...duck,s:40}],lanes,spec).rows.length,2);
});
test('reactive threats remain individual encounters; hook envelope always permits duck',()=>{
  const mover=hazard(-4,12,{upd(){}}),other=hazard(2.4,12),second=hazard(4,19,{upd(){}});
  const p=api.planRunnerEncounter([mover,other,second],lanes,spec);
  assert.equal(p.rows.length,1);assert.ok(p.rows[0].reactive);assert.equal(p.removed.length,2);assert.ok(!p.removed.includes(mover));
  const hook=hazard(0,12,{kind:'chain_hook',upd(){},yb:.95,yt:2.35,pacingBounds:{x:0,hw:3.4,yb:.85,yt:3.4}});
  assert.ok(option(api.planRunnerEncounter([hook],lanes,spec),0,'duck'));
});
test('seeded stress matrix across 12 ground story chapters, three presets and 64 seeds',()=>{
  const chapterIndices=[4,5,6,7,8,10,11,12,1,2,3,13];
  let encounters=0,repairs=0,staticRows=0,reactiveRows=0;
  for(const index of chapterIndices)for(const preset of Object.values(api.DIFFICULTY_PRESETS))for(let seed=1;seed<=64;seed++){
    let x=seed>>>0;const rnd=()=>((x=(Math.imul(1664525,x)+1013904223)>>>0)/4294967296);
    const cfg=api.LVC[index],distance=Math.floor(cfg.goal*rnd()),profile={speedMult:rnd()<.5?1.16:.94,spawnGapMult:rnd()<.5?.78:1.48};
    const s=api.runnerPacingSpec(cfg,{distance,preset,profile});
    const ls=index===4&&distance>cfg.goal-120?[0]:lanes;
    for(let trial=0;trial<4;trial++){
      const candidates=Array.from({length:1+Math.floor(rnd()*5)},()=>{
        const a=rnd(),x=ls[Math.floor(rnd()*ls.length)],position=rnd()<.5?10:10+Math.floor(rnd()*24);
        return hazard(x,position,a<.25?{yt:.9}:a<.45?{yb:1.35,yt:2.4,hw:4.2}:a<.6?{upd(){}}:{});
      });
      const plan=api.planRunnerEncounter(candidates,ls,s);encounters++;repairs+=plan.removed.length;
      assert.ok(plan.removed.every(o=>candidates.includes(o)));
      for(const row of plan.rows){
        const hs=candidates.filter(o=>!plan.removed.includes(o)).map(api.runnerHazardBounds).filter(h=>h.end>=row.start&&h.start<=row.end);
        if(row.reactive){reactiveRows++;assert.equal(hs.length,1);assert.ok(hs[0].reactive);}
        else{
          staticRows++;assert.ok(row.options.length);
          for(const opt of row.options){
            const hits=hs.filter(h=>Math.abs(h.x-opt.x)<h.hw+.55);
            if(opt.action==='stand')assert.equal(hits.length,0);
            else if(opt.action==='jump')assert.ok(hits.every(h=>h.yt<=1.2));
            else if(opt.action==='duck')assert.ok(hits.every(h=>h.yb>=.85));
          }
        }
      }
      for(let i=1;i<plan.rows.length;i++){
        const a=plan.rows[i-1],b=plan.rows[i];
        if(b.start-a.end<s.recoveryGap)assert.ok(a.options.some(v=>v.action==='stand'&&b.options.some(w=>w.action==='stand'&&w.x===v.x)));
      }
    }
  }
  assert.equal(encounters,9216);
  assert.ok(staticRows>5000&&reactiveRows>1000&&repairs>1000);
  console.log('Pacing stress matrix:',{encounters,repairs,staticRows,reactiveRows});
});

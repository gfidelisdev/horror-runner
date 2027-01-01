const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
function road(){
  const ctx=vm.createContext({});
  return vm.runInContext(fs.readFileSync('src/track/finale.js','utf8')+
    '\n({LAST_ROAD,FINAL_PIT,FINAL_TWIST_END,FINAL_DESCENT,FINAL_BEACH_CHECKPOINT,finalTwistHazard,finalBridgeDeck,finalBeachHeight,finalSurfMotion,finalDescentStage,finalBankOffset,finalPitSpans,finalRoadSection,finalBank,finalRoll,finalLaneFalls,finalSpawnAllowed,finalForkPose,finalLayOut,finalRoutePose,finalAdvance,finalSpeed,planFinalForks,planFinalRolls,pendingFinalFork,finalMovement})',ctx);
}
test('all authored beats align with physical segments and the gate is reachable',()=>{
  const {LAST_ROAD:r,finalRoadSection,finalSpawnAllowed}=road();
  for(const d of [...r.forks,...r.gaps,r.bridge,r.drop,r.beach,r.twist,r.glass,r.fields,r.gate]){
    assert.equal(d%24,0);
    if(r.forks.includes(d)||r.gaps.includes(d)){
      for(let i=-48;i<=48;i+=24)assert.equal(finalSpawnAllowed(d+i,r.forks.map(d=>({d}))),false);
    }
  }
  assert.deepEqual([0,150,r.bridge,r.drop,r.beach,r.twist,r.glass,r.fields,5000].map(finalRoadSection),
    ['exit','forest','fall','fall','beach','twist','glass','rural','gate']);
});
test('hole masks leave one or two lanes and only kill at foot contact',()=>{
  const {finalLaneFalls}=road();
  for(let mask=1;mask<7;mask++){
    for(let i=0;i<3;i++){
      const x=(i-1)*2.4;
      assert.equal(finalLaneFalls(mask,x,0),!!(mask&(1<<i)));
      assert.equal(finalLaneFalls(mask,x,.3),false);
    }
  }
});
function seeded(seed){
  return ()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
}
test('any Y can be occupied, including either or both halves of a consecutive pair',()=>{
  const {planFinalForks,pendingFinalFork,finalSpeed,finalSpawnAllowed,finalLayOut,finalRoutePose}=road();
  const pairs=new Set(),shapes=new Set(),roles=new Set(),random=seeded(819);
  for(let trial=0;trial<128;trial++){
    const forks=planFinalForks(random);
    const alternate=forks.map(f=>({...f,ordinary:!f.ordinary,blocked:-f.blocked}));
    finalLayOut(forks);finalLayOut(alternate);
    const count=forks.filter(f=>!f.ordinary).length;
    assert.ok(count>=3&&count<=5);
    for(const [i,f] of forks.entries()){
      assert.equal(f.d%24,0);
      roles.add([i,f.ordinary].join());
      if(i&&f.d===forks[i-1].d+72){
        assert.equal(f.bend,0);
        const prev=forks[i-1];
        shapes.add(prev.pair);
        pairs.add([i,prev.ordinary,f.ordinary].join());
      }else assert.ok(Math.abs(f.bend)>=1.48);
      assert.equal(pendingFinalFork(f.d-18.01,forks),undefined);
      assert.equal(pendingFinalFork(f.d-18,forks),f);
      assert.equal(pendingFinalFork(f.d-.01,forks),f);
      assert.equal(pendingFinalFork(f.d,forks),undefined);
      assert.equal(finalSpeed(f.d,43,forks),18);
      for(let d=f.d-96;d<=f.d+72;d+=12){
        assert.equal(finalSpeed(d,43,forks),finalSpeed(d,43,alternate));
        assert.equal(finalSpawnAllowed(d,forks),finalSpawnAllowed(d,alternate));
        assert.deepEqual(finalRoutePose(forks,d),finalRoutePose(alternate,d));
      }
    }
  }
  assert.equal(roles.size,14);
  assert.equal(pairs.size,12);
  assert.deepEqual(shapes,new Set(['T','Y']));
});

test('missing the deadline commits the occupied side once, even across a long frame',()=>{
  for(const blocked of [-1,1]){
    const f={d:384,choice:0,blocked,ordinary:false};
    const shots=[];
    const ctx=vm.createContext({f,beginFinalScene:(kind,hazard)=>shots.push([kind,hazard])});
    const move=vm.runInContext(fs.readFileSync('src/track/finale.js','utf8')+
      '\nfinalRun={forks:[f]};finalMovement',ctx);
    assert.equal(move(383,.8),.8);
    assert.equal(f.choice,0);
    assert.equal(move(383.8,.95),0);
    assert.equal(f.choice,blocked);
    assert.equal(f.done,true);
    move(383.8,.95);
    assert.deepEqual(shots,[['mistake',f]]);
  }
});

test('rolls cross pits, open road and either kind of Y without predicting the encounter',()=>{
  const {LAST_ROAD:r,planFinalRolls,planFinalForks,finalRoll,finalBank}=road();
  const seen=new Set(),random=seeded(537);
  for(let trial=0;trial<64;trial++){
    const forks=planFinalForks(random),rolls=planFinalRolls(random);
    const run={rolls,nextRoll:0},reduced={rolls,nextRoll:0};
    for(let d=0;d<r.gate;d+=2){
      const roll=finalRoll(run,d,.1,false);
      assert.equal(finalRoll(reduced,d,.1,true),0);
      if(d>=r.bridge&&d<r.fields)assert.equal(roll,0);
      const f=forks.find(f=>Math.abs(f.d-d)<50);
      if(f&&d===f.d)seen.add([f.ordinary,!!roll].join());
      if(!roll)continue;
      if(r.gaps.some(g=>d>=g&&d<g+24))seen.add('pit');
      else if(!f)seen.add('road');
      else if(!f.ordinary&&Math.abs(f.d-d)>30)seen.add(d<f.d?'before':'after');
    }
  }
  assert.equal(seen.size,8);
  const held={rolls:[{d:384,dir:1,seconds:3}],nextRoll:0};
  assert.ok(finalRoll(held,384,1,false)>0);
  assert.equal(finalRoll(held,384,2,false),0);
  for(let d=r.twist;d<r.glass;d++)assert.ok(Math.abs(finalBank(d,true))<=.18);
  assert.equal(finalBank(r.glass,false),4*Math.PI);
});

test('Y junctions lead to separate roads and the selected route remains continuous',()=>{
  const {LAST_ROAD:r,finalForkPose,finalLayOut,finalRoutePose,finalAdvance}=road();
  // Every possible choice of blocked arms preserves the correct world
  // position and heading through the later beach and gate.
  for(let mask=0;mask<128;mask++){
    const forks=r.forks.map((d,i)=>({d,done:true,choice:mask&(1<<i)?-1:1,blocked:mask&(1<<i)?1:-1}));
    finalLayOut(forks);
    for(const f of forks){
      const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
      const safe=finalForkPose(f,72,-f.blocked),bad=finalForkPose(f,72,f.blocked);
      assert.ok(distance(safe,bad)>60,'roads separated at their endpoints');
      assert.ok(distance(finalAdvance(safe,84),finalAdvance(bad,84))>150);
      const next=finalRoutePose(forks,f.d+72);
      assert.ok(distance(next,safe)<1e-7);
      assert.equal(next.yaw,safe.yaw);
      assert.ok(distance(finalRoutePose(forks,f.d-1e-5),f.origin)<1e-4);
      for(let d=f.d+1;d<f.d+100;d++){
        const a=finalRoutePose(forks,d-1),b=finalRoutePose(forks,d);
        assert.ok(distance(a,b)>.99&&distance(a,b)<1.001);
      }
    }
    const drop=finalRoutePose(forks,r.drop),land=finalRoutePose(forks,r.beach+12),expected=finalAdvance(drop,132);
    assert.ok(Math.hypot(land.x-expected.x,land.z-expected.z)<1e-7);
  }
});

test('a single shared deep vortex serves contiguous or separate apertures',()=>{
  const {FINAL_PIT:p,finalPitSpans,finalLaneFalls}=road();
  assert.ok(p.depth>=12);
  assert.ok(p.radius>p.halfWidth*12);
  for(let mask=1;mask<=7;mask++){
    const spans=finalPitSpans(mask);
    assert.equal(spans.length,mask===5?2:1);
    for(let i=0;i<3;i++){
      const x=(i-1)*p.laneWidth;
      assert.equal(spans.some(s=>x>s.left&&x<s.right),finalLaneFalls(mask,x,0));
    }
    for(const s of spans){
      assert.ok(s.left>=-p.halfWidth&&s.right<=p.halfWidth&&s.right>s.left);
    }
  }
});

test('banked cross sections keep camera height perpendicular to the road through two inversions',()=>{
  const {LAST_ROAD:r,FINAL_TWIST_END:end,finalBankOffset,finalBank}=road();
  for(const comfort of [false,true])for(let d=r.twist-12;d<=end+12;d+=1){
    const up=finalBankOffset(d,0,1,comfort),right=finalBankOffset(d,1,0,comfort);
    assert.ok(Math.abs(Math.hypot(up.x,up.y)-1)<1e-10);
    assert.ok(Math.abs(up.x*right.x+up.y*right.y)<1e-10);
    for(const x of [-2.4,0,2.4]){
      const floor=finalBankOffset(d,x,0,comfort),eye=finalBankOffset(d,x,3.3,comfort);
      assert.ok(Math.abs((eye.x-floor.x)*up.x+(eye.y-floor.y)*up.y-3.3)<1e-10);
    }
    if(!comfort && Math.cos(finalBank(d,comfort))<-.99)assert.ok(up.y<-.99);
  }
});

test('suspension bridge fails at the midpoint; beach checkpoint follows the swim and grounded wash-up',()=>{
  const {LAST_ROAD:r,FINAL_DESCENT:q,FINAL_BEACH_CHECKPOINT:cp,finalBridgeDeck,finalBeachHeight,finalSurfMotion,finalDescentStage}=road();
  assert.equal(r.drop-r.bridge,r.beach-r.drop);
  assert.ok(Math.abs(finalBridgeDeck(r.bridge))<1e-8);
  assert.ok(finalBridgeDeck(r.drop)<-.35);
  assert.ok(Math.abs(finalBridgeDeck(r.beach))<1e-8);
  assert.equal(cp,r.beach+12);
  assert.ok(Math.abs(finalBeachHeight(cp))<1e-8);
  assert.ok(q.wave-q.surface>=6);
  assert.equal(finalDescentStage(q.surface),'swim');
  assert.equal(finalDescentStage(q.wave),'wave');
  assert.equal(finalDescentStage(q.landing),'recover');
  let s=0;
  for(let a=q.surface;a<q.landing;a+=.01){
    const p=finalSurfMotion(a);
    assert.ok(p.sourceS>=s-1e-6&&p.sourceS<=132);
    if(a<q.wave)assert.equal(p.wave,0);
    s=p.sourceS;
  }
  assert.equal(finalSurfMotion(q.landing).sourceS,132);
  assert.equal(finalSurfMotion(q.landing).wave,0);
});

test('rotating road has varied, spaced, passable hazards throughout both turns',()=>{
  const {LAST_ROAD:r,FINAL_TWIST_END:end,finalTwistHazard,finalBank}=road();
  const hazards=[];
  for(let d=r.twist;d<end;d+=24){
    const h=finalTwistHazard(d);if(h)hazards.push({...h,d:d+h.s});
  }
  assert.ok(hazards.length>=10);
  assert.equal(new Set(hazards.map(h=>h.kind)).size,4);
  assert.equal(new Set(hazards.map(h=>h.lane)).size,3);
  assert.ok(hazards.some(h=>Math.cos(finalBank(h.d,false))<-.9));
  assert.ok(hazards.some(h=>finalBank(h.d,false)>2*Math.PI&&Math.cos(finalBank(h.d,false))<-.9));
  for(let i=1;i<hazards.length;i++)assert.ok(hazards[i].d-hazards[i-1].d>=40);
});

test('both ordinary arms, curved approaches and the offshore checkpoint stay connected',()=>{
  const {LAST_ROAD:r,planFinalForks,finalLayOut,finalRoutePose,finalForkPose,finalSurfMotion,FINAL_DESCENT:q}=road();
  for(let mask=0;mask<128;mask++){
    const forks=planFinalForks(seeded(1739*mask)).map((f,i)=>({...f,done:true,choice:mask&(1<<i)?1:-1}));
    finalLayOut(forks);
    for(const f of forks){
      const end=finalForkPose(f,72,f.choice),after=finalRoutePose(forks,f.d+72);
      assert.ok(Math.hypot(end.x-after.x,end.z-after.z)<1e-6);
      for(let d=f.d-72;d<f.d;d++){
        const a=finalRoutePose(forks,d),b=finalRoutePose(forks,d+1);
        assert.ok(Math.abs(Math.hypot(a.x-b.x,a.z-b.z)-1)<.001);
      }
    }
    const drop=finalRoutePose(forks,r.drop),beach=finalRoutePose(forks,r.beach);
    assert.ok(Math.abs(Math.hypot(drop.x-beach.x,drop.z-beach.z)-120)<1e-6);
  }
  assert.ok(finalSurfMotion(q.landing).sourceS-finalSurfMotion(q.catch).sourceS>110);
});

test('third-person Finale crawl stroke preserves arm lengths, pulls past the hip and lifts the elbow over water',()=>{
  const ctx=vm.createContext({});
  vm.runInContext(fs.readFileSync('src/track/finale.js','utf8'),ctx);
  vm.runInContext(fs.readFileSync('src/track/finale-scenes.js','utf8'),ctx);
  const crawl=vm.runInContext('finaleCrawlArm',ctx);
  const upperLen=.30,foreLen=.27;
  for(const side of [-1,1]){
    let maxFwd=-Infinity,minFwd=Infinity,maxElbowY=-Infinity,minWristY=Infinity;
    for(let i=0;i<60;i++){
      const k=crawl(i/60,side,upperLen,foreLen);
      const uLen=Math.hypot(...k.upper),fLen=Math.hypot(...k.fore);
      assert.ok(Math.abs(uLen-upperLen)<1e-6,'upper arm length preserved');
      assert.ok(Math.abs(fLen-foreLen)<1e-6,'forearm length preserved');
      const wrist=[k.upper[0]+k.fore[0],k.upper[1]+k.fore[1],k.upper[2]+k.fore[2]];
      maxFwd=Math.max(maxFwd,wrist[2]);
      minFwd=Math.min(minFwd,wrist[2]);
      maxElbowY=Math.max(maxElbowY,k.upper[1]);
      minWristY=Math.min(minWristY,wrist[1]);
    }
    assert.ok(maxFwd>.40,'reaches cleanly forward ahead of shoulder');
    assert.ok(minFwd<-.25,'pulls all the way back past the hip');
    assert.ok(maxElbowY>.14,'elbow lifts clearly above water during recovery');
    assert.ok(minWristY<-.22,'hand plunges deep underwater during pull');
  }
});

test('Finale floor hole contours overhang the straight cut and taper organically at both ends',()=>{
  const ctx=vm.createContext({
    environmentRandom:seed=>{
      let s=(Math.floor(seed*1000)^0x9e3779b9)>>>0;
      return ()=>{s=(Math.imul(1664525,s)+1013904223)>>>0;return s/4294967296;};
    }
  });
  vm.runInContext(fs.readFileSync('src/track/finale.js','utf8'),ctx);
  vm.runInContext(fs.readFileSync('src/track/finale-world.js','utf8'),ctx);
  const contour=vm.runInContext('finalPitContour',ctx);
  const pts=contour(-1.2,1.2,24,720);
  assert.ok(pts.length>120);
  assert.ok(pts.every(p=>Number.isFinite(p.bite)&&p.bite>=.18&&p.span>=.55),'every rim vertex overhangs straight cut');
  const sideBites=pts.filter(p=>p.z>5&&p.z<19).map(p=>p.bite);
  const endBites=pts.filter(p=>p.z<=1.5||p.z>=22.5).map(p=>p.bite);
  const avg=arr=>arr.reduce((a,b)=>a+b,0)/arr.length;
  assert.ok(Math.max(...sideBites)-Math.min(...sideBites)>.28,'sides meander organically instead of a straight trench');
  assert.ok(avg(endBites)>avg(sideBites),'front and back ends taper inward organically');
});


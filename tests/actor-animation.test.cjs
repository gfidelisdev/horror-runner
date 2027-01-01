const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname,'../src/game/animation.js'),'utf8');
const plain = x => JSON.parse(JSON.stringify(x));
class Vec {
  constructor(x=0,y=0,z=0,w=1){Object.assign(this,{x,y,z,w});}
  clone(){return new Vec(this.x,this.y,this.z,this.w);}
  copy(v){Object.assign(this,v);return this;}
}
class MockAction {
  constructor(clip){this.clip=clip;this.running=false;this.time=0;this.weight=0;this.playCount=0;}
  reset(){this.time=0;this.paused=false;return this;}
  play(){this.running=true;this.playCount++;return this;}
  stop(){this.running=false;return this;}
  setLoop(mode,count){this.loop=mode;this.count=count;return this;}
  setEffectiveWeight(x){this.weight=x;return this;}
  setEffectiveTimeScale(x){this.timeScale=x;return this;}
}
class MockMixer {
  constructor(root){this.root=root;this.actions=[];this.updates=0;}
  clipAction(clip){const a=new MockAction(clip);this.actions.push(a);return a;}
  stopAllAction(){for(const a of this.actions)a.stop();}
  uncacheRoot(){this.uncached=true;}
  update(dt){this.updates++;for(const a of this.actions)if(a.running&&!a.paused)a.time+=dt*(a.timeScale??1);}
}
function clip(name, tracks=[]){
  return {name,duration:.8,tracks,clone(){return clip(name,tracks.map(t=>({...t,times:[...t.times],values:[...t.values]})));}};
}
function rig(){
  const root={name:'Character',uuid:'root-id',userData:{},children:[]};
  const armature={name:'Armature',uuid:'armature-id',parent:root};
  const bone=(name,parent)=>({name,parent,isBone:true,position:new Vec(0,1,0),quaternion:new Vec(),scale:new Vec(1,1,1),rotation:new Vec()});
  const hips=bone('mixamorig:Hips',armature);
  const arm=bone('mixamorigLeftArm',hips);
  const bones=[hips,arm];
  root.traverse=fn=>[root,armature,...bones].forEach(fn);
  return {root,hips,arm};
}
function context(){
  const c=vm.createContext({THREE:{AnimationMixer:MockMixer,LoopOnce:'once',LoopRepeat:'repeat'}});
  vm.runInContext(source,c);return {c,run:code=>vm.runInContext(code,c)};
}
test('clip aliases handle namespaces without treating Running Jump as Run',()=>{
  const {c,run}=context();c.assets=[clip('Rig|Running Jump'),clip('Armature|Walk'),clip('mixamo.com'),clip('Rig|Dying')];
  assert.deepEqual(plain(run("Object.fromEntries(Object.entries(resolveActorClips(assets,{idle:['mixamo.com']})).map(([k,v])=>[k,v.name]))")),
    {idle:'mixamo.com',walk:'Armature|Walk',jump:'Rig|Running Jump',death:'Rig|Dying'});
  assert.equal(run("canonicalHumanoidBone('mixamorig7:LeftForeArm')"),'LeftForeArm');
});
test('root motion is removed on a private copy; hip vertical articulation and other tracks retained',()=>{
  const {c,run}=context();c.root=rig().root;
  c.sourceClip=clip('Walk',[
    {name:'Armature.position',times:[0,1],values:[1,2,3,5,6,7]},
    {name:'mixamorig:Hips.position',times:[0,1],values:[0,1,0,5,1.2,7]},
    {name:'mixamorigLeftArm.position',times:[0,1],values:[0,1,0,1,2,3]}
  ]);
  const tracks=plain(run('inPlacePlayerClip(sourceClip,root).tracks'));
  assert.deepEqual(tracks[0].values,[1,2,3,1,2,3]);
  assert.deepEqual(tracks[1].values,[0,1,0,0,1.2,0]);
  assert.deepEqual(tracks[2].values,[0,1,0,1,2,3]);
  assert.deepEqual(c.sourceClip.tracks[0].values,[1,2,3,5,6,7]);
});
test('repeated procedural offsets cannot accumulate on unkeyed or constant bones',()=>{
  const {c,run}=context();const r=rig();c.root=r.root;
  run("globalThis.ctrl=new ActorAnimationController(root,[],{role:'pursuer'})");
  for(let i=0;i<1000;i++){run("ctrl.update(.016,'pursue')");r.hips.position.y+=.4;r.arm.scale.x*=2;}
  assert.equal(r.hips.position.y,1.4);
  assert.equal(r.arm.scale.x,2);
  run('ctrl.reset()');assert.equal(r.hips.position.y,1);assert.equal(r.arm.scale.x,1);
});
test('per-actor ownership, smooth handoff, unsupported jump holds the cycle, and reset clears actions',()=>{
  const {c,run}=context();c.first=rig().root;c.second=rig().root;c.clips=[clip('Walk'),clip('Idle'),clip('Dying')];
  run('globalThis.a=new ActorAnimationController(first,clips);globalThis.b=new ActorAnimationController(second,clips)');
  run("for(let i=0;i<15;i++) a.update(.016,'run',10); b.update(.016,'idle');");
  assert.equal(run("a.stats().clip"),'Walk');
  assert.equal(run("b.stats().clip"),'Idle');
  assert.equal(run("a.target.playCount"),1);
  run("a.update(.016,'sprint',20)");assert.equal(run("a.target.playCount"),1);
  assert.equal(run("a.update(.016,'jump',10)"),false);
  assert.equal(run('a.target.timeScale'),0);
  run("for(let i=0;i<20;i++)a.update(.016,'jump',10)");
  assert.equal(run('a.stats().activeActions'),1);
  run("a.update(.016,'death');for(let i=0;i<20;i++)a.update(.016,'death')");
  assert.equal(run('a.target.loop'),'once');assert.equal(run('a.target.playCount'),1);
  run("a.update(.016,'flight')");assert.equal(run('a.stats().activeActions'),0);
  assert.equal(run("b.stats().state"),'idle');
  run("a.update(.016,'run',12);a.reset()");assert.equal(run('a.stats().state'),null);
  assert.equal(run('a.stats().activeActions'),0);
});
test('jump uses ascending, apex and landing poses tied to simulation, without changing physics',()=>{
  const {run}=context();
  const launch=plain(run('playerJumpEnvelope(.8,7.2)'));
  const apex=plain(run('playerJumpEnvelope(1.55,0)'));
  const down=plain(run('playerJumpEnvelope(.55,-7.2)'));
  assert.ok(launch.takeoff > apex.takeoff);
  assert.ok(apex.tuck > launch.tuck && apex.tuck > down.tuck);
  assert.ok(down.landing > apex.landing);
  assert.deepEqual(plain(run('playerJumpEnvelope(0,-9.2)')),{air:0,tuck:0,takeoff:0,landing:0});
  for(const [input,want] of [
    [{gameState:'play',py:.1,vy:7,speed:14},'jump'],
    [{gameState:'play',speed:14,landing:.8},'land'],
    [{gameState:'play',slide:1,speed:12},'duck'],
    [{gameState:'play',stumble:4,speed:10},'stumble'],
    [{gameState:'play',speed:24},'run'],
    [{gameState:'play',speed:15,sprint:true},'sprint'],
    [{gameState:'play',speed:24,sprint:true,py:.3},'jump'],
    [{gameState:'play',speed:24,sprint:true,slide:1},'duck'],
    [{gameState:'dead'},'death'],
    [{gameState:'play',flight:true,speed:12},'flight']
  ]) {assert.equal(run('selectPlayerAnimation('+JSON.stringify(input)+')'),want);}
});

test('invalid frame inputs cannot contaminate jump envelopes or saved rig samples',()=>{
  const {c,run}=context();const r=rig();c.root=r.root;
  assert.deepEqual(plain(run('playerJumpEnvelope(NaN, Infinity)')),{air:0,tuck:0,takeoff:0,landing:0});
  run("globalThis.ctrl=new ActorAnimationController(root,[],{role:'pursuer'});ctrl.update(.016,'pursue')");
  r.arm.position.x=NaN;
  run('ctrl.pose.captureClean()');
  assert.equal(r.arm.position.x,0);
  assert.equal(run('ctrl.stats().invalidSamples'),1);
  run("ctrl.update(NaN,'pursue',Infinity)");
  assert.equal(r.arm.position.x,0);
});

test('duck preserves the running clip, phase and playback rate; landing resumes a looping gait',()=>{
  const {c,run}=context();c.root=rig().root;c.clips=[clip('Walk'),clip('Idle')];
  run("globalThis.ctrl=new ActorAnimationController(root,clips);for(let i=0;i<10;i++)ctrl.update(.016,'run',12);globalThis.gait=ctrl.target;globalThis.elapsed=gait.time");
  run("for(let i=0;i<10;i++)ctrl.update(.016,'duck',12)");
  assert.equal(run('ctrl.target===gait'),true);
  assert.equal(run('gait.playCount'),1);
  assert.ok(run('gait.time>elapsed'));
  assert.equal(run('gait.timeScale'),12/8.5);
  run("ctrl.update(.016,'jump',12);ctrl.update(.016,'land',12)");
  assert.equal(run('ctrl.target===gait'),true);
  assert.equal(run('gait.loop'),'repeat');
  assert.ok(run('gait.timeScale>0'));
});

test('forward leap keeps the trailing leg behind and transitions continuously into landing',()=>{
  const {run}=context();
  const launch=plain(run('runningJumpStride(7.2,.45)'));
  const flight=plain(run('runningJumpStride(3.3,1.5)'));
  const apex=plain(run('runningJumpStride(0,1.55)'));
  const down=plain(run('runningJumpStride(-7.2,.45)'));
  assert.ok(flight.leadThigh>55 && flight.leadShin>20);
  assert.ok(flight.trailThigh< -15 && flight.trailShin< -70);
  assert.ok(apex.torso<20 && apex.trailThigh<0 && apex.sameArm>25);
  assert.ok(down.leadThigh<25 && down.leadShin<20 && down.trailThigh>down.leadThigh);
  assert.ok(flight.oppositeArm>flight.sameArm && launch.sameArm<0);
  const poses=plain(run('Array.from({length:101},(_,i)=>runningJumpStride(9.2-18.4*i/100,1))'));
  for(const [i,pose] of poses.entries()){
    assert.ok(Object.values(pose).every(Number.isFinite));
    assert.ok(pose.leadShin<=pose.leadThigh && pose.trailShin<=pose.trailThigh);
    assert.ok(!('trailOut' in pose) && !('trailShinOut' in pose));
    if(i)for(const key of ['leadThigh','trailThigh','leadShin','trailShin','torso','sameArm','oppositeArm'])
      assert.ok(Math.abs(poses[i-1][key]-pose[key])<8,key);
  }
  assert.ok(Object.values(plain(run('runningJumpStride(NaN,NaN)'))).every(Number.isFinite));
});

test('moderate duck knee solve keeps both bone lengths and a stable forward knee plane',()=>{
  const {run}=context();
  for(const f of [-.35,-.1,0,.1,.35]){
    const u=-.73,upper=.47,lower=.45;
    const pose=plain(run(`sagittalDuckKnee(${f},${u},${upper},${lower})`));
    assert.ok(Math.abs(Math.hypot(pose.upperF,pose.upperU)-upper)<1e-8);
    assert.ok(Math.abs(Math.hypot(pose.lowerF,pose.lowerU)-lower)<1e-8);
    assert.ok(Math.abs(pose.upperF+pose.lowerF-f)<1e-8);
    assert.ok(Math.abs(pose.upperU+pose.lowerU-u)<1e-8);
    assert.ok(pose.upperF*u-pose.upperU*f<0,'knee must bend toward forward');
  }
  assert.equal(run('sagittalDuckKnee(NaN,-1,.4,.4)'),null);
  const nearlyStraight=plain(run('sagittalDuckKnee(0,-.84,.45,.45)'));
  assert.ok(nearlyStraight.upperF>.1&&nearlyStraight.upperF<.2);
});

test('lateral lane dodge, side-jump, cornering turn and 180 skid-turn kinematics remain finite and inert at rest',()=>{
  const {run}=context();
  assert.equal(run('playerLateralDodgeKinematics(0,false).active'),false);
  assert.equal(run('playerLateralDodgeKinematics(NaN,true).active'),false);
  const groundR=plain(run('playerLateralDodgeKinematics(9.5,false)'));
  const airR=plain(run('playerLateralDodgeKinematics(9.5,true)'));
  const groundL=plain(run('playerLateralDodgeKinematics(-9.5,false)'));
  assert.ok(groundR.active && groundR.leadSide==='Right' && groundR.spineRoll>0 && groundR.leadAbduct<0);
  assert.ok(airR.active && Math.abs(airR.spineRoll)>Math.abs(groundR.spineRoll) && Math.abs(airR.leadAbduct)>Math.abs(groundR.leadAbduct));
  assert.ok(groundL.active && groundL.leadSide==='Left' && groundL.spineRoll<0 && groundL.leadAbduct>0);

  assert.equal(run('playerTurnKinematics(0,.016,0).active'),false);
  const turnL=plain(run('playerTurnKinematics(.06,.016,0)'));
  const wrapR=plain(run('playerTurnKinematics(Math.PI*2-.06,.016,0)'));
  assert.ok(turnL.active && turnL.headYaw>0 && turnL.spineYaw>0 && turnL.spineRoll<0);
  assert.ok(wrapR.active && wrapR.headYaw<0 && wrapR.spineYaw<0 && wrapR.spineRoll>0);

  const brake=plain(run('playerSkidTurnKinematics(.45)'));
  const recoil=plain(run('playerSkidTurnKinematics(1.25)'));
  const pivot=plain(run('playerSkidTurnKinematics(1.98)'));
  assert.equal(brake.phase,'brake');
  assert.equal(recoil.phase,'recoil');
  assert.equal(pivot.phase,'pivot');
  assert.ok(brake.torsoBack>10 && recoil.duck>brake.duck && pivot.twistYaw>20);
});


test('sprint drives opposite arms and knees with a continuous, bounded cadence',()=>{
  const {run}=context();
  const lead=run('sprintStride(.76)'),trail=run('sprintStride(.26)');
  assert.ok(lead.thigh>=60 && trail.thigh<0 && lead.arm<-50 && trail.arm>35);
  const last=run('sprintStride(.99999)'),first=run('sprintStride(0)');
  for(const k of Object.keys(first))assert.ok(Math.abs(last[k]-first[k])<.01);
  assert.ok(run('sprintCadence(24)>sprintCadence(12) && sprintCadence(55)<=2.65'));
});

test('police support foot moves backwards exactly by patrol displacement while swing clears the ground',()=>{
  const {run}=context();
  for(const stride of [1.2,1.6,2]){
    const start=plain(run(`policeStep(.15,${stride},1)`));
    const end=plain(run(`policeStep(.2,${stride},1)`));
    assert.ok(start.planted&&end.planted);
    assert.ok(Math.abs(end.forward-start.forward+.05*stride)<1e-10);
    const swing=plain(run(`policeStep(.75,${stride},1)`));
    assert.ok(!swing.planted&&swing.lift>.2);
    assert.ok(Math.abs(plain(run(`policeStep(.5,${stride},1)`)).forward+stride/4)<1e-10);
    assert.ok(Math.abs(plain(run(`policeStep(1,${stride},1)`)).forward-stride/4)<1e-10);
  }
});

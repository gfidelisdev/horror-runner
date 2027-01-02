// Player, adaptive Pursuer (Eldritch / Bully Gang), and Obstacle builders

// Player
const P = new THREE.Group();
scene.add(P);
const pFallback = new THREE.Group();
P.add(pFallback);
const cloak = new THREE.Mesh(new THREE.ConeGeometry(.55, 1.4, 8), mCloak); cloak.position.y = 1;
const hood = new THREE.Mesh(new THREE.ConeGeometry(.3, .55, 8), mHood); hood.position.y = 1.85;
const head = new THREE.Mesh(new THREE.SphereGeometry(.2, 8, 6), mBone); head.position.y = 1.68;
const legs = [-1, 1].map(s => {
  const l = new THREE.Mesh(new THREE.BoxGeometry(.18, .5, .2), mBlack);
  l.geometry.translate(0, -.25, 0); l.position.set(s * .17, .5, 0); pFallback.add(l); return l;
});
const pArms = [-1, 1].map(s => {
  const a = new THREE.Mesh(new THREE.BoxGeometry(.14, .48, .16), mCloak);
  a.geometry.translate(0, -.22, 0); a.position.set(s * .38, 1.38, 0); pFallback.add(a); return a;
});
pFallback.add(cloak, hood, head);

const playerModels = {};
let activePlayerForm = 'boy';
let activePlayerModel = null;

function updatePlayerAppearance(form = activePlayerForm) {
  activePlayerForm = form;
  if (typeof realisticPlayerMesh !== 'undefined' && realisticPlayerMesh) {
    activePlayerModel = realisticPlayerMesh;
    realisticPlayerMesh.visible = !FP;
    for (const k in playerModels) playerModels[k].visible = false;
    pFallback.visible = false;
    return;
  }
  activePlayerModel = playerModels[form] || null;
  for (const k in playerModels) {
    playerModels[k].visible = !FP && k === form;
  }
  pFallback.visible = !FP && !activePlayerModel;
}

// Preserve native gait under a forward torso bend. Airborne poses are aimed
// in player space so exported skeleton orientation cannot reverse the stride.
let _prevPlayerPy = 0;
let _landComp = 0;
let _landState = typeof createPlayerLandingState === 'function' ? createPlayerLandingState() : {impact:0,elapsed:0,duration:.28,prevPy:0,minVy:0};
let _dodgeState = typeof createPlayerDodgeState === 'function' ? createPlayerDodgeState() : {vel:0,prevVel:0,settle:0,settleDir:0};
let _jumpLead = 'Left', _wasJumping = false, _jumpActor = null;
let _prevPlayerYaw = null, _turnPoseBlend = 0;
const _poseForward = new THREE.Vector3(), _poseUp = new THREE.Vector3(), _poseRight = new THREE.Vector3();
const _poseDir = new THREE.Vector3(), _poseFrom = new THREE.Vector3(), _poseTo = new THREE.Vector3();
const _poseInverse = new THREE.Matrix4(), _poseTurn = new THREE.Quaternion(), _poseBlend = new THREE.Quaternion();
const _poseAxisLocal = new THREE.Vector3(), _poseParentQuat = new THREE.Quaternion(), _poseAxisQuat = new THREE.Quaternion();

function resetActorAnimations() {
  sprintCycle=sprintBlend=0;
  _prevPlayerPy = 0;
  _landComp = 0;
  _landState = typeof createPlayerLandingState === 'function' ? createPlayerLandingState() : {impact:0,elapsed:0,duration:.28,prevPy:0,minVy:0};
  _dodgeState = typeof createPlayerDodgeState === 'function' ? createPlayerDodgeState() : {vel:0,prevVel:0,settle:0,settleDir:0};
  _jumpLead = 'Left'; _wasJumping = false; _jumpActor = null;
  _prevPlayerYaw = null; _turnPoseBlend = 0;
  _wpnAimYaw = 0;
  for (const model of new Set([...Object.values(playerModels), activePlayerModel, vortexModel])) {
    if (model && model.userData.actorAnimation) model.userData.actorAnimation.reset();
  }
}

function playerPoseAxes() {
  P.updateWorldMatrix(true,false);
  _poseForward.set(0,0,-1).transformDirection(P.matrixWorld);
  _poseUp.set(0,1,0).transformDirection(P.matrixWorld);
  _poseRight.set(1,0,0).transformDirection(P.matrixWorld);
}
function rotatePlayerBoneWorld(b, name, worldAxis, degrees) {
  const bone = b?.[name]?.bone;
  if (!bone || !bone.parent || !Number.isFinite(degrees) || Math.abs(degrees) < 1e-4) return;
  bone.parent.getWorldQuaternion(_poseParentQuat);
  _poseAxisLocal.copy(worldAxis).applyQuaternion(_poseParentQuat.invert()).normalize();
  if (_poseAxisLocal.lengthSq() < 1e-12) return;
  _poseAxisQuat.setFromAxisAngle(_poseAxisLocal, degrees * Math.PI / 180);
  bone.quaternion.premultiply(_poseAxisQuat).normalize();
  bone.updateWorldMatrix(false, true);
}
function aimPlayerDirection(b, from, to, worldDirection, weight=1) {
  const bone=b[from]?.bone,tip=b[to]?.bone;
  if(!bone||!tip||!bone.parent||weight<=0)return;
  bone.updateWorldMatrix(true,false);
  tip.getWorldPosition(_poseTo);bone.getWorldPosition(_poseFrom);
  _poseTo.sub(_poseFrom);
  if(_poseTo.lengthSq()<1e-12 || worldDirection.lengthSq()<1e-12)return;
  _poseInverse.copy(bone.parent.matrixWorld).invert();
  _poseTo.transformDirection(_poseInverse);_poseDir.copy(worldDirection).transformDirection(_poseInverse);
  _poseTurn.setFromUnitVectors(_poseTo,_poseDir);
  _poseBlend.identity().slerp(_poseTurn,Math.min(1,weight));
  bone.quaternion.premultiply(_poseBlend).normalize();
  bone.updateWorldMatrix(false,false);
}
function aimPlayerSegment(b,from,to,degrees,upwards,weight=1,out=0) {
  const pitch=degrees*Math.PI/180, abduction=out*Math.PI/180;
  // Pitch is sagittal; abduction is lateral, independent of the local rig axes.
  const direction=_poseUp.clone().multiplyScalar((upwards?1:-1)*Math.cos(pitch)*Math.cos(abduction))
    .addScaledVector(_poseForward,Math.sin(pitch)*Math.cos(abduction))
    .addScaledVector(_poseRight,Math.sin(abduction));
  aimPlayerDirection(b,from,to,direction,weight);
}
function chooseJumpLead(b) {
  if (b?.LeftLeg && b?.RightLeg) {
    playerPoseAxes();
    const difference=b.LeftLeg.bone.getWorldPosition(_poseTo)
      .sub(b.RightLeg.bone.getWorldPosition(_poseFrom)).dot(_poseForward);
    if (Math.abs(difference)>.025) return difference>0?'Left':'Right';
  }
  return _jumpLead==='Left'?'Right':'Left';
}
// Keep the lowest planted foot flush with the running surface without altering
// the simulation hitbox or breaking authored crouch/jump comparisons.
function groundPlayerFeet(b, targetLift=0, weight=1) {
  const hip=b?.Hips?.bone;
  if(!hip?.parent||weight<=0)return 0;
  playerPoseAxes();
  P.getWorldPosition(_poseFrom);
  const samples=[];
  for(const name of ['LeftToe','RightToe','LeftFoot','RightFoot']){
    const bone=b[name]?.bone;
    if(!bone)continue;
    bone.updateWorldMatrix(true,false);
    const height=bone.getWorldPosition(_poseTo).sub(_poseFrom).dot(_poseUp);
    samples.push({height,isToe:name.endsWith('Toe')});
  }
  if(!samples.length)return 0;
  const adjust=typeof computeFootGroundAdjust==='function'
    ? computeFootGroundAdjust(samples,targetLift)
    : 0;
  if(Math.abs(adjust)<1e-4)return 0;
  hip.getWorldPosition(_poseTo).addScaledVector(_poseUp,adjust*Math.min(1,weight));
  hip.position.copy(hip.parent.worldToLocal(_poseTo));
  hip.updateWorldMatrix(false,true);
  return adjust;
}
// Correct the gait only around a fixed player-space hinge axis. Unlike
// unrestricted world-direction retargeting this cannot twist a knee sideways.
function bendDuckSegment(b,from,to,f,u) {
  const bone=b[from]?.bone,tip=b[to]?.bone;
  if(!bone||!tip||!bone.parent)return;
  const old=tip.getWorldPosition(new THREE.Vector3()).sub(bone.getWorldPosition(new THREE.Vector3()));
  const currentF=old.dot(_poseForward),currentU=old.dot(_poseUp);
  // With forward = -Z and up = +Y, F->U is positive around +X.
  const angle=Math.atan2(currentF*u-currentU*f,currentF*f+currentU*u);
  if(!Number.isFinite(angle))return;
  const axis=_poseRight.clone().applyQuaternion(bone.parent.getWorldQuaternion(new THREE.Quaternion()).invert());
  bone.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(axis,angle)).normalize();
  bone.updateWorldMatrix(false,true);
}
function lowerRunningHips(b,amount,dropRatio=.085) {
  const hips=b.Hips?.bone;
  if(!hips?.parent||amount<=0||dropRatio<=0)return;
  const targets=['Left','Right'].flatMap(side=>{
    const hip=b[side+'UpLeg']?.bone,knee=b[side+'Leg']?.bone,foot=b[side+'Foot']?.bone;
    if(!hip||!knee||!foot)return [];
    const a=hip.getWorldPosition(new THREE.Vector3()),k=knee.getWorldPosition(new THREE.Vector3()),f=foot.getWorldPosition(new THREE.Vector3());
    const upper=k.clone().sub(a),lower=f.clone().sub(k);
    return [{side,hip,foot,f,upper:Math.hypot(upper.dot(_poseForward),upper.dot(_poseUp)),
      lower:Math.hypot(lower.dot(_poseForward),lower.dot(_poseUp)),q:foot.getWorldQuaternion(new THREE.Quaternion())}];
  });
  if(targets.length!==2)return;
  const legLength=targets.reduce((sum,t)=>sum+t.upper+t.lower,0)/2;
  if(!Number.isFinite(legLength)||legLength<.1)return;
  const drop=Math.min(.16,dropRatio*amount);
  const world=hips.getWorldPosition(new THREE.Vector3()).addScaledVector(_poseUp,-legLength*drop);
  hips.position.copy(hips.parent.worldToLocal(world));
  hips.updateWorldMatrix(false,true);
  for(const {side,hip,foot,f,upper,lower,q} of targets){
    const target=f.clone().sub(hip.getWorldPosition(new THREE.Vector3()));
    const pose=sagittalDuckKnee(target.dot(_poseForward),target.dot(_poseUp),upper,lower);
    if(!pose)continue;
    bendDuckSegment(b,side+'UpLeg',side+'Leg',pose.upperF,pose.upperU);
    bendDuckSegment(b,side+'Leg',side+'Foot',pose.lowerF,pose.lowerU);
    // Keep the planted foot's authored world orientation as well as its path.
    foot.quaternion.copy(foot.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(q)).normalize();
  }
}
function applyRunningDuckPose(amount) {
  const b=activePlayerModel?.userData.rigBones;
  if(!b||amount<=0)return;
  playerPoseAxes();
  lowerRunningHips(b,amount);
  // Moderate, athletic lean rather than a near-horizontal trunk.
  aimPlayerSegment(b,'Spine','Spine1',62,true,amount);
  aimPlayerSegment(b,'Spine1','Spine2',69,true,amount);
  aimPlayerSegment(b,'Spine2','Neck',73,true,amount);
  aimPlayerSegment(b,'Neck','Head',48,true,amount);
  if(!weaponGroup.visible&&activePlayerForm!=='straitjacket'){
    // Arms keep pumping, but fold alongside the lowered trunk instead of
    // dangling with the shoulders. Use the native arm motion as the input.
    for(const side of ['Left','Right']){
      const arm=b[side+'Arm']?.bone, elbow=b[side+'ForeArm']?.bone;
      if(!arm||!elbow)continue;
      const dir=elbow.getWorldPosition(new THREE.Vector3()).sub(arm.getWorldPosition(new THREE.Vector3()));
      dir.addScaledVector(_poseUp,-dir.length()*.5*amount).normalize();
      aimPlayerDirection(b,side+'Arm',side+'ForeArm',dir,amount*.65);
    }
  }
}
// The boy only has Walk. Drive all four rigs in player space so a faster
// Walk or an already capped Run never substitutes for the active sprint.
let sprintCycle=0,sprintBlend=0;
function applyPlayerSprintPose(){
  const b=activePlayerModel?.userData.rigBones;
  const w=sprintBlend;
  const left=sprintStride(sprintCycle),right=sprintStride(sprintCycle+.5);
  if(!b){
    for(const [i,k] of [left,right].entries()){
      legs[i].rotation.x+=(k.thigh*Math.PI/180-legs[i].rotation.x)*w;
      pArms[i].rotation.x+=(k.arm*Math.PI/180-pArms[i].rotation.x)*w;
    }
    return;
  }
  playerPoseAxes();
  const lean=23+2*Math.cos(4*Math.PI*sprintCycle);
  aimPlayerSegment(b,'Spine','Spine1',lean,true,w);
  aimPlayerSegment(b,'Spine1','Spine2',lean+4,true,w);
  aimPlayerSegment(b,'Spine2','Neck',lean,true,w);
  aimPlayerSegment(b,'Neck','Head',6,true,w);
  const pump=!weaponGroup.visible&&activePlayerForm!=='straitjacket';
  for(const side of ['Left','Right']){
    const k=side==='Left'?left:right,out=side==='Left'?-1:1;
    aimPlayerSegment(b,side+'UpLeg',side+'Leg',k.thigh,false,w);
    aimPlayerSegment(b,side+'Leg',side+'Foot',k.shin,false,w);
    aimPlayerSegment(b,side+'Foot',side+'Toe',k.toe,false,w);
    if(pump){
      aimPlayerSegment(b,side+'Arm',side+'ForeArm',k.arm,false,w,out*10);
      aimPlayerSegment(b,side+'ForeArm',side+'Hand',k.forearm,false,w,-out*6);
    }
  }
  // Align the lower foot with the floor for stance, allowing both feet
  // to leave it during the two flight intervals. Never move the hitbox.
  const step=sprintCycle % .5;
  const lift=step<.26?0:.10*Math.sin(Math.PI*(step-.26)/.24);
  groundPlayerFeet(b,lift,w);
}

function applyRunningJumpPose(height,velocity,landing=0) {
  const stride=runningJumpStride(velocity,height);
  const weight=landing||stride.weight;
  const lead=_jumpLead,trail=lead==='Left'?'Right':'Left';
  const b=activePlayerModel?.userData.rigBones;
  if(!b){
    const i=lead==='Left'?0:1;
    legs[i].rotation.x=stride.leadThigh*Math.PI/180;
    legs[1-i].rotation.x=stride.trailThigh*Math.PI/180;
    legs[0].rotation.z=legs[1].rotation.z=0;
    pArms[i].rotation.x=stride.sameArm*Math.PI/180;
    pArms[1-i].rotation.x=stride.oppositeArm*Math.PI/180;
    return;
  }
  playerPoseAxes();
  const lateral=trail==='Left'?-1:1;
  aimPlayerSegment(b,lead+'UpLeg',lead+'Leg',stride.leadThigh,false,weight);
  aimPlayerSegment(b,trail+'UpLeg',trail+'Leg',stride.trailThigh,false,weight);
  aimPlayerSegment(b,lead+'Leg',lead+'Foot',stride.leadShin,false,weight);
  aimPlayerSegment(b,trail+'Leg',trail+'Foot',stride.trailShin,false,weight);
  aimPlayerSegment(b,'Spine','Spine1',stride.torso,true,weight);
  aimPlayerSegment(b,'Spine1','Spine2',stride.torso+7,true,weight);
  aimPlayerSegment(b,'Spine2','Neck',stride.torso+4,true,weight);
  aimPlayerSegment(b,'Neck','Head',stride.torso*.5,true,weight*.8);
  if(!weaponGroup.visible&&activePlayerForm!=='straitjacket'){
    aimPlayerSegment(b,lead+'Arm',lead+'ForeArm',stride.sameArm,false,weight*.9,lateral*-10);
    aimPlayerSegment(b,trail+'Arm',trail+'ForeArm',stride.oppositeArm,false,weight*.9,lateral*10);
    aimPlayerSegment(b,lead+'ForeArm',lead+'Hand',Math.min(105,stride.sameArm+45),false,weight*.85,lateral*-8);
    aimPlayerSegment(b,trail+'ForeArm',trail+'Hand',Math.min(105,stride.oppositeArm+25),false,weight*.85,lateral*8);
  }
}
function applyPlayerLandingPose(landK) {
  const b=activePlayerModel?.userData.rigBones;
  if(!b||!landK?.active)return;
  if(landK.strideBlend>.01) applyRunningJumpPose(0,-9.2,landK.strideBlend);
  playerPoseAxes();
  // Absorb downward weight through planted knees, forward torso brace and counterbalance arms.
  lowerRunningHips(b,1,landK.hipDropFrac);
  rotatePlayerBoneWorld(b,'Spine',_poseRight,-landK.torsoPitch*.45);
  rotatePlayerBoneWorld(b,'Spine1',_poseRight,-landK.torsoPitch*.55);
  rotatePlayerBoneWorld(b,'Head',_poseRight,landK.headPitch);
  if(!weaponGroup.visible&&activePlayerForm!=='straitjacket'){
    rotatePlayerBoneWorld(b,'LeftArm',_poseForward,landK.armOut);
    rotatePlayerBoneWorld(b,'RightArm',_poseForward,-landK.armOut);
    rotatePlayerBoneWorld(b,'LeftArm',_poseRight,landK.armBack);
    rotatePlayerBoneWorld(b,'RightArm',_poseRight,landK.armBack);
  }
}
function applyPlayerImpactPose(impactK) {
  const b=activePlayerModel?.userData.rigBones;
  if(!impactK?.active)return;
  if(!b){
    pArms[0].rotation.x += Math.sin(t * 22) * .28 * impactK.intensity;
    pArms[1].rotation.x -= Math.sin(t * 22) * .28 * impactK.intensity;
    return;
  }
  playerPoseAxes();
  if(impactK.hipDropFrac>.004) lowerRunningHips(b,1,impactK.hipDropFrac);
  rotatePlayerBoneWorld(b,'Spine',_poseRight,-impactK.torsoPitch*.45);
  rotatePlayerBoneWorld(b,'Spine1',_poseRight,-impactK.torsoPitch*.55);
  rotatePlayerBoneWorld(b,'Spine1',_poseForward,impactK.spineRoll*.55);
  rotatePlayerBoneWorld(b,'Spine2',_poseForward,impactK.spineRoll*.45);
  rotatePlayerBoneWorld(b,'Spine1',_poseUp,impactK.spineYaw*.45);
  rotatePlayerBoneWorld(b,'Spine2',_poseUp,impactK.spineYaw*.55);
  rotatePlayerBoneWorld(b,'Head',_poseRight,-impactK.headPitch);
  if(!weaponGroup.visible&&activePlayerForm!=='straitjacket'&&impactK.armFlare>.2){
    rotatePlayerBoneWorld(b,'LeftArm',_poseForward,impactK.armFlare);
    rotatePlayerBoneWorld(b,'RightArm',_poseForward,-impactK.armFlare);
    rotatePlayerBoneWorld(b,'LeftArm',_poseRight,-impactK.armFlare*.45);
    rotatePlayerBoneWorld(b,'RightArm',_poseRight,-impactK.armFlare*.35);
  }
}
function applyFallbackLocomotion(frame) {
  const runAmt=frame.speed>.6?Math.min(1,frame.speed/14):0;
  const swing=Math.sin(frame.phase)*runAmt;
  const stagger=Math.max(0,Math.min(1,(frame.stumble-3.1)/1.1));
  legs[0].rotation.x=swing*.95; legs[1].rotation.x=-swing*.95;
  legs[0].rotation.z=legs[1].rotation.z=0;
  pArms[0].rotation.x=-swing*.85+Math.sin(frame.t*22)*.35*stagger;
  pArms[1].rotation.x=swing*.85-Math.sin(frame.t*22)*.35*stagger;
  const b=activePlayerModel?.userData.rigBones;
  if (!b) return;
  playerPoseAxes();
  if(stagger>0) aimPlayerSegment(b,'Spine','Spine1',15+Math.sin(frame.t*20)*12,true,stagger);
  for (const side of ['Left','Right']) {
    const sign=side==='Left'?1:-1;
    aimPlayerSegment(b,side+'UpLeg',side+'Leg',swing*sign*42,false);
    aimPlayerSegment(b,side+'Leg',side+'Foot',Math.min(0,swing*sign*68),false);
    if (!weaponGroup.visible && activePlayerForm!=='straitjacket') {
      aimPlayerSegment(b,side+'Arm',side+'ForeArm',-swing*sign*30,false);
      aimPlayerSegment(b,side+'ForeArm',side+'Hand',32,false,runAmt);
    }
  }
}
function applyPlayerLateralPose(lateralVel, airborne=false, dodgeOverride=null, skipPlant=false) {
  const b = activePlayerModel?.userData.rigBones;
  if (!b || typeof playerLateralDodgeKinematics !== 'function') return;
  const k = dodgeOverride || playerLateralDodgeKinematics(lateralVel, airborne);
  if (!k.active) return;
  playerPoseAxes();
  if (!airborne && !skipPlant && k.plantDropFrac > .004) {
    lowerRunningHips(b, 1, k.plantDropFrac);
  }
  const trailSide = k.leadSide === 'Right' ? 'Left' : 'Right';
  const totalRoll = (k.spineRoll || 0) + (k.counterRoll || 0);
  rotatePlayerBoneWorld(b, 'Spine', _poseForward, totalRoll * .45);
  rotatePlayerBoneWorld(b, 'Spine1', _poseForward, totalRoll * .55);
  rotatePlayerBoneWorld(b, 'Neck', _poseForward, (k.headRoll || 0) * .5);
  rotatePlayerBoneWorld(b, 'Head', _poseForward, (k.headRoll || 0) * .5);
  rotatePlayerBoneWorld(b, 'Head', _poseUp, k.headYaw || 0);
  rotatePlayerBoneWorld(b, k.leadSide + 'UpLeg', _poseForward, k.leadAbduct || 0);
  rotatePlayerBoneWorld(b, trailSide + 'UpLeg', _poseForward, k.trailAbduct || 0);
  if (!weaponGroup.visible && activePlayerForm !== 'straitjacket' && (k.armOut || 0) > .1) {
    rotatePlayerBoneWorld(b, 'LeftArm', _poseForward, k.armOut);
    rotatePlayerBoneWorld(b, 'RightArm', _poseForward, -k.armOut);
  }
}
function applyPlayerTurnPose(dt, currentYaw) {
  const b = activePlayerModel?.userData.rigBones;
  if (!b || !Number.isFinite(currentYaw) || typeof playerTurnKinematics !== 'function') return;
  if (_prevPlayerYaw === null) {
    _prevPlayerYaw = currentYaw;
    return;
  }
  const dYaw = currentYaw - _prevPlayerYaw;
  _prevPlayerYaw = currentYaw;
  const k = playerTurnKinematics(dYaw, dt, _turnPoseBlend);
  _turnPoseBlend = k.blend;
  if (!k.active) return;
  playerPoseAxes();
  rotatePlayerBoneWorld(b, 'Spine1', _poseUp, k.spineYaw * .45);
  rotatePlayerBoneWorld(b, 'Spine2', _poseUp, k.spineYaw * .55);
  rotatePlayerBoneWorld(b, 'Spine1', _poseForward, k.spineRoll);
  rotatePlayerBoneWorld(b, 'Neck', _poseUp, k.neckYaw);
  rotatePlayerBoneWorld(b, 'Head', _poseUp, k.headYaw);
}
function applyPlayerSkidTurnPose(skidTime) {
  const b = activePlayerModel?.userData.rigBones;
  if (!b || typeof playerSkidTurnKinematics !== 'function') return;
  const k = playerSkidTurnKinematics(skidTime);
  if (k.duck > .02) applyRunningDuckPose(k.duck);
  playerPoseAxes();
  if (k.torsoBack > .1) {
    rotatePlayerBoneWorld(b, 'Spine1', _poseRight, -k.torsoBack * .55);
    rotatePlayerBoneWorld(b, 'Spine2', _poseRight, -k.torsoBack * .45);
  }
  if (Math.abs(k.twistYaw) > .1) {
    rotatePlayerBoneWorld(b, 'Spine1', _poseUp, k.twistYaw * .35);
    rotatePlayerBoneWorld(b, 'Spine2', _poseUp, k.twistYaw * .45);
    rotatePlayerBoneWorld(b, 'Neck', _poseUp, k.twistYaw * .55);
    rotatePlayerBoneWorld(b, 'Head', _poseUp, k.twistYaw * .75);
  }
  if (Math.abs(k.headPitch) > .1) rotatePlayerBoneWorld(b, 'Head', _poseRight, k.headPitch);
  if (!weaponGroup.visible && activePlayerForm !== 'straitjacket' && k.armSpread > .5) {
    rotatePlayerBoneWorld(b, 'LeftArm', _poseForward, k.armSpread);
    rotatePlayerBoneWorld(b, 'RightArm', _poseForward, -k.armSpread);
  }
}
function animatePlayerFrame(dt, amt, motion = {}) {
  const height=actorNumber(motion.py ?? py), velocity=actorNumber(motion.vy ?? vy);
  const frame={speed:actorNumber(motion.speed ?? speed),stumble:actorNumber(motion.stumble ?? stumbleT),
    phase:actorNumber(phase),t:actorNumber(t),pxVel:actorNumber(motion.pxVel ?? pxVel),state:motion.state || state};
  amt=Math.max(0,Math.min(1,actorNumber(amt))); dt=Math.max(0,actorNumber(dt));
  const comfort = !!(motion.comfort ?? (typeof reduceMotion !== 'undefined' && reduceMotion));
  if (typeof stepPlayerLandingState === 'function') {
    stepPlayerLandingState(_landState, dt, height, velocity);
  }
  const landK = typeof playerLandingKinematics === 'function'
    ? playerLandingKinematics(_landState, comfort)
    : {active:false, amount:0};
  _prevPlayerPy = height;
  _landComp = _landState.impact > 0
    ? Math.max(landK.amount, _landState.impact * Math.max(0, 1 - _landState.elapsed / Math.max(.01, _landState.duration)))
    : 0;
  const desired=selectPlayerAnimation({gameState:frame.state,py:height,vy:velocity,slide:amt,
    stumble:frame.stumble,speed:frame.speed,landing:_landComp,
    sprint:!!(motion.sprint ?? (typeof runnerSprint!=='undefined' && runnerSprint.active))});
  const controller=activePlayerModel?.userData.actorAnimation;
  const driving=desired==='sprint' && frame.state==='play';
  if(driving && !sprintBlend){
    // Start on whichever leg already leads instead of swapping feet.
    sprintCycle=chooseJumpLead(controller?.pose.bones)==='Left' ? .76 : .26;
  }
  if(driving||desired==='run'||desired==='walk'){
    sprintBlend=Math.max(0,Math.min(1,sprintBlend+(driving?8:-6)*dt));
    if(sprintBlend)sprintCycle=(sprintCycle+dt*sprintCadence(frame.speed))%1;
  }else sprintBlend=0;
  if (typeof stepPlayerDodgeState === 'function') {
    stepPlayerDodgeState(_dodgeState, dt, frame.pxVel, desired === 'jump');
  }
  if (FP) return false;
  if (desired==='jump' && (!_wasJumping || _jumpActor!==activePlayerModel)) {
    _jumpLead=chooseJumpLead(activePlayerModel?.userData.rigBones);
    _jumpActor=activePlayerModel;
  }
  _wasJumping=desired==='jump';
  if (frame.state === 'skid_turn') {
    const skidNative = controller && controller.update(dt, 'idle', 0, {fade:.12});
    applyPlayerSkidTurnPose(motion.beatT ?? (typeof beatT !== 'undefined' ? beatT : 0));
    return !!skidNative;
  }
  const fadeTime = (desired==='jump'||desired==='land'||desired==='stumble') ? .085 : .14;
  const native=controller && controller.update(dt,desired,frame.speed,{fade:fadeTime});
  const rigBones = activePlayerModel?.userData.rigBones;
  const impactK = typeof playerImpactKinematics === 'function'
    ? playerImpactKinematics(frame.stumble, frame.t, comfort)
    : {active:false};
  if (desired==='jump' && !native) applyRunningJumpPose(height,velocity);
  else if (!['death','scripted'].includes(desired)) {
    if (!native) applyFallbackLocomotion(frame);
    if (sprintBlend && !controller?.clips.sprint) applyPlayerSprintPose();
    else if (rigBones && desired !== 'duck') groundPlayerFeet(rigBones, 0, 1);
    if (desired==='duck') applyRunningDuckPose(amt);
    else {
      if (landK.active && !controller?.clips.land && activePlayerModel) applyPlayerLandingPose(landK);
      if (impactK.active && !controller?.clips.stumble) applyPlayerImpactPose(impactK);
    }
  }
  if (!['death','scripted'].includes(desired)) {
    const dodgeK = typeof playerDodgePoseKinematics === 'function'
      ? playerDodgePoseKinematics(_dodgeState, desired==='jump', comfort)
      : null;
    applyPlayerLateralPose(frame.pxVel, desired==='jump', dodgeK, desired==='duck');
    const yawNow = motion.yaw !== undefined ? actorNumber(motion.yaw, NaN) : (P ? P.rotation.y : NaN);
    applyPlayerTurnPose(dt, yawNow);
  }
  return !!native;
}

function playerHasNativeDeath() {
  const ctrl=activePlayerModel?.userData.actorAnimation;
  return state==='dead' && !!ctrl?.clips.death;
}
function actorAnimationStats() {
  const info=model=>model?.userData.actorAnimation?model.userData.actorAnimation.stats():null;
  return {form:activePlayerForm,active:info(activePlayerModel),
    forms:Object.fromEntries(Object.entries(playerModels).map(([k,m])=>[k,info(m)])),pursuer:info(vortexModel)};
}

const _wpnRH = new THREE.Vector3(), _wpnLH = new THREE.Vector3();
let _wpnAimYaw = 0;
// Forward-aiming two-handed rifle stance: walks pointing straight ahead (-Z) and subtly tracks enemies
function applyPlayerWeaponPose() {
  if (!weaponGroup.visible || !activePlayerModel || FP) return;
  let b = activePlayerModel.userData.rigBones;
  if (!b) {
    b = {};
    activePlayerModel.traverse(o => {
      if (o.isBone && o.name) {
        b[o.name] = { bone: o, baseRx: o.rotation.x, baseY: o.position.y };
      }
    });
    activePlayerModel.userData.rigBones = b;
  }

  // Subtle horizontal aim tracking toward the closest live enemy ahead on the track
  let targetYaw = 0;
  if (state === 'play' && typeof obs !== 'undefined' && typeof segDistFromPlayer === 'function') {
    let bestDs = 26;
    for (let i = 0; i < obs.length; i++) {
      const o = obs[i];
      if ((o.kind !== 'bully' && o.kind !== 'monster') || o.downed || o.hit) continue;
      const ds = segDistFromPlayer(o.seg, o.s);
      if (ds > 2.0 && ds < bestDs) {
        bestDs = ds;
        targetYaw = Math.max(-0.32, Math.min(0.32, Math.atan2(-(o.x - px), ds)));
      }
    }
  }
  _wpnAimYaw += (targetYaw - _wpnAimYaw) * 0.18;

  const kick = weaponRecoil;
  const armTrack = _wpnAimYaw * 0.35;
  // Right arm tucked near ribs/shoulder, right hand holding pistol grip & trigger
  if (b.RightArm) b.RightArm.bone.rotation.set(-0.32 - kick * 0.14, 0.10 + armTrack, 0.62);
  if (b.RightForeArm) b.RightForeArm.bone.rotation.set(-1.32 - kick * 0.18, 0.0, 0.58);
  // Left arm raised forward & across to support the rifle forend/handguard ahead of right hand
  if (b.LeftArm) b.LeftArm.bone.rotation.set(-1.18 - kick * 0.12, -0.35 + armTrack, -0.68);
  if (b.LeftForeArm) b.LeftForeArm.bone.rotation.set(-0.22 - kick * 0.10, -0.22, -0.52);

  if (b.RightHand) {
    P.updateMatrixWorld(true);
    b.RightHand.bone.getWorldPosition(_wpnRH);
    P.worldToLocal(_wpnRH);
    // Keep rifle barrel pointing forward (-Z in P space), anchored at right grip hand and tracking enemies
    weaponGroup.position.set(_wpnRH.x - 0.04, _wpnRH.y + 0.04, _wpnRH.z + kick * 0.07);
    weaponGroup.rotation.set(kick * 0.14, _wpnAimYaw, 0);
  }
}

const lamp = new THREE.Mesh(new THREE.SphereGeometry(.11, 8, 6), mSig); lamp.position.set(.45, .95, -.3);
const lampL = new THREE.PointLight(0x7fe3c4, 2.1, 22); lampL.position.set(.3, 1.5, -1.6);
const weaponGroup = new THREE.Group();
const wGrip = new THREE.Mesh(new THREE.BoxGeometry(.07, .16, .09), mBark); wGrip.position.set(0, -.06, .04); wGrip.rotation.x = .2;
const wBarrel = new THREE.Mesh(new THREE.BoxGeometry(.06, .07, .32), mMetal); wBarrel.position.set(0, .03, -.1);
weaponGroup.add(wGrip, wBarrel);
const muzzleFlash = new THREE.Mesh(
  new THREE.ConeGeometry(.14, .42, 6),
  new THREE.MeshBasicMaterial({ color: 0xffe488, transparent: true, opacity: .95 })
);
muzzleFlash.rotation.x = -Math.PI / 2;
muzzleFlash.position.set(0, .06, -.66);
muzzleFlash.visible = false;
const muzzleL = new THREE.PointLight(0xffcc66, 0, 12);
muzzleL.position.set(0, .1, -.75);
weaponGroup.add(muzzleFlash, muzzleL);
weaponGroup.position.set(.38, 1.18, -.32);
weaponGroup.visible = false;
P.add(lamp, lampL, weaponGroup);
let rifleModel = null, weaponCooldown = 0, weaponRecoil = 0, muzzleT = 0;
const bulletTracers = [];

// Pursuer root
const D = new THREE.Group();
scene.add(D);

// Mode A: The Old One (vortex GLB when loaded + animated tentacles)
const eldritchGroup = new THREE.Group();
D.add(eldritchGroup);
const eldritchFallback = new THREE.Group();
eldritchGroup.add(eldritchFallback);
const body = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), mBlack);
body.scale.set(5, 8, 4.5); body.position.y = 7; eldritchFallback.add(body);
const horns = [];
for (const s of [-1, 1]) {
  const h = new THREE.Mesh(new THREE.ConeGeometry(.6, 8, 6), mBlack);
  h.position.set(s * 3.4, 14, 0); h.rotation.z = -s * .55; eldritchFallback.add(h); horns.push(h);
}
for (let i = 0; i < 7; i++) {
  const e = new THREE.Mesh(gEye, mEye); e.scale.setScalar(2.2);
  e.position.set((i - 3) * 1.2, 9 + Math.sin(i * 2.3) * 2.5, -3.9); eldritchFallback.add(e);
}
let vortexModel = null;
let vortexFaceModel = null;
const tents = [-9, -6, -3.5, 3.5, 6, 9].map((x, i) => {
  const m = new THREE.Mesh(gTent, mBlack), e = new THREE.Mesh(gEye, mEye);
  e.scale.setScalar(2.4); eldritchGroup.add(m, e);
  return { m, e, x, y: .4 + rnd() * 2.4, ph: i * 1.3 };
});

// Mode B: Bully Gang silhouettes (Chapter 1) with articulated reaching arms/hands
const gangGroup = new THREE.Group();
gangGroup.visible = false;
D.add(gangGroup);
const bullies = [-2.2, 0, 2.2].map((bx, i) => {
  const bg = new THREE.Group();
  const tr = new THREE.Mesh(new THREE.BoxGeometry(.78, 1.05, .44), mBully); tr.position.y = 1.2;
  const hd = new THREE.Mesh(new THREE.SphereGeometry(.23, 8, 6), mBlack); hd.position.y = 1.92;
  for (const ex of [-.08, .08]) {
    const e = new THREE.Mesh(gEye, mEye); e.position.set(ex, 1.94, -.2); e.scale.setScalar(.65); bg.add(e);
  }
  const mkArm = sx => {
    const piv = new THREE.Group();
    piv.position.set(sx * .46, 1.55, -.1);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(.16, .16, 1.0), mBully); arm.position.z = -.5;
    const hand = new THREE.Mesh(new THREE.SphereGeometry(.13, 6, 5), mBone); hand.position.z = -1.02;
    piv.add(arm, hand);
    bg.add(piv);
    return piv;
  };
  const armL = mkArm(-1), armR = mkArm(1);
  const legL = new THREE.Mesh(new THREE.BoxGeometry(.22, .68, .22), mBlack); legL.geometry.translate(0, -.34, 0); legL.position.set(-.18, .68, 0);
  const legR = new THREE.Mesh(new THREE.BoxGeometry(.22, .68, .22), mBlack); legR.geometry.translate(0, -.34, 0); legR.position.set(.18, .68, 0);
  const fb = new THREE.Group();
  fb.add(tr, hd, legL, legR);
  bg.add(fb);
  bg.position.set(bx, 0, i === 1 ? -1.2 : .8);
  gangGroup.add(bg);
  return { g: bg, fb, model: null, armL, armR, legL, legR, bx, ph: i * 1.7 };
});

function refreshEntityModels() {
  const mcMap = { boy: 'mc_boy', adult: 'mc_adult', hat: 'mc_hat', straitjacket: 'mc_straitjacket' };
  for (const form in mcMap) {
    const key = mcMap[form];
    if (!playerModels[form] && ASSETS[key]) {
      const m = cloneAsset(key, 1.0, 'Walk', {role:'player',clipMap:form === 'straitjacket' ? {stumble:['Struggle']} : {}});
      if (m) {
        m.rotation.y = Math.PI;
        if (m.userData.mixer) MIXERS.find(x => x.root === m).keep = true;
        P.add(m);
        playerModels[form] = m;
      }
    }
  }
  updatePlayerAppearance(activePlayerForm);
  if (!rifleModel && ASSETS.compact_rifle) {
    const rm = cloneAsset('compact_rifle', 1.0);
    if (rm) {
      const rTex = typeof texLoader !== 'undefined' ? texLoader.load('assets/weapons/rifle_tex.png') : null;
      rm.traverse(o => {
        if (o.isMesh) {
          o.material = new THREE.MeshStandardMaterial({
            color: rTex ? 0xd4d0c8 : 0x3b4046,
            map: rTex || null,
            roughness: .55,
            metalness: .35
          });
        }
      });
      // Compact rifle FBX is Z-up with barrel along +X -> rotate into Y-up with barrel pointing forward (-Z)
      const wrap = new THREE.Group();
      rm.rotation.x = -Math.PI / 2;
      wrap.add(rm);
      wrap.rotation.y = Math.PI / 2;
      wrap.position.set(0, -.04, -.12);
      weaponGroup.add(wrap);
      rifleModel = wrap;
      wGrip.visible = false;
      wBarrel.visible = false;
    }
  }
  if (!vortexModel && ASSETS.old_one_vortex) {
    vortexModel = cloneAsset('old_one_vortex', 1.0, 'Idle', {role:'pursuer'});
    if (vortexModel) {
      vortexModel.position.set(0, 0, 0);
      const vb = {};
      vortexModel.traverse(o => {
        if (o.isBone && o.name) vb[o.name] = o;
      });
      vortexModel.userData.bones = vb;
      if (vortexModel.userData.mixer) {
        const mx = MIXERS.find(x => x.root === vortexModel);
        if (mx) mx.keep = true;
      }
      if (vb.Portal) vb.Portal.scale.setScalar(0.0001);
      eldritchGroup.add(vortexModel);
      eldritchFallback.visible = false;
      for (const q of tents) {
        q.m.visible = false;
        q.e.visible = false;
        if (q.head) q.head.visible = false;
      }
    }
  }
  if (ASSETS.tentacle_head && !vortexModel) {
    for (const q of tents) {
      if (!q.head) {
        const th = cloneAsset('tentacle_head', 1.0);
        if (th) {
          eldritchGroup.add(th);
          q.head = th;
          q.e.visible = false;
        }
      }
    }
  }
  if (ASSETS.delinquent_teen) {
    for (const b of bullies) {
      if (!b.model) {
        const m = cloneAsset('delinquent_teen', 1.0);
        if (m) {
          m.rotation.y = Math.PI;
          b.g.add(m);
          b.model = m;
          b.fb.visible = false;
        }
      }
    }
  }
  refreshResponseStaff();
  if (typeof refreshFinaleStaffModels === 'function') refreshFinaleStaffModels();
}

// Mode C: Police Pursuers & Flashing Siren Lights (Chapter 3)
const policeGroup = new THREE.Group();
policeGroup.visible = false;
D.add(policeGroup);
const sirenRed = new THREE.PointLight(0xff2222, 0, 32); sirenRed.position.set(-1.4, 2.6, -2);
const sirenBlue = new THREE.PointLight(0x2266ff, 0, 32); sirenBlue.position.set(1.4, 2.6, -2);
policeGroup.add(sirenRed, sirenBlue);
const cops = [-1.6, 1.6].map((cx, i) => {
  const cg = new THREE.Group();
  const tr = new THREE.Mesh(new THREE.BoxGeometry(.72, 1.0, .4), mBully); tr.position.y = 1.2;
  const hd = new THREE.Mesh(new THREE.SphereGeometry(.22, 8, 6), mBone); hd.position.y = 1.9;
  const cap = new THREE.Mesh(new THREE.BoxGeometry(.38, .14, .42), mBlack); cap.position.set(0, 2.08, -.04);
  const legL = new THREE.Mesh(new THREE.BoxGeometry(.2, .65, .22), mBlack); legL.geometry.translate(0, -.32, 0); legL.position.set(-.16, .65, 0);
  const legR = new THREE.Mesh(new THREE.BoxGeometry(.2, .65, .22), mBlack); legR.geometry.translate(0, -.32, 0); legR.position.set(.16, .65, 0);
  const fb=new THREE.Group(); fb.add(tr, hd, cap, legL, legR); cg.add(fb);
  cg.position.set(cx, 0, i === 0 ? -.5 : .4);
  policeGroup.add(cg);
  return { g: cg, fb, model:null, legL, legR, cx, ph: i * 1.5 };
});

// Mode D: Jacob's Ladder / Clinical Shadow Pursuer (Act II)
const wardShadowGroup = new THREE.Group();
wardShadowGroup.visible = false;
D.add(wardShadowGroup);
const wsBody = new THREE.Mesh(new THREE.BoxGeometry(1.4, 3.4, .9), mBlack); wsBody.position.y = 1.7;
const wsHead = new THREE.Mesh(new THREE.SphereGeometry(.42, 8, 6), mBone); wsHead.position.y = 3.7;
const wsArmL = new THREE.Group(); wsArmL.position.set(-.8, 2.8, -.2);
const wsArmR = new THREE.Group(); wsArmR.position.set(.8, 2.8, -.2);
for (const a of [wsArmL, wsArmR]) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(.22, .22, 1.2), mBlack); m.position.z = -.6;
  const h = new THREE.Mesh(new THREE.SphereGeometry(.16, 6, 5), mBone); h.position.z = -1.2;
  a.add(m, h);
}
wardShadowGroup.add(wsBody, wsHead, wsArmL, wsArmR);
const gateOrderly = new THREE.Group();
gateOrderly.visible=false; D.add(gateOrderly);
let gateOrderlyModel=null;

// Adapt the project's own refined, skinned humanoid rather than publishing
// third-party characters whose storefront license prohibits redistribution.
const responseUniformMaterials=new Map(), responseUniformDetails=new Map();
// H08. Rigid tailoring follows the original bones. Bake all pieces on each
// bone into a single coloured mesh, shared by every instance and retry.
const officerKit=new Map();
function officerPart(parent,name,build) {
  if (!parent) return;
  let part=officerKit.get(name);
  if (!part) {
    const points=[], normals=[], colors=[];
    function add(geometry,hex,x,y,z,w,h,d,roll=0,pitch=0) {
      geometry.scale(w,h,d).rotateZ(roll).rotateX(pitch).translate(x,y,z);
      const {position,normal}=geometry.attributes, idx=geometry.index;
      const color=new THREE.Color(hex).convertSRGBToLinear();
      for (let i=0;i<(idx?idx.count:position.count);i++) {
        const j=idx?idx.getX(i):i;
        points.push(position.getX(j),position.getY(j),position.getZ(j));
        normals.push(normal.getX(j),normal.getY(j),normal.getZ(j));
        colors.push(color.r,color.g,color.b);
      }
      geometry.dispose();
    }
    build((...args)=>add(new THREE.BoxGeometry(),...args),
      (...args)=>add(new THREE.CylinderGeometry(.5,.5,1,16),...args),
      (...args)=>add(new THREE.SphereGeometry(.5,12,6),...args));
    const geometry=new THREE.BufferGeometry();
    for (const [key,data] of [['position',points],['normal',normals],['color',colors]])
      geometry.setAttribute(key,new THREE.Float32BufferAttribute(data,3));
    part=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.77}));
    part.name='officer-a-'+name;
    protectTrackResources(part);
    officerKit.set(name,part);
  }
  parent.add(part.clone());
}

function dressOfficerA(bones) {
  const ink=0x141c26, wool=0x273951, edge=0x4c637b, brass=0xc4a86b;
  officerPart(bones.Head?.bone,'cap',(box,round,oval)=>{
    round(ink,0,.186,-.008,.235,.052,.24);
    round(wool,0,.232,-.009,.268,.061,.263,0,-.13);
    round(edge,0,.208,-.008,.247,.007,.248);
    oval(ink,0,.167,.105,.232,.022,.168,0,.14);
    box(brass,0,.222,.126,.034,.034,.009,Math.PI/4);
    box(ink,0,.222,.132,.014,.014,.005,Math.PI/4);
    for (const side of [-1,1]) {
      // Distinct arched brows, sideburns and a split, drooping moustache.
      oval(0x352824,side*.032,.126,.095,.049,.011,.013,side*.19);
      oval(0x433732,side*.078,.121,.037,.014,.054,.034,side*.06);
      oval(0x42332b,side*.018,.068,.118,.046,.015,.022,-side*.29);
    }
  });
  officerPart(bones.Spine2?.bone,'tunic',(box)=>{
    for (const s of [-1,1]) {
      box(wool,s*.066,.093,.10,.052,.147,.047,-s*.48);
      box(edge,s*.064,.089,.127,.008,.124,.006,-s*.48);
      box(wool,s*.162,.112,.002,.113,.049,.159,-s*.19);
      box(ink,s*.162,.14,.005,.096,.012,.075,-s*.19);
      box(brass,s*.14,.147,.007,.012,.009,.06,-s*.19);
      box(wool,s*.099,-.014,.124,.098,.094,.049);
      box(edge,s*.099,.018,.149,.102,.023,.009);
      box(ink,s*.099,.013,.155,.012,.01,.004);
    }
    box(brass,-.104,.063,.15,.04,.04,.01,.785);
    box(ink,.153,.045,.129,.062,.106,.057);
    for(let i=0;i<4;i++)box(edge,.153,.059-.012*i,.16,.044,.004,.005);
    box(ink,.169,.135,.13,.01,.09,.011);
    box(wool,0,.03,-.113,.31,.068,.042);
    box(edge,0,.047,-.135,.30,.009,.006);
  });
  officerPart(bones.Hips?.bone,'belt',(box,round)=>{
    round(ink,0,.032,-.004,.399,.075,.321);
    box(brass,0,.033,.158,.063,.042,.014);
    for(const s of [-1,1]){
      box(ink,s*.186,.004,.047,.068,.118,.10);
      box(wool,s*.19,.035,.051,.072,.037,.108);
    }
  });
}

function makeResponseStaff(role, variant=0, tailored=true) {
  const officerA=tailored && role==='police' && variant===0;
  const model=cloneAsset('mc_adult',role==='police'?1.03:1.01,'Idle',{role:'player'});
  if(!model)return null;
  model.name=role==='police'?'rigged-police-officer':'rigged-gate-orderly';
  model.rotation.y=Math.PI;
  const navy=variant?0x263445:0x1b2535;
  const colors=role==='police'?{jacket:navy,hood:navy,tee:0x35455a,jeans:0x1b2430,shoe:0x1a1b1b,belt:0x222322,leather:0x222322,cord:navy,skin:variant?0x987760:0xbc967b,hair:0x34332f,beard:0x423b34,freckle:variant?0x987760:0xbc967b}:
    {jacket:0xb4c3bc,hood:0xb4c3bc,tee:0xc9d0c5,jeans:0x8a9a93,shoe:0x363f3d,belt:0x65706a,leather:0x7b8884,cord:0xb4c3bc,skin:0xbfa891,hair:0x4b4940,beard:0xbfa891,freckle:0xbfa891};
  if(officerA) Object.assign(colors,{jacket:0x8caccf,tee:0x84919c,jeans:0x6b8197,
    skin:0xe2b79a,hair:0x242329,beard:0x876b58});
  model.traverse(o=>{
    if(!o.isMesh)return;
    const recolor=m=>{
      if(!(m.name in colors))return m;
      const key=(officerA?'officerA':role+variant)+m.name;
      if(responseUniformMaterials.has(key))return responseUniformMaterials.get(key);
      const copy=m.clone();copy.color.setHex(colors[m.name]);
      if(['hood','cord','beard','freckle'].includes(m.name)&&role==='orderly')copy.visible=false;
      if(['hood','cord'].includes(m.name)&&role==='police')copy.visible=false;
      if(officerA && ['jacket','jeans'].includes(m.name)){
        copy.roughness=.94;
        if(copy.normalMap)copy.normalScale.multiplyScalar(1.45);
      }
      responseUniformMaterials.set(key,copy);protectTrackResources(copy);return copy;
    };
    o.material=Array.isArray(o.material)?o.material.map(recolor):recolor(o.material);
  });
  const bones=model.userData.rigBones;
  if(officerA && bones.Head && bones.Spine2 && bones.Hips){
    dressOfficerA(bones);
    return model;
  }
  const head=bones.Head?.bone, chest=bones.Spine2?.bone;
  const detail=(parent,geometry,color,x,y,z)=>{
    const key=role+variant+':'+x+':'+y+':'+z;
    let part=responseUniformDetails.get(key);
    if(!part){
      part={geometry,material:new THREE.MeshStandardMaterial({color,roughness:.78})};
      responseUniformDetails.set(key,part);protectTrackResources([part.geometry,part.material]);
    }else geometry.dispose();
    const m=new THREE.Mesh(part.geometry,part.material);
    m.position.set(x,y,z);parent.add(m);return m;
  };
  if(role==='police'&&head){
    const cap=detail(head,new THREE.CylinderGeometry(.157,.162,.09,20),navy,0,.245,-.012);cap.scale.z=.91;
    const band=detail(head,new THREE.CylinderGeometry(.162,.162,.027,20),0x111820,0,.202,-.012);band.scale.z=.91;
    const brim=detail(head,new THREE.SphereGeometry(.15,20,8),0x171b22,0,.19,.099);brim.scale.set(.99,.12,.67);
    detail(head,new THREE.BoxGeometry(.045,.034,.013),0xb5a175,0,.24,.131);
  }
  if(chest){
    detail(chest,new THREE.BoxGeometry(.052,.068,.012),role==='police'?0xb2a079:0xdce3dc,-.105,.015,.12);
    detail(chest,new THREE.BoxGeometry(.076,.023,.012),role==='police'?0x929d9e:0x59776e,.105,.015,.12);
    if(role==='police'){
      detail(chest,new THREE.BoxGeometry(.055,.095,.041),0x24292f,.16,.03,.086);
      detail(chest,new THREE.CylinderGeometry(.007,.007,.10,8),0x24292f,.16,.115,.086);
    }
  }
  return model;
}
function refreshResponseStaff(){
  for(const [i,c] of cops.entries())if(!c.model){
    const m=makeResponseStaff('police',i);
    if(m){c.model=m;c.g.add(m);c.fb.visible=false;}
  }
  if(!gateOrderlyModel){
    gateOrderlyModel=makeResponseStaff('orderly');
    if(gateOrderlyModel){gateOrderlyModel.rotation.y=0;gateOrderly.add(gateOrderlyModel);}
  }
}
// Police use a distance-driven gait on the street. The authored clip supplies
// the torso/arms, while the legs are solved against a ground-relative target.
function posePoliceSteps(model, dt, speed) {
  const b=model.userData.rigBones, hips=b.Hips?.bone;
  if(!hips?.parent)return;
  model.updateWorldMatrix(true,false);
  _poseForward.set(0,0,1).transformDirection(model.matrixWorld);
  _poseUp.set(0,1,0).transformDirection(model.matrixWorld);
  _poseRight.set(-1,0,0).transformDirection(model.matrixWorld);
  const origin=model.getWorldPosition(new THREE.Vector3());
  const legs=['Left','Right'].map(side=>{
    const thigh=b[side+'UpLeg']?.bone, knee=b[side+'Leg']?.bone, foot=b[side+'Foot']?.bone;
    if(!thigh||!knee||!foot)return null;
    const h=thigh.getWorldPosition(new THREE.Vector3()), k=knee.getWorldPosition(new THREE.Vector3());
    return {side,thigh,upper:h.distanceTo(k),lower:k.distanceTo(foot.getWorldPosition(new THREE.Vector3()))};
  });
  if(legs.some(l=>!l))return;
  const length=(legs[0].upper+legs[0].lower+legs[1].upper+legs[1].lower)/2;
  if(length<.1||!Number.isFinite(length))return;
  const stride=1.65*length;
  const fastChase=speed/stride>3.8;
  const cycle=model.userData.responseCycle=((model.userData.responseCycle||0)+dt*(fastChase?Math.min(3.2,sprintCadence(speed)):speed/stride))%1;

  // Chasers use the existing athletic sprint pose: their gameplay speed is
  // deliberately much greater than a human-length grounded stride can cover.
  if(fastChase){
    for(const side of ['Left','Right']){
      const k=sprintStride(cycle+(side==='Left'?0:.5)),out=side==='Left'?-1:1;
      aimPlayerSegment(b,side+'UpLeg',side+'Leg',k.thigh,false,1);
      aimPlayerSegment(b,side+'Leg',side+'Foot',k.shin,false,1);
      aimPlayerSegment(b,side+'Foot',side+'Toe',k.toe,false,.85);
      aimPlayerSegment(b,side+'Arm',side+'ForeArm',k.arm,false,.85,out*9);
      aimPlayerSegment(b,side+'ForeArm',side+'Hand',k.forearm,false,.85,-out*5);
    }
    aimPlayerSegment(b,'Spine','Spine1',18,true,.8);
    const samples=['LeftToe','RightToe','LeftFoot','RightFoot'].flatMap(name=>{
      const bone=b[name]?.bone;
      return bone?[{height:bone.getWorldPosition(new THREE.Vector3()).sub(origin).dot(_poseUp),isToe:name.endsWith('Toe')}]:[];
    });
    const shift=computeFootGroundAdjust(samples,.02);
    hips.position.copy(hips.parent.worldToLocal(hips.getWorldPosition(new THREE.Vector3()).addScaledVector(_poseUp,shift)));
    hips.updateWorldMatrix(false,true);
    return;
  }

  // Keep the hip low enough for the full contact span, so the knee solver
  // never stretches the leg to follow the support foot.
  const ankle=.092;
  const hipPosition=hips.getWorldPosition(new THREE.Vector3());
  hipPosition.addScaledVector(_poseUp,ankle+.84*length-hipPosition.clone().sub(origin).dot(_poseUp));
  hips.position.copy(hips.parent.worldToLocal(hipPosition));
  hips.updateWorldMatrix(false,true);
  for(const {side,thigh,upper,lower} of legs){
    const step=policeStep(cycle+(side==='Left'?0:.5),stride,length);
    const hip=thigh.getWorldPosition(new THREE.Vector3()).sub(origin);
    const knee=sagittalDuckKnee(step.forward-hip.dot(_poseForward),ankle+step.lift-hip.dot(_poseUp),upper,lower);
    if(!knee)continue;
    // Direction solver works in the model's own forward/up frame, including
    // turns. Keep the foot sole oriented towards the direction of travel.
    const aim=(from,to,f,u)=>aimPlayerDirection(b,side+from,side+to,_poseForward.clone().multiplyScalar(f).addScaledVector(_poseUp,u));
    aim('UpLeg','Leg',knee.upperF,knee.upperU);
    aim('Leg','Foot',knee.lowerF,knee.lowerU);
    aim('Foot','Toe',1,-.34);
    aimPlayerSegment(b,side+'Arm',side+'ForeArm',-step.forward/length*65,false,.8,side==='Left'?-8:8);
    aimPlayerSegment(b,side+'ForeArm',side+'Hand',27,false,.8);
  }
}
function updateResponseStaff(model,dt,moving,speed,reach=0){
  if(!model)return;
  const ctrl=model.userData.actorAnimation;
  if(!ctrl)return;
  const police=model.name==='rigged-police-officer';
  ctrl.update(dt,moving?(police&&speed<5.5?'walk':'run'):'idle',moving?speed:0);
  if(police&&moving)posePoliceSteps(model,dt,speed);
  if(reach>0&&(police||!moving)){
    // Keep taking steps during an interception, while the arms reach out.
    const b=ctrl.pose.bones;
    model.updateWorldMatrix(true,false);
    _poseForward.set(0,0,1).transformDirection(model.matrixWorld);
    _poseUp.set(0,1,0).transformDirection(model.matrixWorld);
    _poseRight.set(-1,0,0).transformDirection(model.matrixWorld);
    for(const side of ['Left','Right']){
      const out=side==='Left'?-1:1;
      aimPlayerSegment(b,side+'Arm',side+'ForeArm',65,false,reach*.86,out*12);
      aimPlayerSegment(b,side+'ForeArm',side+'Hand',91,false,reach*.94,-out*5);
    }
  }
}

function setPursuerMode(mode) {
  D.visible = mode !== 'none';
  eldritchGroup.visible = mode === 'eldritch';
  gangGroup.visible = mode === 'gang';
  policeGroup.visible = mode === 'police';
  wardShadowGroup.visible = mode === 'ward_shadow';
  gateOrderly.visible = false;
}

function updatePursuer(sm, dt) {
  if (curCfg().pursuer === 'none') return;
  const tt = performance.now() / 1000;

  // True 3D world-space police pursuit in Free-Roam GTA mode
  if (curCfg().freeRoam && curCfg().pursuer === 'police') {
    if (!frCops || frCops.length !== cops.length) {
      const f0 = fwdVec(frYaw), r0 = rightVec(frYaw);
      frCops = cops.map((c, idx) => {
        const off = c.cx != null ? c.cx : (idx === 0 ? -1.8 : 1.8);
        return { x: frX - f0.x * 22 + r0.x * off, z: frZ - f0.z * 22 + r0.z * off, yaw: frYaw, off };
      });
    }
    D.position.set(0, 0, 0);
    D.rotation.set(0, 0, 0);
    const fl = Math.sin(tt * 14) > 0;
    sirenRed.intensity = fl ? 4.5 : .2;
    sirenBlue.intensity = fl ? .2 : 4.5;
    // 2.5s grace period at the start before the police begin chasing
    const chaseActive = state === 'play' && t >= 2.5;
    const copSpd = chaseActive
      ? (copSprinting ? (21.2 + Math.min(1.4, dist / 2000)) : copExhausted ? 14.5 : 18.2)
      : 0;
    const copCadence = chaseActive ? (copSprinting ? 16 : copExhausted ? 10 : 13) : 0;
    let minD = 999, avgX = 0, avgZ = 0;
    const pRight = rightVec(frYaw);
    for (let i = 0; i < cops.length; i++) {
      const c = cops[i], fc = frCops[i];
      // Slight flanking spread when far; converge directly onto player when close
      const directD0 = Math.hypot(frX - fc.x, frZ - fc.z);
      const spread = Math.min(1, Math.max(0, (directD0 - 4) / 10));
      const tx = frX + pRight.x * (fc.off * .6 * spread);
      const tz = frZ + pRight.z * (fc.off * .6 * spread);
      const dx = tx - fc.x, dz = tz - fc.z;
      const d = Math.hypot(dx, dz);
      const step = state === 'play' && d > .35 ? Math.min(d, copSpd * dt) : 0;
      if (step > 0) {
        fc.x += (dx / d) * step;
        fc.z += (dz / d) * step;
        const tYaw = Math.atan2(-dx, -dz);
        let dy = tYaw - fc.yaw;
        while (dy > Math.PI) dy -= Math.PI * 2;
        while (dy < -Math.PI) dy += Math.PI * 2;
        fc.yaw += dy * Math.min(1, dt * 8);
      }
      // Only rubberband if impossibly far behind (> 44m)
      const directD = Math.hypot(frX - fc.x, frZ - fc.z);
      if (directD > 44 && state === 'play') {
        const pull = (directD - 42) / directD;
        fc.x += (frX - fc.x) * pull;
        fc.z += (frZ - fc.z) * pull;
      }
      const finalD = Math.hypot(frX - fc.x, frZ - fc.z);
      if (finalD < minD) minD = finalD;
      avgX += fc.x; avgZ += fc.z;
      c.g.position.set(fc.x, sm.pos.y + (c.model ? 0 : Math.abs(Math.sin(tt * copCadence + c.ph)) * (copExhausted ? .05 : .1)), fc.z);
      c.g.rotation.y = fc.yaw;
      c.legL.rotation.x = Math.sin(tt * copCadence + c.ph) * (copExhausted ? .48 : .72);
      c.legR.rotation.x = -Math.sin(tt * copCadence + c.ph) * (copExhausted ? .48 : .72);
      if(c.model)c.model.rotation.y=Math.PI;
      updateResponseStaff(c.model,dt,step>0,dt>0?step/dt:0);
    }
    avgX /= cops.length; avgZ /= cops.length;
    sirenRed.position.set(avgX - 2.2, sm.pos.y + 3.2, avgZ);
    sirenBlue.position.set(avgX + 2.2, sm.pos.y + 3.2, avgZ);
    if (state === 'play') {
      policeDist = minD;
      dread = Math.max(0, Math.min(1, 1 - policeDist / 38));
      if (policeDist <= 1.35 && !immortal) {
        die(null, 'pursuer_caught');
      }
    }
    return;
  }

  const bz = state === 'title' ? 15 : state === 'win' ? 36 : 10 + (1 - dread) * 20;
  const fVec = fwdVec(curYaw);
  const dPos = sm.pos.clone().addScaledVector(fVec, -bz);
  D.position.set(dPos.x, sm.pos.y, dPos.z);
  D.rotation.y = curYaw;

  if (curCfg().pursuer === 'police') {
    const fl = Math.sin(tt * 14) > 0;
    sirenRed.intensity = fl ? 4.5 : .2;
    sirenBlue.intensity = fl ? .2 : 4.5;
    sirenRed.position.set(-2.5, 3.2, 2);
    sirenBlue.position.set(2.5, 3.2, 2);
    const cad = 11.5 + dread * 5.0;
    for (let i = 0; i < cops.length; i++) {
      const c = cops[i];
      const targetX = Math.max(-3.0, Math.min(3.0, px * .55 + c.cx + Math.sin(tt * 2.2 + c.ph) * .45));
      c.g.position.x += (targetX - c.g.position.x) * Math.min(1, dt * 5.0);
      c.g.position.y = c.model ? 0 : Math.abs(Math.sin(tt * cad + c.ph)) * .1;
      c.g.position.z = i === 1 ? -.9 : .6;
      c.g.rotation.y = (targetX - c.g.position.x) * .25;
      c.legL.rotation.x = Math.sin(tt * cad + c.ph) * .72;
      c.legR.rotation.x = -Math.sin(tt * cad + c.ph) * .72;
      if(c.model)c.model.rotation.y=Math.PI;
      updateResponseStaff(c.model,dt,state==='play'&&speed>.1,speed);
    }
  } else if (curCfg().pursuer === 'ward_shadow') {
    const reach = lerp(.8, 4.8, dread);
    wsHead.position.x = (rnd() - .5) * .35;
    wsHead.rotation.z = (rnd() - .5) * 1.4;
    wsArmL.scale.z = reach;
    wsArmR.scale.z = reach;
    wsArmL.rotation.x = Math.sin(tt * 8) * .25;
    wsArmR.rotation.x = Math.cos(tt * 8) * .25;
  } else if (curCfg().pursuer === 'gang') {
    const reach = lerp(.7, 4.4, dread);
    for (const b of bullies) {
      b.legL.rotation.x = Math.sin(tt * 12 + b.ph) * .7;
      b.legR.rotation.x = -Math.sin(tt * 12 + b.ph) * .7;
      b.g.position.y = Math.abs(Math.sin(tt * 12 + b.ph)) * .1;
      b.g.position.x = b.bx + Math.sin(tt * 1.8 + b.ph) * .35;
      b.armL.scale.z = reach;
      b.armR.scale.z = reach;
      b.armL.rotation.x = Math.sin(tt * 7 + b.ph) * .22;
      b.armR.rotation.x = Math.cos(tt * 7 + b.ph) * .22;
    }
  } else {
    const tip = lerp(6, -9, dread), k = state === 'dead' ? Math.min(1, deathT / 1.2) : 0;
    const smooth01 = v => { const c = Math.max(0, Math.min(1, v)); return c * c * (3 - 2 * c); };

    // Rhythmic pursuit cycle: Overhead Vortex -> 4 Heads emerge one-by-one -> hold -> retract gradually -> calm -> repeat
    // Higher dread (closer to fatal damage) shortens the calm window and makes heads linger longer
    const cycleDur = lerp(23.0, 13.0, dread);
    const cyc = state === 'play' ? ((t % cycleDur) / cycleDur) : 0;

    // 1. Overhead Vortex window (0.00..0.28): descends from top, hovers briefly, retracts upward
    let ahead = 0;
    if (state === 'play') {
      if (cyc < 0.11) ahead = smooth01(cyc / 0.11);
      else if (cyc < 0.18) ahead = 1;
      else if (cyc < 0.28) ahead = 1 - smooth01((cyc - 0.18) / 0.10);
    }

    // 2. Staggered 4-head emergence as the vortex exits (starting at 0.22), holding all 4, then gradually retracting
    const armDefs = [
      ['ArmUL', -1, 1, 0.22, 0.56],
      ['ArmUR', 1, 1, 0.29, 0.62],
      ['ArmLL', -1, -1, 0.36, 0.68],
      ['ArmLR', 1, -1, 0.43, 0.74]
    ];
    const dreadHold = dread * 0.22; // heads stay out longer as dread approaches fatal
    const dreadFloor = Math.max(0, (dread - 0.58) / 0.42); // near fatal damage, heads persist even during calm
    const headAmts = [0, 0, 0, 0];
    let maxHead = 0;
    for (let i = 0; i < 4; i++) {
      const enterAt = armDefs[i][3];
      const exitAt = Math.min(0.94, armDefs[i][4] + dreadHold);
      let h = 0;
      if (state === 'dead') {
        h = 1;
      } else if (state === 'play') {
        if (cyc >= enterAt && cyc < exitAt) {
          h = smooth01((cyc - enterAt) / 0.065);
        } else if (cyc >= exitAt && cyc < exitAt + 0.085) {
          h = 1 - smooth01((cyc - exitAt) / 0.085);
        }
        // Near fatal damage, progressively keep more heads lingering around the player
        const persist = Math.max(0, dreadFloor * (1.15 - i * 0.22));
        h = Math.max(h, Math.min(1, persist));
      }
      headAmts[i] = h;
      if (h > maxHead) maxHead = h;
    }

    if (vortexModel) {
      const controller = vortexModel.userData.actorAnimation;
      if (controller) controller.update(dt, 'pursue', speed);
      for (const q of tents) {
        q.m.visible = false;
        q.e.visible = false;
        if (q.head) q.head.visible = false;
      }
      vortexModel.visible = true;
      // Bring the Ancient One closer behind the camera when heads emerge so all 4 rigged heads visibly flank the player
      const basePull = dread * 2.4 + ahead * 2.8;
      const headPull = Math.max(0, bz - lerp(9.2, 6.2, dread)) * maxHead;
      const pullZ = -Math.max(basePull, headPull);
      vortexModel.position.set(px * .32 + Math.sin(tt * .45) * .55, -.35, pullZ);
      vortexModel.rotation.y = Math.PI + Math.sin(tt * .5) * .10;
      vortexModel.rotation.z = Math.sin(tt * .75) * .04;

      const vb = vortexModel.userData.bones;
      if (vb) {
        // Additive offsets on the clean pose restored by the actor controller.
        const arch = .18 + dread * .28 + ahead * .42 + maxHead * .30 + k * .35;
        if (vb.Spine1) vb.Spine1.rotation.x += arch * .30;
        if (vb.Spine2) vb.Spine2.rotation.x += arch * .36;
        if (vb.Chest) vb.Chest.rotation.x += arch * .40;
        if (vb.Neck) vb.Neck.rotation.x += arch * .25;
        if (vb.Portal) { vb.Portal.scale.setScalar(0.0001); vb.Portal.rotation.z += tt * .4; }

        // Drive each of the main model's 4 rigged tentacle-head arms independently (retracted behind vs lunging forward)
        for (let i = 0; i < 4; i++) {
          const [prefix, side, tier] = armDefs[i];
          const h = headAmts[i];
          const ph = side * 1.1 + tier * .9;
          const a0 = vb[prefix + '_0'], a1 = vb[prefix + '_1'], a2 = vb[prefix + '_2'], a3 = vb[prefix + '_3'];
          const hd = vb[prefix + '_head'], jw = vb[prefix + '_jaw'];
          // Swing from tucked behind (-0.75) to reaching forward past the player's shoulders (+1.08)
          const fwdYaw = -side * lerp(-0.75, 1.05 + dread * 0.16, h);
          const armScale = lerp(0.55, 1.28 + dread * 0.22, h);
          if (a0) {
            a0.scale.setScalar(armScale);
            a0.rotation.y += fwdYaw + Math.cos(tt * 2.2 + ph) * .12 * h;
            a0.rotation.z += side * tier * lerp(-0.22, 0.24, h);
            a0.rotation.x += lerp(-0.25, 0.18 - tier * 0.16, h) + Math.sin(tt * 2.5 + ph) * .12 * h;
          }
          if (a1) {
            a1.rotation.y += -side * lerp(-0.2, 0.28, h) + Math.sin(tt * 2.8 + ph) * .16 * h;
            a1.rotation.x += Math.cos(tt * 2.6 + ph) * .18 * h;
          }
          if (a2) a2.rotation.x += Math.sin(tt * 3.1 + ph) * .20 * h;
          if (a3) a3.rotation.y += Math.cos(tt * 3.4 + ph) * .22 * h;
          if (hd) {
            hd.rotation.x += Math.sin(tt * 3.6 + ph) * .24 * h;
            hd.rotation.y += Math.cos(tt * 3.0 + ph) * .32 * h;
          }
          if (jw) jw.rotation.x += Math.max(0, Math.sin(tt * 5.6 + ph)) * (.52 * h);
        }
      }
    } else {
      for (const q of tents) {
        q.m.visible = true;
        const len = Math.max(3, bz - tip + Math.sin(tt * 2.4 + q.ph) * 1.8);
        const swayX = Math.sin(tt * 3.1 + q.ph) * 1.35;
        const swayY = Math.cos(tt * 2.5 + q.ph) * .75;
        const x = q.x * (1 - k * .9) + swayX;
        const y = q.y + swayY;
        q.m.scale.z = len;
        q.m.position.set(x, y, -2);
        q.m.rotation.set(Math.sin(tt * 2.8 + q.ph) * .08, Math.cos(tt * 3.1 + q.ph) * .12, 0);
        q.e.position.set(x, y, -2 - len);
        if (q.head) {
          q.head.visible = true;
          q.head.position.set(x + Math.sin(tt * 4.2 + q.ph) * .55, y - .85 + Math.cos(tt * 3.6 + q.ph) * .35, -2 - len);
          q.head.rotation.set(
            Math.sin(tt * 3.4 + q.ph) * .32,
            Math.sin(tt * 3.1 + q.ph) * .65,
            Math.cos(tt * 3.8 + q.ph) * .45
          );
        }
      }
    }

    if (vortexFaceModel) vortexFaceModel.visible = false;
    const _b = curCfg().biome;
    const _isIndoor = _b === 'ward' || _b === 'twisted' || _b === 'dream_jacob';
    if (typeof vortexFx !== 'undefined') {
      if (_isIndoor) {
        vortexFx.amt = 0;
        vortexFx.useWorld = false;
      } else if (state === 'title' && vortexModel) {
        // On the title screen, project the procedural vortex filter right onto the stalking Ancient One's Portal bone
        D.updateMatrixWorld(true);
        const vb = vortexModel.userData.bones;
        if (vb && vb.Portal) vb.Portal.getWorldPosition(vortexFx.worldPos);
        else vortexFx.worldPos.set(D.position.x, D.position.y + 7.2, D.position.z);
        vortexFx.useWorld = true;
        vortexFx.amt = 0.85;
        vortexFx.scale = 0.85;
        vortexFx.time = tt;
        vortexFx.dread = 0.45;
      } else {
        vortexFx.useWorld = false;
        vortexFx.amt = ahead;
        vortexFx.scale = 1.0;
        vortexFx.x = 0.5 + Math.sin(tt * .85) * .06 * ahead + (px / 14) * .08;
        vortexFx.y = lerp(1.18, .79, ahead) + Math.sin(tt * 1.6) * .016 * ahead;
        vortexFx.time = tt;
        vortexFx.dread = dread;
      }
    }
    body.scale.y = 8 + Math.sin(tt * .9) * .25;
  }
}

// Explicit 3D beatdown animation at the end of Chapter 1
function updateBeatdown(sm, bt) {
  const pWorld = sm.pos.clone().addScaledVector(sm.right, px);
  D.visible = true;
  eldritchGroup.visible = false;
  gangGroup.visible = true;
  D.position.set(pWorld.x, pWorld.y, pWorld.z);
  D.rotation.y = curYaw;
  // Bullies rush in from BEHIND the player (+Z) toward the player stopped at the brick wall
  const spots = [[-.95, .75, -.65], [0, 1.15, 0], [.95, .75, .65]];
  const approach = Math.min(1, bt / .65);
  for (let i = 0; i < bullies.length; i++) {
    const b = bullies[i], [ox, oz, ry] = spots[i];
    b.g.position.set(lerp(b.bx * .55, ox, approach), 0, lerp(7.5, oz, approach));
    b.g.rotation.y = lerp(0, ry, approach);
    b.armL.scale.z = .95;
    b.armR.scale.z = .95;
    if (approach < 1) {
      // Sprinting up from behind
      const runCyc = bt * 14 + i * 1.7;
      b.legL.rotation.x = Math.sin(runCyc) * .8;
      b.legR.rotation.x = -Math.sin(runCyc) * .8;
      b.armL.rotation.x = -Math.sin(runCyc) * .6;
      b.armR.rotation.x = Math.sin(runCyc) * .6;
    } else {
      // Alternating punches and kicks onto the cornered player
      const cyc = (bt - .65) * 9 + i * 2.1;
      b.armL.rotation.x = -1.1 + Math.sin(cyc) * .85;
      b.armR.rotation.x = -1.1 + Math.cos(cyc) * .85;
      b.legL.rotation.x = Math.max(0, Math.sin(cyc * .8)) * 1.15;
      b.legR.rotation.x = Math.max(0, Math.cos(cyc * .8)) * 1.15;
    }
  }
}

// Chapter 2 Ending Cutscene: Multi-floor 3D school rampage amid cinematic CCTV angles, VHS glitches & approaching sirens
const CH2_CUTSCENE_DUR = 25.0;
const ch2StaticGroup = new THREE.Group();
ch2StaticGroup.visible = false;
scene.add(ch2StaticGroup);

const ch2CamPos = new THREE.Vector3();
const ch2CamLook = new THREE.Vector3();
let ch2SchoolBuilt = false, ch2SchoolPropsAttached = false;
let ch2EntDoorL = null, ch2EntDoorR = null, ch2ExitDoorL = null, ch2ExitDoorR = null;
let ch2SirenRed = null, ch2SirenBlue = null, _nextCh2Siren = 0;
const ch2Fluorescents = [];
const ch2HiddenSegs = [];

function buildCh2SchoolInterior() {
  if (ch2SchoolBuilt) return;
  ch2SchoolBuilt = true;
  const brickMat = typeof mBrickWall !== 'undefined' ? mBrickWall : mBrick;
  const mTile = new THREE.MeshStandardMaterial({ color: 0x3a403d, roughness: .75, metalness: .08 });
  const mWallIn = new THREE.MeshStandardMaterial({ color: 0x565c55, roughness: .9 });
  const mCeil = new THREE.MeshStandardMaterial({ color: 0x2a2e2c, roughness: .95 });
  const mDoor = new THREE.MeshStandardMaterial({ color: 0x4b2f24, roughness: .72 });
  const mFrame = new THREE.MeshStandardMaterial({ color: 0x1a1e20, roughness: .6, metalness: .45 });
  const mGlass = new THREE.MeshBasicMaterial({ color: 0x2a3b3c, transparent: true, opacity: .35 });
  const mLocker = new THREE.MeshStandardMaterial({ color: 0x3b4d54, roughness: .6, metalness: .35 });
  const mDesk = new THREE.MeshStandardMaterial({ color: 0x5a4330, roughness: .85 });
  const mBoard = new THREE.MeshStandardMaterial({ color: 0x1a2c22, roughness: .9 });
  const mStep = new THREE.MeshStandardMaterial({ color: 0x434846, roughness: .82 });
  const mFluor = new THREE.MeshBasicMaterial({ color: 0xd8f0e4 });
  const mExitSign = new THREE.MeshBasicMaterial({ color: 0x32ff7e });

  const addBox = (w, h, d, mat, x, y, z) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    ch2StaticGroup.add(m);
    return m;
  };

  // Exterior entrance courtyard pad & portico steps (z in [-1.2, +10])
  addBox(24, .12, 12, mSidewalk, 0, -.04, 4.6);
  addBox(6.8, .14, 1.8, mStone, 0, .02, -.2);
  // Open-doorway brick school front facade at z = -1.2 (REAL open hole x in [-1.65, 1.65], y in [0, 3.25])
  addBox(9.2, 9.6, .55, brickMat, -6.25, 4.8, -1.2);
  addBox(9.2, 9.6, .55, brickMat, 6.25, 4.8, -1.2);
  addBox(3.5, 6.35, .55, brickMat, 0, 6.425, -1.2);
  addBox(7.4, .55, 2.8, mStone, 0, 4.6, .2);
  for (const cx of [-2.4, 2.4]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(.2, .22, 4.4, 8), mBone);
    col.position.set(cx, 2.2, 1.3);
    ch2StaticGroup.add(col);
  }
  addBox(.18, 3.3, .62, mFrame, -1.68, 1.65, -1.2);
  addBox(.18, 3.3, .62, mFrame, 1.68, 1.65, -1.2);
  addBox(3.54, .22, .62, mFrame, 0, 3.28, -1.2);
  ch2EntDoorL = new THREE.Group(); ch2EntDoorL.position.set(-1.58, 0, -1.2);
  const edL = new THREE.Mesh(new THREE.BoxGeometry(1.52, 3.16, .12), mDoor); edL.position.set(.76, 1.58, 0);
  const edLg = new THREE.Mesh(new THREE.BoxGeometry(.85, 1.15, .14), mGlass); edLg.position.set(.76, 2.15, 0);
  const edLh = new THREE.Mesh(new THREE.BoxGeometry(.08, .42, .22), mMetal); edLh.position.set(1.38, 1.4, 0);
  ch2EntDoorL.add(edL, edLg, edLh);
  ch2EntDoorR = new THREE.Group(); ch2EntDoorR.position.set(1.58, 0, -1.2);
  const edR = new THREE.Mesh(new THREE.BoxGeometry(1.52, 3.16, .12), mDoor); edR.position.set(-.76, 1.58, 0);
  const edRg = new THREE.Mesh(new THREE.BoxGeometry(.85, 1.15, .14), mGlass); edRg.position.set(-.76, 2.15, 0);
  const edRh = new THREE.Mesh(new THREE.BoxGeometry(.08, .42, .22), mMetal); edRh.position.set(-1.38, 1.4, 0);
  ch2EntDoorR.add(edR, edRg, edRh);
  ch2StaticGroup.add(ch2EntDoorL, ch2EntDoorR);

  // === FLOOR 1 (y = 0..4.5): Main hallway x in [-3.5, 3.5], z in [-1.2, -46.0] ===
  addBox(7.4, .12, 45.0, mTile, 0, .02, -23.6);
  addBox(7.4, .18, 45.0, mCeil, 0, 4.46, -23.6);
  addBox(.28, 4.5, 45.0, mWallIn, -3.6, 2.25, -23.6);
  // Right Floor-1 wall with Staircase A doorway (z in [-9.5, -13.5]) & Staircase B exit doorway (z in [-32.2, -36.2])
  addBox(.28, 4.5, 8.4, mWallIn, 3.6, 2.25, -5.4);
  addBox(.28, 1.15, 4.2, mWallIn, 3.6, 3.9, -11.5);
  addBox(.28, 4.5, 18.8, mWallIn, 3.6, 2.25, -22.85);
  addBox(.28, 1.15, 4.2, mWallIn, 3.6, 3.9, -34.2);
  addBox(.28, 4.5, 10.0, mWallIn, 3.6, 2.25, -41.1);
  for (let lz = -5; lz >= -42; lz -= 4.4) {
    addBox(.55, 2.25, 1.85, mLocker, -3.15, 1.13, lz);
  }

  // === STAIRCASE A (UP: y = 0 -> 4.6) at x in [3.6, 8.6], z in [-9.5, -22.2] ===
  addBox(5.2, .12, 4.2, mTile, 6.2, .02, -11.5); // lower entry landing
  addBox(5.2, .18, 13.0, mCeil, 6.2, 9.05, -15.8); // stairwell ceiling
  addBox(.28, 9.1, 13.0, mWallIn, 8.75, 4.55, -15.8); // outer right wall
  addBox(5.2, 9.1, .28, mWallIn, 6.2, 4.55, -9.4); // front stairwell wall
  addBox(5.2, 9.1, .28, mWallIn, 6.2, 4.55, -22.3); // back stairwell wall
  const nStepsA = 14;
  for (let i = 0; i < nStepsA; i++) {
    const sy = ((i + 1) / nStepsA) * 4.6;
    const sz = -13.4 - (i / nStepsA) * 5.2;
    addBox(4.8, sy, .44, mStep, 6.2, sy * 0.5, sz);
  }
  addBox(5.2, .18, 3.8, mTile, 6.2, 4.55, -20.4); // upper landing at y = 4.6

  // === FLOOR 2 (y = 4.6..9.1): Upper hallway x in [-3.5, 3.5], z in [-17.5, -31.5] ===
  addBox(7.4, .18, 14.4, mTile, 0, 4.56, -24.5);
  addBox(7.4, .18, 14.4, mCeil, 0, 9.05, -24.5);
  addBox(7.4, 4.6, .28, mWallIn, 0, 6.8, -17.4);
  addBox(7.4, 4.6, .28, mWallIn, 0, 6.8, -31.6);
  // Right Floor-2 wall with openings for Staircase A (z in [-18.4, -22.2]) and Staircase B (z in [-26.4, -30.2])
  addBox(.28, 4.6, 4.4, mWallIn, 3.6, 6.8, -24.3);
  addBox(.28, 1.15, 4.0, mWallIn, 3.6, 8.5, -20.3);
  addBox(.28, 1.15, 4.0, mWallIn, 3.6, 8.5, -28.3);
  // Left Floor-2 wall with doorway into 2F Classroom at z in [-21.0, -26.0]
  addBox(.28, 4.6, 3.8, mWallIn, -3.6, 6.8, -19.2);
  addBox(.28, 4.6, 5.8, mWallIn, -3.6, 6.8, -28.8);
  addBox(.28, 1.15, 5.2, mWallIn, -3.6, 8.5, -23.5);
  addBox(.55, 2.25, 1.85, mLocker, -3.15, 5.73, -19.1);
  addBox(.55, 2.25, 1.85, mLocker, -3.15, 5.73, -29.2);

  // === 2ND-FLOOR CLASSROOM / LIBRARY: x in [-14.2, -3.6], z in [-18.4, -28.6], y = 4.6 ===
  addBox(11.0, .18, 10.6, mTile, -8.9, 4.56, -23.5);
  addBox(11.0, .18, 10.6, mCeil, -8.9, 9.05, -23.5);
  addBox(11.0, 4.6, .28, mWallIn, -8.9, 6.8, -18.3);
  addBox(11.0, 4.6, .28, mWallIn, -8.9, 6.8, -28.7);
  addBox(.28, 4.6, 10.6, mWallIn, -14.3, 6.8, -23.5);
  addBox(.12, 1.65, 5.2, mBoard, -14.08, 6.6, -23.5); // chalkboard
  for (const dz of [-20.0, -27.0]) {
    for (const dx of [-7.2, -10.8]) {
      addBox(1.15, .75, .75, mDesk, dx, 4.98, dz);
    }
  }

  // === STAIRCASE B (DOWN: y = 4.6 -> 0) at x in [3.6, 8.6], z in [-26.2, -36.5] ===
  addBox(5.2, .18, 4.0, mTile, 6.2, 4.55, -28.2); // upper entry landing
  addBox(5.2, .18, 10.8, mCeil, 6.2, 9.05, -31.4); // stairwell B ceiling
  addBox(.28, 9.1, 10.8, mWallIn, 8.75, 4.55, -31.4);
  addBox(5.2, 9.1, .28, mWallIn, 6.2, 4.55, -26.1);
  addBox(5.2, 9.1, .28, mWallIn, 6.2, 4.55, -36.6);
  const nStepsB = 14;
  for (let i = 0; i < nStepsB; i++) {
    const sy = (1 - (i + 1) / nStepsB) * 4.6;
    const sz = -29.8 - (i / nStepsB) * 4.4;
    if (sy > .1) addBox(4.8, sy, .38, mStep, 6.2, sy * 0.5, sz);
  }
  addBox(5.2, .12, 2.8, mTile, 6.2, .02, -35.2); // lower landing at y = 0

  // === OPPOSITE REAR EXIT WALL at z = -46.0 (REAL open hole x in [-1.65, 1.65], y in [0, 3.25]) ===
  addBox(9.2, 8.6, .55, brickMat, -6.25, 4.3, -46.0);
  addBox(9.2, 8.6, .55, brickMat, 6.25, 4.3, -46.0);
  addBox(3.5, 5.35, .55, brickMat, 0, 5.925, -46.0);
  addBox(1.1, .34, .12, mExitSign, 0, 3.62, -45.62);
  addBox(.18, 3.3, .62, mFrame, -1.68, 1.65, -46.0);
  addBox(.18, 3.3, .62, mFrame, 1.68, 1.65, -46.0);
  addBox(3.54, .22, .62, mFrame, 0, 3.28, -46.0);
  ch2ExitDoorL = new THREE.Group(); ch2ExitDoorL.position.set(-1.58, 0, -46.0);
  const xdL = new THREE.Mesh(new THREE.BoxGeometry(1.52, 3.16, .12), mDoor); xdL.position.set(.76, 1.58, 0);
  const xdLg = new THREE.Mesh(new THREE.BoxGeometry(.85, 1.1, .14), mGlass); xdLg.position.set(.76, 2.15, 0);
  const xdLb = new THREE.Mesh(new THREE.BoxGeometry(1.15, .1, .16), mMetal); xdLb.position.set(.76, 1.15, .08);
  ch2ExitDoorL.add(xdL, xdLg, xdLb);
  ch2ExitDoorR = new THREE.Group(); ch2ExitDoorR.position.set(1.58, 0, -46.0);
  const xdR = new THREE.Mesh(new THREE.BoxGeometry(1.52, 3.16, .12), mDoor); xdR.position.set(-.76, 1.58, 0);
  const xdRg = new THREE.Mesh(new THREE.BoxGeometry(.85, 1.1, .14), mGlass); xdRg.position.set(-.76, 2.15, 0);
  const xdRb = new THREE.Mesh(new THREE.BoxGeometry(1.15, .1, .16), mMetal); xdRb.position.set(-.76, 1.15, .08);
  ch2ExitDoorR.add(xdR, xdRg, xdRb);
  ch2StaticGroup.add(ch2ExitDoorL, ch2ExitDoorR);

  // Exterior rear landing, sidewalk, street & parked police cruisers beyond z = -46.0
  addBox(28, .12, 26, mSidewalk, 0, -.04, -59.0);
  addBox(34, .10, 14, mAsphalt, 0, -.02, -59.9);
  addBox(6.8, .12, 2.2, mStone, 0, .01, -47.2);
  if (typeof buildPoliceCruiser === 'function') {
    const cL = buildPoliceCruiser(); cL.position.set(-5.2, 0, -57.5); cL.rotation.y = .45;
    const cR = buildPoliceCruiser(); cR.position.set(5.4, 0, -58.0); cR.rotation.y = -.52;
    ch2StaticGroup.add(cL, cR);
  }

  // Overhead flickering fluorescent light bars + point lights on both floors & stairwells
  const lightCoords = [
    [0, 4.32, -8], [6.2, 8.85, -16], [0, 8.85, -24], [-8.9, 8.85, -23.5],
    [6.2, 8.85, -31], [0, 4.32, -39]
  ];
  for (const [lx, ly, lz] of lightCoords) {
    addBox(1.6, .08, .28, mFluor, lx, ly, lz);
    const pl = new THREE.PointLight(0xcbe8dc, 1.45, 18);
    pl.position.set(lx, ly - .45, lz);
    ch2StaticGroup.add(pl);
    ch2Fluorescents.push(pl);
  }

  // Police siren lights outside the opposite school exit & spilling through upper/lower exits
  ch2SirenRed = new THREE.PointLight(0xff2233, 0, 38);
  ch2SirenRed.position.set(-3.4, 3.2, -51.0);
  ch2SirenBlue = new THREE.PointLight(0x2266ff, 0, 38);
  ch2SirenBlue.position.set(3.4, 3.2, -51.0);
  ch2StaticGroup.add(ch2SirenRed, ch2SirenBlue);
}

// 9 monsters across both floors: 1 entrance hallway, 1 top of Staircase A, 4 in 2F classroom, 3 in F1 exit corridor
const ch2StaticTargets = [
  // Beat 1: Floor 1 entrance hallway
  { bx: 0.25, by: 0.0, bz: -9.8, activeAt: 1.0, downAt: 2.65, faceYaw: 0, moveDir: [0, 1] },
  // Beat 2: Top of Staircase A on Floor 2
  { bx: 2.4, by: 4.6, bz: -20.5, activeAt: 5.2, downAt: 7.15, faceYaw: -Math.PI / 2, moveDir: [1, 0] },
  // Beat 3: 4 monsters inside 2nd-floor classroom
  { bx: -8.6, by: 4.6, bz: -21.5, activeAt: 8.2, downAt: 9.45, faceYaw: Math.PI / 2, moveDir: [1, 0] },
  { bx: -11.2, by: 4.6, bz: -23.0, activeAt: 8.2, downAt: 10.35, faceYaw: Math.PI / 2, moveDir: [1, 0] },
  { bx: -9.4, by: 4.6, bz: -25.4, activeAt: 8.2, downAt: 11.25, faceYaw: Math.PI / 2, moveDir: [1, 0] },
  { bx: -12.0, by: 4.6, bz: -24.6, activeAt: 8.2, downAt: 12.15, faceYaw: Math.PI / 2, moveDir: [1, 0] },
  // Beat 5: 3 monsters along Floor 1 rear corridor toward the opposite exit
  { bx: -1.1, by: 0.0, bz: -38.0, activeAt: 17.6, downAt: 19.35, faceYaw: 0, moveDir: [0, 1] },
  { bx: 1.1, by: 0.0, bz: -40.8, activeAt: 18.2, downAt: 20.65, faceYaw: 0, moveDir: [0, 1] },
  { bx: -0.2, by: 0.0, bz: -43.2, activeAt: 19.0, downAt: 22.05, faceYaw: 0, moveDir: [0, 1] }
].map((cfg, idx) => {
  const root = new THREE.Group();
  const fb = new THREE.Group();
  const tr = new THREE.Mesh(new THREE.BoxGeometry(.72, 1.08, .4), mBully); tr.position.y = 1.18;
  const hd = new THREE.Mesh(new THREE.SphereGeometry(.23, 8, 6), mBlack); hd.position.y = 1.9;
  fb.add(tr, hd);
  root.add(fb);

  const mut = new THREE.Group();
  mut.visible = false;
  const mutTents = [];
  for (let j = 0; j < 4; j++) {
    const tnt = new THREE.Mesh(gTent, mBlack);
    tnt.position.set((j - 1.5) * .28, 1.25 + (j % 2) * .32, -.1);
    tnt.scale.set(.7, .7, 1.8);
    mut.add(tnt);
    mutTents.push(tnt);
  }
  for (const sx of [-1, 1]) {
    const horn = new THREE.Mesh(new THREE.ConeGeometry(.1, .85, 5), mBlack);
    horn.position.set(sx * .22, 2.25, 0);
    horn.rotation.z = -sx * .48;
    mut.add(horn);
  }
  for (let eIdx = 0; eIdx < 5; eIdx++) {
    const ey = new THREE.Mesh(gEye, mEye);
    ey.scale.setScalar(.72);
    ey.position.set((eIdx - 2) * .11, 1.88 + (eIdx % 2) * .14, .26);
    mut.add(ey);
  }
  root.add(mut);
  ch2StaticGroup.add(root);
  return { root, fb, mut, mutTents, teenGlb: null, stalkerGlb: null, mats: [], ...cfg, ph: idx * 1.7, shotDone: false };
});

function attachCh2StaticModels() {
  buildCh2SchoolInterior();
  if (!ch2SchoolPropsAttached && typeof ASSETS !== 'undefined') {
    if (ASSETS.school_lockers) {
      for (const [lx, ly, lz] of [[-2.9, 0, -7], [-2.9, 0, -24], [-2.9, 0, -39], [-2.9, 4.6, -19.2]]) {
        const lk = cloneAsset('school_lockers', 0.85);
        if (lk) { lk.position.set(lx, ly, lz); lk.rotation.y = Math.PI / 2; ch2StaticGroup.add(lk); }
      }
      ch2SchoolPropsAttached = true;
    }
    if (ASSETS.school_library || ASSETS.school_classroom) {
      const key = ASSETS.school_library ? 'school_library' : 'school_classroom';
      const cr = cloneAsset(key, 0.78);
      if (cr) { cr.position.set(-10.8, 4.6, -20.5); cr.rotation.y = Math.PI / 2; ch2StaticGroup.add(cr); }
    }
  }
  for (const tObj of ch2StaticTargets) {
    if (!tObj.teenGlb && typeof ASSETS !== 'undefined' && ASSETS.delinquent_teen) {
      const m = cloneAsset('delinquent_teen', 1.0);
      if (m) {
        const mats = [];
        m.traverse(o => {
          if (o.isMesh && o.material) {
            o.material = o.material.clone();
            mats.push({ mat: o.material, baseCol: o.material.color ? o.material.color.clone() : new THREE.Color(0xffffff) });
          }
        });
        tObj.mats = mats;
        tObj.teenGlb = m;
        tObj.root.add(m);
        tObj.fb.visible = false;
      }
    }
    if (!tObj.stalkerGlb && typeof ASSETS !== 'undefined' && ASSETS.monster_stalker) {
      const sm = cloneAsset('monster_stalker', 1.02);
      if (sm) {
        sm.visible = false;
        tObj.stalkerGlb = sm;
        tObj.root.add(sm);
      }
    }
  }
}

let _tvCtx = null, _tvImg = null, _nextStaticSfx = 0, _nextStaticShot = 0;
function renderTvStatic(intensity, signalDrop, bt = 0, totalDur = CH2_CUTSCENE_DUR, camLabel = '') {
  const cv = $('tvStatic');
  if (!cv) return;
  cv.style.display = 'block';
  const endStart = totalDur - 0.65;
  const endBlackout = bt > endStart;
  const effOpacity = endBlackout
    ? Math.min(0.96, 0.52 + (bt - endStart) * 0.9)
    : Math.min(0.76, signalDrop ? 0.68 : intensity);
  cv.style.opacity = effOpacity.toFixed(3);
  if (!_tvCtx || _tvImg.width !== cv.width || _tvImg.height !== cv.height) {
    _tvCtx = cv.getContext('2d');
    _tvImg = _tvCtx.createImageData(cv.width, cv.height);
  }
  const w = cv.width, h = cv.height, data = _tvImg.data;
  const now = performance.now() * 0.001;
  // Slow rolling VHS tracking band + occasional thin horizontal tape tear
  const trackY = Math.floor(((now * 26) % (h + 24)) - 12);
  const trackH = signalDrop ? 14 : 6;
  const tearY = Math.floor(rnd() * h), tearH = signalDrop ? 5 + Math.floor(rnd() * 8) : 2 + Math.floor(rnd() * 3);
  const headSwitchY = h - 7;

  for (let y = 0; y < h; y++) {
    const isScanline = (y & 1) === 1;
    const inTrack = y >= trackY && y < trackY + trackH;
    const inTear = y >= tearY && y < tearY + tearH;
    const inHeadSwitch = y >= headSwitchY;
    const darkSync = (signalDrop || endBlackout) && ((y + Math.floor(now * 95)) % 26 < (endBlackout ? 18 : 7));
    const rowJitter = inTrack || inTear ? Math.floor((rnd() - 0.5) * 40) : 0;

    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      if (endBlackout && darkSync) {
        data[idx] = 4; data[idx + 1] = 5; data[idx + 2] = 6; data[idx + 3] = 235;
      } else if (darkSync) {
        // Dark horizontal VHS sync loss band
        const g = 8 + Math.floor(rnd() * 14);
        data[idx] = g; data[idx + 1] = g; data[idx + 2] = g + 2; data[idx + 3] = 185;
      } else if (inTrack || inHeadSwitch) {
        // Analog tracking static streak with subtle chroma bleed
        const streak = rnd() > 0.72 ? 155 + Math.floor(rnd() * 70) : 25 + Math.floor(rnd() * 55);
        data[idx] = Math.min(255, Math.max(0, streak + (inTrack ? 22 : 0) + rowJitter));
        data[idx + 1] = Math.min(255, Math.max(0, streak - 6));
        data[idx + 2] = Math.min(255, Math.max(0, streak + (inHeadSwitch ? 18 : 10)));
        data[idx + 3] = signalDrop ? 150 : 92;
      } else if (inTear) {
        // Subtle chromatic horizontal tear
        const n = 45 + Math.floor(rnd() * 95);
        data[idx] = Math.min(255, n + 34);
        data[idx + 1] = n;
        data[idx + 2] = Math.min(255, n + 14);
        data[idx + 3] = signalDrop ? 140 : 78;
      } else if (isScanline) {
        // Soft CRT scanline darkening
        data[idx] = 6; data[idx + 1] = 10; data[idx + 2] = 9;
        data[idx + 3] = signalDrop ? 95 : 58;
      } else {
        // Subtle muted analog film/VHS grain (never blinding white snow)
        const n = 22 + Math.floor(rnd() * 68);
        data[idx] = n;
        data[idx + 1] = n + 3;
        data[idx + 2] = n + 2;
        data[idx + 3] = signalDrop ? Math.floor(55 + rnd() * 55) : Math.floor(18 + rnd() * 34);
      }
    }
  }
  _tvCtx.putImageData(_tvImg, 0, 0);

  // CRT corner vignette for degraded camcorder/tape feel
  const vg = _tvCtx.createRadialGradient(w * 0.5, h * 0.5, h * 0.28, w * 0.5, h * 0.5, w * 0.65);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(3,5,4,0.62)');
  _tvCtx.fillStyle = vg;
  _tvCtx.fillRect(0, 0, w, h);

  // Analog Horror VHS On-Screen Display (OSD)
  _tvCtx.save();
  _tvCtx.font = 'bold 9px monospace';
  _tvCtx.textBaseline = 'top';
  const jitterX = signalDrop ? (rnd() - 0.5) * 4 : 0;
  const jitterY = signalDrop ? (rnd() - 0.5) * 2 : 0;
  _tvCtx.fillStyle = 'rgba(220, 232, 224, 0.78)';
  _tvCtx.shadowColor = 'rgba(0, 0, 0, 0.85)';
  _tvCtx.shadowBlur = 2;

  // Top-left: PLAY / blinking REC
  const blink = Math.floor(now * 2.4) % 2 === 0;
  if (signalDrop) {
    _tvCtx.fillText('TRACKING', 12 + jitterX, 10 + jitterY);
  } else {
    _tvCtx.fillText('PLAY \u25B6', 12 + jitterX, 10 + jitterY);
    if (blink) {
      _tvCtx.fillStyle = 'rgba(210, 42, 42, 0.85)';
      _tvCtx.fillRect(58, 12, 4, 4);
      _tvCtx.fillStyle = 'rgba(220, 232, 224, 0.78)';
      _tvCtx.fillText('REC', 65, 10);
    }
  }
  // Top-right: security camera feed label + tape mode
  _tvCtx.fillText(camLabel ? `${camLabel}  SP` : 'SP', w - (camLabel ? 116 : 24), 10);

  // Bottom-left: degraded date & timecode
  const sec = Math.floor(18 + bt);
  const frm = String(Math.floor((bt % 1) * 30)).padStart(2, '0');
  const tc = signalDrop ? 'OCT 14 1994  --:--:--' : `OCT 14 1994  07:42:${String(sec).padStart(2, '0')}:${frm}`;
  _tvCtx.fillText(tc, 12 + jitterX, h - 18 + jitterY);
  _tvCtx.restore();
}

function hideTvStatic() {
  const cv = $('tvStatic');
  if (cv) { cv.style.display = 'none'; cv.style.opacity = '0'; }
}

let _ch2CurYawLoc = 0;

function resetCh2Static() {
  ch2StaticGroup.visible = false;
  hideTvStatic();
  while (ch2HiddenSegs.length) {
    const s = ch2HiddenSegs.pop();
    if (s && s.group) s.group.visible = true;
  }
  _nextStaticSfx = 0;
  _nextStaticShot = 1.45;
  _nextCh2Siren = 12.8;
  _ch2CurYawLoc = 0;
  if (ch2EntDoorL) ch2EntDoorL.rotation.y = 0;
  if (ch2EntDoorR) ch2EntDoorR.rotation.y = 0;
  if (ch2ExitDoorL) ch2ExitDoorL.rotation.y = 0;
  if (ch2ExitDoorR) ch2ExitDoorR.rotation.y = 0;
  if (ch2SirenRed) ch2SirenRed.intensity = 0;
  if (ch2SirenBlue) ch2SirenBlue.intensity = 0;
  for (const tObj of ch2StaticTargets) {
    tObj.shotDone = false;
    tObj.root.rotation.set(0, tObj.faceYaw || 0, 0);
    tObj.root.scale.set(1, 1, 1);
    tObj.root.position.set(tObj.bx, tObj.by || 0, tObj.bz);
    tObj.mut.visible = false;
    if (tObj.stalkerGlb) tObj.stalkerGlb.visible = false;
    if (tObj.teenGlb) tObj.teenGlb.visible = true;
    for (const m of tObj.mats) {
      if (m.mat.color) m.mat.color.copy(m.baseCol);
      if (m.mat.emissive) m.mat.emissive.setHex(0x000000);
    }
  }
}

// Multi-floor waypoints (x, y, z) through entrance -> Staircase A -> 2F Classroom -> Staircase B -> opposite exit
const CH2_PATH = [
  { t: 0.0, x: 0.0, y: 0.0, z: 1.8 }, // Outside portico, entering front doors
  { t: 1.4, x: 0.0, y: 0.0, z: -4.8 }, // Inside Floor 1 hallway -> faces Monster #1
  { t: 3.1, x: 0.0, y: 0.0, z: -5.5 }, // Eliminates Monster #1
  { t: 4.1, x: 0.0, y: 0.0, z: -11.5 }, // Reaches Staircase A doorway
  { t: 4.9, x: 6.1, y: 0.0, z: -12.2 }, // Enters Staircase A base
  { t: 6.4, x: 6.1, y: 4.6, z: -20.2 }, // Climbs Staircase A to Floor 2 landing
  { t: 7.4, x: 4.2, y: 4.6, z: -20.5 }, // Eliminates Monster #2 at top of stairs
  { t: 8.6, x: -4.8, y: 4.6, z: -23.5 }, // Crosses Floor 2 hallway into 2F Classroom
  { t: 12.6, x: -5.6, y: 4.6, z: -23.5 }, // Eliminates 4 monsters inside 2F Classroom
  { t: 14.1, x: -5.2, y: 4.6, z: -23.5 }, // Hears police sirens & turns to flee
  { t: 15.5, x: 0.8, y: 4.6, z: -27.8 }, // Exits classroom across Floor 2 to Staircase B
  { t: 16.3, x: 6.1, y: 4.6, z: -29.2 }, // Top of Staircase B
  { t: 18.0, x: 6.1, y: 0.0, z: -34.8 }, // Descends Staircase B to Floor 1 rear landing
  { t: 18.8, x: 0.4, y: 0.0, z: -34.6 }, // Enters Floor 1 rear corridor
  { t: 22.6, x: 0.0, y: 0.0, z: -43.0 }, // Pushes down corridor eliminating 3 monsters
  { t: 25.0, x: 0.0, y: 0.0, z: -51.5 }  // Bursts out opposite rear exit into police sirens
];

function sampleCh2Path(bt) {
  for (let i = 0; i < CH2_PATH.length - 1; i++) {
    const a = CH2_PATH[i], b = CH2_PATH[i + 1];
    if (bt <= b.t || i === CH2_PATH.length - 2) {
      const u = Math.max(0, Math.min(1, (bt - a.t) / Math.max(0.001, b.t - a.t)));
      const x = lerp(a.x, b.x, u), y = lerp(a.y, b.y, u), z = lerp(a.z, b.z, u);
      const dx = b.x - a.x, dz = b.z - a.z;
      const spd = Math.hypot(dx, dz) / Math.max(0.001, b.t - a.t);
      const moveYaw = spd > 0.35 ? Math.atan2(-dx, -dz) : null;
      return { x, y, z, spd, moveYaw };
    }
  }
  const last = CH2_PATH[CH2_PATH.length - 1];
  return { x: last.x, y: last.y, z: last.z, spd: 0, moveYaw: 0 };
}

function updateCh2Static(sm, bt, dt) {
  attachCh2StaticModels();
  if (!ch2HiddenSegs.length && typeof segs !== 'undefined') {
    for (let i = 0; i < segs.length; i++) {
      const s = segs[i];
      if (s && s.group && s.group.visible && (s.type === 'haven' || s.special === 'school_entrance')) {
        s.group.visible = false;
        ch2HiddenSegs.push(s);
      }
    }
  }
  const originWorld = sm.pos.clone().addScaledVector(sm.right, px);
  D.visible = false;
  ch2StaticGroup.visible = true;
  ch2StaticGroup.position.set(originWorld.x, originWorld.y, originWorld.z);
  ch2StaticGroup.rotation.y = curYaw;
  ch2StaticGroup.updateMatrixWorld(true);

  // Entrance doors swing INWARD (-Z); opposite rear exit doors burst OUTWARD (-Z)
  const entOpen = Math.min(1, bt / 0.65);
  const entAng = lerp(0.32, 1.48, entOpen);
  if (ch2EntDoorL) ch2EntDoorL.rotation.y = entAng;
  if (ch2EntDoorR) ch2EntDoorR.rotation.y = -entAng;
  const exitOpen = Math.max(0, Math.min(1, (bt - 22.0) / 0.75));
  const exitAng = exitOpen * 1.52;
  if (ch2ExitDoorL) ch2ExitDoorL.rotation.y = exitAng;
  if (ch2ExitDoorR) ch2ExitDoorR.rotation.y = -exitAng;

  // Flickering institutional fluorescent lights
  for (let i = 0; i < ch2Fluorescents.length; i++) {
    const flk = Math.sin(bt * (17 + i * 5) + i * 2.1) > -0.78 ? 1 : 0.25;
    ch2Fluorescents[i].intensity = 1.45 * flk;
  }

  // Police sirens begin at 12.8s while finishing the 2F classroom & escalate toward the rear exit
  const sirensOn = bt >= 12.8;
  if (sirensOn) {
    const fl = Math.sin(bt * 13) > 0;
    const prox = Math.min(1, (bt - 12.8) / 10.5);
    const sInt = lerp(2.5, 9.5, prox);
    if (ch2SirenRed) ch2SirenRed.intensity = fl ? sInt : 0.2;
    if (ch2SirenBlue) ch2SirenBlue.intensity = fl ? 0.2 : sInt;
    if (bt >= _nextCh2Siren && bt < CH2_CUTSCENE_DUR - 0.5) {
      _nextCh2Siren = bt + 2.35;
      if (typeof playPoliceSiren === 'function') {
        playPoliceSiren(2.2, lerp(0.06, 0.14, prox), bt < 22.0);
      }
    }
  }

  // Cinematic camera cuts + corresponding VHS tracking glitches & CCTV labels
  let camLabel = 'CAM 01';
  let signalDrop = bt > CH2_CUTSCENE_DUR - 0.65;
  const cutTimes = [3.2, 6.8, 10.4, 14.5, 18.0, 22.6];
  for (const ct of cutTimes) {
    if (bt >= ct - 0.08 && bt <= ct + 0.14) signalDrop = true;
  }
  if (bt > 12.8 && bt < 13.08) signalDrop = true;

  const pt = sampleCh2Path(bt);

  // Update all 9 monsters across Floor 1 and Floor 2
  let activeTarget = null;
  for (let i = 0; i < ch2StaticTargets.length; i++) {
    const tObj = ch2StaticTargets[i];
    const active = bt >= tObj.activeAt;
    const downed = bt >= tObj.downAt;
    const prog = active ? Math.min(1, (bt - tObj.activeAt) / Math.max(0.5, tObj.downAt - tObj.activeAt)) : 0;
    const adv = prog * 1.75;
    const jtr = active && !downed ? (rnd() - .5) * .14 : 0;
    const mx = tObj.bx + tObj.moveDir[0] * adv + (tObj.moveDir[1] !== 0 ? jtr : 0);
    const my = tObj.by || 0;
    const mz = tObj.bz + tObj.moveDir[1] * adv + (tObj.moveDir[0] !== 0 ? jtr : 0);
    tObj.root.position.set(mx, my, mz);

    if (active) {
      tObj.mut.visible = true;
      const swapMonster = !downed && !!tObj.stalkerGlb && (Math.sin(bt * 29 + tObj.ph) > .56);
      if (tObj.stalkerGlb) tObj.stalkerGlb.visible = swapMonster;
      if (tObj.teenGlb) tObj.teenGlb.visible = !swapMonster;
      for (const m of tObj.mats) {
        if (m.mat.color) m.mat.color.setHex(0x12070c);
        if (m.mat.emissive) m.mat.emissive.setHex(0x28050d);
      }
      tObj.root.scale.set(1.12 + Math.sin(bt * 18 + tObj.ph) * .05, 1.24, 1.12);
      for (let j = 0; j < tObj.mutTents.length; j++) {
        const tn = tObj.mutTents[j];
        tn.rotation.set(Math.sin(bt * 14 + j) * .55, Math.cos(bt * 11 + j) * .65, Math.sin(bt * 17 + j) * .4);
      }
    }

    if (downed) {
      if (!tObj.shotDone) {
        tObj.shotDone = true;
        flash = .35;
        shake = .45;
      }
      const dp = Math.min(1, (bt - tObj.downAt) * 6.5);
      tObj.root.rotation.set(-dp * (Math.PI / 2), tObj.faceYaw || 0, 0);
      tObj.root.position.y = my + .12;
    } else {
      tObj.root.rotation.set(0, tObj.faceYaw || 0, active ? Math.sin(bt * 21 + tObj.ph) * .14 : 0);
      if (active && !activeTarget) activeTarget = { tObj, x: mx, y: my, z: mz };
    }
  }

  // Protagonist facing yaw
  let desiredYawLoc = _ch2CurYawLoc;
  if (bt >= 12.75 && bt < 14.1) {
    desiredYawLoc = -Math.PI * 0.52; // looks back out classroom doorway at sound of sirens
  } else if (activeTarget && (pt.spd < 1.2 || bt >= 18.8)) {
    desiredYawLoc = Math.atan2(-(activeTarget.x - pt.x), -(activeTarget.z - pt.z));
  } else if (pt.moveYaw != null) {
    desiredYawLoc = pt.moveYaw;
  }
  let dY = desiredYawLoc - _ch2CurYawLoc;
  while (dY > Math.PI) dY -= Math.PI * 2;
  while (dY < -Math.PI) dY += Math.PI * 2;
  _ch2CurYawLoc += dY * Math.min(1, dt * 8.5);

  // Move & animate protagonist in world space (including Y climb on stairs)
  const bobY = pt.spd > 0.35 ? Math.abs(Math.sin(bt * 9.5)) * 0.05 : 0;
  const pWorldPos = ch2StaticGroup.localToWorld(new THREE.Vector3(pt.x, pt.y + bobY, pt.z));
  P.position.copy(pWorldPos);
  P.rotation.set(0, curYaw + _ch2CurYawLoc, 0);
  animatePlayerFrame(dt, 0, {state:'ch2_static',speed:pt.spd,py:0,vy:0,stumble:0});
  if (typeof applyPlayerWeaponPose === 'function') applyPlayerWeaponPose();

  // Fire bursts during combat windows
  const inCombatWindow =
    (bt >= 1.45 && bt <= 2.75) ||
    (bt >= 6.25 && bt <= 7.25) ||
    (bt >= 8.75 && bt <= 12.25) ||
    (bt >= 18.65 && bt <= 22.15);
  if (activeTarget && inCombatWindow && bt >= _nextStaticShot) {
    _nextStaticShot = bt + .27 + rnd() * .13;
    weaponRecoil = 1.0;
    muzzleT = .075;
    muzzleFlash.visible = true;
    muzzleFlash.rotation.z = rnd() * 6.28;
    muzzleL.intensity = 7.5;
    shake = Math.max(shake, .32);
    if (typeof playGunshot === 'function') playGunshot();

    const mPos = new THREE.Vector3();
    muzzleFlash.getWorldPosition(mPos);
    const tWorld = ch2StaticGroup.localToWorld(new THREE.Vector3(
      activeTarget.x + (rnd() - .5) * .35,
      (activeTarget.y || 0) + 1.25 + (rnd() - .5) * .35,
      activeTarget.z + (rnd() - .5) * .35
    ));
    const tGeo = new THREE.BufferGeometry().setFromPoints([mPos, tWorld]);
    const tLine = new THREE.Line(tGeo, new THREE.LineBasicMaterial({ color: 0xffe49c, transparent: true, opacity: .92 }));
    scene.add(tLine);
    bulletTracers.push({ line: tLine, life: .09 });
  }

  // Cinematic Camera Director (7 distinct fixed/dolly security & thriller angles)
  const camLoc = new THREE.Vector3();
  const lookLoc = new THREE.Vector3();
  if (bt < 3.2) {
    // Shot 1: High-corner hallway CCTV watching front doors swing open & first kill
    camLabel = 'CAM 01 · ENTRY';
    const u = bt / 3.2;
    camLoc.set(-2.9, 3.65, lerp(-11.8, -10.5, u));
    lookLoc.set(pt.x, 1.35, lerp(pt.z, pt.z - 2.5, u));
  } else if (bt < 6.8) {
    // Shot 2: Low-angle stairwell tracking shot ascending Staircase A beside/below player
    camLabel = 'CAM 04 · STAIR A';
    const u = (bt - 3.2) / 3.6;
    camLoc.set(lerp(2.6, 8.1, Math.min(1, u * 1.4)), lerp(1.6, 6.2, u), lerp(-10.2, -14.8, u));
    lookLoc.set(pt.x, pt.y + 1.4, pt.z - 1.2);
  } else if (bt < 10.4) {
    // Shot 3: Far-corner 2F classroom CCTV looking back toward doorway as he sweeps in firing
    camLabel = 'CAM 07 · RM 204';
    const u = (bt - 6.8) / 3.6;
    camLoc.set(-13.2, 8.15, lerp(-27.6, -26.4, u));
    lookLoc.set(lerp(pt.x, -8.5, 0.35), 5.9, lerp(pt.z, -23.0, 0.35));
  } else if (bt < 14.5) {
    // Shot 4: Tight dramatic side-angle inside classroom as he clears room & hears sirens
    camLabel = 'CAM 07 · RM 204';
    const u = (bt - 10.4) / 4.1;
    camLoc.set(lerp(-4.2, -5.0, u), 6.25, -19.2);
    lookLoc.set(lerp(-9.5, -5.2, Math.max(0, (u - 0.6) * 2.5)), 5.85, -24.0);
  } else if (bt < 18.0) {
    // Shot 5: High stairwell B CCTV watching him rush down from Floor 2 back to Floor 1
    camLabel = 'CAM 09 · STAIR B';
    const u = (bt - 14.5) / 3.5;
    camLoc.set(8.15, lerp(8.35, 3.8, u), lerp(-27.0, -34.2, u));
    lookLoc.set(pt.x, pt.y + 1.25, pt.z - 0.8);
  } else if (bt < 22.6) {
    // Shot 6: Low-angle reverse dolly ahead of player near rear EXIT door as he guns down 3 monsters toward camera
    camLabel = 'CAM 11 · CORRIDOR';
    const u = (bt - 18.0) / 4.6;
    camLoc.set(lerp(1.9, -1.6, u), 1.45, lerp(-44.6, -45.2, u));
    lookLoc.set(pt.x, 1.45, pt.z);
  } else {
    // Shot 7: Exterior wide shot behind police cruisers watching rear exit burst open into flashing sirens
    camLabel = 'CAM 12 · EXIT';
    const u = (bt - 22.6) / 2.4;
    camLoc.set(lerp(4.6, 5.4, u), 2.35, -55.8);
    lookLoc.set(pt.x, 1.55, lerp(-45.5, pt.z, u));
  }

  ch2CamPos.copy(camLoc);
  ch2StaticGroup.localToWorld(ch2CamPos);
  ch2CamLook.copy(lookLoc);
  ch2StaticGroup.localToWorld(ch2CamLook);

  const staticAmt = lerp(.26, .44, Math.min(1, bt / CH2_CUTSCENE_DUR));
  renderTvStatic(staticAmt, signalDrop, bt, CH2_CUTSCENE_DUR, camLabel);

  if (bt >= _nextStaticSfx) {
    _nextStaticSfx = bt + (signalDrop ? .28 : .75 + rnd() * .42);
    if (typeof playStaticBurst === 'function') playStaticBurst(signalDrop ? .18 : .12, signalDrop ? .09 : .045);
  }
}

// Explicit 3D arrest sequence at the end of Chapter 3
function updateArrest(sm, at, dt=.016) {
  const pWorld = sm.pos.clone().addScaledVector(sm.right, px);
  D.visible = true;
  eldritchGroup.visible = false;
  gangGroup.visible = false;
  policeGroup.visible = true;
  D.position.set(pWorld.x, pWorld.y, pWorld.z);
  D.rotation.y = curYaw;
  const tt = performance.now() / 1000, fl = Math.sin(tt * 14) > 0;
  sirenRed.intensity = fl ? 5 : .3;
  sirenBlue.intensity = fl ? .3 : 5;
  const approach = Math.min(1, at / .7);
  for (let i = 0; i < cops.length; i++) {
    const c = cops[i], tx = i === 0 ? -1.05 : 1.05;
    c.g.position.set(lerp(c.cx, tx, approach), 0, lerp(-8, -.8, approach));
    c.g.rotation.y = Math.atan2(tx-c.cx,7.2);
    c.legL.rotation.x = approach < 1 ? Math.sin(tt * 12 + c.ph) * .6 : 0;
    c.legR.rotation.x = approach < 1 ? -Math.sin(tt * 12 + c.ph) * .6 : 0;
    if(c.model)c.model.rotation.y=0;
    updateResponseStaff(c.model,dt,approach<1,Math.hypot(tx-c.cx,7.2)/.7,approach);
  }
}

// Explicit 3D Madhouse gate capture (Act III.2)
function updateCapture(sm, ct, dt=.016) {
  const pWorld = sm.pos.clone().addScaledVector(sm.right, px);
  D.visible = true;
  eldritchGroup.visible = false;
  gangGroup.visible = false;
  policeGroup.visible = false;
  wardShadowGroup.visible = !gateOrderlyModel;
  gateOrderly.visible = !!gateOrderlyModel;
  D.position.set(pWorld.x, pWorld.y, pWorld.z);
  D.rotation.y = curYaw;
  const ap = Math.min(1, ct / .7);
  wardShadowGroup.position.set(0, 0, lerp(-7, -1.3, ap));
  wsArmL.scale.z = 1.6;
  wsArmR.scale.z = 1.6;
  wsHead.rotation.z = Math.sin(ct * 18) * .4;
  gateOrderly.position.copy(wardShadowGroup.position);
  updateResponseStaff(gateOrderlyModel,dt,ap<1,7,ap);
}

// Explicit 3D Absorption Ending (losing the Final Chapter to The Old One)
// 3-stage choreography: 4 rigged heads grab protagonist -> drag him into the procedural vortex -> consumed
function updateAbsorbed(sm, at, dt = .016) {
  const pWorld = sm.pos.clone().addScaledVector(sm.right, px);
  const fVec = fwdVec(curYaw);
  const smooth01 = v => { const c = Math.max(0, Math.min(1, v)); return c * c * (3 - 2 * c); };

  D.visible = true;
  eldritchGroup.visible = true;
  gangGroup.visible = false;
  policeGroup.visible = false;
  wardShadowGroup.visible = false;
  gateOrderly.visible = false;
  if (vortexFaceModel) vortexFaceModel.visible = false;

  // Place the towering Ancient One directly ahead of the player, facing back toward them
  D.position.set(pWorld.x + fVec.x * 7.8, pWorld.y, pWorld.z + fVec.z * 7.8);
  D.rotation.y = curYaw + Math.PI;

  const tt = performance.now() / 1000;
  const p1 = smooth01(at / 1.35);           // 0.00..1.35s: 4 heads lunge & capture player off the ground
  const p2 = smooth01((at - 1.35) / 1.75);  // 1.35..3.10s: 4 heads drag struggling player toward vortex
  const p3 = smooth01((at - 3.10) / 1.15);  // 3.10..4.25s: player spirals & is consumed into the singularity

  let portalWorld = new THREE.Vector3(D.position.x, D.position.y + 6.4, D.position.z);
  if (vortexModel) {
    const controller = vortexModel.userData.actorAnimation;
    if (controller) controller.update(dt, 'capture', 0);
    for (const q of tents) {
      q.m.visible = false;
      q.e.visible = false;
      if (q.head) q.head.visible = false;
    }
    vortexModel.visible = true;
    vortexModel.position.set(0, -.3, 0);
    // Face directly toward the player (D local -Z points back to pWorld, so model +Z rotated by PI faces player)
    vortexModel.rotation.set(0, Math.PI, Math.sin(tt * 1.4) * .04);

    const vb = vortexModel.userData.bones;
    if (vb) {
      // Lean upper torso slightly forward during capture, then rear open as the vortex consumes the player
      const arch = lerp(.48, .18, p2);
      if (vb.Spine1) vb.Spine1.rotation.x += arch * .32;
      if (vb.Spine2) vb.Spine2.rotation.x += arch * .36;
      if (vb.Chest) vb.Chest.rotation.x += arch * .40;
      if (vb.Portal) { vb.Portal.scale.setScalar(0.0001); vb.Portal.rotation.z += tt * 1.2; }

      // All 4 rigged arms & heads lunge out to grab the player (p1), then reel inward toward the Portal (p2..p3)
      const armDefs = [['ArmUL', -1, 1], ['ArmUR', 1, 1], ['ArmLL', -1, -1], ['ArmLR', 1, -1]];
      for (let i = 0; i < 4; i++) {
        const [prefix, side, tier] = armDefs[i];
        const ph = i * 1.5;
        const a0 = vb[prefix + '_0'], a1 = vb[prefix + '_1'], a2 = vb[prefix + '_2'], a3 = vb[prefix + '_3'];
        const hd = vb[prefix + '_head'], jw = vb[prefix + '_jaw'];
        const reach = lerp(.4, 1.32, p1) - p2 * .52 - p3 * .25;
        const sc = lerp(1.0, 1.55, p1) - p2 * .45;
        if (a0) {
          a0.scale.setScalar(Math.max(.85, sc));
          a0.rotation.y += -side * reach;
          a0.rotation.z += side * tier * lerp(.25, -.15, p2);
          a0.rotation.x += lerp(.22, -.28, p2) + Math.sin(tt * 4.5 + ph) * .08 * (1 - p3);
        }
        if (a1) {
          a1.rotation.y += -side * lerp(.35, .55, p2);
          a1.rotation.x += lerp(.15, -.25, p2);
        }
        if (a2) a2.rotation.y += -side * (.25 * p1 + .25 * p2);
        if (a3) a3.rotation.x += Math.sin(tt * 5.2 + ph) * .18;
        if (hd) {
          hd.rotation.x += Math.sin(tt * 6.0 + ph) * .22;
          hd.rotation.y += -side * .35;
        }
        if (jw) jw.rotation.x += lerp(.55, .15, p1) + Math.abs(Math.sin(tt * 8 + ph)) * .35 * (1 - p3);
      }
      D.updateMatrixWorld(true);
      if (vb.Portal) vb.Portal.getWorldPosition(portalWorld);
    }
  } else {
    // Fallback if vortexModel hasn't loaded
    for (let i = 0; i < tents.length; i++) {
      const q = tents[i], ang = (i / tents.length) * Math.PI * 2 + tt * 3.5;
      const rad = lerp(4.2, .45, p2);
      const tx = Math.cos(ang) * rad, ty = lerp(1.0, 5.4, p2) + Math.sin(tt * 5 + q.ph) * .4;
      q.m.visible = true;
      q.m.scale.z = lerp(6, 2.5, p2);
      q.m.position.set(tx, ty, 2);
      if (q.head) {
        q.head.visible = true;
        q.head.position.set(tx, ty - .4, lerp(4.5, .2, p2));
      }
    }
  }

  // Protagonist: grabbed & lifted (p1) -> dragged straight into the Portal (p2) -> spiraled & consumed (p3)
  const liftY = pWorld.y + lerp(0, 2.05, p1);
  const grabX = pWorld.x + Math.sin(tt * 14) * .16 * p1 * (1 - p3);
  const grabZ = pWorld.z + Math.cos(tt * 11) * .12 * p1 * (1 - p3);
  const spiralR = (1 - p3) * .35 * p2;
  const pxCur = lerp(grabX, portalWorld.x, p2 * p2) + Math.cos(at * 9.5) * spiralR;
  const pyCur = lerp(liftY, portalWorld.y, p2);
  const pzCur = lerp(grabZ, portalWorld.z, p2 * p2) + Math.sin(at * 9.5) * spiralR;

  P.visible = p3 < .88;
  P.position.set(pxCur, pyCur, pzCur);
  const thrash = Math.sin(at * 20) * .26 * p1 * (1 - p3);
  P.rotation.set(lerp(0, -.35, p1) + p2 * 1.4 + p3 * 3.8, curYaw + p2 * 4.5 + p3 * 9.0, thrash + p3 * 2.4);
  P.scale.setScalar(Math.max(.02, 1 - p3 * .98));

  // Drive procedural gravitational vortex filter locked onto the Ancient One's Portal
  if (typeof vortexFx !== 'undefined') {
    vortexFx.useWorld = true;
    vortexFx.worldPos.copy(portalWorld);
    const collapse = at > 4.05 ? Math.max(0, 1 - (at - 4.05) / 0.35) : 1;
    vortexFx.amt = Math.min(1, lerp(.28, 1.0, p1 * .7 + p2 * .3)) * collapse;
    vortexFx.scale = lerp(.95, 1.65, p2 * .65 + p3 * .35);
    vortexFx.time = tt;
    vortexFx.dread = 1.0;
  }
}

// Explicit 3D Finale Stage 1: Monstrous Nurses & Mad Doctors capturing & restraining the player
const finaleCaptureGroup = new THREE.Group();
finaleCaptureGroup.visible = false;
scene.add(finaleCaptureGroup);

function mkMonstrousNurse() {
  const g = new THREE.Group();
  const fb = new THREE.Group();
  const tr = new THREE.Mesh(new THREE.BoxGeometry(.58, 1.0, .34), mNurse); tr.position.y = 1.15;
  const ap = new THREE.Mesh(new THREE.BoxGeometry(.5, .7, .36), mBlood); ap.position.y = 1.0;
  const hd = new THREE.Mesh(new THREE.SphereGeometry(.22, 8, 6), mBone); hd.position.y = 1.82;
  const cap = new THREE.Mesh(new THREE.BoxGeometry(.34, .14, .18), mCoat); cap.position.set(0, 2.04, -.02);
  const armL = new THREE.Mesh(new THREE.BoxGeometry(.15, .72, .15), mNurse); armL.position.set(-.4, 1.3, .25); armL.rotation.x = -1.3;
  const armR = new THREE.Mesh(new THREE.BoxGeometry(.15, .72, .15), mNurse); armR.position.set(.4, 1.3, .25); armR.rotation.x = -1.3;
  const ntents = [];
  for (let i = 0; i < 3; i++) {
    const tm = new THREE.Mesh(gTent, mBlack); tm.scale.set(.2, .2, 1.5);
    tm.position.set((i - 1) * .25, 1.3, -.18); fb.add(tm); ntents.push(tm);
  }
  fb.add(tr, ap, hd, cap, armL, armR);
  g.add(fb);
  g.userData = { fb, hd, ntents, armL, armR, model: null };
  return g;
}

const fcNurses = [mkMonstrousNurse(), mkMonstrousNurse()];
const fcDocs = [new THREE.Group(), new THREE.Group()];
for (const d of fcDocs) {
  const fb = new THREE.Group();
  const tr = new THREE.Mesh(new THREE.BoxGeometry(.65, 1.1, .38), mCoat); tr.position.y = 1.2;
  const hd = new THREE.Mesh(new THREE.SphereGeometry(.22, 8, 6), mBone); hd.position.y = 1.9;
  fb.add(tr, hd);
  d.add(fb);
  d.userData.fb = fb;
  finaleCaptureGroup.add(d);
}
for (const n of fcNurses) finaleCaptureGroup.add(n);

function updateFinaleCapture(sm, ct) {
  const pWorld = sm.pos.clone().addScaledVector(sm.right, px);
  D.visible = false;
  bedGroup.visible = false;
  finaleCaptureGroup.visible = true;
  finaleCaptureGroup.position.set(pWorld.x, pWorld.y, pWorld.z);
  finaleCaptureGroup.rotation.y = curYaw;
  const ap = Math.min(1, ct / .9);
  const tt = performance.now() / 1000;
  // Monstrous nurses close in from left & right front
  const nPos = [[-1.05, -.75, .95], [1.05, -.75, -.95]];
  for (let i = 0; i < 2; i++) {
    const n = fcNurses[i], [tx, tz, ry] = nPos[i];
    n.position.set(lerp(tx * 4.5, tx, ap), 0, lerp(-5, tz, ap));
    n.rotation.y = ry;
    n.userData.hd.rotation.z = Math.sin(tt * 24 + i * 2) * .45;
    n.userData.armL.rotation.x = -1.2 + Math.sin(tt * 10 + i) * .35;
    n.userData.armR.rotation.x = -1.2 + Math.cos(tt * 10 + i) * .35;
    for (let j = 0; j < n.userData.ntents.length; j++) {
      n.userData.ntents[j].rotation.y = Math.sin(tt * 5 + j * 1.5) * .6;
    }
  }
  // Only 3 nurses capture the player at the asylum gates (hide doctors here)
  for (let i = 0; i < fcDocs.length; i++) {
    fcDocs[i].visible = false;
  }
}

// Explicit 3D Finale Stage 2: Strapped to hospital bed in straitjacket + electroshock
const bedGroup = new THREE.Group();
bedGroup.visible = false;
scene.add(bedGroup);
const bedFrame = new THREE.Mesh(new THREE.BoxGeometry(1.4, .22, 2.6), mMetal); bedFrame.position.y = .72;
const bedMat = new THREE.Mesh(new THREE.BoxGeometry(1.25, .24, 2.45), mCoat); bedMat.position.y = .9;
const bedBody = new THREE.Mesh(new THREE.BoxGeometry(.65, .36, 1.55), mBone); bedBody.position.set(0, 1.15, .1);
const bedHead = new THREE.Mesh(new THREE.SphereGeometry(.22, 8, 6), mBone); bedHead.position.set(0, 1.2, -.85);
const strap1 = new THREE.Mesh(new THREE.BoxGeometry(.72, .08, .16), mBlack); strap1.position.set(0, 1.34, -.2);
const strap2 = new THREE.Mesh(new THREE.BoxGeometry(.72, .08, .16), mBlack); strap2.position.set(0, 1.34, .45);
const shockL = new THREE.PointLight(0x88ccff, 0, 18); shockL.position.set(0, 2.2, -.6);
bedGroup.add(bedFrame, bedMat, bedBody, bedHead, strap1, strap2, shockL);
const bedDocs = [-1.25, 1.25].map(sx => {
  const doc = new THREE.Group();
  const fb = new THREE.Group();
  const tr = new THREE.Mesh(new THREE.BoxGeometry(.65, 1.1, .38), mCoat); tr.position.y = 1.2;
  const hd = new THREE.Mesh(new THREE.SphereGeometry(.22, 8, 6), mBone); hd.position.y = 1.9;
  fb.add(tr, hd);
  doc.add(fb);
  doc.userData.fb = fb;
  doc.position.set(sx, 0, -.3);
  doc.rotation.y = sx > 0 ? -Math.PI / 2 : Math.PI / 2;
  bedGroup.add(doc);
  return doc;
});
const bedNurse = mkMonstrousNurse();
bedNurse.position.set(0, 0, -1.65);
bedGroup.add(bedNurse);

function refreshFinaleStaffModels() {
  const docKey = ASSETS.mad_doctor_v2 ? 'mad_doctor_v2' : ASSETS.mad_doctor ? 'mad_doctor' : null;
  if (docKey) {
    for (const d of [...fcDocs, ...bedDocs]) {
      if (!d.userData.model) {
        const m = cloneAsset(docKey, 1.0);
        if (m) {
          d.add(m);
          d.userData.model = m;
          if (d.userData.fb) d.userData.fb.visible = false;
        }
      }
    }
  }
  if (ASSETS.monster_nurse) {
    for (const n of [...fcNurses, bedNurse]) {
      if (!n.userData.model) {
        const m = cloneAsset('monster_nurse', 1.0);
        if (m) {
          n.add(m);
          n.userData.model = m;
          if (n.userData.fb) n.userData.fb.visible = false;
        }
      }
    }
  }
  if (!bedGroup.userData.sj && ASSETS.mc_straitjacket) {
    const sj = cloneAsset('mc_straitjacket', 1.0, 'Struggle');
    if (sj) {
      sj.rotation.x = -Math.PI / 2;
      sj.position.set(0, 1.05, .85);
      bedGroup.add(sj);
      bedGroup.userData.sj = sj;
      bedBody.visible = false;
      bedHead.visible = false;
    }
  }
}

function updateEndingBed(sm, bt) {
  const pWorld = sm.pos.clone().addScaledVector(sm.right, px);
  D.visible = false;
  P.visible = false;
  finaleCaptureGroup.visible = false;
  bedGroup.visible = true;
  bedGroup.position.set(pWorld.x, pWorld.y, pWorld.z);
  bedGroup.rotation.y = curYaw;
  const zap = Math.sin(bt * 26) > .55;
  shockL.intensity = zap ? 6.8 : .4;
  bedHead.position.x = zap ? (rnd() - .5) * .12 : 0;
  bedBody.position.y = 1.15 + (zap ? .05 : 0);
  bedNurse.userData.hd.rotation.z = Math.sin(bt * 22) * .4;
  for (let j = 0; j < bedNurse.userData.ntents.length; j++) {
    bedNurse.userData.ntents[j].rotation.y = Math.sin(bt * 5 + j * 1.4) * .55;
  }
}

// Floating winged Cherub / Angel guide & collectible (Act II.3 Cloud Walk)
const _mCherubRobe = new THREE.MeshStandardMaterial({ color: 0xf6f3ea, emissive: 0x30291c, roughness: .75, flatShading: true });
const _mCherubWing = new THREE.MeshStandardMaterial({ color: 0xfffaf0, emissive: 0x423820, roughness: .65, flatShading: true });
const _mCherubHalo = new THREE.MeshBasicMaterial({ color: 0xffe484 });
const _mCherubMembrane = new THREE.MeshStandardMaterial({ color: 0x26090e, emissive: 0x2e0608, roughness: .7, flatShading: true });
const _mCherubEye = new THREE.MeshBasicMaterial({ color: 0x161418 });

function mkCherub() {
  if (flightArtEnabled()) return flightActor(new THREE.Group(), false);
  const g = new THREE.Group();
  const sp = typeof getFlightSprites === 'function' ? getFlightSprites() : null;
  if (sp && sp.cherub && typeof curCfg === 'function' && curCfg().flight) {
    const sMat = new THREE.SpriteMaterial({ map: sp.cherub, transparent: true, fog: true });
    const spr = new THREE.Sprite(sMat);
    spr.scale.set(1.25, 1.25, 1);
    spr.position.y = 0.08;
    // Hidden dark wings still supported for mimic telegraph
    const dwL = new THREE.Mesh(new THREE.BoxGeometry(.54, .24, .04), _mCherubMembrane);
    dwL.position.set(-.36, .18, -.09); dwL.rotation.z = .3; dwL.visible = false;
    const dwR = new THREE.Mesh(new THREE.BoxGeometry(.54, .24, .04), _mCherubMembrane);
    dwR.position.set(.36, .18, -.09); dwR.rotation.z = -.3; dwR.visible = false;
    g.add(spr, dwL, dwR);
    g.userData.spriteMat = sMat;
    g.userData.darkWings = [dwL, dwR];
    return g;
  }
  const robe = new THREE.Mesh(new THREE.ConeGeometry(.24, .56, 8), _mCherubRobe);
  robe.position.y = -.06;

  // Separate head group so uncanny cherubs can slowly turn their head to track the player
  const headGrp = new THREE.Group();
  headGrp.position.y = .30;
  const hd = new THREE.Mesh(new THREE.SphereGeometry(.15, 8, 6), _mCherubRobe);
  headGrp.add(hd);
  for (const sx of [-.05, .05]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(.02, 5, 4), _mCherubEye);
    eye.position.set(sx, .01, .135);
    headGrp.add(eye);
  }
  const haloMat = _mCherubHalo.clone();
  const halo = new THREE.Mesh(new THREE.TorusGeometry(.16, .026, 6, 14), haloMat);
  halo.rotation.x = Math.PI / 2;
  halo.position.y = .21;
  headGrp.add(halo);

  // Layered feathered silhouette wings (readable from a distance)
  const mkWing = (side) => {
    const wg = new THREE.Group();
    wg.position.set(side * .12, .16, -.06);
    const upper = new THREE.Mesh(new THREE.BoxGeometry(.42, .14, .04), _mCherubWing);
    upper.position.set(side * .20, .05, 0);
    upper.rotation.z = side * .22;
    const lower = new THREE.Mesh(new THREE.BoxGeometry(.30, .11, .035), _mCherubWing);
    lower.position.set(side * .16, -.07, -.01);
    lower.rotation.z = -side * .16;
    wg.add(upper, lower);
    return wg;
  };
  const wL = mkWing(-1);
  const wR = mkWing(1);

  // Hidden membranous wings revealed only during a rare telegraphed mimic transformation
  const dwL = new THREE.Mesh(new THREE.BoxGeometry(.54, .24, .04), _mCherubMembrane);
  dwL.position.set(-.36, .18, -.09); dwL.rotation.z = .3; dwL.visible = false;
  const dwR = new THREE.Mesh(new THREE.BoxGeometry(.54, .24, .04), _mCherubMembrane);
  dwR.position.set(.36, .18, -.09); dwR.rotation.z = -.3; dwR.visible = false;

  g.add(robe, headGrp, wL, wR, dwL, dwR);
  g.userData.wings = [wL, wR];
  g.userData.darkWings = [dwL, dwR];
  g.userData.headGrp = headGrp;
  g.userData.haloMat = haloMat;
  return g;
}

// Obstacles & Sigils
const obs = [], sigs = [];

function placeOnSeg(obj, seg, s, lat) {
  const sm = seg.sample(s);
  obj.position.copy(sm.pos).addScaledVector(sm.right, lat);
  obj.rotation.y = sm.yaw;
}

// Subtle atmospheric rim-contrast materials per obstacle action type (readable in dark scenes without neon glow)
const mRimLow = new THREE.MeshStandardMaterial({ color: 0xc2b48e, emissive: 0x3b3320, emissiveIntensity: .52, roughness: .72 });
const mRimHigh = new THREE.MeshStandardMaterial({ color: 0xa4cec6, emissive: 0x244640, emissiveIntensity: .52, roughness: .68 });
const mRimBlock = new THREE.MeshStandardMaterial({ color: 0xc46452, emissive: 0x481a16, emissiveIntensity: .6, roughness: .68 });

function addObs(g, seg, s, lat, o) {
  const yOff = g.position.y || 0;
  o.seg = seg; o.s = s; o.x = lat; o.m = g;
  placeOnSeg(g, seg, s, lat);
  if (yOff) g.position.y += yOff;
  scene.add(ownTrackRoot(g)); obs.push(o);
}

function eyes(g, n, hx, y0, y1) {
  for (let i = 0; i < n; i++) {
    const e = new THREE.Mesh(gEye, mEye);
    e.position.set((rnd() - .5) * hx, y0 + rnd() * (y1 - y0), .5);
    e.scale.setScalar(1.2 + rnd() * 1.2);
    g.add(e);
  }
}

function mkRoot(seg, s, x) {
  const g = new THREE.Group(), b = new THREE.Mesh(gRoot, mBark); b.position.y = .25; g.add(b);
  // Subtle pale top-edge rim ridge so low jumpable root clusters stand out against dark ground
  const rim = new THREE.Mesh(new THREE.BoxGeometry(1.85, .07, .22), mRimLow);
  rim.position.set(0, .48, .22);
  g.add(rim);
  const w = weird(), n = 3 + Math.floor(w * 5);
  for (let i = 0; i < n; i++) {
    const c = new THREE.Mesh(gSpike, mBone);
    c.position.set(-.8 + 1.6 * i / (n - 1), .65, 0); c.rotation.z = (rnd() - .5) * .5; c.scale.y = 1 + w * rnd() * .4; g.add(c);
  }
  eyes(g, Math.floor(w * 3), 1.6, .2, .8);
  addObs(g, seg, s, x, { hw: .95, hd: .55, yb: 0, yt: 1 + .25 * w });
}

function mkStone(seg, s, x) {
  const biome = curCfg().biome;
  const g = new THREE.Group(), m = (biome === 'woods' || biome === 'courtyard') ? pickAsset(['rock_boulder', 'rock_concrete'], 1.0) : null;
  if (biome==='dream_cracks' && cracksStory()) {
    cracksHazard(g,'locker',seg,s);
    g.rotation.z=(rnd()-.5)*.08;
    addObs(g,seg,s,x,{hw:.8,hd:.55,yb:0,yt:2.8});
    return;
  }
  if (biome==='dream_shutter' && shutterStory()) {
    shutterBarrier(g);
    g.rotation.z=(rnd()-.5)*.08;
    addObs(g,seg,s,x,{hw:.8,hd:.55,yb:0,yt:2.8});
    return;
  }
  if (m) {
    g.add(m);
  } else {
    const b = new THREE.Mesh(gStone, mStone); b.position.y = 1.7; b.rotation.z = (rnd() - .5) * .08;
    const gl = new THREE.Mesh(gGlyph, mSig); gl.position.set(0, 1.9, .52); g.add(b, gl);
  }
  // Full-lane danger frame cues on dark boulders/monoliths (switch lane)
  const cap = new THREE.Mesh(new THREE.BoxGeometry(1.52, .08, .12), mRimBlock);
  cap.position.set(0, 1.42, .56);
  const baseBand = new THREE.Mesh(new THREE.BoxGeometry(1.58, .08, .12), mRimBlock);
  baseBand.position.set(0, .28, .58);
  g.add(cap, baseBand);
  eyes(g, Math.floor(weird() * 5), 1.2, .6, 2.4);
  addObs(g, seg, s, x, { hw: .8, hd: .55, yb: 0, yt: 2.8 });
}

function mkArch(seg, s) {
  const halfW = ((LANE_WALK_WIDTH[(seg && seg.lanes) || 3] || 8) * .5) - .1;
  const g = new THREE.Group();
  if (curCfg().biome==='dream_shutter' && shutterStory()) {
    shutterBarrier(g,halfW);
    // The original arch uses five random eye positions. Keep its RNG cadence.
    for(let i=0;i<5;i++){
      const rivet=new THREE.Mesh(gEye,mRimHigh);
      rivet.position.set((rnd()-.5)*halfW*1.5,2.13,.197);g.add(rivet);
    }
    addObs(g,seg,s,0,{hw:halfW+.3,hd:.45,yb:1.35,yt:2.2});
    return;
  }
  const b = new THREE.Mesh(new THREE.CylinderGeometry(.18, .22, halfW * 2 + .4, 6), mBark);
  b.rotation.z = Math.PI / 2; b.position.y = 1.75; g.add(b);
  // Subtle underside clearance rim along the bottom of the overhead beam (signals: slide underneath!)
  const underRim = new THREE.Mesh(new THREE.BoxGeometry(halfW * 2, .08, .14), mRimHigh);
  underRim.position.set(0, 1.48, .2);
  g.add(underRim);
  for (const sx of [-halfW, halfW]) { const p = new THREE.Mesh(gObsPost, mBark); p.position.set(sx, 1.4, 0); g.add(p); }
  const w = weird(), biome = (seg && seg.edgeBiome) || curCfg().biome;
  for (let i = 0; i < (biome !== 'woods' ? 5 : Math.floor(w * 8)); i++) {
    const e = new THREE.Mesh(gEye, mEye); e.position.set((rnd() - .5) * halfW * 1.5, 1.3, .2); e.scale.setScalar(1.5); g.add(e);
  }
  if (biome === 'woods') {
    const cnt = Math.max(3, Math.floor(halfW * 2.2));
    for (let i = 0; i < cnt; i++) {
      const x = -halfW + .3 + (i / Math.max(1, cnt - 1)) * (halfW * 2 - .6);
      const tw = new THREE.Mesh(gTwig, mBark); tw.position.set(x, 1.5, 0); tw.rotation.z = (rnd() - .5) * .4; g.add(tw);
      if (rnd() < .5) { const m = new THREE.Mesh(gSph, mFoliage); m.position.set(x, 1.95, 0); m.scale.set(.5, .3, .5); g.add(m); }
    }
  }
  addObs(g, seg, s, 0, { hw: halfW + .3, hd: .45, yb: 1.35, yt: 2.2 });
}

function mkFallenLog(seg, s, x) {
  const g = new THREE.Group(), w = weird();
  // Solid fallen tree trunk lying across the lane (jumpable low-wide silhouette + subtle top rim)
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(.36, .44, 2.05, 8), mBark);
  trunk.rotation.z = Math.PI / 2;
  trunk.position.y = .40;
  g.add(trunk);
  const core = new THREE.Mesh(new THREE.CylinderGeometry(.26, .30, 2.08, 8), mBone);
  core.rotation.z = Math.PI / 2;
  core.position.y = .40;
  g.add(core);
  const topRim = new THREE.Mesh(new THREE.BoxGeometry(1.96, .07, .14), mRimLow);
  topRim.position.set(0, .78, .28);
  g.add(topRim);
  for (const [bx, rz, ry] of [[-.55, .65, .3], [.15, -.55, -.4], [.68, .75, .5]]) {
    const stub = new THREE.Mesh(gTwig, mBark);
    stub.position.set(bx, .72, 0);
    stub.rotation.set(.2, ry, rz);
    g.add(stub);
  }
  for (let i = 0; i < 3; i++) {
    const moss = new THREE.Mesh(gSph, mFoliage);
    moss.position.set((i - 1) * .55, .74, (rnd() - .5) * .2);
    moss.scale.set(.32, .10, .24);
    g.add(moss);
  }
  eyes(g, Math.floor(w * 3), 1.4, .25, .75);
  addObs(g, seg, s, x, { hw: .95, hd: .48, yb: 0, yt: .88 });
}

function mkSpider(seg, s, x) {
  const rnd = runRandom.enemies;
  const cfg = typeof curCfg === 'function' ? curCfg() : null;
  const isFinale = cfg?.biome === 'act4_finale';
  const swamp = cfg?.id === 'act3_2_swamp_escape' && activeStoryChapterId === cfg.id && supportsRunnerPacing(cfg);
  const g = new THREE.Group(), sp = new THREE.Group(), w = weird(), ph = rnd() * 6, sc = 1 + w * .8, per = swamp ? 4 : 4 + Math.floor(w * 3);
  const bd = new THREE.Mesh(gSph, mSpider); bd.scale.set(.5, .4, .55);
  const ab = new THREE.Mesh(gSph, mSpider); ab.scale.set(.6, .55, .75); ab.position.set(0, .05, -.75); sp.add(bd, ab);
  for (const sd of [0, Math.PI]) for (let j = 0; j < per; j++) {
    const p = new THREE.Group(); p.rotation.y = sd + (j - (per - 1) / 2) * (1.9 / per); p.add(new THREE.Mesh(gLegS, mSpider)); sp.add(p);
  }
  for (let i = 0; i < 4 + Math.floor(w * 5); i++) {
    const e = new THREE.Mesh(gEye, mEye); e.position.set((rnd() - .5) * .5, .05 + rnd() * .25, .4); e.scale.setScalar(.7 + rnd() * .5); sp.add(e);
  }
  sp.scale.setScalar(sc); const th = new THREE.Mesh(gThread, mBone); g.add(sp, th);
  if (swamp) return addSwampSpider(g, seg, s, x, sp, th, bd, ab, sc);
  addObs(g, seg, s, x, {
    hw: .6 * sc, hd: .55, yb: 1, yt: 2,
    pacingBounds:{x,hw:.6*sc,yb:1.3-.4*sc,yt:2.5+.35*sc},
    upd(o, dt, ds) {
      const tt = t;
      let y;
      if (isFinale && ds < 28 && ds > -4) {
        // Sudden silk-line drop ambush right into player height in Finale.
        const drop = Math.min(1, Math.max(0, (28 - ds) / 14));
        y = 2.85 - drop * 1.48 + Math.sin(tt * 9 + ph) * .22;
        sp.rotation.x = .32 * drop;
      } else {
        y = 1.9 + Math.sin(tt * 3 + ph) * .6;
      }
      sp.position.y = y; th.position.y = y; th.scale.y = 9 - y; o.yb = y - .4 * sc; o.yt = y + .35 * sc;
    }
  });
}

function mkSnake(seg, s, tx) {
  const rnd = runRandom.enemies;
  const isFinale = typeof curCfg === 'function' && curCfg().biome === 'act4_finale';
  const g = new THREE.Group(), w = weird(), sd = rnd() < .5 ? -1 : 1, md = -sd, N = 9 + Math.floor(w * 7), sg = [], hx = md * (N - 1) / 2 * .3;
  for (let i = 0; i < N; i++) {
    const sp = new THREE.Mesh(gSph, mSnake); sp.scale.setScalar(i ? .22 - .1 * i / N : .3);
    sp.position.set(md * ((N - 1) / 2 - i) * .3, .22, 0); sp.userData.i = i; g.add(sp); sg.push(sp);
  }
  for (const e of [-.12, .12]) { const m = new THREE.Mesh(gEye, mEye); m.position.set(hx + md * .15, .38, e); g.add(m); }
  if (w > .4) {
    const h = new THREE.Mesh(gSph, mSnake); h.scale.setScalar(.3); h.position.set(-hx, .22, 0); g.add(h);
    const m = new THREE.Mesh(gEye, mEye); m.position.set(-hx - md * .15, .38, 0); g.add(m);
  }
  addObs(g, seg, s, sd * 5, {
    hw: N * .15 + .1, hd: .45, yb: 0, yt: .55,
    upd(o, dt, ds) {
      if (!o.go && ds < (isFinale ? 48 : 45)) {
        o.go = 1;
        const curLX = typeof getCurrentLaneX === 'function' ? getCurrentLaneX() : LANES[lane];
        o.tx = isFinale && runRandom.reactions() < .82 ? curLX : tx;
        o.vx = (o.tx - o.x) / Math.max(isFinale ? .34 : .6, (ds - (isFinale ? 3 : 0)) / Math.max(speed, isFinale ? 10 : 6));
      }
      const targetX = o.tx !== undefined ? o.tx : tx;
      if (o.go && Math.sign(targetX - o.x) === Math.sign(o.vx)) o.x += o.vx * dt;
      if (isFinale && o.go && ds < 22 && ds > 3 && o.s > 1.5) o.s = Math.max(1.5, o.s - 3.6 * dt);
      placeOnSeg(o.m, o.seg, o.s, o.x);
      const tt = t;
      for (const sp of sg) sp.position.z = Math.sin(tt * (isFinale ? 14 : 9) - sp.userData.i * .8) * (isFinale ? .24 : .18);
    }
  });
}

// If a download outlasts the opening wait (or fails), retain a readable
// threat. All apparitions share the same folded coat, limbs and mask.
let shadowCoat;
function encounterShadow(g,kind){
  if(!shadowCoat){
    const profile=[[.40,.58],[.32,.89],[.27,1.15],[.36,1.48],[.39,1.57],[.19,1.68],[.09,1.72]];
    shadowCoat=new THREE.LatheGeometry(profile.map(p=>new THREE.Vector2(...p)),18);
    const a=shadowCoat.attributes.position;
    for(let i=0;i<a.count;i++){
      const w=Math.atan2(a.getX(i),a.getZ(i)),k=1+.077*Math.sin(w*7);
      a.setXYZ(i,a.getX(i)*k,a.getY(i)+(i%profile.length?0:Math.sin(w*5)*.095),a.getZ(i)*k*.66);
    }
    shadowCoat.computeVertexNormals();protectTrackResources(shadowCoat);
  }
  const clinical=['doc','tentdoc','nurse','infirmier'].includes(kind);
  const coat=new THREE.Mesh(shadowCoat,kind==='bully'?mBully:kind==='infirmier'?mScrub:clinical?mCoat:mBlack);
  g.add(coat);
  const part=(parent,mat,x,y,z,w,h,d)=>{
    const m=new THREE.Mesh(gSph,mat);m.position.set(x,y,z);m.scale.set(w,h,d);parent.add(m);return m;
  };
  const head=new THREE.Group();head.position.set(0,1.83,.075);g.add(head);
  part(head,mBlack,0,0,0,.218,.286,.211);
  if(clinical)part(head,mBone,0,-.072,.139,.172,.141,.103);
  const legs=[],arms=[];
  for(const side of [-1,1]){
    part(head,mEye,.087*side,.035,.201,.037,.014,.024);
    const leg=new THREE.Group();leg.position.set(.159*side,.77,0);g.add(leg);legs.push(leg);
    part(leg,mBlack,0,-.34,0,.107,.397,.12);
    part(leg,mBlack,0,-.69,.065,.115,.088,.179);
    const arm=new THREE.Group();arm.position.set(side*.33,1.53,.015);
    arm.rotation.set(side<0?-.82:-1.18,0,.22*side);
    g.add(arm);arms.push(arm);
    part(arm,coat.material,0,-.30,0,.114,.39,.105);
    part(arm,mBlack,0,-.67,0,.082,.153,.089);
    if(kind==='monster'){
      const spur=new THREE.Mesh(gTent,mBlack);
      spur.position.set(side*.31,1.75,-.13);spur.scale.set(.21,.8,.21);
      spur.rotation.z=-side*.54;g.add(spur);
    }
  }
  if(clinical){
    part(arms[1],mMetal,0,-.81,.14,.025,.036,.33);
    part(g,mBlood,.073,1.42,.219,.088,.173,.028);
  }
  return {hd:head,armR:arms[1],legL:legs[0],legR:legs[1]};
}

// Madhouse & Courtyard Staff (uses monster_nurse, surgeon, and mad doctor GLBs)
function mkStaff(seg, s, tx, kind = 'doc') {
  const rnd = runRandom.enemies;
  const isFinale = typeof curCfg === 'function' && curCfg().biome === 'act4_finale';
  const isDoc = kind === 'doc' || kind === 'tentdoc', isTent = kind === 'tentdoc', isNurse = kind === 'nurse';
  const g = new THREE.Group();
  let docModel = isDoc
    ? pickAsset(['mad_doctor_v2', 'mad_doctor_v2', 'mad_doctor', 'mad_doctor_2', 'mad_doctor_heavy'])
    : isNurse
      ? cloneAsset('monster_nurse', 1.0)
      : cloneAsset('surgeon', 1.0, 'Walk');
  let hd = null, armR = null, legL = null, legR = null;
  if (docModel) {
    g.add(docModel);
  } else {
    ({hd,armR,legL,legR}=encounterShadow(g,kind));
  }
  const pending = docModel ? null : pendingEnemy(g,
    isDoc ? ['mad_doctor_v2','mad_doctor','mad_doctor_2','mad_doctor_heavy'] : [isNurse?'monster_nurse':'surgeon'],
    model=>{docModel=model;}, isNurse||isDoc ? null : 'Walk');
  const staffTents = [];
  if (isTent) {
    for (let i = 0; i < 4; i++) {
      const tm = new THREE.Mesh(gTent, mBlack); tm.scale.set(.25, .25, 1.6);
      tm.position.set((i - 1.5) * .22, 1.25, -.2); g.add(tm); staffTents.push(tm);
    }
  }
  const ph = rnd() * 6.28, lunge = isFinale || !isDoc || isTent, startX = lunge ? (rnd() < .5 ? -3.4 : 3.4) : tx;
  addObs(g, seg, s, startX, {
    pendingEnemy:pending,
    hw: isTent ? .7 : .55, hd: .55, yb: 0, yt: 2.15,
    upd(o, dt, ds) {
      const tt = t;
      if (o.frostTarget===undefined && lunge && !o.go && ds < (isFinale ? 42 : 38)) {
        o.go = 1;
        const curLX = typeof getCurrentLaneX === 'function' ? getCurrentLaneX() : LANES[lane];
        o.tx = isFinale && runRandom.reactions() < .85 ? curLX : tx;
        o.vx = (o.tx - o.x) / Math.max(isFinale ? .28 : .5, (ds - (isFinale ? 4 : 0)) / Math.max(speed, isFinale ? 10 : 6));
      }
      if (isFinale && o.go && !o.feint && ds < 16 && ds > 7.5 && runRandom.reactions() < .65) {
        o.feint = 1;
        o.tx = typeof getCurrentLaneX === 'function' ? getCurrentLaneX() : LANES[lane];
        o.vx = (o.tx - o.x) * 4.4;
      }
      const targetX = o.tx !== undefined ? o.tx : tx;
      if (o.go && Math.sign(targetX - o.x) === Math.sign(o.vx)) o.x += o.vx * dt;
      if (isFinale && o.go && ds < 26 && ds > 3.5 && o.s > 1.5) o.s = Math.max(1.5, o.s - 6.0 * dt);
      placeOnSeg(o.m, o.seg, o.s, o.x);
      if (docModel) {
        docModel.rotation.z = Math.sin(tt * (isFinale ? 17 : 12) + ph) * (isFinale ? .15 : .08);
        docModel.rotation.x = isFinale && o.go ? .24 : 0;
        docModel.position.y = Math.abs(Math.sin(tt * (isFinale ? 12 : 8) + ph)) * (isFinale ? .14 : .08);
      } else {
        hd.rotation.z = Math.sin(tt * (isNurse || isFinale ? 22 : 14) + ph) * (isNurse || isFinale ? .48 : .25);
        armR.rotation.x = -1.2 + Math.sin(tt * (isFinale ? 16 : 11) + ph) * (isFinale ? .75 : .55);
        legL.rotation.x = Math.sin(tt * (isFinale ? 15 : 10) + ph) * (isFinale ? .72 : .55);
        legR.rotation.x = -legL.rotation.x;
      }
      for (let i = 0; i < staffTents.length; i++) {
        staffTents[i].rotation.y = Math.sin(tt * (isFinale ? 7.5 : 4) + i * 1.4) * (isFinale ? .78 : .55);
        staffTents[i].rotation.x = Math.cos(tt * (isFinale ? 6.5 : 3.5) + i) * (isFinale ? .52 : .35);
      }
    }
  });
}

// Chapter 1 Obstacles: Crates/Dumpsters, Alley Barriers, Hanging Pipes, Lunging Bullies
function mkCrate(seg, s, x, low = false) {
  const g = new THREE.Group();
  if(seg.group?.getObjectByName?.('urban-contact-shadows')?.userData.g01Material)g.userData.g01Crate=true;
  const m = cloneAsset('urban_trashcan', 1.0);
  if (m) {
    g.add(m);
  } else {
    const box = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.35, 1.0), mScrub); box.position.y = .675;
    const lid = new THREE.Mesh(new THREE.BoxGeometry(1.58, .12, 1.06), mBlack); lid.position.y = 1.38;
    g.add(box, lid);
  }
  // Subtle crimson/amber danger edge on full-lane crates so dark boxes never vanish into shadow
  const rim = new THREE.Mesh(new THREE.BoxGeometry(1.56, .08, .12), low ? mRimLow : mRimBlock);
  rim.position.set(0, 1.34, .54);
  g.add(rim);
  if(low)g.scale.y=.72;
  addObs(g, seg, s, x, { hw: .8, hd: .52, yb: 0, yt: low?1.044:1.45 });
}

function mkFenceBar(seg, s, x) {
  const g = new THREE.Group();
  const m = pickAsset(['urban_barrier', 'urban_jersey'], 1.0);
  if (m) {
    g.add(m);
  } else {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(1.9, .75, .25), mBark); bar.position.y = .45;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.92, .16, .27), mAmber); stripe.position.y = .65;
    g.add(bar, stripe);
  }
  const topRim = new THREE.Mesh(new THREE.BoxGeometry(1.88, .07, .14), mRimLow);
  topRim.position.set(0, .86, .18);
  g.add(topRim);
  addObs(g, seg, s, x, { hw: .95, hd: .45, yb: 0, yt: .92 });
}

function mkChainHook(seg, s, x, swinging = false) {
  const rnd = runRandom.enemies;
  const isTwisted = curCfg().biome === 'twisted';
  // Pivot at ceiling (y = 6.5) so the rusted chain & torture hook swing naturally like a pendulum
  const root = new THREE.Group();
  const piv = new THREE.Group();
  piv.position.y = 6.5;
  const tipY = swinging ? 1.15 : 1.08;
  const armLen = 6.5 - tipY;
  const hook = typeof buildChainHookMesh === 'function'
    ? buildChainHookMesh(tipY, isTwisted || swinging || rnd() < .45)
    : new THREE.Group();
  hook.position.y = -6.5;
  // Subtle crimson lethal glint at hook tip to telegraph instant-kill hazard
  const lethalGlow = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 8, 6),
    new THREE.MeshBasicMaterial({ color: 0xe62838 })
  );
  lethalGlow.position.set(0, tipY - 6.35, 0);
  const lethalLight = new THREE.PointLight(0xd82030, 1.35, 5.2);
  lethalLight.position.set(0, tipY - 6.25, 0.2);
  piv.add(hook, lethalGlow, lethalLight);
  root.add(piv);
  const ph = rnd() * 6.28;
  const swingSpd = swinging ? (isTwisted ? 2.15 : 1.75) + rnd() * .35 : 2.1;
  const maxAng = swinging ? .54 : .085; // ~31 deg sweeps across all 3 lanes (-2.75m..+2.75m)
  const baseX = swinging ? 0 : x;
  // Chest/head height: dodge by timing the open lane as it swings, or sliding underneath!
  addObs(root, seg, s, baseX, {
    kind: 'chain_hook',
    hw: swinging ? .58 : .54,
    hd: .44,
    yb: .95,
    yt: 2.35,
    pacingBounds:{x:baseX,hw:(swinging?.58+Math.sin(maxAng)*armLen:.54),yb:.85,yt:3.4},
    upd: (o, dt) => {
      const ang = Math.sin(t * swingSpd + ph) * maxAng;
      piv.rotation.z = ang;
      if (swinging) {
        // Sync live collision hitbox with the exact arc of the swinging hook
        o.x = baseX + Math.sin(ang) * armLen;
        const curTipY = 6.5 - Math.cos(ang) * armLen;
        o.yb = Math.max(.85, curTipY - .22);
        o.yt = curTipY + 1.15;
      } else {
        piv.rotation.y = Math.sin(t * 1.15 + ph) * .45;
      }
    }
  });
}

function mkClothesline(seg, s) {
  const halfW = ((LANE_WALK_WIDTH[(seg && seg.lanes) || 3] || 8) * .5) - .1;
  const g = new THREE.Group();
  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(.14, .14, halfW * 2 + .4, 6), mMetal);
  pipe.rotation.z = Math.PI / 2; pipe.position.y = 1.65; g.add(pipe);
  const underRim = new THREE.Mesh(new THREE.BoxGeometry(halfW * 2, .07, .12), mRimHigh);
  underRim.position.set(0, 1.48, .16);
  g.add(underRim);
  for (const sx of [-halfW, halfW]) {
    const p = new THREE.Mesh(gObsPost, mMetal); p.position.set(sx, 1.4, 0); g.add(p);
  }
  addObs(g, seg, s, 0, { hw: halfW + .3, hd: .4, yb: 1.35, yt: 2.15 });
}

function fireWeapon() {
  const rnd = runRandom.weapon;
  if (state !== 'play' || !curCfg().hasWeapon || weaponCooldown > 0) return false;
  recordRunAction('shoot');
  weaponCooldown = .42 + rnd() * .14;
  weaponRecoil = 1.0;
  muzzleT = .075;
  muzzleFlash.visible = true;
  muzzleFlash.rotation.z = rnd() * 6.28;
  muzzleL.intensity = 6.5;
  shake = Math.max(shake, .28);
  if (typeof playGunshot === 'function') playGunshot();

  // Compute muzzle world position & forward aim along current lane
  const muzzlePos = new THREE.Vector3();
  muzzleFlash.getWorldPosition(muzzlePos);
  const fVec = fwdVec(curYaw), rVec = rightVec(curYaw);
  let targetBully = null, bestDs = 24;
  for (let i = 0; i < obs.length; i++) {
    const o = obs[i];
    if (o.kind !== 'bully' || o.downed || o.hit) continue;
    const ds = segDistFromPlayer(o.seg, o.s);
    if (ds > 1.2 && ds < bestDs && Math.abs(o.x - px) < 1.55) {
      bestDs = ds;
      targetBully = o;
    }
  }

  // Inexperienced teen: ~38% of shots miss wide due to trembling hands & recoil!
  const missed = rnd() < .38;
  let endPos;
  if (targetBully && !missed) {
    endPos = targetBully.m.position.clone().add(new THREE.Vector3((rnd() - .5) * .22, 1.15 + (rnd() - .5) * .25, 0));
  } else {
    const missSide = (rnd() < .5 ? -1 : 1) * (1.15 + rnd() * 1.6);
    const missUp = (rnd() - .25) * 1.5;
    const distAim = targetBully ? bestDs : 22;
    endPos = muzzlePos.clone()
      .addScaledVector(fVec, distAim)
      .addScaledVector(rVec, missSide)
      .add(new THREE.Vector3(0, missUp, 0));
  }

  // Brief bright tracer streak from rifle barrel
  const tGeo = new THREE.BufferGeometry().setFromPoints([muzzlePos, endPos]);
  const tLine = new THREE.Line(tGeo, new THREE.LineBasicMaterial({
    color: (targetBully && !missed) ? 0xffe49c : 0xffb870,
    transparent: true,
    opacity: .9
  }));
  scene.add(tLine);
  bulletTracers.push({ line: tLine, life: .09 });

  if (targetBully && !missed) {
    targetBully.hit = true;
    targetBully.downed = true;
    targetBully.downT = 0;
    dread = Math.max(.08, dread - .06);
  }
  return true;
}

function resetWeaponRun() {
  for (const { line } of bulletTracers) {
    scene.remove(line);
    line.geometry.dispose();
    line.material.dispose();
  }
  bulletTracers.length = 0;
  weaponCooldown = weaponRecoil = muzzleT = 0;
  muzzleFlash.visible = false;
  muzzleL.intensity = 0;
}

function updateWeapon(dt) {
  weaponCooldown = Math.max(0, weaponCooldown - dt);
  weaponRecoil = Math.max(0, weaponRecoil - dt * 6.5);
  if (muzzleT > 0) {
    muzzleT = Math.max(0, muzzleT - dt);
    muzzleL.intensity = (muzzleT / .075) * 6.5;
    if (muzzleT <= 0) { muzzleFlash.visible = false; muzzleL.intensity = 0; }
  }
  // Fallback weapon transform when in first-person or before rig loads
  if (weaponGroup.visible && (FP || !activePlayerModel)) {
    weaponGroup.position.set(.34, 1.24 + weaponRecoil * .04, -.38 + weaponRecoil * .14);
    weaponGroup.rotation.set(weaponRecoil * .22, 0, 0);
  }
  // Fade & clean up bullet tracers
  for (let i = bulletTracers.length - 1; i >= 0; i--) {
    const bt = bulletTracers[i];
    bt.life -= dt;
    if (bt.life <= 0) {
      scene.remove(bt.line);
      bt.line.geometry.dispose();
      bt.line.material.dispose();
      bulletTracers.splice(i, 1);
    } else {
      bt.line.material.opacity = bt.life / .09;
    }
  }
  // Reactive auto-shot when running straight toward a bully in Chapter 2 (may miss, forcing a dodge or follow-up!)
  if (state === 'play' && curCfg().hasWeapon && weaponCooldown <= 0) {
    for (let i = 0; i < obs.length; i++) {
      const o = obs[i];
      if (o.kind !== 'bully' || o.downed || o.hit) continue;
      const ds = segDistFromPlayer(o.seg, o.s);
      if (ds > 5.0 && ds < 17.5 && Math.abs(o.x - px) < 1.25) {
        fireWeapon();
        break;
      }
    }
  }
}

function mkBully(seg, s, tx, forceClassic = false) {
  const rnd = runRandom.enemies;
  // ~42% chance to spawn the more aggressive Malachai bully (jump-in + punch attack), keeping classic delinquent_teen too
  if (!forceClassic && typeof ASSETS !== 'undefined' && ASSETS.bully_malachai && rnd() < 0.42) {
    mkMalachaiBully(seg, s, tx);
    return;
  }
  const g = new THREE.Group();
  let teenModel = cloneAsset('delinquent_teen', 1.0);
  let legL = null, legR = null;
  if (teenModel) {
    g.add(teenModel);
  } else {
    ({legL,legR}=encounterShadow(g,'bully'));
  }
  const ph = rnd() * 6.28, startX = rnd() < .5 ? -3.8 : 3.8;
  addObs(g, seg, s, startX, {
    pendingEnemy:teenModel?null:pendingEnemy(g,['delinquent_teen'],model=>{teenModel=model;}),
    kind: 'bully', hw: .6, hd: .55, yb: 0, yt: 2.05,
    upd(o, dt, ds) {
      if (o.downed) {
        const stepDt = Math.min(0.05, dt || 0.016);
        o.downT = (o.downT || 0) + stepDt;
        if ((o.y || 0) > 0 || (o.vy || 0) > 0) {
          o.vy = (o.vy || 0) - 24 * stepDt;
          o.y = Math.max(0, (o.y || 0) + o.vy * stepDt);
          if (o.y <= 0) o.vy = 0;
        }
        placeOnSeg(o.m, o.seg, o.s, o.x);
        o.m.rotation.x = -Math.min(Math.PI / 2, o.downT * 8.5);
        o.m.position.y += (o.y || 0) + .12;
        return;
      }
      const tt = t;
      const aggr = !!curCfg().hasWeapon;
      if (o.frostTarget===undefined && !o.go && ds < (aggr ? 32 : 28)) {
        o.go = 1;
        if (typeof playBullyTauntSfx === 'function') playBullyTauntSfx();
        const aimX = aggr ? px : tx;
        o.vx = (aimX - o.x) / Math.max(.22, (ds - 2) / Math.max(speed, 8));
        o.vy = 6.2;
        o.y = 0;
      }
      if (o.go) {
        if (aggr && ds > 7.2) {
          // Aggressive bullies in Chapter 2 charge forward and track the player's lane until 7.2 m away!
          const diff = px - o.x;
          if (Math.abs(diff) > .18) o.x += Math.sign(diff) * Math.min(Math.abs(diff), 4.6 * dt);
          o.s = Math.max(1.5, o.s - dt * 3.8);
        } else if (aggr && ds > -1.0) {
          o.s = Math.max(1.0, o.s - dt * 4.5);
        } else if (Math.sign(tx - o.x) === Math.sign(o.vx)) {
          o.x += o.vx * dt;
        }
        o.vy -= 19 * dt;
        o.y = Math.max(0, o.y + o.vy * dt);
        if (o.y <= 0) o.vy = 0;
      }
      placeOnSeg(o.m, o.seg, o.s, o.x);
      o.m.position.y += o.y || 0;
      if (teenModel) {
        teenModel.rotation.z = Math.sin(tt * 14 + ph) * .12;
      } else {
        legL.rotation.x = Math.sin(tt * 14 + ph) * .65;
        legR.rotation.x = -Math.sin(tt * 14 + ph) * .65;
      }
    }
  });
}

// Aggressive bully variant (Malachai): leaps into the player's path (Jump clip), punches (Punch clip), collapses when shot (Dying clip)
function mkMalachaiBully(seg, s, tx) {
  const rnd = runRandom.enemies;
  const g = new THREE.Group();
  const model = cloneAsset('bully_malachai', 1.0, 'Jump') || cloneAsset('delinquent_teen', 1.0);
  let actJump = null, actPunch = null, actDying = null;
  if (model) {
    g.add(model);
    const anims = typeof ASSET_ANIMS !== 'undefined' ? ASSET_ANIMS.bully_malachai : null;
    const mixer = model.userData && model.userData.mixer;
    if (mixer && anims && anims.length) {
      const cJump = THREE.AnimationClip.findByName(anims, 'Jump') || anims[0];
      const cPunch = THREE.AnimationClip.findByName(anims, 'Punch') || anims[1] || anims[0];
      const cDying = THREE.AnimationClip.findByName(anims, 'Dying') || null;
      mixer.stopAllAction();
      actJump = mixer.clipAction(cJump);
      actJump.setLoop(THREE.LoopOnce, 1);
      actJump.clampWhenFinished = true;
      actPunch = mixer.clipAction(cPunch);
      actPunch.setLoop(THREE.LoopRepeat, Infinity);
      actPunch.timeScale = 1.25;
      if (cDying) {
        actDying = mixer.clipAction(cDying);
        actDying.setLoop(THREE.LoopOnce, 1);
        actDying.clampWhenFinished = true;
        actDying.timeScale = 1.2;
      }
      // Hold coiled ready pose on first frame of Jump until leaping
      actJump.reset().play();
      mixer.timeScale = 0.01;
    }
  } else {
    const tr = new THREE.Mesh(new THREE.BoxGeometry(.72, 1.05, .4), mBully); tr.position.y = 1.2;
    const hd = new THREE.Mesh(new THREE.SphereGeometry(.22, 8, 6), mBlack); hd.position.y = 1.9;
    g.add(tr, hd);
  }
  const startX = rnd() < .5 ? -3.9 : 3.9;
  addObs(g, seg, s, startX, {
    kind: 'bully', variant: 'malachai', hw: .66, hd: .62, yb: 0, yt: 2.25,
    phase: 'wait', lockedX: tx, y: 0, vy: 0, dyingStarted: false,
    upd(o, dt, ds) {
      const stepDt = Math.min(0.05, dt || 0.016);
      const mixer = model && model.userData && model.userData.mixer;
      if (o.downed) {
        o.downT = (o.downT || 0) + stepDt;
        // Always apply gravity if shot mid-jump so the body drops cleanly onto the ground (never floats)
        if (o.y > 0 || o.vy > 0) {
          o.vy -= 26.0 * stepDt;
          o.y = Math.max(0, o.y + o.vy * stepDt);
          if (o.y <= 0) o.vy = 0;
        }
        placeOnSeg(o.m, o.seg, o.s, o.x);
        if (mixer && actDying) {
          if (!o.dyingStarted) {
            o.dyingStarted = true;
            mixer.stopAllAction();
            mixer.timeScale = 1.0;
            actDying.reset().play();
          }
          o.m.rotation.x = 0;
          o.m.position.y += o.y;
        } else {
          if (mixer) mixer.timeScale = 0;
          o.m.rotation.x = -Math.min(Math.PI / 2, o.downT * 8.5);
          o.m.position.y += o.y + .12;
        }
        return;
      }
      const triggerDist = curCfg().hasWeapon ? 31 : 27;

      if (o.phase === 'wait' && ds < triggerDist && ds > 3) {
        // Leap aggressively in front of the player's current lane
        o.phase = 'jump';
        if (typeof playBullyTauntSfx === 'function') playBullyTauntSfx();
        o.lockedX = Math.max(-3.0, Math.min(3.0, px));
        o.vy = 7.4;
        o.y = 0.05;
        if (mixer && actJump) {
          mixer.timeScale = 1.15;
          actJump.reset().play();
        }
      } else if (o.phase === 'jump') {
        // Track player slightly during early leap, lock before landing for a fair dodge window
        if (ds > 9.5) {
          o.lockedX += (Math.max(-3.0, Math.min(3.0, px)) - o.lockedX) * Math.min(1, stepDt * 3.5);
        }
        o.x += (o.lockedX - o.x) * Math.min(1, stepDt * 6.2);
        o.s = Math.max(1.2, o.s - stepDt * 2.8);
        o.vy -= 21.0 * stepDt;
        o.y = Math.max(0, o.y + o.vy * stepDt);
        if (o.y <= 0) {
          o.y = 0;
          o.vy = 0;
          o.phase = 'punch';
          if (mixer && actPunch) {
            mixer.timeScale = 1.25;
            actPunch.reset().play();
            if (actJump) actPunch.crossFadeFrom(actJump, 0.14, true);
          }
        }
      } else if (o.phase === 'punch') {
        // Press forward throwing punches in front of the player
        if (ds > -1.0) o.s = Math.max(1.0, o.s - stepDt * 3.2);
        if (ds > 5.5) {
          const diff = px - o.x;
          if (Math.abs(diff) > 0.25) o.x += Math.sign(diff) * Math.min(Math.abs(diff), 2.4 * stepDt);
        }
      }

      placeOnSeg(o.m, o.seg, o.s, o.x);
      o.m.position.y += o.y;
    }
  });
}

// Fast, unpredictable reflex-dodge scenario monster (monstro_lowpoly.glb)
function mkMonster(seg, s, tx) {
  const rnd = runRandom.enemies;
  const isFinale = typeof curCfg === 'function' && curCfg().biome === 'act4_finale';
  const g = new THREE.Group();
  let monModel = cloneAsset('monster_stalker', 1.0);
  if (monModel) {
    g.add(monModel);
  } else {
    encounterShadow(g,'monster');
    eyes(g, 3, .6, 1.3, 1.7);
  }
  const ph = rnd() * 6.28, startX = rnd() < .5 ? -4.0 : 4.0;
  addObs(g, seg, s, startX, {
    pendingEnemy:monModel?null:pendingEnemy(g,['monster_stalker'],model=>{monModel=model;}),
    hw: .68, hd: .58, yb: 0, yt: 2.2,
    upd(o, dt, ds) {
      const tt = t;
      if (o.frostTarget===undefined && !o.go && ds < (isFinale ? 35 : 27)) {
        o.go = 1;
        // Targets player's current lane unpredictably for reflex dodge
        const curLX = typeof getCurrentLaneX === 'function' ? getCurrentLaneX() : LANES[lane];
        o.tx = runRandom.reactions() < (isFinale ? .92 : .7) ? curLX : tx;
        o.vx = (o.tx - o.x) / Math.max(isFinale ? .18 : .20, (ds - (isFinale ? 4.5 : 3)) / Math.max(speed, 10));
        o.vy = isFinale ? 8.4 : 6.8;
        o.y = 0;
      }
      if (o.go) {
        // Sudden unpredictable feint/correction mid-attack (stops before ds < 7.5 so late dodge stays fair)
        if (!o.feint && ds < (isFinale ? 17 : 12) && (!isFinale || ds > 7.5) && runRandom.reactions() < (isFinale ? .78 : .35)) {
          o.feint = 1;
          o.tx = typeof getCurrentLaneX === 'function' ? getCurrentLaneX() : LANES[lane];
          o.vx = (o.tx - o.x) * (isFinale ? 5.2 : 4.2);
          if (isFinale && o.y <= .05) o.vy = 5.4;
        }
        if (Math.sign(o.tx - o.x) === Math.sign(o.vx)) o.x += o.vx * dt;
        if (isFinale && ds > 3.5 && o.s > 1.5) o.s = Math.max(1.5, o.s - 7.5 * dt);
        o.vy -= 22 * dt;
        o.y = Math.max(0, o.y + o.vy * dt);
        if (o.y <= 0) o.vy = 0;
      }
      placeOnSeg(o.m, o.seg, o.s, o.x);
      o.m.position.y += o.y || 0;
      if (monModel) {
        monModel.rotation.z = Math.sin(tt * (isFinale ? 28 : 20) + ph) * (isFinale ? .24 : .18);
        monModel.rotation.x = isFinale && o.go ? .30 : 0;
      }
    }
  });
}

function ghoulActorOptions(attackSkill = 'feipu') {
  const isSlash = attackSkill === 'skill2';
  return {
    role: 'enemy',
    inPlaceXZ: true,
    clipMap: {
      run: ['leopard_run_fight_forward'],
      pursue: ['leopard_run_fight_forward'],
      capture: isSlash
        ? ['leopard_skill2', 'leopard_skill_feipu']
        : ['leopard_skill_feipu', 'leopard_skill2']
    }
  };
}

// Feral quadruped/crouched ghoul (ghoul-animado_512.glb) with chase run and lunge/slash attack clips
function mkGhoul(seg, s, tx) {
  const rnd = runRandom.enemies;
  const cfg = typeof curCfg === 'function' ? curCfg() : {};
  const isFinale = cfg.biome === 'act4_finale';
  const resolved = typeof resolveBiome === 'function' ? resolveBiome(cfg.biome, seg.trackStart ?? nextSegDist) : (cfg.biome || '');
  const indoor = resolved === 'ward' || resolved === 'twisted';
  const skill = rnd() < .62 ? 'feipu' : 'skill2';
  const opts = ghoulActorOptions(skill);
  const g = new THREE.Group();
  let ghoulModel = cloneAsset('monster_ghoul', 1.0, null, opts);
  const primeGhoulModel = model => {
    const ctrl = model && model.userData && model.userData.actorAnimation;
    if (ctrl) ctrl.update(0, 'pursue', 0, { fade: .01, timeScale: .85 });
  };
  if (ghoulModel) {
    g.add(ghoulModel);
    primeGhoulModel(ghoulModel);
  } else {
    encounterShadow(g, 'monster');
    eyes(g, 2, .45, 1.05, 1.25);
  }
  const startX = (rnd() < .5 ? -1 : 1) * (indoor ? 3.2 : 3.8);
  const attackDist = skill === 'skill2' ? (isFinale ? 26 : 21) : (isFinale ? 23 : 18);
  const chargeDist = isFinale ? 38 : 30;
  addObs(g, seg, s, startX, {
    kind: 'ghoul',
    attackSkill: skill,
    phase: 'stalk',
    yaw: Math.sign(tx - startX) * .38,
    pendingEnemy: ghoulModel ? null : pendingEnemy(g, ['monster_ghoul'], model => {
      ghoulModel = model;
      primeGhoulModel(model);
    }, null, opts),
    hw: .66, hd: .60, yb: 0, yt: 1.95,
    upd(o, dt, ds) {
      const reduced = typeof reduceMotion !== 'undefined' && reduceMotion;
      const curSpd = typeof speed !== 'undefined' ? speed : 14;
      if (o.frostTarget === undefined && !o.go && ds < chargeDist) {
        o.go = 1;
        o.phase = 'charge';
        const curLX = typeof getCurrentLaneX === 'function' ? getCurrentLaneX() : LANES[lane];
        o.tx = runRandom.reactions() < (isFinale ? .88 : .68) ? curLX : tx;
        const lead = Math.max(isFinale ? .24 : .32, (ds - (isFinale ? 9 : 8)) / Math.max(curSpd, 10));
        o.vx = (o.tx - o.x) / lead;
      }
      if (o.go && !o.attacking) {
        const rem = o.tx - o.x;
        if (Math.abs(rem) > .02 && Math.sign(rem) === Math.sign(o.vx)) {
          const step = o.vx * dt;
          o.x = Math.abs(step) >= Math.abs(rem) ? o.tx : o.x + step;
        } else {
          o.x = o.tx;
          o.vx = 0;
        }
        if (isFinale && ds > 8 && o.s > 2) o.s = Math.max(2, o.s - 5.2 * dt);
        if (ds < attackDist && ds > 2.5) {
          o.attacking = 1;
          o.phase = 'attack';
        }
      } else if (o.attacking) {
        const rem = o.tx - o.x;
        if (Math.abs(rem) > .02) {
          o.x += Math.sign(rem) * Math.min(Math.abs(rem), 14 * dt);
        }
        if (ds < -1.5) o.phase = 'recover';
      }
      placeOnSeg(o.m, o.seg, o.s, o.x);
      let targetYaw = 0;
      if (!o.go) targetYaw = Math.sign(tx - o.x) * .38;
      else if (!o.attacking && Math.abs(o.tx - o.x) > .12) {
        targetYaw = Math.max(-.55, Math.min(.55, Math.atan2(o.vx, Math.max(10, curSpd * .6))));
      }
      const damp = typeof actorDampFactor === 'function' ? actorDampFactor(12, dt) : Math.min(1, dt * 12);
      o.yaw = o.yaw + (targetYaw - o.yaw) * (reduced ? damp * .6 : damp);
      if (ghoulModel) {
        ghoulModel.rotation.y = o.yaw;
        const ctrl = ghoulModel.userData && ghoulModel.userData.actorAnimation;
        if (ctrl) {
          if (o.attacking) {
            ctrl.update(dt, 'capture', curSpd, {
              fade: .08,
              startTime: skill === 'skill2' ? .72 : 0,
              timeScale: (reduced ? .75 : 1) * (skill === 'skill2' ? 1.35 : 1.15)
            });
          } else {
            ctrl.update(dt, 'pursue', curSpd, {
              fade: .12,
              timeScale: (reduced ? .7 : 1) * (o.go ? (isFinale ? 1.55 : 1.35) : .85)
            });
          }
        }
      }
    }
  });
}

function mkCar(seg, s, x) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.85, .85, 3.2), mStone); body.position.y = .62;
  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.55, .62, 1.65), mBlack); cab.position.set(0, 1.32, -.15);
  g.add(body, cab);
  const car=emergencyVehicle('vehicle_sedan',g,[1.85,1.65,3.2]);
  addObs(car, seg, s, x, { hw: .95, hd: 1.5, yb: 0, yt: 1.65 });
}

function mkCloud(seg, s, x) {
  const g = new THREE.Group();
  if(curCfg().biome==='dream_cracks'&&cracksStory())cracksHazard(g,'cart',seg,s);
  else for (let i = 0; i < 3; i++) {
    const c = new THREE.Mesh(gSph, mBone);
    c.position.set((i - 1) * .45, .42, 0);
    c.scale.set(.62, .45, .55);
    g.add(c);
  }
  addObs(g, seg, s, x, { hw: .95, hd: .55, yb: 0, yt: .88 });
}

function mkDreamArch(seg, s) {
  const g = new THREE.Group();
  if(curCfg().biome==='dream_cracks'&&cracksStory())cracksHazard(g,'lamp',seg,s);
  else {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(8.0, .45, .45), mSig); bar.position.y = 1.65;
    g.add(bar);
    for (const sx of [-3.9, 3.9]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(.4, 2.8, .4), mBone); p.position.set(sx, 1.4, 0); g.add(p);
    }
  }
  addObs(g, seg, s, 0, { hw: 4.2, hd: .45, yb: 1.35, yt: 2.15 });
}

// Aerial Cloud-Flight Obstacles with Asylum/Heaven-Hell Meaning (Act II.3 Cloud Walk)
const _mAsylumGlass = new THREE.MeshStandardMaterial({ color: 0xb8c8cc, emissive: 0x1a2628, roughness: .4, transparent: true, opacity: .78 });
const _mAsylumIron = new THREE.MeshStandardMaterial({ color: 0x3b3e44, roughness: .72, metalness: .45, flatShading: true });
const _mMedSyringe = new THREE.MeshStandardMaterial({ color: 0x9cf0c8, emissive: 0x1a4834, roughness: .35, transparent: true, opacity: .82 });
const _mMedPillA = new THREE.MeshStandardMaterial({ color: 0xd64545, emissive: 0x2a0808, roughness: .5 });
const _mMedPillB = new THREE.MeshStandardMaterial({ color: 0xf0ece0, roughness: .5 });
const _mBrassBell = new THREE.MeshStandardMaterial({ color: 0xb89642, emissive: 0x261c08, roughness: .45, metalness: .6, flatShading: true });
const _mOrderlySkin = new THREE.MeshStandardMaterial({ color: 0x9e8c82, emissive: 0x1a100e, roughness: .88, flatShading: true });
const _mOrderlySleeve = new THREE.MeshStandardMaterial({ color: 0xd4d8d4, emissive: 0x141816, roughness: .9, flatShading: true });
const _mStrapCloth = new THREE.MeshStandardMaterial({ color: 0xd2cab6, emissive: 0x181410, roughness: .92, flatShading: true });

// 1) Celestial gate that morphs into a barred asylum door as heavenHell rises; opens/closes to a bell rhythm in Hell
function mkCelestialGate(seg, s, x, y) {
  const rnd = runRandom.enemies;
  const g = new THREE.Group();
  const sp = typeof getFlightSprites === 'function' ? getFlightSprites() : null;
  if (sp && sp.gate && typeof curCfg === 'function' && curCfg().flight) {
    const seal = flightArtEnabled();
    const gMat = seal ? null : new THREE.MeshBasicMaterial({ map: sp.gate, transparent: true, alphaTest: 0.08, side: THREE.DoubleSide, fog: true });
    const card = seal ? flightSeal() : new THREE.Mesh(new THREE.PlaneGeometry(4.4, 3.6), gMat);
    card.position.y = y;
    g.add(card);
    const ph = rnd() * 6.28;
    addObs(g, seg, s, x, {
      kind: 'celestial_gate', hw: 1.95, hd: .50, yb: y - 1.25, yt: y + 1.25, lastBell: 0,
      upd(o, dt, ds) {
        const h = typeof heavenHell !== 'undefined' ? heavenHell : 0;
        const tt = t;
        // Tint from warm ivory/gold in Paradise to ominous crimson-gray in Hell
        if (gMat) gMat.color.setRGB(lerp(1.0, 0.72, h), lerp(0.98, 0.36, h), lerp(0.94, 0.34, h));
        if (h > 0.55) {
          const cyc = 0.5 + 0.5 * Math.sin(tt * 2.4 + ph);
          card.scale.x = lerp(1.0, 0.55, cyc);
          o.hw = cyc > 0.65 ? 0.55 : 1.95;
          if (seal) card.scale.x = o.hw / 1.95;
          if (cyc < 0.08 && ds > 2 && ds < 26 && tt - o.lastBell > 1.8) {
            o.lastBell = tt;
            if (typeof playFlightObsSfx === 'function') playFlightObsSfx('bell');
          }
        } else {
          card.scale.x = 1.0;
          o.hw = 1.95;
        }
      }
    });
    return;
  }
  for (const sx of [-1.8, 1.8]) {
    const pil = new THREE.Mesh(new THREE.BoxGeometry(.48, 2.7, .48), mBone); pil.position.set(sx, y, 0);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(.3, 7, 5), mSig); cap.position.set(sx, y + 1.45, 0);
    g.add(pil, cap);
  }
  const top = new THREE.Mesh(new THREE.BoxGeometry(4.2, .45, .52), mSig); top.position.set(0, y + 1.25, 0);
  const bot = new THREE.Mesh(new THREE.BoxGeometry(4.2, .35, .52), mStone); bot.position.set(0, y - 1.25, 0);
  // Two sliding barred door leaves (open gently in Paradise, slam shut/open in bell rhythm in Hell)
  const leafL = new THREE.Group(); leafL.position.set(-1.55, y, 0);
  const leafR = new THREE.Group(); leafR.position.set(1.55, y, 0);
  for (let i = 0; i < 3; i++) {
    const bL = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, 2.35, 5), _mAsylumIron);
    bL.position.set(.25 + i * .52, 0, 0); leafL.add(bL);
    const bR = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, 2.35, 5), _mAsylumIron);
    bR.position.set(-.25 - i * .52, 0, 0); leafR.add(bR);
  }
  const barH1 = new THREE.Mesh(new THREE.BoxGeometry(1.55, .1, .08), _mAsylumIron); barH1.position.set(.75, 0, 0); leafL.add(barH1);
  const barH2 = new THREE.Mesh(new THREE.BoxGeometry(1.55, .1, .08), _mAsylumIron); barH2.position.set(-.75, 0, 0); leafR.add(barH2);
  g.add(top, bot, leafL, leafR);
  const ph = rnd() * 6.28;
  addObs(g, seg, s, x, {
    kind: 'celestial_gate', hw: 1.95, hd: .50, yb: y - 1.25, yt: y + 1.25, lastBell: 0,
    upd(o, dt, ds) {
      const h = typeof heavenHell !== 'undefined' ? heavenHell : 0;
      const tt = t;
      if (h > 0.55) {
        const cyc = 0.5 + 0.5 * Math.sin(tt * 2.4 + ph);
        leafL.rotation.y = cyc * 1.15;
        leafR.rotation.y = -cyc * 1.15;
        // Door leaves open wide enough to fly through when cyc > 0.65
        o.hw = cyc > 0.65 ? 0.55 : 1.95;
        if (cyc < 0.08 && ds > 2 && ds < 26 && tt - o.lastBell > 1.8) {
          o.lastBell = tt;
          if (typeof playFlightObsSfx === 'function') playFlightObsSfx('bell');
        }
      } else {
        const shut = Math.min(1, h / 0.55);
        leafL.rotation.y = (1 - shut) * 1.1;
        leafR.rotation.y = -(1 - shut) * 1.1;
        o.hw = 2.0;
      }
    }
  });
}

// 2) Floating psychiatric ward wall with barred frosted-glass window and watching eyes/silhouettes behind
function mkSkyWall(seg, s, x, y) {
  if (flightArtEnabled()) {
    const cell = flightCell();
    cell.position.y = y;
    addObs(cell, seg, s, x, { hw: 2.0, hd: .50, yb: y - 1.25, yt: y + 1.25 });
    return;
  }
  const g = new THREE.Group();
  const wall = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.6, .65), mStone); wall.position.y = y;
  const trimT = new THREE.Mesh(new THREE.BoxGeometry(4.4, .22, .78), mBone); trimT.position.y = y + 1.3;
  const trimB = new THREE.Mesh(new THREE.BoxGeometry(4.4, .22, .78), mBone); trimB.position.y = y - 1.3;
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.25), _mAsylumGlass);
  glass.position.set(0, y + .15, .35);
  // Dark silhouette + watching eyes behind frosted glass
  const sil = new THREE.Mesh(new THREE.SphereGeometry(.26, 7, 5), mBlack);
  sil.scale.set(1.0, 1.35, .3); sil.position.set(0, y + .12, .33);
  const eyeL = new THREE.Mesh(gEye, mEye); eyeL.position.set(-.09, y + .22, .36); eyeL.scale.setScalar(.85);
  const eyeR = new THREE.Mesh(gEye, mEye); eyeR.position.set(.09, y + .22, .36); eyeR.scale.setScalar(.85);
  g.add(wall, trimT, trimB, glass, sil, eyeL, eyeR);
  for (let bx = -.75; bx <= .76; bx += .38) {
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(.032, .032, 1.3, 5), _mAsylumIron);
    bar.position.set(bx, y + .15, .38); g.add(bar);
  }
  addObs(g, seg, s, x, { hw: 2.0, hd: .50, yb: y - 1.25, yt: y + 1.25 });
}

// 3) Slowly rotating floating hospital bed with loose sheets & dangling restraint straps
function mkFloatingBed(seg, s, x, y) {
  const rnd = runRandom.enemies;
  const g = new THREE.Group();
  const frame = new THREE.Mesh(new THREE.BoxGeometry(2.6, .18, 1.35), _mAsylumIron);
  const matt = new THREE.Mesh(new THREE.BoxGeometry(2.45, .28, 1.22), mBone); matt.position.y = .22;
  const head = new THREE.Mesh(new THREE.BoxGeometry(.14, 1.15, 1.35), _mAsylumIron); head.position.set(-1.26, .5, 0);
  const foot = new THREE.Mesh(new THREE.BoxGeometry(.14, .85, 1.35), _mAsylumIron); foot.position.set(1.26, .35, 0);
  const straps = [];
  for (const sx of [-.65, .55]) {
    const st = new THREE.Mesh(new THREE.BoxGeometry(.14, 1.1, .05), _mStrapCloth);
    st.position.set(sx, -.55, .64);
    g.add(st); straps.push(st);
  }
  const sheet = new THREE.Mesh(new THREE.BoxGeometry(1.5, .85, .06), _mStrapCloth);
  sheet.position.set(.2, -.35, -.64);
  g.add(frame, matt, head, foot, sheet);
  if (flightArtEnabled()) flightBedTrim(g);
  g.position.y = y;
  const ph = rnd() * 6.28;
  addObs(g, seg, s, x, {
    kind: 'floating_bed', hw: 1.35, hd: .75, yb: y - .35, yt: y + .80,
    upd(o, dt) {
      const tt = t;
      o.m.rotation.z = Math.sin(tt * 0.75 + ph) * 0.28;
      o.m.rotation.x = Math.cos(tt * 0.62 + ph) * 0.22;
      for (let i = 0; i < straps.length; i++) straps[i].rotation.x = Math.sin(tt * 3.8 + ph + i) * 0.35;
    }
  });
}

// 4) Chains & straitjacket straps crossing the flight corridor horizontally or vertically
function mkStraitStrap(seg, s, x, y, vertical = false) {
  const g = new THREE.Group();
  const len = vertical ? 4.4 : 6.4;
  if (flightArtEnabled()) {
    g.add(flightRestraint(vertical));
  } else {
    const strap = new THREE.Mesh(
      vertical ? new THREE.BoxGeometry(.36, len, .14) : new THREE.BoxGeometry(len, .36, .14),
      _mStrapCloth
    );
    const chain = new THREE.Mesh(
      vertical ? new THREE.CylinderGeometry(.065, .065, len, 6) : new THREE.CylinderGeometry(.065, .065, len, 6),
      _mAsylumIron
    );
    if (!vertical) chain.rotation.z = Math.PI / 2;
    chain.position.z = .12;
    g.add(strap, chain);
    for (const k of [-1.2, 0, 1.2]) {
      const buckle = new THREE.Mesh(new THREE.BoxGeometry(.44, .44, .22), _mAsylumIron);
      if (vertical) buckle.position.y = k; else buckle.position.x = k;
      g.add(buckle);
    }
  }
  g.position.y = y;
  addObs(g, seg, s, x, {
    kind: 'strait_strap',
    hw: vertical ? .32 : 3.1,
    hd: .40,
    yb: vertical ? y - 2.1 : y - .24,
    yt: vertical ? y + 2.1 : y + .24,
    warned: false,
    upd(o, dt, ds) {
      if (!o.warned && ds > 2 && ds < 16) {
        o.warned = true;
        if (typeof playFlightObsSfx === 'function') playFlightObsSfx('chain');
      }
    }
  });
}

// 5) Localized rain of giant syringes & pills (flying through sedates controls & blurs vision briefly, no inversion!)
function mkMedCloud(seg, s, x, y) {
  if (flightArtEnabled()) {
    const {g,animate} = medicationSwarm();
    const {hw,hd,halfHeight,blurSeconds} = FLIGHT_MED;
    g.position.y = y;
    addObs(g,seg,s,x,{
      kind:'med_cloud', hw, hd, yb:y-halfHeight, yt:y+halfHeight, blurSeconds,
      upd(o,dt,ds) {
        if (ds < 68 && ds > -9) animate(Math.min(.05,dt));
      }
    });
    return;
  }
  const g = new THREE.Group();
  const items = [];
  for (let i = 0; i < 6; i++) {
    const isSyr = i % 2 === 0;
    const it = new THREE.Group();
    if (isSyr) {
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(.09, .09, .85, 7), _mMedSyringe);
      const needle = new THREE.Mesh(new THREE.CylinderGeometry(.015, .015, .45, 4), _mAsylumIron);
      needle.position.y = -.62;
      const plunger = new THREE.Mesh(new THREE.BoxGeometry(.24, .06, .24), _mMedPillB);
      plunger.position.y = .48;
      it.add(cyl, needle, plunger);
    } else {
      const pA = new THREE.Mesh(new THREE.CylinderGeometry(.14, .14, .26, 7), _mMedPillA); pA.position.y = .13;
      const pB = new THREE.Mesh(new THREE.CylinderGeometry(.14, .14, .26, 7), _mMedPillB); pB.position.y = -.13;
      it.add(pA, pB);
    }
    it.position.set((rnd() - .5) * 3.0, (rnd() - .5) * 2.2, (rnd() - .5) * 1.4);
    it.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3);
    g.add(it);
    items.push(it);
  }
  const haze = new THREE.Mesh(new THREE.SphereGeometry(1.9, 8, 6), new THREE.MeshBasicMaterial({ color: 0x72c8a4, transparent: true, opacity: .16, depthWrite: false }));
  g.add(haze);
  g.position.y = y;
  addObs(g, seg, s, x, {
    kind: 'med_cloud', hw: 1.65, hd: 1.0, yb: y - 1.15, yt: y + 1.15,
    upd(o, dt) {
      const stepDt = Math.min(0.05, dt || 0.016);
      for (let i = 0; i < items.length; i++) {
        items[i].rotation.z += stepDt * (1.4 + i * 0.25);
        items[i].position.y -= stepDt * 1.6;
        if (items[i].position.y < -1.3) items[i].position.y = 1.3;
      }
    }
  });
}

// 6) Asylum bell whose swinging clapper emits shockwave rings pushing the player downward
function mkAsylumBell(seg, s, x, y) {
  const rnd = runRandom.enemies;
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.ConeGeometry(.78, 1.35, 10, 1, true), _mBrassBell);
  body.position.y = .25;
  const topCap = new THREE.Mesh(new THREE.SphereGeometry(.42, 8, 6), _mBrassBell);
  topCap.position.y = .85;
  const clapper = new THREE.Mesh(new THREE.SphereGeometry(.18, 6, 5), _mAsylumIron);
  clapper.position.y = -.45;
  const waveMat = new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: .65, side: THREE.DoubleSide, depthWrite: false });
  const wave = new THREE.Mesh(new THREE.TorusGeometry(.9, .055, 6, 18), waveMat);
  wave.rotation.x = Math.PI / 2;
  wave.position.y = -.45;
  if (flightArtEnabled()) g.add(flightBell(), clapper, wave);
  else g.add(body, topCap, clapper, wave);
  g.position.y = y;
  const ph = rnd() * 6.28;
  addObs(g, seg, s, x, {
    kind: 'asylum_bell', hw: .85, hd: .75, yb: y - .55, yt: y + .95, lastToll: 0,
    upd(o, dt, ds) {
      const tt = t;
      const swing = Math.sin(tt * 3.1 + ph);
      o.m.rotation.z = swing * 0.34;
      clapper.position.x = -swing * 0.24;
      const pulse = (tt * 1.1 + ph) % 1;
      wave.scale.setScalar(0.8 + pulse * 3.4);
      wave.position.y = -0.45 - pulse * 1.6;
      waveMat.opacity = (1 - pulse) * 0.65;
      if (ds > -2 && ds < 16 && Math.abs(o.x - px) < 3.6 && py < y + 1.2) {
        // Gentle downward shockwave push
        py = Math.max(0.9, py - (dt || 0.016) * 2.4);
        if (tt - o.lastToll > 1.6) {
          o.lastToll = tt;
          if (typeof playFlightObsSfx === 'function') playFlightObsSfx('bell');
        }
      }
    }
  });
}

// 7) Dark cloud whirlpool pulling the player toward its center (nearby cherubs mark the escape path)
function mkCloudVortex(seg, s, x, y) {
  const g = new THREE.Group();
  const rings = [];
  for (let i = 0; i < 3; i++) {
    const rm = new THREE.Mesh(
      new THREE.TorusGeometry(0.9 + i * 0.55, 0.14, 6, 16),
      i === 0 ? mBlack : _mAsylumIron
    );
    rm.position.z = -i * 0.15;
    g.add(rm);
    rings.push(rm);
  }
  if (flightArtEnabled()) rings[0].add(flightIris());
  const core = new THREE.Mesh(new THREE.CircleGeometry(0.75, 14), mBlack);
  g.add(core);
  g.position.y = y;
  addObs(g, seg, s, x, {
    kind: 'cloud_vortex', hw: 1.25, hd: .65, yb: y - 1.15, yt: y + 1.15,
    upd(o, dt, ds) {
      const stepDt = Math.min(0.05, dt || 0.016);
      for (let i = 0; i < rings.length; i++) rings[i].rotation.z += stepDt * (2.6 + i * 1.1);
      if (ds > 0 && ds < 20 && state === 'play') {
        const pull = (1 - ds / 20) * 2.8 * stepDt;
        px += Math.sign(o.x - px) * Math.min(Math.abs(o.x - px), pull);
        py = Math.max(0.9, Math.min(7.4, py + Math.sign(y - py) * Math.min(Math.abs(y - py), pull * 0.8)));
      }
    }
  });
}

// 8) Rare telegraphed giant orderly hand rising slowly from below the clouds to grab
function mkOrderlyHand(seg, s, x) {
  const g = new THREE.Group();
  const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(.68, .85, 3.2, 8), _mOrderlySleeve);
  sleeve.position.y = -1.6;
  const palm = new THREE.Mesh(new THREE.BoxGeometry(1.55, 1.35, .55), _mOrderlySkin);
  palm.position.y = .55;
  g.add(sleeve, palm);
  for (let i = 0; i < 4; i++) {
    const f = new THREE.Mesh(new THREE.CylinderGeometry(.15, .18, 1.35, 6), _mOrderlySkin);
    f.position.set(-.54 + i * .36, 1.75, .08);
    f.rotation.x = .26;
    g.add(f);
  }
  const thumb = new THREE.Mesh(new THREE.CylinderGeometry(.17, .20, 1.05, 6), _mOrderlySkin);
  thumb.position.set(x >= 0 ? -.92 : .92, .85, .18);
  thumb.rotation.z = x >= 0 ? .55 : -.55;
  g.add(thumb);
  const startY = -5.0;
  const targetY = 2.6;
  g.position.y = startY;
  addObs(g, seg, s, x, {
    kind: 'orderly_hand', hw: 1.25, hd: .75, yb: startY, yt: startY + 2.5, warned: false, curY: startY,
    upd(o, dt, ds) {
      const stepDt = Math.min(0.05, dt || 0.016);
      if (ds < 32 && ds > -4) {
        if (!o.warned) {
          o.warned = true;
          if (typeof playFlightObsSfx === 'function') playFlightObsSfx('hand');
        }
        const riseT = Math.max(0, Math.min(1, (32 - ds) / 16));
        o.curY = lerp(startY, targetY, riseT * riseT * (3 - 2 * riseT));
        o.m.position.y = o.seg.sample(o.s).pos.y + o.curY;
        o.yb = o.curY - 1.2;
        o.yt = o.curY + 2.1;
      }
    }
  });
}

function mkImp(seg, s, tx, ty) {
  const rnd = runRandom.enemies;
  const g = new THREE.Group();
  const sp = typeof getFlightSprites === 'function' ? getFlightSprites() : null;
  let wL = null, wR = null, impSpr = null;
  if (flightArtEnabled()) {
    flightActor(g, true);
    [wL, wR] = g.userData.wings;
  } else if (sp && sp.imp && typeof curCfg === 'function' && curCfg().flight) {
    const sMat = new THREE.SpriteMaterial({ map: sp.imp, transparent: true, fog: true });
    impSpr = new THREE.Sprite(sMat);
    impSpr.scale.set(1.55, 1.55, 1);
    impSpr.position.y = 0.12;
    g.add(impSpr);
  } else {
    const bd = new THREE.Mesh(new THREE.SphereGeometry(.34, 8, 6), mBlood); bd.scale.set(.9, 1.15, .8);
    const hd = new THREE.Mesh(new THREE.SphereGeometry(.24, 7, 5), mBlood); hd.position.y = .46;
    for (const sx of [-.12, .12]) {
      const hn = new THREE.Mesh(new THREE.ConeGeometry(.05, .24, 4), mBlack);
      hn.position.set(sx, .68, 0); hn.rotation.z = -sx * 2.2; g.add(hn);
      const e = new THREE.Mesh(gEye, mEye); e.position.set(sx * .7, .48, .2); e.scale.setScalar(.55); g.add(e);
    }
    wL = new THREE.Mesh(new THREE.BoxGeometry(.55, .24, .05), mBlack); wL.position.set(-.42, .22, -.08);
    wR = new THREE.Mesh(new THREE.BoxGeometry(.55, .24, .05), mBlack); wR.position.set(.42, .22, -.08);
    g.add(bd, hd, wL, wR);
    g.userData.wings = [wL, wR];
  }
  const ph = rnd() * 6.28, ampX = 1.2 + rnd() * 1.1, ampY = .65 + rnd() * .75;
  addObs(g, seg, s, tx, {
    kind: 'imp', hw: .68, hd: .60, yb: ty - .6, yt: ty + .65,
    curX: tx, curY: ty, warned: false, locked: false,
    upd(o, dt, ds) {
      const tt = t;
      const stepDt = Math.min(0.05, dt || 0.016);
      if (typeof FLIGHT_FX !== 'undefined' && ds > -3 && ds < 26) {
        FLIGHT_FX.impNearFrame++;
      }
      if (ds > 5.0 && ds < 24.0 && !o.locked) {
        const chaseRate = Math.min(1, stepDt * 2.1);
        o.curX += (Math.max(-4.8, Math.min(4.8, px)) - o.curX) * chaseRate;
        o.curY += (Math.max(1.2, Math.min(7.0, py)) - o.curY) * chaseRate;
        if (!o.warned) {
          o.warned = true;
          if (typeof playImpSfx === 'function') playImpSfx('warn');
        }
      } else if (ds <= 5.0) {
        o.locked = true;
      } else {
        o.curX = Math.max(-4.8, Math.min(4.8, tx + Math.sin(tt * 2.4 + ph) * ampX));
        o.curY = Math.max(1.2, Math.min(7.0, ty + Math.cos(tt * 2.8 + ph) * ampY));
      }
      o.x = o.curX;
      placeOnSeg(o.m, o.seg, o.s, o.x);
      o.m.position.y += o.curY;
      o.yb = o.curY - .6; o.yt = o.curY + .65;
      if (wL && wR) {
        const fl = Math.sin(tt * (o.warned ? 24 : 15) + ph) * .58;
        wL.rotation.z = .25 + fl; wR.rotation.z = -.25 - fl;
      } else if (impSpr) {
        impSpr.material.rotation = Math.sin(tt * (o.warned ? 18 : 7) + ph) * 0.14;
      }
    }
  });
}

// Active patrolling/intercepting Police Officer obstacle (Free-Roam Police Escape)
const _mCopUni = new THREE.MeshStandardMaterial({ color: 0x1a2844, roughness: .85, flatShading: true });
const _mCopBadge = new THREE.MeshBasicMaterial({ color: 0xf0c850 });
function mkPatrolCop(seg, s, x) {
  const rnd = runRandom.enemies;
  const g = new THREE.Group();
  const tr = new THREE.Mesh(new THREE.BoxGeometry(.72, 1.02, .4), _mCopUni); tr.position.y = 1.22;
  const hd = new THREE.Mesh(new THREE.SphereGeometry(.22, 8, 6), mBone); hd.position.y = 1.9;
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(.25, .23, .14, 8), _mCopUni); cap.position.y = 2.08;
  const badge = new THREE.Mesh(new THREE.BoxGeometry(.11, .11, .04), _mCopBadge); badge.position.set(.16, 1.44, .22);
  const legL = new THREE.Mesh(new THREE.BoxGeometry(.2, .68, .22), mBlack); legL.geometry.translate(0, -.34, 0); legL.position.set(-.17, .7, 0);
  const legR = new THREE.Mesh(new THREE.BoxGeometry(.2, .68, .22), mBlack); legR.geometry.translate(0, -.34, 0); legR.position.set(.17, .7, 0);
  const armL = new THREE.Mesh(new THREE.BoxGeometry(.15, .62, .16), _mCopUni); armL.geometry.translate(0, -.28, 0); armL.position.set(-.45, 1.56, 0);
  const armR = new THREE.Mesh(new THREE.BoxGeometry(.15, .62, .16), _mCopUni); armR.geometry.translate(0, -.28, 0); armR.position.set(.45, 1.56, 0);
  const flashBeam = new THREE.Mesh(new THREE.ConeGeometry(.35, 1.8, 6, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff0b0, transparent: true, opacity: .28, side: THREE.DoubleSide }));
  flashBeam.rotation.x = -Math.PI / 2;
  flashBeam.position.set(.45, 1.25, 1.1);
  const fallback=new THREE.Group();fallback.add(tr,hd,cap,badge,legL,legR,armL,armR,flashBeam);g.add(fallback);
  let model=null;
  const upgrade=()=>{if(model)return true;model=makeResponseStaff('police',x>0?1:0);
    if(!model)return false;model.rotation.y=0;g.add(model);fallback.visible=false;return true;};
  upgrade();
  const pursuit=sirensRoad(curCfg());
  const runway=pursuit?Math.min(9,Math.max(0,seg.len-s-1)):0;
  const dirInit = x >= 0 ? -1 : 1;
  const ph = rnd() * 6.28;
  const spd = 2.25 + rnd() * 1.1;
  addObs(g, seg, s+runway, x, {
    contactS:pursuit?s:undefined,runway,
    pendingEnemy:model?null:{keys:['mc_adult'],upgrade},
    kind: 'patrol_cop', hw: .55, hd: .55, yb: 0, yt: 2.15, dir: dirInit, ph, spd, locked: false, targetX: x,
    upd(o, dt, ds) {
      let moveX = 0;
      const previousX=o.m.position.x, previousZ=o.m.position.z, previousYaw=o.m.rotation.y;
      let lunging = false;
      if(pursuit&&ds-(o.s-s)<=38){
        lunging=sirensIntercept(o,dt,ds,px);
      }else if (ds > 5.8 && ds < 24) {
        // Actively closes in on the player's lane and steps forward to cut them off
        if (!o.locked) o.targetX = Math.max(-3.3, Math.min(3.3, px));
        const diff = o.targetX - o.x;
        if (Math.abs(diff) > .2) moveX = Math.sign(diff) * (o.spd * 1.18);
        o.s = Math.max(1.5, o.s - dt * 3.4);
      } else if (ds <= 5.8 && ds > -1.2) {
        // Committed aggressive lunge toward locked spot as player passes — still dodgeable with a late cut or sprint!
        o.locked = true;
        lunging = true;
        const diff = o.targetX - o.x;
        if (Math.abs(diff) > .15) moveX = Math.sign(diff) * (o.spd * 1.48);
        o.s = Math.max(1.0, o.s - dt * 4.2);
      } else {
        // Patrol back and forth across the street
        moveX = o.dir * o.spd;
        if (o.x > 3.1) o.dir = -1;
        else if (o.x < -3.1) o.dir = 1;
      }
      o.x = Math.max(-3.5, Math.min(3.5, o.x + moveX * dt));
      placeOnSeg(o.m, o.seg, o.s, o.x);
      // Measure real world displacement after clamping and track curvature.
      const dx=o.m.position.x-previousX, dz=o.m.position.z-previousZ;
      const travel=Math.hypot(dx,dz), moving=dt>0&&travel>1e-6;
      const pace=moving?travel/dt:0;
      o.m.rotation.y=moving?Math.atan2(dx,dz):previousYaw;
      const runPh = t * (lunging ? 15 : moving ? 11 : 0) + o.ph;
      const amp = moving ? (lunging ? .78 : .65) : 0;
      legL.rotation.x = Math.sin(runPh) * amp;
      legR.rotation.x = -Math.sin(runPh) * amp;
      armL.rotation.x = lunging ? -1.35 : -Math.sin(runPh) * amp * .75;
      armR.rotation.x = lunging ? -1.35 : Math.sin(runPh) * amp * .75;
      if(!model)o.m.position.y += Math.abs(Math.sin(runPh)) * (amp * .1);
      updateResponseStaff(model,dt,moving,pace,lunging?1:0);
    }
  });
}

// Urban crouch shortcut: chain-link / street fence with a torn hole at the bottom (side sidewalk shortcut)
function mkFenceShortcut(seg, s, side) {
  const lat = side * 3.15;
  const g = new THREE.Group();
  // Side posts framing the fence gap
  for (const px0 of [-1.25, 1.25]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(.06, .07, 2.55, 6), mMetal);
    post.position.set(px0, 1.28, 0);
    g.add(post);
  }
  // Upper chain-link fence panel above the torn crouch hole (gap from y=0 to y=1.12)
  const topBar = new THREE.Mesh(new THREE.BoxGeometry(2.55, .12, .12), mMetal);
  topBar.position.set(0, 2.48, 0);
  const midBar = new THREE.Mesh(new THREE.BoxGeometry(2.55, .1, .1), mMetal);
  midBar.position.set(0, 1.15, 0);
  const meshPanel = new THREE.Mesh(
    new THREE.BoxGeometry(2.45, 1.28, .06),
    new THREE.MeshStandardMaterial({ color: 0x626c72, roughness: .6, metalness: .45, wireframe: true })
  );
  meshPanel.position.set(0, 1.82, 0);
  // Torn/bent wire edges hinting at the crawl-through hole
  for (let i = -3; i <= 3; i++) {
    const sn = new THREE.Mesh(new THREE.ConeGeometry(.04, .22, 4), mMetal);
    sn.position.set(i * .32, 1.06, 0);
    sn.rotation.x = Math.PI;
    sn.rotation.z = (i % 2 === 0 ? .28 : -.28);
    g.add(sn);
  }
  // Subtle amber marker on the ground showing the shortcut path under the fence
  const mark = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 2.4), new THREE.MeshBasicMaterial({ color: 0xe8a850, transparent: true, opacity: .18, side: THREE.DoubleSide }));
  mark.rotation.x = -Math.PI / 2;
  mark.position.set(0, .06, 0);
  g.add(topBar, midBar, meshPanel, mark);
  // Standing player (top=1.9) hits the upper fence; crouching player (top=0.82) crawls cleanly underneath!
  addObs(g, seg, s, lat, { hw: 1.25, hd: .35, yb: 1.02, yt: 2.6 });
  // Place a parked car or barrier partially blocking the main street so the crouch hole feels like a real shortcut
  mkCar(seg, s, -side * .7);
}

// Forest crouch shortcut: elevated gnarled root arch on a secondary side path
function mkRootTunnelShortcut(seg, s, side) {
  const lat = side * 4.2;
  const g = new THREE.Group();
  // Two thick root trunks anchoring into the forest floor
  for (const rx of [-1.45, 1.45]) {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(.26, .42, 2.1, 6), mBark);
    trunk.position.set(rx, .95, 0);
    trunk.rotation.z = rx > 0 ? .28 : -.28;
    g.add(trunk);
  }
  // Overarching root / fallen log creating a low natural tunnel (clearance 0..1.05m)
  const archLog = new THREE.Mesh(new THREE.CylinderGeometry(.32, .36, 3.2, 7), mBark);
  archLog.rotation.z = Math.PI / 2;
  archLog.position.set(0, 1.52, 0);
  // Hanging moss / tangled roots framing the low opening
  for (let i = -2; i <= 2; i++) {
    const twig = new THREE.Mesh(new THREE.ConeGeometry(.09, .45, 5), mFoliage);
    twig.position.set(i * .48, 1.18, .12);
    twig.rotation.x = Math.PI;
    g.add(twig);
  }
  // Soft dirt shortcut strip underneath the roots
  const dirt = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 3.4), new THREE.MeshBasicMaterial({ color: 0x7fe3c4, transparent: true, opacity: .14, side: THREE.DoubleSide }));
  dirt.rotation.x = -Math.PI / 2;
  dirt.position.set(0, .06, 0);
  g.add(archLog, dirt);
  addObs(g, seg, s, lat, { hw: 1.45, hd: .55, yb: 1.02, yt: 2.7 });
  // Obstruction on main trail so ducking under the side roots is a rewarding shortcut
  mkStone(seg, s, -side * .8);
}

let _lastObsSpawnDist = -999;
let _centerSafeStreak = 0;

// Procedural survivability validator: guarantees EVERY segment has at least one passable route
// (open lane, jumpable low obstacle, or slideable overhead obstacle) before obstacles reach the player
function validateSegObstacles(seg, segLanes) {
  if (!seg || !segLanes || !segLanes.length) return { valid: true, fixed: 0 };
  const segObs = obs.filter(o => o.seg === seg);
  if (!segObs.length) return { valid: true, fixed: 0 };

  let fixed = 0;
  const isPassable = laneX => {
    const inLane = segObs.filter(o => !o._removed && Math.abs(o.x - laneX) < (o.hw + 0.55));
    if (!inLane.length) return true; // completely open lane
    const allJumpable = inLane.every(o => o.kind !== 'chain_hook' && o.kind !== 'spikes' && o.yt <= 1.28);
    if (allJumpable) return true;
    const allSlideable = inLane.every(o => o.kind !== 'chain_hook' && o.kind !== 'spikes' && o.yb >= 1.22);
    if (allSlideable) return true;
    return false;
  };

  if (!segLanes.some(isPassable)) {
    // Open a guaranteed safe lane by removing blocking obstacles on the least-crowded lane
    const escapeX = segLanes[Math.floor(segLanes.length / 2)];
    for (let i = obs.length - 1; i >= 0; i--) {
      const o = obs[i];
      if (o.seg === seg && Math.abs(o.x - escapeX) < (o.hw + 0.55)) {
        o._removed = true;
        releaseTrackRoot(o.m);
        obs.splice(i, 1);
        fixed++;
      }
    }
  }

  // Track center-lane safety streak so the center lane never becomes a permanent hands-free refuge
  const centerIdx = Math.floor(segLanes.length / 2);
  const centerX = segLanes[centerIdx];
  const centerHasHazard = obs.some(o => o.seg === seg && Math.abs(o.x - centerX) < (o.hw + 0.55));
  _centerSafeStreak = centerHasHazard ? 0 : (_centerSafeStreak + 1);
  return { valid: true, fixed };
}

function spawnOnSeg(seg) {
  const rnd = runRandom.obstacles;
  if (seg.type === 'haven' || seg.type === 'turn' || seg.type === 'fork' || seg.type === 'yfork' || seg.type === 'sideexit' || seg.type === 'plaza') return;
  if (seg.special === 'school_gate' || seg.special === 'school_courtyard' || seg.special === 'school_start' || seg.special === 'clearing' || seg.special === 'clearing_entry') return;
  const rawBiome = curCfg().biome;
  if (rawBiome === 'dream_frost' && !frostCanSpawn(seg.trackStart)) return;
  // Act III.1 starts as a peaceful walk on a city street with zero hazards for first 200 m
  const d = seg.type === 'graph' ? Math.max(dist + seg.len, nextSegDist) : (seg.trackStart ?? nextSegDist) + seg.len;
  if (rawBiome === 'act3_calling' && d < 200) return;

  const cfg=curCfg(), procedural=supportsRunnerPacing(cfg);
  let s = seg.isBranchStart ? seg.len * .68 : seg.len * .5;
  let center=(seg.trackStart ?? nextSegDist)+s;
  if(procedural&&rawBiome==='act3_calling'&&center<200)return;
  const isFinale=rawBiome==='act4_finale';
  const fProf=(typeof activeForkStretch!=='undefined'&&activeForkStretch&&activeForkStretch.profile)||null;
  const preset=getDifficultyPreset();
  const specAt=pos=>runnerPacingSpec(cfg,{distance:pos,score:dist,currentSpeed:speed,preset,profile:fProf});
  let spec=procedural?specAt(center):null;
  if(procedural&&seg.pacingAnchor){
    // A small number of bounded refinements accounts for the speed ramp
    // at the selected actual contact position.
    for(let attempt=0;attempt<4;attempt++){
      const offset=runnerEncounterPosition(seg,s,spec);
      if(offset===null)return;
      s=offset;center=seg.trackStart+s;spec=specAt(center);
      if(runnerCanSpawn(seg,center,spec))break;
    }
    if(rawBiome==='act3_calling'&&center<200)return;
  }
  const earlyPhase=spec?spec.early:(d<(isFinale?120:300));
  const diffFrac=spec?spec.fraction:Math.min(1,Math.max(0,(d-(isFinale?120:300))/(isFinale?2600:1400)));
  const effSpd=Math.max(cfg.base||12,speed||12);
  // Legacy spacing remains intact for flight, free-roam and authored maps.
  if(!procedural){
    const gapMult=fProf?fProf.spawnGapMult:1;
    const minSpawnGap=(earlyPhase?Math.max(isFinale?26:34,effSpd*(isFinale?1.35:1.85)):
      isFinale?Math.max(18,effSpd*lerp(1.16,.80,diffFrac)):Math.max(22,effSpd*lerp(1.45,1.12,diffFrac)))*gapMult;
    if(d<Math.max(isFinale?24:32,effSpd*(isFinale?1.1:1.4))||d-_lastObsSpawnDist<minSpawnGap)return;
    _lastObsSpawnDist=d;
  }else if(d<Math.max(isFinale?24:32,effSpd*(isFinale?1.1:1.4))||!runnerCanSpawn(seg,center,spec))return;
  if(procedural)seg.pacingSpawnCenter=center;
  const segLanes = (typeof getSegLanes === 'function' ? getSegLanes(seg) : LANES);
  const ls=segLanes.map((_,idx)=>idx);
  if(procedural){
    for(let i=ls.length-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[ls[i],ls[j]]=[ls[j],ls[i]];}
  }else ls.sort(()=>rnd()-.5);
  // Prevent the center lane from ever being a permanent safe zone: after 2 open center spawns, force a center-lane decision
  const centerIdx = Math.floor(segLanes.length / 2);
  if ((procedural?(seg.pacingAnchor?.centerSafeStreak||0):_centerSafeStreak) >= (isFinale ? 1 : 2) && segLanes.length >= 2) {
    const pos = ls.indexOf(centerIdx);
    if (pos > 0) { const tmp = ls[0]; ls[0] = ls[pos]; ls[pos] = tmp; }
  }
  const baseMulti = isFinale ? (0.42 + diffFrac * 0.36) : (0.28 + diffFrac * 0.25);
  const multiProb = Math.max(0, Math.min(0.86, baseMulti + (fProf ? fProf.multiBonus : 0)+(procedural?(1-preset.gapMult)*.5:0)));
  const maxMulti = earlyPhase ? 1 : (segLanes.length >= 3 && rnd() < multiProb ? 2 : 1);
  const r = rnd();
  const biome = resolveBiome(rawBiome, seg.trackStart ?? nextSegDist);
  if(seg.lastSection==='glass'){
    if(r<.42)mkMonster(seg,s,LANES[ls[0]]);
    else mkStaff(seg,s,LANES[ls[0]],r<.74?'tentdoc':'nurse');
  }else if(seg.lastSection==='beach'){
    if(r<.44)mkMonster(seg,s,LANES[ls[0]]);
    else if(r<.72)mkStaff(seg,s,LANES[ls[0]],'tentdoc');
    else mkStone(seg,s,LANES[ls[0]]);
  }else if (biome === 'alley') {
    if (segLanes.length === 1) {
      // 1-lane alley funnel: only jumpable/duckable hazards so it is always fair
      if (r < .55) mkCrate(seg, s, segLanes[0], true);
      else mkClothesline(seg, s);
    } else if (segLanes.length === 2) {
      if (r < .35) mkCrate(seg, s, segLanes[ls[0]]);
      else if (r < .65) mkFenceBar(seg, s, segLanes[ls[0]]);
      else if (r < .85) mkClothesline(seg, s);
      else mkBully(seg, s, segLanes[ls[0]]);
    } else {
      if (r < .24) { const n = earlyPhase ? 1 : maxMulti; for (let i = 0; i < n; i++) mkCrate(seg, s, segLanes[ls[i]]); }
      else if (r < .48) { const n = earlyPhase ? 1 : maxMulti; for (let i = 0; i < n; i++) mkFenceBar(seg, s, segLanes[ls[i]]); }
      else if (r < .65) mkClothesline(seg, s);
      else mkBully(seg, s, segLanes[ls[0]]);
    }
  } else if (biome === 'street') {
    if (curCfg().freeRoam) {
      // Free-Roam urban layout: dodgeable patrol cops, cars, jumpable barriers/crates, and fence-hole crouch shortcuts
      if (r < .20) {
        mkPatrolCop(seg, s, LANES[ls[0]]);
      } else if (r < .46) {
        mkFenceShortcut(seg, s, rnd() < .5 ? -1 : 1);
      } else if (r < .66) {
        mkCar(seg, s, LANES[ls[0]]);
      } else if (r < .84) {
        const n = 1 + Math.floor(rnd() * 2);
        for (let i = 0; i < n; i++) mkFenceBar(seg, s, LANES[ls[i]]);
      } else mkCrate(seg, s, LANES[ls[0]]);
    } else if (rawBiome === 'city_to_woods') {
      // Standard runner Police Escape: include patrolling officers ahead alongside urban hazards
      if (r < .22) mkPatrolCop(seg, s, LANES[ls[0]]);
      else if (r < .44) mkCar(seg, s, LANES[ls[0]]);
      else if (r < .66) { const n = 1 + Math.floor(rnd() * 2); for (let i = 0; i < n; i++) mkFenceBar(seg, s, LANES[ls[i]]); }
      else if (r < .82) mkClothesline(seg, s);
      else mkCrate(seg, s, LANES[ls[0]]);
    } else if (curCfg().hasWeapon && rawBiome === 'street') {
      // Chapter 2 (To School): more frequent & aggressive bullies so missed shots force quick reactions
      if (r < .42) {
        mkBully(seg, s, LANES[ls[0]]);
        if (rnd() < .35) mkBully(seg, Math.min(seg.len - 3, s + 6.5), LANES[ls[1]]);
      }
      else if (r < .60) mkCar(seg, s, LANES[ls[0]]);
      else if (r < .76) { const n = 1 + Math.floor(rnd() * 2); for (let i = 0; i < n; i++) mkFenceBar(seg, s, LANES[ls[i]]); }
      else if (r < .89) mkClothesline(seg, s);
      else mkCrate(seg, s, LANES[ls[0]]);
    } else {
      if (r < .24) mkCar(seg, s, LANES[ls[0]]);
      else if (r < .48) { const n = 1 + Math.floor(rnd() * 2); for (let i = 0; i < n; i++) mkFenceBar(seg, s, LANES[ls[i]]); }
      else if (r < .68) mkClothesline(seg, s);
      else if (r < .85) mkCrate(seg, s, LANES[ls[0]]);
      else if (rawBiome !== 'act3_calling') mkBully(seg, s, LANES[ls[0]]);
      else mkCar(seg, s, LANES[ls[0]]);
    }
  } else if (biome === 'swamp' || biome === 'rural') {
    if (biome === 'rural' && isFinale) {
      if (r < .10) { const n = rnd() < .45 ? 2 : 1; for (let i = 0; i < n; i++) mkRoot(seg, s, LANES[ls[i]]); }
      else if (r < .19) { const n = rnd() < .4 ? 2 : 1; for (let i = 0; i < n; i++) mkFallenLog(seg, s, LANES[ls[i]]); }
      else if (r < .27) mkStone(seg, s, LANES[ls[0]]);
      else if (r < .34) mkArch(seg, s);
      else if (r < .48) mkMonster(seg, s, LANES[ls[0]]);
      else if (r < .62) mkGhoul(seg, s, LANES[ls[0]]);
      else if (r < .78) mkStaff(seg, s, LANES[ls[0]], rnd() < .62 ? 'tentdoc' : 'nurse');
      else if (r < .90) mkSpider(seg, s, LANES[ls[0]]);
      else mkSnake(seg, s, LANES[ls[0]]);
    } else if (r < .16) { const n = rnd() < .45 ? 2 : 1; for (let i = 0; i < n; i++) mkRoot(seg, s, LANES[ls[i]]); }
    else if (r < .30) { const n = rnd() < .4 ? 2 : 1; for (let i = 0; i < n; i++) mkFallenLog(seg, s, LANES[ls[i]]); }
    else if (r < .44) mkStone(seg, s, LANES[ls[0]]);
    else if (r < .58) mkArch(seg, s);
    else if (r < .66) mkMonster(seg, s, LANES[ls[0]]);
    else if (r < .74) mkGhoul(seg, s, LANES[ls[0]]);
    else if (r < .87) mkSpider(seg, s, LANES[ls[0]]);
    else if (r < .94) mkSnake(seg, s, LANES[ls[0]]);
    else mkGhoul(seg, s, LANES[ls[0]]);
  } else if (biome === 'dream_jacob') {
    if (r < .20) mkStone(seg, s, LANES[ls[0]]);
    else if (r < .40) mkArch(seg, s);
    else if (r < .60) {
      if (rnd() < .55) mkChainHook(seg, s, 0, true);
      else { const n = rnd() < .45 ? 2 : 1; for (let i = 0; i < n; i++) mkChainHook(seg, s, LANES[ls[i]], false); }
    }
    else if (r < .76) mkSpider(seg, s, LANES[ls[0]]);
    else mkStaff(seg, s, LANES[ls[0]], rnd() < .5 ? 'tentdoc' : 'nurse');
  } else if (biome === 'dream_frost') {
    spawnFrostEncounter(seg,s,r<.5?-1:1);
  } else if (cfg.id === 'act4_4_shore' && center > 300 && r < .32) {
    // Two isolation doors block different lanes. The pacing planner checks the escape route.
    mkStone(seg, s, LANES[ls[0]]);
    mkStone(seg, s, LANES[ls[1]]);
  } else if (biome === 'dream_shutter') {
    if (r < .24) mkStone(seg, s, LANES[ls[0]]);
    else if (r < .44) mkArch(seg, s);
    else if (r < .72) mkStaff(seg, s, LANES[ls[0]], rnd() < .5 ? 'doc' : 'infirmier');
    else mkBully(seg, s, LANES[ls[0]]);
  } else if (biome === 'dream_clouds') {
    // Progressive 400m introduction (at most 2 new obstacle types per 400m stretch!)
    // 0..400m: Celestial Gate, Psychiatric Sky Wall (+ Imps)
    // 400..800m: + Floating Hospital Bed, Chains/Straitjacket Straps
    // 800..1200m: + Localized Medication Rain, Asylum Bell with shockwaves
    // 1200m+: + Dark Cloud Whirlpool, rare telegraphed Giant Orderly Hand
    const rx = (rnd() - .5) * 7.2, ry = 2.0 + rnd() * 4.2;
    const pool = ['gate', 'wall', 'imp'];
    if (d >= 400) pool.push('bed', 'strap');
    if (d >= 800) pool.push('med', 'bell');
    if (d >= 1200) pool.push('vortex');
    // Early guided imp encounters in the first third (d < 650) so the player learns imps vs cherubs right away
    let pick;
    if (d < 210) {
      pick = 'imp';
    } else if (d >= 320 && d < 410) {
      pick = 'imp';
    } else {
      pick = (d >= 1250 && rnd() < 0.09) ? 'hand' : pool[Math.floor(rnd() * pool.length)];
    }

    const impX = d < 210 ? ((rnd() < 0.5 ? -1 : 1) * (1.1 + rnd() * 0.9)) : rx;
    const impY = d < 210 ? (3.1 + rnd() * 1.1) : ry;

    if (pick === 'gate') mkCelestialGate(seg, s, rx, ry);
    else if (pick === 'wall') mkSkyWall(seg, s, rx, ry);
    else if (pick === 'bed') mkFloatingBed(seg, s, rx, ry);
    else if (pick === 'strap') mkStraitStrap(seg, s, pick === 'strap' && rnd() < .5 ? rx : 0, ry, rnd() < .5);
    else if (pick === 'med') mkMedCloud(seg, s, rx, ry);
    else if (pick === 'bell') mkAsylumBell(seg, s, rx, Math.max(3.6, ry));
    else if (pick === 'vortex') mkCloudVortex(seg, s, rx, ry);
    else if (pick === 'hand') mkOrderlyHand(seg, s, rx >= 0 ? 2.4 : -2.4);
    else {
      mkImp(seg, s, impX, impY);
      if (d >= 350 && rnd() < .45) mkImp(seg, Math.min(seg.len - 2, s + 6), -impX * .8, 2.0 + rnd() * 4.2);
    }
    // Guide procession / sweeping arc of 3 Cherubs tracing a safe route around the obstacle
    const safeSide = rx >= 0 ? -1 : 1;
    const clearance = pick === 'med' && flightArtEnabled() ? FLIGHT_MED.guide : 2.2;
    const ax = safeSide * (clearance + rnd() * (4.2 - clearance));
    const ay = Math.max(1.8, Math.min(5.8, ry > 4.2 ? 2.4 + rnd() * 1.4 : 4.2 + rnd() * 1.4));
    const hhNow = typeof heavenHell !== 'undefined' ? heavenHell : 0;
    const allowMimic = d > 450 && hhNow >= 0.42 && rnd() < 0.14;
    for (let i = 0; i < 3; i++) {
      const ch = mkCherub();
      const ss = Math.max(2, Math.min(seg.len - 2, s - 6 + i * 6));
      const lat = Math.max(-4.6, Math.min(4.6, ax + (i - 1) * 0.85 * safeSide));
      const sy = Math.max(1.4, Math.min(6.6, ay + Math.sin(i * 1.15) * 0.95));
      const sm = seg.sample(ss);
      ch.position.copy(sm.pos).addScaledVector(sm.right, lat).add(new THREE.Vector3(0, sy, 0));
      ch.rotation.y = sm.yaw + Math.PI;
      scene.add(ownTrackRoot(ch));
      sigs.push({
        m: ch, seg, s: ss, x: lat, y: sy,
        isCherub: true,
        uncannySeed: rnd(),
        mimic: allowMimic && i === 2,
        mimicWarned: false
      });
    }
    return;
  } else if (biome === 'dream_cracks') {
    const frac = Math.min(1, dist / GOAL);
    if (r < .42 - frac * .2) { const n = rnd() < .45 ? 2 : 1; for (let i = 0; i < n; i++) mkCloud(seg, s, LANES[ls[i]]); }
    else if (r < .68 - frac * .15) mkDreamArch(seg, s);
    else if (r < .84) mkStone(seg, s, LANES[ls[0]]);
    else mkStaff(seg, s, LANES[ls[0]], frac > .5 ? 'tentdoc' : 'doc');
  } else if (biome === 'ward' || biome === 'twisted') {
    if (r < .20) { const n = earlyPhase ? 1 : maxMulti; for (let i = 0; i < n; i++) mkStone(seg, s, LANES[ls[i]]); }
    else if (r < .38) { const n = earlyPhase ? 1 : maxMulti; for (let i = 0; i < n; i++) mkRoot(seg, s, LANES[ls[i]]); }
    else if (r < .58 && !earlyPhase) {
      // Hellraiser-style rusted torture hooks: wide-arc swinging pendulums OR stationary hanging lane hooks
      if (rnd() < .58) {
        mkChainHook(seg, s, 0, true);
        if (biome === 'twisted' && rnd() < .45) mkChainHook(seg, Math.min(seg.len - 3, s + 7.5), 0, true);
      } else {
        const n = (biome === 'twisted' && rnd() < .55) || rnd() < .32 ? 2 : 1;
        for (let i = 0; i < n; i++) mkChainHook(seg, s, LANES[ls[i]], false);
      }
    }
    else if (r < .68) mkArch(seg, s);
    else if (biome === 'twisted' && r < .82) mkSpider(seg, s, LANES[ls[0]]);
    else if (biome === 'twisted' ? r < .91 : r < .82) mkGhoul(seg, s, LANES[ls[0]]);
    else {
      const kind = biome === 'twisted' ? (rnd() < .4 ? 'tentdoc' : rnd() < .7 ? 'nurse' : 'infirmier') : (rnd() < .45 ? 'doc' : 'infirmier');
      mkStaff(seg, s, LANES[ls[0]], kind);
    }
  } else if (biome === 'courtyard') {
    if (r < .20) { const n = earlyPhase ? 1 : maxMulti; for (let i = 0; i < n; i++) mkStone(seg, s, LANES[ls[i]]); }
    else if (r < .36) { const n = earlyPhase ? 1 : maxMulti; for (let i = 0; i < n; i++) mkRoot(seg, s, LANES[ls[i]]); }
    else if (r < .48) mkArch(seg, s);
    else if (r < .58) mkMonster(seg, s, LANES[ls[0]]);
    else if (r < .74) mkGhoul(seg, s, LANES[ls[0]]);
    else {
      const kind = r < .84 ? 'tentdoc' : r < .92 ? 'nurse' : 'infirmier';
      mkStaff(seg, s, LANES[ls[0]], kind);
    }
  } else {
    if (curCfg().freeRoam && rawBiome === 'city_to_woods') {
      // Free-Roam forest layout: patrol cops, root-tunnel side shortcuts (crouch), fallen logs, roots, stones
      if (r < .18) mkPatrolCop(seg, s, LANES[ls[0]]);
      else if (r < .44) mkRootTunnelShortcut(seg, s, rnd() < .5 ? -1 : 1);
      else if (r < .64) mkFallenLog(seg, s, LANES[ls[0]]);
      else if (r < .82) mkRoot(seg, s, LANES[ls[0]]);
      else mkStone(seg, s, LANES[ls[0]]);
    } else if (rawBiome === 'city_to_woods' && r < .18) {
      mkPatrolCop(seg, s, LANES[ls[0]]);
    } else if (isFinale) {
      let k = r < .10 ? 'stone' : r < .19 ? 'root' : r < .28 ? 'log' : r < .36 ? 'limb'
        : r < .47 ? 'spider' : r < .58 ? 'snake' : r < .72 ? 'staff' : r < .86 ? 'monster' : 'ghoul';
      const cnt = (k === 'monster' || k === 'ghoul' || k === 'staff' || k === 'snake') ? 1 : (earlyPhase ? 1 : Math.min(maxMulti, k === 'stone' ? 2 : (1 + Math.floor(rnd() * 2))));
      if (k === 'limb') mkArch(seg, s);
      else if (k === 'staff') mkStaff(seg, s, LANES[ls[0]], rnd() < .6 ? 'tentdoc' : 'nurse');
      else for (let i = 0; i < cnt; i++) ({ stone: mkStone, root: mkRoot, log: mkFallenLog, spider: mkSpider, snake: mkSnake, monster: mkMonster, ghoul: mkGhoul })[k](seg, s, LANES[ls[i]]);
    } else {
      const w = weird();
      let k = r < .18 ? 'stone' : r < .33 ? 'root' : r < .48 ? 'log' : r < .60 ? 'limb' : r < .74 ? 'spider' : r < .82 ? 'snake' : r < .91 ? 'monster' : 'ghoul';
      if (k === 'spider' && d < 180) k = 'log';
      if ((k === 'snake' || k === 'monster' || k === 'ghoul') && d < 280) k = 'root';
      const cnt = (k === 'monster' || k === 'ghoul') ? 1 : (earlyPhase ? 1 : Math.min(maxMulti, k === 'stone' ? 2 : (1 + Math.floor(rnd() * 2))));
      if (k === 'limb') mkArch(seg, s);
      else for (let i = 0; i < cnt; i++) ({ stone: mkStone, root: mkRoot, log: mkFallenLog, spider: mkSpider, snake: mkSnake, monster: mkMonster, ghoul: mkGhoul })[k](seg, s, LANES[ls[i]]);
    }
  }
  if(procedural){
    const spawned=obs.filter(o=>o.seg===seg);
    const plan=planRunnerEncounter(spawned,segLanes,spec);
    for(const o of plan.removed){
      const i=obs.indexOf(o);
      if(i>=0){o._removed=true;releaseTrackRoot(o.m);obs.splice(i,1);}
    }
    recordRunnerEncounter(seg,plan,spawned.filter(o=>!o._removed),segLanes);
  }else validateSegObstacles(seg,segLanes);
  if(seg.group?.getObjectByName?.('urban-contact-shadows')?.userData.g01Material)appendAlleyCrateContacts(seg,obs);
  const ringProb = fProf ? fProf.ringChance : (earlyPhase ? .42 : .32);
  if (rnd() < ringProb) {
    const m = biome === 'dream_clouds' ? mkCherub() : new THREE.Mesh(gRing, mSig);
    const lat = seg.frostSafe ?? segLanes[Math.floor(rnd() * segLanes.length)], ss = Math.min(seg.len - 2, s + 6);
    const sm = seg.sample(ss); m.position.copy(sm.pos).addScaledVector(sm.right, lat).add(new THREE.Vector3(0, 1.15, 0));
    scene.add(ownTrackRoot(m)); sigs.push({ m, seg, s: ss, x: lat });
  }
}


// Shared geometry/material palette: never dispose when a generated mesh is retired.
if (typeof protectTrackResources === "function") protectTrackResources([
  _mCherubRobe, _mCherubWing, _mCherubHalo, _mCherubMembrane, _mCherubEye, mRimLow, mRimHigh, mRimBlock, _mAsylumGlass, _mAsylumIron, _mMedSyringe, _mMedPillA, _mMedPillB, _mBrassBell, _mOrderlySkin, _mOrderlySleeve, _mStrapCloth, _mCopUni, _mCopBadge
]);

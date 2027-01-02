// Shared animation contract for rigged actors. Physics owns world displacement;
// the mixer owns a clean pose, then procedural layers may modify it exactly once.
const ACTOR_CLIPS = Object.freeze({
  idle: ['idle','breathing idle','standing idle'],
  walk: ['walk','walking','walking forward'],
  run: ['run','running','fast run','running forward'],
  sprint: ['sprint','sprinting','fast running'],
  jump: ['jump','jumping','running jump','jump start','jump air'],
  land: ['land','landing','jump land'],
  slide: ['slide','running slide','crouch','crouching','slide loop'],
  stumble: ['stumble','trip','hit reaction','stagger'],
  death: ['death','dying','falling back death'],
  pursue: ['pursue','chase','attack','idle'],
  capture: ['capture','grab','lunge']
});
const ACTOR_ONESHOTS = new Set(['jump','land','stumble','death','capture']);
const HUMANOID_BONES = ['Hips','Spine','Spine1','Spine2','Neck','Head','LeftArm','RightArm','LeftForeArm','RightForeArm',
  'LeftHand','RightHand','LeftUpLeg','RightUpLeg','LeftLeg','RightLeg','LeftFoot','RightFoot','LeftShoulder','RightShoulder'];

function actorNumber(value, fallback=0) { return Number.isFinite(value) ? value : fallback; }

function animationName(name) {
  return String(name || '').toLowerCase().replace(/[^a-z0-9]/g,'');
}
function clipNames(name) {
  return [...new Set([animationName(name), ...String(name || '').split(/[|:/]/).map(animationName)])];
}
function resolveActorClips(clips, overrides = {}) {
  const result = {};
  for (const [state, aliases] of Object.entries(ACTOR_CLIPS)) {
    const wanted = [...(Array.isArray(overrides[state]) ? overrides[state] : []), ...aliases];
    for (const alias of wanted) {
      const found = clips.find(clip => clipNames(clip.name).includes(animationName(alias)));
      if (found) { result[state] = found; break; }
    }
  }
  return result;
}

function canonicalHumanoidBone(name) {
  const key = animationName(String(name || '').split(/[|:/]/).pop()).replace(/^mixamorig\d*/, '');
  return HUMANOID_BONES.find(b => animationName(b) === key) || null;
}

// Store rig rest transforms BEFORE any clip sampling. Also store the last pure
// mixer sample: restore it before mixer.update, including unkeyed joints and
// constant tracks (Three may skip rewriting a property that did not change).
class ActorPoseLayer {
  constructor(root) {
    this.records = [];
    this.bones = Object.create(null);
    this.invalidSamples = 0;
    root.traverse(bone => {
      if (!bone.isBone) return;
      const rest = this.snapshot(bone), clean = this.snapshot(bone);
      this.records.push({bone,rest,clean});
      const info = {bone,baseRx:bone.rotation.x,baseRy:bone.rotation.y,baseRz:bone.rotation.z,baseY:bone.position.y};
      if (bone.name) this.bones[bone.name] = info;
      const canonical = canonicalHumanoidBone(bone.name);
      if (canonical && (!this.bones[canonical] || bone.name === canonical)) this.bones[canonical] = info;
    });
    root.userData.rigBones = this.bones;
  }
  snapshot(bone) {
    return {position:bone.position.clone(),quaternion:bone.quaternion.clone(),scale:bone.scale.clone()};
  }
  copy(target, source) {
    target.position.copy(source.position);
    target.quaternion.copy(source.quaternion);
    target.scale.copy(source.scale);
  }
  restoreClean() { for (const r of this.records) this.copy(r.bone,r.clean); }
  restoreRest() {
    for (const r of this.records) { this.copy(r.bone,r.rest); this.copy(r.clean,r.rest); }
  }
  captureClean() {
    for (const r of this.records) {
      const {position:p,quaternion:q,scale:s} = r.bone;
      if (Number.isFinite(p.x+p.y+p.z+q.x+q.y+q.z+q.w+s.x+s.y+s.z)) {
        this.copy(r.clean,r.bone);
      } else {
        // Invalid samples must never poison the last good pose or disappear
        // into the next frame. Expose this in diagnostics.
        this.invalidSamples++;
        this.copy(r.bone,r.clean);
      }
    }
  }
}

// Root motion belongs to the simulation. Work with cloned clips; never mutate
// the shared GLB cache or the cinematic instances using the original clip.
function inPlacePlayerClip(clip, root) {
  const targets = new Map();
  root.traverse(node => {
    if (canonicalHumanoidBone(node.name) !== 'Hips') return;
    for (let n = node; n && n !== root; n = n.parent) {
      for (const id of [n.name,n.uuid]) if (id) targets.set(id,n === node ? 'hips' : 'root');
    }
  });
  // Some rigs export a named scene root as the animation target.
  for (const id of [root.name,root.uuid,'Root','Armature','root','armature']) if (id) targets.set(id,'root');
  const copy = clip.clone();
  for (const track of copy.tracks) {
    if (!track.name.endsWith('.position') || !track.times.length) continue;
    const target = track.name.slice(0,-'.position'.length);
    const role = targets.get(target) || (canonicalHumanoidBone(target) === 'Hips' ? 'hips' : null);
    if (!role) continue;
    const stride = track.values.length / track.times.length;
    if (stride !== 3 && stride !== 9) continue;
    const valueOffset = stride === 9 ? 3 : 0;
    const axes = role === 'root' ? [0,1,2] : [0,2];
    for (const axis of axes) {
      const fixed = track.values[valueOffset + axis];
      for (let i=0;i<track.times.length;i++) {
        const off = i*stride;
        track.values[off+valueOffset+axis] = fixed;
        if (stride === 9) { track.values[off+axis] = 0; track.values[off+6+axis] = 0; }
      }
    }
  }
  return copy;
}

function inPlaceRootClip(clip, root) {
  const targets = new Set(['root','Root','Armature','armature','hips','Hips']);
  root.traverse(node => {
    const k = animationName(node.name);
    if (k === 'root' || k === 'hips' || canonicalHumanoidBone(node.name) === 'Hips') {
      if (node.name) targets.add(node.name);
      if (node.uuid) targets.add(node.uuid);
    }
  });
  const copy = clip.clone();
  for (const track of copy.tracks) {
    if (!track.name.endsWith('.position') || !track.times.length) continue;
    const target = track.name.slice(0,-'.position'.length);
    if (!targets.has(target) && animationName(target) !== 'root' && canonicalHumanoidBone(target) !== 'Hips') continue;
    const stride = track.values.length / track.times.length;
    if (stride !== 3 && stride !== 9) continue;
    const valueOffset = stride === 9 ? 3 : 0;
    for (const axis of [0,2]) {
      const fixed = track.values[valueOffset + axis];
      for (let i=0;i<track.times.length;i++) {
        const off = i*stride;
        track.values[off+valueOffset+axis] = fixed;
        if (stride === 9) { track.values[off+axis] = 0; track.values[off+6+axis] = 0; }
      }
    }
  }
  return copy;
}

class ActorAnimationController {
  constructor(root, clips = [], {role='player', clipMap={}, inPlaceXZ=false} = {}) {
    this.root = root;
    this.role = role;
    this.inPlaceXZ = !!inPlaceXZ;
    this.pose = new ActorPoseLayer(root);
    this.mixer = new THREE.AnimationMixer(root);
    this.clips = resolveActorClips(clips, clipMap);
    if (role === 'pursuer' && !this.clips.idle && clips.length) this.clips.idle = clips[0];
    this.actions = new Map();
    this.weights = new Map();
    this.transition = null;
    this.state = null;
    this.target = null;
    this.native = false;
    this.currentClip = null;
  }
  resolve(state, speed=0) {
    if (state === 'flight' || state === 'scripted') return {clip:null,native:false,hold:true};
    // Duck is a torso overlay over the unchanged gait, never a sliding clip.
    const gait = speed < .45 ? this.clips.idle : speed < 5.5
      ? this.clips.walk || this.clips.run : this.clips.run || this.clips.walk || this.clips.sprint;
    if (state === 'duck' || (state === 'land' && !this.clips.land) || (state === 'stumble' && !this.clips.stumble)) {
      return {clip:gait || null,native:!!gait,hold:false};
    }
    let clip = this.clips[state];
    if (!clip && ['walk','run','sprint'].includes(state)) {
      clip = this.clips.run || this.clips.walk || this.clips.sprint;
    }
    if (clip) return {clip,native:true,hold:false};
    if (this.role === 'pursuer') return {clip:this.clips.idle || null,native:false,hold:false};
    // For unsupported actions hold a stable pose, never run in mid-air.
    return {clip:this.clips.idle || this.clips.walk || this.clips.run || this.clips.sprint || null,native:false,hold:true};
  }
  getAction(clip) {
    if (!clip) return null;
    if (!this.actions.has(clip)) {
      const prepared = this.role === 'player' ? inPlacePlayerClip(clip,this.root)
        : this.inPlaceXZ ? inPlaceRootClip(clip,this.root) : clip;
      this.actions.set(clip,this.mixer.clipAction(prepared));
    }
    return this.actions.get(clip);
  }
  stopAll() {
    this.mixer.stopAllAction();
    this.weights.clear();
    this.transition = null;
    this.target = null;
    this.pose.restoreRest();
  }
  reset() {
    this.pose.restoreClean();
    this.stopAll();
    this.state = null;
    this.currentClip = null;
    this.native = false;
  }
  update(dt, state, speed=0, options={}) {
    const safeDt = Math.max(0,Math.min(.1,actorNumber(dt)));
    speed = actorNumber(speed);
    this.pose.restoreClean();
    const plan = this.resolve(state,speed);
    const action = this.getAction(plan.clip);
    if (state !== this.state || action !== this.target) {
      const previous = this.target;
      this.state = state;
      this.native = plan.native;
      this.currentClip = plan.clip ? plan.clip.name : null;
      if (!action) {
        this.stopAll();
      } else {
        const fresh = !this.weights.has(action);
        if (fresh || (previous !== action && ACTOR_ONESHOTS.has(state))) action.reset().play();
        action.enabled = true;
        action.paused = false;
        const once = plan.native && this.clips[state] === plan.clip && ACTOR_ONESHOTS.has(state);
        action.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, once ? 1 : Infinity);
        action.clampWhenFinished = once;
        if (fresh) { this.weights.set(action,0); action.setEffectiveWeight(0); }
        // Keep the current locomotion phase when several states resolve to the same clip.
        if (previous !== action) {
          this.target = action;
          this.transition = {from:new Map(this.weights),elapsed:0,duration:Math.max(.01,options.fade ?? .14)};
        }
        if (plan.hold) action.time = Math.min(.08,plan.clip.duration*.15);
        else if (Number.isFinite(options.startTime) && options.startTime > 0 && previous !== action) {
          action.time = Math.min(plan.clip.duration,options.startTime);
        }
      }
    }
    if (action) {
      const oneShot = plan.native && this.clips[state] === plan.clip && ACTOR_ONESHOTS.has(state);
      const locomotion = (['walk','run','sprint'].includes(state) || (['duck','land','stumble'].includes(state) && plan.clip !== this.clips[state] && speed >= .45));
      const cadenceMult = state === 'stumble' && plan.clip !== this.clips.stumble ? .84 : 1;
      const customScale = Number.isFinite(options.timeScale) ? Math.max(0,options.timeScale) : null;
      action.setEffectiveTimeScale(plan.hold ? 0 : customScale !== null ? customScale : locomotion
        ? Math.max(.45,Math.min(2.4,speed / (state === 'walk' || (['duck','land','stumble'].includes(state) && speed < 5.5) ? 5 : 8.5) * cadenceMult))
        : oneShot && state === 'jump' ? Math.max(.25,Math.min(3,plan.clip.duration/.68)) : 1);
      if (this.transition) {
        const tr = this.transition;
        tr.elapsed += safeDt;
        const p = Math.min(1,tr.elapsed/tr.duration);
        for (const [a,w] of tr.from) {
          const weight = w+( (a===action?1:0)-w)*p;
          this.weights.set(a,weight);
          a.setEffectiveWeight(weight);
          if (p === 1 && a !== action) { a.stop(); this.weights.delete(a); }
        }
        if (p === 1) this.transition = null;
      }
      this.mixer.update(safeDt);
      this.pose.captureClean();
    }
    return plan.native;
  }
  dispose() {
    this.reset();
    this.mixer.uncacheRoot(this.root);
    this.actions.clear();
  }
  stats() {
    return {role:this.role,state:this.state,native:this.native,clip:this.currentClip,bones:this.pose.records.length,
      supported:Object.keys(this.clips),activeActions:this.weights.size,invalidSamples:this.pose.invalidSamples};
  }
}

function selectPlayerAnimation({gameState,flight=false,py=0,vy=0,slide=0,stumble=0,speed=0,landing=0,sprint=false}) {
  if (flight) return 'flight';
  if (gameState === 'dead') return 'death';
  if (!['play','title','cutscene','ch2_static'].includes(gameState)) return 'scripted';
  if (py > .045 || vy > .5) return 'jump';
  if (slide > .06) return 'duck';
  if (stumble > 3.1) return 'stumble';
  if (landing > .02) return 'land';
  if (speed < .45) return 'idle';
  if (sprint) return 'sprint';
  return speed < 5.5 ? 'walk' : 'run';
}

// For the procedural jump: distinct push-off, tuck near the apex, leg extension
// on descent. Ground contact fades naturally without a physics or hitbox change.
function playerJumpEnvelope(height, velocity) {
  height = actorNumber(height); velocity = actorNumber(velocity);
  const clamp = n => Math.max(0,Math.min(1,n));
  const air = clamp(height/.28);
  const phase = clamp((9.2-velocity)/18.4);
  const tuck = air * Math.sin(Math.PI*phase);
  const takeoff = air * clamp(1-phase*2.5);
  const landing = air * clamp((phase-.58)/.42);
  return {air,tuck,takeoff,landing};
}

// Original forward running leap. The front knee leads and extends while the
// rear leg folds behind the body, never sweeping out sideways. The arms rise
// through flight and recover into the running cycle. Angles are sagittal.
const RUNNING_JUMP_KEYS = [
  // t, lead thigh, trail thigh, lead shin, trail shin, torso, opposite arm, same arm
  [0,    42,-25,-8,-52,18, 35,-28],
  [.14,  61,-34, 6,-82,15, 65, -5],
  [.34,  64,-22,32,-89,10, 85, 35],
  [.52,  49, -9,25,-68,12, 67, 46],
  [.72,  32,  8,18,-42,18, 35, 25],
  [.88,  17, 28, 8,-25,22,  5, -5],
  [1,     5, 40, 1,-18,19,-12, 29]
];
// Monotone cubic Hermite interpolation: continuous velocity through keys,
// without the overshoot or repeated stops of independently eased segments.
function jumpAngleAt(keys,i,k,u) {
  const a=keys[i-1],b=keys[i],h=b[0]-a[0],sec=(b[k]-a[k])/h;
  const before=i>1?(a[k]-keys[i-2][k])/(a[0]-keys[i-2][0]):sec;
  const after=i<keys.length-1?(keys[i+1][k]-b[k])/(keys[i+1][0]-b[0]):sec;
  const tangent=(x,y)=>x*y<=0?0:2*x*y/(x+y);
  const m0=h*tangent(before,sec),m1=h*tangent(sec,after),u2=u*u,u3=u2*u;
  return (2*u3-3*u2+1)*a[k]+(u3-2*u2+u)*m0+(-2*u3+3*u2)*b[k]+(u3-u2)*m1;
}
// One stride, from foot strike to the next strike of the same foot.
// Columns: time, thigh, shin and toe in player space, upper arm, forearm.
// The ground leg pushes back before heel recovery. The opposite knee and
// elbow drive forward during flight. End tangents wrap at foot strike.
const SPRINT_KEYS = [
  [-.09, 51,  12, 74, -48,  35],
  [0,    26,  -2, 71, -19,  62],
  [.12,  16, -19, 70,  11,  99],
  [.26, -15, -36, 38,  42, 137],
  [.38, -30, -74,  6,  34, 120],
  [.50,  -7,-105,-14,  13,  89],
  [.62,  27, -89,  9, -20,  55],
  [.76,  65, -33, 61, -61,  24],
  [.91,  51,  12, 74, -48,  35],
  [1,    26,  -2, 71, -19,  62],
  [1.12, 16, -19, 70,  11,  99]
];
function sprintStride(cycle){
  const t=actorNumber(cycle)-Math.floor(actorNumber(cycle));
  let i=2;
  while(t>SPRINT_KEYS[i][0])i++;
  const start=SPRINT_KEYS[i-1][0],u=(t-start)/(SPRINT_KEYS[i][0]-start);
  const angle=k=>jumpAngleAt(SPRINT_KEYS,i,k,u);
  return {thigh:angle(1),shin:angle(2),toe:angle(3),arm:angle(4),forearm:angle(5)};
}
function sprintCadence(speed){
  // Full left/right cycles per second. Limit cadence at finale speeds.
  return Math.max(1.9,Math.min(2.65,1.76+.027*actorNumber(speed)));
}

function runningJumpStride(velocity,height) {
  const progress=Math.max(0,Math.min(1,(9.2-actorNumber(velocity))/18.4));
  let i=1;
  while(i<RUNNING_JUMP_KEYS.length-1 && progress>RUNNING_JUMP_KEYS[i][0])i++;
  const a=RUNNING_JUMP_KEYS[i-1],b=RUNNING_JUMP_KEYS[i];
  const u=(progress-a[0])/(b[0]-a[0]);
  const angles=a.slice(1).map((_,k)=>jumpAngleAt(RUNNING_JUMP_KEYS,i,k+1,u));
  const [leadThigh,trailThigh,leadShin,trailShin,torso,oppositeArm,sameArm]=angles;
  return {progress,leadThigh,trailThigh,leadShin,trailShin,torso,oppositeArm,sameArm,
    weight:Math.max(.25,Math.min(1,actorNumber(height)/.22+progress*.8))};
}

// Solve a slightly lowered running stance in the sagittal plane only.
// Coordinates f/u are forward/up; the knee points consistently forward.
// The caller retains the authored lateral component of each bone.
function sagittalDuckKnee(forward,up,upper,lower) {
  if(![forward,up,upper,lower].every(Number.isFinite)||upper<.01||lower<.01)return null;
  const raw=Math.hypot(forward,up);
  if(raw<1e-6)return null;
  const d=Math.max(Math.abs(upper-lower)+1e-6,Math.min(upper+lower-1e-6,raw));
  const f=forward/raw,u=up/raw;
  const along=(upper*upper-lower*lower+d*d)/(2*d);
  const bend=Math.sqrt(Math.max(0,upper*upper-along*along));
  const kf=f*along-u*bend,ku=u*along+f*bend;
  return {upperF:kf,upperU:ku,lowerF:f*d-kf,lowerU:u*d-ku};
}

// A complete patrol stride covers strideLength metres. During the support
// phase the ankle travels backwards by exactly the distance the root advances.
// The other foot swings forwards above the floor. Drive by distance, not time.
function policeStep(cycle, strideLength, legLength) {
  const phase = cycle - Math.floor(cycle), support = .5;
  const half = strideLength * support / 2;
  if (phase < support) return {forward:half-phase*strideLength, lift:0, planted:true};
  const u = (phase-support)/(1-support);
  return {forward:-half+2*half*u, lift:legLength*.23*Math.sin(Math.PI*u), planted:false};
}

// Skeletal lateral lane-change (sidestep) and side-jump kinematics.
// Strictly inert when |pxVel| < 0.12 so straight-line gaits and jump tests remain untouched.
function playerLateralDodgeKinematics(lateralVel, airborne=false) {
  const v = actorNumber(lateralVel);
  if (Math.abs(v) < .12) {
    return {active:false,blend:0,spineRoll:0,headRoll:0,headYaw:0,leadSide:'Right',leadAbduct:0,trailAbduct:0,armOut:0};
  }
  const blend = Math.max(-1, Math.min(1, v / 10.5));
  const air = !!airborne;
  const leadSide = blend >= 0 ? 'Right' : 'Left';
  return {
    active: true,
    blend,
    spineRoll: blend * (air ? 15 : 10),
    headRoll: -blend * (air ? 7 : 4.5),
    headYaw: -blend * (air ? 12 : 8.5),
    leadSide,
    leadAbduct: -blend * (air ? 19 : 13),
    trailAbduct: -blend * (air ? 8 : -5),
    armOut: Math.abs(blend) * (air ? 20 : 12)
  };
}

// Exact continuous-time exponential damping factor: stepping at 20, 30, 60 or 120 FPS
// converges to the same pose over any elapsed simulation interval.
function actorDampFactor(rate, dt) {
  const r = Math.max(0, actorNumber(rate));
  const s = Math.max(0, Math.min(.1, actorNumber(dt)));
  return r <= 0 || s <= 0 ? 0 : 1 - Math.exp(-r * s);
}

// Smooth cornering, fork-branching and free-roam turning anticipation.
function playerTurnKinematics(yawDelta, dt, prevBlend=0) {
  let dYaw = actorNumber(yawDelta);
  const safeDt = Math.max(0, Math.min(.1, actorNumber(dt)));
  let blend = Math.max(-1, Math.min(1, actorNumber(prevBlend)));
  while (dYaw > Math.PI) dYaw -= Math.PI * 2;
  while (dYaw < -Math.PI) dYaw += Math.PI * 2;
  const rate = safeDt > 1e-4 ? Math.max(-6, Math.min(6, dYaw / safeDt)) : 0;
  const target = Math.max(-1, Math.min(1, rate / 2.4));
  blend += (target - blend) * actorDampFactor(11, safeDt);
  if (Math.abs(blend) < .015) return {active:false,blend:Math.abs(blend)<1e-4?0:blend,headYaw:0,neckYaw:0,spineYaw:0,spineRoll:0};
  return {
    active: true,
    blend,
    headYaw: blend * 18,
    neckYaw: blend * 10,
    spineYaw: blend * 12,
    spineRoll: -blend * 6.5
  };
}

// Bounded vertical hip adjustment so the lowest planted foot rests cleanly on the
// track surface without floating or clipping. Never modifies collision hitboxes.
function computeFootGroundAdjust(samples, targetLift=0) {
  if (!Array.isArray(samples) || !samples.length) return 0;
  let minClear = Infinity;
  for (const s of samples) {
    if (!s || !Number.isFinite(s.height)) continue;
    const sole = s.isToe ? .038 : .092;
    minClear = Math.min(minClear, s.height - sole);
  }
  if (!Number.isFinite(minClear)) return 0;
  const lift = actorNumber(targetLift);
  return Math.max(-.18, Math.min(.14, lift - minClear));
}

// Landing weight state: tracks peak downward velocity while airborne and drives
// a deterministic, frame-rate-independent compression and spring-back curve on touchdown.
function createPlayerLandingState() {
  return {impact:0, elapsed:0, duration:.28, prevPy:0, minVy:0};
}
function stepPlayerLandingState(state, dt, height, velocity) {
  const s = state || createPlayerLandingState();
  const safeDt = Math.max(0, Math.min(.1, actorNumber(dt)));
  const pyNow = Math.max(0, actorNumber(height));
  const vyNow = actorNumber(velocity);
  if (pyNow > .045) {
    s.minVy = Math.min(s.minVy, Math.max(-14, vyNow));
    s.impact = 0;
    s.elapsed = 0;
  } else if (s.prevPy > .045 && pyNow <= .02) {
    const impactSpeed = Math.max(Math.abs(s.minVy), Math.abs(vyNow), 3.8);
    const intensity = Math.max(.35, Math.min(1, (impactSpeed - 2.2) / 7.2));
    s.impact = intensity;
    s.duration = .20 + .14 * intensity;
    s.elapsed = Math.min(s.duration * .99, safeDt);
    s.minVy = 0;
  } else if (s.impact > 0) {
    s.elapsed += safeDt;
    if (s.elapsed >= s.duration) {
      s.impact = 0;
      s.elapsed = 0;
    }
  }
  s.prevPy = pyNow;
  return s;
}
function playerLandingKinematics(state, comfort=false) {
  const s = state || createPlayerLandingState();
  if (!(s.impact > 0) || !(s.duration > 1e-4) || s.elapsed >= s.duration) {
    return {active:false, amount:0, hipDropFrac:0, torsoPitch:0, headPitch:0, armOut:0, armBack:0, strideBlend:0};
  }
  const u = Math.max(0, Math.min(1, s.elapsed / s.duration));
  const peak = .22;
  const env = u < peak
    ? Math.pow(u / peak, .65)
    : .5 + .5 * Math.cos(Math.PI * (u - peak) / (1 - peak));
  const amount = s.impact * env;
  if (amount <= .01) {
    return {active:false, amount:0, hipDropFrac:0, torsoPitch:0, headPitch:0, armOut:0, armBack:0, strideBlend:0};
  }
  const scale = comfort ? .58 : 1;
  return {
    active: true,
    amount,
    hipDropFrac: amount * .115 * scale,
    torsoPitch: amount * 19 * scale,
    headPitch: amount * 8 * scale,
    armOut: amount * 20 * scale,
    armBack: amount * 16 * scale,
    strideBlend: u < .35 ? amount * (1 - u / .35) * .45 : 0
  };
}

// Frame-rate-independent lateral dodge smoothing with weight-plant settle on lane arrival.
function createPlayerDodgeState() {
  return {vel:0, prevVel:0, settle:0, settleDir:0};
}
function stepPlayerDodgeState(state, dt, lateralVel, airborne=false) {
  const s = state || createPlayerDodgeState();
  const safeDt = Math.max(0, Math.min(.1, actorNumber(dt)));
  const target = actorNumber(lateralVel);
  const accel = Math.abs(target) > Math.abs(s.vel);
  s.vel += (target - s.vel) * actorDampFactor(accel ? 18 : 12, safeDt);
  if (Math.abs(target) < .05 && Math.abs(s.vel) < .04) s.vel = 0;
  if (!airborne && Math.abs(s.prevVel) > 2.4 && Math.abs(target) < Math.abs(s.prevVel) * .55) {
    const strength = Math.min(1, Math.abs(s.prevVel) / 10.5);
    if (strength > s.settle) {
      s.settle = strength;
      s.settleDir = Math.sign(s.prevVel);
    }
  }
  if (airborne) s.settle = 0;
  else if (s.settle > 0) {
    s.settle *= Math.exp(-9.5 * safeDt);
    if (s.settle < .015) { s.settle = 0; s.settleDir = 0; }
  }
  s.prevVel = target;
  return s;
}
function playerDodgePoseKinematics(state, airborne=false, comfort=false) {
  const s = state || createPlayerDodgeState();
  const base = playerLateralDodgeKinematics(s.vel, airborne);
  const scale = comfort ? .55 : 1;
  const settle = airborne ? 0 : Math.max(0, Math.min(1, actorNumber(s.settle)));
  if (!base.active && settle < .02) {
    return {...base, active:false, plantDropFrac:0, counterRoll:0, settle:0};
  }
  const leanMag = Math.min(1, Math.abs(actorNumber(s.vel)) / 10.5);
  return {
    ...base,
    active: true,
    spineRoll: base.spineRoll * scale,
    headRoll: base.headRoll * scale,
    headYaw: base.headYaw * scale,
    leadAbduct: base.leadAbduct * scale,
    trailAbduct: base.trailAbduct * scale,
    armOut: base.armOut * scale,
    plantDropFrac: airborne ? 0 : (leanMag * .032 + settle * .042) * scale,
    counterRoll: airborne ? 0 : -actorNumber(s.settleDir) * settle * 5.5 * scale,
    settle
  };
}

// Continuous three-stage impact reaction (recoil -> off-balance stagger -> smooth recovery)
// driven directly by the deterministic stumbleT countdown (4.2 -> 0), without altering hit timing.
function playerImpactKinematics(stumbleT, phaseTime=0, comfort=false) {
  const st = actorNumber(stumbleT);
  const pt = actorNumber(phaseTime);
  if (st <= 1.8 || st > 4.25) {
    return {active:false, phase:'none', intensity:0, hipDropFrac:0, torsoPitch:0, spineRoll:0, spineYaw:0, headPitch:0, armFlare:0};
  }
  const age = Math.max(0, 4.2 - st);
  const swayScale = comfort ? .45 : 1;
  const smooth = (a, b, x) => {
    const u = Math.max(0, Math.min(1, (x - a) / Math.max(1e-6, b - a)));
    return u * u * (3 - 2 * u);
  };
  if (age <= .28) {
    const u = age / .28;
    const jolt = Math.sin(Math.PI * Math.pow(u, .65));
    const handoff = smooth(.14, .28, age);
    return {
      active: true,
      phase: 'recoil',
      intensity: Math.max(jolt, handoff),
      hipDropFrac: (.085 * jolt + .055 * handoff) * (comfort ? .68 : 1),
      torsoPitch: -14 * jolt * (1 - handoff) + 20 * handoff,
      spineRoll: (-14 * jolt * (1 - handoff) + Math.sin(pt * 11) * 9 * handoff) * swayScale,
      spineYaw: 15 * jolt * (1 - handoff) * swayScale,
      headPitch: (-12 * jolt * (1 - handoff) + 8 * handoff) * swayScale,
      armFlare: (32 * jolt * (1 - handoff) + 22 * handoff) * swayScale
    };
  }
  if (age <= 1.10) {
    const u = (age - .28) / .82;
    const amp = 1 - .45 * u;
    return {
      active: true,
      phase: 'stagger',
      intensity: amp,
      hipDropFrac: .055 * amp * (comfort ? .68 : 1),
      torsoPitch: 20 * amp,
      spineRoll: Math.sin(pt * 11) * 9 * amp * swayScale,
      spineYaw: Math.cos(pt * 7.5) * 6 * amp * swayScale,
      headPitch: 8 * amp * swayScale,
      armFlare: 22 * amp * swayScale
    };
  }
  const rec = .5 + .5 * Math.cos(Math.PI * Math.min(1, (age - 1.10) / 1.30));
  const amp = .55 * rec;
  if (amp <= .01) {
    return {active:false, phase:'none', intensity:0, hipDropFrac:0, torsoPitch:0, spineRoll:0, spineYaw:0, headPitch:0, armFlare:0};
  }
  return {
    active: true,
    phase: 'recovery',
    intensity: amp,
    hipDropFrac: .055 * amp * (comfort ? .68 : 1),
    torsoPitch: 20 * amp,
    spineRoll: Math.sin(pt * 11) * 9 * amp * swayScale,
    spineYaw: Math.cos(pt * 7.5) * 6 * amp * swayScale,
    headPitch: 8 * amp * swayScale,
    armFlare: 22 * amp * swayScale
  };
}

// Three-stage skeletal kinematics for 180-degree emergency brake, recoil crouch & turn-around (skid_turn).
function playerSkidTurnKinematics(skidTime) {
  const bt = Math.max(0, actorNumber(skidTime));
  const smooth = (a, b, x) => {
    const t = Math.max(0, Math.min(1, (x - a) / Math.max(1e-6, b - a)));
    return t * t * (3 - 2 * t);
  };
  if (bt < .85) {
    const p = smooth(0, .55, bt);
    return {phase:'brake',duck:.62*p,torsoBack:14*p,twistYaw:0,armSpread:34*p,headPitch:-8*p};
  }
  if (bt < 1.65) {
    const p = smooth(.85, 1.18, bt);
    return {phase:'recoil',duck:.62+.28*p,torsoBack:14*(1-p),twistYaw:12*p,armSpread:34-12*p,headPitch:-8+22*p};
  }
  const p = smooth(1.65, 2.45, bt);
  const whip = Math.sin(Math.min(1, (bt - 1.65) / .65) * Math.PI);
  return {phase:'pivot',duck:.90*(1-p*.82),torsoBack:0,twistYaw:12*(1-p)+26*whip,armSpread:22*(1-p),headPitch:14*(1-p)};
}


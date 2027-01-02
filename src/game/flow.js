// Level application, lane/modifier helpers, run lifecycle (reset, start, hurt, die, win)
function applyLevel(n) {
  LV = n;
  const c = LVC[n];
  if (!c.freefall && typeof cleanupFreefall === 'function' && typeof FF !== 'undefined' && FF.active) {
    cleanupFreefall();
  }
  GOAL = c.goal;
  bgBase.setHex(c.bg);
  scene.fog.density = c.fog;
  baseHemi = c.hemi[2];
  hemi.color.setHex(c.hemi[0]);
  hemi.groundColor.setHex(c.hemi[1]);
  moonL.color.setHex(c.moon);
  bgFlash.setHex(c.flash);

  mGround.color.setHex(c.ground);
  mGround.emissive.setHex(c.emissive);
  mTrail.color.setHex(c.trail);
  mTrail.emissive.setHex(c.emissive);
  mSide.color.setHex(c.side);
  mStone.color.setHex(c.stone);
  mBark.color.setHex(c.bark);
  mBone.color.setHex(c.bone);
  mBlack.color.setHex(c.black);
  mEye.color.setHex(c.eye);
  mSig.color.setHex(c.sig);
  mCloak.color.setHex(c.cloak);
  mHood.color.setHex(c.hood);
  lampL.color.setHex(c.lamp);

  const isIndoor = c.biome === 'ward' || c.biome === 'twisted' || c.biome === 'dream_jacob';
  skyGroup.visible = !isIndoor && !c.daylight && (c.biome === 'woods' || c.biome === 'courtyard' || !!c.hasSky);
  for (const h of horns) h.visible = c.biome === 'woods';
  setPursuerMode(c.pursuer || 'eldritch');
  updatePlayerAppearance(c.charForm || 'adult');
  lamp.visible = !c.daylight;
  weaponGroup.visible = !!c.hasWeapon;
  $('hudLabel').textContent = (typeof tLevel === 'function' && tLevel(c, 'hudLabel')) || c.hudLabel || (typeof tUI === 'function' ? tUI('hudDefaultDist') : 'Distance to Safety');
  try { best = +localStorage.getItem('oldone-best' + n) || 0; } catch (e) {}
  if (typeof focusLevelAssets === 'function') {
    const aliases = {act4_1_ward:'ward',act4_2_twisted:'twisted',act4_3_courtyard:'courtyard'};
    const index = STORY_ORDER.findIndex(ch => ch.id === activeStoryChapterId);
    const nextId = index >= 0 ? STORY_ORDER[index + 1]?.id : null;
    const nextCfg = nextId ? LVC.find(level => level.id === (aliases[nextId] || nextId)) : null;
    focusLevelAssets(c, nextCfg, false);
  }
}

let beatT = 0, nextHit = 0, nextCrack = 10, crackLeft = 0;
// Use the same storage as camB (see state.js).
var spiralRoll = 0;
let twistedSpiralLeft = 0, nextTwistedEvent = 8, twistedLastKind = 'crack', twistedComboDone = false;
const _tmpColA = new THREE.Color(), _tmpColB = new THREE.Color(), _tmpColC = new THREE.Color();

function getSegLanes(seg) {
  return (typeof LANE_LAYOUTS !== 'undefined' && LANE_LAYOUTS[(seg && seg.lanes) || 3]) || LANES;
}

function getCurrentLaneX() {
  const ls = getSegLanes(curSeg);
  // A lane index must remain an integer even after unusual input/reset
  // sequences. Never let an undefined target propagate NaN into collision.
  lane=normalizeRunnerLaneIndex(lane,ls.length);
  return ls[lane];
}

// Only used for lane-runner controllers. Recover invalid motion before it
// reaches a collision query or a world/camera transform; valid state is untouched.
function recoverRunnerMotion(){
  const targetX=getCurrentLaneX();
  if(!Number.isFinite(px)||!Number.isFinite(pxVel)){px=targetX;pxVel=0;}
  if(!Number.isFinite(py)||!Number.isFinite(vy)){py=0;vy=0;slide=0;}
  if(!Number.isFinite(segS))segS=0;
}
function clampLaneToSeg(seg, prevSeg) {
  const ls = getSegLanes(seg);
  if (prevSeg) {
    const prevLs = getSegLanes(prevSeg);
    if (prevLs.length === ls.length) {
      // Same lane layout: preserve the player's chosen lane (never snap back to laggy px!)
      lane = normalizeRunnerLaneIndex(lane,ls.length);
      return;
    }
    // Lane count changed (e.g. 3 -> 2): map from the player's INTENDED lane X, not laggy px
    const targetX = prevLs[normalizeRunnerLaneIndex(lane,prevLs.length)];
    let best = 0, bestD = 1e9;
    for (let i = 0; i < ls.length; i++) {
      const d = Math.abs(ls[i] - targetX);
      if (d < bestD) { bestD = d; best = i; }
    }
    lane = best;
    return;
  }
  lane = normalizeRunnerLaneIndex(lane,ls.length);
}

function getActiveMods() {
  const c = curCfg();
  const m = (curSeg && curSeg.mods) || {};
  const tremorInvert = crackLeft > 0;
  return {
    cracks: !!(c.hasCracks || m.cracks),
    spiral: !!(c.spiralGravity || m.spiral || twistedSpiralLeft > 0),
    invertLR: !!(m.invertLR || tremorInvert),
    invertUD: !!(m.invertUD || tremorInvert)
  };
}

let runEpoch = 0;
const runTimers = new Set();
function scheduleRunTask(callback, delay) {
  const epoch = runEpoch;
  const timer = setTimeout(() => {
    runTimers.delete(timer);
    if (epoch === runEpoch) callback();
  }, delay);
  runTimers.add(timer);
  return timer;
}
function cancelRunTask(timer) {
  clearTimeout(timer);
  runTimers.delete(timer);
}
function beginRunSession() {
  ++runEpoch;
  for (const timer of runTimers) clearTimeout(timer);
  runTimers.clear();
  _dieTimer = null;
}

let _dieTimer = null;
let activeStoryChapterId = null;
let debugRun = false;
// Menu bindings, personal records and retries all use the existing level IDs.
// A standalone start deliberately clears the narrative ID before track creation.
const CLASSIC_RUNS = Object.freeze({
  go:0, goClassicCh1:4, goClassicCh2:5, goClassicCh3:6,
  goClassicShutter:8, goClassicCalling:11, go2:1, go3:2, go4:3
});
function usesClassicArt(){return activeStoryChapterId===null;}
let _checkpointLv = -1;
let _checkpointDist = 0;
let checkpointSnapshot = null;

function supportsCheckpoint(cfg) {
  return (!cfg.endingOnWin || cfg.id==='act4_finale') && !cfg.freefall && !cfg.freeRoam && !cfg.editorLevel && !cfg.graphMap && !cfg.customMapUrl;
}

function captureRunCheckpoint(distance=Math.floor(GOAL * .5)) {
  _checkpointLv = LV;
  _checkpointDist = distance;
  checkpointSnapshot = {
    distance: _checkpointDist,
    timeLeft,
    route: typeof captureForkCheckpoint === 'function' ? captureForkCheckpoint() : null
  };
  if (typeof runTrace !== 'undefined' && runTrace) checkpointSnapshot.seed = runTrace.seed;
  if (typeof horrorDirector !== 'undefined') checkpointSnapshot.director = horrorDirector.checkpoint();
  if (typeof intrusiveMemories !== 'undefined') checkpointSnapshot.memories = intrusiveMemories.checkpoint();
  if(typeof finalRun!=='undefined'&&finalRun)checkpointSnapshot.finalRoad=captureFinalRoadCheckpoint();
}
function clearRunCheckpoint() {
  _checkpointLv = -1;
  _checkpointDist = 0;
  checkpointSnapshot = null;
}

function reset(startDist = 0, options = {}) {
  if(typeof clearSirensCapture==='function')clearSirensCapture();
  beginRunSession();
  debugRun = !!options.debug;
  const checkpoint = startDist > 0 && startDist === checkpointSnapshot?.distance;
  const seed = options.seed ?? (checkpoint ? checkpointSnapshot.seed : null) ?? freshRunSeed();
  beginRunTrace(seed, startDist, checkpoint);
  segId = 0; // Finale animation phases also depend on segment identity.
  if(typeof runnerSprint!=='undefined')runnerSprint.reset();
  if(typeof resetHudCache==='function')resetHudCache();
  if(typeof clearFrostNotice==='function')clearFrostNotice();
  if (typeof resetWeaponRun === 'function') resetWeaponRun();
  if (typeof clearTouchGesture === 'function') clearTouchGesture();
  if (typeof stopVideoCutscene === 'function') stopVideoCutscene(false);
  if ($('cutscene')) {
    $('cutscene').classList.remove('on', 'daylight');
    if (typeof activeCutsceneDone !== 'undefined') activeCutsceneDone = null;
  }
  if ($('gameOverBanner')) $('gameOverBanner').classList.remove('on');
  if (typeof resetTutorialRunState === 'function') resetTutorialRunState();
  if (typeof resetForkState === 'function') resetForkState(false);
  if (startDist > 0 && checkpointSnapshot && typeof restoreForkCheckpoint === 'function') restoreForkCheckpoint(checkpointSnapshot.route);
  if (typeof resetFlightPresentation === 'function') resetFlightPresentation();
  if (typeof resetActorAnimations === 'function') resetActorAnimations();
  if (typeof resetHorrorDirector === 'function') resetHorrorDirector(checkpoint ? checkpointSnapshot.director : null);
  if (typeof resetIntrusiveMemories === 'function') resetIntrusiveMemories(checkpoint ? checkpointSnapshot.memories : null);
  paused = false;
  if ($('pauseOv')) $('pauseOv').classList.remove('on');
  if ($('airHud')) {
    $('airHud').style.display = 'none';
    $('airHud').classList.remove('low');
  }
  if ($('swimDir')) {
    $('swimDir').textContent = '';
    $('swimDir').className = '';
  }
  phase = t = dist = deathT = beatT = nextHit = crackLeft = spiralRoll = twistedSpiralLeft = slide = inv = py = vy = px = pxVel = flyVx = flyVy = timeLeft = flash = slow = stumbleT = 0;
  if (startDist > 0 && startDist < GOAL) {
    dist = startDist;
  } else if (LV !== _checkpointLv) {
    clearRunCheckpoint();
    _checkpointLv = LV;
  }
  lastDeathCause = '';
  stamina = 1;
  staminaExhausted = false;
  crouching = false;
  crouchBlend = 0;
  policeDist = 26;
  frVx = 0;
  frVz = 0;
  frFacing = 0;
  frX = 0;
  frZ = 0;
  frYaw = 0;
  frCamYaw = 0;
  frCamPitch = .26;
  frCops = [];
  copStamina = 1;
  copExhausted = false;
  copSprinting = false;
  copGrabT = 0;
  twistedComboDone = false;
  twistedLastKind = 'crack';
  nextTwistedEvent = 7 + rnd('events') * 4;
  timeLeft = startDist > 0 && checkpointSnapshot && curCfg().timeLimit
    ? checkpointSnapshot.timeLeft : (curCfg().timeLimit || 0);
  for (const k in keysDown) keysDown[k] = false;
  if (curCfg().flight) py = 3.6;
  nextCrack = 9 + rnd('events') * 6;
  dread = .45;
  lane = 1;
  speed = curCfg().startAtBase ? curCfg().base : 8;
  P.rotation.set(0, 0, 0);
  P.scale.setScalar(1);
  P.visible = true;
  bedGroup.visible = false;
  finaleCaptureGroup.visible = false;
  if (typeof resetCh2Static === 'function') resetCh2Static();
  for (const b of bullies) b.g.rotation.y = 0;
  for (const c of cops) c.g.rotation.y = 0;
  wardShadowGroup.position.set(0, 0, 0);
  rainLines.visible = false;
  if ($('turnHint')) {
    $('turnHint').classList.remove('on');
    $('turnHint').textContent = '';
  }
  const mb = $('modBadge');
  if (mb) mb.style.display = 'none';
  const sh = $('staminaHud');
  if (sh) sh.style.display = curCfg().freeRoam ? 'block' : 'none';
  const dl = $('dreadLabel');
  if (dl) dl.textContent = curCfg().freeRoam
    ? (typeof tUI === 'function' ? tUI('hudPoliceProx') : 'Police Proximity')
    : (typeof tUI === 'function' ? tUI('hudDread') : 'Dread');
  if ($('bar')) $('bar').style.background = curCfg().freeRoam
    ? 'linear-gradient(90deg, #2a6aff, #ff2a2a)'
    : 'linear-gradient(90deg, #3b5b57, var(--blood))';
  if (curCfg().freefall && typeof initFreefall === 'function') {
    if (typeof clearTrack === 'function') clearTrack();
    initFreefall();
    return;
  }
  initTrack(startDist);
  if (typeof releaseDetachedMixers === 'function') releaseDetachedMixers();
  clampLaneToSeg(curSeg);
  if (curCfg().freeRoam && curSeg) {
    const sm0 = curSeg.sample(segS);
    frX = sm0.pos.x;
    frZ = sm0.pos.z;
    frYaw = sm0.yaw;
    frCamYaw = sm0.yaw;
    const f0 = fwdVec(sm0.yaw), r0 = rightVec(sm0.yaw);
    policeDist = 28;
    frCops = cops.map((c, idx) => {
      const off = c.cx != null ? c.cx : (idx === 0 ? -1.8 : 1.8);
      return {
        x: frX - f0.x * (28 + idx * 1.8) + r0.x * off,
        z: frZ - f0.z * (28 + idx * 1.8) + r0.z * off,
        yaw: sm0.yaw,
        off
      };
    });
  }
}

function start(n = LV, fromCheckpoint = false, chapterId = null, options = {}) {
  const sameRun = n === LV && chapterId === activeStoryChapterId;
  activeStoryChapterId = chapterId;
  if (document.activeElement) document.activeElement.blur();
  hideGameOverScreen();
  audio();
  const targetCfg = LVC[n] || curCfg();
  const useCp = sameRun && fromCheckpoint && checkpointsEnabled && supportsCheckpoint(targetCfg) && n === _checkpointLv && _checkpointDist > 0;
  applyLevel(n);
  if (!useCp) { clearRunCheckpoint(); _checkpointLv = n; }
  reset(useCp ? _checkpointDist : (options.offset || 0), options);
  state = 'play';
  if(targetCfg.id==='ch3_police_escape'&&curSeg?.schoolExit&&!options.retry)beginSirensOpening();
  $('goNext').style.display = 'none';
  $('ov').classList.add('off');
  syncHudVisibility();
}

function retryRun(n = LV, fromCheckpoint = false, restartLevel = false) {
  const options = debugRun && n === LV ? { debug: true, seed: runTrace.seed, offset: restartLevel ? 0 : runTrace.offset } : {};
  start(n, fromCheckpoint, n === LV ? activeStoryChapterId : null, {...options,retry:true});
}

function prepareStoryRun(chapterId) {
  activeStoryChapterId = chapterId;
  clearRunCheckpoint();
}

function startCampaign() {
  prepareStoryRun('ch1_alley');
  if (document.activeElement) document.activeElement.blur();
  audio();
  applyLevel(4);
  reset();
  playCutscene('ch1_intro', () => {
    state = 'play';
  });
}

function startChapter2() {
  prepareStoryRun('ch2_to_school');
  if (document.activeElement) document.activeElement.blur();
  audio();
  applyLevel(5);
  reset();
  playCutscene('ch2_intro', () => {
    state = 'play';
  });
}

function startChapter3() {
  prepareStoryRun('ch3_police_escape');
  if (document.activeElement) document.activeElement.blur();
  audio();
  applyLevel(6);
  reset();
  playCutscene('ch3_intro', beginSirensOpening);
}

function startCh3FreeRoam() {
  prepareStoryRun(null);
  if (document.activeElement) document.activeElement.blur();
  audio();
  applyLevel(15);
  reset();
  playCutscene('ch3_freeroam_intro', () => {
    state = 'play';
  });
}

function startAct2(phaseIdx) {
  if (document.activeElement) document.activeElement.blur();
  audio();
  const lv = phaseIdx === 0 ? 14 : phaseIdx === 2 ? 16 : 6 + phaseIdx;
  prepareStoryRun(LVC[lv].id);
  applyLevel(lv);
  reset();
  playCutscene('act2_' + phaseIdx + '_intro', () => {
    state = 'play';
  });
}

function startAct3(phaseIdx) {
  if (document.activeElement) document.activeElement.blur();
  audio();
  const lv = 10 + phaseIdx; // 1->11, 2->12
  prepareStoryRun(LVC[lv].id);
  applyLevel(lv);
  reset();
  playCutscene('act3_' + phaseIdx + '_intro', () => {
    state = 'play';
  });
}

function startAct4(phaseIdx) {
  if (document.activeElement) document.activeElement.blur();
  audio();
  const map = {
    1: [1, 'act4_1_intro', 'act4_1_ward'],
    2: [2, 'act4_2_intro', 'act4_2_twisted'],
    3: [3, 'act4_3_intro', 'act4_3_courtyard'],
    4: [17, 'act4_4_intro', 'act4_4_shore'],
    5: [13, 'act4_finale_intro', 'act4_finale']
  };
  const [lv, csId, chapterId] = map[phaseIdx] || map[1];
  prepareStoryRun(chapterId);
  applyLevel(lv);
  reset();
  playCutscene(csId, () => {
    state = 'play';
  });
}

function startAct4Finale() {
  startAct4(5);
}

function hurt(source = 'obs_low') {
  if (immortal) return;
  if(typeof runnerSprint!=='undefined')runnerSprint.cancel();
  if (curCfg().flight && typeof triggerFlightHitJolt === 'function') triggerFlightHitJolt();
  if (curCfg().freeRoam) {
    if (source === 'patrol_cop' || source === 'pursuer_caught') {
      // Held briefly (~0.55s) by the officer before breaking free
      copGrabT = .55;
      inv = 1.5;
      shake = .95;
      flash = .92;
      slow = .45;
      thump(.75);
      return;
    }
    inv = 1.5;
    shake = .55;
    flash = .7;
    slow = .5;
    thump(.5);
    return;
  }
  // Spikes / rusted torture hooks are telegraphed lethal hazards
  if (source === 'obs_spikes' || source === 'chain_hook') {
    dread = 1;
    shake = .95;
    flash = 1;
    die(null, 'obs_spikes');
    return;
  }
  if (source === 'patrol_cop' || source === 'pursuer_caught') {
    copGrabT = .55;
    dread += .28;
    inv = 1.5;
    shake = .95;
    flash = .92;
    slow = .65;
    thump(.75);
    if (dread >= 1) die(null, 'pursuer_caught');
    return;
  }

  // Second collision while still recovering from a stumble is fatal (with exact collision cause)
  if (stumbleT > 0 && !curCfg().flight) {
    dread = 1;
    shake = .9;
    flash = 1;
    die(null, source);
    return;
  }

  // First collision: stumble! Light shake, monster steps closer (+dread), ~1.5s invulnerability to recover
  const dp = typeof getDifficultyPreset === 'function' ? getDifficultyPreset() : { dreadMult: 1.0 };
  const beforeHit=dread;
  dread = curCfg().flight ? flightImpact(dread,'collision',dp.dreadMult) : dread + .28 * dp.dreadMult;
  if (dread >= 1) {
    if (screenShakeEnabled && !reduceMotion) shake = .85;
    if (!reduceFlashes) flash = 1;
    die(null, 'dread_max');
    return;
  }
  if(curCfg().biome==='dream_frost')showFrostNotice(beforeHit,dread,false);
  stumbleT = 4.2;
  inv = 1.5;
  if (screenShakeEnabled && !reduceMotion) shake = .52;
  if (!reduceFlashes) flash = .65;
  slow = .5;
  thump(.5);
}

// Persisted settings (graphics quality, touch sensitivity, mute) & Story Campaign Progression
let touchSens = 1.0;
let gfxQuality = 'high';

const STORY_ORDER = [
  { id: 'ch1_alley', btn: 'goCh1', startFn: () => startCampaign() },
  { id: 'ch2_to_school', btn: 'goCh2', startFn: () => startChapter2() },
  { id: 'ch3_police_escape', btn: 'goCh3', startFn: () => startChapter3() },
  { id: 'act2_0_freefall', btn: 'goA2_0', startFn: () => startAct2(0) },
  { id: 'act2_1_jacob', btn: 'goA2_1', startFn: () => startAct2(1) },
  { id: 'act2_2_frost', btn: 'goA2_2', startFn: () => startAct2(2) },
  { id: 'act2_3_clouds', btn: 'goA2_3', startFn: () => startAct2(3) },
  { id: 'act2_4_cracks', btn: 'goA2_4', startFn: () => startAct2(4) },
  { id: 'act3_1_calling', btn: 'goA3_1', startFn: () => startAct3(1) },
  { id: 'act3_2_swamp_escape', btn: 'goA3_2', startFn: () => startAct3(2) },
  { id: 'act4_1_ward', btn: 'goA4_1', startFn: () => startAct4(1) },
  { id: 'act4_2_twisted', btn: 'goA4_2', startFn: () => startAct4(2) },
  { id: 'act4_3_courtyard', btn: 'goA4_3', startFn: () => startAct4(3) },
  { id: 'act4_4_shore', btn: 'goA4_4', startFn: () => startAct4(4) },
  { id: 'act4_finale', btn: 'goA4_F', startFn: () => startAct4(5) }
];

function getStoryProgress() {
  try {
    const raw = localStorage.getItem('oldone-progress');
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr : [];
  } catch (e) { return []; }
}

function markChapterCompleted(levelId) {
  if (debugRun || !STORY_ORDER.some(ch => ch.id === levelId)) return;
  // Retain legacy entries without guessing whether ward/twisted/courtyard were classic or campaign.
  const done = new Set(getStoryProgress());
  done.add(levelId);
  try { localStorage.setItem('oldone-progress', JSON.stringify([...done])); } catch (e) {}
  syncStoryProgressUI();
}

function completeActiveStoryChapter() {
  markChapterCompleted(activeStoryChapterId);
}

function getNextStoryChapter() {
  const done = new Set(getStoryProgress());
  for (const ch of STORY_ORDER) {
    if (!done.has(ch.id)) return ch;
  }
  return STORY_ORDER[0];
}

function continueStory() {
  const next = getNextStoryChapter();
  if (next && next.startFn) next.startFn();
}

function syncStoryProgressUI() {
  const done = new Set(getStoryProgress());
  const next = getNextStoryChapter();
  const nextIdx = STORY_ORDER.findIndex(c => c.id === next.id);
  STORY_ORDER.forEach((ch, idx) => {
    const b = $(ch.btn);
    if (!b) return;
    b.classList.toggle('chap-done', done.has(ch.id));
    b.classList.toggle('chap-future', idx > nextIdx);
  });
  const cta = $('goContinueStory');
  if (cta) {
    const nextBtn = $(next.btn);
    const nextName = nextBtn ? nextBtn.textContent.trim() : '';
    const prefix = typeof tUI === 'function' ? tUI('btnContinueStory') : 'Continuar a história';
    cta.textContent = nextName ? `${prefix} · ${nextName}` : prefix;
  }
}

function syncMuteUI() {
  const onLbl = typeof tUI === 'function' ? tUI('soundOn') : 'Som';
  const offLbl = typeof tUI === 'function' ? tUI('soundOff') : 'Mudo';
  const hm = $('muteHudBtn');
  if (hm) {
    hm.textContent = muted ? '🔇' : '🔊';
    hm.setAttribute('aria-pressed', muted ? 'true' : 'false');
    hm.setAttribute('aria-label', muted ? offLbl : onLbl);
  }
  const mm = $('muteMenuBtn');
  if (mm) {
    mm.textContent = (muted ? '🔇 ' : '🔊 ') + (muted ? offLbl : onLbl);
    mm.setAttribute('aria-pressed', muted ? 'true' : 'false');
  }
}

function toggleMute(force) {
  muted = typeof force === 'boolean' ? force : !muted;
  if (drone) drone.gain.value = muted ? 0 : (paused ? .018 : .05);
  try { localStorage.setItem('oldone-muted', muted ? '1' : '0'); } catch (e) {}
  syncMuteUI();
}

function syncImmortalUI() {
  const active = !!immortal;
  const immEl = $('immBadge');
  if (immEl) immEl.style.display = active ? '' : 'none';
  const chk = $('setImmortal');
  if (chk) chk.checked = active;
  const btn = $('btnImmortalPause');
  if (btn) {
    btn.textContent = typeof tUI === 'function'
      ? tUI(active ? 'btnImmortalOn' : 'btnImmortalOff')
      : (active ? 'Modo imortal: ATIVADO' : 'Modo imortal: desativado');
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    btn.classList.toggle('immortal-on', active);
  }
}

function setImmortalMode(force) {
  immortal = typeof force === 'boolean' ? force : !immortal;
  if (immortal && typeof dread === 'number') dread = Math.min(dread, .2);
  safeStorageSet('oldone-immortal', immortal ? '1' : '0');
  syncImmortalUI();
  return immortal;
}

function safeStorageGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function safeStorageSet(k, v) { try { localStorage.setItem(k, String(v)); } catch (e) {} }
function safeStorageRemove(k) { try { localStorage.removeItem(k); } catch (e) {} }

function syncMenuRecords() {
  const classicMap = Object.entries(CLASSIC_RUNS);
  const loc = typeof getLang === 'function' ? getLang() : 'pt-BR';
  for (const [btnId, lvIdx] of classicMap) {
    const b = $(btnId);
    if (!b) continue;
    const saved = +safeStorageGet('oldone-best' + lvIdx) || 0;
    if (saved > 0) {
      b.dataset.best = '★ ' + Math.floor(saved).toLocaleString(loc) + ' m';
    } else {
      delete b.dataset.best;
    }
  }
}

function resetSavedProgress() {
  safeStorageRemove('oldone-progress');
  safeStorageRemove('oldone-fragments');
  safeStorageRemove('oldone-tut-done');
  for (let i = 0; i < (typeof LVC !== 'undefined' ? LVC.length : 20); i++) {
    safeStorageRemove('oldone-best' + i);
  }
  best = 0;
  if (typeof TUT !== 'undefined') {
    TUT.done = false;
    for (const k in TUT.seen) TUT.seen[k] = false;
  }
  syncStoryProgressUI();
  if (typeof resetForkState === 'function') resetForkState(false);
  if (typeof resetIntrusiveMemories === 'function') resetIntrusiveMemories(null, true);
  if (typeof syncFragmentsUI === 'function') syncFragmentsUI();
  if (typeof syncMenuRecords === 'function') syncMenuRecords();
}

function applySettings() {
  const g = safeStorageGet('oldone-gfx');
  if (g === 'low' || g === 'high' || g === 'auto') gfxQuality = g;
  else if (typeof defaultGraphicsQualityMode === 'function') gfxQuality = defaultGraphicsQualityMode();
  const ts = parseFloat(safeStorageGet('oldone-touch-sens'));
  if (!isNaN(ts) && ts >= 0.5 && ts <= 2.0) touchSens = ts;
  if (safeStorageGet('oldone-muted') === '1') muted = true;
  reduceMotion = safeStorageGet('oldone-reduce-motion') === '1';
  highContrast = safeStorageGet('oldone-high-contrast') === '1';
  screenShakeEnabled = safeStorageGet('oldone-shake') !== '0';
  reduceFlashes = safeStorageGet('oldone-reduce-flashes') === '1';
  if (typeof syncImpossibleArchitecture === 'function') syncImpossibleArchitecture();
  largeText = safeStorageGet('oldone-large-text') === '1';
  const sv = parseFloat(safeStorageGet('oldone-sfx-vol'));
  if (!isNaN(sv) && sv >= 0 && sv <= 1) sfxVol = sv;
  const mv = parseFloat(safeStorageGet('oldone-music-vol'));
  if (!isNaN(mv) && mv >= 0 && mv <= 1) musicVol = mv;
  const dm = safeStorageGet('oldone-diff');
  if (dm === 'story' || dm === 'normal' || dm === 'nightmare') difficultyMode = dm;
  checkpointsEnabled = safeStorageGet('oldone-checkpoints') !== '0';
  immortal = safeStorageGet('oldone-immortal') === '1';
  if (immortal && typeof dread === 'number') dread = Math.min(dread, .2);

  if (typeof applyGraphicsQuality === 'function') applyGraphicsQuality(gfxQuality);
  document.body.classList.toggle('high-contrast', !!highContrast);
  document.body.classList.toggle('large-text', !!largeText);
  document.body.classList.toggle('reduce-motion', !!reduceMotion);
  if (typeof drone !== 'undefined' && drone) {
    drone.gain.value = muted ? 0 : (paused ? .018 : .05) * musicVol;
  }
  if ($('setGfx')) $('setGfx').value = gfxQuality;
  if ($('setTouch')) $('setTouch').value = String(touchSens);
  if ($('setReduceMotion')) $('setReduceMotion').checked = reduceMotion;
  if ($('setHighContrast')) $('setHighContrast').checked = highContrast;
  if ($('setShake')) $('setShake').checked = screenShakeEnabled;
  if ($('setReduceFlashes')) $('setReduceFlashes').checked = reduceFlashes;
  if ($('setLargeText')) $('setLargeText').checked = largeText;
  if ($('setSfxVol')) $('setSfxVol').value = String(Math.round(sfxVol * 100));
  if ($('setMusicVol')) $('setMusicVol').value = String(Math.round(musicVol * 100));
  if ($('setDiff')) $('setDiff').value = difficultyMode;
  if ($('setCheckpoints')) $('setCheckpoints').checked = checkpointsEnabled;
  syncMuteUI();
  syncImmortalUI();
  syncStoryProgressUI();
  if (typeof syncMenuRecords === 'function') syncMenuRecords();
}

function syncHudVisibility() {
  const h = $('hud');
  if (!h) return;
  const menuOpen = $('ov') && !$('ov').classList.contains('off');
  const goOpen = $('gameOverOv') && $('gameOverOv').open;
  const cutOpen = $('cutscene') && $('cutscene').classList.contains('on');
  const dbgOpen = $('debugOv') && $('debugOv').classList.contains('on');
  const show = state === 'play' && !paused && !menuOpen && !goOpen && !cutOpen && !dbgOpen;
  h.classList.toggle('on', show);
  if(!show&&typeof clearOrdinaryBranchControls==='function')clearOrdinaryBranchControls();
  if(typeof syncRunnerSprintHud==='function')syncRunnerSprintHud(show);
  const immEl = $('immBadge');
  if (immEl) immEl.style.display = immortal ? '' : 'none';
  if (typeof syncRouteHud === 'function') syncRouteHud();
}

function hideGameOverScreen() {
  const dlg = $('gameOverOv');
  if (dlg && dlg.open) {
    dlg.close();
    dlg.returnValue = '';
  }
  syncHudVisibility();
}

function showGameOverScreen({ title, causeText = '', sub = '', distM = null, goalM = null, bestM = null, isNewBest = false, showStats = true, retryLv = LV, nextLabel = null, onNext = null } = {}) {
  const dlg = $('gameOverOv');
  if (!dlg) return;
  if ($('turnHint')) {
    $('turnHint').classList.remove('on');
    $('turnHint').textContent = '';
  }
  if ($('tutBanner')) $('tutBanner').classList.remove('on');
  if (typeof syncMemoryCue === 'function') syncMemoryCue(null);
  if ($('airHud')) {
    $('airHud').style.display = 'none';
    $('airHud').classList.remove('low');
  }
  if ($('goTitle')) $('goTitle').textContent = title || '';
  if ($('goCause')) $('goCause').textContent = causeText || '';
  if ($('goSub')) $('goSub').textContent = sub || '';
  if ($('goRouteMem')) $('goRouteMem').textContent = typeof formatRouteMemorySummary === 'function' ? formatRouteMemorySummary() : '';
  const statsEl = $('goStats');
  if (statsEl) {
    if (showStats && distM != null && bestM != null) {
      statsEl.style.display = 'flex';
      const loc = typeof getLang === 'function' ? getLang() : undefined;
      if ($('goDistVal')) {
        $('goDistVal').textContent = goalM != null
          ? Math.floor(distM).toLocaleString(loc) + ' / ' + Math.floor(goalM).toLocaleString(loc) + ' m'
          : Math.floor(distM).toLocaleString(loc) + ' m';
      }
      if ($('goBestVal')) {
        const pt = typeof getLang === 'function' ? getLang() === 'pt-BR' : true;
        const badge = isNewBest ? (pt ? ' ★ NOVO!' : ' ★ NEW!') : '';
        $('goBestVal').textContent = Math.floor(bestM).toLocaleString(loc) + ' m' + badge;
      }
    } else {
      statsEl.style.display = 'none';
    }
  }
  const retryBtn = $('goRetryBtn');
  const hasCp = state === 'dead' && supportsCheckpoint(LVC[retryLv] || curCfg()) && checkpointsEnabled && retryLv === _checkpointLv && _checkpointDist > 0;
  if (retryBtn) {
    const pt = typeof getLang === 'function' ? getLang() === 'pt-BR' : true;
    retryBtn.textContent = hasCp
      ? (pt ? `Continuar do Checkpoint (${_checkpointDist.toLocaleString('pt-BR')} m)` : `Resume Checkpoint (${_checkpointDist.toLocaleString('en-US')} m)`)
      : (typeof tUI === 'function' ? tUI('btnRetry') : 'Tentar novamente');
    retryBtn.onclick = () => {
      hideGameOverScreen();
      retryRun(retryLv, hasCp);
    };
  }
  const nextBtn = $('goNextChapBtn');
  if (nextBtn) {
    if (nextLabel && typeof onNext === 'function') {
      nextBtn.textContent = nextLabel;
      nextBtn.onclick = () => {
        hideGameOverScreen();
        onNext();
      };
      nextBtn.style.display = '';
    } else if (hasCp) {
      const pt = typeof getLang === 'function' ? getLang() === 'pt-BR' : true;
      nextBtn.textContent = pt ? 'Recomeçar do início (0 m)' : 'Restart from 0 m';
      nextBtn.onclick = () => {
        hideGameOverScreen();
        retryRun(retryLv, false, true);
      };
      nextBtn.style.display = '';
    } else {
      nextBtn.style.display = 'none';
      nextBtn.onclick = null;
    }
  }
  const menuBtn = $('goMenuBtn');
  if (menuBtn) {
    menuBtn.textContent = typeof tUI === 'function' ? tUI('btnBackMenu') : 'Voltar ao menu';
    menuBtn.onclick = () => exitToMenu();
  }
  if (!dlg.open) dlg.showModal();
  if (retryBtn) retryBtn.focus();
  syncHudVisibility();
}

function pauseGame() {
  if ((state !== 'play' && state !== 'final_scene' && state !== 'sirens_intro' && state !== 'sirens_capture') || paused) return;
  paused = true;
  if(typeof runnerSprint!=='undefined')runnerSprint.cancel();
  if (typeof clearTouchGesture === 'function') clearTouchGesture();
  for (const k in keysDown) keysDown[k] = false;
  if (document.pointerLockElement && document.exitPointerLock) {
    try { document.exitPointerLock(); } catch (e) {}
  }
  if (drone && !muted) drone.gain.value = .018 * (typeof musicVol === 'number' ? musicVol : 1.0);
  const ps = $('pauseStatus');
  if (ps) {
    const lbl = $('hudLabel') ? $('hudLabel').textContent : '';
    const dst = $('dist') ? $('dist').textContent : '';
    ps.textContent = (lbl && dst) ? `${lbl}: ${dst}` : dst;
  }
  if ($('pauseOv')) $('pauseOv').classList.add('on');
  syncImmortalUI();
  syncHudVisibility();
}

function resumeGame() {
  if (!paused) return;
  paused = false;
  // Brief recovery grace (~0.65s) so resuming from pause never kills the player unfairly
  inv = Math.max(inv, 0.65);
  if (drone && !muted) drone.gain.value = .05 * (typeof musicVol === 'number' ? musicVol : 1.0);
  if ($('pauseOv')) $('pauseOv').classList.remove('on');
  syncHudVisibility();
}

function togglePause() {
  if (paused) resumeGame();
  else if (state === 'play' || state === 'final_scene' || state === 'sirens_intro' || state === 'sirens_capture') pauseGame();
}

function exitToMenu() {
  resetHorrorDirector();
  prepareStoryRun(null);
  paused = false;
  if (typeof stopVideoCutscene === 'function') stopVideoCutscene(false);
  if ($('cutscene')) {
    $('cutscene').classList.remove('on', 'daylight');
    if (typeof activeCutsceneDone !== 'undefined') activeCutsceneDone = null;
  }
  hideGameOverScreen();
  if ($('pauseOv')) $('pauseOv').classList.remove('on');
  if (typeof cleanupFreefall === 'function' && typeof FF !== 'undefined' && FF.active) cleanupFreefall();
  if (typeof resetEndingScene === 'function') resetEndingScene();
  if (typeof resetCh2Static === 'function') resetCh2Static();
  if (typeof releaseVortexPostTargets === 'function') releaseVortexPostTargets();
  if ($('airHud')) {
    $('airHud').style.display = 'none';
    $('airHud').classList.remove('low');
  }
  if ($('swimDir')) {
    $('swimDir').textContent = '';
    $('swimDir').className = '';
  }
  if ($('staminaHud')) $('staminaHud').style.display = 'none';
  if ($('turnHint')) {
    $('turnHint').classList.remove('on');
    $('turnHint').textContent = '';
  }
  if ($('tutBanner')) $('tutBanner').classList.remove('on');
  if (typeof syncMemoryCue === 'function') syncMemoryCue(null);
  if ($('modBadge')) $('modBadge').style.display = 'none';
  if ($('uwTint')) $('uwTint').style.opacity = '0';
  if ($('bloodPressure')) $('bloodPressure').style.opacity = '0';
  if ($('solarGlare')) $('solarGlare').style.opacity = '0';
  if (drone && !muted) drone.gain.value = .05;
  state = 'title';
  applyLevel(0);
  reset();
  if (typeof focusLevelAssets === 'function') focusLevelAssets(curCfg(), null, true);
  $('ttl').textContent = typeof tUI === 'function' ? tUI('title') : 'The Old One Hunts';
  $('sub').textContent = typeof tUI === 'function' ? tUI('subtitle') : 'Begin the story in Act I, or jump into any of the classic nightmare scenarios below.';
  if ($('goNext')) $('goNext').style.display = 'none';
  $('ov').classList.remove('off');
  syncHudVisibility();
}

function showRetryButton(lvIdx = LV) {
  const gn = $('goNext');
  if (!gn) return;
  gn.textContent = typeof tUI === 'function' ? tUI('btnRetry') : 'Tentar novamente';
  gn.onclick = () => retryRun(lvIdx);
  gn.style.display = '';
}

let _vidCutsceneCb = null;
let _vidSequence = 0;
let _vidLoadGuard = null;
function clearVideoGuard() {
  if (_vidLoadGuard !== null) { clearTimeout(_vidLoadGuard); _vidLoadGuard = null; }
}
let _vidSkipKeyHandler = null;

function stopVideoCutscene(runCallback = false) {
  ++_vidSequence;
  clearVideoGuard();
  const ov = $('videoCutsceneOv');
  const vid = $('cutsceneVid');
  const cb = _vidCutsceneCb;
  _vidCutsceneCb = null;
  if (_vidSkipKeyHandler) {
    window.removeEventListener('keydown', _vidSkipKeyHandler, true);
    _vidSkipKeyHandler = null;
  }
  if (vid) {
    vid.onended = null;
    vid.onerror = null;
    vid.onplaying = null;
    try { vid.pause(); } catch (e) {}
    vid.removeAttribute('src');
    try { vid.load(); } catch (e) {}
  }
  if (ov) {
    ov.classList.remove('on');
    ov.setAttribute('aria-hidden', 'true');
  }
  if (runCallback && typeof cb === 'function') cb();
}

function playVideoCutscene(srcOrList, onDone) {
  const list = (Array.isArray(srcOrList) ? srcOrList : [srcOrList]).filter(Boolean);
  const ov = $('videoCutsceneOv');
  const vid = $('cutsceneVid');
  const skipBtn = $('vidSkipBtn');
  if (!ov || !vid || !list.length) {
    if (typeof onDone === 'function') onDone();
    return;
  }
  stopVideoCutscene(false);
  state = 'video_cutscene';
  if (typeof vortexFx !== 'undefined') vortexFx.amt = 0;
  syncHudVisibility();
  _vidCutsceneCb = typeof onDone === 'function' ? onDone : () => {};
  const sequence = _vidSequence;
  let clipToken = 0;

  const pt = typeof getLang === 'function' ? getLang() === 'pt-BR' : true;
  let idx = 0;
  let skipLockUntil = 0;
  const playNext = () => {
    if (sequence !== _vidSequence || !_vidCutsceneCb) return;
    clearVideoGuard();
    const clip = ++clipToken;
    const isCurrent = () => sequence === _vidSequence && clip === clipToken && !!_vidCutsceneCb;
    if (idx >= list.length) {
      stopVideoCutscene(true);
      return;
    }
    const src = list[idx++];
    vid.onended = null;
    vid.onerror = null;
    vid.onplaying = null;
    try { vid.pause(); } catch (e) {}
    vid.muted = (typeof muted !== 'undefined' && !!muted);
    vid.src = src;
    vid.currentTime = 0;
    _vidLoadGuard = setTimeout(() => {
      if (isCurrent() && vid.readyState < 2) {
        console.warn('[OldOneHunts][video] load timeout, falling back:', src);
        playNext();
      }
    }, 6000);
    const clearGuard = () => { if (isCurrent()) clearVideoGuard(); };
    vid.onplaying = clearGuard;
    vid.onended = () => { if (isCurrent()) playNext(); };
    vid.onerror = () => {
      if (!isCurrent()) return;
      clearGuard();
      console.warn('[OldOneHunts][video] failed to load, falling back:', src);
      playNext();
    };
    const p = vid.play();
    if (p && typeof p.catch === 'function') {
      p.catch(() => {
        if (!isCurrent()) return;
        vid.muted = true;
        const p2 = vid.play();
        if (p2 && typeof p2.catch === 'function') {
          p2.catch(() => { if (isCurrent()) playNext(); });
        }
      });
    }
  };

  // Skip advances cleanly one video at a time so every video in a sequence can be skipped individually
  const skipCurrentVideo = () => {
    if (sequence !== _vidSequence) return;
    const now = performance.now();
    if (now < skipLockUntil) return;
    skipLockUntil = now + 220;
    playNext();
  };

  if (skipBtn) {
    skipBtn.textContent = pt ? 'Pular' : 'Skip';
    skipBtn.onclick = e => {
      e.preventDefault();
      e.stopPropagation();
      skipCurrentVideo();
    };
  }
  _vidSkipKeyHandler = e => {
    if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      e.stopPropagation();
      skipCurrentVideo();
    }
  };
  window.addEventListener('keydown', _vidSkipKeyHandler, true);

  if ($('turnHint')) {
    $('turnHint').classList.remove('on');
    $('turnHint').textContent = '';
  }
  if ($('tutBanner')) $('tutBanner').classList.remove('on');
  if (typeof syncMemoryCue === 'function') syncMemoryCue(null);
  ov.classList.add('on');
  ov.setAttribute('aria-hidden', 'false');
  playNext();
}

function playWinEndingVideo(winLv) {
  const cfg = LVC[winLv] || curCfg();
  // Preserve original video order: madhouse -> ending message/absorption -> single Eternal Suffering end card
  playVideoCutscene(['assets/videos/ending-manicomio.mp4', 'assets/videos/ending-message.mp4'], () => {
    state = 'win';
    if (typeof resetEndingScene === 'function') resetEndingScene();
    bedGroup.visible = false;
    const cs = typeof tCutscene === 'function' ? tCutscene('game_ending') : null;
    if (typeof showGameOverScreen === 'function') {
      showGameOverScreen({
        title: (cs && cs.title) || (typeof tLevel === 'function' ? tLevel(cfg, 'winTtl') : cfg.winTtl),
        causeText: (cs && cs.act) || '',
        sub: (cs && cs.body) || (typeof tLevel === 'function' ? tLevel(cfg, 'winSub') : cfg.winSub),
        distM: GOAL,
        goalM: GOAL,
        bestM: best,
        retryLv: winLv
      });
    }
  });
}

function playAbsorbedEndingVideo(retryLv, runDist, finalBest) {
  const cfg = LVC[retryLv] || curCfg();
  playVideoCutscene(['assets/videos/absorbed.mp4', 'assets/videos/ending-message.mp4'], () => {
    state = 'dead';
    P.scale.setScalar(1);
    const cs = typeof tCutscene === 'function' ? tCutscene('game_ending_absorbed') : null;
    if (typeof showGameOverScreen === 'function') {
      showGameOverScreen({
        title: (cs && cs.title) || (typeof tLevel === 'function' ? tLevel(cfg, 'dead') : cfg.dead),
        causeText: typeof tDeathCause === 'function' ? tDeathCause('pursuer_caught') : '',
        sub: typeof tUI === 'function'
          ? tUI('dieAbsorbedSub')(runDist.toLocaleString(), GOAL.toLocaleString())
          : 'You ran ' + runDist.toLocaleString() + ' / ' + GOAL.toLocaleString() + ' m before the Old One absorbed you.',
        distM: runDist,
        goalM: GOAL,
        bestM: finalBest,
        retryLv
      });
    }
  });
}

function die(reason, cause = 'dread_max') {
  dread = 1;
  stumbleT = 0;
  lastDeathCause = cause || 'dread_max';
  const runDist = Math.min(GOAL, Math.floor(dist));
  const prevBest = best;
  best = Math.max(best, runDist);
  const isNewBest = !debugRun && runDist > prevBest && runDist > 0;
  if (!debugRun) safeStorageSet('oldone-best' + LV, best);
  if (typeof syncMenuRecords === 'function') syncMenuRecords();
  // Sync HUD distance immediately so HUD and Game Over show the exact same meter count
  if ($('dist') && !curCfg().freefall) {
    if (curCfg().timeLimit) {
      const secs = Math.max(0, Math.ceil(timeLeft)), m = Math.floor(secs / 60), s = String(secs % 60).padStart(2, '0');
      $('dist').textContent = m + ':' + s + ' · ' + runDist.toLocaleString() + ' m';
    } else {
      $('dist').textContent = runDist.toLocaleString() + ' / ' + GOAL.toLocaleString() + ' m';
    }
  }
  thump(.75);
  if (curCfg().endingOnWin) {
    if(typeof finalRun!=='undefined'&&finalRun?.scene){
      endFinalScene();
      state='dead';
      playAbsorbedEndingVideo(LV,runDist,best);
      return;
    }
    state = 'dead';
    deathT = 0;
    py = 0;
    vy = 0;
    slide = 0;
    $('turnHint').classList.remove('on');
    syncHudVisibility();
    const retryLv = LV;
    const finalBest = best;
    const banner = $('gameOverBanner');
    if (banner) banner.classList.add('on');
    if (_dieTimer) cancelRunTask(_dieTimer);
    _dieTimer = scheduleRunTask(() => {
      _dieTimer = null;
      if (banner) banner.classList.remove('on');
      if (state !== 'dead') return;
      playAbsorbedEndingVideo(retryLv, runDist, finalBest);
    }, 2200);
    return;
  }
  state = 'dead';
  deathT = 0;
  syncHudVisibility();
  if ($('staminaHud')) $('staminaHud').style.display = 'none';
  if (curCfg().freefall) {
    if ($('airHud')) $('airHud').style.display = 'none';
    $('turnHint').classList.remove('on');
  }
  const retryLv = LV;
  const finalBest = best;
  const deathCause = lastDeathCause;
  if (_dieTimer) cancelRunTask(_dieTimer);
  _dieTimer = scheduleRunTask(() => {
    _dieTimer = null;
    if (state !== 'dead') return;
    const cfg = LVC[retryLv];
    const title = reason || (typeof tLevel === 'function' ? tLevel(cfg, 'dead') : cfg.dead);
    const causeText = typeof tDeathCause === 'function' ? tDeathCause(deathCause) : '';
    showGameOverScreen({
      title,
      causeText,
      sub: cfg.freefall ? (typeof tUI === 'function' ? tUI('dieFreefallSub') : '') : '',
      distM: runDist,
      bestM: finalBest,
      isNewBest,
      showStats: !cfg.freefall,
      retryLv
    });
  }, 1500);
}

function finishClassicRun(){
  const c=curCfg();
  state='win';
  showGameOverScreen({
    title:typeof tLevel==='function'?tLevel(c,'winTtl'):c.winTtl,
    sub:typeof tLevel==='function'?tLevel(c,'winSub'):c.winSub,
    distM:GOAL,bestM:best,retryLv:LV
  });
}

function win() {
  // A checkpoint, ring or stale distance must never skip the return to 4B.
  if(curCfg().biome==='dream_frost'){
    if(!frostAtExit(curSeg,segS,GOAL))return;
    dist=GOAL;
  }
  best = GOAL;
  if (!debugRun) { try { localStorage.setItem('oldone-best' + LV, GOAL); } catch (e) {} }
  $('turnHint').classList.remove('on');
  const c = LVC[LV];
  completeActiveStoryChapter();
  if (c.beatdownOnWin) {
    state = 'beatdown';
    beatT = 0;
    nextHit = .70;
    py = 0;
    vy = 0;
    slide = 0;
    thump(.75);
    return;
  }
  if (c.staticOnWin && activeStoryChapterId) {
    speed = 0;
    py = 0;
    vy = 0;
    slide = 0;
    thump(.7);
    playCutscene('ch2_end', () => {
      state = 'ch2_static';
      beatT = 0;
      py = 0;
      vy = 0;
      slide = 0;
      if (typeof resetCh2Static === 'function') resetCh2Static();
      if (typeof playStaticBurst === 'function') playStaticBurst(.3, .26);
      thump(.7);
    });
    return;
  }
  if (c.arrestOnWin) {
    state = 'arrest';
    beatT = 0;
    py = 0;
    vy = 0;
    slide = 0;
    thump(.6);
    return;
  }
  if (c.captureOnWin) {
    state = 'capture';
    beatT = 0;
    py = 0;
    vy = 0;
    slide = 0;
    thump(.7);
    return;
  }
  if (c.skidOnWin) {
    state = 'skid_turn';
    beatT = 0;
    py = 0;
    vy = 0;
    slide = 0;
    shake = .65;
    thump(.7);
    return;
  }
  if (c.endingOnWin) {
    py = 0;
    vy = 0;
    slide = 0;
    thump(.75);
    if(typeof finalRun!=='undefined'&&finalRun){beginFinalScene('capture');return;}
    playWinEndingVideo(LV);
    return;
  }
  state = 'win';
  if (activeStoryChapterId && c.outroCutscene) {
    scheduleRunTask(() => {
      if (state !== 'win') return;
      playCutscene(c.outroCutscene, () => {
        if (c.outroCutscene === 'ch2_end') { startChapter3(); return; }
        if (c.outroCutscene === 'act2_1_end') { startAct2(2); return; }
        if (c.outroCutscene === 'act2_2_end') { startAct2(3); return; }
        if (c.outroCutscene === 'act2_3_end') { startAct2(4); return; }
        if (c.outroCutscene === 'act2_4_end') { startAct3(1); return; }
        if (c.outroCutscene === 'act3_1_end') { startAct3(2); return; }
        if (c.outroCutscene === 'act4_1_end') { startAct4(2); return; }
        if (c.outroCutscene === 'act4_2_end') { startAct4(3); return; }
        if (c.outroCutscene === 'act4_3_end') { startAct4(4); return; }
        if (c.outroCutscene === 'act4_4_end') { startAct4(5); return; }
        state = 'title';
        showGameOverScreen({
          title: typeof tLevel === 'function' ? tLevel(c, 'winTtl') : c.winTtl,
          sub: typeof tLevel === 'function' ? tLevel(c, 'winSub') : c.winSub,
          distM: GOAL,
          bestM: best,
          retryLv: LV
        });
      });
    }, c.biome === 'dream_frost' ? 2200 : 800);
    return;
  }
  const winLv = LV;
  const nextLv = activeStoryChapterId || (LV < 3 && c.next != null && c.next < 4) ? c.next : null;
  scheduleRunTask(() => {
    if (state !== 'win') return;
    showGameOverScreen({
      title: typeof tLevel === 'function' ? tLevel(c, 'winTtl') : c.winTtl,
      sub: typeof tLevel === 'function' ? tLevel(c, 'winSub') : c.winSub,
      distM: GOAL,
      bestM: best,
      retryLv: winLv,
      nextLabel: nextLv != null ? ((typeof tLevel === 'function' && tLevel(c, 'nextLbl')) || c.nextLbl || (typeof tUI === 'function' ? tUI('btnNextChapter') : 'Próximo capítulo')) : null,
      onNext: nextLv != null ? () => start(nextLv) : null
    });
  }, 900);
}


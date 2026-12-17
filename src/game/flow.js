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

  skyGroup.visible = !c.daylight && (c.biome === 'woods' || c.biome === 'courtyard' || !!c.hasSky);
  for (const h of horns) h.visible = c.biome === 'woods';
  setPursuerMode(c.pursuer || 'eldritch');
  updatePlayerAppearance(c.charForm || 'adult');
  lamp.visible = !c.daylight;
  weaponGroup.visible = !!c.hasWeapon;
  $('hudLabel').textContent = (typeof tLevel === 'function' && tLevel(c, 'hudLabel')) || c.hudLabel || (typeof tUI === 'function' ? tUI('hudDefaultDist') : 'Distance to Safety');
  try { best = +localStorage.getItem('oldone-best' + n) || 0; } catch (e) {}
}

let beatT = 0, nextHit = 0, nextCrack = 10, crackLeft = 0, spiralRoll = 0;
let twistedSpiralLeft = 0, nextTwistedEvent = 8, twistedLastKind = 'crack', twistedComboDone = false;
const _tmpColA = new THREE.Color(), _tmpColB = new THREE.Color(), _tmpColC = new THREE.Color();

function getSegLanes(seg) {
  return (typeof LANE_LAYOUTS !== 'undefined' && LANE_LAYOUTS[(seg && seg.lanes) || 3]) || LANES;
}

function getCurrentLaneX() {
  const ls = getSegLanes(curSeg);
  return ls[Math.max(0, Math.min(ls.length - 1, lane))];
}

function clampLaneToSeg(seg, prevSeg) {
  const ls = getSegLanes(seg);
  if (prevSeg) {
    const prevLs = getSegLanes(prevSeg);
    if (prevLs.length === ls.length) {
      // Same lane layout: preserve the player's chosen lane (never snap back to laggy px!)
      lane = Math.max(0, Math.min(ls.length - 1, lane));
      return;
    }
    // Lane count changed (e.g. 3 -> 2): map from the player's INTENDED lane X, not laggy px
    const targetX = prevLs[Math.max(0, Math.min(prevLs.length - 1, lane))];
    let best = 0, bestD = 1e9;
    for (let i = 0; i < ls.length; i++) {
      const d = Math.abs(ls[i] - targetX);
      if (d < bestD) { bestD = d; best = i; }
    }
    lane = best;
    return;
  }
  lane = Math.max(0, Math.min(ls.length - 1, lane));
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

function reset() {
  paused = false;
  if ($('pauseOv')) $('pauseOv').classList.remove('on');
  t = dist = deathT = beatT = nextHit = crackLeft = spiralRoll = twistedSpiralLeft = slide = inv = py = vy = px = pxVel = flyVx = flyVy = timeLeft = flash = slow = 0;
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
  nextTwistedEvent = 7 + rnd() * 4;
  timeLeft = curCfg().timeLimit || 0;
  for (const k in keysDown) keysDown[k] = false;
  if (curCfg().flight) py = 3.6;
  nextCrack = 9 + rnd() * 6;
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
  $('turnHint').classList.remove('on');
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
  initTrack();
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

function start(n = LV) {
  if (document.activeElement) document.activeElement.blur();
  audio();
  applyLevel(n);
  reset();
  state = 'play';
  $('goNext').style.display = 'none';
  $('ov').classList.add('off');
}

function startCampaign() {
  if (document.activeElement) document.activeElement.blur();
  audio();
  applyLevel(4);
  reset();
  playCutscene('ch1_intro', () => {
    state = 'play';
  });
}

function startChapter2() {
  if (document.activeElement) document.activeElement.blur();
  audio();
  applyLevel(5);
  reset();
  playCutscene('ch2_intro', () => {
    state = 'play';
  });
}

function startChapter3() {
  if (document.activeElement) document.activeElement.blur();
  audio();
  applyLevel(6);
  reset();
  playCutscene('ch3_intro', () => {
    state = 'play';
  });
}

function startCh3FreeRoam() {
  if (document.activeElement) document.activeElement.blur();
  audio();
  applyLevel(15);
  reset();
  state = 'play';
  $('goNext').style.display = 'none';
  $('ov').classList.add('off');
}

function startAct2(phaseIdx) {
  if (document.activeElement) document.activeElement.blur();
  audio();
  const lv = phaseIdx === 0 ? 14 : 6 + phaseIdx; // 0->14 (Free Fall), 1->7, 2->8, 3->9, 4->10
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
    1: [1, 'act4_1_intro'],
    2: [2, 'act4_2_intro'],
    3: [3, 'act4_3_intro'],
    4: [13, 'act4_finale_intro']
  };
  const [lv, csId] = map[phaseIdx] || map[1];
  applyLevel(lv);
  reset();
  playCutscene(csId, () => {
    state = 'play';
  });
}

function startAct4Finale() {
  startAct4(4);
}

function hurt(source) {
  if (immortal) return;
  if (curCfg().freeRoam) {
    if (source === 'patrol_cop') {
      // Held briefly (~0.55s) by the officer before breaking free
      copGrabT = .55;
      inv = 1.45;
      shake = .95;
      flash = .92;
      slow = .45;
      thump(.75);
      return;
    }
    inv = 1.25;
    shake = .7;
    flash = .8;
    slow = .55;
    thump(.55);
    return;
  }
  if (source === 'patrol_cop') {
    // Runner mode: held briefly (~0.55s) by the officer, costing extra time & dread
    copGrabT = .55;
    dread += .28;
    inv = 1.45;
    shake = .95;
    flash = .92;
    slow = .65;
    thump(.75);
    if (dread >= 1) die();
    return;
  }
  dread += .3;
  inv = 1.3;
  shake = .7;
  flash = 1;
  slow = .6;
  thump(.5);
  if (dread >= 1) die();
}

function pauseGame() {
  if (state !== 'play' || paused) return;
  paused = true;
  for (const k in keysDown) keysDown[k] = false;
  if (document.pointerLockElement && document.exitPointerLock) {
    try { document.exitPointerLock(); } catch (e) {}
  }
  if (drone && !muted) drone.gain.value = .018;
  if ($('pauseOv')) $('pauseOv').classList.add('on');
}

function resumeGame() {
  if (!paused) return;
  paused = false;
  if (drone && !muted) drone.gain.value = .05;
  if ($('pauseOv')) $('pauseOv').classList.remove('on');
}

function togglePause() {
  if (paused) resumeGame();
  else if (state === 'play') pauseGame();
}

function exitToMenu() {
  paused = false;
  if ($('pauseOv')) $('pauseOv').classList.remove('on');
  if (typeof cleanupFreefall === 'function' && typeof FF !== 'undefined' && FF.active) cleanupFreefall();
  if (typeof resetEndingScene === 'function') resetEndingScene();
  if (typeof resetCh2Static === 'function') resetCh2Static();
  if ($('airHud')) $('airHud').style.display = 'none';
  if ($('staminaHud')) $('staminaHud').style.display = 'none';
  if ($('turnHint')) $('turnHint').classList.remove('on');
  if ($('modBadge')) $('modBadge').style.display = 'none';
  if ($('uwTint')) $('uwTint').style.opacity = '0';
  if ($('bloodPressure')) $('bloodPressure').style.opacity = '0';
  if ($('solarGlare')) $('solarGlare').style.opacity = '0';
  if (drone && !muted) drone.gain.value = .05;
  state = 'title';
  applyLevel(0);
  reset();
  $('ttl').textContent = typeof tUI === 'function' ? tUI('title') : 'The Old One Hunts';
  $('sub').textContent = typeof tUI === 'function' ? tUI('subtitle') : 'Begin the story in Act I, or jump into any of the classic nightmare scenarios below.';
  if ($('goNext')) $('goNext').style.display = 'none';
  $('ov').classList.remove('off');
}

function showRetryButton(lvIdx = LV) {
  const gn = $('goNext');
  if (!gn) return;
  gn.textContent = typeof tUI === 'function' ? tUI('btnRetry') : 'Tentar Novamente';
  gn.onclick = () => start(lvIdx);
  gn.style.display = '';
}

function die(reason) {
  dread = 1;
  best = Math.max(best, Math.floor(dist));
  try { localStorage.setItem('oldone-best' + LV, best); } catch (e) {}
  thump(.75);
  if (curCfg().endingOnWin) {
    state = 'absorbed';
    beatT = 0;
    nextHit = .35;
    py = 0;
    vy = 0;
    slide = 0;
    $('turnHint').classList.remove('on');
    return;
  }
  state = 'dead';
  deathT = 0;
  if ($('staminaHud')) $('staminaHud').style.display = 'none';
  if (curCfg().freefall && typeof setFFWind === 'function') {
    setFFWind(0, 300);
    if ($('airHud')) $('airHud').style.display = 'none';
    $('turnHint').classList.remove('on');
  }
  const retryLv = LV;
  setTimeout(() => {
    const cfg = LVC[retryLv];
    $('ttl').textContent = reason || (typeof tLevel === 'function' ? tLevel(cfg, 'dead') : cfg.dead);
    $('sub').textContent = cfg.freefall
      ? (typeof tUI === 'function' ? tUI('dieFreefallSub') : 'Press Enter/Space or click Try Again.')
      : (typeof tUI === 'function' ? tUI('dieRunSub')(Math.floor(dist).toLocaleString(), best.toLocaleString()) : 'You ran ' + Math.floor(dist).toLocaleString() + ' m.');
    showRetryButton(retryLv);
    $('ov').classList.remove('off');
  }, 1500);
}

function win() {
  best = GOAL;
  try { localStorage.setItem('oldone-best' + LV, GOAL); } catch (e) {}
  $('turnHint').classList.remove('on');
  const c = LVC[LV];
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
  if (c.staticOnWin) {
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
    state = 'finale_capture';
    beatT = 0;
    nextHit = .55;
    py = 0;
    vy = 0;
    slide = 0;
    thump(.75);
    return;
  }
  state = 'win';
  if (c.outroCutscene) {
    setTimeout(() => {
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
        state = 'title';
        $('ttl').textContent = typeof tLevel === 'function' ? tLevel(c, 'winTtl') : c.winTtl;
        $('sub').textContent = typeof tLevel === 'function' ? tLevel(c, 'winSub') : c.winSub;
        $('goNext').style.display = 'none';
        $('ov').classList.remove('off');
      });
    }, 800);
    return;
  }
  setTimeout(() => {
    $('ttl').textContent = typeof tLevel === 'function' ? tLevel(c, 'winTtl') : c.winTtl;
    $('sub').textContent = typeof tLevel === 'function' ? tLevel(c, 'winSub') : c.winSub;
    const gn = $('goNext');
    if (c.next !== null) {
      gn.textContent = (typeof tLevel === 'function' && tLevel(c, 'nextLbl')) || c.nextLbl;
      gn.onclick = () => start(c.next);
      gn.style.display = '';
    } else gn.style.display = 'none';
    $('ov').classList.remove('off');
  }, 900);
}

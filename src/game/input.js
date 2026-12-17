// Player controls (turn, dodge, jump, duck), camera view toggle, keyboard/touch & menu bindings
function commitTurn(dir) {
  if (!curSeg) return false;
  const tp = curSeg.type;
  if (tp !== 'turn' && tp !== 'fork' && tp !== 'yfork' && tp !== 'sideexit' && tp !== 'plaza') return false;
  if (curSeg.chosen) return false;
  if (tp === 'turn' && dir !== curSeg.turnDir) return false;
  if (tp === 'sideexit' && dir !== curSeg.sideDir) return false;
  if (!curSeg.branches) spawnNextFrom(curSeg);
  const br = curSeg.branches && curSeg.branches[String(dir)];
  if (!br) return false;
  curSeg.chosen = true;
  if (tp === 'fork' || tp === 'yfork') {
    const other = curSeg.branches[String(-dir)];
    if (other) markSubtreeDead(other, true);
  }
  if (tp === 'sideexit' || tp === 'plaza') {
    if (curSeg.next) markSubtreeDead(curSeg.next, true);
    if (tp === 'plaza') {
      const other = curSeg.branches[String(-dir)];
      if (other) markSubtreeDead(other, true);
    }
  }
  const prevSeg = curSeg;
  curSeg = br;
  segS = tp === 'turn' ? .5 : 1;
  clampLaneToSeg(curSeg, prevSeg);
  ensureTrackAhead();
  $('turnHint').classList.remove('on');
  return true;
}

// Dedicated branch/junction selector (Q/E, Del/PgDn, or Gamepad LB/RB) — never conflicts with lane dodge!
function chooseBranch(d) {
  // d = -1 for LEFT, +1 for RIGHT
  if (state !== 'play' || !curSeg) return false;
  const mods = getActiveMods();
  const effD = mods.invertLR ? -d : d;
  if (curCfg().graphMap) {
    const targetSeg = (curSeg.isIntersection && curSeg.exits) ? curSeg
      : (curSeg.exits && curSeg.exits.straight && curSeg.exits.straight.isIntersection) ? curSeg.exits.straight
      : null;
    if (targetSeg && targetSeg.exits) {
      const canTurn = effD === -1 ? !!targetSeg.exits.left : !!targetSeg.exits.right;
      if (canTurn) { targetSeg.queuedTurn = effD; return true; }
    }
    return false;
  }
  const isBr = s => s && !s.chosen && (s.type === 'fork' || s.type === 'yfork' || s.type === 'sideexit' || s.type === 'plaza');
  const targetSeg = isBr(curSeg) ? curSeg : isBr(curSeg.next) ? curSeg.next : null;
  if (!targetSeg) return false;
  const branchDir = -effD; // branches['1'] = left, branches['-1'] = right
  if (targetSeg.type === 'sideexit' && branchDir !== targetSeg.sideDir) return false;
  targetSeg.queuedTurn = branchDir;
  return true;
}

// Lane change ONLY — never intercepted or blocked by junctions
const dodge = d => {
  if (state !== 'play') return;
  const maxIdx = getSegLanes(curSeg).length - 1;
  lane = Math.max(0, Math.min(maxIdx, lane + d));
};

const jump = () => { if (state === 'play' && py < .01) { vy = 9.2; slide = 0; } };
const duck = () => { if (state !== 'play') return; if (py > .01) vy = -16; else slide = .8; };

function setView(v) {
  FP = v;
  updatePlayerAppearance(activePlayerForm);
  $('vw').textContent = typeof tUI === 'function' ? tUI(v ? 'viewFirst' : 'viewThird') : ('View: ' + (v ? 'first person' : 'third person'));
  try { localStorage.setItem('oldone-fp', v ? 1 : 0); } catch (e) {}
}

// UI Bindings
$('goCh1').onclick = () => startCampaign();
$('goCh2').onclick = () => startChapter2();
$('goCh3').onclick = () => startChapter3();
if ($('goA2_0')) $('goA2_0').onclick = () => startAct2(0);
$('goA2_1').onclick = () => startAct2(1);
$('goA2_2').onclick = () => startAct2(2);
$('goA2_3').onclick = () => startAct2(3);
$('goA2_4').onclick = () => startAct2(4);
$('goA3_1').onclick = () => startAct3(1);
$('goA3_2').onclick = () => startAct3(2);
$('goA4_1').onclick = () => startAct4(1);
$('goA4_2').onclick = () => startAct4(2);
$('goA4_3').onclick = () => startAct4(3);
$('goA4_F').onclick = () => startAct4(4);
$('go').onclick = () => start(0);
$('go2').onclick = () => start(1);
$('go3').onclick = () => start(2);
$('go4').onclick = () => start(3);
if ($('goCh3Alt')) $('goCh3Alt').onclick = () => startCh3FreeRoam();
if ($('btnDebugCutscenes')) $('btnDebugCutscenes').onclick = () => { if (typeof toggleDebugMenu === 'function') toggleDebugMenu(true); };
if ($('debugClose')) $('debugClose').onclick = () => { if (typeof toggleDebugMenu === 'function') toggleDebugMenu(false); };
if ($('btnResume')) $('btnResume').onclick = () => resumeGame();
if ($('btnExitGame')) $('btnExitGame').onclick = () => exitToMenu();
for (const lb of document.querySelectorAll('[data-lang]')) {
  lb.onclick = e => {
    if (typeof setLang === 'function') setLang(lb.dataset.lang);
    e.currentTarget.blur();
  };
}
$('vw').onclick = e => { setView(!FP); e.currentTarget.blur(); };
try { if (localStorage.getItem('oldone-fp') === '1') setView(true); } catch (e) {}

addEventListener('keydown', e => {
  const k = e.key;
  if (k === 'F9') {
    e.preventDefault();
    if (typeof toggleDebugMenu === 'function') toggleDebugMenu();
    return;
  }
  if (typeof isDebugOpen === 'function' && isDebugOpen()) {
    if (k === 'Escape') { e.preventDefault(); toggleDebugMenu(false); }
    return;
  }
  if (k === 'Escape') {
    if (state === 'play' || paused) {
      e.preventDefault();
      togglePause();
    }
    return;
  }
  if (paused) {
    if (k === 'Enter') { e.preventDefault(); resumeGame(); }
    return;
  }
  if (e.ctrlKey && (k === 'i' || k === 'I')) {
    e.preventDefault();
    immortal = !immortal;
    if (immortal) dread = Math.min(dread, .2);
    const b = $('immBadge');
    if (b) b.style.display = immortal ? '' : 'none';
    return;
  }
  if (k === 'v' || k === 'V') { setView(!FP); return; }
  if (k === 'm' || k === 'M') { muted = !muted; if (drone) drone.gain.value = muted ? 0 : .05; return; }
  if (state === 'cutscene') {
    if (k === 'Enter' || k === ' ') { e.preventDefault(); advanceCutscene(); }
    return;
  }
  if (state !== 'play') {
    if ((k === 'Enter' || k === ' ') && !$('ov').classList.contains('off')) start();
    return;
  }
  keysDown[k.toLowerCase()] = true;
  if (curCfg().flight || curCfg().freefall) {
    if (k.startsWith('Arrow') || k === ' ') e.preventDefault();
    return;
  }
  if (curCfg().freeRoam) {
    if (k === ' ') {
      e.preventDefault();
      if (py < .01) { vy = 9.4; crouching = false; slide = 0; }
    } else if (k.startsWith('Arrow') || k === 'Control' || k === 'Shift') {
      e.preventDefault();
    }
    return;
  }
  const mods = getActiveMods();
  const lr = mods.invertLR ? -1 : 1;
  // Fire compact rifle in Chapter 2 (F key)
  if ((k === 'f' || k === 'F') && curCfg().hasWeapon && typeof fireWeapon === 'function') {
    e.preventDefault();
    fireWeapon();
    return;
  }
  // Dedicated junction/branch controls: Q/E (with WASD), Delete/PageDown (with Arrows)
  if (k === 'q' || k === 'Q' || k === 'Delete') { e.preventDefault(); chooseBranch(-1); return; }
  if (k === 'e' || k === 'E' || k === 'PageDown') { e.preventDefault(); chooseBranch(1); return; }
  if (k === 'ArrowLeft' || k === 'a' || k === 'A') dodge(-1 * lr);
  else if (k === 'ArrowRight' || k === 'd' || k === 'D') dodge(1 * lr);
  else if (k === 'ArrowUp' || k === 'w' || k === 'W' || k === ' ') (mods.invertUD ? duck : jump)();
  else if (k === 'ArrowDown' || k === 's' || k === 'S') (mods.invertUD ? jump : duck)();
  if (k.startsWith('Arrow') || k === ' ') e.preventDefault();
});

// Gamepad API support (shoulder buttons LB/RB for junctions, D-Pad/stick for lanes & movement)
const _gpPrev = {};
function pollGamepad() {
  if (!navigator.getGamepads) return;
  const pads = navigator.getGamepads();
  let gp = null;
  for (let i = 0; i < pads.length; i++) { if (pads[i] && pads[i].connected) { gp = pads[i]; break; } }
  if (!gp) return;
  const btn = i => !!(gp.buttons[i] && gp.buttons[i].pressed);
  const edge = (name, val) => { const hit = val && !_gpPrev[name]; _gpPrev[name] = val; return hit; };
  const axX = gp.axes[0] || 0, axY = gp.axes[1] || 0;
  const left = btn(14) || axX < -.45;
  const right = btn(15) || axX > .45;
  const up = btn(12) || axY < -.45;
  const down = btn(13) || axY > .45;
  const lb = btn(4), rb = btn(5), aBtn = btn(0), bBtn = btn(1), startBtn = btn(9);

  if (edge('start', startBtn) && (state === 'play' || paused)) {
    togglePause();
    return;
  }
  if (paused) {
    if (edge('a', aBtn)) resumeGame();
    else if (edge('b', bBtn)) exitToMenu();
    return;
  }
  if (state === 'cutscene') {
    if (edge('a', aBtn)) advanceCutscene();
    return;
  }
  if (state !== 'play') return;
  if (curCfg().flight || curCfg().freefall || curCfg().freeRoam) {
    keysDown.arrowleft = left;
    keysDown.arrowright = right;
    keysDown.arrowup = up;
    keysDown.arrowdown = down;
    if (curCfg().freeRoam) {
      keysDown.shift = btn(6) || btn(7) || btn(10);
      keysDown.control = bBtn;
      if (edge('a', aBtn) && py < .01) { vy = 9.4; crouching = false; slide = 0; }
    } else if (curCfg().freefall) {
      keysDown[' '] = aBtn;
    }
    return;
  }
  const mods = getActiveMods();
  const lr = mods.invertLR ? -1 : 1;
  if (edge('lb', lb)) chooseBranch(-1);
  if (edge('rb', rb)) chooseBranch(1);
  if (edge('left', left)) dodge(-1 * lr);
  if (edge('right', right)) dodge(1 * lr);
  if (edge('up', up || aBtn)) (mods.invertUD ? duck : jump)();
  if (edge('down', down || bBtn)) (mods.invertUD ? jump : duck)();
  if (curCfg().hasWeapon && edge('shoot', btn(2) || btn(7)) && typeof fireWeapon === 'function') fireWeapon();
}

addEventListener('keyup', e => { keysDown[e.key.toLowerCase()] = false; });
addEventListener('blur', () => { for (const k in keysDown) keysDown[k] = false; });

// GTA-style optional mouse camera orbit in Free-Roam mode (Pointer Lock on click or mouse drag)
let frMouseDrag = false;
$('c').addEventListener('mousedown', e => {
  if (state !== 'play') return;
  if (curCfg().hasWeapon && typeof fireWeapon === 'function') {
    fireWeapon();
    return;
  }
  if (!curCfg().freeRoam) return;
  frMouseDrag = true;
  if ($('c').requestPointerLock && document.pointerLockElement !== $('c')) {
    try { $('c').requestPointerLock(); } catch (err) {}
  }
});
addEventListener('mouseup', () => { frMouseDrag = false; });
addEventListener('mousemove', e => {
  if (state !== 'play' || !curCfg().freeRoam) return;
  if (document.pointerLockElement === $('c') || frMouseDrag) {
    frCamYaw -= e.movementX * .0038;
    frCamPitch = Math.max(.08, Math.min(.72, frCamPitch + e.movementY * .0026));
  }
});

let tx = 0, ty = 0;
addEventListener('touchstart', e => {
  tx = e.touches[0].clientX; ty = e.touches[0].clientY;
  if (state === 'play' && curCfg().freefall && typeof FF !== 'undefined' && FF.subPhase === 'swim') {
    keysDown[' '] = true;
  }
}, { passive: true });
addEventListener('touchmove', e => {
  if (state !== 'play') return;
  const c = e.touches[0], dx = c.clientX - tx, dy = c.clientY - ty;
  tx = c.clientX; ty = c.clientY;
  if (curCfg().flight) {
    px = Math.max(-5.4, Math.min(5.4, px + dx * .028));
    py = Math.max(.9, Math.min(7.4, py - dy * .028));
  } else if (curCfg().freefall && typeof FF !== 'undefined') {
    if (FF.subPhase === 'fall') {
      FF.vx += dx * .16;
      FF.vz += dy * .16;
    } else if (FF.subPhase === 'swim') {
      FF.uwX = Math.max(-5.5, Math.min(5.5, FF.uwX + dx * .022));
    }
  }
}, { passive: true });
addEventListener('touchend', e => {
  if (curCfg().freefall) keysDown[' '] = false;
  if (state !== 'play' || e.target.id === 'vw' || curCfg().flight || curCfg().freefall) return;
  const mods = getActiveMods();
  const lr = mods.invertLR ? -1 : 1;
  const actUp = () => (mods.invertUD ? duck() : jump());
  const actDown = () => (mods.invertUD ? jump() : duck());
  const c = e.changedTouches[0], dx = c.clientX - tx, dy = c.clientY - ty;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) actUp();
  else if (Math.abs(dx) > Math.abs(dy)) dodge((dx > 0 ? 1 : -1) * lr);
  else if (dy < 0) actUp();
  else actDown();
}, { passive: true });

function resize() {
  R.setSize(innerWidth, innerHeight);
  cam.aspect = innerWidth / innerHeight;
  cam.fov = cam.aspect < 1 ? 84 : 68;
  cam.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

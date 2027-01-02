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
  recordTrackTransition(prevSeg, br, segS, tp === 'turn' ? .5 : 1);
  curSeg = br;
  segS = tp === 'turn' ? .5 : 1;
  clampLaneToSeg(curSeg, prevSeg);
  ensureTrackAhead();
  $('turnHint').classList.remove('on');
  return true;
}

// Resolve the same current/next junction for keyboard, gamepad and touch.
function ordinaryBranchTarget(cfg, segment) {
  if (!segment) return null;
  if (cfg.graphMap) {
    return segment.isIntersection && segment.exits ? segment
      : segment.exits?.straight?.isIntersection ? segment.exits.straight : null;
  }
  const isBr = s => s && !s.chosen && ['fork','yfork','sideexit','plaza'].includes(s.type);
  return isBr(segment) ? segment : isBr(segment.next) ? segment.next : null;
}

// Describe only selectable commands. The sign convention of graph exits
// differs from procedural branches; preserve the existing inversion modifier.
function ordinaryBranchTouchState(cfg, segment, position, inverted=false) {
  if (cfg.freeRoam || cfg.flight || cfg.freefall || cfg.biome==='dream_frost') return null;
  const target=ordinaryBranchTarget(cfg,segment);
  if(!target || target.sirensChoice || target.police) return null; // Sirens has its own reveal window.
  const graph=!!cfg.graphMap;
  const optional=graph ? !!target.exits?.straight : ['sideexit','plaza'].includes(target.type);
  if(target!==segment){
    if(!(optional || graph) || segment.len-position>18) return null;
  }else if(graph){
    if(position<Math.max(4,segment.len-18) || position>=segment.len) return null;
  }else if(optional){
    if(position>=segment.len-2) return null;
  }else if(position<1.5 || position>=(target.type==='yfork'?13.5:15.5))return null;
  const command=d=>graph ? d*(inverted?-1:1) : -d*(inverted?-1:1);
  const available=d=>{
    const dir=command(d);
    if(graph)return !!target.exits?.[dir<0?'left':'right'];
    if(target.type==='sideexit')return dir===target.sideDir;
    return true;
  };
  const left=available(-1),right=available(1);
  if(!left&&!right)return null;
  const q=target.queuedTurn||0;
  return {left,right,selected:q===command(-1)?-1:q===command(1)?1:0,optional};
}

function clearOrdinaryBranchControls(){
  const zones=$('forkTouchZones');
  if(!zones?.classList.contains('ordinary'))return;
  zones.classList.remove('on','ordinary','optional');
  zones.setAttribute('aria-hidden','true');
  for(const id of ['forkTouchL','forkTouchR']){
    const btn=$(id);
    btn.style.visibility='';
    btn.disabled=false;
    delete btn.dataset.route;
    btn.removeAttribute('aria-pressed');
    btn.removeAttribute('aria-label');
    btn.classList.remove('chosen');
  }
}

function syncOrdinaryBranchControls(cfg,segment,position){
  const plan=ordinaryBranchTouchState(cfg,segment,position,getActiveMods().invertLR);
  if(!plan){clearOrdinaryBranchControls();return false;}
  const zones=$('forkTouchZones');
  if(!zones)return false;
  zones.classList.add('on','ordinary');
  zones.classList.toggle('optional',plan.optional);
  zones.setAttribute('aria-hidden','false');
  const pt=typeof getLang==='function'?getLang()==='pt-BR':true;
  for(const [dir,id,available] of [[-1,'forkTouchL',plan.left],[1,'forkTouchR',plan.right]]){
    const btn=$(id),selected=plan.selected===dir;
    const label=dir<0?(pt?'Esquerda':'Left'):(pt?'Direita':'Right');
    btn.style.visibility=available?'':'hidden';
    btn.disabled=!available;
    btn.dataset.route=plan.optional?(pt?'Desvio':'Detour'):'';
    btn.setAttribute('aria-label',label);
    btn.setAttribute('aria-pressed',String(selected));
    btn.classList.toggle('chosen',selected);
  }
  return true;
}

// Dedicated branch/junction selector (Q/E, Del/PgDn, or Gamepad LB/RB) — never conflicts with lane dodge!
function chooseBranch(d) {
  // d = -1 for LEFT, +1 for RIGHT
  if (state !== 'play' || !curSeg || paused) return false;
  const mods = getActiveMods();
  recordRunAction(d < 0 ? 'branch-left' : 'branch-right');
  const effD = mods.invertLR ? -d : d;
  if(typeof finalRun!=='undefined'&&finalRun)return selectFinalFork(-effD);
  const cfg=curCfg();
  if(cfg.biome==='dream_frost')return chooseSchoolRoute(effD);
  const targetSeg=ordinaryBranchTarget(cfg,curSeg);
  if(!targetSeg)return false;
  if(cfg.graphMap){
    const canTurn=effD===-1?!!targetSeg.exits?.left:!!targetSeg.exits?.right;
    if(canTurn){targetSeg.queuedTurn=effD;return true;}
    return false;
  }
  const branchDir = -effD; // branches['1'] = left, branches['-1'] = right
  if (targetSeg.type === 'sideexit' && branchDir !== targetSeg.sideDir) return false;
  if(targetSeg.sirensChoice){
    if(paused||!targetSeg.sirensChoice.open)return false;
    if(targetSeg.type==='sideexit'&&targetSeg.queuedTurn===branchDir){
      targetSeg.queuedTurn=0;
      return true;
    }
  }
  targetSeg.queuedTurn = branchDir;
  return true;
}

// Lane change ONLY — never intercepted or blocked by junctions
const dodge = d => {
  if (state !== 'play') return;
  recordRunAction(d < 0 ? 'left' : 'right');
  const maxIdx = getSegLanes(curSeg).length - 1;
  lane = Math.max(0, Math.min(maxIdx, lane + d));
};

const jump = () => { if (state === 'play' && py < .01) { recordRunAction('jump'); vy = 9.2; slide = 0; } };
const duck = () => { if (state !== 'play') return; recordRunAction('duck'); if (py > .01) vy = -16; else slide = .8; };

function setView(v) {
  if(state==='final_scene'||state==='sirens_intro'||state==='sirens_capture')return;
  if (FP !== v) recordRunAction(v ? 'first-person' : 'third-person');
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
$('goA4_4').onclick = () => startAct4(4);
$('goA4_F').onclick = () => startAct4(5);
for(const [id,level] of Object.entries(CLASSIC_RUNS)){
  $(id).onclick=()=>start(level);
}
if ($('goWoodsArt')) $('goWoodsArt').onclick=()=>start(0,false,'woods');
if ($('goCh3Alt')) $('goCh3Alt').onclick = () => startCh3FreeRoam();
if ($('goContinueStory')) $('goContinueStory').onclick = () => { if (typeof continueStory === 'function') continueStory(); };
const _htpDlg = $('howToPlayOv');
if ($('btnHowToPlay')) {
  $('btnHowToPlay').onclick = () => {
    if (_htpDlg) {
      if (!_htpDlg.open) _htpDlg.showModal();
    } else if (typeof replayTutorial === 'function') {
      replayTutorial();
    }
  };
}
if ($('htpStartTutBtn')) {
  $('htpStartTutBtn').onclick = () => {
    if (_htpDlg && _htpDlg.open) { _htpDlg.close(); _htpDlg.returnValue = ''; }
    if (typeof replayTutorial === 'function') replayTutorial();
  };
}
if ($('htpCloseBtn') && _htpDlg) {
  $('htpCloseBtn').onclick = () => { _htpDlg.close(); _htpDlg.returnValue = ''; };
}
const _credDlg = $('creditsOv');
if ($('btnCredits') && _credDlg) {
  $('btnCredits').onclick = () => { if (!_credDlg.open) _credDlg.showModal(); };
}
if ($('credCloseBtn') && _credDlg) {
  $('credCloseBtn').onclick = () => { _credDlg.close(); _credDlg.returnValue = ''; };
}
if ($('muteHudBtn')) $('muteHudBtn').onclick = e => { if (typeof toggleMute === 'function') toggleMute(); e.currentTarget.blur(); };
if ($('pauseHudBtn')) $('pauseHudBtn').onclick = e => { if (typeof togglePause === 'function') togglePause(); e.currentTarget.blur(); };
if ($('muteMenuBtn')) $('muteMenuBtn').onclick = e => { if (typeof toggleMute === 'function') toggleMute(); e.currentTarget.blur(); };
if ($('btnDebugCutscenes')) {
  const showDbg = typeof location !== 'undefined' && location.search.includes('debug=1');
  $('btnDebugCutscenes').style.display = showDbg ? '' : 'none';
  $('btnDebugCutscenes').onclick = () => { if (typeof toggleDebugMenu === 'function') toggleDebugMenu(true); };
}
const _setDlg = $('settingsOv');
if ($('btnSettings') && _setDlg) {
  $('btnSettings').onclick = () => { if (!_setDlg.open) _setDlg.showModal(); };
}
if ($('setCloseBtn') && _setDlg) {
  $('setCloseBtn').onclick = () => { _setDlg.close(); _setDlg.returnValue = ''; };
}
let _resetProgArmed = false;
let _resetProgTimer = null;
if ($('btnResetProgress')) {
  $('btnResetProgress').onclick = () => {
    const btn = $('btnResetProgress');
    if (!_resetProgArmed) {
      _resetProgArmed = true;
      btn.textContent = typeof tUI === 'function' ? tUI('btnResetProgressConfirm') : 'Confirmar: apagar tudo?';
      if (_resetProgTimer) clearTimeout(_resetProgTimer);
      _resetProgTimer = setTimeout(() => {
        _resetProgArmed = false;
        btn.textContent = typeof tUI === 'function' ? tUI('btnResetProgress') : 'Apagar progresso salvo';
      }, 5000);
      return;
    }
    _resetProgArmed = false;
    if (_resetProgTimer) { clearTimeout(_resetProgTimer); _resetProgTimer = null; }
    if (typeof resetSavedProgress === 'function') resetSavedProgress();
    btn.textContent = typeof tUI === 'function' ? tUI('btnResetProgressDone') : 'Progresso apagado';
    setTimeout(() => {
      btn.textContent = typeof tUI === 'function' ? tUI('btnResetProgress') : 'Apagar progresso salvo';
    }, 2200);
  };
}
if ($('setGfx')) {
  $('setGfx').onchange = e => {
    if (typeof safeStorageSet === 'function') safeStorageSet('oldone-gfx', e.target.value);
    if (typeof applySettings === 'function') applySettings();
  };
}
if ($('setTouch')) {
  $('setTouch').onchange = e => {
    if (typeof safeStorageSet === 'function') safeStorageSet('oldone-touch-sens', e.target.value);
    if (typeof applySettings === 'function') applySettings();
  };
}
if ($('setDiff')) {
  $('setDiff').onchange = e => {
    if (typeof safeStorageSet === 'function') safeStorageSet('oldone-diff', e.target.value);
    if (typeof applySettings === 'function') applySettings();
  };
}
if ($('setSfxVol')) {
  $('setSfxVol').oninput = e => {
    if (typeof safeStorageSet === 'function') safeStorageSet('oldone-sfx-vol', (Number(e.target.value) / 100).toFixed(2));
    if (typeof applySettings === 'function') applySettings();
  };
}
if ($('setMusicVol')) {
  $('setMusicVol').oninput = e => {
    if (typeof safeStorageSet === 'function') safeStorageSet('oldone-music-vol', (Number(e.target.value) / 100).toFixed(2));
    if (typeof applySettings === 'function') applySettings();
  };
}
const _bindBoolSet = (id, key) => {
  const el = $(id);
  if (!el) return;
  el.onchange = e => {
    if (typeof safeStorageSet === 'function') safeStorageSet(key, e.target.checked ? '1' : '0');
    if (typeof applySettings === 'function') applySettings();
  };
};
_bindBoolSet('setCheckpoints', 'oldone-checkpoints');
if ($('setImmortal')) {
  $('setImmortal').onchange = e => {
    if (typeof setImmortalMode === 'function') setImmortalMode(e.target.checked);
  };
}
_bindBoolSet('setReduceMotion', 'oldone-reduce-motion');
_bindBoolSet('setShake', 'oldone-shake');
_bindBoolSet('setReduceFlashes', 'oldone-reduce-flashes');
_bindBoolSet('setHighContrast', 'oldone-high-contrast');
_bindBoolSet('setLargeText', 'oldone-large-text');
const _fragDlg = $('fragmentsOv');
if ($('btnFragments') && _fragDlg) {
  $('btnFragments').onclick = () => {
    if (typeof syncFragmentsUI === 'function') syncFragmentsUI();
    if (!_fragDlg.open) _fragDlg.showModal();
  };
}
if ($('fragCloseBtn') && _fragDlg) {
  $('fragCloseBtn').onclick = () => { _fragDlg.close(); _fragDlg.returnValue = ''; };
}
if (typeof syncFragmentsUI === 'function') syncFragmentsUI();
if (typeof applySettings === 'function') applySettings();
$('debugOv').addEventListener('cancel', e => { e.preventDefault(); toggleDebugMenu(false); });
if ($('debugClose')) $('debugClose').onclick = () => { if (typeof toggleDebugMenu === 'function') toggleDebugMenu(false); };
if ($('btnResume')) $('btnResume').onclick = () => resumeGame();
if ($('btnImmortalPause')) $('btnImmortalPause').onclick = e => { if (typeof setImmortalMode === 'function') setImmortalMode(); e.currentTarget.blur(); };
if ($('btnRestartPause')) $('btnRestartPause').onclick = () => { resumeGame(); retryRun(LV, false); };
if ($('btnExitGame')) $('btnExitGame').onclick = () => exitToMenu();
const _goDlg = $('gameOverOv');
if (_goDlg) {
  _goDlg.addEventListener('cancel', e => {
    e.preventDefault();
    exitToMenu();
  });
}
for (const lb of document.querySelectorAll('[data-lang]')) {
  lb.onclick = e => {
    if (typeof setLang === 'function') setLang(lb.dataset.lang);
    e.currentTarget.blur();
  };
}
// Portrait accordion sync & menu inert management
const _portraitMQ = window.matchMedia('(orientation: portrait), (max-width: 680px)');
function syncMenuAccordions() {
  const isPortrait = _portraitMQ.matches;
  for (const det of document.querySelectorAll('#ov .menu-acc')) {
    const sum = det.querySelector(':scope > summary');
    if (isPortrait) {
      det.open = det.dataset.act === '1';
      if (sum) sum.removeAttribute('tabindex');
    } else {
      det.open = true;
      if (sum) sum.setAttribute('tabindex', '-1');
    }
  }
}
if (_portraitMQ.addEventListener) _portraitMQ.addEventListener('change', syncMenuAccordions);
else if (_portraitMQ.addListener) _portraitMQ.addListener(syncMenuAccordions);
syncMenuAccordions();

const _ovEl = $('ov');
if (_ovEl && typeof MutationObserver !== 'undefined') {
  const syncOvInert = () => {
    const hidden = _ovEl.classList.contains('off');
    _ovEl.inert = hidden;
    if (!hidden) _ovEl.scrollTop = 0;
  };
  new MutationObserver(syncOvInert).observe(_ovEl, { attributes: true, attributeFilter: ['class'] });
  syncOvInert();
}

$('vw').onclick = e => { setView(!FP); e.currentTarget.blur(); };
if ($('forkTouchL')) {
  $('forkTouchL').onclick = e => { e.stopPropagation(); if(touchCanPlay())chooseBranch(-1); e.currentTarget.blur(); };
}
if ($('forkTouchR')) {
  $('forkTouchR').onclick = e => { e.stopPropagation(); if(touchCanPlay())chooseBranch(1); e.currentTarget.blur(); };
}
try { if (localStorage.getItem('oldone-fp') === '1') setView(true); } catch (e) {}

addEventListener('keydown', e => {
  if (document.documentElement.dataset.gameReady !== 'true') return;
  if (typeof setInputMode === 'function') setInputMode('kb');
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
  if (curCfg().flight && typeof setHeavenHellDebug === 'function') {
    if (k === '7') { setHeavenHellDebug(0); return; }
    if (k === '8') { setHeavenHellDebug(0.5); return; }
    if (k === '9') { setHeavenHellDebug(1); return; }
    if (k === '0') { setHeavenHellDebug(null); return; }
  }
  if (k === 'Escape') {
    if (state === 'cutscene' && $('csMenuBtn') && $('csMenuBtn').style.display !== 'none') {
      e.preventDefault();
      $('csMenuBtn').click();
      return;
    }
    if (state === 'play' || state === 'final_scene' || state === 'sirens_intro' || state === 'sirens_capture' || paused) {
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
    if (typeof setImmortalMode === 'function') setImmortalMode();
    else {
      immortal = !immortal;
      if (immortal) dread = Math.min(dread, .2);
      const b = $('immBadge');
      if (b) b.style.display = immortal ? '' : 'none';
    }
    return;
  }
  if (k === 'v' || k === 'V') { setView(!FP); return; }
  if (k === 'm' || k === 'M') { if (typeof toggleMute === 'function') toggleMute(); return; }
  if (state === 'cutscene') {
    if (k === 'Enter' || k === ' ') { e.preventDefault(); advanceCutscene(); }
    return;
  }
  if (state !== 'play') {
    const goDlg = $('gameOverOv');
    if (goDlg && goDlg.open) {
      if (k === 'Enter' || k === ' ') {
        const ae = document.activeElement;
        if (ae !== $('goMenuBtn') && ae !== $('goNextChapBtn') && $('goRetryBtn')) {
          e.preventDefault();
          $('goRetryBtn').click();
        }
      }
      return;
    }
    if ((k === 'Enter' || k === ' ') && !$('ov').classList.contains('off')) {
      const ae = document.activeElement;
      const onControl = ae && ae.closest && ae.closest('#ov') && /^(BUTTON|SUMMARY|A|INPUT|SELECT|TEXTAREA)$/.test(ae.tagName);
      if (!onControl) {
        e.preventDefault();
        start();
      }
    }
    return;
  }
  keysDown[k.toLowerCase()] = true;
  if (curCfg().flight || curCfg().freefall) {
    if (k.startsWith('Arrow') || k === ' ') e.preventDefault();
    if (curCfg().freefall && k === ' ' && !e.repeat && FF.flipped) FF.recoverQueued = true;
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
  if(k==='Shift'){
    e.preventDefault();
    if(!e.repeat)requestRunnerSprint();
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
  // LT / L3; RT remains available for weapons.
  const sprintBtn=btn(6)||btn(10),sprintEdge=edge('runnerSprint',sprintBtn);
  if ((left || right || up || down || lb || rb || aBtn || bBtn || startBtn || sprintBtn) && typeof setInputMode === 'function') {
    setInputMode('gp');
  }

  if (edge('start', startBtn) && (state === 'play' || state === 'final_scene' || state === 'sirens_intro' || state === 'sirens_capture' || paused)) {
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
      if (edge('a', aBtn) && FF.flipped) FF.recoverQueued = true;
      keysDown[' '] = aBtn;
    }
    return;
  }
  const mods = getActiveMods();
  const lr = mods.invertLR ? -1 : 1;
  if (sprintEdge)requestRunnerSprint();
  if (edge('lb', lb)) chooseBranch(-1);
  if (edge('rb', rb)) chooseBranch(1);
  if (edge('left', left)) dodge(-1 * lr);
  if (edge('right', right)) dodge(1 * lr);
  if (edge('up', up || aBtn)) (mods.invertUD ? duck : jump)();
  if (edge('down', down || bBtn)) (mods.invertUD ? jump : duck)();
  if (curCfg().hasWeapon && edge('shoot', btn(2) || btn(7)) && typeof fireWeapon === 'function') fireWeapon();
}

const runnerSprintButton=$('runnerSprintBtn');
if(runnerSprintButton)runnerSprintButton.addEventListener('click',e=>{
  e.stopPropagation();requestRunnerSprint();e.currentTarget.blur();
});
addEventListener('keyup', e => { keysDown[e.key.toLowerCase()] = false; });
addEventListener('blur', () => { for (const k in keysDown) keysDown[k] = false; if(typeof runnerSprint!=='undefined')runnerSprint.cancel(); });

// GTA-style optional mouse camera orbit in Free-Roam mode (Pointer Lock on click or mouse drag)
let frMouseDrag = false;
$('c').addEventListener('mousedown', e => {
  if (state !== 'play') return;
  if (curCfg().freefall && typeof FF !== 'undefined' &&
      ['swim', 'surface_swim', 'surface_vortex'].includes(FF.subPhase)) {
    keysDown[' '] = true;
    return;
  }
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
addEventListener('mouseup', () => {
  frMouseDrag = false;
  if (typeof curCfg === 'function' && curCfg().freefall) keysDown[' '] = false;
});
addEventListener('mousemove', e => {
  if (state !== 'play' || !curCfg().freeRoam) return;
  if (document.pointerLockElement === $('c') || frMouseDrag) {
    frCamYaw -= e.movementX * .0038;
    frCamPitch = Math.max(.08, Math.min(.72, frCamPitch + e.movementY * .0026));
  }
});

// Keep origin for discrete swipes and last position for continuous movement.
let touchGesture = null;
function findTouch(touches, id) {
  return Array.from(touches).find(touch => touch.identifier === id);
}
function clearTouchGesture() {
  touchGesture = null;
}
function touchCanPlay() {
  return state === 'play' && !paused && !(typeof isDebugOpen === 'function' && isDebugOpen());
}
// Read the live touch independently of keyboard/gamepad keys. A held finger
// remains active when the player transitions from sinking to swimming to the surface.
function isFreefallSwimTouchHeld() {
  return !!(touchGesture && touchCanPlay() && touchGesture.lv === LV && curCfg().freefall &&
    typeof FF !== 'undefined' && ['swim', 'surface_swim', 'surface_vortex'].includes(FF.subPhase));
}
addEventListener('touchstart', e => {
  if (typeof setInputMode === 'function') setInputMode('touch');
  if (!touchCanPlay() || touchGesture || !e.changedTouches.length) return;
  if (e.target.closest && e.target.closest('button, a, input, select, textarea, dialog, #pauseOv')) return;
  const c = e.changedTouches[0];
  touchGesture = { id: c.identifier, startX: c.clientX, startY: c.clientY,
    lastX: c.clientX, lastY: c.clientY, lv: LV };
}, { passive: true });
addEventListener('touchmove', e => {
  if (!touchGesture) return;
  if (!touchCanPlay() || touchGesture.lv !== LV) { clearTouchGesture(); return; }
  const c = findTouch(e.touches, touchGesture.id);
  if (!c) return;
  const dx = c.clientX - touchGesture.lastX, dy = c.clientY - touchGesture.lastY;
  touchGesture.lastX = c.clientX; touchGesture.lastY = c.clientY;
  if (curCfg().flight) {
    px = Math.max(-5.4, Math.min(5.4, px + dx * .028));
    py = Math.max(.9, Math.min(7.4, py - dy * .028));
  } else if (curCfg().freefall && typeof FF !== 'undefined') {
    if (FF.subPhase === 'fall') {
      // Reserve a deliberate downward swipe only while facing the sky.
      if (FF.flipped && c.clientY - touchGesture.startY >= 42 &&
          c.clientY - touchGesture.startY > Math.abs(c.clientX - touchGesture.startX)) {
        FF.recoverQueued = true;
        clearTouchGesture();
        return;
      }
      FF.vx += dx * .16;
      FF.vz += dy * .16;
    } else if (FF.subPhase === 'swim') {
      FF.uwX = Math.max(-5.5, Math.min(5.5, FF.uwX + dx * .022));
    } else if (FF.subPhase === 'surface_swim' || FF.subPhase === 'surface_vortex') {
      // Horizontal drag changes heading while the held finger propels the swimmer.
      FF.surfSwimYaw -= dx * .006;
    }
  }
}, { passive: true });
addEventListener('touchend', e => {
  if (!touchGesture) return;
  const c = findTouch(e.changedTouches, touchGesture.id);
  if (!c) return;
  const gesture = touchGesture;
  clearTouchGesture();
  if (!touchCanPlay() || gesture.lv !== LV || curCfg().flight || curCfg().freefall) return;
  const mods = getActiveMods();
  const lr = mods.invertLR ? -1 : 1;
  const actUp = () => (mods.invertUD ? duck() : jump());
  const actDown = () => (mods.invertUD ? jump() : duck());
  const dx = c.clientX - gesture.startX, dy = c.clientY - gesture.startY;
  const sens = typeof touchSens !== 'undefined' ? touchSens : 1.0;
  const swipeMin = 24 / sens;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < swipeMin) actUp();
  else if (Math.abs(dx) > Math.abs(dy)) dodge((dx > 0 ? 1 : -1) * lr);
  else if (dy < 0) actUp();
  else actDown();
}, { passive: true });
addEventListener('touchcancel', e => {
  if (touchGesture && findTouch(e.changedTouches, touchGesture.id)) clearTouchGesture();
}, { passive: true });
addEventListener('blur', clearTouchGesture);

function resize() {
  const vv = typeof visualViewport !== 'undefined' && visualViewport;
  const w = Math.max(1, Math.round((vv && vv.width) || innerWidth));
  const h = Math.max(1, Math.round((vv && vv.height) || innerHeight));
  if (typeof syncGraphicsResolution === 'function') syncGraphicsResolution();
  R.setSize(w, h);
  cam.aspect = w / h;
  cam.fov = typeof computeResponsiveBaseFov === 'function'
    ? computeResponsiveBaseFov(cam.aspect)
    : (cam.aspect < 1 ? 84 : 68);
  cam.updateProjectionMatrix();
}
addEventListener('resize', resize);
addEventListener('orientationchange', () => setTimeout(resize, 120));
if (typeof visualViewport !== 'undefined' && visualViewport && visualViewport.addEventListener) {
  visualViewport.addEventListener('resize', resize);
}
if (typeof document !== 'undefined' && document.addEventListener) {
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) return;
    for (const k in keysDown) keysDown[k] = false;
    clearTouchGesture();
    if (typeof runnerSprint !== 'undefined') runnerSprint.cancel();
    if ((state === 'play' || state === 'final_scene' || state === 'sirens_intro' || state === 'sirens_capture') && !paused && typeof pauseGame === 'function') {
      pauseGame();
    }
  });
}
resize();


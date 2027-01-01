// Minimal contextual in-run tutorial (first ~200m, one prompt at a time, input-aware, persisted once complete)

const TUT_STORAGE_KEY = 'oldone-tut-done';
let lastInputMode = 'kb'; // 'kb' | 'touch' | 'gp'

const TUT = {
  done: false,
  activeKey: null,
  timer: 0,
  cooldown: 0,
  seen: { jump: false, slide: false, lane: false, ring: false, dread: false, fork: false }
};

try {
  TUT.done = localStorage.getItem(TUT_STORAGE_KEY) === '1';
} catch (e) {}

function setInputMode(mode) {
  if (mode !== 'kb' && mode !== 'touch' && mode !== 'gp') return;
  if (lastInputMode === mode) return;
  lastInputMode = mode;
  // Refresh active tutorial banner text immediately when input device changes
  if (TUT.activeKey) renderTutBanner(TUT.activeKey);
}

function renderTutBanner(key) {
  const el = $('tutBanner');
  if (!el) return;
  if (!key) {
    el.classList.remove('on');
    return;
  }
  const txt = typeof tTut === 'function' ? tTut(key, lastInputMode) : '';
  if (!txt) {
    el.classList.remove('on');
    return;
  }
  el.textContent = txt;
  el.classList.add('on');
}

function resetTutorialRunState() {
  TUT.activeKey = null;
  TUT.timer = 0;
  TUT.cooldown = 0.4;
  renderTutBanner(null);
}

function replayTutorial() {
  TUT.done = false;
  TUT.activeKey = null;
  TUT.timer = 0;
  TUT.cooldown = 0.3;
  for (const k in TUT.seen) TUT.seen[k] = false;
  try { localStorage.removeItem(TUT_STORAGE_KEY); } catch (e) {}
  if (typeof start === 'function') start(0);
}

function markTutorialDone() {
  TUT.done = true;
  TUT.activeKey = null;
  TUT.timer = 0;
  renderTutBanner(null);
  try { localStorage.setItem(TUT_STORAGE_KEY, '1'); } catch (e) {}
}

function showTutPrompt(key, duration = 3.2) {
  TUT.seen[key] = true;
  TUT.activeKey = key;
  TUT.timer = duration;
  renderTutBanner(key);
}

function updateTutorial(dt) {
  if (debugRun) return;
  const el = $('tutBanner');
  if (!el) return;
  const cfg = typeof curCfg === 'function' ? curCfg() : null;
  if (TUT.done || state !== 'play' || paused || !cfg || cfg.freefall || cfg.flight || cfg.freeRoam) {
    if (el.classList.contains('on')) el.classList.remove('on');
    return;
  }

  // Active prompt countdown (never pauses gameplay)
  if (TUT.activeKey) {
    TUT.timer -= dt;
    if (TUT.timer <= 0) {
      TUT.activeKey = null;
      TUT.cooldown = 0.55;
      renderTutBanner(null);
      const allSeen = Object.values(TUT.seen).every(Boolean);
      if (allSeen || dist >= 240) markTutorialDone();
    }
    return;
  }

  if (TUT.cooldown > 0) {
    TUT.cooldown -= dt;
    return;
  }

  if (dist >= 240) {
    markTutorialDone();
    return;
  }

  // 1. Upcoming fork (highest priority when approaching a junction)
  if (!TUT.seen.fork && curSeg && (curSeg.type === 'fork' || curSeg.type === 'yfork' || curSeg.isIntersection)) {
    showTutPrompt('fork', 3.6);
    return;
  }

  // 2. Upcoming collectible ring
  if (!TUT.seen.ring && typeof sigs !== 'undefined' && sigs.length) {
    for (let i = 0; i < sigs.length; i++) {
      const ds = segDistFromPlayer(sigs[i].seg, sigs[i].s);
      if (ds > 8 && ds < 46) {
        showTutPrompt('ring', 3.4);
        return;
      }
    }
  }

  // 3. Upcoming obstacles (low -> jump, high -> slide, tall/blocking -> change lane)
  if (typeof obs !== 'undefined' && obs.length) {
    for (let i = 0; i < obs.length; i++) {
      const o = obs[i];
      if (o.hit || !o.seg) continue;
      const ds = segDistFromPlayer(o.seg, o.s);
      if (ds < 10 || ds > 42) continue;
      if (!TUT.seen.slide && o.yb >= 0.7) {
        showTutPrompt('slide', 3.0);
        return;
      }
      if (!TUT.seen.jump && o.yb < 0.7 && o.yt <= 1.35) {
        showTutPrompt('jump', 3.0);
        return;
      }
      if (!TUT.seen.lane && o.yb < 0.7 && o.yt > 1.35) {
        showTutPrompt('lane', 3.0);
        return;
      }
    }
  }

  // 4. Fallback lane prompt early in run if no tall block appeared yet
  if (!TUT.seen.lane && dist >= 28) {
    showTutPrompt('lane', 2.8);
    return;
  }

  // 5. Dread bar explanation around ~75m
  if (!TUT.seen.dread && dist >= 75) {
    showTutPrompt('dread', 3.8);
    return;
  }
}

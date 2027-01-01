// Meaningful Fork System:
// - Risk/Reward run-state stretch profiles (~240m) altering real spawn density, rings, dread, fog & speed
// - Persistent Collectible Narrative Fragments (8 total, "?" silhouettes for uncollected)
// - Hesitation mechanic (rising Dread + pulsing bar + whisper, auto-picks riskier side on timeout without instant death)
// - Route Memory counter (risk vs flight choices displayed on chapter end / Game Over)

const FRAG_STORAGE_KEY = 'oldone-fragments';

const FORK_PROFILES = {
  dense_rings: {
    id: 'dense_rings',
    category: 'risk',
    icon: '✦',
    len: 240,
    spawnGapMult: 0.78,
    multiBonus: 0.25,
    ringChance: 0.85,
    dreadRate: 0,
    fogMult: 1.0,
    speedMult: 1.0,
    pt: 'Denso, com anéis',
    en: 'Dense, with rings'
  },
  clean_stalk: {
    id: 'clean_stalk',
    category: 'flight',
    icon: '👁',
    len: 240,
    spawnGapMult: 1.48,
    multiBonus: -0.35,
    ringChance: 0.14,
    dreadRate: 0.042,
    fogMult: 1.0,
    speedMult: 1.0,
    pt: 'Limpo, ele se aproxima',
    en: 'Clear, it closes in'
  },
  dark_mist: {
    id: 'dark_mist',
    category: 'flight',
    icon: '☾',
    len: 240,
    spawnGapMult: 1.28,
    multiBonus: -0.25,
    ringChance: 0.45,
    dreadRate: -0.025,
    fogMult: 1.55,
    speedMult: 0.94,
    pt: 'Névoa densa, mais calmo',
    en: 'Thick mist, calmer'
  },
  fast_rush: {
    id: 'fast_rush',
    category: 'risk',
    icon: '⚡',
    len: 240,
    spawnGapMult: 0.90,
    multiBonus: 0.15,
    ringChance: 0.62,
    dreadRate: 0.012,
    fogMult: 0.92,
    speedMult: 1.16,
    pt: 'Rápido e arriscado',
    en: 'Fast and risky'
  }
};

const FORK_PAIRS = [
  ['dense_rings', 'clean_stalk'],
  ['fast_rush', 'dark_mist'],
  ['dense_rings', 'dark_mist'],
  ['fast_rush', 'clean_stalk']
];

const NARRATIVE_FRAGMENTS = [
  {
    id: 'frag_1', acts: [1],
    icon: '✉',
    ptTitle: 'Bilhete no Armário',
    enTitle: 'Locker Note',
    ptHint: 'Sussurrado nas bifurcações do Ato I (bairro e caminho da escola).',
    enHint: 'Whispered along Act I forks (neighborhood and road to school).',
    ptBody: '"Não olhe para a estática no corredor. Eles só ganham forma quando você para de correr."',
    enBody: '"Do not stare into the static down the hall. They only take shape when you stop running."'
  },
  {
    id: 'frag_2', acts: [2],
    icon: '📋',
    ptTitle: 'Prontuário — Ala 4B',
    enTitle: 'Chart — Ward 4B',
    ptHint: 'Escondido nos desvios iniciais do Ato II (sedação pesada).',
    enHint: 'Hidden in early Act II detours (heavy sedation).',
    ptBody: '"Paciente relata que a rua atrás da escola nunca termina. Aumentar sedação noturna."',
    enBody: '"Patient insists the road behind the school never ends. Increase night sedation."'
  },
  {
    id: 'frag_3', acts: [1],
    icon: '🎞',
    ptTitle: 'Memória de Infância',
    enTitle: 'Childhood Memory',
    ptHint: 'Encontrado nos becos e atalhos arriscados do Ato I.',
    enHint: 'Found along risky alleys and shortcuts in Act I.',
    ptBody: '"Os passos no beco eram pesados demais para serem apenas dos garotos."',
    enBody: '"The footsteps in the alley were far too heavy to belong only to the boys."'
  },
  {
    id: 'frag_4', acts: [4],
    icon: '🔑',
    ptTitle: 'Chave Enferrujada',
    enTitle: 'Rusted Key',
    ptHint: 'Perdido nas bifurcações das alas do Ato IV (Hospício e Pátio).',
    enHint: 'Lost among Act IV forks (Madhouse wards and Courtyard).',
    ptBody: '"Todas as portas do pátio abrem para o mesmo corredor, mas os ganchos nunca estão no mesmo lugar."',
    enBody: '"Every courtyard door opens to the same corridor, yet the hooks never hang in the same spot."'
  },
  {
    id: 'frag_5', acts: [2, 3],
    icon: '🎙',
    ptTitle: 'Fita da Sessão 12',
    enTitle: 'Session 12 Tape',
    ptHint: 'Gravado entre os desvios do Ato II e III.',
    enHint: 'Recorded between Act II and Act III detours.',
    ptBody: '"Doutor, se o senhor também está vendo o vórtice acima das árvores, por que ninguém corre?"',
    enBody: '"Doctor, if you see the vortex above the trees too, why is nobody else running?"'
  },
  {
    id: 'frag_6', acts: [4],
    icon: '🌊',
    ptTitle: 'Eco da Ilha',
    enTitle: 'Echo of the Island',
    ptHint: 'Deriva nas rotas enevoadas do Ato IV (Vidro Estilhaçado).',
    enHint: 'Drifts through misty routes in Act IV (Fractured Glass).',
    ptBody: '"A luz do farol parecia tão perto. Só percebi tarde demais que o mar estava girando ao contrário."',
    enBody: '"The lighthouse looked so close. I only noticed too late that the sea was spinning backward."'
  },
  {
    id: 'frag_7', acts: [3],
    icon: '🕯',
    ptTitle: 'Sussurro no Pântano',
    enTitle: 'Swamp Whisper',
    ptHint: 'Ecoa nas encruzilhadas sombrias do Ato III.',
    enHint: 'Echoes through the dark crossroads of Act III.',
    ptBody: '"Escolher o atalho limpo traz silêncio — e no silêncio ele ouve cada batida do seu coração."',
    enBody: '"Choosing the clear path brings silence—and in the silence it hears every heartbeat."'
  },
  {
    id: 'frag_8', acts: [4],
    icon: '👁',
    ptTitle: 'Última Anotação',
    enTitle: 'Final Note',
    ptHint: 'Aguarda nas rotas mais arriscadas do Ato IV (Ermo Sem Fim).',
    enHint: 'Awaits on the riskiest routes of Act IV (Endless Wilderness).',
    ptBody: '"Mesmo depois do branco total, a espiral sempre volta pelo canto do olho."',
    enBody: '"Even after the pure white calm, the spiral always returns from the corner of your eye."'
  }
];

let _forkPairIdx = 0;
let pendingFragmentRewards = []; // earned after completing each chosen stretch
let runAwardedFragments = new Set(); // guards against any reward duplication within a run/checkpoint lineage
let activeForkStretch = null; // { profile, startDist, endDist, fragmentId }
let routeMemory = { risk: 0, flight: 0 };
let _hesitateWhisperT = 0;
let _fragToastTimer = null;

function playFragmentPickupSfx() {
  if (typeof AC === 'undefined' || !AC || (typeof muted !== 'undefined' && muted)) return;
  try {
    const n = AC.currentTime;
    const vol = 0.085 * (typeof sfxVol === 'number' ? sfxVol : 1.0);
    [523.25, 659.25, 783.99].forEach((hz, idx) => {
      const o = AC.createOscillator();
      const g = AC.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(hz, n + idx * 0.075);
      g.gain.setValueAtTime(0.001, n + idx * 0.075);
      g.gain.linearRampToValueAtTime(Math.max(0.001, vol), n + idx * 0.075 + 0.025);
      g.gain.exponentialRampToValueAtTime(0.0005, n + idx * 0.075 + 0.42);
      o.connect(g);
      g.connect(AC.destination);
      o.start(n + idx * 0.075);
      o.stop(n + idx * 0.075 + 0.45);
    });
  } catch (e) {}
}

function getCollectedFragments() {
  try {
    const raw = localStorage.getItem(FRAG_STORAGE_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr : [];
  } catch (e) { return []; }
}

function queueFragmentReward(fragId, atDist) {
  if (!fragId) return false;
  if (!NARRATIVE_FRAGMENTS.some(f => f.id === fragId)) return false;
  if (runAwardedFragments.has(fragId)) return false;
  if (getCollectedFragments().includes(fragId)) return false;
  if (pendingFragmentRewards.some(r => r.id === fragId)) return false;
  pendingFragmentRewards.push({ id: fragId, atDist });
  return true;
}

function collectFragment(fragId) {
  if (typeof debugRun !== 'undefined' && debugRun) return false;
  const frag = NARRATIVE_FRAGMENTS.find(f => f.id === fragId);
  if (!frag) return false;
  if (runAwardedFragments.has(frag.id)) return false;
  const set = new Set(getCollectedFragments());
  const isNew = !set.has(frag.id);
  runAwardedFragments.add(frag.id);
  if (isNew) {
    set.add(frag.id);
    try { localStorage.setItem(FRAG_STORAGE_KEY, JSON.stringify([...set])); } catch (e) {}
  }
  syncFragmentsUI();
  if (isNew) {
    playFragmentPickupSfx();
    if (typeof intrusiveMemories !== 'undefined' && typeof intrusiveMemories.notifyFragmentCollected === 'function') {
      intrusiveMemories.notifyFragmentCollected(frag, set.size, NARRATIVE_FRAGMENTS.length);
    } else {
      const pt = typeof getLang === 'function' ? getLang() === 'pt-BR' : true;
      const title = pt ? frag.ptTitle : frag.enTitle;
      const el = $('tutBanner');
      const turnHintOn = $('turnHint') && $('turnHint').classList?.contains('on');
      const tutActive = (typeof TUT !== 'undefined' && TUT && TUT.activeKey);
      if (el && !tutActive && !turnHintOn) {
        if (_fragToastTimer) clearTimeout(_fragToastTimer);
        el.textContent = pt
          ? `${frag.icon} Fragmento ${set.size}/${NARRATIVE_FRAGMENTS.length}: "${title}"`
          : `${frag.icon} Fragment ${set.size}/${NARRATIVE_FRAGMENTS.length}: "${title}"`;
        el.classList.add('on');
        _fragToastTimer = setTimeout(() => {
          _fragToastTimer = null;
          if (el && (!TUT || !TUT.activeKey)) el.classList.remove('on');
        }, 3600);
      }
    }
  }
  return isNew;
}

function campaignFragmentAct(chapter) {
  if (/^ch[123]_/.test(chapter || '')) return 1;
  const match=/^act([234])_/.exec(chapter || '');
  return match?Number(match[1]):null;
}
function pickNextFragmentId(preferOffset = 0, chapter=activeStoryChapterId) {
  const act=campaignFragmentAct(chapter);
  if (!act) return null;
  const owned=new Set(getCollectedFragments());
  const reserved=new Set(pendingFragmentRewards.map(r=>r.id));
  const eligible=NARRATIVE_FRAGMENTS.filter(f=>f.acts.includes(act)&&!owned.has(f.id)&&!reserved.has(f.id)&&!runAwardedFragments.has(f.id));
  return eligible.length?eligible[preferOffset%eligible.length].id:null;
}

function assignForkChoices(seg) {
  if (!seg || seg.forkChoices) return seg && seg.forkChoices;
  const pair = FORK_PAIRS[_forkPairIdx % FORK_PAIRS.length];
  _forkPairIdx++;
  const flip = rnd('route') < 0.5;
  const leftId = flip ? pair[1] : pair[0];
  const rightId = flip ? pair[0] : pair[1];
  seg.forkChoices = {
    left: FORK_PROFILES[leftId],
    right: FORK_PROFILES[rightId],
    leftFrag: pickNextFragmentId(0),
    rightFrag: pickNextFragmentId(1)
  };
  return seg.forkChoices;
}

function formatForkPrompt(seg, queuedDir) {
  const ch = assignForkChoices(seg);
  if (!ch) return '';
  const pt = typeof getLang === 'function' ? getLang() === 'pt-BR' : true;
  const catLbl = p => p.category === 'risk'
    ? (pt ? 'RISCO · anéis/frag' : 'RISK · rings/frag')
    : (pt ? 'FUGA · mais seguro' : 'FLIGHT · safer');
  const lName = `${ch.left.icon} ${catLbl(ch.left)}`;
  const rName = `${ch.right.icon} ${catLbl(ch.right)}`;
  const lTag = queuedDir === 1 ? `[✓ ${lName}]` : `← Q: ${lName}`;
  const rTag = queuedDir === -1 ? `[✓ ${rName}]` : `E →: ${rName}`;
  return `${lTag}  |  ${rTag}`;
}

function syncRouteHud() {
  const el = $('routeHud');
  if (!el) return;
  const cfg = typeof curCfg === 'function' ? curCfg() : null;
  const total = routeMemory.risk + routeMemory.flight;
  const show = state === 'play' && cfg && !cfg.freefall && !cfg.flight && (cfg.endingOnWin || total > 0);
  el.style.display = show ? 'block' : 'none';
  if (!show) return;
  const pt = typeof getLang === 'function' ? getLang() === 'pt-BR' : true;
  const txt = $('routeHudTxt');
  if (txt) {
    txt.textContent = pt
      ? `⚡ Risco ${routeMemory.risk} · ☾ Fuga ${routeMemory.flight}`
      : `⚡ Risk ${routeMemory.risk} · ☾ Flight ${routeMemory.flight}`;
  }
  const fill = $('routeRiskFill');
  if (fill) {
    const pct = total > 0 ? Math.round((routeMemory.risk / total) * 100) : 50;
    fill.style.width = pct + '%';
  }
}

function activateForkChoice(seg, dir, timedOut = false) {
  const ch = seg && seg.forkChoices ? seg.forkChoices : assignForkChoices(seg);
  if (!ch) return;
  const picked = dir === 1 ? ch.left : ch.right;
  let fragId = dir === 1 ? ch.leftFrag : ch.rightFrag;
  // Nearby forks may have been generated before the previous choice was made.
  if (!fragId || runAwardedFragments.has(fragId) || getCollectedFragments().includes(fragId) || pendingFragmentRewards.some(r=>r.id===fragId)) {
    fragId=pickNextFragmentId(dir===1?0:1);
  }
  if (!picked) return;
  activeForkStretch = {
    profile: picked,
    startDist: dist,
    endDist: dist + (picked.len || 240),
    fragmentId: fragId
  };
  if (fragId) queueFragmentReward(fragId, activeForkStretch.endDist);
  if (picked.category === 'risk') routeMemory.risk++;
  else routeMemory.flight++;
  syncRouteHud();
  if (typeof playForkConfirmSfx === 'function') playForkConfirmSfx(picked.category === 'risk');

  setHesitationUI(false);
  if (timedOut) {
    // Indecision applies Dread cost + subtle jolt without instant death
    dread = Math.min(0.95, dread + 0.14);
    shake = 0.42;
    thump(0.55);
  }
}

function getRiskierDir(seg) {
  const ch = seg && seg.forkChoices ? seg.forkChoices : assignForkChoices(seg);
  if (!ch) return 1;
  return ch.left.category === 'risk' ? 1 : -1;
}

function playHesitationWhisper() {
  if (!AC || muted) return;
  try {
    const n = AC.currentTime;
    const o = AC.createOscillator();
    const g = AC.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(160 + dread * 90, n);
    o.frequency.exponentialRampToValueAtTime(95, n + 0.24);
    g.gain.setValueAtTime(0.001, n);
    g.gain.linearRampToValueAtTime(0.065, n + 0.05);
    g.gain.exponentialRampToValueAtTime(0.001, n + 0.26);
    o.connect(g);
    g.connect(AC.destination);
    o.start(n);
    o.stop(n + 0.28);
  } catch (e) {}
}

function setHesitationUI(active) {
  const dr = document.querySelector('.dr');
  if (dr) dr.classList.toggle('hesitating', !!active);
  const th = $('turnHint');
  if (th) th.classList.toggle('hesitating', !!active);
}

function updateForkStretch(dt) {
  if (state !== 'play' || paused) return;
  if (activeForkStretch) {
    const p = activeForkStretch.profile;
    if (p.dreadRate) dread = Math.max(0.08, Math.min(0.98, dread + p.dreadRate * dt));
    if (dist >= activeForkStretch.endDist) activeForkStretch = null;
  }
  const ready = pendingFragmentRewards.filter(r => dist >= r.atDist);
  pendingFragmentRewards = pendingFragmentRewards.filter(r => dist < r.atDist);
  const dispatched = new Set();
  for (const reward of ready) {
    if (!reward || !reward.id || dispatched.has(reward.id)) continue;
    dispatched.add(reward.id);
    collectFragment(reward.id);
  }
}

function captureForkCheckpoint() {
  const seenIds = new Set();
  const rewards = [];
  for (const r of pendingFragmentRewards) {
    if (!r || !r.id || seenIds.has(r.id)) continue;
    seenIds.add(r.id);
    rewards.push({ ...r });
  }
  return {
    memory: { ...routeMemory },
    pairIndex: _forkPairIdx,
    stretch: activeForkStretch ? { ...activeForkStretch } : null,
    rewards,
    awarded: [...runAwardedFragments]
  };
}

function restoreForkCheckpoint(snapshot) {
  if (!snapshot) return;
  routeMemory = { ...snapshot.memory };
  _forkPairIdx = snapshot.pairIndex ?? _forkPairIdx;
  activeForkStretch = snapshot.stretch ? { ...snapshot.stretch } : null;
  const owned = new Set(getCollectedFragments());
  runAwardedFragments = new Set([...(snapshot.awarded || []), ...owned]);
  const seenIds = new Set();
  pendingFragmentRewards = [];
  for (const r of (snapshot.rewards || [])) {
    if (!r || !r.id || seenIds.has(r.id) || runAwardedFragments.has(r.id) || owned.has(r.id)) continue;
    seenIds.add(r.id);
    pendingFragmentRewards.push({ ...r });
  }
  syncRouteHud();
}

function resetForkState(preserveRoute = false) {
  if (_fragToastTimer) { clearTimeout(_fragToastTimer); _fragToastTimer = null; }
  if ($('tutBanner') && (!TUT || !TUT.activeKey)) $('tutBanner').classList.remove('on');
  activeForkStretch = null;
  pendingFragmentRewards = [];
  if (!preserveRoute) {
    routeMemory = { risk: 0, flight: 0 };
    _forkPairIdx = 0;
    runAwardedFragments.clear();
  }
  _hesitateWhisperT = 0;
  setHesitationUI(false);
  syncRouteHud();
}

function formatRouteMemorySummary() {
  if (routeMemory.risk + routeMemory.flight === 0) return '';
  const pt = typeof getLang === 'function' ? getLang() === 'pt-BR' : true;
  const counts = pt
    ? `Escolhas de rota: risco ${routeMemory.risk}× · fuga ${routeMemory.flight}×`
    : `Route choices: risk ${routeMemory.risk}× · flight ${routeMemory.flight}×`;
  let reason = '';
  if (routeMemory.risk > routeMemory.flight) {
    reason = pt ? 'Você escolheu o risco até o fim.' : 'You chose risk to the very end.';
  } else if (routeMemory.flight > routeMemory.risk) {
    reason = pt ? 'Você fugiu sempre que pôde.' : 'You chose flight whenever you could.';
  } else {
    reason = pt ? 'Suas escolhas oscilaram entre risco e fuga.' : 'Your choices balanced between risk and flight.';
  }
  return `${counts} — ${reason}`;
}

function syncFragmentsUI() {
  const owned = new Set(getCollectedFragments());
  const pt = typeof getLang === 'function' ? getLang() === 'pt-BR' : true;
  const btn = $('btnFragments');
  if (btn) {
    btn.textContent = pt
      ? `✦ Fragmentos: ${owned.size}/${NARRATIVE_FRAGMENTS.length}`
      : `✦ Fragments: ${owned.size}/${NARRATIVE_FRAGMENTS.length}`;
  }
  const titleEl = $('fragTitle');
  if (titleEl) {
    titleEl.textContent = pt
      ? `Fragmentos da História (${owned.size}/${NARRATIVE_FRAGMENTS.length})`
      : `Story Fragments (${owned.size}/${NARRATIVE_FRAGMENTS.length})`;
  }
  const list = $('fragList');
  if (!list) return;
  list.innerHTML = '';
  const allFound = owned.size >= NARRATIVE_FRAGMENTS.length;
  const rewardCard = document.createElement('div');
  rewardCard.className = 'frag-card frag-reward' + (allFound ? ' unlocked' : ' locked');
  if (allFound) {
    rewardCard.innerHTML = `<div class="frag-head"><span>✦</span><b>${pt ? 'Arquivo Completo (8/8) — Epílogo Secreto Desbloqueado' : 'Complete File (8/8) — Secret Epilogue Unlocked'}</b></div><p>${pt ? 'Todos os fragmentos foram reunidos. Leia o arquivo secreto que revela a origem do ciclo.' : 'All fragments gathered. Read the secret file revealing the origin of the loop.'}</p>`;
    const epBtn = document.createElement('button');
    epBtn.type = 'button';
    epBtn.className = 'primary';
    epBtn.style.marginTop = '8px';
    epBtn.textContent = pt ? 'Ler Epílogo Secreto' : 'Read Secret Epilogue';
    epBtn.onclick = () => {
      const dlg = $('fragmentsOv');
      if (dlg && dlg.open) { dlg.close(); dlg.returnValue = ''; }
      if (typeof playCutscene === 'function') {
        playCutscene('fragments_epilogue', () => {
          state = 'title';
          if ($('ov')) $('ov').classList.remove('off');
          if (typeof syncHudVisibility === 'function') syncHudVisibility();
        });
      }
    };
    rewardCard.appendChild(epBtn);
  } else {
    rewardCard.innerHTML = `<div class="frag-head"><span>✦</span><b>${pt ? `Recompensa 8/8 (${owned.size}/${NARRATIVE_FRAGMENTS.length})` : `8/8 Reward (${owned.size}/${NARRATIVE_FRAGMENTS.length})`}</b></div><p>${pt ? 'Reúna os 8 fragmentos nas bifurcações da campanha para desbloquear o Epílogo Secreto aqui.' : 'Gather all 8 fragments across campaign forks to unlock the Secret Epilogue here.'}</p>`;
  }
  list.appendChild(rewardCard);

  for (const f of NARRATIVE_FRAGMENTS) {
    const has = owned.has(f.id);
    const card = document.createElement('div');
    card.className = 'frag-card' + (has ? '' : ' locked');
    card.innerHTML = has
      ? `<div class="frag-head"><span>${f.icon}</span><b>${pt ? f.ptTitle : f.enTitle}</b></div><p>${pt ? f.ptBody : f.enBody}</p>`
      : `<div class="frag-head"><span>?</span><b>???</b></div><p>${pt ? (f.ptHint || 'Escolha caminhos alternativos nas bifurcações para revelar.') : (f.enHint || 'Take alternate paths at forks to uncover.')}</p>`;
    list.appendChild(card);
  }
}


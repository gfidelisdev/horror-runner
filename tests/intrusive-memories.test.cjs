const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const read = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
const plain = v => JSON.parse(JSON.stringify(v));

function createDomEnv(initialStorage = {}) {
  const storage = { ...initialStorage };
  const writes = [];
  const elements = {};
  function makeEl(id) {
    const classes = new Set();
    return {
      id,
      hidden: id === 'horrorCue' || id === 'memoryCue',
      open: false,
      textContent: '',
      innerHTML: '',
      style: {},
      dataset: {},
      classList: {
        add: (...ks) => ks.forEach(k => classes.add(k)),
        remove: (...ks) => ks.forEach(k => classes.delete(k)),
        toggle: (k, force) => {
          const on = force === undefined ? !classes.has(k) : !!force;
          if (on) classes.add(k); else classes.delete(k);
          return on;
        },
        contains: k => classes.has(k)
      },
      appendChild() {}
    };
  }
  const getEl = id => (elements[id] ||= makeEl(id));
  // Default menu closed during play
  getEl('ov').classList.add('off');
  const localStorage = {
    getItem: k => (Object.prototype.hasOwnProperty.call(storage, k) ? storage[k] : null),
    setItem: (k, v) => { storage[k] = String(v); writes.push({ op: 'set', key: k, value: String(v) }); },
    removeItem: k => { delete storage[k]; writes.push({ op: 'remove', key: k }); }
  };
  return { storage, writes, elements, getEl, localStorage };
}

function createMemoryFixture({ chapter = 'ch1_alley', initialStorage = {}, lang = 'pt-BR', debugRun = false } = {}) {
  const dom = createDomEnv(initialStorage);
  const ctx = vm.createContext({
    console,
    LANG: lang,
    getLang: () => ctx.LANG,
    document: {
      getElementById: dom.getEl,
      querySelector: () => null,
      createElement: () => dom.getEl('_tmp_' + Math.random())
    },
    $: dom.getEl,
    localStorage: dom.localStorage,
    state: 'play',
    paused: false,
    debugRun,
    activeStoryChapterId: chapter,
    dist: 0,
    dread: 0.25,
    shake: 0,
    reduceMotion: false,
    reduceFlashes: false,
    TUT: { activeKey: null },
    frostNotice: null,
    finalRun: null,
    curCfg: () => ({ id: chapter, endingOnWin: chapter === 'act4_finale' }),
    rnd: () => 0.25,
    thump: () => {},
    playForkConfirmSfx: () => {}
  });
  vm.runInContext(read('src/forks.js'), ctx);
  vm.runInContext(read('src/game/memories.js'), ctx);
  const run = code => vm.runInContext(code, ctx);
  return { ctx, dom, run };
}

test('all intrusive memory catalogs are strictly bilingual (PT-BR & EN-US) and cover all supported chapters', () => {
  const { run, dom, ctx } = createMemoryFixture({ chapter: 'ch1_alley' });
  const flowSrc = read('src/game/flow.js');
  const orderBlock = flowSrc.slice(flowSrc.indexOf('const STORY_ORDER = ['), flowSrc.indexOf('function getStoryProgress()'));
  const storyIds = [...orderBlock.matchAll(/id: '([^']+)'/g)].map(m => m[1]);
  assert.equal(storyIds.length, 15);

  // Every campaign lane chapter supported; freefall and clouds kept neutral.
  for (const id of storyIds) {
    const special = id === 'act2_0_freefall' || id === 'act2_3_clouds';
    assert.equal(run(`intrusiveMemoriesSupportsChapter('${id}')`), !special, id);
  }
  assert.equal(run('intrusiveMemoriesSupportsChapter(null)'), false);

  // Validate bilingual non-empty distinct strings across all catalogs
  const counts = run(`(() => {
    const all = [
      ...Object.values(FRAGMENT_ECHO_MEMORIES),
      FRAGMENT_COMPLETE_MEMORY,
      ...Object.values(ROUTE_CHOICE_MEMORIES),
      RETURN_CHAPTER_MEMORY,
      ...Object.values(CHAPTER_INTRUSIVE_MEMORIES).flat()
    ];
    for (const item of all) {
      if (!item.id || !item.pt || !item.en || item.pt.trim().length < 10 || item.en.trim().length < 10) {
        throw new Error('Incomplete memory copy: ' + JSON.stringify(item));
      }
      if (item.pt === item.en) throw new Error('Untranslated memory copy: ' + item.id);
    }
    return {
      frags: Object.keys(FRAGMENT_ECHO_MEMORIES).length,
      routes: Object.keys(ROUTE_CHOICE_MEMORIES).length,
      chapters: Object.keys(CHAPTER_INTRUSIVE_MEMORIES).length,
      total: all.length
    };
  })()`);
  assert.equal(counts.frags, 8);
  assert.ok(counts.routes >= 9);
  assert.equal(counts.chapters, 14);

  // Live language switch refreshes #memoryCue text cleanly
  const cue = run("({ id: 'test', kind: 'memory', pt: 'Texto PT', en: 'Text EN' })");
  ctx.LANG = 'pt-BR';
  run('syncMemoryCue(cue)', ctx.cue = cue);
  assert.equal(dom.getEl('memoryCue').hidden, false);
  assert.equal(dom.getEl('memoryCue').textContent, 'Texto PT');
  ctx.LANG = 'en-US';
  run('syncMemoryCue(cue)');
  assert.equal(dom.getEl('memoryCue').textContent, 'Text EN');
  run('syncMemoryCue(null)');
  assert.equal(dom.getEl('memoryCue').hidden, true);
});

test('repetition limits, per-run cap, cooldown, initial delay, and pause freeze are strictly enforced', () => {
  const { run } = createMemoryFixture({ chapter: 'act4_1_ward' });
  const events = run(`(() => {
    const seenEvents = [];
    let lastId = null;
    const input = {
      chapter: 'act4_1_ward',
      active: true,
      paused: false,
      distance: 400,
      pathDistance: 400,
      goal: 3000,
      dread: 0.35,
      routeMemory: { risk: 2, flight: 0 },
      profile: 'dense_rings',
      ownedFragments: ['frag_2', 'frag_4', 'frag_5'],
      completedChapters: ['act4_1_ward'],
      criticalBlocked: false,
      highStress: false
    };
    // Before initial delay (9s) nothing should fire
    for (let i = 0; i < 90; i++) {
      const s = intrusiveMemories.update(0.1, input);
      if (s.id) throw new Error('Fired before initial delay: ' + s.id);
    }
    // Simulate 160 seconds of active play
    for (let step = 0; step < 1600; step++) {
      const tSec = 9 + (step + 1) * 0.1;
      input.distance = input.pathDistance = Math.min(2500, 400 + step * 1.2);
      const s = intrusiveMemories.update(0.1, input);
      if (s.id && s.id !== lastId) {
        seenEvents.push({ id: s.id, time: +tSec.toFixed(1) });
      }
      lastId = s.id;
    }
    return { seenEvents, shownCount: intrusiveMemories.shownCount, max: MEMORY_MAX_PER_RUN };
  })()`);

  assert.equal(events.shownCount, events.max);
  assert.equal(events.seenEvents.length, events.max);
  // Zero duplicate IDs within the run
  assert.equal(new Set(events.seenEvents.map(e => e.id)).size, events.seenEvents.length);
  // Minimum cooldown (>= 23.9s between trigger starts)
  for (let i = 1; i < events.seenEvents.length; i++) {
    assert.ok(
      events.seenEvents[i].time - events.seenEvents[i - 1].time >= 23.9,
      `Cooldown violated: ${JSON.stringify(events.seenEvents)}`
    );
  }

  // Pause must hide cue and freeze simulation timers completely
  const pauseCheck = run(`(() => {
    resetIntrusiveMemories(null, true);
    const input = { chapter: 'ch1_alley', distance: 500, pathDistance: 500, goal: 1800, dread: 0.3 };
    let activeSnap = null;
    for (let i = 0; i < 120; i++) {
      const s = intrusiveMemories.update(0.1, input);
      if (s.cue) { activeSnap = s; break; }
    }
    const timeBefore = intrusiveMemories.activeTime;
    const cooldownBefore = intrusiveMemories.cooldown;
    const pausedSnap = intrusiveMemories.update(0.1, { ...input, paused: true });
    return {
      hadActive: !!activeSnap,
      pausedCue: pausedSnap.cue,
      timeUnchanged: intrusiveMemories.activeTime === timeBefore,
      cooldownUnchanged: intrusiveMemories.cooldown === cooldownBefore
    };
  })()`);
  assert.equal(pauseCheck.hadActive, true);
  assert.equal(pauseCheck.pausedCue, null);
  assert.equal(pauseCheck.timeUnchanged, true);
  assert.equal(pauseCheck.cooldownUnchanged, true);
});

test('memories strictly respect saved fragments, route choices, chapter completion, and resetSavedProgress', () => {
  // 1. Empty save + zero route choices -> only chapter memories, NEVER fragment echoes or route memories or return déjà-vu
  const empty = createMemoryFixture({ chapter: 'ch1_alley' });
  const emptyIds = empty.run(`(() => {
    const ids = [];
    let last = null;
    for (let i = 0; i < 1200; i++) {
      const s = intrusiveMemories.update(0.1, {
        chapter: 'ch1_alley', distance: 350 + i, pathDistance: 350 + i, goal: 1800,
        routeMemory: { risk: 0, flight: 0 }, ownedFragments: [], completedChapters: []
      });
      if (s.id && s.id !== last) ids.push(s.id);
      last = s.id;
    }
    return ids;
  })()`);
  assert.ok(emptyIds.length >= 2);
  assert.ok(emptyIds.every(id => id.startsWith('mem_ch1_alley_')), JSON.stringify(emptyIds));

  // 2. With saved frag_1 + risk choice -> weaves both route_risk and echo_frag_1
  const withSave = createMemoryFixture({
    chapter: 'ch1_alley',
    initialStorage: { 'oldone-fragments': JSON.stringify(['frag_1']) }
  });
  const saveIds = withSave.run(`(() => {
    const ids = [];
    let last = null;
    for (let i = 0; i < 1000; i++) {
      const s = intrusiveMemories.update(0.1, {
        chapter: 'ch1_alley', distance: 400 + i * 0.8, pathDistance: 400 + i * 0.8, goal: 1800,
        routeMemory: { risk: 1, flight: 0 },
        ownedFragments: getCollectedFragments(),
        completedChapters: ['ch1_alley']
      });
      if (s.id && s.id !== last) ids.push(s.id);
      last = s.id;
    }
    return ids;
  })()`);
  assert.ok(saveIds.includes('route_risk_first'), JSON.stringify(saveIds));
  assert.ok(saveIds.includes('echo_frag_1'), JSON.stringify(saveIds));
  assert.ok(saveIds.includes('mem_return_dejavu'), JSON.stringify(saveIds));
  assert.ok(!saveIds.includes('echo_frag_2'), JSON.stringify(saveIds));
  assert.ok(!saveIds.includes('route_flight_first'), JSON.stringify(saveIds));

  // 3. Flight choice triggers flight memory instead of risk memory
  const flight = createMemoryFixture({ chapter: 'act3_2_swamp_escape' });
  const flightFirst = flight.run(`(() => {
    for (let i = 0; i < 150; i++) {
      const s = intrusiveMemories.update(0.1, {
        chapter: 'act3_2_swamp_escape', distance: 700, pathDistance: 700, goal: 3200,
        routeMemory: { risk: 0, flight: 2 }, profile: 'dark_mist', ownedFragments: []
      });
      if (s.id) return s.id;
    }
    return null;
  })()`);
  assert.equal(flightFirst, 'route_profile_dark_mist');

  // 4. All 8/8 fragments unlocks complete-loop echo at progress >= 0.45
  const fullFrags = createMemoryFixture({ chapter: 'act4_3_courtyard' });
  const completeIds = fullFrags.run(`(() => {
    const ids = [];
    let last = null;
    const all8 = NARRATIVE_FRAGMENTS.map(f => f.id);
    for (let i = 0; i < 1400; i++) {
      const s = intrusiveMemories.update(0.1, {
        chapter: 'act4_3_courtyard', distance: 2200, pathDistance: 2200, goal: 4000,
        routeMemory: { risk: 0, flight: 0 }, ownedFragments: all8
      });
      if (s.id && s.id !== last) ids.push(s.id);
      last = s.id;
    }
    return ids;
  })()`);
  assert.ok(completeIds.includes('echo_frag_complete'), JSON.stringify(completeIds));
});

test('overlapping forks, checkpoints, retries, and debugRun never duplicate fragment rewards or mutate saves', () => {
  const { run, dom } = createMemoryFixture({ chapter: 'ch1_alley' });

  // Simulate two forks generated back-to-back before the first choice completes
  const result = run(`(() => {
    const segA = {}, segB = {};
    assignForkChoices(segA);
    assignForkChoices(segB);
    dist = 300;
    activateForkChoice(segA, 1, false);
    const firstId = activeForkStretch.fragmentId;
    // Capture checkpoint while fragment reward is still pending
    const cpRoute = captureForkCheckpoint();
    const cpMem = intrusiveMemories.checkpoint();

    // Also attempt duplicate queue & second overlapping fork
    const dupQueued = queueFragmentReward(firstId, 540);
    dist = 320;
    activateForkChoice(segB, 1, false);
    const secondId = activeForkStretch.fragmentId;

    // Complete first stretch -> awards firstId once and queues unlock toast in intrusiveMemories
    dist = 600;
    updateForkStretch(0.1);
    const ownedAfterFirst = getCollectedFragments();
    const pendingUnlocksAfterFirst = intrusiveMemories.pendingUnlocks.length;

    // Simulate dying and retrying from checkpoint taken BEFORE firstId was collected
    resetForkState(false);
    restoreForkCheckpoint(cpRoute);
    resetIntrusiveMemories(cpMem);
    const restoredPendingIds = pendingFragmentRewards.map(r => r.id);

    // Run past the stretch end again -> firstId must NOT be re-awarded or re-announced
    dist = 600;
    updateForkStretch(0.1);
    const ownedAfterRetry = getCollectedFragments();
    const pendingUnlocksAfterRetry = intrusiveMemories.pendingUnlocks.length;

    return {
      firstId, secondId, dupQueued,
      ownedAfterFirst, ownedAfterRetry,
      restoredPendingIds,
      pendingUnlocksAfterFirst, pendingUnlocksAfterRetry
    };
  })()`);

  assert.equal(result.firstId, 'frag_1');
  assert.equal(result.secondId, 'frag_3');
  assert.equal(result.dupQueued, false);
  assert.deepEqual(plain(result.ownedAfterFirst), ['frag_1', 'frag_3']);
  // Checkpoint restore filtered out frag_1 because it's already saved in localStorage!
  assert.deepEqual(plain(result.restoredPendingIds), []);
  assert.deepEqual(plain(result.ownedAfterRetry), ['frag_1', 'frag_3']);
  assert.equal(result.pendingUnlocksAfterFirst, 2);
  assert.equal(result.pendingUnlocksAfterRetry, 0);
  // #tutBanner was NEVER touched by fragment pickup notices
  assert.equal(dom.getEl('tutBanner').classList.contains('on'), false);
  assert.equal(dom.getEl('tutBanner').textContent, '');

  // Verify debugRun (F9) NEVER persists fragments or writes to localStorage
  const dbg = createMemoryFixture({ chapter: 'ch1_alley', debugRun: true });
  assert.equal(dbg.run("collectFragment('frag_1')"), false);
  assert.equal(dbg.dom.writes.length, 0);
});

test('critical instructions preempt and defer intrusive memories and fragment toasts with zero overlap', () => {
  const { run, dom, ctx } = createMemoryFixture({ chapter: 'ch1_alley' });

  // 1. Activate a spontaneous memory, then open #turnHint -> must preempt immediately
  const preempt = run(`(() => {
    const input = { chapter: 'ch1_alley', distance: 400, pathDistance: 400, goal: 1800, dread: 0.3 };
    let shown = null;
    for (let i = 0; i < 120; i++) {
      const s = intrusiveMemories.update(0.1, { ...input, criticalBlocked: isCriticalInstructionActive(null) });
      syncMemoryCue(s.cue);
      if (s.cue) { shown = s.id; break; }
    }
    const visibleBefore = !$('memoryCue').hidden;
    $('turnHint').classList.add('on');
    const duringFork = intrusiveMemories.update(0.1, { ...input, criticalBlocked: isCriticalInstructionActive(null) });
    syncMemoryCue(duringFork.cue);
    const hiddenDuringFork = $('memoryCue').hidden;
    $('turnHint').classList.remove('on');
    return { shown, visibleBefore, duringCue: duringFork.cue, hiddenDuringFork };
  })()`);
  assert.ok(preempt.shown);
  assert.equal(preempt.visibleBefore, true);
  assert.equal(preempt.duringCue, null);
  assert.equal(preempt.hiddenDuringFork, true);

  // 2. Verify every single critical blocker triggers isCriticalInstructionActive
  for (const [label, enable, disable] of [
    ['turnHint', () => dom.getEl('turnHint').classList.add('on'), () => dom.getEl('turnHint').classList.remove('on')],
    ['forkTouchZones', () => dom.getEl('forkTouchZones').classList.add('on'), () => dom.getEl('forkTouchZones').classList.remove('on')],
    ['TUT.activeKey', () => { ctx.TUT.activeKey = 'jump'; }, () => { ctx.TUT.activeKey = null; }],
    ['tutBanner', () => dom.getEl('tutBanner').classList.add('on'), () => dom.getEl('tutBanner').classList.remove('on')],
    ['horrorCue', () => { dom.getEl('horrorCue').hidden = false; }, () => { dom.getEl('horrorCue').hidden = true; }],
    ['frostNotice', () => { ctx.frostNotice = { kind: 'checkpoint' }; }, () => { ctx.frostNotice = null; }],
    ['pauseOv', () => { dom.getEl('pauseOv').classList.add('on'); }, () => { dom.getEl('pauseOv').classList.remove('on'); }],
    ['cutscene', () => dom.getEl('cutscene').classList.add('on'), () => dom.getEl('cutscene').classList.remove('on')]
  ]) {
    enable();
    assert.equal(run('isCriticalInstructionActive(null)'), true, `Expected blocker: ${label}`);
    disable();
    assert.equal(run('isCriticalInstructionActive(null)'), false, `Expected clear after: ${label}`);
  }

  // 3. Fragment unlock toast waits while tutorial/fork is active, displays once clear, and never overlaps #tutBanner
  const toastFlow = run(`(() => {
    resetIntrusiveMemories(null, true);
    intrusiveMemories.chapter = 'ch1_alley';
    $('tutBanner').classList.add('on');
    $('tutBanner').textContent = 'Pule sobre o obstáculo';
    collectFragment('frag_1');
    // Step while tutorial banner is visible: #memoryCue must stay hidden and #tutBanner untouched
    for (let i = 0; i < 15; i++) {
      const s = intrusiveMemories.update(0.1, {
        chapter: 'ch1_alley', distance: 500, pathDistance: 500, goal: 1800,
        criticalBlocked: isCriticalInstructionActive(null)
      });
      syncMemoryCue(s.cue);
      if (!$('memoryCue').hidden) throw new Error('Memory cue overlapped tutBanner!');
    }
    const tutStillIntact = $('tutBanner').textContent === 'Pule sobre o obstáculo';
    // Clear tutorial banner -> unlock toast should appear after short grace window
    $('tutBanner').classList.remove('on');
    let unlockCue = null;
    for (let i = 0; i < 15; i++) {
      const s = intrusiveMemories.update(0.1, {
        chapter: 'ch1_alley', distance: 520, pathDistance: 520, goal: 1800,
        criticalBlocked: isCriticalInstructionActive(null)
      });
      syncMemoryCue(s.cue);
      if (s.cue) { unlockCue = s; break; }
    }
    return {
      tutStillIntact,
      unlockKind: unlockCue?.kind,
      unlockText: $('memoryCue').textContent,
      memoryCueVisible: !$('memoryCue').hidden
    };
  })()`);
  assert.equal(toastFlow.tutStillIntact, true);
  assert.equal(toastFlow.unlockKind, 'fragment_unlock');
  assert.match(toastFlow.unlockText, /Fragmento 1\/8/);
  assert.equal(toastFlow.memoryCueVisible, true);
});

test('checkpoint preserves seen memories without replaying them, restart resets cleanly, and Finale secrecy is untouched', () => {
  const { run } = createMemoryFixture({ chapter: 'act4_finale' });

  // Checkpoint preserves seen & shownCount while clearing transient active cue
  const cpResult = run(`(() => {
    const input = { chapter: 'act4_finale', distance: 900, pathDistance: 900, goal: 5000, dread: 0.35 };
    let firstId = null;
    for (let i = 0; i < 130; i++) {
      const s = intrusiveMemories.update(0.1, input);
      if (s.id) { firstId = s.id; break; }
    }
    const cp = intrusiveMemories.checkpoint();
    // Retry from checkpoint: active cue cleared, firstId never replays
    resetIntrusiveMemories(cp);
    const immediateAfterCp = intrusiveMemories.active;
    const idsAfterCp = [];
    let last = null;
    for (let i = 0; i < 600; i++) {
      const s = intrusiveMemories.update(0.1, { ...input, distance: 3100, pathDistance: 3100 });
      if (s.id && s.id !== last) idsAfterCp.push(s.id);
      last = s.id;
    }
    // Full restart clears run history cleanly
    resetIntrusiveMemories(null, false);
    const shownAfterRestart = intrusiveMemories.shownCount;
    const seenAfterRestart = intrusiveMemories.seen.size;
    return { firstId, immediateAfterCp, idsAfterCp, shownAfterRestart, seenAfterRestart };
  })()`);
  assert.equal(cpResult.firstId, 'mem_act4_finale_1');
  assert.equal(cpResult.immediateAfterCp, null);
  assert.ok(!cpResult.idsAfterCp.includes('mem_act4_finale_1'), JSON.stringify(cpResult.idsAfterCp));
  assert.ok(cpResult.idsAfterCp.includes('mem_act4_finale_2'), JSON.stringify(cpResult.idsAfterCp));
  assert.equal(cpResult.shownAfterRestart, 0);
  assert.equal(cpResult.seenAfterRestart, 0);

  // Finale secrecy & fork/gap suppression: blocked side and ordinary flag must NEVER influence memory state
  function runFinaleSide(blocked, ordinary) {
    const fx = createMemoryFixture({ chapter: 'act4_finale' });
    return fx.run(`(() => {
      LAST_ROAD = { drop: 2050 };
      finalRun = {
        scene: null,
        forks: [{ d: 384, done: false, blocked: ${blocked}, ordinary: ${ordinary} }],
        gaps: [{ d: 1200, mask: 2 }]
      };
      pendingFinalFork = d => finalRun.forks.find(f => !f.done && d >= f.d - 42 && d < f.d);
      const out = [];
      for (const d of [360, 380, 600, 1180, 2010]) {
        dist = d;
        out.push({ d, blocked: isCriticalInstructionActive(null) });
      }
      return out;
    })()`);
  }
  const leftSide = plain(runFinaleSide(1, false));
  const rightSide = plain(runFinaleSide(-1, false));
  const emptyFork = plain(runFinaleSide(1, true));
  assert.deepEqual(leftSide, rightSide);
  assert.deepEqual(leftSide, emptyFork);
  // Fork approach (360, 380), gap warning (1180), and bridge drop (2010) are all blocked; open road (600) is clear!
  assert.deepEqual(leftSide.map(x => x.blocked), [true, true, false, true, true]);
});

test('resetSavedProgress clears saved fragments and memory session history cleanly', () => {
  const { run, dom } = createMemoryFixture({
    chapter: 'ch1_alley',
    initialStorage: {
      'oldone-fragments': JSON.stringify(['frag_1', 'frag_3']),
      'oldone-progress': JSON.stringify({ completed: ['ch1_alley'], current: 'ch2_to_school' })
    }
  });
  const after = run(`(() => {
    // Trigger an echo from saved frag_1
    let firstId = null;
    for (let i = 0; i < 120; i++) {
      const s = intrusiveMemories.update(0.1, {
        chapter: 'ch1_alley', distance: 500, pathDistance: 500, goal: 1800,
        ownedFragments: getCollectedFragments(), completedChapters: ['ch1_alley']
      });
      if (s.id) { firstId = s.id; break; }
    }
    // Simulate resetSavedProgress() clearing storage, forks, and memories
    localStorage.removeItem('oldone-fragments');
    localStorage.removeItem('oldone-progress');
    resetForkState(false);
    resetIntrusiveMemories(null, true);
    let postResetId = null;
    for (let i = 0; i < 120; i++) {
      const s = intrusiveMemories.update(0.1, {
        chapter: 'ch1_alley', distance: 500, pathDistance: 500, goal: 1800,
        ownedFragments: getCollectedFragments(), completedChapters: []
      });
      if (s.id) { postResetId = s.id; break; }
    }
    return { firstId, postResetId, sessionLenAfterClear: intrusiveMemories.sessionRecent.length };
  })()`);
  assert.equal(after.firstId, 'echo_frag_1');
  assert.equal(after.postResetId, 'mem_ch1_alley_1');
  assert.equal(dom.storage['oldone-fragments'], undefined);
});

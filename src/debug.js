// Debug Mode: preview any 3D scripted cutscene or narrative text cutscene without finishing a level (toggle with F9)

function isDebugOpen() {
  const el = $('debugOv');
  return !!(el && el.classList.contains('on'));
}

function toggleDebugMenu(force) {
  const el = $('debugOv');
  if (!el) return;
  const show = typeof force === 'boolean' ? force : !el.classList.contains('on');
  if (show) {
    if (document.querySelector('dialog[open]:not(#gameOverOv):not(#debugOv)')) return;
    clearTouchGesture();
    populateDebugMenu();
    el.classList.add('on');
    if (!el.open) el.showModal();
    $('debugClose').focus();
  } else {
    el.classList.remove('on');
    if (el.open) el.close();
  }
}

function debugLevelIndex(id, fallback = 0) {
  if (typeof LVC !== 'undefined') {
    const idx = LVC.findIndex(l => l && l.id === id);
    if (idx >= 0) return idx;
  }
  return fallback;
}

function debugPrepLevel(lvIdOrIdx, offset = 0, seed, chapter = null) {
  toggleDebugMenu(false);
  if (paused && typeof resumeGame === 'function') resumeGame();
  if (typeof hideGameOverScreen === 'function') hideGameOverScreen();
  if (typeof cleanupFreefall === 'function') cleanupFreefall();
  if (typeof resetEndingScene === 'function') resetEndingScene();
  if (typeof vortexFx !== 'undefined') {
    vortexFx.amt = 0;
    vortexFx.useWorld = false;
  }
  if (document.activeElement) document.activeElement.blur();
  audio();
  const idx = typeof lvIdOrIdx === 'string' ? debugLevelIndex(lvIdOrIdx, 0) : lvIdOrIdx;
  prepareStoryRun(chapter);
  applyLevel(idx);
  reset(offset, { seed, debug: true });
  $('ov').classList.add('off');
  $('cutscene').classList.remove('on');
  $('turnHint').classList.remove('on');
}

function runDebugCutscene3D(kind) {
  const lastStarts={last_exit:0,last_fork:275,last_gap:655,last_dive:2278,last_twist:2685,last_glass:3320,last_gate:4900};
  if(Object.hasOwn(lastStarts,kind)){
    debugPrepLevel('act4_finale',lastStarts[kind]);
    state='play';
    syncHudVisibility();
    return;
  }
  const frostStarts = {frost_garden:FROST.garden-34, frost_school:1028, frost_loop:1502, frost_cell:2135};
  if (Object.hasOwn(frostStarts,kind)) {
    debugPrepLevel('act2_2_frost', frostStarts[kind]);
    state = 'play';
    syncHudVisibility();
  } else if (kind === 'beatdown') {
    debugPrepLevel('ch1_alley');
    state = 'beatdown'; beatT = 0; nextHit = 0.70; py = 0; vy = 0; slide = 0;
  } else if (kind === 'ch2_static') {
    debugPrepLevel('ch2_to_school');
    state = 'ch2_static'; beatT = 0; py = 0; vy = 0; slide = 0;
    if (typeof resetCh2Static === 'function') resetCh2Static();
    if (typeof playStaticBurst === 'function') playStaticBurst(0.3, 0.26);
  } else if (kind === 'arrest') {
    debugPrepLevel('ch3_police_escape');
    state = 'arrest'; beatT = 0; py = 0; vy = 0; slide = 0;
  } else if (kind === 'ff_maelstrom') {
    debugPrepLevel('act2_0_freefall');
    state = 'play';
    FF.alt = FF.maxAlt * 0.72; // right before maelstrom forms
  } else if (kind === 'ff_swim') {
    debugPrepLevel('act2_0_freefall');
    state = 'play';
    if (typeof enterUnderwater === 'function') enterUnderwater();
  } else if (kind === 'ff_island') {
    debugPrepLevel('act2_0_freefall');
    state = 'play';
    if (typeof enterUnderwater === 'function') enterUnderwater();
    FF.subPhase = 'surface_swim';
    FF.subT = 0;
    FF.uwY = 0.78;
    FF.uwX = 0; FF.uwZ = 0;
    FF.surfSwimYaw = 0;
    FF.islandX = 0; FF.islandZ = -70; // starts close to the island for quick preview!
    setFallHorizon(true);
    clearFFMemories();
    FF.uwGroup.visible = false;
    FF.oceanGroup.visible = true;
    FF.oceanGroup.position.set(0, 0, 0);
    if (FF.islandGroup) {
      FF.islandGroup.rotation.set(0, 0, 0);
      FF.islandGroup.position.set(0, -0.4, -70);
      FF.islandGroup.visible = true;
    }
    if ($('uwTint')) $('uwTint').style.opacity = '0';
    if ($('airHud')) $('airHud').style.display = 'block';
  } else if (kind === 'ff_vortex') {
    debugPrepLevel('act2_0_freefall');
    state = 'play';
    if (typeof enterUnderwater === 'function') enterUnderwater();
    FF.subT = 0;
    FF.uwY = 0.78;
    FF.uwX = 0; FF.uwZ = 0;
    FF.surfSwimYaw = 0;
    FF.islandX = 0; FF.islandZ = -58;
    startFFWhirlpool();
    setFallHorizon(true);
    clearFFMemories();
    FF.uwGroup.visible = false;
    FF.oceanGroup.visible = true;
    FF.oceanGroup.position.set(0, 0, 0);
    if (FF.islandGroup) {
      FF.islandGroup.rotation.set(0, 0, 0);
      FF.islandGroup.position.set(0, -0.4, -58);
      FF.islandGroup.visible = true;
    }
    if (FF.surfSpray) { FF.surfSpray.visible = true; FF.surfSpray.material.opacity = 0; }
    if ($('uwTint')) $('uwTint').style.opacity = '0';
    if ($('airHud')) $('airHud').style.display = 'block';
  } else if (kind === 'ff_bite') {
    debugPrepLevel('act2_0_freefall');
    state = 'play';
    if (typeof enterUnderwater === 'function') enterUnderwater();
    FF.uwY = .31;
    beginFFAmbush();
    if ($('airHud')) $('airHud').style.display = 'block';
  } else if (kind === 'ff_bed') {
    debugPrepLevel('act2_0_freefall');
    state = 'play';
    if (typeof enterBedCutscene === 'function') enterBedCutscene();
  } else if (kind === 'absorbed') {
    debugPrepLevel('act4_finale');
    if (typeof playAbsorbedEndingVideo === 'function') {
      playAbsorbedEndingVideo(LV, Math.floor(dist), best);
    } else {
      state = 'absorbed'; beatT = 0; nextHit = 0.35; py = 0; vy = 0; slide = 0;
    }
  } else if (kind === 'ending_video') {
    debugPrepLevel('act4_finale');
    if (typeof playWinEndingVideo === 'function') playWinEndingVideo(LV);
  } else if (kind === 'finale_capture') {
    debugPrepLevel('act4_finale');
    state = 'finale_capture'; beatT = 0; nextHit = 0.55; py = 0; vy = 0; slide = 0;
  } else if (kind === 'ending_sequence') {
    debugPrepLevel('act4_finale');
    state = 'ending_bed'; beatT = 0; nextHit = 0.35; py = 0; vy = 0; slide = 0;
  } else if (kind === 'ending_limbo') {
    debugPrepLevel('act4_finale');
    state = 'ending_bed'; beatT = 20.8; nextHit = 0.35; py = 0; vy = 0; slide = 0;
  }
}

function runDebugTextCutscene(id) {
  toggleDebugMenu(false);
  if (paused && typeof resumeGame === 'function') resumeGame();
  if (typeof hideGameOverScreen === 'function') hideGameOverScreen();
  if (typeof cleanupFreefall === 'function') cleanupFreefall();
  if (typeof resetEndingScene === 'function') resetEndingScene();
  playCutscene(id, () => {
    if (typeof exitToMenu === 'function') exitToMenu();
  });
}

function populateDebugMenu() {
  const c3d = $('debug3dBtns');
  const cTxt = $('debugTextBtns');
  if (!c3d || !cTxt) return;
  const pt = typeof getLang === 'function' ? getLang() === 'pt-BR' : true;
  if ($('debugTitle')) $('debugTitle').textContent = pt ? 'Modo Debug (F9)' : 'Debug Mode (F9)';
  if ($('debugClose')) $('debugClose').textContent = pt ? 'Fechar' : 'Close';

  populateEncounterTools(pt);
  const items3d = [
    ['last_exit',pt?'Final · Portões abertos':'Finale · Open gates'],
    ['last_fork',pt?'Final · Bifurcação':'Finale · Fork'],
    ['last_gap',pt?'Final · Estilhaços':'Finale · Shards'],
    ['last_dive',pt?'Final · Queda e onda':'Finale · Fall and wave'],
    ['last_twist',pt?'Final · Praia impossível':'Finale · Impossible beach'],
    ['last_glass',pt?'Final · Abóbada de vidro':'Finale · Glass vault'],
    ['last_gate',pt?'Final · Captura nos portões':'Finale · Capture at the gates'],
    ['beatdown', pt ? 'Cap. 1 · Surra no Beco' : 'Ch. 1 · Alley Beatdown'],
    ['ch2_static', pt ? 'Cap. 2 · Escola / Estática Analógica' : 'Ch. 2 · School Analog Static'],
    ['arrest', pt ? 'Cap. 3 · Prisão / Polícia' : 'Ch. 3 · Police Arrest'],
    ['frost_garden', pt ? 'Vidro Fosco · Jardins' : 'Frosted Glass · Gardens'],
    ['frost_school', pt ? 'Vidro Fosco · Escola' : 'Frosted Glass · School'],
    ['frost_loop', pt ? 'Vidro Fosco · Rotatória' : 'Frosted Glass · Roundabout'],
    ['frost_cell', pt ? 'Vidro Fosco · Cela 4B' : 'Frosted Glass · Cell 4B'],
    ['ff_maelstrom', pt ? 'Free Fall · Queda / Maelstrom' : 'Free Fall · Ocean Maelstrom'],
    ['ff_swim', pt ? 'Free Fall · Submerso (Fôlego)' : 'Free Fall · Underwater Swim'],
    ['ff_island', pt ? 'Free Fall · Nado p/ Ilha' : 'Free Fall · Island Swim'],
    ['ff_vortex', pt ? 'Free Fall · Vórtice e calmaria (16s)' : 'Free Fall · Vortex and lull (16s)'],
    ['ff_bite', pt ? 'Free Fall · Abismo + Sangue' : 'Free Fall · Abyssal Drag & Blood'],
    ['ff_bed', pt ? 'Free Fall · Maca / Hospital + Seringa (Vídeo)' : 'Free Fall · Hospital Bed & Syringe (Video)'],
    ['absorbed', pt ? 'Final · Absorção (Ancient One)' : 'Finale · Ancient One Absorption'],
    ['ending_video', pt ? 'Final · Vídeo Manicômio (Vitória)' : 'Finale · Madhouse Video (Win)'],
    ['finale_capture', pt ? 'Final (Procedural) · 3 Enfermeiros + Sequência Final' : 'Finale (Procedural) · 3 Nurses + Full Ending'],
    ['ending_sequence', pt ? 'Final · Cela / Choque / Lobotomia / Espiral' : 'Finale · Padded Cell / Shock / Lobotomy / Spiral'],
    ['ending_limbo', pt ? 'Final · Limbo Claro + Espiral de Loucura' : 'Finale · Bright Limbo + Spiral of Madness']
  ];
  c3d.innerHTML = '';
  for (const [k, label] of items3d) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.onclick = () => runDebugCutscene3D(k);
    c3d.appendChild(b);
  }

  cTxt.innerHTML = '';
  if (typeof CUTSCENES !== 'undefined') {
    for (const id of Object.keys(CUTSCENES)) {
      const cs = typeof tCutscene === 'function' ? tCutscene(id) : CUTSCENES[id];
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = `${id} — ${cs ? cs.title : id}`;
      b.onclick = () => runDebugTextCutscene(id);
      cTxt.appendChild(b);
    }
  }
}


// Capture only numeric bounds for reachable obstacles. Never serialize live
// Three objects, cyclic graph links, browser storage or arbitrary settings.
function debugSnapshot() {
  const round = n => +n.toFixed(2);
  const boxes = obs.map(o => ({o, ahead:segDistFromPlayer(o.seg, o.s)}))
    .filter(({o,ahead}) => !o.hit && ahead >= -1 && ahead <= 90)
    .sort((a,b) => a.ahead - b.ahead).slice(0, 6)
    .map(({o,ahead}) => ({
      ahead:round(ahead), x:round(o.x), halfWidth:o.hw, halfDepth:o.hd,
      bottom:o.yb, top:o.yt, kind:o.kind || 'obstacle'
    }));
  const director = typeof horrorDirector !== 'undefined' && horrorDirector.chapter ? {
    phase:horrorDirector.phase, beat:horrorDirector.beat, lastBeat:horrorDirector.lastBeat,
    rest:round(horrorDirector.rest), sinceEncounter:round(horrorDirector.sinceEncounter)
  } : null;
  return {
    audio:typeof runSound!=='undefined' && runSound?.scene ? runSound.counts() : null,
    director, state, physical:round(runPosition()), score:round(dist), lane, x:round(px), y:round(py),
    speed:round(speed), dread:round(dread), view:FP ? '1P' : '3P', immortal,
    section:curSeg?.lastSection || curSeg?.type || null, death:lastDeathCause, boxes
  };
}

function populateEncounterTools(pt) {
  const tr = (br,en) => pt ? br : en;
  const level = $('debugLevel'), offset = $('debugOffset'), seed = $('debugSeed');
  const style = $('debugStyle'), json = $('debugJson'), status = $('debugStatus');
  const levels = LVC.filter(c => !c.editorLevel && !c.customMapUrl);
  const current = runTrace && state !== 'title' && levels.includes(curCfg()) ? runTrace : null;
  const snapshot = current && debugSnapshot();
  $('debugEncounterTitle').textContent = tr('Testar encontro · sem salvar progresso','Test encounter · progress not saved');
  $('debugLevelLabel').textContent = tr('Fase','Level');
  $('debugOffsetLabel').textContent = tr('Início da pista (m)','Track offset (m)');
  $('debugStyleLabel').textContent = tr('Modo','Mode');
  $('debugRandom').textContent = tr('Nova seed','New seed');
  $('debugStart').textContent = tr('Iniciar teste','Start test');
  $('debugExport').textContent = tr('Exportar partida atual','Export current run');
  $('debugImport').textContent = tr('Iniciar do JSON','Start from JSON');
  $('debugJsonLabel').textContent = tr('JSON · copie ou cole aqui. As ações são apenas para consulta.',
    'JSON · copy or paste here. Actions are for reference only.');
  level.replaceChildren(...levels.map(c => new Option(c.id, c.id)));
  level.value = current?.level || levels[0].id;
  style.replaceChildren(new Option(tr('Clássico','Classic'),'classic'),new Option(tr('História','Story'),'story'));
  style.value = current?.chapter ? 'story' : 'classic';
  const selected = () => levels.find(c => c.id === level.value);
  level.onchange = () => {
    offset.max = encounterMaxOffset(selected());
    offset.value = 0;
    offset.disabled = offset.max === '0';
  };
  level.onchange();
  offset.value = current?.offset ?? 0;
  seed.value = current?.seed ?? freshRunSeed();
  $('debugRandom').onclick = () => { seed.value = freshRunSeed(); };
  status.textContent = '';
  $('debugExport').disabled = !current;
  $('debugExport').onclick = () => {
    json.value = JSON.stringify({...current, snapshot});
    json.focus();
    json.select();
    status.textContent = tr('JSON selecionado. Copie para compartilhar.','JSON selected. Copy to share.');
  };
  $('debugSnapshot').textContent = current ? [
    current.level + ' · ' + current.difficulty + ' · seed ' + current.seed + ' · ' + snapshot.state,
    tr('Pista','Track') + ' ' + snapshot.physical + ' m · ' + tr('pontuação','score') + ' ' + snapshot.score +
      ' · ' + snapshot.speed + ' m/s · ' + snapshot.view + ' · x ' + snapshot.x + ' · y ' + snapshot.y,
    tr('Ações','Actions') + ' ' + current.actions.length + (current.truncated ? '+' : '') +
      ' · ' + tr('Última causa','Last cause') + ' ' + (snapshot.death || '—'),
    ...(snapshot.audio ? [tr('Áudio','Audio')+' · '+snapshot.audio.shots+' '+tr('efeitos','shots')+
      ' · '+snapshot.audio.spatial+' '+tr('espaciais','spatial')+' · '+tr('pico total','total peak')+' '+snapshot.audio.peak] : []),
    ...(snapshot.director ? [tr('Diretor','Director') + ' · ' + snapshot.director.phase +
      ' · ' + (snapshot.director.beat || '—') + ' · ' + tr('descanso','rest') + ' ' + snapshot.director.rest + ' s'] : []),
    ...snapshot.boxes.map(b => '+' + b.ahead + ' m · ' + b.kind + ' · x ' + b.x + ' ± ' + b.halfWidth +
      ' · y ' + b.bottom + '…' + b.top + ' · z ± ' + b.halfDepth)
  ].join('\n') : '';
  function launch(text) {
    let params;
    try { params = parseEncounter(text, levels, difficultyMode); }
    catch (error) {
      status.textContent = error.message === 'difficulty'
        ? tr('Ajuste a dificuldade para a mesma do JSON.','Match the difficulty in the JSON first.')
        : tr('Confira o JSON, a fase, a distância e a seed.','Check the JSON, level, offset and seed.');
      return;
    }
    debugPrepLevel(params.level, params.offset, params.seed, params.chapter);
    state = 'play';
    if(curSeg?.schoolExit)beginSirensOpening();
    syncHudVisibility();
  }
  $('debugStart').onclick = () => {
    if (!offset.reportValidity() || !seed.reportValidity()) return;
    launch(JSON.stringify({version:1, level:level.value, offset:Number(offset.value), seed:Number(seed.value),
      chapter:style.value === 'story' ? encounterChapter(selected()) : null, difficulty:difficultyMode}));
  };
  $('debugImport').onclick = () => launch(json.value);
}

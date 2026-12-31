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
    populateDebugMenu();
    el.classList.add('on');
  } else {
    el.classList.remove('on');
  }
}

function debugLevelIndex(id, fallback = 0) {
  if (typeof LVC !== 'undefined') {
    const idx = LVC.findIndex(l => l && l.id === id);
    if (idx >= 0) return idx;
  }
  return fallback;
}

function debugPrepLevel(lvIdOrIdx, offset = 0) {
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
  prepareStoryRun(null);
  applyLevel(idx);
  reset(offset);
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
  if ($('debugTitle')) $('debugTitle').textContent = pt ? 'Modo Debug · Cutscenes (F9)' : 'Debug Mode · Cutscenes (F9)';
  if ($('debugClose')) $('debugClose').textContent = pt ? 'Fechar' : 'Close';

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


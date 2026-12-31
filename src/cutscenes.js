// Lightweight narrative cutscene overlay & sequencer

const CUTSCENES = {
  ch1_intro: {
    act: 'ACT I — THE FALL',
    title: 'Chapter 1: The Bullies',
    body: 'Broad daylight offers no shelter. Cross the neighborhood blocks before they cut off every street.',
    btn: 'Run (1.8 km)'
  },
  ch1_end: {
    act: 'ACT I — TRAPPED',
    title: 'Broken on the Concrete',
    body: 'Cornered against the brick wall, they knocked you down and didn\'t stop until you could barely breathe. Bruised and shaking, you swear it will never happen again.',
    btn: 'Continue to Chapter 2'
  },
  ch2_intro: {
    act: 'ACT I — CHAPTER 2',
    title: 'Chapter 2: To School',
    body: 'Hours later. Your hands tremble around a compact rifle on the road to school. Press F or Click to shoot bullies ahead (or align with them to auto-fire).',
    btn: 'Run to School (2 km)'
  },
  ch2_end: {
    act: 'ACT I — SIGNAL LOST',
    title: 'Static & Flesh',
    body: 'Beyond the gates, your vision tears into violent static. Familiar faces twist into shrieking, tentacled monstrosities lunging through the interference—muzzle flashes strobe across warped silhouettes until the signal cuts dead.',
    btn: 'Enter the School'
  },
  ch3_intro: {
    act: 'ACT I — CHAPTER 3',
    title: 'Chapter 3: Sirens',
    body: 'Shots echoed. Sirens wail behind the school walls as dusk falls—sprint toward the woods before they box you in.',
    btn: 'Run (3 km)'
  },
  ch3_freeroam_intro: {
    act: 'EXTRA MODE — 3D FREE-ROAM',
    title: 'Police Escape (3D Controls)',
    body: 'Move freely in 360° with WASD / Arrows and look with the mouse. Follow the illuminated road toward the woods (3 km). The Police Proximity bar rises when sirens close in—manage Stamina (Shift) and crouch (Ctrl) through shortcuts.',
    btn: 'Start Free-Roam (3 km)'
  },
  ch3_end: {
    act: 'ACT I — CAPTURED',
    title: 'Under Arrest',
    body: 'Rain pours through the trees as you hit a dead end at the edge of the woods. Red and blue lights blind you. Cold steel clicks around your wrists.',
    btn: 'Enter Act II: The Institute'
  },
  act2_0_intro: {
    act: 'ACT II — THE PLUNGE',
    title: 'Free Fall',
    body: 'The floor vanishes beneath you. No harness, no parachute—only screaming wind and the wreckage of your life hurtling out of the fog. Steer with WASD or Arrow keys to stay aligned as you plummet.',
    btn: 'Fall'
  },
  act2_1_intro: {
    act: 'ACT II — EARLY INTERNMENT',
    title: 'Heavy Sedation',
    body: 'Too young for prison, they locked you in the ward instead. White coats, bitter pills, and straps—or are the walls really breathing? You cannot tell what they are doing to you from what is inside your head.',
    btn: 'Endure the Nightmare (2.2 km)'
  },
  act2_1_end: {
    act: 'ACT II — DOSAGE ADJUSTED',
    title: 'Numbness',
    body: 'Another injection. The violent trembling slows into a cold, foggy silence.',
    btn: 'Continue to Phase 2'
  },
  act2_2_intro: {
    act: 'ACT II — YEARS PASSING',
    title: 'Frosted Glass',
    body: 'You know the afternoon dose by taste now. The nurse opens the doors to the garden. Somewhere beyond the flowers, a school bell rings.',
    btn: 'Drift Deeper (2.2 km)'
  },
  act2_2_end: {
    act: 'ACT II — DEEP SEDATION',
    title: 'Dissolving',
    body: 'The door clicks behind you. A paper plane lies on your pillow in 4B. You unfold it. There is only sky inside.',
    btn: 'Continue to Phase 3'
  },
  act2_3_intro: {
    act: 'ACT II — THE CALM',
    title: 'Walk in the Clouds',
    body: 'No doors. No gravity. You drift freely through a sea of sunlit clouds. Use Arrow keys or WASD to fly up, down, left, and right—collect the cherubs and weave past celestial gates, stone walls, and imps.',
    btn: 'Fly Through the Clouds (2 km)'
  },
  act2_3_end: {
    act: 'ACT II — SOMETHING STIRS',
    title: 'A Hairline Crack',
    body: 'The sky is too bright, too still. Beneath the clouds, something locked away begins to knock.',
    btn: 'Continue to Phase 4'
  },
  act2_4_intro: {
    act: 'ACT II — BEFORE RELEASE',
    title: 'Behind the Bars',
    body: 'They call you cured. The dream starts calm and clean—yet every few steps the light fractures, revealing the madness pacing behind its cage.',
    btn: 'Run Phase 4 (2.5 km)'
  },
  act2_4_end: {
    act: 'ACT II — RELEASED',
    title: 'Out Into the World',
    body: 'Years later, as an adult, you walk out of the institute gates. To them, you are calm. Inside, the cage is already splintering.',
    btn: 'Enter Act III: The Calling'
  },
  act3_1_intro: {
    act: 'ACT III — THE OCCULT OBSESSION',
    title: 'An Ordinary Walk',
    body: 'You are free—an adult walking down a quiet city street in broad daylight. Yet the occult texts you read keep whispering. Something waits beyond the trees.',
    btn: 'Walk Forward (3 km)'
  },
  act3_1_end: {
    act: 'ACT III — THE PACT',
    title: 'The Old One',
    body: 'The city is gone. Rain-soaked woods gave way to a black nocturnal swamp—and rising from the mire is the ancient entity you dared to summon.',
    btn: 'Flee Through the Swamp (3.2 km)'
  },
  act3_2_intro: {
    act: 'ACT III — PURSUED',
    title: 'The Price of Summoning',
    body: 'It does not obey you. Run from the Old One through the dark swamp toward the foggy rural roads—anywhere with lights.',
    btn: 'Run (3.2 km)'
  },
  act3_2_end: {
    act: 'ACT III — BACK INSIDE',
    title: 'The Madhouse Gates',
    body: 'Out of the rural mist loom the iron gates of the Madhouse. Before you can turn back, orderlies and mad doctors seize your arms and drag you inside.',
    btn: 'Begin Act IV: Madhouse Escape'
  },
  act4_1_intro: {
    act: 'ACT IV — UPPER WARD',
    title: 'Back in the Straitjacket',
    body: 'Locked back inside the upper ward of the Madhouse, the heavy doors groan behind you as doctors and orderlies close in—and the Old One bleeds through the damp corridor walls. Break through to the iron exit door.',
    btn: 'Run (3 km)'
  },
  act4_1_end: {
    act: 'ACT IV — UPPER WARD',
    title: 'Iron Door Shut',
    body: 'You slammed the heavy iron door behind you—only to step into a deeper, twisted wing where the walls no longer obey reason.',
    btn: 'Continue to Twisted Wing'
  },
  act4_2_intro: {
    act: 'ACT IV — TWISTED WING',
    title: 'The Twisted Wing',
    body: 'The deeper corridors warp and tilt under heavy sedation. Reality fractures—the room spins, tremors invert your senses, and twisted staff stalk the halls. Push through to the outer exit doors.',
    btn: 'Run (3.5 km)'
  },
  act4_2_end: {
    act: 'ACT IV — TWISTED WING',
    title: 'Outer Doors Breached',
    body: 'You forced open the madhouse exit doors and stumbled out into the fog-choked asylum courtyard. The occult pact is already waiting outside.',
    btn: 'Continue to Courtyard'
  },
  act4_3_intro: {
    act: 'ACT IV — COURTYARD',
    title: 'Fog-Choked Courtyard',
    body: 'Cold night air hits your face outside the asylum walls, but the iron gates are four kilometers away through the mist—and both the staff and the Old One are closing in.',
    btn: 'Run (4 km)'
  },
  act4_3_end: {
    act: 'ACT IV — COURTYARD',
    title: 'Beyond the Asylum Gates',
    body: 'Beyond the gates, the gravel gives way to wet sand. Far out in the fog, a light sweeps the shore. You remember that light.',
    btn: 'Follow the light'
  },
  act4_4_intro: {
    act: 'ACT IV — THE SHORE', title: 'Fractured Glass',
    body: 'The beacon flashes twice. First you see the island. Then the corridors of the ward. With each pulse the water rises a little higher.',
    btn: 'Cross the island (2.2 km)'
  },
  act4_4_end: {
    act: 'ACT IV — LOW TIDE', title: 'Solid Ground',
    body: 'The sea drains away between the roots. The beam stops on you. Something vast stands between the light and the trees.',
    btn: 'Run into the wilderness'
  },
  act4_finale_intro: {
    act: 'ACT IV — THE FINAL RUN',
    title: 'Into the Endless Wilderness',
    body: 'Salt still burns your eyes. Five kilometers of wilderness lie ahead. Behind you, the Old One pushes through the trees.',
    btn: 'Run (5 km)'
  },
  game_ending: {
    act: 'THE END — ENDLESS SUFFERING',
    title: 'No Mind Left',
    body: 'Every road led back to the Madhouse gates. Monstrous nurses and mad doctors dragged you inside and strapped you to an iron bed in a straitjacket. As shock currents tear through your skull, there is no resistance left—only a hollow body trapped forever.',
    btn: 'Return to Title'
  },
  game_ending_absorbed: {
    act: 'THE END — CONSUMED',
    title: 'Absorbed by the Old One',
    body: 'Serpentine tentacles coiled around your limbs and tore you off the ground. Pulled screaming into the writhing vortex of the Old One, your body and mind dissolved into endless cosmic darkness.',
    btn: 'Return to Title'
  },
  fragments_epilogue: {
    act: 'SECRET EPILOGUE — COMPLETE FILE (8/8)',
    title: 'The Spiral in the Chart',
    body: 'Laid side by side, the eight fragments reveal the truth: Ward 4B was never built to cure you—it was built around the fracture you opened as a boy. Every corridor, every fork, and every injection was a loop to keep the Old One asleep. Now that you remember all eight pieces, the spiral can no longer hide behind the static.',
    btn: 'Return to Menu'
  }
};

let activeCutsceneDone = null;

function playCutscene(id, onDone) {
  const cs = (typeof tCutscene === 'function' && tCutscene(id)) || CUTSCENES[id];
  if (!cs) {
    if (onDone) onDone();
    return;
  }
  state = 'cutscene';
  $('ov').classList.add('off');
  $('turnHint').classList.remove('on');
  $('turnHint').textContent = '';
  const isDay = typeof curCfg === 'function' && curCfg() && !!curCfg().daylight;
  $('cutscene').classList.toggle('daylight', isDay);
  // Brighten sky & ambient light during daylight intro card (e.g. Ch. 1 "broad daylight") without affecting gameplay
  let restoreDaylight = null;
  if (isDay && typeof bgBase !== 'undefined' && typeof hemi !== 'undefined' && typeof scene !== 'undefined') {
    const prevBg = bgBase.getHex();
    const prevHemi = baseHemi;
    const prevFog = scene.fog ? scene.fog.density : 0.016;
    bgBase.setHex(0xb8dcf6);
    baseHemi = 1.48;
    if (scene.fog) scene.fog.density = 0.007;
    restoreDaylight = () => {
      bgBase.setHex(prevBg);
      baseHemi = prevHemi;
      if (scene.fog) scene.fog.density = prevFog;
    };
  }
  $('csAct').textContent = cs.act;
  $('csTitle').textContent = cs.title;
  $('csBody').textContent = cs.body;
  $('csBtn').textContent = cs.btn;
  const menuBtn = $('csMenuBtn');
  const isEndCard = typeof id === 'string' && id.endsWith('_end');
  if (menuBtn) {
    menuBtn.textContent = typeof tUI === 'function' ? tUI('btnBackMenu') : 'Voltar ao menu';
    menuBtn.style.display = isEndCard ? '' : 'none';
    menuBtn.onclick = isEndCard ? () => {
      if (document.activeElement) document.activeElement.blur();
      $('cutscene').classList.remove('on', 'daylight');
      if (restoreDaylight) restoreDaylight();
      activeCutsceneDone = null;
      if (typeof exitToMenu === 'function') exitToMenu();
    } : null;
  }
  activeCutsceneDone = () => {
    $('cutscene').classList.remove('on', 'daylight');
    if (menuBtn) menuBtn.style.display = 'none';
    if (restoreDaylight) restoreDaylight();
    activeCutsceneDone = null;
    if (onDone) onDone();
    if (typeof syncHudVisibility === 'function') syncHudVisibility();
  };
  $('cutscene').classList.add('on');
  if (typeof syncHudVisibility === 'function') syncHudVisibility();
  if ($('csBtn')) $('csBtn').focus();
}

function advanceCutscene() {
  if (state !== 'cutscene' || !activeCutsceneDone) return;
  const fn = activeCutsceneDone;
  fn();
}

$('csBtn').onclick = () => {
  if (document.activeElement) document.activeElement.blur();
  advanceCutscene();
};


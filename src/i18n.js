// Internationalization (PT-BR default / EN-US) for menus, HUD, instructions, level texts & cutscenes
let LANG = 'pt-BR';
try {
  const saved = localStorage.getItem('oldone-lang');
  if (saved === 'pt-BR' || saved === 'en-US') LANG = saved;
} catch (e) {}

const I18N_UI = {
  'pt-BR': {
    title: 'The Old One Hunts',
    subtitle: 'Comece a história no Ato I ou entre diretamente em qualquer um dos cenários clássicos de pesadelo abaixo.',
    menuStory: 'Campanha da História (Comece Aqui)',
    menuAct2: 'Ato II · Pesadelos Medicados',
    menuAct3: 'Ato III · O Retorno',
    menuAct4: 'Ato IV · Fuga do Hospício e Final',
    menuClassic: 'Cenários Clássicos (Corridas Avulsas)',
    menuExtra: 'Ajuda & Modos Extras',
    menuCustom: 'Fases Personalizadas',
    btnCh1: 'Ato I · Cap. 1: Os Valentões (1,8 km)',
    btnCh2: 'Ato I · Cap. 2: Rumo à Escola (2 km)',
    btnCh3: 'Ato I · Cap. 3: Sirenes (3 km)',
    btnA2_0: 'II.1: Queda Livre',
    btnA2_1: 'II.2: Sedação Pesada (2,2 km)',
    btnA2_2: 'II.3: Vidro Fosco (2,2 km)',
    btnA2_3: 'II.4: Caminhada nas Nuvens (2 km)',
    btnA2_4: 'II.5: Rachaduras (2,5 km)',
    btnA3_1: 'III.1: O Chamado (3 km)',
    btnA3_2: 'III.2: Do Pântano ao Hospício (3,2 km)',
    btnA4_1: 'IV.1: Hospício I (3 km)',
    btnA4_2: 'IV.2: Ala Distorcida (3,5 km)',
    btnA4_3: 'IV.3: Pátio (4 km)',
    btnA4_4: 'IV.4: Vidro Estilhaçado (2,2 km)',
    btnA4_F: 'IV.5: Final — O Retorno (5 km)',
    btnClassicCh1: 'Os Valentões (1,8 km)',
    btnClassicCh2: 'Rumo à Escola (2 km)',
    btnClassicCh3: 'Sirenes (3 km)',
    btnClassicShutter: 'Vidro Fosco (2,2 km)',
    btnClassicCalling: 'O Chamado (3 km)',
    btnWoodsArt: 'Ermo · Floresta ao luar (3 km)',
    btnWoods: 'Ermo (3 km)',
    btnMadhouse: 'Hospício I (3 km)',
    btnTwisted: 'Ala Distorcida (3,5 km)',
    btnCourtyard: 'Pátio (4 km)',
    btnCh3Alt: 'Ato I · Cap. 3 Alt: Fuga Policial Livre (Controles 3D)',
    keysHtml: '← → trocar faixa · ↑/Espaço pular · ↓ deslizar · M som · Esc pausar',
    editorLinksHtml: ' · <a href="/level-editor" style="color:var(--sigil)">Editor de Fases 3D</a> · <a href="/manage-levels" style="color:var(--sigil)">Gerenciar / Exportar Fases</a>',
    hudDefaultDist: 'Distância até o Refúgio',
    hudDread: 'Pavor',
    sprintReady: 'Arrancada',
    sprintActive: 'Acelerando',
    sprintRecovery: 'Recuperando',
    sprintPanic: 'Pavor alto',
    sprintBlocked: 'Arrancada indisponível',
    frostPanic:'Reduza o pavor para menos de 78%', frostAir:'Aguarde o pouso', frostSlide:'Levante-se', frostHurt:'Tropeço', frostEnd:'Chegada',
    frostRing:'Anel', frostHit:'Impacto', frostFloor:'Pavor mínimo',
    sprintHint: 'Arrancada curta: aumenta temporariamente o pavor. Shift, LT/L3 ou toque.',
    hudPoliceProx: 'Proximidade Policial',
    hudAir: 'Ar',
    hudStamina: 'Fôlego',
    hudStaminaExhausted: 'Fôlego (Exausto)',
    hudStaminaCrouching: 'Fôlego · Agachado',
    hudStaminaHint: 'WASD / Setas: Mover 360° · Mouse: Olhar · Shift: Correr · Espaço: Pular · Ctrl: Agachar',
    hudSprinting: ' · Correndo',
    hudWinded: ' · Sem Fôlego',
    hudDepth: 'Profundidade',
    hudSurface: 'Superfície',
    hudIsland: 'Ilha',
    hudWard4B: 'Ala 4B',
    hudRestrained: 'Contido',
    viewFirst: 'Visão: primeira pessoa',
    viewThird: 'Visão: terceira pessoa',
    immortalBadge: 'MODO IMORTAL',
    pauseTitle: 'Pausado',
    pauseSub: 'Pressione Esc ou Start para continuar.',
    btnResume: 'Continuar',
    btnRestartPause: 'Reiniciar fase',
    btnExitGame: 'Sair do Jogo',
    btnRetry: 'Tentar novamente',
    btnBackMenu: 'Voltar ao menu',
    btnHowToPlay: 'Como jogar',
    btnContinueStory: 'Continuar a história',
    btnSettings: '⚙ Configurações',
    btnCredits: 'Créditos',
    credTitle: 'Créditos',
    credBodyHtml:
      '<p><strong>Criação e Desenvolvimento:</strong> Guilherme Fidelis</p>' +
      '<p><strong>Motor &amp; Gráficos:</strong> Three.js (r128), GLTFLoader, DRACOLoader, WebGL</p>' +
      '<p><strong>Áudio:</strong> Síntese procedural 100% Web Audio API (drone, batimentos, vento, sirenes, sussurros, disparos e avisos)</p>' +
      '<p><strong>Modelagem &amp; Animação:</strong> Blender, Mixamo / Tripo 3D e assets 3D otimizados</p>' +
      '<p><strong>Tipografia:</strong> IM Fell English (Google Fonts, SIL OFL)</p>',
    soundOn: 'Som',
    soundOff: 'Mudo',
    setTitle: 'Configurações',
    setGfx: 'Qualidade gráfica',
    setDiff: 'Dificuldade',
    setSfx: 'Volume SFX',
    setMusic: 'Volume Ambiente',
    setCheckpoints: 'Checkpoints (>2 km)',
    setImmortal: 'Modo imortal (testes)',
    btnPauseLabel: 'Pausar',
    btnImmortalOn: 'Modo imortal: ATIVADO',
    btnImmortalOff: 'Modo imortal: desativado',
    setReduceMotion: 'Reduzir movimento',
    setShake: 'Tremor de tela',
    setReduceFlashes: 'Reduzir flashes',
    setHighContrast: 'Alto contraste',
    setLargeText: 'Texto grande',
    optAuto: 'Automática',
    optStory: 'História',
    optNormal: 'Normal',
    optNightmare: 'Pesadelo',
    setTouch: 'Sensibilidade de toque',
    setLang: 'Idioma',
    setClose: 'Fechar',
    btnResetProgress: 'Apagar progresso salvo',
    btnResetProgressConfirm: 'Confirmar: apagar progresso, fragmentos e recordes?',
    btnResetProgressDone: 'Progresso apagado ✓',
    optHigh: 'Alta',
    optMed: 'Média',
    optLow: 'Baixa',
    btnNextChapter: 'Próximo capítulo',
    goDistLabel: 'Distância',
    goBestLabel: 'Recorde',
    stumbleCue: 'Tropeçou! Recupere o fôlego!',
    causeObsLow: 'Você tropeçou num obstáculo baixo. Dica: pule (↑ / Espaço) ou troque de faixa (← →).',
    causeObsHigh: 'Você bateu num obstáculo alto. Dica: deslize (↓ / S) para passar por baixo.',
    causeObsSpikes: 'Os ganchos enferrujados não perdoam. Dica: observe o balanço e mude de faixa antes.',
    causeWrongFork: 'O caminho errado era um beco. Dica: escolha antes da curva com Q / E ou toque nas laterais.',
    causeDreadMax: 'O Pavor chegou ao limite. Dica: pegue anéis brilhantes e evite tropeços seguidos.',
    causePursuer: 'Ele alcançou você na escuridão. Dica: mantenha o ritmo limpo e colete anéis para afastá-lo.',
    causeDrown: 'O ar acabou antes da superfície. Dica: mantenha W / ↑ / Espaço, toque ou clique segurado para subir.',
    dieFreefallSub: 'Pressione Enter/Espaço ou clique em Tentar Novamente para tentar esta fase outra vez.',
    drownDead: 'AFOGADO',
    dieRunSub: (d, b) => `Você correu ${d} m (melhor: ${b} m). Deseja tentar novamente nesta fase?`,
    dieAbsorbedSub: (d, g) => `Você correu ${d} / ${g} m antes de ser absorvido. Deseja tentar novamente nesta fase?`,
    dieTimeOut: 'O tempo acabou — eles cercaram todas as ruas.',
    hintLeft: 'Q/Del/LB ← ESQUERDA',
    hintLeftOk: '[✓ ESQUERDA]',
    hintRight: 'DIREITA → E/PgDn/RB',
    hintRightOk: '[✓ DIREITA]',
    hintStraight: 'RETO',
    hintStraightOk: '[RETO]',
    hintSideLeft: 'Q/Del/LB ← SAÍDA LATERAL (OU RETO)',
    hintSideLeftOk: '[✓ SAÍDA ESQUERDA]',
    hintSideRight: '(OU RETO) SAÍDA LATERAL → E/PgDn/RB',
    hintSideRightOk: '[✓ SAÍDA DIREITA]',
    hintSwimUp: 'SEGURE W / ↑ / ESPAÇO PARA SUBIR',
    hintSwimUpTouch: 'SEGURE O TOQUE PARA SUBIR',
    hintSwimUpGp: 'SEGURE A / ↑ PARA SUBIR',
    swimRising: '▲ SUBINDO',
    swimSinking: '▼ AFUNDANDO',
    ffInverted: '⚠ CONTROLES INVERTIDOS',
    ffRoll: 'ESPAÇO PARA VIRAR',
    ffRollGp: 'A PARA VIRAR',
    ffRollTouch: 'DESLIZE ↓ PARA VIRAR',
    ffRecovering: 'VOLTANDO AO MAR...',
    ffNearMiss: 'QUASE!',
    htpTitle: 'Como jogar',
    htpBodyHtml:
      '<p><strong>Corrida:</strong> ← → / A D trocam de faixa · ↑ / W / Espaço pula · ↓ / S desliza. No toque, deslize para mover, pular ou deslizar. No gamepad, use D-Pad / analógico e A/B.</p>' +
      '<p><strong>Bifurcações:</strong> Q / E (ou Del / PgDn · LB / RB) escolhe o caminho antes da curva — hesitar aumenta o Pavor.</p>' +
      '<p><strong>Pavor &amp; Anéis:</strong> Tropeçar sobe o Pavor; anéis e querubins reduzem o Pavor e ajudam a sobreviver.</p>' +
      '<p><strong>Queda Livre &amp; Natação:</strong> Desvie com WASD / Setas. Após uma batida, use Espaço, A no controle ou deslize para baixo para voltar a olhar o mar. Debaixo d’água, <strong>segure</strong> W / ↑ / Espaço (ou segure o toque) para subir até a superfície. Na superfície, continue segurando para nadar e arraste lateralmente para virar.</p>' +
      '<p><strong>Voo:</strong> Mova livremente com WASD / Setas (ou arraste no toque), pegue querubins e desvie de paredes e diabinhos.</p>' +
      '<p><strong>Atalhos:</strong> V alterna câmera · M silencia o som · Esc / Start pausa.</p>',
    htpTutNote: 'Quer praticar na hora? O botão abaixo inicia um treino jogável no Ermo (3 km) com dicas contextuais na tela. Aperte Esc a qualquer momento para pausar ou voltar ao menu.',
    htpStartTut: 'Iniciar tutorial jogável (Ermo — 3 km)',
    hintSwimSurface: 'NADE — WASD / SETAS',
    hintSwimIsland: 'NADE ATÉ A ILHA — W / ↑ / ESPAÇO',
    hintSwimIslandTouch: 'SEGURE PARA NADAR • ARRASTE PARA VIRAR',
    hintSwimIslandGp: 'SEGURE A / ↑ PARA NADAR ATÉ A ILHA',
    hintVortexPull: 'O VÓRTICE RECOMEÇOU — ELE ESTÁ TE PUXANDO!',
    hintStruggle: 'LUTE PARA SOLTAR — WASD / ESPAÇO'
  },
  'en-US': {
    title: 'The Old One Hunts',
    subtitle: 'Begin the story in Act I, or jump into any of the classic nightmare scenarios below.',
    menuStory: 'Story Campaign (Start Here)',
    menuAct2: 'Act II · Medicated Nightmares',
    menuAct3: 'Act III · The Return',
    menuAct4: 'Act IV · Madhouse Escape & Finale',
    menuClassic: 'Classic Scenarios (Standalone Runs)',
    menuExtra: 'Help & Extra Modes',
    menuCustom: 'Custom Blender Levels',
    btnCh1: 'Act I · Ch. 1: The Bullies (1.8 km)',
    btnCh2: 'Act I · Ch. 2: To School (2 km)',
    btnCh3: 'Act I · Ch. 3: Sirens (3 km)',
    btnA2_0: 'II.1: Free Fall',
    btnA2_1: 'II.2: Heavy Sedation (2.2 km)',
    btnA2_2: 'II.3: Frosted Glass (2.2 km)',
    btnA2_3: 'II.4: Cloud Walk (2 km)',
    btnA2_4: 'II.5: Cracks (2.5 km)',
    btnA3_1: 'III.1: The Calling (3 km)',
    btnA3_2: 'III.2: Swamp to Madhouse (3.2 km)',
    btnA4_1: 'IV.1: Madhouse I (3 km)',
    btnA4_2: 'IV.2: Twisted Wing (3.5 km)',
    btnA4_3: 'IV.3: Courtyard (4 km)',
    btnA4_4: 'IV.4: Fractured Glass (2.2 km)',
    btnA4_F: 'IV.5: Finale — The Return (5 km)',
    btnClassicCh1: 'The Bullies (1.8 km)',
    btnClassicCh2: 'To School (2 km)',
    btnClassicCh3: 'Sirens (3 km)',
    btnClassicShutter: 'Frosted Glass (2.2 km)',
    btnClassicCalling: 'The Calling (3 km)',
    btnWoodsArt: 'Wilderness · Moonlit Forest (3 km)',
    btnWoods: 'Wilderness (3 km)',
    btnMadhouse: 'Madhouse I (3 km)',
    btnTwisted: 'Twisted Wing (3.5 km)',
    btnCourtyard: 'Courtyard (4 km)',
    btnCh3Alt: 'Act I · Ch. 3 Alt: Free-Roam Police Escape (3D Controls)',
    keysHtml: '← → lane · ↑/Space jump · ↓ slide · M mute · Esc pause',
    editorLinksHtml: ' · <a href="/level-editor" style="color:var(--sigil)">3D Level Editor</a> · <a href="/manage-levels" style="color:var(--sigil)">Manage / Export Levels</a>',
    hudDefaultDist: 'Distance to Safety',
    hudDread: 'Dread',
    sprintReady: 'Sprint',
    sprintActive: 'Sprinting',
    sprintRecovery: 'Recovering',
    sprintPanic: 'High dread',
    sprintBlocked: 'Sprint unavailable',
    frostPanic:'Reduce dread below 78%', frostAir:'Land first', frostSlide:'Stand up', frostHurt:'Stumble', frostEnd:'Finish',
    frostRing:'Ring', frostHit:'Impact', frostFloor:'Minimum dread',
    sprintHint: 'Short sprint: temporarily increases dread. Shift, LT/L3 or tap.',
    hudPoliceProx: 'Police Proximity',
    hudAir: 'Air',
    hudStamina: 'Stamina',
    hudStaminaExhausted: 'Stamina (Exhausted)',
    hudStaminaCrouching: 'Stamina · Crouching',
    hudStaminaHint: 'WASD / Arrows: Move 360° · Mouse: Look · Shift: Sprint · Space: Jump · Ctrl: Crouch',
    hudSprinting: ' · Sprinting',
    hudWinded: ' · Winded',
    hudDepth: 'Depth',
    hudSurface: 'Surface',
    hudIsland: 'Island',
    hudWard4B: 'Ward 4B',
    hudRestrained: 'Restrained',
    viewFirst: 'View: first person',
    viewThird: 'View: third person',
    immortalBadge: 'IMMORTAL MODE',
    pauseTitle: 'Paused',
    pauseSub: 'Press Esc or Start to resume.',
    btnResume: 'Continue',
    btnRestartPause: 'Restart Stage',
    btnExitGame: 'Exit to Menu',
    btnRetry: 'Try Again',
    btnBackMenu: 'Back to Menu',
    btnHowToPlay: 'How to Play',
    btnContinueStory: 'Continue Story',
    btnSettings: '⚙ Settings',
    btnCredits: 'Credits',
    credTitle: 'Credits',
    credBodyHtml:
      '<p><strong>Created &amp; Developed by:</strong> Guilherme Fidelis</p>' +
      '<p><strong>Engine &amp; Graphics:</strong> Three.js (r128), GLTFLoader, DRACOLoader, WebGL</p>' +
      '<p><strong>Audio:</strong> 100% procedural Web Audio API synthesis (drone, heartbeats, wind, sirens, whispers, gunshots &amp; warning cues)</p>' +
      '<p><strong>Modeling &amp; Animation:</strong> Blender, Mixamo / Tripo 3D &amp; optimized 3D assets</p>' +
      '<p><strong>Typography:</strong> IM Fell English (Google Fonts, SIL OFL)</p>',
    soundOn: 'Sound',
    soundOff: 'Muted',
    setTitle: 'Settings',
    setGfx: 'Graphics Quality',
    setDiff: 'Difficulty',
    setSfx: 'SFX Volume',
    setMusic: 'Ambient Volume',
    setCheckpoints: 'Checkpoints (>2 km)',
    setImmortal: 'Immortal Mode (Testing)',
    btnPauseLabel: 'Pause',
    btnImmortalOn: 'Immortal Mode: ON',
    btnImmortalOff: 'Immortal Mode: OFF',
    setReduceMotion: 'Reduce Motion',
    setShake: 'Screen Shake',
    setReduceFlashes: 'Reduce Flashes',
    setHighContrast: 'High Contrast',
    setLargeText: 'Large Text',
    optAuto: 'Auto',
    optStory: 'Story',
    optNormal: 'Normal',
    optNightmare: 'Nightmare',
    setTouch: 'Touch Sensitivity',
    setLang: 'Language',
    setClose: 'Close',
    btnResetProgress: 'Reset Saved Progress',
    btnResetProgressConfirm: 'Confirm: erase progress, fragments & records?',
    btnResetProgressDone: 'Progress erased ✓',
    optHigh: 'High',
    optMed: 'Medium',
    optLow: 'Low',
    btnNextChapter: 'Next Chapter',
    goDistLabel: 'Distance',
    goBestLabel: 'Best',
    stumbleCue: 'Stumbled! Recover your stride!',
    causeObsLow: 'You tripped on a low obstacle. Tip: jump (↑ / Space) or switch lanes (← →).',
    causeObsHigh: 'You hit an overhead obstacle. Tip: slide (↓ / S) underneath.',
    causeObsSpikes: 'The rusted hooks forgive no misstep. Tip: watch the swing and change lanes early.',
    causeWrongFork: 'The wrong path was a dead end. Tip: pick ahead with Q / E or tap the sides.',
    causeDreadMax: 'Dread reached its limit. Tip: grab glowing rings and avoid back-to-back stumbles.',
    causePursuer: 'It caught up to you in the dark. Tip: keep a clean stride and collect rings to push it back.',
    causeDrown: 'Your lungs gave out before the surface. Tip: hold W / ↑ / Space, touch, or mouse to swim up.',
    dieFreefallSub: 'Press Enter/Space or click Try Again to fall again.',
    drownDead: 'DROWNED',
    dieRunSub: (d, b) => `You ran ${d} m (best: ${b} m). Try this stage again?`,
    dieAbsorbedSub: (d, g) => `You ran ${d} / ${g} m before the Old One absorbed you. Try again?`,
    dieTimeOut: 'Time ran out—they cut off every street.',
    hintLeft: 'Q/Del/LB ← LEFT',
    hintLeftOk: '[✓ LEFT]',
    hintRight: 'RIGHT → E/PgDn/RB',
    hintRightOk: '[✓ RIGHT]',
    hintStraight: 'STRAIGHT',
    hintStraightOk: '[STRAIGHT]',
    hintSideLeft: 'Q/Del/LB ← SIDE EXIT (OR STRAIGHT)',
    hintSideLeftOk: '[✓ SIDE EXIT LEFT]',
    hintSideRight: '(OR STRAIGHT) SIDE EXIT → E/PgDn/RB',
    hintSideRightOk: '[✓ SIDE EXIT RIGHT]',
    hintSwimUp: 'HOLD W / ↑ / SPACE TO SWIM UP',
    hintSwimUpTouch: 'HOLD TOUCH TO SWIM UP',
    hintSwimUpGp: 'HOLD A / ↑ TO SWIM UP',
    swimRising: '▲ RISING',
    swimSinking: '▼ SINKING',
    ffInverted: '⚠ CONTROLS INVERTED',
    ffRoll: 'SPACE TO ROLL OVER',
    ffRollGp: 'A TO ROLL OVER',
    ffRollTouch: 'SWIPE ↓ TO ROLL OVER',
    ffRecovering: 'FACING THE SEA...',
    ffNearMiss: 'CLOSE CALL!',
    htpTitle: 'How to Play',
    htpBodyHtml:
      '<p><strong>Running:</strong> ← → / A D switch lanes · ↑ / W / Space jump · ↓ / S slide. On touch, swipe to steer, jump, or slide. On gamepad, use D-Pad / stick and A/B.</p>' +
      '<p><strong>Forks:</strong> Q / E (or Del / PgDn · LB / RB) picks a path ahead — hesitating raises Dread.</p>' +
      '<p><strong>Dread &amp; Rings:</strong> Stumbles raise Dread; glowing rings and cherubs lower Dread and keep you alive.</p>' +
      '<p><strong>Free Fall &amp; Swimming:</strong> Steer with WASD / Arrows. After a hit, press Space, A on the gamepad or swipe down to face the sea. Underwater, <strong>hold</strong> W / ↑ / Space (or hold touch) to swim up to the surface. On the surface, keep holding to swim and drag sideways to turn.</p>' +
      '<p><strong>Flight:</strong> Move freely with WASD / Arrows (or touch drag), collect cherubs, and dodge walls and imps.</p>' +
      '<p><strong>Shortcuts:</strong> V switches camera · M toggles mute · Esc / Start pauses.</p>',
    htpTutNote: 'Want hands-on practice? The button below starts a playable tutorial run in the Wilderness (3 km) with on-screen tips. Press Esc anytime to pause or exit to menu.',
    htpStartTut: 'Start Playable Tutorial (Wilderness — 3 km)',
    hintSwimSurface: 'SWIM — WASD / ARROWS',
    hintSwimIsland: 'SWIM TO THE ISLAND — W / ↑ / SPACE',
    hintSwimIslandTouch: 'HOLD TO SWIM • DRAG TO TURN',
    hintSwimIslandGp: 'HOLD A / ↑ TO SWIM TO THE ISLAND',
    hintVortexPull: 'THE MAELSTROM RESTARTED — IT IS PULLING YOU IN!',
    hintStruggle: 'STRUGGLE — WASD / SPACE'
  }
};

const CUTSCENES_PT = {
  ch1_intro: {
    act: 'ATO I — A QUEDA',
    title: 'Capítulo 1: Os Valentões',
    body: 'Plena luz do dia, mas sem abrigo. Atravesse os quarteirões do bairro antes que eles fechem todas as ruas.',
    btn: 'Correr (1,8 km)'
  },
  ch1_end: {
    act: 'ATO I — ENCURRALADO',
    title: 'Quebrado no Concreto',
    body: 'Encurralado contra o muro de tijolos, eles te derrubaram e não pararam até você mal conseguir respirar. Machucado e tremendo, você jura que isso nunca mais vai acontecer.',
    btn: 'Continuar para o Capítulo 2'
  },
  ch2_intro: {
    act: 'ATO I — CAPÍTULO 2',
    title: 'Capítulo 2: Rumo à Escola',
    body: 'Horas depois. Mãos trêmulas segurando um rifle compacto rumo à escola. Pressione F ou clique para atirar nos valentões (ou alinhe-se para disparo automático).',
    btn: 'Correr para a Escola (2 km)'
  },
  ch2_end: {
    act: 'ATO I — SINAL PERDIDO',
    title: 'Estática e Carne',
    body: 'Além dos portões, sua visão se rasga em interferência analógica. Rostos conhecidos se contorcem em monstruosidades de tentáculos avançando pela estática — clarões de disparos iluminam silhuetas deformadas pelos corredores até o sinal cortar.',
    btn: 'Entrar na Escola'
  },
  ch3_intro: {
    act: 'ATO I — CAPÍTULO 3',
    title: 'Capítulo 3: Sirenes',
    body: 'Os tiros ecoaram e sirenes uivam no fim de tarde. Corra em direção à mata antes que a polícia te cerque.',
    btn: 'Correr (3 km)'
  },
  ch3_freeroam_intro: {
    act: 'MODO EXTRA — 3D LIVRE',
    title: 'Fuga Policial Livre (Controles 3D)',
    body: 'Mova-se livremente em 360° com WASD / Setas e olhe com o mouse. Siga a rua iluminada rumo à mata (3 km). A barra de Proximidade Policial sobe conforme as sirenes se aproximam — controle o Fôlego (Shift) e agache (Ctrl) nos atalhos.',
    btn: 'Iniciar Fuga 3D (3 km)'
  },
  ch3_end: {
    act: 'ATO I — CAPTURADO',
    title: 'Preso',
    body: 'A chuva cai forte entre as árvores quando você chega a um beco sem saída na borda da mata. Luzes vermelhas e azuis te cegam. O aço frio se fecha em seus pulsos.',
    btn: 'Entrar no Ato II: O Instituto'
  },
  act2_0_intro: {
    act: 'ATO II — A QUEDA',
    title: 'Queda Livre',
    body: 'O chão desaparece sob seus pés. Sem cinto, sem paraquedas — apenas o vento uivando e os destroços da sua vida despencando da neblina. Desvie usando WASD ou as Setas enquanto cai.',
    btn: 'Cair'
  },
  act2_1_intro: {
    act: 'ATO II — INTERNAÇÃO INICIAL',
    title: 'Sedação Pesada',
    body: 'Jovem demais para a prisão, trancaram você na ala psiquiátrica. Jalecos brancos, pílulas amargas e correias — ou será que as paredes realmente respiram? Você já não distingue o que fazem com você do que está na sua cabeça.',
    btn: 'Suportar o Pesadelo (2,2 km)'
  },
  act2_1_end: {
    act: 'ATO II — DOSE AJUSTADA',
    title: 'Entorpecimento',
    body: 'Mais uma injeção. O tremor violento desacelera até virar um silêncio frio e enevoado.',
    btn: 'Continuar para a Fase 2'
  },
  act2_2_intro: {
    act: 'ATO II — OS ANOS PASSAM',
    title: 'Vidro Fosco',
    body: 'Você já reconhece a dose da tarde pelo gosto. A enfermeira abre as portas do jardim. Do outro lado das flores, toca o sinal da escola.',
    btn: 'Mergulhar Mais Fundo (2,2 km)'
  },
  act2_2_end: {
    act: 'ATO II — SEDAÇÃO PROFUNDA',
    title: 'Dissolvendo',
    body: 'A fechadura estala às suas costas. Há um avião de papel no travesseiro da cela 4B. Você abre a folha. Dentro dela só há céu.',
    btn: 'Continuar para II.4 · Caminhada nas Nuvens'
  },
  act2_3_intro: {
    act: 'ATO II — A CALMARIA',
    title: 'Caminhada nas Nuvens',
    body: 'Sem portas. Sem gravidade. Você flutua livremente por um mar de nuvens iluminadas. Use as Setas ou WASD para voar para cima, baixo, esquerda e direita — colete os querubins e desvie de portões celestiais, muros de pedra e diabretes.',
    btn: 'Voar Pelas Nuvens (2 km)'
  },
  act2_3_end: {
    act: 'ATO II — ALGO DESPERTA',
    title: 'Uma Fissura Fina',
    body: 'O céu está claro demais, imóvel demais. Abaixo das nuvens, algo trancado lá no fundo começa a bater.',
    btn: 'Continuar para a Fase 4'
  },
  act2_4_intro: {
    act: 'ATO II — ANTES DA ALTA',
    title: 'Atrás das Grades',
    body: 'Eles te chamam de curado. O sonho começa calmo e limpo — mas a cada poucos passos a luz se estilhaça, revelando a loucura rondando atrás da jaula.',
    btn: 'Correr Fase 4 (2,5 km)'
  },
  act2_4_end: {
    act: 'ATO II — LIBERADO',
    title: 'De Volta ao Mundo',
    body: 'Anos depois, já adulto, você atravessa os portões do instituto. Para eles, você está calmo. Por dentro, a jaula já está se partindo.',
    btn: 'Entrar no Ato III: O Chamado'
  },
  act3_1_intro: {
    act: 'ATO III — A OBSESSÃO OCULTA',
    title: 'Uma Caminhada Comum',
    body: 'Você está livre — um adulto caminhando por uma rua tranquila em plena luz do dia. Ainda assim, os textos ocultos que você leu continuam sussurrando. Algo espera além das árvores.',
    btn: 'Seguir em Frente (3 km)'
  },
  act3_1_end: {
    act: 'ATO III — O PACTO',
    title: 'O Antigo',
    body: 'A cidade sumiu. A mata encharcada de chuva deu lugar a um pântano noturno e negro — e erguendo-se da lama está a entidade ancestral que você ousou invocar.',
    btn: 'Fugir Pelo Pântano (3,2 km)'
  },
  act3_2_intro: {
    act: 'ATO III — PERSEGUIDO',
    title: 'O Preço da Invocação',
    body: 'Ele não obedece a você. Fuja do Antigo pelo pântano escuro em direção às estradas rurais enevoadas — para qualquer lugar onde haja luz.',
    btn: 'Correr (3,2 km)'
  },
  act3_2_end: {
    act: 'ATO III — DE VOLTA PARA DENTRO',
    title: 'Os Portões do Hospício',
    body: 'Da neblina rural surgem os portões de ferro do Hospício. Antes que você possa recuar, enfermeiros e médicos enlouquecidos seguram seus braços e te arrastam para dentro.',
    btn: 'Iniciar Ato IV: Fuga do Hospício'
  },
  act4_1_intro: {
    act: 'ATO IV — ALA SUPERIOR',
    title: 'De Volta à Camisa de Força',
    body: 'Trancado novamente na ala superior do Hospício, as portas pesadas rangem atrás de você enquanto médicos e enfermeiros se aproximam — e o Antigo escorre pelas paredes úmidas do corredor. Chegue até a porta de ferro.',
    btn: 'Correr (3 km)'
  },
  act4_1_end: {
    act: 'ATO IV — ALA SUPERIOR',
    title: 'Porta de Ferro Fechada',
    body: 'Você bateu a pesada porta de ferro atrás de si — apenas para entrar em uma ala mais profunda e distorcida, onde as paredes não obedecem mais à razão.',
    btn: 'Continuar para a Ala Distorcida'
  },
  act4_2_intro: {
    act: 'ATO IV — ALA DISTORCIDA',
    title: 'A Ala Distorcida',
    body: 'Os corredores mais fundos se retorcem e inclinam sob sedação pesada. A realidade se parte — o ambiente gira, tremores invertem seus sentidos e a equipe deformada ronda os corredores. Avance até as portas externas.',
    btn: 'Correr (3,5 km)'
  },
  act4_2_end: {
    act: 'ATO IV — ALA DISTORCIDA',
    title: 'Portas Externas Arrombadas',
    body: 'Você forçou as portas de saída do hospício e tropeçou para dentro do pátio sufocado pela neblina. O pacto oculto já espera lá fora.',
    btn: 'Continuar para o Pátio'
  },
  act4_3_intro: {
    act: 'ATO IV — PÁTIO',
    title: 'Pátio Tomado pela Neblina',
    body: 'O ar frio da noite bate no seu rosto do lado de fora dos muros, mas os portões de ferro estão a quatro quilômetros pela névoa — e tanto a equipe quanto o Antigo estão logo atrás.',
    btn: 'Correr (4 km)'
  },
  act4_3_end: {
    act: 'ATO IV — PÁTIO',
    title: 'Além dos Portões do Hospício',
    body: 'Depois dos portões, o cascalho dá lugar à areia molhada. Uma luz distante varre a praia na neblina. Você se lembra dessa luz.',
    btn: 'Seguir a luz'
  },
  act4_4_intro: {
    act: 'ATO IV — A COSTA', title: 'Vidro Estilhaçado',
    body: 'O farol acende duas vezes. Na primeira, você vê a ilha. Na segunda, os corredores da ala. A cada pulso a água sobe um pouco mais.',
    btn: 'Cruzar a ilha (2,2 km)'
  },
  act4_4_end: {
    act: 'ATO IV — MARÉ BAIXA', title: 'Terra firme',
    body: 'O mar recua entre as raízes. O facho do farol para em você. Há algo enorme entre a luz e as árvores.',
    btn: 'Correr para o ermo'
  },
  act4_finale_intro: {
    act: 'ATO IV — A CORRIDA FINAL',
    title: 'Do lado de fora',
    body: 'Os portões estão abertos. Pela primeira vez, ninguém tenta impedir sua saída. Então você ouve o mar entre as árvores.',
    btn: 'Correr (5 km)'
  },
  game_ending: {
    act: 'FIM — SOFRIMENTO ETERNO',
    title: 'Sem Mente Restante',
    body: 'Todas as estradas levavam de volta aos portões do Hospício. Enfermeiras monstruosas e médicos enlouquecidos te arrastaram para dentro e te amarraram em uma cama de ferro com camisa de força. Enquanto choques atravessam sua mente, não resta resistência — apenas um corpo vazio preso para sempre.',
    btn: 'Voltar ao Título'
  },
  game_ending_absorbed: {
    act: 'FIM — CONSUMIDO',
    title: 'Absorvido pelo Antigo',
    body: 'As cabeças serpentinas agarraram seus membros e te ergueram do chão. Arrastado aos gritos para dentro do vórtice retorcido do Antigo, seu corpo e sua mente se dissolveram na escuridão cósmica sem fim.',
    btn: 'Voltar ao Título'
  },
  fragments_epilogue: {
    act: 'EPÍLOGO SECRETO — ARQUIVO COMPLETO (8/8)',
    title: 'A Espiral no Prontuário',
    body: 'Colocados lado a lado, os oito fragmentos revelam a verdade: a Ala 4B nunca foi feita para curar você — foi erguida em volta da fissura que se abriu na sua infância. Cada corredor, bifurcação e dose era um ciclo para manter o Antigo adormecido. Agora que você lembra das oito peças, a espiral não consegue mais se esconder atrás da estática.',
    btn: 'Voltar ao Menu'
  }
};

const LEVEL_PT = {
  woods: {
    dead: 'Ele te encontrou.',
    winTtl: 'Santuário Alcançado',
    winSub: 'Você correu do deus antigo por 3.000 m e alcançou o portão protegido — seguro, por enquanto.'
  },
  ward: {
    nextLbl: 'Entrar na Ala Distorcida (3,5 km)',
    dead: 'Eles te colocaram de volta na cela.',
    winTtl: 'Porta de Ferro Fechada',
    winSub: 'Você alcançou a porta de ferro e a bateu atrás de si — entrando em uma ala mais funda e distorcida.'
  },
  twisted: {
    nextLbl: 'Sair para o Pátio (4 km)',
    dead: 'A ala te consumiu.',
    winTtl: 'Portas Externas Arrombadas',
    winSub: 'Você forçou as portas de saída do hospício e saiu para o pátio coberto de neblina.'
  },
  courtyard: {
    nextLbl: 'Entrar no Ermo Final (5 km)',
    dead: 'A equipe do pátio te arrastou de volta para dentro.',
    winTtl: 'Além dos Portões do Hospício',
    winSub: 'Você correu 4.000 m pelo pátio enevoado e passou pelos portões de ferro — livre, por ora.'
  },
  ch1_alley: {
    hudLabel: 'Distância da Fuga',
    dead: 'Eles te alcançaram em plena luz do dia.',
    winTtl: 'Beco Sem Saída',
    winSub: 'Encurralado contra o muro de tijolos, eles te derrubaram no chão.'
  },
  ch2_to_school: {
    hudLabel: 'Distância até a Escola',
    dead: 'Você desabou antes de chegar à escola.',
    winTtl: 'Nos Portões da Escola',
    winSub: 'Você chegou à entrada da escola com a arma firme nas mãos.'
  },
  ch3_police_escape: {
    hudLabel: 'Distância da Fuga',
    dead: 'A polícia te cercou e derrubou.',
    winTtl: 'Preso',
    winSub: 'Sem saída na borda da mata sob a chuva, a polícia te cercou e efetuou a prisão.'
  },
  act2_1_jacob: {
    hudLabel: 'Profundidade da Sedação',
    dead: 'As amarras apertaram no escuro.',
    winTtl: 'Dose Aumentada',
    winSub: 'Os corredores gritantes se dissolveram em um zumbido pesado e entorpecente.'
  },
  act2_2_frost: {
    hudLabel: 'Vidro Fosco', dead: 'Alguém virou a chave antes de você voltar.',
    winTtl: 'Cela 4B', winSub: 'Sua cama ainda está quente.'
  },
  act4_4_shore: {
    hudLabel: 'Vidro Estilhaçado', dead: 'A maré levou você de volta à ala.',
    winTtl: 'Maré Baixa', winSub: 'A última onda quebra nas raízes de uma árvore.'
  },
  act2_2_shutter: {
    hudLabel: 'Deriva da Memória',
    dead: 'A névoa engoliu a ilha.',
    winTtl: 'Ala Silenciosa',
    winSub: 'As vozes ficaram distantes, como se falassem por trás de um vidro fosco espesso.'
  },
  act2_3_clouds: {
    hudLabel: 'Planando',
    dead: 'Você caiu através das nuvens.',
    winTtl: 'Sem Peso',
    winSub: 'Por um tempo, não havia paredes, trancas nem dor — apenas céu infinito.'
  },
  act2_4_cracks: {
    hudLabel: 'Fratura',
    dead: 'A jaula se rompeu por dentro.',
    winTtl: 'Alta Médica',
    winSub: 'Anos depois, os portões finalmente se abriram. Você saiu sorrindo — carregando tudo trancado por dentro.'
  },
  act3_1_calling: {
    hudLabel: 'Rumo ao Escuro',
    dead: 'O pântano te engoliu inteiro.',
    winTtl: 'O Antigo Desperta',
    winSub: 'No fundo do pântano noturno, uma presença ancestral emerge da lama e fixa o olhar em você.'
  },
  act3_2_swamp_escape: {
    hudLabel: 'Distância até os Portões',
    dead: 'O Antigo te arrastou para o fundo do pântano.',
    winTtl: 'Reinternado',
    winSub: 'Você saiu cambaleando da neblina rural direto para os portões do Hospício — onde te arrastaram de volta.'
  },
  act4_finale: {
    hudLabel: 'Fuga Final',
    dead: 'O Antigo finalmente tomou sua mente.',
    winTtl: 'Sofrimento Eterno',
    winSub: 'Cinco quilômetros depois, você está de volta aos portões do Hospício.'
  },
  act2_0_freefall: {
    hudLabel: 'Altitude',
    dead: 'A queda te despedaçou antes da água.',
    winTtl: 'Arrastado para o Fundo',
    winSub: 'O abismo gelado fechou sobre seus pulmões — até luzes brancas fortes atravessarem suas pálpebras.'
  },
  ch3_police_escape_freeroam: {
    hudLabel: 'Distância da Fuga',
    dead: 'A polícia te alcançou e derrubou.',
    winTtl: 'Preso (Teste Livre)',
    winSub: 'Você despistou a perseguição pela cidade e mata antes de ser cercado na clareira.'
  }
};

function getLang() {
  return LANG;
}

function tUI(key) {
  const tbl = I18N_UI[LANG] || I18N_UI['pt-BR'];
  return tbl[key] !== undefined ? tbl[key] : (I18N_UI['en-US'][key] || key);
}

function tDeathCause(cause) {
  const map = {
    obs_low: 'causeObsLow',
    obs_high: 'causeObsHigh',
    obs_spikes: 'causeObsSpikes',
    wrong_fork: 'causeWrongFork',
    dread_max: 'causeDreadMax',
    pursuer_caught: 'causePursuer',
    drown: 'causeDrown'
  };
  const key = map[cause];
  return key ? tUI(key) : '';
}

const TUT_COPY = {
  'pt-BR': {
    jump: {
      kb: '↑ / Espaço — pular obstáculo baixo',
      touch: 'Deslize ↑ — pular obstáculo baixo',
      gp: '↑ / A — pular obstáculo baixo'
    },
    slide: {
      kb: '↓ / S — deslizar sob obstáculo alto',
      touch: 'Deslize ↓ — deslizar sob obstáculo alto',
      gp: '↓ / B — deslizar sob obstáculo alto'
    },
    lane: {
      kb: '← → / A D — trocar de faixa',
      touch: 'Deslize ← → — trocar de faixa',
      gp: 'D-Pad ← → — trocar de faixa'
    },
    ring: {
      any: 'Anel brilhante — reduz o Pavor e avança +20 m rumo ao refúgio'
    },
    dread: {
      any: 'Pavor — sobe ao tropeçar, cai correndo limpo ou com anéis; no máximo você morre'
    },
    fork: {
      kb: 'Bifurcação — cada lado tem risco e recompensa; Q / E escolhe rápido (hesitar sobe o Pavor)',
      touch: 'Bifurcação — cada lado tem risco e recompensa; deslize ← → rápido (hesitar sobe o Pavor)',
      gp: 'Bifurcação — cada lado tem risco e recompensa; LB / RB escolhe rápido (hesitar sobe o Pavor)'
    }
  },
  'en-US': {
    jump: {
      kb: '↑ / Space — jump low obstacle',
      touch: 'Swipe ↑ — jump low obstacle',
      gp: '↑ / A — jump low obstacle'
    },
    slide: {
      kb: '↓ / S — slide under high obstacle',
      touch: 'Swipe ↓ — slide under high obstacle',
      gp: '↓ / B — slide under high obstacle'
    },
    lane: {
      kb: '← → / A D — switch lane',
      touch: 'Swipe ← → — switch lane',
      gp: 'D-Pad ← → — switch lane'
    },
    ring: {
      any: 'Glowing ring — reduces Dread and advances +20 m toward safety'
    },
    dread: {
      any: 'Dread — rises on stumbles, drops on clean runs or rings; at max you die'
    },
    fork: {
      kb: 'Fork — each side has different risk & reward; Q / E picks fast (hesitating raises Dread)',
      touch: 'Fork — each side has different risk & reward; swipe ← → fast (hesitating raises Dread)',
      gp: 'Fork — each side has different risk & reward; LB / RB picks fast (hesitating raises Dread)'
    }
  }
};

function tTut(key, mode = 'kb') {
  if(key==='ring' && typeof curCfg==='function' && curCfg()?.biome==='dream_frost'){
    return LANG==='pt-BR'?'Anel · reduz até 20 pontos de pavor':'Ring · reduces dread by up to 20 points';
  }
  const dict = TUT_COPY[LANG] || TUT_COPY['pt-BR'];
  const entry = dict[key] || TUT_COPY['en-US'][key];
  if (!entry) return '';
  return entry[mode] || entry.any || entry.kb || '';
}

function tCutscene(id) {
  if (LANG === 'pt-BR' && CUTSCENES_PT[id]) return CUTSCENES_PT[id];
  return (typeof CUTSCENES !== 'undefined' && CUTSCENES[id]) ? CUTSCENES[id] : null;
}

function tLevel(cfg, field) {
  if (!cfg) return '';
  if (LANG === 'pt-BR' && LEVEL_PT[cfg.id] && LEVEL_PT[cfg.id][field] !== undefined) {
    return LEVEL_PT[cfg.id][field];
  }
  return cfg[field] || '';
}

function applyI18nUI() {
  const setTxt = (id, key) => { const el = $(id); if (el) el.textContent = tUI(key); };
  if (state === 'title') {
    setTxt('ttl', 'title');
    setTxt('sub', 'subtitle');
  }
  const labels = document.querySelectorAll('#ov .menu-label');
  const labelKeys = ['menuStory', 'menuAct2', 'menuAct3', 'menuAct4', 'menuClassic', 'menuExtra', 'menuCustom'];
  labels.forEach((el, idx) => { if (labelKeys[idx]) el.textContent = tUI(labelKeys[idx]); });

  setTxt('goCh1', 'btnCh1');
  setTxt('goCh2', 'btnCh2');
  setTxt('goCh3', 'btnCh3');
  setTxt('goA2_0', 'btnA2_0');
  setTxt('goA2_1', 'btnA2_1');
  setTxt('goA2_2', 'btnA2_2');
  setTxt('goA2_3', 'btnA2_3');
  setTxt('goA2_4', 'btnA2_4');
  setTxt('goA3_1', 'btnA3_1');
  setTxt('goA3_2', 'btnA3_2');
  setTxt('goA4_1', 'btnA4_1');
  setTxt('goA4_2', 'btnA4_2');
  setTxt('goA4_3', 'btnA4_3');
  setTxt('goA4_4', 'btnA4_4');
  setTxt('goA4_F', 'btnA4_F');
  setTxt('go', 'btnWoods');
  setTxt('goWoodsArt', 'btnWoodsArt');
  for(const id of ['Ch1','Ch2','Ch3','Shutter','Calling'])setTxt('goClassic'+id,'btnClassic'+id);
  setTxt('go2', 'btnMadhouse');
  setTxt('go3', 'btnTwisted');
  setTxt('go4', 'btnCourtyard');
  setTxt('goCh3Alt', 'btnCh3Alt');

  setTxt('pauseTitle', 'pauseTitle');
  setTxt('pauseSub', 'pauseSub');
  setTxt('btnResume', 'btnResume');
  setTxt('btnRestartPause', 'btnRestartPause');
  setTxt('btnExitGame', 'btnExitGame');
  setTxt('goDistLabel', 'goDistLabel');
  setTxt('goBestLabel', 'goBestLabel');
  setTxt('goRetryBtn', 'btnRetry');
  setTxt('goMenuBtn', 'btnBackMenu');
  setTxt('btnHowToPlay', 'btnHowToPlay');
  setTxt('btnSettings', 'btnSettings');
  setTxt('btnCredits', 'btnCredits');
  setTxt('credTitle', 'credTitle');
  setTxt('credCloseBtn', 'setClose');
  if ($('credBody')) $('credBody').innerHTML = tUI('credBodyHtml');
  setTxt('setTitle', 'setTitle');
  setTxt('setGfxLabel', 'setGfx');
  setTxt('setDiffLabel', 'setDiff');
  setTxt('setTouchLabel', 'setTouch');
  setTxt('setSfxLabel', 'setSfx');
  setTxt('setMusicLabel', 'setMusic');
  setTxt('setCheckpointsLabel', 'setCheckpoints');
  setTxt('setImmortalLabel', 'setImmortal');
  setTxt('setReduceMotionLabel', 'setReduceMotion');
  setTxt('setShakeLabel', 'setShake');
  setTxt('setReduceFlashesLabel', 'setReduceFlashes');
  setTxt('setHighContrastLabel', 'setHighContrast');
  setTxt('setLargeTextLabel', 'setLargeText');
  setTxt('setLangLabel', 'setLang');
  setTxt('setCloseBtn', 'setClose');
  setTxt('btnResetProgress', 'btnResetProgress');
  setTxt('fragCloseBtn', 'setClose');
  setTxt('htpTitle', 'htpTitle');
  setTxt('htpTutNote', 'htpTutNote');
  setTxt('htpStartTutBtn', 'htpStartTut');
  setTxt('htpCloseBtn', 'setClose');
  if ($('htpBody')) $('htpBody').innerHTML = tUI('htpBodyHtml');
  if (typeof syncFragmentsUI === 'function') syncFragmentsUI();
  const sg = $('setGfx');
  if (sg && sg.options.length >= 3) { sg.options[0].textContent = tUI('optHigh'); sg.options[1].textContent = tUI('optAuto'); sg.options[2].textContent = tUI('optLow'); }
  const sd = $('setDiff');
  if (sd && sd.options.length >= 3) { sd.options[0].textContent = tUI('optStory'); sd.options[1].textContent = tUI('optNormal'); sd.options[2].textContent = tUI('optNightmare'); }
  const st = $('setTouch');
  if (st && st.options.length >= 3) { st.options[0].textContent = tUI('optLow'); st.options[1].textContent = tUI('optMed'); st.options[2].textContent = tUI('optHigh'); }
  if (typeof syncStoryProgressUI === 'function') syncStoryProgressUI();
  if (typeof syncMenuRecords === 'function') syncMenuRecords();
  if (typeof syncMuteUI === 'function') syncMuteUI();
  if ($('pauseHudBtn')) $('pauseHudBtn').setAttribute('aria-label', tUI('btnPauseLabel'));
  if (typeof syncImmortalUI === 'function') syncImmortalUI();
  if (typeof TUT !== 'undefined' && TUT.activeKey && typeof renderTutBanner === 'function') {
    renderTutBanner(TUT.activeKey);
  }
  setTxt('immBadge', 'immortalBadge');
  setTxt('airLabel', 'hudAir');
  setTxt('staminaLabel', 'hudStamina');
  setTxt('staminaHint', 'hudStaminaHint');

  const keysEl = $('keys');
  if (keysEl) {
    const hasEditorLinks = keysEl.dataset.hasEditor === '1' || keysEl.innerHTML.includes('/level-editor');
    keysEl.dataset.hasEditor = hasEditorLinks ? '1' : '0';
    keysEl.innerHTML = tUI('keysHtml') + (hasEditorLinks ? tUI('editorLinksHtml') : '');
  }
  if ($('vw') && typeof FP !== 'undefined') {
    $('vw').textContent = FP ? tUI('viewFirst') : tUI('viewThird');
  }
  if ($('hudLabel') && typeof LVC !== 'undefined' && LVC[LV]) {
    $('hudLabel').textContent = tLevel(LVC[LV], 'hudLabel') || tUI('hudDefaultDist');
  }
  if($('runnerSprintBtn'))$('runnerSprintBtn').title=tUI('sprintHint');
  if ($('dreadLabel') && typeof curCfg === 'function') {
    $('dreadLabel').textContent = curCfg().freeRoam ? tUI('hudPoliceProx') : tUI('hudDread');
  }

  // Highlight active language button(s)
  for (const b of document.querySelectorAll('[data-lang]')) {
    b.classList.toggle('active', b.dataset.lang === LANG);
  }
  if (typeof syncMemoryCue === 'function' && typeof intrusiveMemories !== 'undefined') {
    const active = (typeof state !== 'undefined' && state === 'play' && !(typeof paused !== 'undefined' && paused))
      ? intrusiveMemories.active
      : null;
    syncMemoryCue(active);
  }
}

function setLang(lang) {
  if (lang !== 'pt-BR' && lang !== 'en-US') return;
  LANG = lang;
  try { localStorage.setItem('oldone-lang', lang); } catch (e) {}
  applyI18nUI();
}


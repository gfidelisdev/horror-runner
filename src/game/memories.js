// Sprint 20 · Intrusive Memories
// Presentation-only narrative memory layer: integrates saved fragments, route choices,
// and chapter callbacks in PT-BR & EN-US with strict repetition caps, simulation-time
// timers, checkpoint/restart fidelity, and zero overlap with critical instructions.
// Never mutates gameplay randomness, physics, spawns, saves, or Finale fork secrecy.

const MEMORY_MAX_PER_RUN = 4;
const MEMORY_INITIAL_DELAY = 10;
const MEMORY_COOLDOWN = 24;
const MEMORY_DISPLAY_DURATION = 4.2;
const MEMORY_UNLOCK_DURATION = 3.6;
const MEMORY_CRITICAL_GRACE = 2.5;
const MEMORY_UNLOCK_GRACE = 0.55;
const MEMORY_SESSION_RECENT_LIMIT = 6;

const FRAGMENT_ECHO_MEMORIES = Object.freeze({
  frag_1: {
    id: 'echo_frag_1',
    fragId: 'frag_1',
    acts: [1, 2],
    chapters: ['ch1_alley', 'ch2_to_school', 'act2_1_jacob', 'act2_2_frost'],
    pt: 'Você se lembra do bilhete no armário: não pare para olhar a estática.',
    en: 'You remember the locker note: do not stop to stare at the static.'
  },
  frag_2: {
    id: 'echo_frag_2',
    fragId: 'frag_2',
    acts: [2, 4],
    chapters: ['act2_1_jacob', 'act2_2_frost', 'act2_2_shutter', 'act4_1_ward', 'act4_2_twisted'],
    pt: 'O prontuário da Ala 4B dizia que a rua atrás da escola nunca termina.',
    en: 'The Ward 4B chart said the road behind the school never ends.'
  },
  frag_3: {
    id: 'echo_frag_3',
    fragId: 'frag_3',
    acts: [1, 3],
    chapters: ['ch1_alley', 'ch2_to_school', 'ch3_police_escape', 'act3_1_calling'],
    pt: 'Aqueles passos no beco já eram pesados demais antes mesmo de você crescer.',
    en: 'Those footsteps in the alley were already too heavy long before you grew up.'
  },
  frag_4: {
    id: 'echo_frag_4',
    fragId: 'frag_4',
    acts: [4],
    chapters: ['act4_1_ward', 'act4_2_twisted', 'act4_3_courtyard'],
    pt: 'A chave enferrujada abre qualquer porta do pátio — e todas dão no mesmo corredor.',
    en: 'The rusted key opens every courtyard door—and each leads to the same corridor.'
  },
  frag_5: {
    id: 'echo_frag_5',
    fragId: 'frag_5',
    acts: [2, 3, 4],
    chapters: ['act2_4_cracks', 'act3_1_calling', 'act3_2_swamp_escape', 'act4_1_ward'],
    pt: 'Na fita da Sessão 12, você perguntou por que ninguém mais via o vórtice.',
    en: 'On the Session 12 tape, you asked why nobody else could see the vortex.'
  },
  frag_6: {
    id: 'echo_frag_6',
    fragId: 'frag_6',
    acts: [2, 4],
    chapters: ['act2_2_shutter', 'act4_4_shore', 'act4_finale'],
    pt: 'A luz do farol parece próxima demais, como quando o mar girou ao contrário.',
    en: 'The lighthouse beam feels too close, like when the sea spun backward.'
  },
  frag_7: {
    id: 'echo_frag_7',
    fragId: 'frag_7',
    acts: [3, 4],
    chapters: ['act3_1_calling', 'act3_2_swamp_escape', 'act4_3_courtyard'],
    pt: 'O sussurro do pântano avisou: no caminho silencioso, ele ouve cada batida.',
    en: 'The swamp whisper warned you: on the quiet path, it hears every heartbeat.'
  },
  frag_8: {
    id: 'echo_frag_8',
    fragId: 'frag_8',
    acts: [4],
    chapters: ['act4_2_twisted', 'act4_3_courtyard', 'act4_4_shore', 'act4_finale'],
    pt: 'A última anotação era sua: mesmo no branco total, a espiral sempre retorna.',
    en: 'The final note was yours: even in pure white calm, the spiral always returns.'
  }
});

const FRAGMENT_COMPLETE_MEMORY = Object.freeze({
  id: 'echo_frag_complete',
  kind: 'fragment',
  pt: 'Todos os oito fragmentos se encaixam — o ciclo começou antes deste corredor.',
  en: 'All eight fragments fit together—the loop began long before this corridor.'
});

const ROUTE_CHOICE_MEMORIES = Object.freeze({
  profile_dense_rings: {
    id: 'route_profile_dense_rings',
    kind: 'route',
    pt: 'Os anéis brilham no aperto como promessas que alguém já quebrou antes.',
    en: 'The rings gleam in the tight stretch like promises someone already broke.'
  },
  profile_fast_rush: {
    id: 'route_profile_fast_rush',
    kind: 'route',
    pt: 'Correr mais depressa nunca mudou o lugar onde esta estrada termina.',
    en: 'Running faster never changed where this road ends.'
  },
  profile_clean_stalk: {
    id: 'route_profile_clean_stalk',
    kind: 'route',
    pt: 'No trecho limpo, o silêncio devolve a lembrança de quem parou para olhar.',
    en: 'In the clear stretch, the silence brings back who stopped to look behind.'
  },
  profile_dark_mist: {
    id: 'route_profile_dark_mist',
    kind: 'route',
    pt: 'A névoa fria carrega o mesmo cheiro da madrugada perto do cais.',
    en: 'The cold mist carries the same scent as dawn near the pier.'
  },
  risk_first: {
    id: 'route_risk_first',
    kind: 'route',
    pt: 'Você escolheu o risco outra vez — como se já conhecesse o preço.',
    en: 'You chose the risk again—as if you already knew the price.'
  },
  risk_deep: {
    id: 'route_risk_deep',
    kind: 'route',
    pt: 'Cada atalho arriscado deixa a memória mais nítida e mais perto.',
    en: 'Every risky shortcut makes the memory sharper and closer.'
  },
  flight_first: {
    id: 'route_flight_first',
    kind: 'route',
    pt: 'Desviar para o lado mais seguro só adia o encontro lá adiante.',
    en: 'Turning toward the safer side only postpones what waits ahead.'
  },
  flight_deep: {
    id: 'route_flight_deep',
    kind: 'route',
    pt: 'Você fugiu em todas as encruzilhadas, mas o compasso atrás nunca mudou.',
    en: 'You fled at every fork, yet the pace behind you never changed.'
  },
  balanced: {
    id: 'route_balanced',
    kind: 'route',
    pt: 'Entre enfrentar e recuar, o caminho sempre devolve a mesma dúvida.',
    en: 'Between facing it and pulling back, the path always returns the same doubt.'
  }
});

const CHAPTER_INTRUSIVE_MEMORIES = Object.freeze({
  ch1_alley: [
    {
      id: 'mem_ch1_alley_1',
      minProgress: 0.14,
      pt: 'A mochila pesava menos antes de você dobrar a esquina daquele beco.',
      en: 'Your backpack felt lighter before you turned into that alley.'
    },
    {
      id: 'mem_ch1_alley_2',
      minProgress: 0.50,
      pt: 'Os muros parecem altos demais para o bairro onde você cresceu.',
      en: 'The walls feel far too tall for the neighborhood you grew up in.'
    }
  ],
  ch2_to_school: [
    {
      id: 'mem_ch2_school_1',
      minProgress: 0.14,
      pt: 'O sinal da escola já tocou, mas ninguém está atravessando a rua.',
      en: 'The school bell already rang, yet no one is crossing the street.'
    },
    {
      id: 'mem_ch2_school_2',
      minProgress: 0.50,
      pt: 'Você jura que já passou por esta mesma calçada duas vezes hoje.',
      en: 'You could swear you already ran down this exact sidewalk twice today.'
    }
  ],
  ch3_police_escape: [
    {
      id: 'mem_ch3_sirens_1',
      minProgress: 0.14,
      pt: 'As luzes azuis refletem nas janelas vazias como em um sonho antigo.',
      en: 'Blue lights reflect across empty windows like an old dream.'
    },
    {
      id: 'mem_ch3_sirens_2',
      minProgress: 0.50,
      pt: 'Antes da mata, alguém gritou o seu nome — e não era a polícia.',
      en: 'Before the woods, someone called your name—and it was not the police.'
    }
  ],
  act2_1_jacob: [
    {
      id: 'mem_act2_jacob_1',
      minProgress: 0.14,
      pt: 'O gosto metálico do sedativo ainda está no fundo da garganta.',
      en: 'The metallic taste of the sedative still lingers in your throat.'
    },
    {
      id: 'mem_act2_jacob_2',
      minProgress: 0.50,
      pt: 'Cada maca vazia parece guardar o instante em que você acordou cedo demais.',
      en: 'Every empty gurney holds the moment you woke up too soon.'
    }
  ],
  act2_2_frost: [
    {
      id: 'mem_act2_frost_1',
      minProgress: 0.14,
      pt: 'Atrás do vidro fosco, as carteiras continuam exatamente onde ficaram.',
      en: 'Behind the frosted glass, the desks remain right where you left them.'
    },
    {
      id: 'mem_act2_frost_2',
      minProgress: 0.50,
      pt: 'A geada na janela desenha o mesmo corredor da Ala 4B.',
      en: 'The frost on the window traces the same corridor from Ward 4B.'
    }
  ],
  act2_2_shutter: [
    {
      id: 'mem_act2_shutter_1',
      minProgress: 0.14,
      pt: 'A brisa salgada lembra um cais de onde nenhum barco partiu.',
      en: 'The salt breeze recalls a pier from which no boat ever sailed.'
    },
    {
      id: 'mem_act2_shutter_2',
      minProgress: 0.50,
      pt: 'Sob a névoa, você não tem certeza se está fugindo ou chegando à ilha.',
      en: 'Beneath the mist, you cannot tell if you are fleeing the island or arriving.'
    }
  ],
  act2_4_cracks: [
    {
      id: 'mem_act2_cracks_1',
      minProgress: 0.14,
      pt: 'Entre uma rachadura e outra, uma lembrança inteira escorre para fora.',
      en: 'Between one crack and the next, an entire memory slips away.'
    },
    {
      id: 'mem_act2_cracks_2',
      minProgress: 0.50,
      pt: 'O chão parece ceder no mesmo ritmo em que você tenta esquecer.',
      en: 'The floor gives way at the exact pace you try to forget.'
    }
  ],
  act3_1_calling: [
    {
      id: 'mem_act3_calling_1',
      minProgress: 0.16,
      pt: 'Anos se passaram, mas o chamado entre as árvores usa a mesma voz.',
      en: 'Years have passed, yet the call between the trees uses the same voice.'
    },
    {
      id: 'mem_act3_calling_2',
      minProgress: 0.52,
      pt: 'Você deixou a cidade para trás antes mesmo de perceber que estava correndo.',
      en: 'You left the city behind before realizing you were already running.'
    }
  ],
  act3_2_swamp_escape: [
    {
      id: 'mem_act3_swamp_1',
      minProgress: 0.14,
      pt: 'A lama segura seus passos como se o pântano reconhecesse seu peso.',
      en: 'The mud tugs at your heels as though the swamp remembers your weight.'
    },
    {
      id: 'mem_act3_swamp_2',
      minProgress: 0.50,
      pt: 'Lá na frente, os muros do hospício já estavam esperando por você.',
      en: 'Up ahead, the asylum walls were already waiting for you.'
    }
  ],
  act4_1_ward: [
    {
      id: 'mem_act4_ward_1',
      minProgress: 0.14,
      pt: 'O número pintado na porta foi riscado por unhas que pareciam as suas.',
      en: 'The number painted on the door was scratched out by nails like yours.'
    },
    {
      id: 'mem_act4_ward_2',
      minProgress: 0.50,
      pt: 'Você sabe qual lâmpada vai piscar antes mesmo de passar por baixo dela.',
      en: 'You know which bulb will flicker before you even pass beneath it.'
    }
  ],
  act4_2_twisted: [
    {
      id: 'mem_act4_twisted_1',
      minProgress: 0.14,
      pt: 'Os corredores dobram para dentro como páginas arrancadas de um diário.',
      en: 'The corridors fold inward like pages torn from a journal.'
    },
    {
      id: 'mem_act4_twisted_2',
      minProgress: 0.50,
      pt: 'Em algum ponto desta ala, você deixou a versão de si que ainda acreditava escapar.',
      en: 'Somewhere in this ward, you left the part of you that still believed in escape.'
    }
  ],
  act4_3_courtyard: [
    {
      id: 'mem_act4_courtyard_1',
      minProgress: 0.14,
      pt: 'A chuva fria no pátio tem o mesmo som da noite em que trancaram o portão.',
      en: 'The cold courtyard rain sounds just like the night they locked the gate.'
    },
    {
      id: 'mem_act4_courtyard_2',
      minProgress: 0.50,
      pt: 'Mesmo sob o céu aberto, os muros nunca ficam realmente para trás.',
      en: 'Even beneath open sky, the walls never truly stay behind you.'
    }
  ],
  act4_4_shore: [
    {
      id: 'mem_act4_shore_1',
      minProgress: 0.14,
      pt: 'Os estilhaços no chão refletem um farol que não deveria existir aqui.',
      en: 'The glass shards underfoot reflect a lighthouse that should not exist here.'
    },
    {
      id: 'mem_act4_shore_2',
      minProgress: 0.50,
      pt: 'Cada onda na margem devolve um pedaço da história que você tentou enterrar.',
      en: 'Every wave on the shore returns a piece of the story you tried to bury.'
    }
  ],
  act4_finale: [
    {
      id: 'mem_act4_finale_1',
      minProgress: 0.14,
      pt: 'Todas as estradas anteriores foram apenas o ensaio para esta corrida.',
      en: 'Every road before this was only a rehearsal for this run.'
    },
    {
      id: 'mem_act4_finale_2',
      minProgress: 0.58,
      pt: 'Mesmo depois da água fria, a memória do começo continua intacta.',
      en: 'Even beyond the cold water, the memory of the beginning remains intact.'
    }
  ]
});

const RETURN_CHAPTER_MEMORY = Object.freeze({
  id: 'mem_return_dejavu',
  kind: 'return',
  pt: 'Você já atravessou este trecho antes — e ainda assim voltou ao começo.',
  en: 'You have crossed this stretch before—and still returned to the start.'
});

function intrusiveMemoriesSupportsChapter(chapter) {
  return typeof chapter === 'string' && Object.hasOwn(CHAPTER_INTRUSIVE_MEMORIES, chapter);
}

function memoryActForChapter(chapter) {
  if (/^ch[123]_/.test(chapter || '')) return 1;
  const match = /^act([234])_/.exec(chapter || '');
  return match ? Number(match[1]) : null;
}

class IntrusiveMemoryDirector {
  constructor() {
    this.sessionRecent = [];
    this.reset(null, true);
  }

  reset(bookmark = null, clearSession = false) {
    this.chapter = bookmark?.chapter ?? null;
    this.active = null;
    this.activeTime = 0;
    this.activeAge = 0;
    this.seen = new Set(Array.isArray(bookmark?.seen) ? bookmark.seen : []);
    this.shownCount = Number.isInteger(bookmark?.shownCount) && bookmark.shownCount >= 0
      ? bookmark.shownCount
      : 0;
    this.announcedUnlocks = new Set(Array.isArray(bookmark?.announcedUnlocks) ? bookmark.announcedUnlocks : []);
    this.elapsed = Number.isFinite(bookmark?.elapsed) && bookmark.elapsed >= 0 ? bookmark.elapsed : 0;
    this.cooldown = bookmark ? 6 : 0;
    this.criticalGrace = 0;
    this.pendingUnlocks = [];
    if (clearSession) this.sessionRecent = [];
  }

  checkpoint() {
    if (!this.chapter) return null;
    return {
      chapter: this.chapter,
      seen: [...this.seen],
      shownCount: this.shownCount,
      announcedUnlocks: [...this.announcedUnlocks],
      elapsed: this.elapsed
    };
  }

  notifyFragmentCollected(frag, ownedCount, totalCount) {
    if (!frag || !frag.id) return false;
    if (this.announcedUnlocks.has(frag.id)) return false;
    if (this.pendingUnlocks.some(item => item.fragId === frag.id)) return false;
    const total = Number.isInteger(totalCount) && totalCount > 0 ? totalCount : 8;
    const count = Number.isInteger(ownedCount) && ownedCount > 0 ? ownedCount : 1;
    const icon = frag.icon || '✦';
    const unlock = {
      id: `unlock_${frag.id}`,
      fragId: frag.id,
      kind: 'fragment_unlock',
      pt: `${icon} Fragmento ${count}/${total}: "${frag.ptTitle}"`,
      en: `${icon} Fragment ${count}/${total}: "${frag.enTitle}"`
    };
    this.announcedUnlocks.add(frag.id);
    this.pendingUnlocks.push(unlock);
    return true;
  }

  _pickFresh(list) {
    if (!list.length) return null;
    const fresh = list.find(item => !this.sessionRecent.includes(item.id));
    return fresh || list[0];
  }

  _rememberSession(id) {
    const idx = this.sessionRecent.indexOf(id);
    if (idx !== -1) this.sessionRecent.splice(idx, 1);
    this.sessionRecent.push(id);
    while (this.sessionRecent.length > MEMORY_SESSION_RECENT_LIMIT) {
      this.sessionRecent.shift();
    }
  }

  selectCandidate({ chapter, progress, routeMemory, profile, ownedFragments, completedChapters }) {
    const act = memoryActForChapter(chapter);
    const risk = Math.max(0, Number(routeMemory?.risk) || 0);
    const flight = Math.max(0, Number(routeMemory?.flight) || 0);
    const totalChoices = risk + flight;
    const owned = Array.isArray(ownedFragments) ? ownedFragments : [];
    const ownedSet = new Set(owned);
    const completed = Array.isArray(completedChapters) ? completedChapters : [];

    // 1. Route-choice & active stretch profile memories (strictly driven by player choices)
    const routeCandidates = [];
    if (totalChoices > 0) {
      if (profile) {
        const profMem = ROUTE_CHOICE_MEMORIES[`profile_${profile}`];
        if (profMem && !this.seen.has(profMem.id)) routeCandidates.push(profMem);
      }
      if (risk >= 2 && risk > flight && !this.seen.has(ROUTE_CHOICE_MEMORIES.risk_deep.id)) {
        routeCandidates.push(ROUTE_CHOICE_MEMORIES.risk_deep);
      } else if (risk >= 1 && risk > flight && !this.seen.has(ROUTE_CHOICE_MEMORIES.risk_first.id)) {
        routeCandidates.push(ROUTE_CHOICE_MEMORIES.risk_first);
      } else if (flight >= 2 && flight > risk && !this.seen.has(ROUTE_CHOICE_MEMORIES.flight_deep.id)) {
        routeCandidates.push(ROUTE_CHOICE_MEMORIES.flight_deep);
      } else if (flight >= 1 && flight > risk && !this.seen.has(ROUTE_CHOICE_MEMORIES.flight_first.id)) {
        routeCandidates.push(ROUTE_CHOICE_MEMORIES.flight_first);
      } else if (risk >= 1 && flight >= 1 && risk === flight && !this.seen.has(ROUTE_CHOICE_MEMORIES.balanced.id)) {
        routeCandidates.push(ROUTE_CHOICE_MEMORIES.balanced);
      }
    }

    // 2. Save-aware fragment echoes (strictly requires the fragment to exist in save)
    const fragmentCandidates = [];
    const chapterMatches = [];
    const actMatches = [];
    for (const fragId of Object.keys(FRAGMENT_ECHO_MEMORIES)) {
      if (!ownedSet.has(fragId)) continue;
      const entry = FRAGMENT_ECHO_MEMORIES[fragId];
      if (this.seen.has(entry.id)) continue;
      const cue = { id: entry.id, kind: 'fragment', fragId: entry.fragId, pt: entry.pt, en: entry.en };
      if (entry.chapters.includes(chapter)) chapterMatches.push(cue);
      else if (act !== null && entry.acts.includes(act)) actMatches.push(cue);
    }
    if (ownedSet.size >= Object.keys(FRAGMENT_ECHO_MEMORIES).length && progress >= 0.45 &&
        !this.seen.has(FRAGMENT_COMPLETE_MEMORY.id)) {
      chapterMatches.push(FRAGMENT_COMPLETE_MEMORY);
    }
    fragmentCandidates.push(...chapterMatches, ...actMatches);

    // 3. Save-aware return-chapter déjà-vu + chapter-specific intrusive memories
    const narrativeCandidates = [];
    if (completed.includes(chapter) && progress >= 0.25 && !this.seen.has(RETURN_CHAPTER_MEMORY.id)) {
      narrativeCandidates.push(RETURN_CHAPTER_MEMORY);
    }
    const chapterList = CHAPTER_INTRUSIVE_MEMORIES[chapter] || [];
    for (const entry of chapterList) {
      if (progress >= entry.minProgress && !this.seen.has(entry.id)) {
        narrativeCandidates.push({ id: entry.id, kind: 'memory', pt: entry.pt, en: entry.en });
      }
    }

    // Prioritize route-choice feedback once the player makes a fork choice,
    // weave saved fragment echoes early into the run, and balance with chapter flashbacks.
    const routeShown = [...this.seen].some(id => id.startsWith('route_'));
    const fragShown = [...this.seen].some(id => id.startsWith('echo_frag_'));

    if (routeCandidates.length && (!routeShown || profile)) {
      return this._pickFresh(routeCandidates);
    }
    if (fragmentCandidates.length && !fragShown) {
      return this._pickFresh(fragmentCandidates);
    }
    if (routeCandidates.length) {
      return this._pickFresh(routeCandidates);
    }
    if (fragmentCandidates.length) {
      return this._pickFresh(fragmentCandidates);
    }
    if (narrativeCandidates.length) {
      return this._pickFresh(narrativeCandidates);
    }
    return null;
  }

  snapshot(comfort = false, visible = true) {
    const cue = visible ? this.active : null;
    return {
      chapter: this.chapter,
      cue,
      id: cue ? cue.id : null,
      kind: cue ? cue.kind : null,
      shownCount: this.shownCount,
      maxPerRun: MEMORY_MAX_PER_RUN,
      seenCount: this.seen.size,
      pendingUnlocks: this.pendingUnlocks.length,
      cooldown: this.cooldown,
      comfort: !!comfort
    };
  }

  update(dt, {
    chapter = null,
    active = true,
    paused = false,
    distance = 0,
    pathDistance = distance,
    goal = 1,
    dread = 0,
    routeMemory = null,
    profile = null,
    ownedFragments = [],
    completedChapters = [],
    criticalBlocked = false,
    highStress = false,
    comfort = false
  } = {}) {
    if (!intrusiveMemoriesSupportsChapter(chapter)) {
      this.reset(null, false);
      return this.snapshot(comfort, false);
    }
    if (this.chapter !== chapter) {
      this.reset(null, false);
      this.chapter = chapter;
    }
    if (!active || paused) {
      return this.snapshot(comfort, false);
    }

    dt = Math.max(0, Math.min(0.1, Number.isFinite(dt) ? dt : 0));
    pathDistance = Number.isFinite(pathDistance) ? Math.max(0, pathDistance) : 0;
    const progress = goal > 0 ? Math.max(0, Math.min(1, pathDistance / goal)) : 0;
    const minDist = chapter === 'act3_1_calling' ? 220 : 140;

    if (criticalBlocked) {
      this.elapsed += dt;
      this.cooldown = Math.max(0, this.cooldown - dt);
      this.criticalGrace = MEMORY_CRITICAL_GRACE;
      if (this.active) {
        // Re-queue a fragment unlock notice if preempted before the player could read it.
        if (this.active.kind === 'fragment_unlock' && this.activeTime > 1.0) {
          this.pendingUnlocks.unshift(this.active);
        }
        this.active = null;
        this.activeTime = 0;
        this.activeAge = 0;
      }
      return this.snapshot(comfort, false);
    }

    this.elapsed += dt;
    this.cooldown = Math.max(0, this.cooldown - dt);
    this.criticalGrace = Math.max(0, this.criticalGrace - dt);

    if (this.active) {
      this.activeAge += dt;
      this.activeTime = Math.max(0, this.activeTime - dt);
      if (this.activeTime <= 0) {
        this.active = null;
        this.activeAge = 0;
      }
    }

    if (!this.active) {
      // 1. Newly unlocked fragment confirmation (waits for brief clear gap after critical prompts)
      if (this.pendingUnlocks.length > 0 && this.criticalGrace <= MEMORY_CRITICAL_GRACE - MEMORY_UNLOCK_GRACE) {
        const unlock = this.pendingUnlocks.shift();
        this.active = unlock;
        this.activeTime = MEMORY_UNLOCK_DURATION;
        this.activeAge = 0;
        this.cooldown = Math.max(this.cooldown, 8);
      } else if (
        this.shownCount < MEMORY_MAX_PER_RUN &&
        this.elapsed >= MEMORY_INITIAL_DELAY &&
        this.cooldown <= 0 &&
        this.criticalGrace <= 0 &&
        !highStress &&
        dread < 0.90 &&
        pathDistance >= minDist &&
        progress <= 0.88
      ) {
        const candidate = this.selectCandidate({
          chapter,
          progress,
          routeMemory,
          profile,
          ownedFragments,
          completedChapters
        });
        if (candidate) {
          this.seen.add(candidate.id);
          this.shownCount++;
          this._rememberSession(candidate.id);
          this.active = candidate;
          this.activeTime = MEMORY_DISPLAY_DURATION;
          this.activeAge = 0;
          this.cooldown = MEMORY_COOLDOWN;
        }
      }
    }

    return this.snapshot(comfort, true);
  }
}

const intrusiveMemories = new IntrusiveMemoryDirector();

function isCriticalInstructionActive(horrorCue = null) {
  if (typeof state !== 'undefined' && state !== 'play') return true;
  if (typeof paused !== 'undefined' && paused) return true;
  if (horrorCue) return true;
  if (typeof TUT !== 'undefined' && TUT && TUT.activeKey) return true;
  if (typeof frostNotice !== 'undefined' && frostNotice) return true;
  if (typeof finalRun !== 'undefined' && finalRun) {
    if (finalRun.scene) return true;
    const d = typeof dist === 'number' ? dist : 0;
    if (typeof pendingFinalFork === 'function' && pendingFinalFork(d)) return true;
    if (Array.isArray(finalRun.gaps) && finalRun.gaps.some(g => d >= g.d - 48 && d < g.d + 8)) return true;
    if (typeof LAST_ROAD !== 'undefined' && d >= LAST_ROAD.drop - 60) return true;
  }
  if (typeof document === 'undefined' || typeof document.getElementById !== 'function') return false;
  const byId = id => document.getElementById(id);
  const turnHint = byId('turnHint');
  if (turnHint && turnHint.classList?.contains('on')) return true;
  const forkTouch = byId('forkTouchZones');
  if (forkTouch && forkTouch.classList?.contains('on')) return true;
  const tutBanner = byId('tutBanner');
  if (tutBanner && tutBanner.classList?.contains('on')) return true;
  const horrorEl = byId('horrorCue');
  if (horrorEl && !horrorEl.hidden) return true;
  const cutscene = byId('cutscene');
  if (cutscene && cutscene.classList?.contains('on')) return true;
  const menu = byId('ov');
  if (menu && !menu.classList?.contains('off')) return true;
  for (const dlgId of ['gameOverOv', 'pauseOv', 'settingsOv', 'fragmentsOv', 'creditsOv', 'debugOv']) {
    const dlg = byId(dlgId);
    if (dlg && (dlg.open || dlg.classList?.contains('on'))) return true;
  }
  return false;
}

function syncMemoryCue(cue) {
  if (typeof document === 'undefined' || typeof document.getElementById !== 'function') return;
  const el = document.getElementById('memoryCue');
  if (!el) return;
  const pt = typeof getLang === 'function'
    ? getLang() === 'pt-BR'
    : (typeof LANG !== 'undefined' ? LANG === 'pt-BR' : true);
  const content = cue ? (pt ? cue.pt : cue.en) : '';
  if (el.textContent !== content) el.textContent = content;
  if (el.dataset) {
    if (cue && cue.kind) el.dataset.kind = cue.kind;
    else delete el.dataset.kind;
  }
  el.hidden = !content;
}

function resetIntrusiveMemories(bookmark = null, clearSession = false) {
  intrusiveMemories.reset(bookmark, clearSession);
  syncMemoryCue(null);
}

function intrusiveMemoryStats() {
  const comfort = !!(typeof reduceMotion !== 'undefined' && reduceMotion) ||
    !!(typeof reduceFlashes !== 'undefined' && reduceFlashes);
  const visible = (typeof state === 'undefined' || state === 'play') &&
    !(typeof paused !== 'undefined' && paused);
  return intrusiveMemories.snapshot(comfort, visible);
}

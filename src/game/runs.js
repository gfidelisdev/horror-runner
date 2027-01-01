// A seed belongs to a run, never to the browser. Audio, Three UUIDs and
// third-party scripts can continue using Math.random without advancing it.
function freshRunSeed() {
  return Math.floor(Math.random() * 0x100000000);
}

function createRunRandom(seed) {
  // Mulberry32. Fixed salts keep existing sequences stable when adding streams.
  function stream(salt) {
    let x = (seed ^ salt) >>> 0;
    return () => {
      x = (x + 0x6d2b79f5) >>> 0;
      let z = Math.imul(x ^ (x >>> 15), x | 1);
      z ^= z + Math.imul(z ^ (z >>> 7), z | 61);
      return ((z ^ (z >>> 14)) >>> 0) / 0x100000000;
    };
  }
  return {
    route: stream(1), scenery: stream(2), obstacles: stream(3), enemies: stream(4),
    reactions: stream(5), effects: stream(6), events: stream(7), weapon: stream(8),
    director: stream(9), finaleSide: stream(10), finalePose: stream(11)
  };
}

let runRandom = createRunRandom(freshRunSeed());
const rnd = (domain = 'effects') => runRandom[domain]();
let runTrace = null;
const RUN_ACTION_LIMIT = 2048;

function beginRunTrace(seed, offset, checkpoint) {
  runRandom = createRunRandom(seed);
  runTrace = {
    version: 1, level: curCfg().id, seed, offset, checkpoint,
    chapter: activeStoryChapterId, difficulty: difficultyMode,
    actions: [], truncated: false
  };
}

function runPosition() {
  return curSeg ? curSeg.trackStart + segS : dist;
}

// Only record semantic controls from the game's input handlers, never keys,
// pointer coordinates, free text or personal data.
function recordRunAction(action) {
  if (!runTrace || state !== 'play' || paused) return;
  if (runTrace.actions.length >= RUN_ACTION_LIMIT) {
    runTrace.truncated = true;
    return;
  }
  runTrace.actions.push({ action, ms: Math.round(t * 1000), metres: +runPosition().toFixed(2) });
}

function encounterMaxOffset(cfg) {
  return cfg.freeRoam || cfg.freefall || cfg.graphMap ? 0 : Math.max(0, cfg.goal - TL);
}

function encounterChapter(cfg) {
  return ({ward:'act4_1_ward', twisted:'act4_2_twisted', courtyard:'act4_3_courtyard'})[cfg.id] || cfg.id;
}

// Import only the start parameters. Observations and actions are evidence,
// never executable instructions or serialized objects to merge into the game.
function parseEncounter(text, levels, difficulty) {
  if (typeof text !== 'string' || text.length > 262144) throw Error('format');
  const data = JSON.parse(text);
  if (data?.version !== 1) throw Error('version');
  const {level, offset, seed, chapter} = data;
  const cfg = levels.find(c => c.id === level && !c.editorLevel && !c.customMapUrl);
  if (!cfg || typeof level !== 'string' || (chapter !== null && chapter !== encounterChapter(cfg)) ||
      !Number.isInteger(seed) || seed < 0 || seed > 0xffffffff ||
      !Number.isFinite(offset) || offset < 0 || offset > encounterMaxOffset(cfg)) throw Error('parameters');
  if (data.difficulty !== difficulty) throw Error('difficulty');
  return {level, offset, seed, chapter};
}

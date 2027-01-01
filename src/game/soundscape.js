// Called from the simulation, never from a wall-clock timer. No sound decisions
// consume the track generator's random stream or modify gameplay state.
const RUN_SCORES = Object.freeze({
  woods:'wild', ward:'hospital', twisted:'twist', courtyard:'yard',
  ch1_alley:'chalk', ch2_to_school:'home', ch3_police_escape:'pursuit',
  ch3_police_escape_freeroam:'pursuit', act2_0_freefall:'tide',
  act2_1_jacob:'sedation', act2_2_shutter:'glass', act2_2_frost:'glass', act4_4_shore:'twist', act2_3_clouds:'sky',
  act3_1_calling:'calling', act3_2_swamp_escape:'marsh', act4_finale:'finale'
  // cracks.mp3 is staged only. No profile, fetch, or change to its existing mix.
});

function soundScene(cfg, meters, fall) {
  const score = Object.hasOwn(RUN_SCORES,cfg.id) && RUN_SCORES[cfg.id];
  if (!score) return null;
  const biome = resolveBiome(cfg.biome, meters);
  const rain = cfg.rainFrom != null && meters >= cfg.rainFrom;
  const scene = {score, bed:biome, rain, step:'shoe', events:[], wet:0, intensity:0};
  if (cfg.pursuer === 'eldritch') scene.hunter = 'stalker';
  if (cfg.pursuer === 'ward_shadow') scene.hunter = 'skitter';
  switch (biome) {
    case 'alley':
    case 'street':
      scene.bed = 'street';
      scene.events = [score === 'pursuit' ? 'siren' : 'brake'];
      break;
    case 'woods':
    case 'rural':
    case 'swamp':
      scene.step = biome === 'swamp' ? 'mud' : 'leaf';
      if (biome === 'rural') scene.bed = 'woods';
      scene.events = ['owl','branch','howl'];
      if (score === 'calling') scene.hunter = 'howl';
      break;
    case 'ward':
    case 'courtyard':
      if (biome === 'courtyard') scene.bed = 'wind';
      scene.events = ['voice','door','voice'];
      break;
    case 'twisted':
    case 'dream_jacob':
      scene.bed = 'ward';
      scene.events = ['scream','door','skitter'];
      break;
    case 'dream_frost': {
      const sector = frostSector(meters);
      const outside = sector === 'garden' || sector === 'loop';
      scene.bed = outside ? 'wind' : 'ward';
      scene.events = outside ? ['branch'] : sector === 'school' ? ['door','skitter'] : ['voice','door'];
      scene.intensity = sector === 'school' ? .36 : 0;
      if (sector === 'garden') scene.hunter = null;
      break;
    }
    case 'dream_shutter': {
      if (cfg.id === 'act4_4_shore') scene.intensity = .26 + .48 * Math.min(1, meters / cfg.goal);
      const {sector} = dreamProfile(biome, meters, cfg.goal);
      scene.bed = sector === 'infirmary' ? 'ward' : 'sea';
      scene.events = [sector === 'infirmary' ? 'scream' : 'wind'];
      break;
    }
    case 'dream_clouds': {
      const {fracture} = dreamProfile(biome, meters, cfg.goal);
      scene.step = null;
      scene.bed = 'wind';
      scene.intensity = fracture * .72;
      if (fracture > .68) scene.events = ['scream','skitter'];
      break;
    }
    case 'dream_freefall': {
      scene.step = null;
      scene.stage = fall.subPhase;
      switch (scene.stage) {
        case 'fall':
          scene.bed = 'wind';
          scene.drop = 1 - fall.alt / fall.maxAlt;
          break;
        case 'surface_swim':
        case 'surface_vortex':
          scene.bed = 'sea';
          if (scene.stage === 'surface_vortex') {
            scene.calm = fall.orbit?.calm;
            scene.wet = scene.calm ? 0 : fall.maelstromAmt;
            scene.intensity = scene.wet;
          }
          break;
        case 'blackout': return {...scene, silent:true, bed:null};
        case 'bed': scene.bed = 'ward'; break;
        default:
          scene.bed = 'deep';
          scene.events = ['abyss'];
          scene.intensity = scene.stage === 'bite' ? 1 : 1 - fall.air;
      }
      break;
    }
  }
  if(cfg.id==='act4_finale'&&meters>=2328&&meters<4008){
    scene.bed='sea';
    scene.rain=false;
    scene.step=meters<2712?'mud':'shoe';
    scene.events=meters<3360?['wind']:['scream','skitter'];
  }
  return scene;
}

function soundBalance(scene, fear) {
  const threat = Math.min(1, Math.max(0, fear, scene.intensity));
  const tension = Math.max(0,(threat - .32) / .68);
  const sea = scene.bed === 'sea';
  const deep = scene.bed === 'deep';
  const hush = scene.calm || scene.silent;
  return {
    score: hush ? 0 : (scene.score === 'sky' ? .14 : .27) * (1 - .48*tension),
    pressure: hush ? 0 : .245*tension*tension,
    bed: scene.silent ? 0 : sea ? .235 : deep ? .36 : scene.drop != null
      ? .18 + .26*scene.drop : .21 - .095*tension,
    rain: scene.rain ? .115 - .044*tension : 0,
    vortex: scene.wet * .5,
    cutoff: deep ? 820 : sea ? 12500 : 14500*Math.pow(.105,tension),
    tension, threat
  };
}

function wardLines(lang) {
  return lang === 'en-US' ? [
    'enF0','enM1','enB0','enY1','enF2','enM0',
    'enB1','enY0','enF1','enM2','enB2','enY2'
  ] : [
    'ptWindow0','ptM1','ptB0','ptY1','ptWindow1','ptM0',
    'ptB1','ptY0','ptM2','ptB2','ptY2'
  ];
}

class RunSoundscape {
  constructor(ctx, output) {
    this.ctx = ctx;
    this.random = environmentRandom(Date.now());
    this.music = ctx.createGain();
    this.effects = ctx.createGain();
    this.room = ctx.createBiquadFilter();
    this.room.type = 'lowpass';
    this.room.Q.value = -.5;
    this.room.connect(this.effects);
    this.music.connect(output);
    this.effects.connect(output);
    this.buffers = new Map();
    this.loops = new Map();
    this.shots = new Set();
    this.targets = new WeakMap();
    this.previous = {};
    this.stride = -1;
    this.cooldown = 0;
    this.duck = 0;
    this.nextHunter = 0;
  }

  // Only the current scene and a few upcoming cues are retained. A late
  // download can populate its slot but can never schedule playback.
  load(name) {
    const known = this.buffers.get(name);
    if (known) return known.buffer;
    const slot = {buffer:null};
    this.buffers.set(name, slot);
    slot.ready = fetch('assets/audio/' + name + '.mp3')
      .then(r => {
        if (!r.ok) throw Error('HTTP ' + r.status);
        return r.arrayBuffer();
      })
      .then(data => this.ctx.decodeAudioData(data))
      .then(buffer => { slot.buffer = buffer; })
      .catch(error => {
        slot.failed = true;
        console.warn('Audio unavailable:', name, error);
      });
    return null;
  }

  target(param, value, time=.09) {
    const old = this.targets.get(param);
    if (old === value || (value && Math.abs(old-value) < .001)) return;
    this.targets.set(param,value);
    param.setTargetAtTime(value, this.ctx.currentTime, time);
  }

  loop(name, volume, bus) {
    if (!name) return;
    const buffer = this.load(name);
    if (!buffer) return;
    let track = this.loops.get(name);
    if (!track) {
      const source = this.ctx.createBufferSource(), amp = this.ctx.createGain();
      source.loop = true;
      source.buffer = buffer;
      amp.gain.value = 0;
      source.connect(amp);
      amp.connect(bus);
      source.onended = () => { source.disconnect(); amp.disconnect(); };
      source.start();
      track = {source, amp};
      this.loops.set(name,track);
    }
    this.target(track.amp.gain,volume,volume ? .32 : .085);
  }

  retire(name, time) {
    const {source,amp} = this.loops.get(name);
    this.target(amp.gain,0,time);
    source.stop(this.ctx.currentTime + time*6);
    this.loops.delete(name);
  }

  stopShots() {
    for (const source of this.shots) source.stop();
    this.shots.clear();
  }

  stop() {
    for (const name of this.loops.keys()) this.retire(name,.018);
    this.stopShots();
    this.buffers.clear();
    this.scene = null;
    this.nextHunter = 0;
    this.key = null;
    this.duck = 0;
    this.cooldown = 0;
    this.stride = -1;
  }

  shot(name, volume, pan=0, rate=1) {
    if (!this.scene || this.sleeping || this.shots.size >= 7) return false;
    const buffer = this.load(name);
    if (!buffer) return false;
    const source = this.ctx.createBufferSource(), amp = this.ctx.createGain();
    const panner = this.ctx.createStereoPanner?.();
    source.buffer = buffer;
    source.playbackRate.value = rate;
    amp.gain.value = volume;
    source.connect(amp);
    if (panner) {
      panner.pan.value = pan;
      amp.connect(panner);
      panner.connect(this.effects);
    } else amp.connect(this.effects);
    source.onended = () => {
      this.shots.delete(source);
      source.disconnect(); amp.disconnect(); panner?.disconnect();
    };
    this.shots.add(source);
    source.start();
    return true;
  }

  variation(kind, volume, pan) {
    const i = ((this.previous[kind] ?? 0) + 1 + Math.floor(this.random()*2)) % 3;
    this.previous[kind] = i;
    this.shot(kind+i, volume, pan, .95 + .1*this.random());
  }

  enter(scene, lang) {
    const old = this.scene;
    this.scene = scene;
    this.lines = wardLines(lang);
    if (!old || old.bed !== scene.bed || lang !== this.language ||
        old.events.join() !== scene.events.join()) {
      this.eventIndex = 0;
      this.lineIndex = Math.floor(this.random()*this.lines.length);
      this.untilEvent = 3 + this.random()*2;
      this.stopShots();
    }
    this.language = lang;
    const keep = new Set([scene.score,scene.bed,'pressure']);
    if (scene.rain) keep.add('rain');
    if (scene.hunter) keep.add(scene.hunter);
    if (scene.stage) {
      if (['fall','sink','ice'].includes(scene.stage)) keep.add('plunge');
      if (scene.stage === 'bite') { keep.add('bite'); keep.add('plunge'); }
      if (scene.bed === 'sea' || scene.bed === 'deep') {
        keep.add('stroke0'); keep.add('stroke1'); keep.add('stroke2');
      }
      if (scene.bed === 'sea') { keep.add('vortex'); keep.add('bite'); keep.add('plunge'); }
    }
    if (scene.step) for (let i=0;i<3;i++) keep.add(scene.step+i);
    for (const event of scene.events) {
      if (event === 'voice') this.lines.forEach(line => keep.add(line));
      else keep.add(event);
    }
    for (const name of this.buffers.keys()) {
      if (!keep.has(name)) this.buffers.delete(name);
    }
    for (const name of keep) if (name) this.load(name);
    for (const name of this.loops.keys()) {
      if (!keep.has(name) || scene.silent) this.retire(name,scene.stage ? .08 : .42);
    }
    if (scene.stage === 'sink' && old?.stage !== 'sink') this.shot('plunge',.57);
    if (scene.stage === 'bite' && old?.stage !== 'bite') this.shot('plunge',.37,0,.9);
    if (scene.stage === 'surface_swim' && old?.bed === 'deep') this.shot('stroke0',.42,0,.74);
  }

  event(scene, balance) {
    const kind = scene.events[this.eventIndex % scene.events.length];
    const pan = (this.eventIndex%2 ? 1 : -1)*(.34 + this.random()*.49);
    const voice = kind === 'voice';
    const name = voice ? this.lines[this.lineIndex % this.lines.length] : kind;
    const distant = scene.score === 'yard' || scene.score === 'glass';
    const level = voice ? .37 : kind === 'scream' ? .16 : kind === 'owl' ? .20 : .14;
    const rate = voice ? 1 : .88 + this.random()*.2;
    if (kind === 'howl' || kind === 'skitter') this.nextHunter = 14;
    if (!this.shot(name,level*(distant ? .64 : 1)*(.82 + .42*balance.threat),pan,rate)
        && !this.buffers.get(name)?.failed) {
      this.untilEvent = .5;
      return;
    }
    if (voice) { this.lineIndex++; this.duck = this.buffers.get(name)?.buffer?.duration || 5; }
    this.eventIndex++;
    this.untilEvent = 14 + this.random()*9 - balance.tension*5;
  }

  update(dt, scene, params) {
    if (this.epoch !== params.epoch || !scene) {
      if (this.scene) this.stop();
      this.epoch = params.epoch;
      if (!scene) return;
    }
    this.sleeping = params.quiet || !params.effects;
    this.target(this.effects.gain,this.sleeping ? 0 : params.effects,.016);
    this.target(this.music.gain,params.quiet ? 0 : params.music,.016);
    if (this.sleeping && this.shots.size) this.stopShots();
    if (params.quiet) return;
    const key = [scene.score,scene.bed,scene.stage,scene.rain,scene.events[0],params.lang].join('/');
    if (key !== this.key) {
      this.key = key;
      this.enter(scene,params.lang);
    }
    this.scene = scene;
    if (scene.silent) return;
    const mix = soundBalance(scene,params.fear);
    this.duck = Math.max(0,this.duck-dt);
    const duck = this.duck > 0 ? .56 : 1;
    this.target(this.room.frequency,mix.cutoff,.38);
    // Dip the room and score with the director's envelope. No changes to
    // the pressure layer, warning shots, footsteps or existing voice clips.
    const room=1-(params.hush || 0);
    this.loop(scene.score,mix.score*duck*room,this.music);
    this.loop('pressure',mix.pressure*duck,this.music);
    this.loop(scene.bed,mix.bed*room,this.room);
    if (scene.rain) this.loop('rain',mix.rain*room,this.room);
    if (scene.stage === 'surface_vortex') this.loop('vortex',mix.vortex,this.room);
    if (this.sleeping) return;
    this.nextHunter = Math.max(0,this.nextHunter-dt);
    if (scene.hunter && mix.threat >= .7 && !this.nextHunter && !this.duck && this.untilEvent > 4) {
      // Keep the warnings legible. The closer the pursuer, the less
      // lateral the sound and the shorter the recovery between calls.
      const pan = (this.random()<.5 ? -1 : 1)*(1-mix.threat);
      if (this.shot(scene.hunter,.12 + .19*mix.tension,pan,.86 + this.random()*.18)) {
        this.nextHunter = 20 - mix.tension*10 + this.random()*5;
      } else this.nextHunter = .5;
    }
    this.untilEvent -= dt;
    if (params.deferAmbient) this.untilEvent=Math.max(2,this.untilEvent);
    else if (scene.events.length && this.untilEvent <= 0) this.event(scene,mix);

    // Sample at the troughs of the same leg cycle used by the camera.
    this.cooldown = Math.max(0,this.cooldown-dt);
    const step = Math.floor(params.phase/Math.PI);
    if (scene.step && params.grounded && step !== this.stride && !this.cooldown) {
      this.variation(scene.step,params.crouching ? .07 : .126,step%2 ? .16 : -.16);
      this.cooldown = .14;
    }
    this.stride = step;
  }
}

let runSound = null;
function updateRunSound(dt) {
  if (!AC || !AC.decodeAudioData || typeof fetch !== 'function') return;
  const cfg = curCfg();
  let scene = state === 'play' && soundScene(cfg,dist,cfg.freefall ? FF : null);
  if(state==='final_scene'){
    const {age,kind}=finalRun.scene,fall=kind==='descent';
    const phase=fall?finalDescentStage(age):'';
    const stage=phase==='fall'?(age<3?'fall':'surface_vortex'):phase==='sink'?'sink':
      phase==='swim'||phase==='wave'?'surface_swim':'';
    const bed=fall?(phase==='bridge'?'wind':stage==='fall'?'wind':phase==='sink'?'deep':'sea'):kind==='capture'?'ward':'deep';
    scene={score:'finale',bed,stage,drop:stage==='fall'?age/3:null,
      events:[],intensity:fall?(phase==='swim'?.55:phase==='recover'||phase==='escape'?.48:.9):.9,
      wet:stage==='surface_vortex'?1-finalSmooth(3.21,4.92,age):0};
  }
  if (state === 'ending_bed' && cfg.id === 'act4_finale') {
    scene = {score:'hospital',bed:'ward',stage:'ice',events:[],intensity:0,wet:0};
  }
  if (!scene && !runSound?.scene) return;
  if (!runSound) runSound = new RunSoundscape(AC,_audioOut());
  const director=state==='play' ? horrorDirector : null;
  runSound.update(dt,scene,{
    hush:director?.hush, deferAmbient:director?.deferAmbient,
    epoch:runEpoch, lang:LANG, fear:dread, quiet:muted || paused,
    music:musicVol, effects:sfxVol, phase, grounded:py < .01 && speed > .5, crouching
  });
  // Retain the original drone for uncovered scenarios and on a missing score.
  if (drone && !cfg.flight) {
    const fallback = !scene || runSound.buffers.get(scene.score)?.failed;
    const gain = fallback && !muted ? _musicGain(paused ? .018 : .05) : 0;
    if (runSound.droneLevel !== gain || (gain === 0 && drone.gain.value > .002)) {
      drone.gain.setTargetAtTime(gain,AC.currentTime,.08);
      runSound.droneLevel = gain;
    }
  }
}

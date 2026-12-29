// Procedural Web Audio API drone, heartbeat & horror warning synthesis
let AC, drone, _masterComp = null, _pursuerAudio = null;

function _audioOut() {
  if (!AC) return null;
  if (!_masterComp && typeof AC.createDynamicsCompressor === 'function') {
    _masterComp = AC.createDynamicsCompressor();
    _masterComp.threshold.value = -12;
    _masterComp.knee.value = 18;
    _masterComp.ratio.value = 6;
    _masterComp.attack.value = 0.005;
    _masterComp.release.value = 0.15;
    _masterComp.connect(AC.destination);
  }
  return _masterComp || AC.destination;
}

function _sfxGain(base) {
  const sv = typeof sfxVol === 'number' ? sfxVol : 1.0;
  return Math.max(0.0005, Math.min(0.65, base * sv));
}

function _musicGain(base) {
  const mv = typeof musicVol === 'number' ? musicVol : 1.0;
  return Math.max(0, Math.min(0.4, base * mv));
}

function audio() {
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    if (AC.state === 'suspended') AC.resume();
    const out = _audioOut();
    if (!drone) {
      const f = AC.createBiquadFilter();
      const g = AC.createGain();
      f.type = 'lowpass';
      f.frequency.value = 160;
      g.gain.value = muted ? 0 : _musicGain(.05);
      f.connect(g);
      g.connect(out);
      for (const hz of [41, 43.2]) {
        const o = AC.createOscillator();
        o.type = 'sawtooth';
        o.frequency.value = hz;
        o.connect(f);
        o.start();
      }
      drone = g;
    }
    if (!_pursuerAudio) {
      // Continuous low raspy breath/whisper layer scaling with pursuer proximity / Dread
      const bufLen = AC.sampleRate * 2;
      const nBuf = AC.createBuffer(1, bufLen, AC.sampleRate);
      const ch = nBuf.getChannelData(0);
      for (let i = 0; i < bufLen; i++) ch[i] = Math.random() * 2 - 1;
      const src = AC.createBufferSource();
      src.buffer = nBuf;
      src.loop = true;
      const flt = AC.createBiquadFilter();
      flt.type = 'bandpass';
      flt.frequency.value = 260;
      flt.Q.value = 2.6;
      const g = AC.createGain();
      g.gain.value = 0;
      src.connect(flt);
      flt.connect(g);
      g.connect(out);
      src.start();
      _pursuerAudio = { flt, g };
    }
  } catch (e) {}
}

function updatePursuerAudio(dreadLevel, active, presentationGain=1) {
  if (!AC || !_pursuerAudio) return;
  const now = AC.currentTime;
  const prox = active && !muted ? Math.max(0, Math.min(1, (dreadLevel - 0.30) / 0.70)) : 0;
  const pulse = 0.78 + Math.sin(now * (2.6 + prox * 4.2)) * 0.22;
  const targetGain = prox > 0.01 ? _sfxGain((0.012 + prox * prox * 0.095) * pulse * Math.max(.85,Math.min(1.12,presentationGain))) : 0;
  const targetFreq = 190 + prox * 420;
  try {
    _pursuerAudio.g.gain.setTargetAtTime(targetGain, now, 0.12);
    _pursuerAudio.flt.frequency.setTargetAtTime(targetFreq, now, 0.14);
  } catch (e) {}
}

function playForkAppearSfx() {
  if (!AC || muted) return;
  try {
    const n = AC.currentTime;
    const o = AC.createOscillator();
    const g = AC.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(310, n);
    o.frequency.exponentialRampToValueAtTime(420, n + 0.14);
    g.gain.setValueAtTime(0.001, n);
    g.gain.linearRampToValueAtTime(_sfxGain(0.055), n + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0005, n + 0.22);
    o.connect(g);
    g.connect(_audioOut());
    o.start(n);
    o.stop(n + 0.24);
  } catch (e) {}
}

function playForkConfirmSfx(isRisk) {
  if (!AC || muted) return;
  try {
    const n = AC.currentTime;
    const o = AC.createOscillator();
    const g = AC.createGain();
    o.type = isRisk ? 'triangle' : 'sine';
    o.frequency.setValueAtTime(isRisk ? 195 : 440, n);
    o.frequency.exponentialRampToValueAtTime(isRisk ? 128 : 560, n + 0.16);
    g.gain.setValueAtTime(0.001, n);
    g.gain.linearRampToValueAtTime(_sfxGain(0.075), n + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0005, n + 0.20);
    o.connect(g);
    g.connect(_audioOut());
    o.start(n);
    o.stop(n + 0.22);
  } catch (e) {}
}

function playCherubReliefSfx() {
  if (!AC || muted) return;
  try {
    const n = AC.currentTime;
    [523.25, 659.25, 783.99].forEach((hz, idx) => {
      const o = AC.createOscillator();
      const g = AC.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(hz, n + idx * 0.045);
      g.gain.setValueAtTime(0.001, n + idx * 0.045);
      g.gain.linearRampToValueAtTime(_sfxGain(0.055), n + idx * 0.045 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0005, n + idx * 0.045 + 0.36);
      o.connect(g);
      g.connect(_audioOut());
      o.start(n + idx * 0.045);
      o.stop(n + idx * 0.045 + 0.38);
    });
  } catch (e) {}
}

function playBullyTauntSfx() {
  if (!AC || muted) return;
  try {
    const n = AC.currentTime;
    // Brief mocking 3-syllable vocal-formant burst before a bully lunges
    [290, 255, 220].forEach((hz, i) => {
      const t0 = n + i * 0.085;
      const o = AC.createOscillator();
      const f = AC.createBiquadFilter();
      const g = AC.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(hz, t0);
      o.frequency.exponentialRampToValueAtTime(hz * 0.82, t0 + 0.07);
      f.type = 'bandpass';
      f.frequency.value = 920;
      f.Q.value = 3.2;
      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime(_sfxGain(0.065), t0 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0005, t0 + 0.075);
      o.connect(f);
      f.connect(g);
      g.connect(_audioOut());
      o.start(t0);
      o.stop(t0 + 0.085);
    });
  } catch (e) {}
}

function thump(v) {
  if (!AC || muted) return;
  const n = AC.currentTime;
  const o = AC.createOscillator();
  const g = AC.createGain();
  o.frequency.setValueAtTime(70, n);
  o.frequency.exponentialRampToValueAtTime(35, n + .18);
  g.gain.setValueAtTime(_sfxGain(v), n);
  g.gain.exponentialRampToValueAtTime(.001, n + .25);
  o.connect(g);
  g.connect(_audioOut());
  o.start();
  o.stop(n + .3);
}

function playGunshot() {
  if (!AC || muted) return;
  try {
    const n = AC.currentTime;
    const len = Math.floor(AC.sampleRate * 0.22);
    const buf = AC.createBuffer(1, len, AC.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (AC.sampleRate * 0.042));
    }
    const src = AC.createBufferSource();
    src.buffer = buf;
    const flt = AC.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.setValueAtTime(1100, n);
    flt.frequency.exponentialRampToValueAtTime(240, n + 0.18);
    flt.Q.value = 0.8;
    const g = AC.createGain();
    g.gain.setValueAtTime(0.42, n);
    g.gain.exponentialRampToValueAtTime(0.001, n + 0.2);
    src.connect(flt);
    flt.connect(g);
    g.connect(AC.destination);
    src.start(n);
    thump(0.32);
  } catch (e) {}
}

function playStaticBurst(dur = 0.2, vol = 0.08) {
  if (!AC || muted) return;
  try {
    const n = AC.currentTime;
    const len = Math.max(1, Math.floor(AC.sampleRate * dur));
    const buf = AC.createBuffer(1, len, AC.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      // Muffled analog VHS tape hiss & tracking crackle
      const gate = Math.sin(i * 0.025) > -0.55 ? 0.65 : 0.12;
      const crackle = Math.random() > 0.992 ? 1.4 : 0.55;
      d[i] = (Math.random() * 2 - 1) * gate * crackle;
    }
    const src = AC.createBufferSource();
    src.buffer = buf;
    const flt = AC.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.value = 1150;
    flt.Q.value = 1.1;
    const g = AC.createGain();
    g.gain.setValueAtTime(vol, n);
    g.gain.exponentialRampToValueAtTime(0.002, n + dur);
    src.connect(flt);
    flt.connect(g);
    g.connect(AC.destination);
    src.start(n);
  } catch (e) {}
}

function playPoliceSiren(dur = 2.4, vol = 0.09, muffled = true) {
  if (!AC || muted) return;
  try {
    const n = AC.currentTime;
    const o = AC.createOscillator();
    o.type = 'triangle';
    // Classic police wail sweep (540 Hz -> 1120 Hz -> 560 Hz)
    o.frequency.setValueAtTime(540, n);
    o.frequency.linearRampToValueAtTime(1120, n + dur * 0.48);
    o.frequency.linearRampToValueAtTime(560, n + dur);
    const flt = AC.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.value = muffled ? 950 : 2400;
    const g = AC.createGain();
    g.gain.setValueAtTime(0.001, n);
    g.gain.linearRampToValueAtTime(vol, n + 0.25);
    g.gain.setValueAtTime(vol, n + dur * 0.78);
    g.gain.exponentialRampToValueAtTime(0.001, n + dur);
    o.connect(flt);
    flt.connect(g);
    g.connect(AC.destination);
    o.start(n);
    o.stop(n + dur + 0.05);
  } catch (e) {}
}


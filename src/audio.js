// Procedural Web Audio API drone & heartbeat synthesis
let AC, drone;

function audio() {
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    if (AC.state === 'suspended') AC.resume();
    if (!drone) {
      const f = AC.createBiquadFilter();
      const g = AC.createGain();
      f.type = 'lowpass';
      f.frequency.value = 160;
      g.gain.value = muted ? 0 : .05;
      f.connect(g);
      g.connect(AC.destination);
      for (const hz of [41, 43.2]) {
        const o = AC.createOscillator();
        o.type = 'sawtooth';
        o.frequency.value = hz;
        o.connect(f);
        o.start();
      }
      drone = g;
    }
  } catch (e) {}
}

function thump(v) {
  if (!AC || muted) return;
  const n = AC.currentTime;
  const o = AC.createOscillator();
  const g = AC.createGain();
  o.frequency.setValueAtTime(70, n);
  o.frequency.exponentialRampToValueAtTime(35, n + .18);
  g.gain.setValueAtTime(v, n);
  g.gain.exponentialRampToValueAtTime(.001, n + .25);
  o.connect(g);
  g.connect(AC.destination);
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

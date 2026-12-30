// Act II.0 — Free Fall -> Ocean Maelstrom -> Underwater Memories -> Leg Bite -> First-Person Bed & Syringe Cutscene

// Named constants for Free Fall inversion (Act II.0; impacts are non-lethal)
const FF_INVERT_CONFIG = {
  INVERT_DURATION: 2.2,    // seconds controls stay inverted after hitting debris
  RECOVERY_FADE_SEC: 0.75  // final recovery cue window before controls normalize
};

const FF = {
  active: false,
  subPhase: 'fall', // 'fall' | 'sink' | 'swim' | 'bite' | 'blackout' | 'bed'
  subT: 0,
  alt: 2400,
  maxAlt: 2400,
  fallSpeed: 58,
  px: 0,
  pz: 0,
  vx: 0,
  vz: 0,
  bankX: 0,
  bankZ: 0,
  limbLagX: 0,
  limbLagZ: 0,
  // Tumble / spin state on collision
  tumblePitch: 0,
  tumbleRoll: 0,
  tumbleYaw: 0,
  tumbleVP: 0,
  tumbleVR: 0,
  tumbleVY: 0,
  tumbleRecoverT: 0,
  hitCount: 0,
  invertT: 0,
  nearMissCount: 0,
  nearMissCueT: 0,
  // Ancient One silhouette in front of the sun
  sunEntityShown: false,
  sunEntityT: 0,
  // Maelstrom -> Ancient One vortex flash
  vortexFlashDone: false,
  vortexFlashT: 0,
  // Obstacles & spawning
  obs: [],
  spawnTimer: 0.7,
  // Underwater
  uwY: 0,
  uwVy: 0,
  uwX: 0,
  uwZ: 0,
  air: 1.0,
  swimKickT: 0,
  uwPitch: 0,
  uwCamY: -10,
  uwPlayerLight: null,
  uwTrailBubbles: null,
  uwTrailPos: null,
  uwTrailVel: [],
  uwTrailIdx: 0,
  // Bed cutscene
  bedInjected: false,
  // Ocean & Maelstrom shader state
  maelstromAmt: 0,
  vortexCenterX: 0,
  vortexCenterZ: 0,
  surfSwimYaw: 0,
  islandX: 0,
  islandZ: -310,
  // Scene groups
  root: null,
  fallGroup: null,
  oceanGroup: null,
  oceanMat: null,
  oceanMesh: null,
  islandGroup: null,
  surfSpray: null,
  surfSprayPos: null,
  sunGroup: null,
  sunMat: null,
  sunEntity: null,
  clouds: [],
  windLines: null,
  windPos: null,
  uwGroup: null,
  uwSurfMat: null,
  uwShafts: [],
  uwMemItems: [],
  uwBubbles: null,
  uwBubblePos: null,
  uwBigBubbles: null,
  uwBigBubblePos: null,
  uwBiteGroup: null,
  uwBiteHead: null,
  uwBiteTent: null,
  uwLegsGroup: null,
  bedScene: null,
  bedPatient: null,
  bedPatFallback: null,
  bedBoyGlb: null,
  bedBoyBones: null,
  bedPatHead: null,
  bedPatTorso: null,
  bedDoc: null,
  bedDocArm: null,
  bedNurse: null,
  bedNurseArm: null,
  bedSyringe: null,
  bedPlunger: null,
  bedFluid: null,
  bedLights: [],
  // Articulated falling boy (uses mc_boy GLB from Acts I-III, with procedural fallback only while loading)
  fallBody: null,
  fallFallback: null,
  boyGlb: null,
  boyBones: null,
  fallArmL: null,
  fallArmR: null,
  fallLegL: null,
  fallLegR: null,
  // Procedural wind noise node
  windGain: null,
  windFilter: null,
  prevFP: false
};

// --- Procedural Audio Helpers for Freefall / Underwater ---
function ensureFFWindAudio() {
  if (!AC || FF.windGain) return;
  try {
    const len = AC.sampleRate * 2;
    const buf = AC.createBuffer(1, len, AC.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = AC.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const flt = AC.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.value = 520;
    flt.Q.value = 0.9;
    const g = AC.createGain();
    g.gain.value = 0;
    src.connect(flt);
    flt.connect(g);
    g.connect(AC.destination);
    src.start();
    FF.windFilter = flt;
    FF.windGain = g;
  } catch (e) {}
}

function setFFWind(gain, freq = 520) {
  if (!FF.windGain || !AC) return;
  const volScale = typeof sfxVol === 'number' ? sfxVol : 1.0;
  const g = muted ? 0 : gain * volScale;
  FF.windGain.gain.setTargetAtTime(g, AC.currentTime, 0.08);
  if (FF.windFilter) FF.windFilter.frequency.setTargetAtTime(freq, AC.currentTime, 0.08);
}

function playFFNearMissWhoosh() {
  if (!AC || muted) return;
  try {
    const n = AC.currentTime;
    const vol = 0.24 * (typeof sfxVol === 'number' ? sfxVol : 1.0);
    const len = Math.floor(AC.sampleRate * 0.28);
    const buf = AC.createBuffer(1, len, AC.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const env = Math.sin((i / len) * Math.PI);
      d[i] = (Math.random() * 2 - 1) * env;
    }
    const src = AC.createBufferSource();
    src.buffer = buf;
    const flt = AC.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.setValueAtTime(520, n);
    flt.frequency.exponentialRampToValueAtTime(140, n + 0.26);
    flt.Q.value = 1.6;
    const g = AC.createGain();
    g.gain.setValueAtTime(Math.max(0.001, vol), n);
    g.gain.exponentialRampToValueAtTime(0.001, n + 0.27);
    src.connect(flt);
    flt.connect(g);
    g.connect(AC.destination);
    src.start(n);
  } catch (e) {}
}

function playFFInvertImpact() {
  if (!AC || muted) return;
  try {
    const n = AC.currentTime;
    const vol = 0.34 * (typeof sfxVol === 'number' ? sfxVol : 1.0);
    const osc = AC.createOscillator();
    const flt = AC.createBiquadFilter();
    const g = AC.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(135, n);
    osc.frequency.exponentialRampToValueAtTime(42, n + 0.36);
    flt.type = 'lowpass';
    flt.frequency.setValueAtTime(340, n);
    flt.frequency.exponentialRampToValueAtTime(110, n + 0.36);
    g.gain.setValueAtTime(Math.max(0.001, vol), n);
    g.gain.exponentialRampToValueAtTime(0.001, n + 0.38);
    osc.connect(flt);
    flt.connect(g);
    g.connect(AC.destination);
    osc.start(n);
    osc.stop(n + 0.4);
  } catch (e) {}
}

function playFFSplash() {
  if (!AC || muted) return;
  try {
    const n = AC.currentTime;
    const len = Math.floor(AC.sampleRate * 0.9);
    const buf = AC.createBuffer(1, len, AC.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (AC.sampleRate * 0.28));
    const src = AC.createBufferSource();
    src.buffer = buf;
    const flt = AC.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.setValueAtTime(1400, n);
    flt.frequency.exponentialRampToValueAtTime(180, n + 0.75);
    const g = AC.createGain();
    g.gain.setValueAtTime(0.45, n);
    g.gain.exponentialRampToValueAtTime(0.001, n + 0.85);
    src.connect(flt);
    flt.connect(g);
    g.connect(AC.destination);
    src.start(n);
    thump(0.85);
  } catch (e) {}
}

// --- Procedural 3D Builders for Memory Objects ---
const _ffWoodMat = new THREE.MeshStandardMaterial({ color: 0x7c5534, roughness: 0.85, flatShading: true });
const _ffLockerMat = new THREE.MeshStandardMaterial({ color: 0x5c6d7a, roughness: 0.55, metalness: 0.35, flatShading: true });
const _ffMetalMat = new THREE.MeshStandardMaterial({ color: 0x454c52, roughness: 0.5, metalness: 0.5, flatShading: true });
const _ffFenceMat = new THREE.MeshStandardMaterial({ color: 0x6c7276, roughness: 0.7, metalness: 0.3, flatShading: true });

function buildFFSchoolChair() {
  const g = new THREE.Group();
  // Seat
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.1, 0.85), _ffWoodMat);
  seat.position.set(0, 0, 0);
  // Backrest
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.65, 0.09), _ffWoodMat);
  back.position.set(0, 0.55, -0.38);
  // Metal frame legs
  for (const sx of [-0.38, 0.38]) {
    for (const sz of [-0.36, 0.36]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.82, 5), _ffMetalMat);
      leg.position.set(sx, -0.42, sz);
      g.add(leg);
    }
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.65, 5), _ffMetalMat);
    post.position.set(sx, 0.32, -0.38);
    g.add(post);
  }
  // Attached school desk tablet arm
  const desk = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.09, 0.72), _ffWoodMat);
  desk.position.set(0.28, 0.42, 0.38);
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.52, 5), _ffMetalMat);
  arm.position.set(0.38, 0.18, 0.32);
  g.add(seat, back, desk, arm);
  g.scale.setScalar(1.35);
  return g;
}

function buildFFSchoolLocker() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.05, 2.75, 0.88), _ffLockerMat);
  g.add(body);
  // Slightly ajar locker door
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.96, 2.6, 0.07), _ffLockerMat);
  door.position.set(0.06, 0, 0.47);
  door.rotation.y = 0.22;
  g.add(door);
  // Dark louver vents
  for (let i = 0; i < 4; i++) {
    const vent = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.06, 0.09), mBlack);
    vent.position.set(0.04, 0.95 - i * 0.14, 0.49);
    vent.rotation.y = 0.22;
    g.add(vent);
  }
  // Handle
  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.24, 0.1), _ffMetalMat);
  handle.position.set(-0.34, 0.1, 0.52);
  g.add(handle);
  g.scale.setScalar(1.18);
  return g;
}

function buildFFStreetFence() {
  const g = new THREE.Group();
  const w = 3.2, h = 1.65;
  for (const sx of [-w / 2, 0, w / 2]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, h + 0.25, 6), _ffFenceMat);
    post.position.set(sx, 0, 0);
    g.add(post);
  }
  for (const sy of [-0.55, 0, 0.55]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(w + 0.1, 0.09, 0.08), _ffFenceMat);
    rail.position.set(0, sy, 0);
    g.add(rail);
  }
  for (let bx = -w / 2 + 0.28; bx < w / 2; bx += 0.34) {
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, h, 4), _ffMetalMat);
    bar.position.set(bx, 0, 0);
    g.add(bar);
  }
  return g;
}

function buildFFWeapon() {
  const g = new THREE.Group();
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.34, 0.2), _ffWoodMat);
  grip.position.set(0, -0.14, 0.1);
  grip.rotation.x = 0.24;
  const slide = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.15, 0.72), _ffMetalMat);
  slide.position.set(0, 0.08, -0.16);
  const trigger = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.018, 5, 10), _ffMetalMat);
  trigger.position.set(0, -0.04, -0.05);
  trigger.rotation.y = Math.PI / 2;
  g.add(grip, slide, trigger);
  g.scale.setScalar(2.4);
  return g;
}

function buildFFCityChunk() {
  const g = new THREE.Group();
  const brickMat = typeof mBrickWall !== 'undefined' ? mBrickWall : mBrick;
  const wall = new THREE.Mesh(new THREE.BoxGeometry(3.8, 3.2, 2.2), brickMat);
  g.add(wall);
  for (const wx of [-0.95, 0.95]) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.0, 0.12), mBlack);
    win.position.set(wx, 0.25, 1.12);
    g.add(win);
  }
  const slab = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.35, 2.8), mStone);
  slab.position.y = -1.6;
  g.add(slab);
  return g;
}

function buildFFFallBody() {
  // Articulated falling boy (belly-down, semi-open flailing arms trying uselessly to slow the fall)
  const g = new THREE.Group();
  const shirtMat = new THREE.MeshStandardMaterial({ color: 0x3b536e, roughness: 0.85, flatShading: true });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x222832, roughness: 0.9, flatShading: true });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xd8c2a8, roughness: 0.85, flatShading: true });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x241c18, roughness: 0.9, flatShading: true });

  // Torso oriented horizontally along Z (head at -Z, legs at +Z, belly facing -Y)
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.28, 0.82), shirtMat);
  g.add(torso);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), skinMat);
  head.position.set(0, 0.04, -0.58);
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.23, 8, 6), hairMat);
  hair.position.set(0, 0.1, -0.56);
  hair.scale.set(1.0, 0.85, 1.05);
  g.add(head, hair);

  // Semi-open arms (abducted outward + slightly up against wind)
  const mkArm = sx => {
    const piv = new THREE.Group();
    piv.position.set(sx * 0.32, 0.04, -0.26);
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.13, 0.14), shirtMat);
    upper.position.set(sx * 0.22, 0, -0.05);
    const fore = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.11, 0.12), skinMat);
    fore.position.set(sx * 0.58, 0.06, -0.18);
    fore.rotation.y = sx * -0.45;
    fore.rotation.z = sx * 0.22;
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.06, 0.16), skinMat);
    hand.position.set(sx * 0.78, 0.11, -0.28);
    piv.add(upper, fore, hand);
    g.add(piv);
    return piv;
  };
  FF.fallArmL = mkArm(-1);
  FF.fallArmR = mkArm(1);

  const mkLeg = sx => {
    const piv = new THREE.Group();
    piv.position.set(sx * 0.16, 0, 0.42);
    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.56), pantsMat);
    thigh.position.set(0, 0.04, 0.26);
    const shin = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.15, 0.52), pantsMat);
    shin.position.set(0, 0.14, 0.72);
    shin.rotation.x = 0.28;
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.24), mBlack);
    shoe.position.set(0, 0.22, 0.98);
    piv.add(thigh, shin, shoe);
    g.add(piv);
    return piv;
  };
  FF.fallLegL = mkLeg(-1);
  FF.fallLegR = mkLeg(1);

  return g;
}

// --- Build Persistent Freefall Scene Hierarchy (once, lazily) ---
function buildFFScene() {
  if (FF.root) return;
  FF.root = new THREE.Group();
  FF.root.visible = false;
  scene.add(FF.root);

  // 1. FALL GROUP
  FF.fallGroup = new THREE.Group();
  FF.root.add(FF.fallGroup);

  // Falling boy container (mc_boy GLB attached when ready; fallback shown only until GLB loads)
  FF.fallBody = new THREE.Group();
  FF.fallFallback = buildFFFallBody();
  FF.fallBody.add(FF.fallFallback);
  FF.fallGroup.add(FF.fallBody);

  // Sun & sky glow overhead (+Y)
  FF.sunGroup = new THREE.Group();
  FF.sunGroup.position.set(0, 145, 0);
  const sunCore = new THREE.Mesh(
    new THREE.SphereGeometry(14, 20, 14),
    new THREE.MeshBasicMaterial({ color: 0xfffbe6, fog: false })
  );
  const sunHalo = new THREE.Mesh(
    new THREE.CircleGeometry(34, 28),
    new THREE.MeshBasicMaterial({ color: 0xffe4a8, transparent: true, opacity: 0.42, fog: false, side: THREE.DoubleSide })
  );
  sunHalo.rotation.x = Math.PI / 2;
  sunHalo.position.y = -2;
  FF.sunGroup.add(sunCore, sunHalo);

  // Barely-perceptible Ancient One silhouette in front of the sun
  FF.sunEntity = new THREE.Group();
  FF.sunEntity.position.set(0, -16, 0);
  const silMat = new THREE.MeshBasicMaterial({ color: 0x050608, transparent: true, opacity: 0, fog: false, side: THREE.DoubleSide });
  const silCore = new THREE.Mesh(new THREE.SphereGeometry(11, 14, 10), silMat);
  silCore.scale.set(1.05, 0.45, 1.35);
  FF.sunEntity.add(silCore);
  for (const sx of [-1, 1]) {
    const horn = new THREE.Mesh(new THREE.ConeGeometry(2.6, 18, 6), silMat);
    horn.position.set(sx * 10, 0, -6);
    horn.rotation.z = sx * -0.65;
    horn.rotation.x = -0.3;
    FF.sunEntity.add(horn);
  }
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2;
    const tnt = new THREE.Mesh(new THREE.ConeGeometry(1.4, 18, 5), silMat);
    tnt.position.set(Math.cos(ang) * 14, 0, Math.sin(ang) * 14);
    tnt.rotation.z = Math.cos(ang) * 1.1;
    tnt.rotation.x = Math.sin(ang) * 1.1;
    FF.sunEntity.add(tnt);
  }
  FF.sunEntity.userData.mat = silMat;
  FF.sunEntity.visible = false;
  FF.sunGroup.add(FF.sunEntity);
  FF.fallGroup.add(FF.sunGroup);

  // Rushing vertical wind speed lines
  const wCount = 220;
  FF.windPos = new Float32Array(wCount * 6);
  for (let i = 0; i < wCount; i++) {
    const a = rnd() * Math.PI * 2, rad = 3.5 + rnd() * 20;
    const x = Math.cos(a) * rad, z = Math.sin(a) * rad, y = (rnd() - 0.5) * 90;
    FF.windPos[i * 6] = x; FF.windPos[i * 6 + 1] = y; FF.windPos[i * 6 + 2] = z;
    FF.windPos[i * 6 + 3] = x; FF.windPos[i * 6 + 4] = y + 4.8; FF.windPos[i * 6 + 5] = z;
  }
  const wGeo = new THREE.BufferGeometry();
  wGeo.setAttribute('position', new THREE.BufferAttribute(FF.windPos, 3));
  FF.windLines = new THREE.LineSegments(
    wGeo,
    new THREE.LineBasicMaterial({ color: 0xe6f2ff, transparent: true, opacity: 0.38 })
  );
  FF.fallGroup.add(FF.windLines);

  // Cloud wisps rushing upward around the perimeter
  const cloudMat = new THREE.SpriteMaterial({map:fallCloudTexture(),transparent:true,opacity:.76,depthWrite:false});
  FF.cloudMat=cloudMat;
  for (let i = 0; i < 24; i++) {
    const cg = new THREE.Group();
    for (let j = 0; j < 3; j++) {
      const puff = new THREE.Sprite(cloudMat);
      puff.position.set((j - 1) * 3.5, (rnd() - 0.5) * 1.6, (rnd() - 0.5) * 2.5);
      const width=14+rnd()*10,height=10+rnd()*8,drift=rnd()-.5;
      puff.scale.set(width,height,1);
      puff.position.z+=drift*4;
      cg.add(puff);
    }
    const ang = rnd() * Math.PI * 2, rad = 14 + rnd() * 28;
    cg.position.set(Math.cos(ang) * rad, -80 + rnd() * 160, Math.sin(ang) * rad);
    cg.userData.wind=.75+.55*(i%5);
    cg.userData.phase=i*2.39996;
    FF.fallGroup.add(cg);
    FF.clouds.push(cg);
  }

  // Realistic Deep Ocean & Procedural Maelstrom (shared between Fall view & Horizontal Surface Swim)
  FF.oceanGroup = new THREE.Group();
  FF.oceanGroup.position.set(0, -180, 0);
  const oceanGeo = new THREE.PlaneGeometry(760, 760, 120, 120);
  oceanGeo.rotateX(-Math.PI / 2);
  FF.oceanMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uVortex: { value: 0 },
      uVortexCenter: { value: new THREE.Vector2(0, 0) },
      uVortexRad: { value: 68.0 },
      uVortexTwist: { value: 4.8 },
      uFunnelDepth: { value: 10.0 },
      uWaveAmp: { value: 0.75 },
      uEldritch: { value: 0 },
      uFogColor: { value: new THREE.Color(0x16384d) },
      uFogDensity: { value: 0.009 }
    },
    vertexShader: `
      uniform float uTime;
      uniform float uVortex;
      uniform vec2 uVortexCenter;
      uniform float uVortexRad;
      uniform float uFunnelDepth;
      uniform float uWaveAmp;
      varying vec3 vWorldPos;
      varying float vWaveH;

      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vec2 p = wp.xz;
        float t = uTime;

        // Multi-directional deep-ocean chop
        float w = 0.0;
        w += sin(p.x * 0.14 + p.y * 0.09 + t * 1.65) * 0.52;
        w += sin(p.x * -0.11 + p.y * 0.18 - t * 1.35) * 0.42;
        w += cos(p.x * 0.27 - p.y * 0.23 + t * 2.25) * 0.24;
        w += sin((p.x + p.y) * 0.43 - t * 2.9) * 0.11;
        w *= uWaveAmp;

        // Physical 3D maelstrom funnel depression + churning rim swell
        vec2 d = p - uVortexCenter;
        float r = length(d);
        float rn = r / max(1.0, uVortexRad);
        float funnel = exp(-rn * rn * 5.2);
        float rim = exp(-pow(abs(rn - 0.58) * 3.6, 2.0)) * 0.22;
        float swirlWave = sin(r * 0.35 - t * 4.2) * exp(-rn * rn * 2.4) * 0.85;
        float disp = w + uVortex * (-uFunnelDepth * funnel + uFunnelDepth * rim + swirlWave);

        wp.y += disp;
        vWorldPos = wp.xyz;
        vWaveH = w;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uVortex;
      uniform vec2 uVortexCenter;
      uniform float uVortexRad;
      uniform float uVortexTwist;
      uniform float uEldritch;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      varying vec3 vWorldPos;
      varying float vWaveH;

      float hash21(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 34.53);
        return fract(p.x * p.y);
      }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash21(i), b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0)), d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }
      float fbm(vec2 p) {
        float v = 0.0, a = 0.5;
        mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p = rot * p * 2.04 + vec2(1.7, 9.2);
          a *= 0.5;
        }
        return v;
      }
      float oceanHeight(vec2 p, float t) {
        float h = 0.0;
        // Layered wind-driven ocean swells & sharp capillary ridges
        vec2 p1 = p * 0.085 + vec2(t * 0.42, -t * 0.28);
        vec2 p2 = p * 0.175 + vec2(-t * 0.55, t * 0.36);
        vec2 p3 = p * 0.42 + vec2(t * 0.85, t * 0.62);
        h += fbm(p1) * 0.58;
        h += (1.0 - abs(fbm(p2) * 2.0 - 1.0)) * 0.30;
        h += (1.0 - abs(noise(p3) * 2.0 - 1.0)) * 0.16;
        return h;
      }

      void main() {
        float t = uTime;
        vec2 d = vWorldPos.xz - uVortexCenter;
        float r = length(d);
        float rn = clamp(r / max(1.0, uVortexRad), 0.0, 1.0);

        // Seamless continuous 2D rotated-Cartesian maelstrom distortion (zero atan branch cut)
        vec2 sampleXZ = vWorldPos.xz;
        float vFall = 0.0;
        float vCore = 0.0;
        float vSpiralFoam = 0.0, current = 0.0;
        if (uVortex > 0.001 && rn < 1.0) {
          vFall = pow(1.0 - rn, 1.45);
          float ang = uVortex * (uVortexTwist * vFall + 0.9 * t * pow(1.0 - rn, 0.7));
          float ca = cos(ang), sa = sin(ang);
          vec2 rd = mat2(ca, -sa, sa, ca) * d;
          float pull = 1.0 - 0.34 * uVortex * vFall;
          sampleXZ = uVortexCenter + rd * pull;

          // Continuous rotated-space spiral foam bands
          float spNoise = fbm(rd * 0.095 - vec2(t * 0.55, -t * 0.35));
          float spNoise2 = fbm(rd * 0.22 + vec2(t * 0.8, t * 0.45));
          float ringBand = smoothstep(0.10, 0.32, rn) * (1.0 - smoothstep(0.55, 0.98, rn));
          vSpiralFoam = smoothstep(0.42, 0.78, spNoise * 0.65 + spNoise2 * 0.55) * ringBand * uVortex;
          // Rotate a three-armed rip current without a polar angle seam.
          vec2 unit=rd/max(r,.001);
          float arms=unit.x*(unit.x*unit.x-3.*unit.y*unit.y);
          current=smoothstep(.26,.94,arms+.65*(spNoise2-.5))*ringBand*uVortex;
          vSpiralFoam=max(vSpiralFoam*.68,current*smoothstep(.38,.64,spNoise));
          vCore=(1.-smoothstep(0.03,0.4,rn))*uVortex;
        }

        // Finite-difference micro-normal from warped ocean heightfield
        float eps = 0.45;
        float hC = oceanHeight(sampleXZ, t);
        float hX = oceanHeight(sampleXZ + vec2(eps, 0.0), t);
        float hZ = oceanHeight(sampleXZ + vec2(0.0, eps), t);
        vec3 N = normalize(vec3((hC - hX) * 2.9, 1.0, (hC - hZ) * 2.9));

        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(vec3(0.18, 0.88, -0.44));
        vec3 H = normalize(L + V);

        // Deep navy / Prussian blue troughs + luminous teal subsurface scatter (matching reference photo)
        vec3 deepNavy = vec3(0.008, 0.055, 0.145);
        vec3 midOcean = vec3(0.018, 0.135, 0.285);
        vec3 tealScatter = vec3(0.045, 0.34, 0.46);
        vec3 skyRefl = vec3(0.42, 0.60, 0.76);

        float crest = smoothstep(0.38, 0.82, hC);
        vec3 waterCol = mix(deepNavy, midOcean, crest);

        // Subsurface teal glow pockets in thinner wave crests
        float sss = pow(max(0.0, hC - 0.42), 1.6) * (0.45 + 0.55 * max(0.0, dot(N, L)));
        waterCol += tealScatter * sss * 0.72;

        // Fresnel sky reflection
        float fresnel = pow(1.0 - max(0.0, dot(N, V)), 3.4);
        waterCol = mix(waterCol, skyRefl, fresnel * 0.58);

        // Crisp sunlit silver-white specular glints sparkling on wave facets
        float specBroad = pow(max(0.0, dot(N, H)), 42.0) * 0.65;
        float specSparkle = pow(max(0.0, dot(N, H)), 190.0) * 1.95;
        float sparkleMask = smoothstep(0.45, 0.85, noise(sampleXZ * 0.75 + t * 1.4));
        waterCol += vec3(0.92, 0.97, 1.0) * (specBroad + specSparkle * (0.55 + 0.85 * sparkleMask));

        waterCol=mix(waterCol,vec3(.009,.095,.15),.34*uVortex);
        waterCol+=current*vec3(.035,.46,.43);
        // Lacy white sea-foam veins along chop ridges + intensified spiral maelstrom foam
        float foamWeb = smoothstep(0.67, 0.86, hC) * smoothstep(0.38, 0.74, noise(sampleXZ * 0.68 - t * 0.55));
        float foamFine = smoothstep(0.73, 0.90, fbm(sampleXZ * 0.48 + vec2(t * 0.35, -t * 0.25)));
        float foamAmt = clamp(foamWeb * 0.85 + foamFine * 0.38 + vSpiralFoam * 1.15, 0.0, 1.0);
        vec3 foamCol = mix(vec3(0.78, 0.89, 0.95), vec3(0.96, 0.99, 1.0), clamp(foamAmt, 0.0, 1.0));
        waterCol = mix(waterCol, foamCol, foamAmt * 0.82);

        // Abyssal dark maelstrom eye + brief eldritch pulse at peak
        if (vCore > 0.001) {
          vec3 abyss = vec3(0.003, 0.010, 0.024);
          waterCol = mix(waterCol, abyss, smoothstep(0.0, 0.85, vCore));
          if (uEldritch > 0.01) {
            float rimPulse = smoothstep(0.15, 0.65, vCore) * (1.0 - smoothstep(0.65, 0.98, vCore));
            waterCol += vec3(0.42, 0.05, 0.14) * rimPulse * uEldritch * 1.4;
          }
        }

        // Exponential squared distance fog matching scene.fog
        float fogDist = length(cameraPosition - vWorldPos);
        float fogFactor = 1.0 - exp(-fogDist * fogDist * uFogDensity * uFogDensity);
        waterCol = mix(waterCol, uFogColor, clamp(fogFactor, 0.0, 1.0));

        gl_FragColor = vec4(waterCol, 1.0);
      }
    `
  });
  FF.oceanMesh = new THREE.Mesh(oceanGeo, FF.oceanMat);
  FF.oceanGroup.add(FF.oceanMesh);

  // Swirling mist/spray particles rising around the horizontal maelstrom rim
  const spCount = 260;
  FF.surfSprayPos = new Float32Array(spCount * 3);
  for (let i = 0; i < spCount; i++) {
    const a = rnd() * Math.PI * 2;
    const rad = 5 + rnd() * 24;
    FF.surfSprayPos[i * 3] = Math.cos(a) * rad;
    FF.surfSprayPos[i * 3 + 1] = rnd() * 5.5;
    FF.surfSprayPos[i * 3 + 2] = Math.sin(a) * rad;
  }
  const spGeo = new THREE.BufferGeometry();
  spGeo.setAttribute('position', new THREE.BufferAttribute(FF.surfSprayPos, 3));
  FF.surfSpray = new THREE.Points(
    spGeo,
    new THREE.PointsMaterial({
      color: 0xdaf2ff,
      size: 0.72,
      transparent: true,
      opacity: 0,
      depthWrite: false
    })
  );
  FF.surfSpray.visible = false;
  FF.oceanGroup.add(FF.surfSpray);

  FF.root.add(FF.oceanGroup);

  // Distant Safe-Space Island (visible during horizontal surface swim, creating an illusion of rescue)
  FF.islandGroup = new THREE.Group();
  const sandMat = new THREE.MeshStandardMaterial({ color: 0xd8c392, roughness: 0.92, flatShading: true });
  const grassMat = new THREE.MeshStandardMaterial({ color: 0x2d5e34, roughness: 0.88, flatShading: true });
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x4c5358, roughness: 0.94, flatShading: true });
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3e26, roughness: 0.9 });
  const frondMat = new THREE.MeshStandardMaterial({ color: 0x35753c, roughness: 0.82, flatShading: true });
  const beach = new THREE.Mesh(new THREE.CylinderGeometry(34, 48, 3.6, 22), sandMat);
  beach.position.y = 1.0;
  const hillMain = new THREE.Mesh(new THREE.SphereGeometry(24, 16, 12), grassMat);
  hillMain.scale.set(1.35, 0.72, 1.05);
  hillMain.position.set(-4, 4.5, -4);
  const hillSide = new THREE.Mesh(new THREE.SphereGeometry(16, 14, 10), grassMat);
  hillSide.scale.set(1.2, 0.62, 1.1);
  hillSide.position.set(16, 3.2, 3);
  const cliff = new THREE.Mesh(new THREE.DodecahedronGeometry(9.5, 0), rockMat);
  cliff.scale.set(1.4, 0.75, 1.1);
  cliff.position.set(-22, 2.5, 8);
  const surfRing = new THREE.Mesh(
    new THREE.RingGeometry(43, 50, 32),
    new THREE.MeshBasicMaterial({ color: 0xdcf4ff, transparent: true, opacity: 0.55, side: THREE.DoubleSide })
  );
  surfRing.rotation.x = -Math.PI / 2;
  surfRing.position.y = 0.25;
  FF.islandGroup.add(beach, hillMain, hillSide, cliff, surfRing);

  // Palm/pine cluster on the island silhouette
  const treeCoords = [
    [-16, 5.2, 8, 1.1], [-9, 11.5, 2, 1.25], [2, 13.8, -5, 1.35],
    [11, 8.8, 5, 1.05], [21, 5.5, 9, 0.95], [-2, 8.2, 14, 1.0],
    [15, 6.2, 13, 0.9], [-18, 7.0, -3, 1.15]
  ];
  for (const [tx, ty, tz, sc] of treeCoords) {
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.35 * sc, 0.55 * sc, 7.5 * sc, 6), trunkMat);
    tr.position.set(tx, ty + 3.5 * sc, tz);
    tr.rotation.z = (tx > 0 ? -0.14 : 0.14);
    const cr = new THREE.Mesh(new THREE.ConeGeometry(3.4 * sc, 6.8 * sc, 7), frondMat);
    cr.position.set(tx + (tx > 0 ? 0.45 : -0.45) * sc, ty + 7.8 * sc, tz);
    FF.islandGroup.add(tr, cr);
  }

  // Warm inviting lighthouse / cabin beacon on the crest (safe-space focal point)
  const lhTower = new THREE.Mesh(
    new THREE.CylinderGeometry(1.58, 2.7, 19, 12),
    new THREE.MeshStandardMaterial({ color: 0xeae4d6, roughness: 0.85 })
  );
  lhTower.position.set(4, 24.5, 2);
  const lhRoof = new THREE.Mesh(
    new THREE.ConeGeometry(3, 3.1, 12),
    new THREE.MeshStandardMaterial({ color: 0x8b2e28, roughness: 0.8 })
  );
  lhRoof.position.set(4, 39, 2);
  const lhLantern = new THREE.Mesh(
    new THREE.SphereGeometry(1.35, 10, 8),
    new THREE.MeshBasicMaterial({ color: 0xffe9a3, fog: false })
  );
  lhLantern.position.set(4, 35.9, 2);
  const lhGlow = new THREE.PointLight(0xffd98a, 4.5, 110);
  lhGlow.position.set(4, 35.9, 4);
  buildFallCoast(FF.islandGroup);
  FF.islandGroup.add(lhTower, lhRoof, lhLantern, lhGlow);

  FF.islandGroup.visible = false;
  FF.root.add(FF.islandGroup);

  // 2. UNDERWATER GROUP
  FF.uwGroup = new THREE.Group();
  FF.uwGroup.visible = false;
  FF.root.add(FF.uwGroup);

  // Rippling Snell's Window water surface ceiling at y = 0 (looking up from underwater toward sunlit surface)
  FF.uwSurfMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uCenter: { value: new THREE.Vector2(0, -3.5) }
    },
    vertexShader: `
      uniform float uTime;
      varying vec2 vXZ;
      void main() {
        vec3 p = position;
        float w = sin(p.x * 0.22 + uTime * 1.9) * cos(p.y * 0.19 - uTime * 1.4) * 0.45
                + sin((p.x + p.y) * 0.42 - uTime * 2.6) * 0.18;
        p.z += w;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vXZ = wp.xz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec2 uCenter;
      varying vec2 vXZ;
      float wave(vec2 p, float t) {
        float w = 0.0;
        w += sin(p.x * 0.55 + t * 2.1 + cos(p.y * 0.42 - t * 1.3));
        w += sin(p.y * 0.68 - t * 1.7 + sin(p.x * 0.35 + t * 1.6)) * 0.85;
        w += sin((p.x * 0.8 - p.y * 0.65) + t * 2.8) * 0.55;
        w += cos((p.x * 1.35 + p.y * 1.15) - t * 3.4) * 0.35;
        return w / 2.75;
      }
      void main() {
        vec2 d = vXZ - uCenter;
        float r = length(d);
        float w1 = wave(vXZ * 0.72, uTime);
        float w2 = wave(vXZ * 1.55 + vec2(w1 * 1.4, -w1 * 1.2), uTime * 1.25);
        float ripple = 0.5 + 0.5 * (w1 * 0.6 + w2 * 0.4);
        float distR = r + w1 * 3.2 + w2 * 1.6;

        // Snell's window radial falloff: deep abyssal blue edges -> turquoise ripples -> bright sunlit core
        float windowMask = exp(-distR * distR / 620.0);
        float innerSky = exp(-distR * distR / 185.0);
        float sunCore = exp(-distR * distR / 26.0);
        float caustic = pow(max(0.0, ripple), 4.0) * (0.28 + 0.85 * windowMask);

        vec3 deepCol = vec3(0.012, 0.11, 0.22);
        vec3 midCol = vec3(0.06, 0.36, 0.56);
        vec3 skyCol = vec3(0.36, 0.76, 0.90);
        vec3 sunCol = vec3(0.96, 0.99, 1.0);

        vec3 col = mix(deepCol, midCol, clamp(windowMask * 1.25 + ripple * 0.22, 0.0, 1.0));
        col = mix(col, skyCol, clamp(innerSky * (0.72 + ripple * 0.38), 0.0, 1.0));
        col += vec3(0.45, 0.78, 0.92) * caustic * 0.55;
        col = mix(col, sunCol, clamp(sunCore * (0.85 + ripple * 0.35), 0.0, 1.0));
        gl_FragColor = vec4(col, 0.94);
      }
    `,
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false
  });
  const surfPlane = new THREE.Mesh(new THREE.PlaneGeometry(260, 260, 56, 56), FF.uwSurfMat);
  surfPlane.rotation.x = Math.PI / 2;
  surfPlane.position.y = 0;
  FF.uwGroup.add(surfPlane);

  // Volumetric additive sunbeams / god rays converging down from the Snell's window overhead
  FF.uwShafts = [];
  const shaftMat = new THREE.MeshBasicMaterial({
    color: 0x74d4ee,
    transparent: true,
    opacity: 0.075,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    const shaft = new THREE.Mesh(new THREE.ConeGeometry(3.2 + (i % 3) * 1.4, 42, 10, 1, true), shaftMat);
    const ox = Math.cos(ang) * (1.8 + (i % 2) * 2.4);
    const oz = Math.sin(ang) * (1.8 + (i % 3) * 2.0);
    shaft.userData = { ox, oz, ph: i * 1.1 };
    shaft.position.set(ox, -19, oz - 3.5);
    shaft.rotation.z = -ox * 0.035;
    shaft.rotation.x = oz * 0.035;
    FF.uwGroup.add(shaft);
    FF.uwShafts.push(shaft);
  }

  // Glossy circular bubble sprite texture (transparent ring + bright specular highlight)
  const bCv = document.createElement('canvas');
  bCv.width = 64; bCv.height = 64;
  const bCtx = bCv.getContext('2d');
  const bGrad = bCtx.createRadialGradient(32, 32, 6, 32, 32, 30);
  bGrad.addColorStop(0.0, 'rgba(180,238,255,0.12)');
  bGrad.addColorStop(0.65, 'rgba(155,225,250,0.28)');
  bGrad.addColorStop(0.88, 'rgba(225,248,255,0.88)');
  bGrad.addColorStop(1.0, 'rgba(225,248,255,0.0)');
  bCtx.fillStyle = bGrad;
  bCtx.beginPath(); bCtx.arc(32, 32, 30, 0, Math.PI * 2); bCtx.fill();
  bCtx.fillStyle = 'rgba(255,255,255,0.95)';
  bCtx.beginPath(); bCtx.arc(22, 20, 6.5, 0, Math.PI * 2); bCtx.fill();
  const bubbleTex = new THREE.CanvasTexture(bCv);

  // Layer 1: 480 sparkling micro-bubbles concentrated in billowing rising plumes toward the sun core
  const bCount = 480;
  FF.uwBubblePos = new Float32Array(bCount * 3);
  for (let i = 0; i < bCount; i++) {
    const spread = i < 300 ? 7.5 : 22;
    FF.uwBubblePos[i * 3] = (rnd() - 0.5) * spread;
    FF.uwBubblePos[i * 3 + 1] = -42 + rnd() * 42;
    FF.uwBubblePos[i * 3 + 2] = -2.5 + (rnd() - 0.5) * spread;
  }
  const bGeo = new THREE.BufferGeometry();
  bGeo.setAttribute('position', new THREE.BufferAttribute(FF.uwBubblePos, 3));
  FF.uwBubbles = new THREE.Points(
    bGeo,
    new THREE.PointsMaterial({
      color: 0xd8f6ff,
      map: bubbleTex,
      size: 0.28,
      transparent: true,
      opacity: 0.85,
      alphaTest: 0.04,
      depthWrite: false
    })
  );
  FF.uwGroup.add(FF.uwBubbles);

  // Layer 2: 65 larger glossy air bubbles floating up past the camera into the sunlit surface
  const bigCount = 65;
  FF.uwBigBubblePos = new Float32Array(bigCount * 3);
  for (let i = 0; i < bigCount; i++) {
    FF.uwBigBubblePos[i * 3] = (rnd() - 0.5) * 8.5;
    FF.uwBigBubblePos[i * 3 + 1] = -36 + rnd() * 36;
    FF.uwBigBubblePos[i * 3 + 2] = -3.0 + (rnd() - 0.5) * 8.5;
  }
  const bigGeo = new THREE.BufferGeometry();
  bigGeo.setAttribute('position', new THREE.BufferAttribute(FF.uwBigBubblePos, 3));
  FF.uwBigBubbles = new THREE.Points(
    bigGeo,
    new THREE.PointsMaterial({
      color: 0xecfbff,
      map: bubbleTex,
      size: 0.85,
      transparent: true,
      opacity: 0.92,
      alphaTest: 0.04,
      depthWrite: false
    })
  );
  FF.uwGroup.add(FF.uwBigBubbles);

  // Layer 3: dedicated underwater player illumination + active swim-up bubble trail
  FF.uwPlayerLight = new THREE.PointLight(0xa8eeff, 2.8, 12);
  FF.uwPlayerLight.position.set(0.6, -10, -1.2);
  FF.uwGroup.add(FF.uwPlayerLight);

  const trailCount = 120;
  FF.uwTrailPos = new Float32Array(trailCount * 3);
  FF.uwTrailVel = [];
  for (let i = 0; i < trailCount; i++) {
    FF.uwTrailPos[i * 3 + 1] = -999;
    FF.uwTrailVel.push({ vx: 0, vy: 0, vz: 0, life: 0 });
  }
  const trailGeo = new THREE.BufferGeometry();
  trailGeo.setAttribute('position', new THREE.BufferAttribute(FF.uwTrailPos, 3));
  FF.uwTrailBubbles = new THREE.Points(
    trailGeo,
    new THREE.PointsMaterial({
      color: 0xf0fcff,
      map: bubbleTex,
      size: 0.44,
      transparent: true,
      opacity: 0.95,
      alphaTest: 0.04,
      depthWrite: false
    })
  );
  FF.uwTrailBubbles.frustumCulled = false;
  FF.uwGroup.add(FF.uwTrailBubbles);

  // Player legs visible when looking down during the Ancient One leg-bite
  FF.uwLegsGroup = new THREE.Group();
  const legMat = new THREE.MeshStandardMaterial({ color: 0x202630, roughness: 0.9, flatShading: true });
  for (const sx of [-0.22, 0.22]) {
    const lg = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.09, 1.35, 7), legMat);
    lg.position.set(sx, -0.75, 0);
    const sh = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.34), mBlack);
    sh.position.set(sx, -1.45, -0.06);
    FF.uwLegsGroup.add(lg, sh);
  }
  FF.uwLegsGroup.visible = false;
  FF.uwGroup.add(FF.uwLegsGroup);

  // Ancient One head biting the player's leg
  FF.uwBiteGroup = new THREE.Group();
  FF.uwBiteTent = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.78, 12, 8),
    new THREE.MeshStandardMaterial({ color: 0x0b0e12, roughness: 0.85, flatShading: true })
  );
  FF.uwBiteTent.position.set(0.22, -7.2, 0);
  FF.uwBiteGroup.add(FF.uwBiteTent);

  FF.uwBiteHead = new THREE.Group();
  FF.uwBiteHead.position.set(0.22, -1.35, 0);
  const mawMat = new THREE.MeshStandardMaterial({ color: 0x101218, roughness: 0.7, flatShading: true });
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.55, 10, 8), mawMat);
  skull.scale.set(1.0, 1.25, 1.15);
  FF.uwBiteHead.add(skull);
  // Glowing eldritch eyes & jagged teeth clamped onto the leg
  for (const ex of [-0.24, 0.24, -0.14, 0.14]) {
    const ey = new THREE.Mesh(gEye, new THREE.MeshBasicMaterial({ color: 0xd6f06a }));
    ey.scale.setScalar(0.75);
    ey.position.set(ex, 0.15 + Math.abs(ex) * 0.4, -0.45);
    FF.uwBiteHead.add(ey);
  }
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    const fang = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.28, 4), mBone);
    fang.position.set(Math.cos(ang) * 0.32, 0.45, Math.sin(ang) * 0.32);
    fang.rotation.z = Math.cos(ang) * -0.45;
    fang.rotation.x = Math.sin(ang) * 0.45;
    FF.uwBiteHead.add(fang);
  }
  const biteGlow = new THREE.PointLight(0xd6f06a, 3.0, 12);
  biteGlow.position.set(0, 0.5, -0.8);
  FF.uwBiteHead.add(biteGlow);
  FF.uwBiteGroup.add(FF.uwBiteHead);
  FF.uwBiteGroup.visible = false;
  FF.uwGroup.add(FF.uwBiteGroup);

  // 3. HOSPITAL STRETCHER & RESTRAINED-BODY DRUGGING CUTSCENE GROUP
  FF.bedScene = new THREE.Group();
  FF.bedScene.visible = false;
  FF.root.add(FF.bedScene);

  // Clinical asylum treatment room walls, floor & ceiling
  const roomMat = new THREE.MeshStandardMaterial({ color: 0x7f8e88, roughness: 0.92, side: THREE.BackSide });
  const room = new THREE.Mesh(new THREE.BoxGeometry(9.5, 5.2, 9.5), roomMat);
  room.position.set(0, 2.6, 0);
  const floorTile = new THREE.Mesh(
    new THREE.PlaneGeometry(9.4, 9.4),
    new THREE.MeshStandardMaterial({ color: 0x3b4442, roughness: 0.85 })
  );
  floorTile.rotation.x = -Math.PI / 2;
  floorTile.position.y = 0.02;
  FF.bedScene.add(room, floorTile);

  // Harsh glowing fluorescent ceiling lights directly overhead
  FF.bedLights = [];
  for (const lx of [-1.25, 0, 1.25]) {
    const fixture = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 0.1, 2.4),
      new THREE.MeshBasicMaterial({ color: 0xf4fffb })
    );
    fixture.position.set(lx, 5.1, -0.2);
    FF.bedScene.add(fixture);
    FF.bedLights.push(fixture);
  }
  const ceilLight = new THREE.PointLight(0xeef8ff, 3.1, 18);
  ceilLight.position.set(0, 4.4, 0.1);
  const rimLight = new THREE.PointLight(0x88d4b8, 1.2, 10);
  rimLight.position.set(-2.2, 2.2, 1.4);
  FF.bedScene.add(ceilLight, rimLight);

  // Wheeled stainless-steel hospital stretcher / gurney + mattress + pillow + side rails
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x8d979c, roughness: 0.35, metalness: 0.72 });
  const mattressMat = new THREE.MeshStandardMaterial({ color: 0xd8dfd9, roughness: 0.88 });
  const pillowMat = new THREE.MeshStandardMaterial({ color: 0xe6ece8, roughness: 0.92 });
  const bedFrame = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.14, 2.52), steelMat);
  bedFrame.position.set(0, 0.84, 0.15);
  const bedMat = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.22, 2.38), mattressMat);
  bedMat.position.set(0, 1.01, 0.15);
  const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.14, 0.44), pillowMat);
  pillow.position.set(0, 1.16, -0.78);
  FF.bedScene.add(bedFrame, bedMat, pillow);

  // Stretcher legs, wheels & side guard rails
  for (const lx of [-0.56, 0.56]) {
    for (const lz of [-0.92, 1.22]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.82, 8), steelMat);
      leg.position.set(lx, 0.42, lz);
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.045, 10), mBlack);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(lx, 0.08, lz);
      FF.bedScene.add(leg, wheel);
    }
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1.75, 8), steelMat);
    rail.rotation.x = Math.PI / 2;
    rail.position.set(lx * 1.14, 1.22, 0.18);
    FF.bedScene.add(rail);
  }

  // IV drip stand & vital-signs monitor beside the stretcher
  const ivPole = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 2.35, 8), steelMat);
  ivPole.position.set(-1.05, 1.18, -1.05);
  const ivBag = new THREE.Mesh(
    new THREE.BoxGeometry(0.16, 0.28, 0.07),
    new THREE.MeshStandardMaterial({ color: 0xc8f0e8, transparent: true, opacity: 0.75, roughness: 0.2 })
  );
  ivBag.position.set(-0.92, 2.15, -1.05);
  const monStand = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.36, 0.24), mMetal);
  monStand.position.set(1.25, 1.65, -1.15);
  const monScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.4, 0.26),
    new THREE.MeshBasicMaterial({ color: 0x26d884 })
  );
  monScreen.position.set(1.25, 1.66, -1.02);
  FF.bedScene.add(ivPole, ivBag, monStand, monScreen);

  // Player's OWN body restrained face-up on the stretcher (uses mc_boy GLB when loaded; fallback only while loading)
  FF.bedPatient = new THREE.Group();
  FF.bedPatFallback = new THREE.Group();
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xd8c0a6, roughness: 0.82 });
  const gownMat = new THREE.MeshStandardMaterial({ color: 0x3b4d48, roughness: 0.9 });
  const strapMat = new THREE.MeshStandardMaterial({ color: 0x261710, roughness: 0.72 });
  const buckleMat = new THREE.MeshStandardMaterial({ color: 0xbac4c8, roughness: 0.28, metalness: 0.85 });

  // Procedural fallback torso, legs & arms (hidden as soon as ASSETS.mc_boy attaches)
  FF.bedPatTorso = new THREE.Group();
  FF.bedPatTorso.position.set(0, 1.22, 0.06);
  const pTorso = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.24, 0.84), gownMat);
  FF.bedPatTorso.add(pTorso);
  FF.bedPatFallback.add(FF.bedPatTorso);

  for (const sx of [-0.15, 0.15]) {
    const pLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.075, 0.95, 8), gownMat);
    pLeg.rotation.x = Math.PI / 2;
    pLeg.position.set(sx, 1.19, 0.88);
    const pFoot = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.2, 0.11), mBlack);
    pFoot.position.set(sx, 1.24, 1.36);
    FF.bedPatFallback.add(pLeg, pFoot);
  }

  for (const sx of [-1, 1]) {
    const pArm = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.058, 0.72, 8), skinMat);
    pArm.rotation.x = Math.PI / 2;
    pArm.rotation.z = sx * -0.18;
    pArm.position.set(sx * 0.39, 1.18, 0.08);
    const pHand = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.06, 0.13), skinMat);
    pHand.position.set(sx * 0.46, 1.17, 0.44);
    FF.bedPatFallback.add(pArm, pHand);
  }
  FF.bedPatient.add(FF.bedPatFallback);
  FF.bedScene.add(FF.bedPatient);

  // Heavy dark leather restraint straps + metal buckles across chest, waist, thighs, ankles & both wrists
  const addStrap = (w, y, z) => {
    const st = new THREE.Mesh(new THREE.BoxGeometry(w, 0.055, 0.12), strapMat);
    st.position.set(0, y, z);
    const bk = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.068, 0.14), buckleMat);
    bk.position.set(0.16, y + 0.005, z);
    FF.bedScene.add(st, bk);
  };
  addStrap(1.3, 1.35, -0.14); // chest
  addStrap(1.3, 1.34, 0.32);  // waist
  addStrap(1.3, 1.29, 0.78);  // thighs
  addStrap(1.3, 1.26, 1.18);  // ankles
  for (const sx of [-1, 1]) {
    const wStrap = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.085, 0.11), strapMat);
    wStrap.position.set(sx * 0.44, 1.21, 0.32);
    const wBk = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.095, 0.12), buckleMat);
    wBk.position.set(sx * 0.44, 1.215, 0.32);
    FF.bedScene.add(wStrap, wBk);
  }

  // Doctor standing on the left, leaning over and pinning the patient's strapped shoulder
  FF.bedDoc = new THREE.Group();
  FF.bedDoc.position.set(-0.98, 0, -0.22);
  FF.bedDoc.rotation.y = Math.PI * 0.45;
  const docFb = new THREE.Group();
  const dCoat = new THREE.Mesh(new THREE.BoxGeometry(0.58, 1.32, 0.34), mCoat);
  dCoat.position.y = 1.15;
  const dHead = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), skinMat);
  dHead.position.y = 1.96;
  for (const gx of [-0.075, 0.075]) {
    const gl = new THREE.Mesh(new THREE.RingGeometry(0.028, 0.052, 8), mBlack);
    gl.position.set(gx, 1.98, 0.19);
    docFb.add(gl);
  }
  FF.bedDocArm = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.055, 0.68, 8), mCoat);
  FF.bedDocArm.position.set(0.22, 1.48, 0.34);
  FF.bedDocArm.rotation.x = 1.05;
  docFb.add(dCoat, dHead, FF.bedDocArm);
  FF.bedDoc.add(docFb);
  FF.bedDoc.userData.fb = docFb;
  FF.bedScene.add(FF.bedDoc);

  // Nurse / Orderly standing on the right, lowering the syringe into the patient's strapped right arm
  FF.bedNurse = new THREE.Group();
  FF.bedNurse.position.set(0.96, 0, 0.08);
  FF.bedNurse.rotation.y = -Math.PI * 0.48;
  const nFb = new THREE.Group();
  const nScrub = new THREE.Mesh(new THREE.BoxGeometry(0.56, 1.3, 0.32), mScrub);
  nScrub.position.y = 1.12;
  const nHead = new THREE.Mesh(new THREE.SphereGeometry(0.195, 10, 8), skinMat);
  nHead.position.y = 1.92;
  FF.bedNurseArm = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.052, 0.66, 8), mScrub);
  FF.bedNurseArm.position.set(-0.22, 1.48, 0.34);
  FF.bedNurseArm.rotation.x = 1.12;
  nFb.add(nScrub, nHead, FF.bedNurseArm);
  FF.bedNurse.add(nFb);
  FF.bedNurse.userData.fb = nFb;
  FF.bedScene.add(FF.bedNurse);

  // 3D Syringe (animated directly down into the player's strapped right forearm)
  FF.bedSyringe = new THREE.Group();
  const barrel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.036, 0.036, 0.32, 10),
    new THREE.MeshStandardMaterial({ color: 0xdff6ff, transparent: true, opacity: 0.6, roughness: 0.18 })
  );
  FF.bedFluid = new THREE.Mesh(
    new THREE.CylinderGeometry(0.028, 0.028, 0.24, 8),
    new THREE.MeshBasicMaterial({ color: 0x88f576 })
  );
  FF.bedFluid.position.y = -0.02;
  const needle = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0035, 0.22, 6), _ffMetalMat);
  needle.position.y = -0.25;
  FF.bedPlunger = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.24, 6), mCoat);
  FF.bedPlunger.position.y = 0.23;
  const plungerCap = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.022, 8), mCoat);
  plungerCap.position.y = 0.12;
  FF.bedPlunger.add(plungerCap);
  FF.bedSyringe.add(barrel, FF.bedFluid, needle, FF.bedPlunger);
  FF.bedSyringe.position.set(0.68, 1.72, 0.14);
  FF.bedSyringe.rotation.z = 0.38;
  FF.bedScene.add(FF.bedSyringe);
}

function attachFFModels() {
  // Attach main character boy GLB (same asset used in the first 3 chapters)
  if (FF.fallBody && !FF.boyGlb && typeof ASSETS !== 'undefined' && ASSETS.mc_boy) {
    const a = ASSETS.mc_boy;
    const m = (THREE.SkeletonUtils && THREE.SkeletonUtils.clone) ? THREE.SkeletonUtils.clone(a) : a.clone();
    m.traverse(o => { if (o.isSkinnedMesh) o.frustumCulled = false; });
    // Orient belly-down facing -Y, head toward -Z (top of screen), back toward +Y (camera)
    const wrap = new THREE.Group();
    m.rotation.y = Math.PI;
    m.position.y = -1.12;
    wrap.add(m);
    wrap.rotation.x = -Math.PI / 2;
    FF.fallBody.add(wrap);
    FF.boyGlb = wrap;
    if (FF.fallFallback) FF.fallFallback.visible = false;

    // Cache named bones & their bind-pose rotations so we can pose semi-open arms trying to slow the fall
    const bones = {};
    m.traverse(o => {
      if (o.isBone && o.name) {
        bones[o.name] = { bone: o, base: o.rotation.clone() };
      }
    });
    FF.boyBones = bones;
  }
  // Attach main character boy GLB face-up on the hospital stretcher for first-person body visibility
  if (FF.bedPatient && !FF.bedBoyGlb && typeof ASSETS !== 'undefined' && ASSETS.mc_boy) {
    const a = ASSETS.mc_boy;
    const m = (THREE.SkeletonUtils && THREE.SkeletonUtils.clone) ? THREE.SkeletonUtils.clone(a) : a.clone();
    m.traverse(o => { if (o.isSkinnedMesh) o.frustumCulled = false; });
    const wrap = new THREE.Group();
    // Standing +Y becomes -Z (head toward pillow), front +Z becomes +Y (face-up toward ceiling)
    wrap.rotation.x = -Math.PI / 2;
    wrap.position.set(0, 1.24, 1.24);
    wrap.add(m);
    FF.bedPatient.add(wrap);
    FF.bedBoyGlb = wrap;
    if (FF.bedPatFallback) FF.bedPatFallback.visible = false;

    const bBones = {};
    m.traverse(o => {
      if (o.isBone && o.name) {
        bBones[o.name] = { bone: o, base: o.rotation.clone() };
      }
    });
    // Hide head & neck bones and shift body slightly toward pillow so first-person camera sits cleanly past the collar (no headless neck stump)
    wrap.position.set(0, 1.24, 1.08);
    if (bBones.Neck) bBones.Neck.bone.scale.setScalar(0.001);
    if (bBones.Head) bBones.Head.bone.scale.setScalar(0.001);
    FF.bedBoyBones = bBones;
  }
  // Attach GLB models to vortex, bite head, psychiatrist, and orderly if loaded
  if (FF.vortexMesh && !FF.vortexMesh.userData.glb && typeof ASSETS !== 'undefined') {
    const key = ASSETS.old_one_vortex ? 'old_one_vortex' : null;
    if (key) {
      const m = cloneAsset(key, 2.2);
      if (m) {
        m.rotation.x = -Math.PI / 2;
        FF.vortexMesh.add(m);
        FF.vortexMesh.userData.glb = m;
      }
    }
  }
  if (FF.uwBiteHead && !FF.uwBiteHead.userData.glb && typeof ASSETS !== 'undefined' && ASSETS.tentacle_head) {
    const m = cloneAsset('tentacle_head', 0.9);
    if (m) {
      m.position.set(0, -0.35, 0);
      m.rotation.x = Math.PI * 0.45;
      FF.uwBiteHead.add(m);
      FF.uwBiteHead.userData.glb = m;
    }
  }
  if (FF.bedDoc && !FF.bedDoc.userData.glb && typeof ASSETS !== 'undefined') {
    const key = ASSETS.mad_doctor_v2 ? 'mad_doctor_v2' : ASSETS.mad_doctor ? 'mad_doctor' : null;
    if (key) {
      const m = cloneAsset(key, 0.86);
      if (m) {
        FF.bedDoc.add(m);
        FF.bedDoc.userData.glb = m;
        if (FF.bedDoc.userData.fb) FF.bedDoc.userData.fb.visible = false;
      }
    }
  }
  if (FF.bedNurse && !FF.bedNurse.userData.glb && typeof ASSETS !== 'undefined') {
    const key = ASSETS.surgeon ? 'surgeon' : ASSETS.monster_nurse ? 'monster_nurse' : null;
    if (key) {
      const m = cloneAsset(key, 0.85);
      if (m) {
        FF.bedNurse.add(m);
        FF.bedNurse.userData.glb = m;
        if (FF.bedNurse.userData.fb) FF.bedNurse.userData.fb.visible = false;
      }
    }
  }
}

function clearFFMemories() {
  for (const item of FF.uwMemItems) releaseTrackRoot(item.mesh);
  FF.uwMemItems.length = 0;
}

function populateUnderwaterMemories() {
  clearFFMemories();

  const addMem = (mesh, x, y, z, rx, ry, rz, rad = 1.35) => {
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, rz);
    FF.uwGroup.add(ownTrackRoot(mesh));
    FF.uwMemItems.push({
      mesh,
      baseY: y,
      rad,
      ph: rnd() * Math.PI * 2,
      spinX: (rnd() - 0.5) * 0.18,
      spinY: (rnd() - 0.5) * 0.24
    });
  };

  // City fragments floating underwater
  addMem(buildFFCityChunk(), -7.5, -16, -6.5, 0.25, 0.5, -0.18);
  addMem(buildFFCityChunk(), 8.2, -23, -7.8, -0.2, -0.7, 0.28);
  if (typeof ASSETS !== 'undefined' && ASSETS.lamp_real) {
    const lp = cloneAsset('lamp_real', 1.1);
    if (lp) addMem(lp, -4.8, -11, -5.5, 0.45, 0.3, 0.65);
  }

  // Bullies suspended underwater staring at the player
  const bullySpots = [
    [-3.8, -21, -4.5],
    [4.2, -14.5, -5.2],
    [-2.4, -8.5, -6.0]
  ];
  for (let i = 0; i < bullySpots.length; i++) {
    const [bx, by, bz] = bullySpots[i];
    let bm = null;
    if (typeof ASSETS !== 'undefined' && ASSETS.delinquent_teen) {
      bm = cloneAsset('delinquent_teen', 1.05);
    }
    if (!bm) {
      bm = new THREE.Group();
      const tr = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.1, 0.42), mBully); tr.position.y = 1.1;
      const hd = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 6), mBlack); hd.position.y = 1.85;
      bm.add(tr, hd);
    }
    addMem(bm, bx, by, bz, 0.15, i === 1 ? -0.6 : 0.6, (i - 1) * 0.2);
  }

  // School chairs & desks (scaled coherently with the ~1.86m protagonist, kept off the center HUD lane)
  const addChair = (x, y, z, rx, ry, rz) => {
    const ch = buildFFSchoolChair();
    ch.scale.setScalar(0.76);
    addMem(ch, x, y, z, rx, ry, rz, 0.95);
  };
  addChair(-3.4, -26, -5.2, 0.5, 1.1, 0.3);
  addChair(3.8, -18.5, -4.8, -0.45, 0.4, 0.55);
  addChair(-4.6, -12, -4.6, 0.7, -0.8, 0.25);

  // The weapon used in the attack (prominently lit & slowly rotating)
  const wpn = buildFFWeapon();
  wpn.scale.setScalar(0.85);
  const wGlow = new THREE.PointLight(0x9ee8ff, 2.4, 9);
  wpn.add(wGlow);
  addMem(wpn, 2.3, -22.5, -4.4, 0.2, 0.8, 0.35, 0.85);

  // School lockers & additional school assets at realistic, character-coherent scales
  const addLocker = (x, y, z, rx, ry, rz) => {
    const lk = buildFFSchoolLocker();
    lk.scale.setScalar(0.82);
    addMem(lk, x, y, z, rx, ry, rz, 1.15);
  };
  addLocker(5.4, -26.5, -6.2, 0.3, -0.4, 0.42);
  addLocker(-5.6, -19.5, -5.8, -0.35, 0.85, -0.28);
  if (typeof ASSETS !== 'undefined') {
    const extraSchool = [
      ['school_lockers', -4.8, -32, -7.2, 0.76, 1.2],
      ['school_classroom', 5.8, -35, -8.8, 0.56, 1.35],
      ['school_supplies', 2.8, -15, -4.6, 0.38, 0.65],
      ['school_sign', -6.4, -27, -7.4, 0.62, 1.0],
      ['school_bus', 8.4, -39, -12.5, 0.72, 1.8]
    ];
    for (const [k, sx, sy, sz, sc, rad] of extraSchool) {
      if (ASSETS[k]) {
        const m = cloneAsset(k, sc);
        if (m) addMem(m, sx, sy, sz, (rnd() - 0.5) * 0.55, rnd() * 6.28, (rnd() - 0.5) * 0.55, rad);
      }
    }
  }
}

function setEyelids(closedAmt) {
  const el = $('eyelids');
  if (!el) return;
  if (closedAmt <= 0.001) {
    el.style.display = 'none';
    return;
  }
  el.style.display = 'block';
  const c = Math.max(0, Math.min(1, closedAmt));
  const top = el.querySelector('.top');
  const bot = el.querySelector('.bot');
  if (top) top.style.transform = `translateY(${(-100 + c * 100).toFixed(2)}%)`;
  if (bot) bot.style.transform = `translateY(${(100 - c * 100).toFixed(2)}%)`;
}

function clearFFObstacles() {
  for (const o of FF.obs) releaseTrackRoot(o.mesh);
  FF.obs.length = 0;
}

const FF_SCHOOL_GLBS = [
  ['school_lockers', 1.48, 2.05],
  ['school_classroom', 1.32, 2.15],
  ['school_supplies', 1.58, 1.85],
  ['school_sign', 1.45, 1.95],
  ['school_crossing', 1.45, 1.95],
  ['school_cafeteria', 1.32, 2.1],
  ['school_library', 1.32, 2.1],
  ['school_gym', 1.32, 2.1],
  ['school_bus', 1.25, 2.45]
];

function playFFHitSfx() {
  if (!AC || muted) return;
  try {
    const n = AC.currentTime;
    const osc = AC.createOscillator();
    const g = AC.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(165, n);
    osc.frequency.exponentialRampToValueAtTime(52, n + 0.16);
    g.gain.setValueAtTime(0.28, n);
    g.gain.exponentialRampToValueAtTime(0.001, n + 0.18);
    osc.connect(g);
    g.connect(AC.destination);
    osc.start(n);
    osc.stop(n + 0.2);
  } catch (e) {}
}

function spawnFFObstacle(p = 0, aimed = false) {
  const r = rnd();
  let mesh = null, radius = 1.85, kind = 'school';
  // Prioritize the rich school GLB assets (~60% of spawns) mixed with chairs, lockers, and street fences
  if (r < 0.60 && typeof ASSETS !== 'undefined') {
    const avail = FF_SCHOOL_GLBS.filter(([k]) => ASSETS[k]);
    if (avail.length) {
      const [key, sc, rad] = avail[Math.floor(rnd() * avail.length)];
      mesh = cloneAsset(key, sc);
      radius = rad;
      kind = key;
    }
  }
  if (!mesh) {
    if (r < 0.74) {
      mesh = buildFFSchoolChair();
      mesh.scale.setScalar(1.38);
      radius = 1.72;
      kind = 'chair';
    } else if (r < 0.88) {
      mesh = buildFFSchoolLocker();
      mesh.scale.setScalar(1.38);
      radius = 1.95;
      kind = 'locker';
    } else {
      mesh = buildFFStreetFence();
      mesh.scale.setScalar(1.35);
      radius = 2.25;
      kind = 'fence';
    }
  }
  const wrap = new THREE.Group();
  wrap.add(mesh);

  // Progressive tightening: wide & forgiving early (learning), tight & aimed late (constant dodging)
  const spread = aimed ? 1.15 : lerp(4.1, 2.15, Math.min(1, p * 1.15));
  const ox = Math.max(-8.0, Math.min(8.0, FF.px + (rnd() - 0.5) * spread * 2));
  const oz = Math.max(-8.0, Math.min(8.0, FF.pz + (rnd() - 0.5) * spread * 2));
  wrap.position.set(ox, -112, oz);
  mesh.rotation.set(rnd() * Math.PI, rnd() * Math.PI, rnd() * Math.PI);
  FF.fallGroup.add(ownTrackRoot(wrap));
  FF.obs.push({
    mesh: wrap,
    inner: mesh,
    kind,
    radius,
    vx: (rnd() - 0.5) * 1.15,
    vz: (rnd() - 0.5) * 1.15,
    rx: (rnd() - 0.5) * 2.1,
    ry: (rnd() - 0.5) * 2.1,
    rz: (rnd() - 0.5) * 2.1,
    hit: false,
    nearMissed: false
  });
}

function intersectsFFContactBand(previousY, currentY) {
  return Math.min(previousY, currentY) < 1.8 && Math.max(previousY, currentY) > -1.8;
}

function registerFFImpact(obstacle) {
  if (obstacle.hit) return false;
  obstacle.hit = true; // One impact per obstacle, not one per frame.
  triggerFFTumble(true);
  return true;
}

function triggerFFTumble(fromHit = true) {
  if (fromHit) {
    FF.hitCount++;
    FF.invertT = FF_INVERT_CONFIG.INVERT_DURATION;
    if (!reduceFlashes) flash = 0.72;
    if (screenShakeEnabled && !reduceMotion) shake = 0.78;
    thump(0.75 * (typeof sfxVol === 'number' ? sfxVol : 1.0));
    playFFHitSfx();
    playFFInvertImpact();
    // Perceptible Dread penalty on collision for real tension (capped below lethal in this narrative fall)
    if (!immortal) {
      dread = Math.min(0.95, dread + 0.16);
    }
  }
  // Brief, dramatic rotational jolt that cleanly recovers back to the upright skydiving pose
  const dir = rnd() < 0.5 ? 1 : -1;
  FF.tumbleVP = fromHit ? (3.2 + rnd() * 1.1) : (4.4 + rnd() * 1.2);
  FF.tumbleVR = dir * (2.6 + rnd() * 1.2);
  FF.tumbleVY = -dir * (1.2 + rnd() * 0.7);
  FF.tumbleRecoverT = fromHit ? 1.45 : 2.1;

  // On one of the sky-glances, briefly reveal the barely-perceptible Ancient One silhouette in front of the sun
  if (!FF.sunEntityShown && (FF.hitCount >= 1 || !fromHit)) {
    FF.sunEntityShown = true;
    FF.sunEntityT = 1.25;
  }
}

function initFreefall() {
  setFallHorizon(false);
  buildFFScene();
  if(curCfg().id==='act2_0_freefall'&&!curCfg().editorLevel){
    ensureFreefallDreamVista();resetFreefallDreamVista();
  }else if(FF.dreamVista)FF.dreamVista.root.visible=false;
  ensureSurfaceSwimArms();hideSurfaceSwimArms();
  attachFFModels();
  clearFFObstacles();
  clearFFMemories();
  ensureFFWindAudio();

  // Ensure dread stays low/non-lethal during this narrative phase
  dread = 0.15;
  FF.active = true;
  FF.subPhase = 'fall';
  FF.subT = 0;
  FF.alt = FF.maxAlt;
  FF.fallSpeed = 58;
  FF.px = 0;
  FF.pz = 0;
  FF.vx = 0;
  FF.vz = 0;
  FF.bankX = 0;
  FF.bankZ = 0;
  FF.limbLagX = 0;
  FF.limbLagZ = 0;
  FF.uwPitch = 0;
  if (FF.fallBody && FF.fallGroup && FF.fallBody.parent !== FF.fallGroup) {
    FF.fallGroup.add(FF.fallBody);
  }
  if (FF.fallBody) {
    FF.fallBody.visible = !FP;
    FF.fallBody.scale.setScalar(1);
  }
  if (FF.uwTrailPos) {
    for (let i = 0; i < FF.uwTrailVel.length; i++) {
      FF.uwTrailPos[i * 3 + 1] = -999;
      FF.uwTrailVel[i].life = 0;
    }
    if (FF.uwTrailBubbles) FF.uwTrailBubbles.geometry.attributes.position.needsUpdate = true;
  }
  if ($('airHud')) {
    $('airHud').style.display = 'none';
    $('airHud').classList.remove('low');
  }
  if ($('swimDir')) {
    $('swimDir').textContent = '';
    $('swimDir').className = '';
  }
  FF.tumblePitch = 0;
  FF.tumbleRoll = 0;
  FF.tumbleYaw = 0;
  FF.tumbleVP = 0;
  FF.tumbleVR = 0;
  FF.tumbleVY = 0;
  FF.tumbleRecoverT = 0;
  FF.hitCount = 0;
  FF.invertT = 0;
  FF.nearMissCount = 0;
  FF.nearMissCueT = 0;
  FF.sunEntityShown = false;
  FF.sunEntityT = 0;
  FF.vortexFlashDone = false;
  FF.vortexFlashT = 0;
  FF.spawnTimer = 0.65;
  FF.uwY = 0;
  FF.uwVy = 0;
  FF.uwX = 0;
  FF.uwZ = 0;
  FF.air = 1.0;
  FF.swimKickT = 0;
  FF.bedInjected = false;

  FF.root.visible = true;
  FF.fallGroup.visible = true;
  FF.oceanGroup.visible = true;
  if (FF.islandGroup) FF.islandGroup.visible = false;
  FF.uwGroup.visible = false;
  FF.bedScene.visible = false;
  FF.uwBiteGroup.visible = false;
  FF.uwLegsGroup.visible = false;
  FF.maelstromAmt = 0;
  FF.vortexCenterX = 0;
  FF.vortexCenterZ = 0;
  FF.surfSwimYaw = 0;
  FF.oceanGroup.position.set(0, -185, 0);
  if (FF.surfSpray) FF.surfSpray.visible = false;
  if (FF.oceanMat) {
    FF.oceanMat.uniforms.uVortex.value = 0;
    FF.oceanMat.uniforms.uVortexCenter.value.set(0, 0);
    FF.oceanMat.uniforms.uVortexRad.value = 72.0;
    FF.oceanMat.uniforms.uFunnelDepth.value = 11.0;
    FF.oceanMat.uniforms.uWaveAmp.value = 0.8;
    FF.oceanMat.uniforms.uEldritch.value = 0;
  }

  // Hide normal runner player/pursuer/sky/track visuals
  P.visible = false;
  D.visible = false;
  skyGroup.visible = false;
  rainLines.visible = false;

  // Reset overlays & screen-space vortex filter
  if (typeof vortexFx !== 'undefined') {
    vortexFx.amt = 0;
    vortexFx.useWorld = false;
  }
  if ($('airHud')) $('airHud').style.display = 'none';
  if ($('solarGlare')) $('solarGlare').style.opacity = '0';
  if ($('uwTint')) $('uwTint').style.opacity = '0';
  if ($('bloodPressure')) $('bloodPressure').style.opacity = '0';
  setEyelids(0);
  $('hudLabel').textContent = 'Altitude';
  $('turnHint').classList.remove('on');
}

function cleanupFreefall() {
  setFallHorizon(false);
  hideSurfaceSwimArms();
  FF.active = false;
  if (typeof vortexFx !== 'undefined') {
    vortexFx.amt = 0;
    vortexFx.useWorld = false;
  }
  if (FF.root) FF.root.visible = false;
  clearFFObstacles();
  clearFFMemories();
  setFFWind(0, 400);
  if ($('airHud')) {
    $('airHud').style.display = 'none';
    $('airHud').classList.remove('low');
  }
  if ($('swimDir')) {
    $('swimDir').textContent = '';
    $('swimDir').className = '';
  }
  if ($('solarGlare')) $('solarGlare').style.opacity = '0';
  if ($('uwTint')) $('uwTint').style.opacity = '0';
  if ($('bloodPressure')) $('bloodPressure').style.opacity = '0';
  setEyelids(0);
  $('turnHint').classList.remove('on');
  $('turnHint').textContent = '';
  P.visible = true;
  D.visible = true;
  if ($('turnHint')) {
    $('turnHint').classList.remove('on', 'invert-warn', 'invert-rec');
    $('turnHint').textContent = '';
  }
  cam.fov = cam.aspect < 1 ? 84 : 68;
  cam.updateProjectionMatrix();
  cam.up.set(0, 1, 0);
  const baseFov = cam.aspect < 1 ? 84 : 68;
  cam.fov = baseFov;
  cam.updateProjectionMatrix();
}

// Reusable math objects
const _ffBaseQ = new THREE.Quaternion();
const _ffTumbleQ = new THREE.Quaternion();
const _ffEuler = new THREE.Euler(0, 0, 0, 'YXZ');
const _ffCamFwd = new THREE.Vector3();
const _ffUp = new THREE.Vector3(0, 1, 0);
const _ffM4 = new THREE.Matrix4();

function updateFreefall(dt) {
  if (typeof updateMixers === 'function') updateMixers(dt);
  const play = state === 'play';
  shake = Math.max(0, shake - dt * 1.5);
  flash = Math.max(0, flash - dt * 2.2);
  if (play) t += dt;

  // Keep normal runner entities hidden
  P.visible = false;
  D.visible = false;

  if (FF.subPhase !== 'surface_swim') hideSurfaceSwimArms();
  if (FF.subPhase === 'fall') {
    updateFFFall(dt, play);
  } else {
    // Guarantee the sky/screen vortex filter is completely OFF as soon as the player touches the water or enters the hospital cutscene
    if (typeof vortexFx !== 'undefined') {
      vortexFx.amt = 0;
      vortexFx.useWorld = false;
    }
    if (FF.subPhase === 'sink' || FF.subPhase === 'swim' || FF.subPhase === 'surface_swim' || FF.subPhase === 'surface_vortex' || FF.subPhase === 'bite' || FF.subPhase === 'blackout') {
      updateFFUnderwater(dt, play);
    } else if (FF.subPhase === 'bed') {
      updateFFBedCutscene(dt);
    }
  }

  $('bar').style.width = (dread * 100).toFixed(0) + '%';
  $('hit').style.opacity = flash.toFixed(2);
}

function updateFFFall(dt, play) {
  const p = 1 - FF.alt / FF.maxAlt; // 0 -> 1

  if (play) {
    // Already near full terminal velocity right from the start
    FF.fallSpeed = 58 + p * 12;
    FF.alt = Math.max(0, FF.alt - FF.fallSpeed * dt);
    dist = FF.maxAlt - FF.alt;
    FF.invertT = Math.max(0, FF.invertT - dt);
    FF.nearMissCueT = Math.max(0, FF.nearMissCueT - dt);

    // Responsive skydiving controls; temporarily inverted after impact with clear HUD feedback
    const invSign = FF.invertT > 0 ? -1 : 1;
    const ix = ((keysDown.arrowright || keysDown.d ? 1 : 0) - (keysDown.arrowleft || keysDown.a ? 1 : 0)) * invSign;
    const iz = ((keysDown.arrowdown || keysDown.s ? 1 : 0) - (keysDown.arrowup || keysDown.w ? 1 : 0)) * invSign;
    const controlFactor = FF.tumbleRecoverT > 0 ? 0.55 : 1.0;
    const windX = Math.sin(t * 2.1) * 1.15 + Math.cos(t * 4.7) * 0.45;
    const windZ = Math.cos(t * 1.8) * 1.0 + Math.sin(t * 4.3) * 0.4;
    FF.vx += (ix * 18.5 * controlFactor + windX - FF.vx * 2.2) * dt;
    FF.vz += (iz * 18.5 * controlFactor + windZ - FF.vz * 2.2) * dt;
    FF.px = Math.max(-8.2, Math.min(8.2, FF.px + FF.vx * dt));
    FF.pz = Math.max(-8.2, Math.min(8.2, FF.pz + FF.vz * dt));

    // Smooth input-driven banking that returns cleanly to 0 when no lateral input is held
    const bankTargetX = ix !== 0 ? ix : Math.max(-0.35, Math.min(0.35, FF.vx * 0.04));
    const bankTargetZ = iz !== 0 ? iz : Math.max(-0.35, Math.min(0.35, FF.vz * 0.04));
    FF.bankX += (bankTargetX - FF.bankX) * Math.min(1, dt * 7.2);
    FF.bankZ += (bankTargetZ - FF.bankZ) * Math.min(1, dt * 7.2);
    FF.limbLagX += (FF.bankX - FF.limbLagX) * Math.min(1, dt * 4.2);
    FF.limbLagZ += (FF.bankZ - FF.limbLagZ) * Math.min(1, dt * 4.2);

    // Guarantee at least one brief wind-gust sky glance around 58% if player dodged everything, so they can see the sun/Ancient One
    if (!FF.sunEntityShown && p >= 0.58 && FF.tumbleRecoverT <= 0) {
      triggerFFTumble(false);
    }

    // Progressive obstacle density: sparse at top (learning) -> dense, aimed dodging near bottom
    if (p < 0.91) {
      FF.spawnTimer -= dt;
      if (FF.spawnTimer <= 0) {
        const aimed = p > 0.28 && rnd() < lerp(0.25, 0.68, p);
        spawnFFObstacle(p, aimed);
        if (p > 0.30 && rnd() < lerp(0.22, 0.78, (p - 0.30) / 0.61)) {
          spawnFFObstacle(p, false);
        }
        if (p > 0.68 && rnd() < 0.42) {
          spawnFFObstacle(p, true);
        }
        FF.spawnTimer = lerp(0.84, 0.25, Math.pow(p, 1.15)) + rnd() * lerp(0.20, 0.09, p);
      }
    }

    // Update obstacles rushing upward toward player
    for (let i = FF.obs.length - 1; i >= 0; i--) {
      const o = FF.obs[i];
      const previousY = o.mesh.position.y;
      o.mesh.position.y += FF.fallSpeed * 0.98 * dt;
      o.mesh.position.x += o.vx * dt;
      o.mesh.position.z += o.vz * dt;
      const rotTarget = o.inner || o.mesh;
      rotTarget.rotation.x += o.rx * dt;
      rotTarget.rotation.y += o.ry * dt;
      rotTarget.rotation.z += o.rz * dt;

      const dx = o.mesh.position.x - FF.px;
      const dz = o.mesh.position.z - FF.pz;
      const hDist = Math.hypot(dx, dz);

      // Each distinct obstacle can hit, even during an existing tumble/inversion.
      if (!o.hit && intersectsFFContactBand(previousY, o.mesh.position.y)) {
        if (hDist < o.radius + 0.58) {
          registerFFImpact(o);
        } else if (!o.nearMissed && hDist < o.radius + 2.35) {
          // Near-miss: thrilling whoosh + slight dread spike, never punished as collision
          o.nearMissed = true;
          FF.nearMissCount++;
          FF.nearMissCueT = 0.85;
          playFFNearMissWhoosh();
          if (!immortal) dread = Math.min(0.88, dread + 0.045);
          if (screenShakeEnabled && !reduceMotion) shake = Math.max(shake, 0.22);
        }
      }

      if (o.mesh.position.y > 42) {
        releaseTrackRoot(o.mesh);
        FF.obs.splice(i, 1);
      }
    }

    // Well-damped recovery so the character smoothly returns upright after a hit/gust (never stuck upside down)
    if (FF.tumbleRecoverT > 0) FF.tumbleRecoverT = Math.max(0, FF.tumbleRecoverT - dt);
    const springK = FF.tumbleRecoverT > 0.6 ? 7.5 : 13.5;
    const damp = FF.tumbleRecoverT > 0.6 ? 3.8 : 6.2;
    FF.tumbleVP += (-springK * FF.tumblePitch - damp * FF.tumbleVP) * dt;
    FF.tumbleVR += (-springK * FF.tumbleRoll - damp * FF.tumbleVR) * dt;
    FF.tumbleVY += (-springK * FF.tumbleYaw - damp * FF.tumbleVY) * dt;
    FF.tumblePitch = Math.max(-1.65, Math.min(1.65, FF.tumblePitch + FF.tumbleVP * dt));
    FF.tumbleRoll = Math.max(-1.25, Math.min(1.25, FF.tumbleRoll + FF.tumbleVR * dt));
    FF.tumbleYaw = Math.max(-0.95, Math.min(0.95, FF.tumbleYaw + FF.tumbleVY * dt));

    // Gentle dread recovery when flying cleanly (slower so hits maintain real tension)
    dread = Math.max(0.18, dread - dt * 0.012);

    // Wind audio intensity rises strongly as altitude drops
    setFFWind(0.11 + Math.pow(p, 1.15) * 0.16, 420 + p * 540);

    // Inversion & near-miss feedback on HUD (clear recovery cue before normalizing)
    const thFall = $('turnHint');
    if (thFall) {
      if (FF.invertT > 0) {
        const recovering = FF.invertT <= FF_INVERT_CONFIG.RECOVERY_FADE_SEC;
        thFall.textContent = recovering
          ? (typeof tUI === 'function' ? tUI('ffRecovering') : '✓ RECOVERING CONTROLS...')
          : ((typeof tUI === 'function' ? tUI('ffInverted') : '⚠ CONTROLS INVERTED') + ` (${FF.invertT.toFixed(1)}s)`);
        thFall.classList.add('on');
        thFall.classList.toggle('invert-warn', !recovering);
        thFall.classList.toggle('invert-rec', recovering);
      } else if (FF.nearMissCueT > 0) {
        thFall.textContent = typeof tUI === 'function' ? tUI('ffNearMiss') : 'CLOSE CALL!';
        thFall.classList.add('on');
        thFall.classList.remove('invert-warn', 'invert-rec');
      } else {
        thFall.classList.remove('on', 'invert-warn', 'invert-rec');
      }
    }

    // Splashdown!
    if (FF.alt <= 0) {
      enterUnderwater();
      return;
    }
  } else {
    setFFWind(0, 400);
  }

  // Animate rushing wind lines (faster & longer as altitude drops)
  for (let i = 0; i < FF.windPos.length; i += 6) {
    const spd = (play ? FF.fallSpeed * (1.35 + p * 0.85) : 22) * dt;
    FF.windPos[i + 1] += spd;
    FF.windPos[i + 4] += spd;
    if (FF.windPos[i + 1] > 45) {
      const y = -45 - rnd() * 20;
      FF.windPos[i + 1] = y;
      FF.windPos[i + 4] = y + 4.8 + p * 4.2;
    }
  }
  FF.windLines.geometry.attributes.position.needsUpdate = true;
  if (FF.windLines && FF.windLines.material) {
    FF.windLines.material.opacity = lerp(0.32, 0.78, p);
  }

  FF.cloudMat.opacity=fallCloudOpacity(p);
  // Animate clouds rushing upward
  for (const cg of FF.clouds) {
    const windStep=play?dt*(reduceMotion?.22:1):0;
    cg.position.y += (play ? FF.fallSpeed * .62 : 12)*dt*(reduceMotion?.55:1);
    cg.position.x+=cg.userData.wind*windStep;
    cg.position.z+=.54*cg.userData.wind*windStep;
    cg.userData.phase+=windStep*.41;
    cg.rotation.y=cg.userData.phase;
    // Keep billows out of the near-camera volume during lateral evasions.
    const clearance=Math.hypot(cg.position.x-FF.px,cg.position.z-FF.pz);
    cg.scale.setScalar(dreamSmooth(6,17,clearance)*dreamSmooth(3,18,Math.abs(cg.position.y-5)));
    if (cg.position.y > 70) {
      cg.position.y = -110 - rnd() * 30;
      const ang = rnd() * Math.PI * 2, rad = 14 + rnd() * 28;
      cg.position.x = Math.cos(ang) * rad;
      cg.position.z = Math.sin(ang) * rad;
    }
  }

  if(FF.dreamVista?.root.visible)updateFreefallDreamVista(dt,p,play);

  // Realistic Deep Ocean & Procedural Maelstrom lifecycle:
  // 0.00..0.30 calm ocean -> 0.30..0.48 maelstrom forms -> 0.48..0.72 peak swirl -> 0.72..0.88 calms down -> 0.88..1.00 calm splashdown
  FF.oceanGroup.visible = true;
  FF.oceanGroup.position.set(FF.px * 0.15, lerp(-185, -1.2, Math.pow(p, 1.32)), FF.pz * 0.15);
  const s01 = v => { const c = Math.max(0, Math.min(1, v)); return c * c * (3 - 2 * c); };
  let mAmt = 0;
  if (p >= 0.30 && p < 0.48) {
    mAmt = s01((p - 0.30) / 0.18);
  } else if (p >= 0.48 && p < 0.72) {
    mAmt = 1.0;
  } else if (p >= 0.72 && p < 0.88) {
    mAmt = 1.0 - s01((p - 0.72) / 0.16);
  }
  FF.maelstromAmt = mAmt;

  // Brief unsettling eldritch pulse inside the maelstrom eye around 60% of the fall
  if (!FF.vortexFlashDone && p >= 0.60 && play) {
    FF.vortexFlashDone = true;
    FF.vortexFlashT = 1.35;
    thump(0.8);
    shake = 0.6;
  }
  let eldritchPulse = 0;
  if (FF.vortexFlashT > 0) {
    FF.vortexFlashT = Math.max(0, FF.vortexFlashT - dt);
    eldritchPulse = Math.max(0, Math.sin(FF.vortexFlashT * 24)) * Math.min(1, FF.vortexFlashT * 1.4);
  }
  if (FF.oceanMat) {
    const u = FF.oceanMat.uniforms;
    u.uTime.value = t;
    u.uVortex.value = mAmt;
    u.uVortexCenter.value.set(0, 0);
    u.uVortexRad.value = lerp(48.0, 92.0, mAmt);
    u.uVortexTwist.value = 5.2;
    u.uFunnelDepth.value = lerp(2.0, 15.0, mAmt);
    u.uWaveAmp.value = 0.75 + mAmt * 0.45;
    u.uEldritch.value = eldritchPulse;
  }
  if (FF.surfSpray) FF.surfSpray.visible = false;

  // Ensure mc_boy GLB is attached as soon as assets finish loading
  if (!FF.boyGlb && typeof ASSETS !== 'undefined' && ASSETS.mc_boy) attachFFModels();

  // Update falling boy body pose: belly-down skydiving, proportional banking & wind-buffeted limbs with lag
  FF.fallBody.visible = !FP;
  FF.fallBody.position.set(FF.px, 0, FF.pz);
  FF.fallBody.rotation.order = 'YXZ';
  FF.fallBody.rotation.set(
    FF.tumblePitch + FF.bankZ * 0.28,
    FF.tumbleYaw - FF.bankX * 0.14,
    FF.tumbleRoll - FF.bankX * 0.44
  );
  // Organic multi-frequency wind flutter (not swimming strokes) + smooth banking lag
  const windA = Math.sin(t * 7.4) * 0.065 + Math.sin(t * 13.2 + 1.1) * 0.032;
  const windB = Math.cos(t * 6.8 + 0.7) * 0.06 + Math.sin(t * 11.9 + 2.3) * 0.028;
  const lagX = FF.limbLagX, lagZ = FF.limbLagZ;
  if (FF.boyBones) {
    const b = FF.boyBones;
    if (b.Spine) {
      b.Spine.bone.rotation.set(b.Spine.base.x - 0.14 - lagZ * 0.08, b.Spine.base.y + lagX * 0.10, b.Spine.base.z - lagX * 0.12);
    }
    if (b.LeftArm) {
      b.LeftArm.bone.rotation.set(
        b.LeftArm.base.x - 0.48 - lagZ * 0.14 + windA,
        b.LeftArm.base.y - 0.38,
        b.LeftArm.base.z + 0.56 + Math.max(0, -lagX) * 0.22 + windB
      );
    }
    if (b.RightArm) {
      b.RightArm.bone.rotation.set(
        b.RightArm.base.x - 0.48 - lagZ * 0.14 + windB,
        b.RightArm.base.y + 0.38,
        b.RightArm.base.z - 0.56 - Math.max(0, lagX) * 0.22 - windA
      );
    }
    if (b.LeftForeArm) {
      b.LeftForeArm.bone.rotation.set(
        b.LeftForeArm.base.x - 0.36 + windB * 1.1,
        b.LeftForeArm.base.y,
        b.LeftForeArm.base.z + 0.28 + windA * 0.9
      );
    }
    if (b.RightForeArm) {
      b.RightForeArm.bone.rotation.set(
        b.RightForeArm.base.x - 0.36 + windA * 1.1,
        b.RightForeArm.base.y,
        b.RightForeArm.base.z - 0.28 - windB * 0.9
      );
    }
    if (b.LeftUpLeg) {
      b.LeftUpLeg.bone.rotation.set(
        b.LeftUpLeg.base.x - 0.14 + lagZ * 0.10 + windA * 0.7,
        b.LeftUpLeg.base.y,
        b.LeftUpLeg.base.z + 0.16 - lagX * 0.08
      );
    }
    if (b.RightUpLeg) {
      b.RightUpLeg.bone.rotation.set(
        b.RightUpLeg.base.x - 0.14 + lagZ * 0.10 + windB * 0.7,
        b.RightUpLeg.base.y,
        b.RightUpLeg.base.z - 0.16 - lagX * 0.08
      );
    }
    if (b.LeftLeg) {
      b.LeftLeg.bone.rotation.set(b.LeftLeg.base.x + 0.48 + windB * 0.8, b.LeftLeg.base.y, b.LeftLeg.base.z);
    }
    if (b.RightLeg) {
      b.RightLeg.bone.rotation.set(b.RightLeg.base.x + 0.48 + windA * 0.8, b.RightLeg.base.y, b.RightLeg.base.z);
    }
  } else {
    FF.fallArmL.rotation.z = -0.45 - Math.max(0, -lagX) * 0.18 + windA;
    FF.fallArmR.rotation.z = 0.45 + Math.max(0, lagX) * 0.18 - windB;
    FF.fallArmL.rotation.y = 0.28 + windB * 0.8;
    FF.fallArmR.rotation.y = -0.28 - windA * 0.8;
    FF.fallLegL.rotation.x = 0.18 + windA * 0.9;
    FF.fallLegR.rotation.x = 0.18 + windB * 0.9;
  }

  // Camera: looks straight down (-Y) behind the falling boy, and spins/tilts with the body on hit!
  // Build base orientation looking straight down (-Y) with screen-up = (0, 0, -1)
  _ffM4.lookAt(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, -1, 0), new THREE.Vector3(0, 0, -1));
  _ffBaseQ.setFromRotationMatrix(_ffM4);
  _ffEuler.set(FF.tumblePitch, FF.tumbleYaw, FF.tumbleRoll, 'YXZ');
  _ffTumbleQ.setFromEuler(_ffEuler);
  cam.quaternion.copy(_ffBaseQ).multiply(_ffTumbleQ);

  // Place camera behind the player along the camera's local +Z (so when tumbling, the world spins around!)
  const camDist = FP ? 0.15 : 5.4;
  const backVec = new THREE.Vector3(0, 0, camDist).applyQuaternion(cam.quaternion);
  cam.position.set(
    FF.px + backVec.x + (rnd() - 0.5) * (0.08 + shake * 0.55),
    backVec.y + (rnd() - 0.5) * (0.08 + shake * 0.55),
    FF.pz + backVec.z + (rnd() - 0.5) * (0.08 + shake * 0.55)
  );

  // High FOV for intense terminal-velocity rush (respects reduceMotion setting!)
  const dynFov = (typeof reduceMotion !== 'undefined' && reduceMotion) ? 0 : (p * 11.5);
  const targetFov = (cam.aspect < 1 ? 90 : 80) + dynFov;
  cam.fov += (targetFov - cam.fov) * Math.min(1, dt * 6);
  cam.updateProjectionMatrix();

  // Solar Glare & Sky Brightness when looking upward toward the sun!
  _ffCamFwd.set(0, 0, -1).applyQuaternion(cam.quaternion);
  const sunDot = Math.max(0, _ffCamFwd.dot(_ffUp)); // 1 when looking straight up at sun
  const glare = Math.pow(sunDot, 1.5);
  if ($('solarGlare')) $('solarGlare').style.opacity = (glare * 0.96).toFixed(3);

  // Sky vortex filter ONLY while falling and looking up toward the sky/sun (immediately removed upon touching water)
  if (typeof vortexFx !== 'undefined') {
    if (sunDot > 0.18 && FF.alt > 20) {
      vortexFx.useWorld = true;
      vortexFx.worldPos.set(0, 145, 0);
      vortexFx.amt = Math.min(0.65, (sunDot - 0.18) * 0.95);
      vortexFx.scale = 0.62;
      vortexFx.time = t;
      vortexFx.dread = dread;
    } else {
      vortexFx.amt = 0;
      vortexFx.useWorld = false;
    }
  }

  // Ancient One silhouette in front of the sun
  if (FF.sunEntityT > 0) {
    FF.sunEntityT = Math.max(0, FF.sunEntityT - dt);
    const vis = Math.sin((FF.sunEntityT / 1.25) * Math.PI) * 0.27;
    FF.sunEntity.visible = vis > 0.01;
    FF.sunEntity.userData.mat.opacity = vis;
    FF.sunEntity.rotation.y += dt * 0.5;
  } else {
    FF.sunEntity.visible = false;
  }

  // Dynamic fog & sky luminosity (bright blinding sky when looking up, deeper ocean-mist below)
  const fogBase = new THREE.Color(0x6d8aa6).lerp(new THREE.Color(0x0f2d46), Math.max(0, (p - 0.25) * 0.95));
  if (glare > 0.05) fogBase.lerp(new THREE.Color(0xfff5dc), glare * 0.85);
  if (eldritchPulse > 0.1) fogBase.lerp(new THREE.Color(0x3a0b16), eldritchPulse * 0.45);
  scene.background.copy(fogBase);
  scene.fog.color.copy(fogBase);
  scene.fog.density = lerp(0.0115, 0.0036, Math.pow(p, 0.85)) * (1 - glare * 0.55);
  if (FF.oceanMat) {
    FF.oceanMat.uniforms.uFogColor.value.copy(fogBase);
    FF.oceanMat.uniforms.uFogDensity.value = scene.fog.density*(.62+.38*s01(p/.53));
  }
  hemi.intensity = 1.05 + glare * 1.45;

  // HUD
  $('hudLabel').textContent = 'Altitude';
  $('dist').textContent = Math.ceil(FF.alt).toLocaleString() + ' m';
  $('pbar').style.width = (p * 100).toFixed(1) + '%';
  $('vig').style.opacity = (0.18 + dread * 0.65 - glare * 0.15).toFixed(2);
}

function enterUnderwater() {
  clearFFObstacles();
  populateUnderwaterMemories();
  attachFFModels();
  FF.subPhase = 'sink';
  FF.subT = 0;
  FF.uwY = -0.5;
  FF.uwVy = -26.0;
  FF.uwX = 0;
  FF.uwZ = 0;
  FF.air = 1.0;

  FF.fallGroup.visible = false;
  FF.oceanGroup.visible = false;
  if (FF.islandGroup) {
    FF.islandGroup.visible = false;
    FF.islandGroup.rotation.set(0, 0, 0);
  }
  if (typeof vortexFx !== 'undefined') {
    vortexFx.amt = 0;
    vortexFx.useWorld = false;
  }
  FF.uwGroup.visible = true;
  FF.uwBiteGroup.visible = false;
  FF.uwLegsGroup.visible = false;
  FF.uwPitch = -0.18;
  // Move player body into underwater group so the swimmer is clearly visible & lit during the climb
  if (FF.fallBody && FF.uwGroup) {
    FF.uwGroup.add(FF.fallBody);
    FF.fallBody.visible = false; // shown once swim phase begins
  }
  if ($('solarGlare')) $('solarGlare').style.opacity = '0';
  if ($('uwTint')) $('uwTint').style.opacity = '1';
  if ($('bloodPressure')) $('bloodPressure').style.opacity = '0';
  setFFWind(0.06, 170);
  playFFSplash();
  flash = 0.85;
  shake = 0.95;

  scene.background.setHex(0x07293c);
  scene.fog.color.setHex(0x07293c);
  scene.fog.density = 0.034;
  hemi.color.setHex(0x8ce2f8);
  hemi.groundColor.setHex(0x0a2538);
  hemi.intensity = 1.26;
  FF.uwCamY = FF.uwY - 0.5;
  if ($('turnHint')) {
    $('turnHint').classList.remove('on', 'invert-warn', 'invert-rec');
    $('turnHint').textContent = '';
  }
  cam.fov = cam.aspect < 1 ? 84 : 68;
  cam.updateProjectionMatrix();
  cam.up.set(0, 1, 0);
}

// Shared forward input remains held across underwater/surface phase changes.
function ffSwimForwardHeld() {
  return !!(keysDown.arrowup || keysDown.w || keysDown[' '] ||
    (typeof isFreefallSwimTouchHeld === 'function' && isFreefallSwimTouchHeld()));
}

function stepFFSurfaceSwim(dt) {
  const fwd = (ffSwimForwardHeld() ? 1 : 0) - (keysDown.arrowdown || keysDown.s ? 1 : 0);
  const lr = (keysDown.arrowright || keysDown.d ? 1 : 0) - (keysDown.arrowleft || keysDown.a ? 1 : 0);
  if (lr !== 0) FF.surfSwimYaw -= lr * dt * 1.05;
  const fx = -Math.sin(FF.surfSwimYaw), fz = -Math.cos(FF.surfSwimYaw);
  const rx = Math.cos(FF.surfSwimYaw), rz = -Math.sin(FF.surfSwimYaw);
  const speedScale = 1.15; // Shorten the approach to the island without changing its distance or timeout.
  FF.uwX += (fx * fwd * 2.15 + rx * lr * 1.45) * speedScale * dt;
  FF.uwZ += (fz * fwd * 2.15 + rz * lr * 1.45) * speedScale * dt;
  FF.swimKickT += dt * (fwd !== 0 || lr !== 0 ? 5.8 : 2.2);
  FF.air = Math.min(1.0, FF.air + dt * 0.42);
}

function updateFFUnderwater(dt, play) {
  FF.subT += dt;

  // Drift floating memory items slowly in the underwater current
  for (const it of FF.uwMemItems) {
    it.mesh.position.y = it.baseY + Math.sin(t * 1.1 + it.ph) * 0.45;
    it.mesh.rotation.x += it.spinX * dt;
    it.mesh.rotation.y += it.spinY * dt;
  }

  // Animate rippling Snell's Window water surface & swaying volumetric sunbeams overhead
  if (FF.uwSurfMat) {
    FF.uwSurfMat.uniforms.uTime.value = t;
    FF.uwSurfMat.uniforms.uCenter.value.set(FF.uwX, FF.uwZ - 3.5);
  }
  if (FF.uwShafts && FF.uwShafts.length) {
    for (let i = 0; i < FF.uwShafts.length; i++) {
      const sh = FF.uwShafts[i], d = sh.userData;
      sh.position.x = FF.uwX + d.ox + Math.sin(t * 0.65 + d.ph) * 0.6;
      sh.position.z = FF.uwZ - 3.5 + d.oz + Math.cos(t * 0.55 + d.ph) * 0.6;
      sh.rotation.z = -d.ox * 0.035 + Math.sin(t * 0.8 + d.ph) * 0.03;
    }
  }

  // Rising micro-bubbles & larger glossy wobbling air bubbles
  for (let i = 0; i < FF.uwBubblePos.length; i += 3) {
    FF.uwBubblePos[i] += Math.sin(t * 2.2 + i) * 0.25 * dt;
    FF.uwBubblePos[i + 1] += (3.8 + (i % 5) * 0.45) * dt;
    if (FF.uwBubblePos[i + 1] > -0.15) {
      const spread = i < 900 ? 7.5 : 22;
      FF.uwBubblePos[i + 1] = FF.uwY - 4 - rnd() * 10;
      FF.uwBubblePos[i] = FF.uwX + (rnd() - 0.5) * spread;
      FF.uwBubblePos[i + 2] = FF.uwZ - 2.5 + (rnd() - 0.5) * spread;
    }
  }
  FF.uwBubbles.geometry.attributes.position.needsUpdate = true;

  if (FF.uwBigBubbles && FF.uwBigBubblePos) {
    for (let i = 0; i < FF.uwBigBubblePos.length; i += 3) {
      FF.uwBigBubblePos[i] += Math.sin(t * 3.1 + i * 0.7) * 0.45 * dt;
      FF.uwBigBubblePos[i + 1] += (2.9 + (i % 4) * 0.45) * dt;
      if (FF.uwBigBubblePos[i + 1] > -0.15) {
        FF.uwBigBubblePos[i + 1] = FF.uwY - 3 - rnd() * 8;
        FF.uwBigBubblePos[i] = FF.uwX + (rnd() - 0.5) * 7.5;
        FF.uwBigBubblePos[i + 2] = FF.uwZ - 3.0 + (rnd() - 0.5) * 7.5;
      }
    }
    FF.uwBigBubbles.geometry.attributes.position.needsUpdate = true;
  }

  if (FF.subPhase === 'sink') {
    // Sink deeper into the memory-filled abyss so the climb to the surface lasts longer
    FF.uwVy += (0 - FF.uwVy) * Math.min(1, dt * 1.1);
    FF.uwY += FF.uwVy * dt;
    const lookPitch = lerp(-0.35, 0.34, Math.min(1, FF.subT / 2.8));
    cam.position.set(FF.uwX + Math.sin(t * 2) * 0.15, FF.uwY, FF.uwZ);
    cam.lookAt(FF.uwX + Math.sin(t * 0.9) * 1.4, FF.uwY + Math.sin(lookPitch) * 10, FF.uwZ - 10);
    cam.rotateZ(Math.sin(t * 1.5) * 0.08);

    $('hudLabel').textContent = typeof tUI === 'function' ? tUI('hudDepth') : 'Depth';
    $('dist').textContent = Math.abs(Math.floor(FF.uwY)) + ' m';
    $('pbar').style.width = '100%';
    $('vig').style.opacity = '0.45';

    if (FF.subT >= 2.95) {
      FF.subPhase = 'swim';
      FF.subT = 0;
      FF.uwVy = 0;
      if ($('airHud')) $('airHud').style.display = 'block';
    }
    return;
  }

  if (FF.subPhase === 'swim') {
    const th = $('turnHint');
    const mode = typeof lastInputMode !== 'undefined' ? lastInputMode : 'kb';
    const hintKey = mode === 'touch' ? 'hintSwimUpTouch' : mode === 'gp' ? 'hintSwimUpGp' : 'hintSwimUp';
    th.textContent = typeof tUI === 'function' ? tUI(hintKey) : 'HOLD W / ↑ / SPACE TO SWIM UP';
    th.classList.add('on');

    const up = play && ffSwimForwardHeld();
    const lr = play ? ((keysDown.arrowright || keysDown.d ? 1 : 0) - (keysDown.arrowleft || keysDown.a ? 1 : 0)) : 0;

    if (play) {
      if (up) {
        FF.swimKickT += dt * 8.6;
        FF.uwVy += (3.85 - FF.uwVy) * Math.min(1, dt * 5.2);
      } else {
        FF.swimKickT += dt * 1.4;
        FF.uwVy += (-1.35 - FF.uwVy) * Math.min(1, dt * 3.8);
      }
      FF.uwX = Math.max(-5.5, Math.min(5.5, FF.uwX + lr * 4.2 * dt));
      FF.uwY = Math.min(-0.1, Math.max(-52, FF.uwY + FF.uwVy * dt));

      // Sliding/push-out collision against floating underwater furniture (never traps the player!)
      const swimZ = FF.uwZ - 2.4;
      for (const it of FF.uwMemItems) {
        const mp = it.mesh.position;
        const rMin = (it.rad || 1.35) + 0.72;
        const dx = FF.uwX - mp.x;
        const dy = FF.uwY - mp.y;
        const dz = swimZ - mp.z;
        const dist3 = Math.hypot(dx, dy, dz);
        if (dist3 < rMin && dist3 > 0.001) {
          const pen = rMin - dist3;
          // Push smoothly sideways around the obstacle; if holding UP, also slide upward cleanly
          const sidePush = Math.abs(dx) > 0.08 ? Math.sign(dx) : (FF.uwX >= 0 ? -1 : 1);
          FF.uwX = Math.max(-5.5, Math.min(5.5, FF.uwX + sidePush * Math.max(pen * 0.9, 2.8 * dt)));
          if (up) {
            FF.uwY = Math.min(-0.1, FF.uwY + Math.max(0.6, pen * 0.45) * dt * 2.5);
          }
        }
      }

      // Drain air steadily — Ctrl+I (immortal) grants infinite air and prevents drowning
      if (immortal) {
        FF.air = 1.0;
      } else {
        FF.air = Math.max(0, FF.air - dt * 0.056);
        if (FF.air <= 0) {
          updateAirHud();
          setEyelids(1);
          flash = 0.85;
          shake = 0.8;
          if (FF.fallBody) FF.fallBody.visible = false;
          die(typeof tUI === 'function' ? tUI('drownDead') : 'DROWNED', 'drown');
          return;
        }
      }

      // Heartbeat & muffled underwater pressure accelerate as air runs low (synced with .low air bar)
      if (FF.air < 0.35) {
        const lowFrac = Math.max(0, Math.min(1, FF.air / 0.35));
        setFFWind(0.09 + (1 - lowFrac) * 0.10, lerp(105, 195, lowFrac));
      } else {
        setFFWind(0.055, 220);
      }
      hb -= dt;
      if (hb <= 0) {
        thump(0.20 + (1 - FF.air) * 0.48);
        hb = Math.max(0.32, 0.92 - (1 - FF.air) * 0.58);
      }

      // Player actually reaches the water surface and breaks through into open water — a distant island beckons!
      if (FF.uwY >= -0.3) {
        FF.subPhase = 'surface_swim';
        FF.subT = 0;
        FF.uwY = 0.78;
        FF.surfSwimYaw = 0;
        FF.maelstromAmt = 0;
        FF.islandX = FF.uwX;
        FF.islandZ = FF.uwZ - 290;
        setFallHorizon(true);
        if (FF.fallBody) FF.fallBody.visible = false;
        FF.uwGroup.visible = false;
        FF.oceanGroup.visible = true;
        FF.oceanGroup.position.set(FF.uwX, 0, FF.uwZ);
        if (FF.islandGroup) {
          FF.islandGroup.position.set(FF.islandX, -0.4, FF.islandZ);
          FF.islandGroup.visible = true;
        }
        if (FF.surfSpray) FF.surfSpray.visible = false;
        th.classList.remove('on');
        if ($('airHud')) $('airHud').classList.remove('low');
        if ($('swimDir')) { $('swimDir').textContent = ''; $('swimDir').className = ''; }
        playFFSplash();
        if ($('uwTint')) $('uwTint').style.opacity = '0';
        return;
      }
    }

    // Immediate visual feedback: swimmer tilts sharply upward & kicks with bubble trail when holding UP, relaxes & sinks when released
    const targetUwPitch = up ? 0.62 : -0.22;
    FF.uwPitch += (targetUwPitch - FF.uwPitch) * Math.min(1, dt * 7.5);
    const swimZ = FF.uwZ - 2.1;
    if (FF.fallBody) {
      FF.fallBody.visible = !FP;
      FF.fallBody.position.set(FF.uwX, FF.uwY, swimZ);
      FF.fallBody.rotation.order = 'YXZ';
      FF.fallBody.rotation.set(FF.uwPitch, lr * -0.22, -lr * 0.25 + Math.cos(FF.swimKickT * 0.5) * (up ? 0.08 : 0.02));
      const stroke = Math.sin(FF.swimKickT);
      const kick = Math.sin(FF.swimKickT * 1.35);
      if (FF.boyBones) {
        const b = FF.boyBones;
        const amp = up ? 1.0 : 0.18;
        if (b.LeftArm) b.LeftArm.bone.rotation.set(b.LeftArm.base.x - (up ? 0.85 : 0.2) + stroke * 0.52 * amp, b.LeftArm.base.y - 0.2, b.LeftArm.base.z + 0.35 + Math.cos(FF.swimKickT) * 0.32 * amp);
        if (b.RightArm) b.RightArm.bone.rotation.set(b.RightArm.base.x - (up ? 0.85 : 0.2) - stroke * 0.52 * amp, b.RightArm.base.y + 0.2, b.RightArm.base.z - 0.35 - Math.cos(FF.swimKickT) * 0.32 * amp);
        if (b.LeftUpLeg) b.LeftUpLeg.bone.rotation.set(b.LeftUpLeg.base.x + kick * 0.42 * amp, b.LeftUpLeg.base.y, b.LeftUpLeg.base.z + 0.08);
        if (b.RightUpLeg) b.RightUpLeg.bone.rotation.set(b.RightUpLeg.base.x - kick * 0.42 * amp, b.RightUpLeg.base.y, b.RightUpLeg.base.z - 0.08);
        if (b.LeftLeg) b.LeftLeg.bone.rotation.set(b.LeftLeg.base.x + 0.25 + Math.abs(kick) * 0.22 * amp, b.LeftLeg.base.y, b.LeftLeg.base.z);
        if (b.RightLeg) b.RightLeg.bone.rotation.set(b.RightLeg.base.x + 0.25 + Math.abs(kick) * 0.22 * amp, b.RightLeg.base.y, b.RightLeg.base.z);
      }
    }
    if (FF.uwPlayerLight) {
      FF.uwPlayerLight.position.set(FF.uwX + 0.4, FF.uwY + 1.0, swimZ + 1.5);
      FF.uwPlayerLight.intensity = up ? 3.5 : 2.7;
    }

    // Emit continuous rising bubble stream from the swimmer when holding UP
    if (FF.uwTrailBubbles && FF.uwTrailPos) {
      const emitN = up ? 3 : 0;
      for (let e = 0; e < emitN; e++) {
        const idx = FF.uwTrailIdx;
        FF.uwTrailIdx = (FF.uwTrailIdx + 1) % FF.uwTrailVel.length;
        FF.uwTrailPos[idx * 3] = FF.uwX + (rnd() - 0.5) * 0.95;
        FF.uwTrailPos[idx * 3 + 1] = FF.uwY - 0.35 + (rnd() - 0.5) * 0.6;
        FF.uwTrailPos[idx * 3 + 2] = swimZ + (rnd() - 0.5) * 0.7;
        FF.uwTrailVel[idx].vx = (rnd() - 0.5) * 0.7;
        FF.uwTrailVel[idx].vy = 3.2 + rnd() * 2.4;
        FF.uwTrailVel[idx].vz = (rnd() - 0.5) * 0.5;
        FF.uwTrailVel[idx].life = 0.85 + rnd() * 0.65;
      }
      for (let i = 0; i < FF.uwTrailVel.length; i++) {
        const v = FF.uwTrailVel[i];
        if (v.life > 0) {
          v.life -= dt;
          FF.uwTrailPos[i * 3] += (v.vx + Math.sin(t * 4 + i) * 0.25) * dt;
          FF.uwTrailPos[i * 3 + 1] += v.vy * dt;
          FF.uwTrailPos[i * 3 + 2] += v.vz * dt;
          if (v.life <= 0 || FF.uwTrailPos[i * 3 + 1] > -0.1) {
            v.life = 0;
            FF.uwTrailPos[i * 3 + 1] = -999;
          }
        }
      }
      FF.uwTrailBubbles.geometry.attributes.position.needsUpdate = true;
    }

    // Camera: smooth 3rd-person framing keeping the swimmer centered & well-proportioned while showing the sunlit surface above
    const strokeBob = Math.sin(FF.swimKickT) * (up ? 0.12 : 0.04);
    const targetCamY = FF.uwY - 0.55;
    FF.uwCamY += (targetCamY - FF.uwCamY) * Math.min(1, dt * 6.5);
    if (FP) {
      cam.position.set(FF.uwX, FF.uwY + strokeBob, FF.uwZ);
      cam.lookAt(FF.uwX * 0.8, FF.uwY + (up ? 14.0 : 8.0), FF.uwZ - 3.6);
    } else {
      const camBack = cam.aspect < 1 ? 1.45 : 1.05;
      cam.position.set(FF.uwX, FF.uwCamY + strokeBob * 0.5, FF.uwZ + camBack);
      cam.lookAt(FF.uwX, FF.uwCamY + (up ? 1.45 : 0.85), swimZ - 1.2);
    }
    cam.rotateZ(Math.cos(FF.swimKickT * 0.5) * (up ? 0.04 : 0.012));

    // HUD direction indicator (rising vs sinking) + crisp 0.1m depth readout
    const dirEl = $('swimDir');
    if (dirEl) {
      if (up) {
        dirEl.textContent = typeof tUI === 'function' ? tUI('swimRising') : '▲ RISING';
        dirEl.className = 'rising';
      } else {
        dirEl.textContent = typeof tUI === 'function' ? tUI('swimSinking') : '▼ SINKING';
        dirEl.className = 'sinking';
      }
    }

    updateAirHud();
    $('hudLabel').textContent = typeof tUI === 'function' ? tUI('hudDepth') : 'Depth';
    $('dist').textContent = Math.abs(FF.uwY).toFixed(1) + ' m';
    $('pbar').style.width = Math.max(0, Math.min(100, (1 - Math.abs(FF.uwY) / 48) * 100)).toFixed(1) + '%';
    $('vig').style.opacity = (0.30 + (1 - FF.air) * 0.58).toFixed(2);
    return;
  }

  if (FF.subPhase === 'surface_swim') {
    // Player swims toward the distant safe-space island for ~2 minutes (120s) before the maelstrom restarts!
    const SWIM_DUR = 120.0;
    const th = $('turnHint');
    const mode = typeof lastInputMode !== 'undefined' ? lastInputMode : 'kb';
    const hintKey = mode === 'touch' ? 'hintSwimIslandTouch' : mode === 'gp' ? 'hintSwimIslandGp' : 'hintSwimIsland';
    th.textContent = typeof tUI === 'function' ? tUI(hintKey) : 'SWIM TOWARD THE ISLAND — HOLD TO SWIM';
    th.classList.add('on');

    if (play) stepFFSurfaceSwim(dt);
    updateAirHud();

    // Warm hopeful horizon & clear enough mist so the distant island steadily approaches as you swim
    const distToIsland = Math.hypot(FF.islandX - FF.uwX, FF.islandZ - FF.uwZ);
    const approach = Math.max(0, Math.min(1, 1 - (distToIsland - 45) / 245));
    const skyCol = new THREE.Color(0x7ca6c2).lerp(new THREE.Color(0x9bc0d4), approach * 0.65);
    scene.background.copy(skyCol);
    scene.fog.color.copy(skyCol);
    scene.fog.density = lerp(0.0029, 0.0022, approach);
    hemi.color.setHex(0xd6ecfa);
    hemi.groundColor.setHex(0x0c314e);
    hemi.intensity = 1.25;

    FF.oceanGroup.visible = true;
    FF.oceanGroup.position.set(FF.uwX, 0, FF.uwZ);
    if (FF.islandGroup) {
      FF.islandGroup.visible = true;
      FF.islandGroup.position.set(FF.islandX, -0.4, FF.islandZ);
    }
    if (FF.oceanMat) {
      const u = FF.oceanMat.uniforms;
      u.uTime.value = t;
      u.uVortex.value = 0;
      u.uWaveAmp.value = 0.48;
      u.uEldritch.value = 0;
      u.uFogColor.value.copy(skyCol);
      u.uFogDensity.value = scene.fog.density;
    }

    const waveBob = Math.sin(t * 2.0) * 0.14 + Math.sin(FF.swimKickT) * 0.065;
    const eyeY = lerp(0.35, 0.95, Math.min(1, FF.subT / 0.55)) + waveBob;
    const fx = -Math.sin(FF.surfSwimYaw), fz = -Math.cos(FF.surfSwimYaw);
    cam.position.set(FF.uwX, eyeY, FF.uwZ);
    cam.lookAt(FF.uwX + fx * 30, eyeY - 0.35, FF.uwZ + fz * 30);
    cam.rotateZ(Math.cos(FF.swimKickT * 0.5) * 0.03);
    updateSurfaceSwimArms();

    setFFWind(0.07, 340);
    $('hudLabel').textContent = typeof tUI === 'function' ? tUI('hudIsland') : 'Island';
    $('dist').textContent = Math.max(0, Math.round(distToIsland)) + ' m';
    $('pbar').style.width = (approach * 100).toFixed(1) + '%';
    $('vig').style.opacity = '0.14';

    // After ~2 minutes of swimming (or once the player gets tantalizingly close to the shore), the maelstrom restarts!
    if (FF.subT >= SWIM_DUR || distToIsland <= 42) {
      FF.subPhase = 'surface_vortex';
      hideSurfaceSwimArms();
      FF.subT = 0;
      // Spawn the restarting maelstrom horizontally right between the player and the island
      const toIX = (FF.islandX - FF.uwX) / Math.max(1, distToIsland);
      const toIZ = (FF.islandZ - FF.uwZ) / Math.max(1, distToIsland);
      FF.vortexCenterX = FF.uwX + toIX * 26.0;
      FF.vortexCenterZ = FF.uwZ + toIZ * 26.0;
      if (FF.surfSpray) {
        FF.surfSpray.visible = true;
        FF.surfSpray.material.opacity = 0;
      }
      thump(0.85);
      shake = 0.52;
    }
    return;
  }

  if (FF.subPhase === 'surface_vortex') {
    // 10 full seconds: maelstrom restarts horizontally, pulls player in, and sinks them deep into the spinning funnel BEFORE the creature grabs them!
    const PULL_DUR = 10.0;
    const vp = Math.min(1, FF.subT / PULL_DUR);
    const s01 = v => { const c = Math.max(0, Math.min(1, v)); return c * c * (3 - 2 * c); };
    const mAmt = s01(FF.subT / 2.2);
    const sinkP = s01((FF.subT - 3.2) / 6.8); // 3.2s..10.0s: actively sinking down inside the vortex!
    FF.maelstromAmt = mAmt;

    const th = $('turnHint');
    th.textContent = typeof tUI === 'function' ? tUI('hintVortexPull') : 'THE MAELSTROM IS PULLING YOU IN!';
    th.classList.add('on');

    const toVX = FF.vortexCenterX - FF.uwX;
    const toVZ = FF.vortexCenterZ - FF.uwZ;
    const dV = Math.max(0.001, Math.hypot(toVX, toVZ));
    const dirX = toVX / dV, dirZ = toVZ / dV;
    const tanX = -dirZ, tanZ = dirX;

    if (play) {
      // Player tries to swim away, but the horizontal maelstrom suction steadily overpowers them
      const fwd = (ffSwimForwardHeld() ? 1 : 0) - (keysDown.arrowdown || keysDown.s ? 1 : 0);
      const lr = (keysDown.arrowright || keysDown.d ? 1 : 0) - (keysDown.arrowleft || keysDown.a ? 1 : 0);
      const fx = -Math.sin(FF.surfSwimYaw), fz = -Math.cos(FF.surfSwimYaw);
      const rx = Math.cos(FF.surfSwimYaw), rz = -Math.sin(FF.surfSwimYaw);
      const resistX = (fx * fwd + rx * lr) * 2.2 * (1 - vp * 0.72);
      const resistZ = (fz * fwd + rz * lr) * 2.2 * (1 - vp * 0.72);

      // Pull horizontally toward the funnel center, then spiral tightly as they sink inside it
      const targetPull = dV > 4.2 ? lerp(2.0, 9.2, vp) : 0.4;
      const swirlSpd = lerp(2.0, 5.4, mAmt);
      FF.uwX += (dirX * targetPull + tanX * swirlSpd + resistX) * dt;
      FF.uwZ += (dirZ * targetPull + tanZ * swirlSpd + resistZ) * dt;
      FF.swimKickT += dt * (6.8 + vp * 4.5);
      if (sinkP > 0.05) {
        FF.air = Math.max(0.18, FF.air - dt * 0.095);
        updateAirHud();
      }
    }

    // Darken sky into deep storm / underwater twilight as the player sinks inside the maelstrom
    const skyCol = new THREE.Color(0x7ca6c2)
      .lerp(new THREE.Color(0x162b3d), mAmt * 0.85)
      .lerp(new THREE.Color(0x051c2c), sinkP * 0.92);
    scene.background.copy(skyCol);
    scene.fog.color.copy(skyCol);
    scene.fog.density = lerp(0.004, 0.028, sinkP * 0.75 + mAmt * 0.25);
    hemi.intensity = lerp(1.25, 0.48, sinkP * 0.7 + mAmt * 0.3);

    FF.oceanGroup.visible = true;
    FF.oceanGroup.position.set(FF.uwX, 0, FF.uwZ);
    const vRad = lerp(20.0, 44.0, mAmt);
    const fDepth = lerp(3.0, 18.0, mAmt);
    if (FF.oceanMat) {
      const u = FF.oceanMat.uniforms;
      u.uTime.value = t;
      u.uVortex.value = mAmt;
      u.uVortexCenter.value.set(FF.vortexCenterX, FF.vortexCenterZ);
      u.uVortexRad.value = vRad;
      u.uVortexTwist.value = 6.6;
      u.uFunnelDepth.value = fDepth;
      u.uWaveAmp.value = 0.55 + mAmt * 0.6;
      u.uEldritch.value = Math.max(0, (vp - 0.55) * 1.4);
      u.uFogColor.value.copy(skyCol);
      u.uFogDensity.value = scene.fog.density;
    }

    // Swirling sea-spray particles rising around the horizontal maelstrom rim
    if (FF.surfSpray) {
      FF.surfSpray.visible = true;
      FF.surfSpray.position.set(FF.vortexCenterX - FF.uwX, 0.3, FF.vortexCenterZ - FF.uwZ);
      FF.surfSpray.rotation.y += dt * (2.0 + mAmt * 3.6);
      FF.surfSpray.material.opacity = mAmt * (1 - sinkP * 0.45) * 0.78;
    }

    // The restarting maelstrom literally engulfs & swallows the safe-space island into the abyss!
    if (FF.islandGroup && FF.islandGroup.visible) {
      const swallowP = s01(FF.subT / 6.2);
      const ix = lerp(FF.islandX, FF.vortexCenterX, swallowP * 0.85);
      const iz = lerp(FF.islandZ, FF.vortexCenterZ, swallowP * 0.85);
      const iy = lerp(-0.4, -30.0, swallowP * swallowP);
      FF.islandGroup.position.set(ix, iy, iz);
      FF.islandGroup.rotation.y += dt * (0.25 + swallowP * 1.65);
      FF.islandGroup.rotation.x = swallowP * 0.42;
      FF.islandGroup.rotation.z = Math.sin(t * 2.4) * 0.14 * swallowP + swallowP * 0.28;
      if (swallowP >= 0.99) FF.islandGroup.visible = false;
    }

    // Descend down the funnel wall and beneath the churning water during the 10s vortex sink
    const rn = dV / Math.max(1, vRad);
    const funnelDip = mAmt * fDepth * Math.exp(-rn * rn * 4.5);
    const waveBob = Math.sin(t * 4.8) * 0.18 * (1 - sinkP * 0.5);
    FF.uwY = lerp(0.92 - funnelDip * 0.45, -11.5, sinkP) + waveBob;
    const jtr = (0.08 + vp * 0.14);
    cam.position.set(FF.uwX + (rnd() - 0.5) * jtr, FF.uwY, FF.uwZ + (rnd() - 0.5) * jtr);
    const lookY = lerp(-funnelDip * 0.45 - 1.0 * mAmt, FF.uwY + 3.2, sinkP);
    cam.lookAt(FF.vortexCenterX, lookY, FF.vortexCenterZ);
    cam.rotateZ(Math.sin(t * 5.2) * (0.09 + sinkP * 0.12) * mAmt);

    if ($('uwTint')) $('uwTint').style.opacity = (sinkP * 0.92).toFixed(3);

    // Heartbeat & roaring water suction
    setFFWind(0.10 + mAmt * 0.16, lerp(360, 175, sinkP));
    hb -= dt;
    if (hb <= 0) {
      thump(0.32 + vp * 0.48);
      hb = Math.max(0.36, 0.85 - vp * 0.45);
    }

    $('hudLabel').textContent = typeof tUI === 'function' ? tUI(sinkP > 0.25 ? 'hudDepth' : 'hudSurface') : (sinkP > 0.25 ? 'Depth' : 'Surface');
    $('dist').textContent = (sinkP > 0.25 ? Math.max(1, Math.abs(Math.floor(FF.uwY))) : Math.max(0, Math.round(dV))) + ' m';
    $('pbar').style.width = ((1 - vp) * 100).toFixed(1) + '%';
    $('vig').style.opacity = (0.22 + vp * 0.50).toFixed(2);

    // After ~10 seconds sinking inside the maelstrom, the Ancient One lunges out and clamps onto the player!
    if (FF.subT >= PULL_DUR) {
      setFallHorizon(false);
      FF.subPhase = 'bite';
      FF.subT = 0;
      FF.uwY = Math.min(-10.0, FF.uwY);
      FF.oceanGroup.visible = false;
      if (FF.islandGroup) FF.islandGroup.visible = false;
      if (FF.surfSpray) FF.surfSpray.visible = false;
      FF.uwGroup.visible = true;
      FF.uwLegsGroup.visible = true;
      FF.uwBiteGroup.visible = true;
      if ($('uwTint')) $('uwTint').style.opacity = '1';
      flash = 0.95;
      shake = 1.0;
      thump(0.95);
      playFFSplash();
    }
    return;
  }

  if (FF.subPhase === 'bite') {
    // Pulled rapidly into the crushing abyssal depths for 20 full seconds while struggling uselessly!
    const DRAG_DUR = 20.0;
    const p = Math.min(1, FF.subT / DRAG_DUR);
    const th = $('turnHint');
    if (FF.subT < 14.5) {
      th.textContent = typeof tUI === 'function' ? tUI('hintStruggle') : 'STRUGGLE — WASD / SPACE';
      th.classList.add('on');
    } else {
      th.classList.remove('on');
    }

    // Rapid descent into the abyss
    const dragSpd = 6.2 + p * 8.5;
    FF.uwY -= dragSpd * dt;
    FF.air = Math.max(0, FF.air - dt * 0.28);
    updateAirHud();
    if (FF.air <= 0.001 && $('airHud') && FF.subT > 4.5) {
      $('airHud').style.display = 'none';
    }

    // Bubbles & debris rushing upward rapidly as he is dragged down
    for (let i = 0; i < FF.uwBubblePos.length; i += 3) {
      FF.uwBubblePos[i + 1] += dragSpd * 1.1 * dt;
    }
    FF.uwBubbles.geometry.attributes.position.needsUpdate = true;

    // Useless struggling against the Ancient One's jaws
    const activeStruggle = (keysDown.w || keysDown.a || keysDown.s || keysDown.d || keysDown[' '] || keysDown.arrowup || keysDown.arrowdown || keysDown.arrowleft || keysDown.arrowright) ? 1.65 : 1.0;
    const fatigue = Math.max(0.15, 1 - p * 0.85);
    const thrash = Math.sin(FF.subT * 18) * 0.22 * activeStruggle * fatigue;

    FF.uwLegsGroup.position.set(FF.uwX, FF.uwY, FF.uwZ - 0.65);
    FF.uwLegsGroup.rotation.z = thrash * 0.5;
    FF.uwBiteGroup.position.set(FF.uwX, FF.uwY, FF.uwZ - 0.65);
    FF.uwBiteHead.rotation.z = Math.sin(FF.subT * 24) * 0.28;
    FF.uwBiteHead.rotation.y = Math.cos(FF.subT * 19) * 0.22;

    // Camera whips down/back to stare at the monster biting his leg, shaking as he tries in vain to break free
    const turnP = Math.min(1, FF.subT / 0.7);
    const e = turnP * turnP * (3 - 2 * turnP);
    const jtr = (0.08 + p * 0.16) * activeStruggle;
    cam.position.set(
      FF.uwX + (rnd() - 0.5) * jtr,
      FF.uwY + 0.35 + (rnd() - 0.5) * jtr,
      FF.uwZ + 0.45
    );
    const lookY = lerp(FF.uwY + 3, FF.uwY - 1.52, e);
    const lookZ = lerp(FF.uwZ - 6, FF.uwZ - 0.72, e);
    cam.lookAt(FF.uwX + 0.18 + thrash * 0.45, lookY, lookZ);
    cam.rotateZ(thrash * 0.85);

    // Progressive darkening into pitch-black abyssal depths
    const darkCol = new THREE.Color(0x062232).lerp(new THREE.Color(0x010204), Math.min(1, p * 1.25));
    scene.background.copy(darkCol);
    scene.fog.color.copy(darkCol);
    scene.fog.density = lerp(0.044, 0.115, p);
    hemi.intensity = lerp(0.85, 0.12, p);

    // Crushing pressure: as depth grows, blood floods across the eyes until total crimson blackout
    const bp = $('bloodPressure');
    if (bp) {
      const depthM = Math.abs(FF.uwY);
      const redP = Math.max(0, Math.min(1, (depthM - 32) / 155));
      const pulse = 0.84 + Math.sin(FF.subT * (5.5 + redP * 4.5)) * 0.16;
      bp.style.opacity = (Math.pow(redP, 0.85) * 0.98 * pulse).toFixed(3);
      bp.style.backgroundPosition = `0 0, 0 ${(FF.subT * 34).toFixed(1)}px, 0 0`;
    }

    // Heavy underwater pressure heartbeat thumps
    hb -= dt;
    if (hb <= 0) {
      thump(0.35 + p * 0.55);
      hb = Math.max(0.34, 0.85 - p * 0.48);
    }

    $('hudLabel').textContent = typeof tUI === 'function' ? tUI('hudDepth') : 'Depth';
    $('dist').textContent = Math.abs(Math.floor(FF.uwY)) + ' m';
    $('pbar').style.width = '0%';

    // Eyelids close tightly right at the end of the 20s descent
    const closeLid = Math.max(0, (FF.subT - (DRAG_DUR - 1.6)) / 1.6);
    setEyelids(closeLid);
    $('vig').style.opacity = Math.min(1, 0.45 + p * 0.55).toFixed(2);

    if (FF.subT >= DRAG_DUR) {
      FF.subPhase = 'blackout';
      FF.subT = 0;
      th.classList.remove('on');
      setEyelids(1);
      if ($('airHud')) $('airHud').style.display = 'none';
      if ($('uwTint')) $('uwTint').style.opacity = '0';
      if ($('bloodPressure')) $('bloodPressure').style.opacity = '0';
      setFFWind(0, 120);
    }
    return;
  }

  if (FF.subPhase === 'blackout') {
    setEyelids(1);
    // Pause in complete darkness for a few seconds before waking up strapped to the bed
    if (FF.subT >= 3.0) {
      enterBedCutscene();
    }
  }
}

function updateAirHud() {
  const bar = $('airBar');
  const hud = $('airHud');
  if (!bar) return;
  bar.style.width = (FF.air * 100).toFixed(1) + '%';
  const low = FF.air < 0.35;
  if (hud) hud.classList.toggle('low', low);
  if (low) {
    bar.style.background = 'linear-gradient(90deg, #ff1e38, #ff9a7a)';
  } else {
    bar.style.background = 'linear-gradient(90deg, #2fb8e6, #a8f4ff)';
  }
}

function enterBedCutscene() {
  // Use the cinematic video in both the story and the F9 preview.
  // The shared player handles mute, skip, load errors and autoplay.
  if (typeof playVideoCutscene === 'function' && $('videoCutsceneOv') && $('cutsceneVid')) {
    cleanupFreefall();
    playVideoCutscene('assets/videos/freefall-hospital.mp4', finishFreefallBedCutscene);
    return;
  }

  // Keep the procedural cutscene as a fallback for builds without the video player.
  FF.subPhase = 'bed';
  FF.subT = 0;
  FF.bedInjected = false;
  FF.uwGroup.visible = false;
  FF.bedScene.visible = true;
  attachFFModels();

  scene.background.setHex(0x1e2422);
  scene.fog.color.setHex(0x1e2422);
  scene.fog.density = 0.025;
  hemi.color.setHex(0xe8f4f0);
  hemi.groundColor.setHex(0x28302c);
  hemi.intensity = 1.05;

  // Reset syringe to raised ready position
  FF.bedSyringe.position.set(0.76, 1.72, 0.14);
  FF.bedSyringe.rotation.set(0, 0, 0.42);
  FF.bedPlunger.position.y = 0.24;
  FF.bedFluid.scale.y = 1.0;
  FF.bedFluid.position.y = -0.02;

  $('hudLabel').textContent = typeof tUI === 'function' ? tUI('hudWard4B') : 'Ward 4B';
  $('dist').textContent = typeof tUI === 'function' ? tUI('hudRestrained') : 'Restrained';
  $('pbar').style.width = '100%';
  setEyelids(1);
}

function updateFFBedCutscene(dt) {
  FF.subT += dt;
  const bt = FF.subT;
  const s01 = v => { const c = Math.max(0, Math.min(1, v)); return c * c * (3 - 2 * c); };

  if (!FF.bedBoyGlb && typeof ASSETS !== 'undefined' && ASSETS.mc_boy) attachFFModels();

  // Animate the player's own mc_boy limbs & torso straining against the leather straps, then going limp
  const sedated = bt >= 10.2 ? s01((bt - 10.2) / 3.0) : 0;
  const struggle = (bt >= 7.6 && bt < 10.4 ? 1.85 : 1.0) * (1 - sedated);
  if (FF.bedBoyBones) {
    const b = FF.bedBoyBones;
    const tStr = Math.sin(bt * 8.5) * 0.08 * struggle;
    if (b.LeftArm) {
      b.LeftArm.bone.rotation.set(b.LeftArm.base.x + 0.08, b.LeftArm.base.y, b.LeftArm.base.z + 0.34 + tStr);
    }
    if (b.RightArm) {
      b.RightArm.bone.rotation.set(b.RightArm.base.x + 0.08, b.RightArm.base.y, b.RightArm.base.z - 0.34 - tStr);
    }
    if (b.LeftForeArm) {
      b.LeftForeArm.bone.rotation.set(b.LeftForeArm.base.x - 0.06 + tStr * 0.8, b.LeftForeArm.base.y, b.LeftForeArm.base.z);
    }
    if (b.RightForeArm) {
      b.RightForeArm.bone.rotation.set(b.RightForeArm.base.x - 0.06 - tStr * 0.8, b.RightForeArm.base.y, b.RightForeArm.base.z);
    }
    if (b.LeftUpLeg) {
      b.LeftUpLeg.bone.rotation.set(b.LeftUpLeg.base.x + Math.sin(bt * 6.5) * 0.04 * struggle, b.LeftUpLeg.base.y, b.LeftUpLeg.base.z + 0.04);
    }
    if (b.RightUpLeg) {
      b.RightUpLeg.bone.rotation.set(b.RightUpLeg.base.x - Math.sin(bt * 6.5) * 0.04 * struggle, b.RightUpLeg.base.y, b.RightUpLeg.base.z - 0.04);
    }
  } else if (FF.bedPatTorso) {
    FF.bedPatTorso.position.y = 1.22 + Math.sin(bt * 6.5) * 0.022 * struggle;
    FF.bedPatTorso.rotation.z = Math.sin(bt * 7.2) * 0.045 * struggle;
  }

  if (FF.bedDoc) {
    const lean = bt >= 4.8 && bt < 10.8 ? s01((bt - 4.8) / 1.0) * (1 - s01((bt - 10.4) / 1.2)) : 0;
    FF.bedDoc.rotation.z = -lean * 0.16 + Math.sin(bt * 1.5) * 0.02;
    if (FF.bedDocArm) FF.bedDocArm.rotation.x = 1.05 + lean * 0.35;
  }
  if (FF.bedNurse) {
    const nLean = bt >= 6.8 && bt < 10.8 ? s01((bt - 6.8) / 1.0) * (1 - s01((bt - 10.4) / 1.2)) : 0;
    FF.bedNurse.rotation.z = nLean * 0.16;
    if (FF.bedNurseArm) FF.bedNurseArm.rotation.x = 1.12 + nLean * 0.32;
  }

  // First-person view positioned cleanly over the upper-chest/chin line — player sees chest, arms & legs without any cut neck!
  let camX = 0, camY = 1.44, camZ = -0.44;
  let lookX = 0, lookY = 4.6, lookZ = -0.15;
  let roll = 0;
  let closed = 0;
  let glareAmt = 0;

  if (bt < 2.4) {
    // 1. Slowly blinking eyes open toward the bright fluorescent lights overhead
    const u = bt / 2.4;
    if (u < 0.35) closed = lerp(1.0, 0.50, u / 0.35);
    else if (u < 0.50) closed = lerp(0.50, 0.84, (u - 0.35) / 0.15);
    else closed = lerp(0.84, 0.06, (u - 0.50) / 0.50);
    glareAmt = (1 - closed) * 0.42;
  } else if (bt < 5.4) {
    // 2. Lifting head / trying to sit up — looking straight down at your own mc_boy torso, arms, legs & leather straps
    const u = (bt - 2.4) / 3.0;
    const lift = Math.sin(u * Math.PI);
    camY = 1.44 + lift * 0.34;
    camZ = -0.44 + lift * 0.24;
    lookY = lerp(4.6, 1.18, lift);
    lookZ = lerp(-0.15, 0.78, lift);
    roll = Math.sin(bt * 22) * 0.045 * lift;
    if (u > 0.85 && u - dt / 3.0 <= 0.85) thump(0.5);
  } else if (bt < 7.6) {
    // 3. Turning head left to see the Doctor leaning over and pinning your shoulder
    const u = s01((bt - 5.4) / 0.85);
    lookX = lerp(0, -0.98, u);
    lookY = lerp(4.2, 1.92, u);
    lookZ = lerp(-0.15, -0.22, u);
  } else if (bt < 10.6) {
    // 4. Turning head right to watch the Nurse inject the syringe directly into your own strapped right arm
    const u = s01((bt - 7.6) / 0.7);
    lookX = lerp(-0.98, 0.48, u);
    lookY = lerp(1.92, 1.24, u);
    lookZ = lerp(-0.22, 0.18, u);

    // Lower syringe into right forearm (0.42, 1.22, 0.14) and depress plunger
    const injP = s01((bt - 7.9) / 0.85);
    FF.bedSyringe.position.set(
      lerp(0.68, 0.46, injP),
      lerp(1.72, 1.36, injP),
      lerp(0.14, 0.14, injP)
    );
    if (bt >= 8.75) {
      if (!FF.bedInjected) {
        FF.bedInjected = true;
        flash = 0.65;
        shake = 0.55;
        thump(0.75);
      }
      const plP = Math.min(1, (bt - 8.75) / 1.45);
      FF.bedPlunger.position.y = lerp(0.23, 0.04, plP);
      FF.bedFluid.scale.y = Math.max(0.04, 1 - plP);
      FF.bedFluid.position.y = -0.02 - plP * 0.105;
    }
    roll = Math.sin(bt * 12) * 0.04 * struggle;
  } else {
    // 5. Writhing weakly in first person against the straps, eyes drifting down over your body then closing
    const u = Math.min(1, (bt - 10.6) / 3.2);
    const energy = Math.max(0, 1 - u * 1.15);
    const writhe = Math.sin(bt * 10.5) * energy;
    camX = writhe * 0.14;
    camY = 1.40 + Math.abs(writhe) * 0.08;
    lookX = lerp(0.48, 0.0, Math.min(1, u * 1.5)) + writhe * 0.55;
    lookY = lerp(1.24, 3.8, Math.min(1, u * 1.3));
    lookZ = lerp(0.18, 0.35, Math.min(1, u * 1.3));
    roll = writhe * 0.22;
    closed = Math.max(0, Math.min(1, (u - 0.22) / 0.72));

    const baseFov = cam.aspect < 1 ? 84 : 68;
    cam.fov = baseFov + Math.sin(bt * 2.5) * 6 * (1 - closed);
    cam.updateProjectionMatrix();
  }

  cam.position.set(
    camX + (rnd() - 0.5) * shake * 0.12,
    camY + (rnd() - 0.5) * shake * 0.12,
    camZ
  );
  cam.lookAt(lookX, lookY, lookZ);
  if (roll) cam.rotateZ(roll);

  setEyelids(closed);
  if ($('solarGlare')) $('solarGlare').style.opacity = glareAmt.toFixed(3);
  $('vig').style.opacity = (0.30 + closed * 0.65).toFixed(2);

  // Transition directly into Heavy Sedation!
  if (bt >= 13.8) {
    cleanupFreefall();
    finishFreefallBedCutscene();
  }
}

function finishFreefallBedCutscene() {
  completeActiveStoryChapter();
  startAct2(1);
}


// Free-fall furniture palette is reused across obstacles and underwater memories.
protectTrackResources([_ffWoodMat, _ffLockerMat, _ffMetalMat, _ffFenceMat]);

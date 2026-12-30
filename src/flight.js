// Prompt 0 & Prompt 1 — Aerial Flight Presentation + Heaven/Hell Dichotomy (act2_3_clouds)
// Purely visual/procedural locomotion, luminous trail, and continuous heavenHell (0..1) atmosphere.
// Does NOT modify flight controls, max speeds, lateral/vertical bounds, collisions, or level goal.

let heavenHell = 0;

// Named flight pacing constants (II.4 — Caminhada nas Nuvens)
const FLIGHT_SPEED_CONFIG = {
  START_SPEED: 15.5,       // m/s — calm initial learning pace
  END_SPEED: 31.5,         // m/s — fast, tense final stretch
  RAMP_START_DIST: 140,    // m — begin accelerating smoothly after onboarding
  RAMP_END_DIST: 1850,     // m — reach peak cruise speed before the 2,000 m goal
  CURVE_POWER: 1.35,       // progressive acceleration curve exponent
  DIVE_BONUS_MAX: 3.5,     // extra m/s when diving downward
  MAX_CLINGING_IMPS: 2     // cap simultaneous clinging imps so flight is always escapable
};

function getFlightSpeedProgress(distM, goalM) {
  const startD = FLIGHT_SPEED_CONFIG.RAMP_START_DIST;
  const endD = Math.min(goalM || 2000, FLIGHT_SPEED_CONFIG.RAMP_END_DIST);
  const raw = Math.max(0, Math.min(1, (distM - startD) / Math.max(1, endD - startD)));
  return Math.pow(raw, FLIGHT_SPEED_CONFIG.CURVE_POWER);
}

function getFlightTargetSpeed(distM, goalM, diveNorm = 0) {
  const prog = getFlightSpeedProgress(distM, goalM);
  const base = lerp(FLIGHT_SPEED_CONFIG.START_SPEED, FLIGHT_SPEED_CONFIG.END_SPEED, prog);
  return base + Math.max(0, Math.min(1, diveNorm)) * FLIGHT_SPEED_CONFIG.DIVE_BONUS_MAX;
}

const FLIGHT_FX = {
  inited: false,
  active: false,
  hhOffset: 0,
  hhDebugOverride: null,
  savedMats: null,
  hellUnderLight: null,
  envPoints: null,
  envData: [],
  cloudMats: null,
  godRayGroup: null,
  godRayMat: null,
  hellGlowMesh: null,
  hellGlowMat: null,
  clingingImps: [],
  divingImps: [],
  orbitingCherubs: [],
  setpieces: [],
  sp600Done: false,
  sp1200Done: false,
  sp1850Done: false,
  impNearFrame: 0,
  impContam: 0,
  sedatedT: 0,
  blurT: 0,
  audio: null,
  nextChimeT: 2.0,
  nextWhisperT: 3.5,
  nextHeartT: 1.2,
  prevVx: 0,
  prevVy: 0,
  ax: 0,
  ay: 0,
  pitch: -1.18,
  pitchV: 0,
  roll: 0,
  rollV: 0,
  yawOff: 0,
  yawOffV: 0,
  limbLagPitch: 0,
  limbLagRoll: 0,
  cherubPulseT: 0,
  hitJoltT: 0,
  hitJoltDir: 1,
  impClingT: 0,
  camLagX: 0,
  camLagY: 3.6,
  camRoll: 0,
  fovBoost: 0,
  // Particle pools (created once, toggled visible only during cfg.flight)
  group: null,
  trailPoints: null,
  trailData: [],
  trailIdx: 0,
  trailAccum: 0,
  motesPoints: null,
  motesData: [],
  windLines: null,
  windData: [],
  pulseMesh: null
};

// Critically damped spring (zero elastic overshoot)
function _critDamp(cur, vel, target, smoothTime, dt) {
  const st = Math.max(0.01, smoothTime);
  const omega = 2.0 / st;
  const x = omega * dt;
  const exp = 1.0 / (1.0 + x + 0.48 * x * x + 0.235 * x * x * x);
  const change = cur - target;
  const temp = (vel + omega * change) * dt;
  const nextVel = (vel - omega * temp) * exp;
  const nextVal = target + (change + temp) * exp;
  return [nextVal, nextVel];
}

function _makeSoftGlowTexture(innerHex, outerRgba) {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0, innerHex);
  g.addColorStop(0.45, outerRgba);
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function ensureFlightVisuals() {
  if (FLIGHT_FX.inited || typeof scene === 'undefined') return;
  FLIGHT_FX.inited = true;

  const grp = new THREE.Group();
  grp.visible = false;
  scene.add(grp);
  FLIGHT_FX.group = grp;

  // 1) Luminous wing/body trail + golden cherub feathers/sparks (64 reusable points)
  const TRAIL_N = 64;
  const tPos = new Float32Array(TRAIL_N * 3);
  const tCol = new Float32Array(TRAIL_N * 3);
  for (let i = 0; i < TRAIL_N; i++) {
    tPos[i * 3 + 1] = -999;
    FLIGHT_FX.trailData.push({
      x: 0, y: -999, z: 0,
      vx: 0, vy: 0, vz: 0,
      life: 0, maxLife: 0.6,
      r: 1, g: 0.96, b: 0.85
    });
  }
  const tGeo = new THREE.BufferGeometry();
  tGeo.setAttribute('position', new THREE.BufferAttribute(tPos, 3));
  tGeo.setAttribute('color', new THREE.BufferAttribute(tCol, 3));
  const tMat = new THREE.PointsMaterial({
    size: 0.24,
    map: _makeSoftGlowTexture('rgba(255,248,215,0.9)', 'rgba(235,212,155,0.28)'),
    vertexColors: true,
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  const tPts = new THREE.Points(tGeo, tMat);
  tPts.frustumCulled = false;
  grp.add(tPts);
  FLIGHT_FX.trailPoints = tPts;

  // 2) Air/cloud speed motes streaming past the camera (44 reusable points)
  const MOTE_N = 44;
  const mPos = new Float32Array(MOTE_N * 3);
  for (let i = 0; i < MOTE_N; i++) {
    mPos[i * 3 + 1] = -999;
    FLIGHT_FX.motesData.push({
      lat: (Math.random() - 0.5) * 16,
      up: (Math.random() - 0.5) * 9,
      fwd: Math.random() * 28 - 4,
      spd: 0.75 + Math.random() * 0.65
    });
  }
  const mGeo = new THREE.BufferGeometry();
  mGeo.setAttribute('position', new THREE.BufferAttribute(mPos, 3));
  const mMat = new THREE.PointsMaterial({
    size: 0.18,
    map: _makeSoftGlowTexture('rgba(255,255,255,0.75)', 'rgba(220,234,248,0.16)'),
    color: 0xf4f7ff,
    transparent: true,
    opacity: 0.34,
    depthWrite: false
  });
  const mPts = new THREE.Points(mGeo, mMat);
  mPts.frustumCulled = false;
  grp.add(mPts);
  FLIGHT_FX.motesPoints = mPts;

  // 2b) Fast wind streak lines streaming near the camera (scale opacity & length with speed)
  const WIND_N = 28;
  const wPos = new Float32Array(WIND_N * 6);
  for (let i = 0; i < WIND_N; i++) {
    wPos[i * 6 + 1] = -999;
    wPos[i * 6 + 4] = -999;
    const ang = (i / WIND_N) * Math.PI * 2 + Math.random() * 0.4;
    const rad = 2.6 + Math.random() * 4.8;
    FLIGHT_FX.windData.push({
      lat: Math.cos(ang) * rad,
      up: Math.sin(ang) * rad * 0.65,
      fwd: Math.random() * 26 - 4,
      spd: 1.15 + Math.random() * 0.75
    });
  }
  const wGeo = new THREE.BufferGeometry();
  wGeo.setAttribute('position', new THREE.BufferAttribute(wPos, 3));
  const wMat = new THREE.LineBasicMaterial({
    color: 0xeef6ff,
    transparent: true,
    opacity: 0.25,
    depthWrite: false
  });
  const wLines = new THREE.LineSegments(wGeo, wMat);
  wLines.frustumCulled = false;
  grp.add(wLines);
  FLIGHT_FX.windLines = wLines;

  // 3) Golden aura ring around player when collecting a cherub
  const pulseMat = new THREE.MeshBasicMaterial({
    color: 0xffe49e,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  const pulseMesh = new THREE.Mesh(new THREE.RingGeometry(0.68, 0.78, 28), pulseMat);
  pulseMesh.visible = false;
  grp.add(pulseMesh);
  FLIGHT_FX.pulseMesh = pulseMesh;

  // 4) Heaven/Hell environmental particles: golden light motes (0) <-> rising embers & ash (1)
  const ENV_N = 56;
  const ePos = new Float32Array(ENV_N * 3);
  const eCol = new Float32Array(ENV_N * 3);
  for (let i = 0; i < ENV_N; i++) {
    ePos[i * 3 + 1] = -999;
    FLIGHT_FX.envData.push({
      lat: (Math.random() - 0.5) * 24,
      up: (Math.random() - 0.5) * 12,
      fwd: Math.random() * 34 - 4,
      spd: 0.4 + Math.random() * 0.7,
      seed: Math.random()
    });
  }
  const eGeo = new THREE.BufferGeometry();
  eGeo.setAttribute('position', new THREE.BufferAttribute(ePos, 3));
  eGeo.setAttribute('color', new THREE.BufferAttribute(eCol, 3));
  const eMat = new THREE.PointsMaterial({
    size: 0.28,
    map: _makeSoftGlowTexture('rgba(255,255,255,0.95)', 'rgba(255,240,210,0.28)'),
    vertexColors: true,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  const ePts = new THREE.Points(eGeo, eMat);
  ePts.frustumCulled = false;
  grp.add(ePts);
  FLIGHT_FX.envPoints = ePts;

  // 5) Under-lit crimson hell directional light (0 intensity in Paradise, strong glow from below in Hell)
  const underL = new THREE.DirectionalLight(0xff3018, 0);
  underL.position.set(0, -14, 3);
  grp.add(underL);
  FLIGHT_FX.hellUnderLight = underL;

  // 6) Subtle fake volumetric god rays (Paradise) & crimson under-glow plane (Hell)
  const rayC = document.createElement('canvas');
  rayC.width = 64; rayC.height = 256;
  const rctx = rayC.getContext('2d');
  const rg = rctx.createLinearGradient(0, 0, 0, 256);
  rg.addColorStop(0, 'rgba(255,246,214,0)');
  rg.addColorStop(0.22, 'rgba(255,244,204,0.34)');
  rg.addColorStop(0.75, 'rgba(255,238,192,0.12)');
  rg.addColorStop(1, 'rgba(255,238,192,0)');
  rctx.fillStyle = rg;
  rctx.fillRect(0, 0, 64, 256);
  const hFade = rctx.createLinearGradient(0, 0, 64, 0);
  hFade.addColorStop(0, 'rgba(0,0,0,1)');
  hFade.addColorStop(0.25, 'rgba(0,0,0,0)');
  hFade.addColorStop(0.75, 'rgba(0,0,0,0)');
  hFade.addColorStop(1, 'rgba(0,0,0,1)');
  rctx.globalCompositeOperation = 'destination-out';
  rctx.fillStyle = hFade;
  rctx.fillRect(0, 0, 64, 256);
  const rayTex = new THREE.CanvasTexture(rayC);

  const rayMat = new THREE.MeshBasicMaterial({
    map: rayTex,
    color: 0xfff3cc,
    transparent: true,
    opacity: 0.24,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false
  });
  const rayGrp = new THREE.Group();
  const rayGeo = new THREE.PlaneGeometry(5.5, 28);
  const raySpecs = [
    [-11, 12, 22, 0.28],
    [-4.5, 13, 30, 0.22],
    [3.5, 13.5, 26, 0.24],
    [10.5, 12, 20, 0.30],
    [0, 14, 38, 0.18]
  ];
  for (const [rx, ry, rz, rzRot] of raySpecs) {
    const rm = new THREE.Mesh(rayGeo, rayMat);
    rm.position.set(rx, ry, rz);
    rm.rotation.z = rzRot;
    rayGrp.add(rm);
  }
  grp.add(rayGrp);
  FLIGHT_FX.godRayGroup = rayGrp;
  FLIGHT_FX.godRayMat = rayMat;

  const hellGlowMat = new THREE.MeshBasicMaterial({
    map: _makeSoftGlowTexture('rgba(255,60,24,0.85)', 'rgba(180,18,12,0.28)'),
    color: 0xff3418,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false
  });
  const hellGlow = new THREE.Mesh(new THREE.PlaneGeometry(68, 68), hellGlowMat);
  hellGlow.rotation.x = -Math.PI / 2;
  grp.add(hellGlow);
  FLIGHT_FX.hellGlowMesh = hellGlow;
  FLIGHT_FX.hellGlowMat = hellGlowMat;
}

function _makeCloudPuffTexture() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const ctx = c.getContext('2d');
  // Clustered irregular soft cloud puffs with feathered alpha edges (instant fallback while cloud.png loads)
  const puffs = [
    [64, 66, 36, 0.55],
    [42, 68, 28, 0.45],
    [86, 68, 28, 0.45],
    [54, 50, 26, 0.48],
    [76, 52, 24, 0.46],
    [64, 78, 30, 0.36]
  ];
  for (const [x, y, r, a] of puffs) {
    const g = ctx.createRadialGradient(x, y, r * 0.15, x, y, r);
    g.addColorStop(0, `rgba(255,255,255,${a})`);
    g.addColorStop(0.55, `rgba(245,248,255,${(a * 0.55).toFixed(3)})`);
    g.addColorStop(1, 'rgba(245,248,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

const FLIGHT_SPRITES = { loaded: false, cherub: null, imp: null, cloud: null, gate: null };
function getFlightSprites() {
  if (FLIGHT_SPRITES.loaded || typeof THREE === 'undefined') return FLIGHT_SPRITES;
  FLIGHT_SPRITES.loaded = true;
  const tl = new THREE.TextureLoader();
  const loadTex = (key, url, onReady) => {
    const tex = tl.load(url, loadedTex => {
      loadedTex.encoding = THREE.sRGBEncoding || THREE.LinearEncoding;
      loadedTex.needsUpdate = true;
      FLIGHT_SPRITES[key] = loadedTex;
      if (onReady) onReady(loadedTex);
    }, undefined, () => {});
    tex.encoding = THREE.sRGBEncoding || THREE.LinearEncoding;
    // Assign immediately so even the first spawned cherubs/imps/gates at 0 m always use the sprite instead of 3D fallback
    FLIGHT_SPRITES[key] = tex;
    if (typeof protectTrackResources === "function") protectTrackResources(tex);
  };
  loadTex('cherub', 'assets/sprites/cherub.png?v=1');
  loadTex('imp', 'assets/sprites/imp.png?v=1');
  loadTex('gate', 'assets/sprites/gate.png?v=1');
  loadTex('cloud', 'assets/sprites/cloud.png?v=1', tex => {
    if (FLIGHT_FX.cloudMats && FLIGHT_FX.cloudMats.sprite) {
      FLIGHT_FX.cloudMats.sprite.map = tex;
      FLIGHT_FX.cloudMats.sprite.opacity = 0.72;
      FLIGHT_FX.cloudMats.sprite.needsUpdate = true;
    }
  });
  return FLIGHT_SPRITES;
}
// Preload flight sprites right at startup so they are already cached before entering Cloud Walk
if (typeof THREE !== 'undefined') getFlightSprites();

function getFlightCloudMaterials() {
  if (FLIGHT_FX.cloudMats) return FLIGHT_FX.cloudMats;
  const sp = getFlightSprites();
  const puffTex = sp.cloud || _makeCloudPuffTexture();
  FLIGHT_FX.cloudMats = {
    geo: new THREE.IcosahedronGeometry(1, 1),
    top: new THREE.MeshStandardMaterial({
      color: 0xfbf7ee,
      emissive: 0x262014,
      roughness: 0.94,
      metalness: 0.0,
      flatShading: true,
      fog: true
    }),
    belly: new THREE.MeshStandardMaterial({
      color: 0xd0ddef,
      emissive: 0x161e2c,
      roughness: 0.98,
      metalness: 0.0,
      flatShading: true,
      fog: true
    }),
    sprite: new THREE.SpriteMaterial({
      map: puffTex,
      color: 0xf4f6fc,
      transparent: true,
      opacity: sp.cloud ? 0.72 : 0.46,
      depthWrite: false,
      fog: true
    })
  };
  if (typeof protectTrackResources === "function") protectTrackResources(Object.values(FLIGHT_FX.cloudMats));
  return FLIGHT_FX.cloudMats;
}

// Layered instanced cloud builder for dream_clouds segments (replaces isolated sphere blobs)
// Uses 2 InstancedMeshes (lit tops + shadowed bellies) + soft billboard puff sprites -> 3 draw calls per segment!
const _clDummy = new THREE.Object3D();
function buildFlightCloudSegment(seg, g) {
  const cm = getFlightCloudMaterials();
  const art = flightArtEnabled();
  if (art) { ensureFlightArt(); buildFlightLandmark(seg,g); }
  const topMats = [];
  const bellyMats = [];

  // Layer 1: Continuous overlapping lower sea of clouds (many varied puffs, safely below y = -0.7)
  const seaClusters = 26;
  for (let i = 0; i < seaClusters; i++) {
    const s = ((i + 0.5) / seaClusters) * seg.len + (rnd() - 0.5) * 1.6;
    const sm = seg.sample(Math.max(0, Math.min(seg.len, s)));
    const lat = (rnd() - 0.5) * 34;
    const baseY = -1.95 - rnd() * 1.75;
    const cx = sm.pos.x + sm.right.x * lat;
    const cy = sm.pos.y + baseY;
    const cz = sm.pos.z + sm.right.z * lat;

    // Shadowed underside puff (wider & flatter)
    _clDummy.position.set(cx, cy - 0.38, cz);
    _clDummy.rotation.set((rnd() - 0.5) * 0.2, rnd() * 6.28, (rnd() - 0.5) * 0.2);
    _clDummy.scale.set(2.4 + rnd() * 2.4, 0.85 + rnd() * 0.55, 2.2 + rnd() * 2.2);
    _clDummy.updateMatrix();
    bellyMats.push(_clDummy.matrix.clone());

    // 2-3 overlapping sunlit top puffs per cluster
    const puffs = 2 + (rnd() < 0.65 ? 1 : 0);
    for (let p = 0; p < puffs; p++) {
      _clDummy.position.set(
        cx + (rnd() - 0.5) * 3.4,
        cy + 0.25 + rnd() * 0.65,
        cz + (rnd() - 0.5) * 2.8
      );
      _clDummy.rotation.set((rnd() - 0.5) * 0.3, rnd() * 6.28, (rnd() - 0.5) * 0.3);
      _clDummy.scale.set(1.7 + rnd() * 2.1, 0.75 + rnd() * 0.65, 1.6 + rnd() * 1.9);
      _clDummy.updateMatrix();
      topMats.push(_clDummy.matrix.clone());
    }

    // Soft billboard puff sprite on every 3rd cluster to break hard low-poly silhouettes
    if (i % 3 === 0) {
      const sp = new THREE.Sprite(cm.sprite);
      sp.position.set(cx + (rnd() - 0.5) * 2.0, cy + 0.55, cz + (rnd() - 0.5) * 1.5);
      const sw = 7.5 + rnd() * 5.0;
      sp.scale.set(sw, sw * 0.58, 1);
      if (!art || i % 9 === 0) g.add(sp);
    }
  }

  // Layer 2: Flanking parallax cloud banks (strictly outside flight lane: |lat| >= 9.0)
  for (let i = 0; i < 10; i++) {
    const s = rnd() * seg.len;
    const sm = seg.sample(s);
    const sd = (i % 2 === 0 ? -1 : 1);
    const lat = sd * ((art ? 16.5 : 9.5) + rnd() * 11.5);
    const cy = 0.8 + rnd() * 7.8;
    const cx = sm.pos.x + sm.right.x * lat;
    const cz = sm.pos.z + sm.right.z * lat;

    _clDummy.position.set(cx, sm.pos.y + cy - 0.45, cz);
    _clDummy.rotation.set(0, rnd() * 6.28, 0);
    _clDummy.scale.set(2.6 + rnd() * 2.2, 0.95 + rnd() * 0.6, 2.2 + rnd() * 2.0);
    _clDummy.updateMatrix();
    bellyMats.push(_clDummy.matrix.clone());

    for (let p = 0; p < 2; p++) {
      _clDummy.position.set(
        cx + (rnd() - 0.5) * 2.6,
        sm.pos.y + cy + 0.25 + rnd() * 0.7,
        cz + (rnd() - 0.5) * 2.2
      );
      _clDummy.rotation.set(0, rnd() * 6.28, 0);
      _clDummy.scale.set(1.8 + rnd() * 1.8, 0.85 + rnd() * 0.65, 1.6 + rnd() * 1.7);
      _clDummy.updateMatrix();
      topMats.push(_clDummy.matrix.clone());
    }

    if (i % 2 === 0) {
      const sp = new THREE.Sprite(cm.sprite);
      sp.position.set(cx, sm.pos.y + cy + 0.3, cz);
      const sw = 8.0 + rnd() * 4.5;
      sp.scale.set(sw, sw * 0.62, 1);
      if (!art || i === 0) g.add(sp);
    }
  }

  // Layer 3: Rare high overhead clouds drifting well above flight ceiling (y = 11.8..16.2)
  for (let i = 0; i < 3; i++) {
    const s = ((i + 0.3) / 3) * seg.len;
    const sm = seg.sample(Math.min(seg.len, s));
    const lat = (rnd() - 0.5) * 20;
    const cy = (art ? 21 : 11.8) + rnd() * 4.4;
    const cx = sm.pos.x + sm.right.x * lat;
    const cz = sm.pos.z + sm.right.z * lat;

    _clDummy.position.set(cx, sm.pos.y + cy - 0.35, cz);
    _clDummy.rotation.set(0, rnd() * 6.28, 0);
    _clDummy.scale.set(2.8 + rnd() * 2.2, 0.7 + rnd() * 0.4, 2.4 + rnd() * 2.0);
    _clDummy.updateMatrix();
    bellyMats.push(_clDummy.matrix.clone());

    _clDummy.position.set(cx + (rnd() - 0.5) * 1.8, sm.pos.y + cy + 0.25, cz);
    _clDummy.scale.set(2.2 + rnd() * 1.6, 0.75 + rnd() * 0.4, 1.8 + rnd() * 1.5);
    _clDummy.updateMatrix();
    topMats.push(_clDummy.matrix.clone());
  }

  // Pack into 2 InstancedMeshes (top lit + belly shadowed)
  const imTop = new THREE.InstancedMesh(cm.geo, art ? flightVapor : cm.top, topMats.length);
  for (let i = 0; i < topMats.length; i++) imTop.setMatrixAt(i, topMats[i]);
  imTop.instanceMatrix.needsUpdate = true;
  g.add(imTop);

  const imBelly = new THREE.InstancedMesh(cm.geo, art ? flightVapor : cm.belly, bellyMats.length);
  for (let i = 0; i < bellyMats.length; i++) imBelly.setMatrixAt(i, bellyMats[i]);
  imBelly.instanceMatrix.needsUpdate = true;
  g.add(imBelly);
}

const _hhColA = new THREE.Color();
const _hhColB = new THREE.Color();
const _hhColC = new THREE.Color();
function _lerp3Color(hex0, hex5, hex1, h, out) {
  _hhColA.setHex(hex0);
  _hhColB.setHex(hex5);
  _hhColC.setHex(hex1);
  if (h <= 0.5) {
    return out.copy(_hhColA).lerp(_hhColB, h * 2);
  }
  return out.copy(_hhColB).lerp(_hhColC, (h - 0.5) * 2);
}

function setHeavenHellDebug(val) {
  if (val === null || val === undefined) {
    FLIGHT_FX.hhDebugOverride = null;
  } else {
    FLIGHT_FX.hhDebugOverride = Math.max(0, Math.min(1, Number(val)));
    heavenHell = FLIGHT_FX.hhDebugOverride;
  }
}

function _snapshotFlightMaterials() {
  if (FLIGHT_FX.savedMats) return;
  FLIGHT_FX.savedMats = {
    boneCol: typeof mBone !== 'undefined' ? mBone.color.getHex() : null,
    boneEm: typeof mBone !== 'undefined' && mBone.emissive ? mBone.emissive.getHex() : null,
    trailCol: typeof mTrail !== 'undefined' ? mTrail.color.getHex() : null,
    trailEm: typeof mTrail !== 'undefined' && mTrail.emissive ? mTrail.emissive.getHex() : null,
    sigCol: typeof mSig !== 'undefined' ? mSig.color.getHex() : null,
    sigEm: typeof mSig !== 'undefined' && mSig.emissive ? mSig.emissive.getHex() : null,
    stoneCol: typeof mStone !== 'undefined' ? mStone.color.getHex() : null,
    stoneEm: typeof mStone !== 'undefined' && mStone.emissive ? mStone.emissive.getHex() : null,
    hemiSky: typeof hemi !== 'undefined' ? hemi.color.getHex() : null,
    hemiGnd: typeof hemi !== 'undefined' ? hemi.groundColor.getHex() : null,
    moonCol: typeof moonL !== 'undefined' ? moonL.color.getHex() : null,
    moonInt: typeof moonL !== 'undefined' ? moonL.intensity : null
  };
}

function _restoreFlightMaterials() {
  const s = FLIGHT_FX.savedMats;
  if (!s) return;
  if (typeof mBone !== 'undefined' && s.boneCol !== null) {
    mBone.color.setHex(s.boneCol);
    if (mBone.emissive && s.boneEm !== null) mBone.emissive.setHex(s.boneEm);
  }
  if (typeof mTrail !== 'undefined' && s.trailCol !== null) {
    mTrail.color.setHex(s.trailCol);
    if (mTrail.emissive && s.trailEm !== null) mTrail.emissive.setHex(s.trailEm);
  }
  if (typeof mSig !== 'undefined' && s.sigCol !== null) {
    mSig.color.setHex(s.sigCol);
    if (mSig.emissive && s.sigEm !== null) mSig.emissive.setHex(s.sigEm);
  }
  if (typeof mStone !== 'undefined' && s.stoneCol !== null) {
    mStone.color.setHex(s.stoneCol);
    if (mStone.emissive && s.stoneEm !== null) mStone.emissive.setHex(s.stoneEm);
  }
  if (typeof hemi !== 'undefined' && s.hemiSky !== null) {
    hemi.color.setHex(s.hemiSky);
    if (s.hemiGnd !== null) hemi.groundColor.setHex(s.hemiGnd);
  }
  if (typeof moonL !== 'undefined' && s.moonCol !== null) {
    moonL.color.setHex(s.moonCol);
    if (s.moonInt !== null) moonL.intensity = s.moonInt;
  }
  if (FLIGHT_FX.hellUnderLight) FLIGHT_FX.hellUnderLight.intensity = 0;
  const vig = typeof $ === 'function' ? $('vig') : null;
  if (vig) vig.style.background = '';
  FLIGHT_FX.savedMats = null;
}

function updateHeavenHellAtmosphere(dt, sm) {
  _snapshotFlightMaterials();
  const safeDt = Math.max(0.001, Math.min(0.05, dt));

  // Natural 0..2000m progression curve (Paradise -> Fissures -> Oscillation -> Intrusion -> False Dawn)
  let baseHH = 0;
  if (dist < 400) {
    baseHH = (dist / 400) * 0.14;
  } else if (dist < 900) {
    baseHH = 0.14 + ((dist - 400) / 500) * 0.36;
  } else if (dist < 1400) {
    const u = (dist - 900) / 500;
    baseHH = 0.50 + u * 0.22 + Math.sin((dist - 900) / 95) * 0.16;
  } else if (dist < 1800) {
    baseHH = 0.72 + ((dist - 1400) / 400) * 0.28;
  } else {
    // 1800..2000m: False Dawn brightening toward the final gate
    baseHH = 1.0 - ((dist - 1800) / 200) * 0.72;
  }

  FLIGHT_FX.hhOffset = Math.max(-0.38, Math.min(0.42, FLIGHT_FX.hhOffset * Math.exp(-safeDt * 0.12)));
  const targetHH = FLIGHT_FX.hhDebugOverride !== null
    ? FLIGHT_FX.hhDebugOverride
    : Math.max(0, Math.min(1, baseHH + FLIGHT_FX.hhOffset));
  heavenHell += (targetHH - heavenHell) * Math.min(1, safeDt * 2.4);
  const h = Math.max(0, Math.min(1, heavenHell));

  // 1) Sky & Fog
  _lerp3Color(0x6897d4, 0x4b4856, 0x2b070b, h, scene.background);
  if (scene.fog) {
    scene.fog.color.copy(scene.background);
    scene.fog.density = 0.015 + h * 0.014;
  }

  // 2) Lights (hemisphere sky/ground, directional sun/ember, and hell under-light)
  if (typeof hemi !== 'undefined') {
    _lerp3Color(0xfff8e6, 0xa2a6b2, 0x621c20, h, hemi.color);
    _lerp3Color(0xd8e8fa, 0x4c4e58, 0xb82214, h, hemi.groundColor);
    const flicker = h > 0.35 && h < 0.75 ? (Math.sin(t * 11.3) * 0.04) : 0;
    hemi.intensity = (h <= 0.5 ? lerp(1.26, 0.88, h * 2) : lerp(0.88, 0.76, (h - 0.5) * 2)) + flicker;
  }
  if (typeof moonL !== 'undefined') {
    _lerp3Color(0xfff1c8, 0x9fa4b0, 0xff3b24, h, moonL.color);
    moonL.intensity = h <= 0.5 ? lerp(1.05, 0.62, h * 2) : lerp(0.62, 0.44, (h - 0.5) * 2);
  }
  if (FLIGHT_FX.hellUnderLight) {
    const hellAmt = Math.max(0, (h - 0.35) / 0.65);
    FLIGHT_FX.hellUnderLight.intensity = hellAmt * hellAmt * 1.45;
  }

  // 3) Cloud top/underside (layered instanced materials + sprites) & celestial gates/walls/props
  // Active nearby or clinging imps contaminate and redden the surrounding clouds
  const targetContam = Math.min(0.45, FLIGHT_FX.impNearFrame * 0.13 + FLIGHT_FX.clingingImps.length * 0.24);
  FLIGHT_FX.impNearFrame = 0;
  FLIGHT_FX.impContam += (targetContam - FLIGHT_FX.impContam) * Math.min(1, safeDt * 3.8);
  const hCloud = Math.min(1, h + FLIGHT_FX.impContam);
  syncFlightArt(hCloud, dist, t);
  const cm = FLIGHT_FX.cloudMats;
  if (cm) {
    _lerp3Color(0xfcf8ef, 0x9b9da6, 0x3b2427, hCloud, cm.top.color);
    _lerp3Color(0x282112, 0x101016, 0x1e0404, hCloud, cm.top.emissive);
    _lerp3Color(0xcbdaf0, 0x4c4e5a, 0x421112, hCloud, cm.belly.color);
    _lerp3Color(0x162030, 0x0b0b10, 0x520b08, hCloud, cm.belly.emissive);
    _lerp3Color(0xf6f8ff, 0x7e808a, 0x4a1618, hCloud, cm.sprite.color);
    const hasCloudTex = !!(FLIGHT_SPRITES && FLIGHT_SPRITES.cloud);
    cm.sprite.opacity = hasCloudTex
      ? (hCloud <= 0.5 ? lerp(0.76, 0.62, hCloud * 2) : lerp(0.62, 0.54, (hCloud - 0.5) * 2))
      : (hCloud <= 0.5 ? lerp(0.46, 0.38, hCloud * 2) : lerp(0.38, 0.34, (hCloud - 0.5) * 2));
  }
  if (FLIGHT_FX.hellUnderLight) {
    const hellAmt = Math.max(0, (hCloud - 0.32) / 0.68);
    FLIGHT_FX.hellUnderLight.intensity = Math.max(FLIGHT_FX.hellUnderLight.intensity, hellAmt * hellAmt * 1.45);
  }
  if (FLIGHT_FX.godRayGroup && FLIGHT_FX.godRayMat && sm) {
    const cf = fwdVec(camYaw);
    const rayAmt = Math.max(0, 1 - hCloud * 1.75);
    FLIGHT_FX.godRayGroup.visible = rayAmt > 0.01;
    if (FLIGHT_FX.godRayGroup.visible) {
      FLIGHT_FX.godRayGroup.position.set(sm.pos.x + cf.x * 16, sm.pos.y, sm.pos.z + cf.z * 16);
      FLIGHT_FX.godRayGroup.rotation.y = camYaw;
      FLIGHT_FX.godRayMat.opacity = rayAmt * (0.20 + Math.sin(t * 0.7) * 0.03);
    }
  }
  if (FLIGHT_FX.hellGlowMesh && FLIGHT_FX.hellGlowMat && sm) {
    const cf = fwdVec(camYaw);
    const glowAmt = Math.max(0, (hCloud - 0.30) / 0.70);
    FLIGHT_FX.hellGlowMesh.visible = glowAmt > 0.01;
    if (FLIGHT_FX.hellGlowMesh.visible) {
      FLIGHT_FX.hellGlowMesh.position.set(sm.pos.x + cf.x * 24, sm.pos.y - 3.6, sm.pos.z + cf.z * 24);
      FLIGHT_FX.hellGlowMat.opacity = glowAmt * glowAmt * (0.58 + Math.sin(t * 2.4) * 0.08);
    }
  }
  if (typeof mBone !== 'undefined') {
    _lerp3Color(0xf7f3e8, 0x8e9098, 0x3b2426, h, mBone.color);
    if (mBone.emissive) _lerp3Color(0x1c1810, 0x0d0d12, 0x220404, h, mBone.emissive);
  }
  if (typeof mTrail !== 'undefined') {
    _lerp3Color(0xe0eaf6, 0x565864, 0x2a0f12, h, mTrail.color);
    if (mTrail.emissive) _lerp3Color(0x121822, 0x0c0c12, 0x340806, h, mTrail.emissive);
  }
  if (typeof mSig !== 'undefined') {
    _lerp3Color(0xf6d97a, 0x9a9384, 0x7a221c, h, mSig.color);
    if (mSig.emissive) _lerp3Color(0x4a3810, 0x161412, 0x3a0906, h, mSig.emissive);
  }
  if (typeof mStone !== 'undefined') {
    _lerp3Color(0xcbd2dc, 0x5b5d68, 0x2b1618, h, mStone.color);
    if (mStone.emissive) _lerp3Color(0x0d1014, 0x09090c, 0x1c0505, h, mStone.emissive);
  }

  // 4) Subtle vignette tint (warm soft halo in Paradise -> cold gray in Fissure -> crimson in Hell)
  const vig = typeof $ === 'function' ? $('vig') : null;
  if (vig) {
    if (h < 0.35) {
      const a = (0.35 - h) * 0.22;
      vig.style.background = `radial-gradient(ellipse at center, rgba(255,244,210,0) 58%, rgba(255,232,175,${a.toFixed(3)}) 100%)`;
    } else {
      const u = (h - 0.35) / 0.65;
      const r = Math.round(lerp(28, 92, u));
      const g = Math.round(lerp(26, 6, u));
      const b = Math.round(lerp(36, 10, u));
      const a = lerp(0.18, 0.56, u);
      vig.style.background = `radial-gradient(ellipse at center, rgba(0,0,0,0) 48%, rgba(${r},${g},${b},${a.toFixed(3)}) 100%)`;
    }
  }

  // 5) Environmental particles: drifting golden paradise motes <-> rising hell embers & ash
  if (FLIGHT_FX.envPoints && sm) {
    const cf = fwdVec(camYaw);
    const cr = rightVec(camYaw);
    const arr = FLIGHT_FX.envPoints.geometry.attributes.position.array;
    const col = FLIGHT_FX.envPoints.geometry.attributes.color.array;
    const rise = lerp(-0.35, 3.4, h); // gentle float in Paradise -> rising ash/embers from below in Hell
    const rush = Math.max(4, speed * 0.45);
    for (let i = 0; i < FLIGHT_FX.envData.length; i++) {
      const p = FLIGHT_FX.envData[i];
      p.fwd -= rush * p.spd * safeDt;
      p.up += rise * p.spd * safeDt;
      if (p.fwd < -5 || p.up > 9 || p.up < -7) {
        p.fwd = 26 + Math.random() * 10;
        p.lat = (Math.random() - 0.5) * 24;
        p.up = h > 0.55 ? (-5.5 + Math.random() * 4.5) : ((Math.random() - 0.5) * 11);
      }
      arr[i * 3] = sm.pos.x + cr.x * (px * 0.5 + p.lat) + cf.x * p.fwd;
      arr[i * 3 + 1] = sm.pos.y + py + p.up;
      arr[i * 3 + 2] = sm.pos.z + cr.z * (px * 0.5 + p.lat) + cf.z * p.fwd;

      // Color: warm gold/white in Paradise -> dim ash in Fissure -> glowing ember/ash in Hell
      const isEmber = p.seed > 0.42;
      const pr = h < 0.5 ? lerp(1.0, 0.58, h * 2) : lerp(0.58, isEmber ? 1.0 : 0.36, (h - 0.5) * 2);
      const pg = h < 0.5 ? lerp(0.92, 0.58, h * 2) : lerp(0.58, isEmber ? 0.34 : 0.24, (h - 0.5) * 2);
      const pb = h < 0.5 ? lerp(0.68, 0.64, h * 2) : lerp(0.64, isEmber ? 0.10 : 0.24, (h - 0.5) * 2);
      col[i * 3] = pr;
      col[i * 3 + 1] = pg;
      col[i * 3 + 2] = pb;
    }
    FLIGHT_FX.envPoints.geometry.attributes.position.needsUpdate = true;
    FLIGHT_FX.envPoints.geometry.attributes.color.needsUpdate = true;
  }
}

function _spawnFlightTrailParticle(x, y, z, vx, vy, vz, maxLife, r, g, b) {
  const d = FLIGHT_FX.trailData[FLIGHT_FX.trailIdx];
  FLIGHT_FX.trailIdx = (FLIGHT_FX.trailIdx + 1) % FLIGHT_FX.trailData.length;
  d.x = x; d.y = y; d.z = z;
  d.vx = vx; d.vy = vy; d.vz = vz;
  d.life = maxLife;
  d.maxLife = maxLife;
  d.r = r; d.g = g; d.b = b;
}

function _ensureFlightAudio() {
  if (FLIGHT_FX.audio || typeof AC === 'undefined' || !AC) return FLIGHT_FX.audio;
  try {
    const master = AC.createGain();
    master.gain.value = 0;
    master.connect(AC.destination);

    // 1) Continuous airy altitude wind (wide, gentle Q so it sounds like sky breeze, never an engine)
    const bufLen = AC.sampleRate * 2;
    const nBuf = AC.createBuffer(1, bufLen, AC.sampleRate);
    const ch = nBuf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) ch[i] = Math.random() * 2 - 1;
    const windSrc = AC.createBufferSource();
    windSrc.buffer = nBuf;
    windSrc.loop = true;
    const windFlt = AC.createBiquadFilter();
    windFlt.type = 'bandpass';
    windFlt.frequency.value = 920;
    windFlt.Q.value = 0.65;
    const windGain = AC.createGain();
    windGain.gain.value = 0.028;
    windSrc.connect(windFlt);
    windFlt.connect(windGain);
    windGain.connect(master);
    windSrc.start();

    // 2) Ethereal choir triad (C4, E4, G4) — detunes eerily during transition and fades in Hell
    const choirGain = AC.createGain();
    choirGain.gain.value = 0.028;
    const choirFlt = AC.createBiquadFilter();
    choirFlt.type = 'lowpass';
    choirFlt.frequency.value = 920;
    choirGain.connect(choirFlt);
    choirFlt.connect(master);

    const choirOscs = [261.63, 329.63, 392.00].map(f => {
      const o = AC.createOscillator();
      o.type = 'sine';
      o.frequency.value = f;
      o.connect(choirGain);
      o.start();
      return o;
    });

    FLIGHT_FX.audio = { master, windFlt, windGain, choirGain, choirOscs, noiseBuf: nBuf };
  } catch (e) {}
  return FLIGHT_FX.audio;
}

function stopFlightAudio() {
  const a = FLIGHT_FX.audio;
  if (typeof AC !== 'undefined' && AC) {
    try {
      if (a) a.master.gain.setTargetAtTime(0, AC.currentTime, 0.06);
      // Restore global horror drone when leaving flight
      if (typeof drone !== 'undefined' && drone) {
        const mv = typeof musicVol === 'number' ? musicVol : 1.0;
        const target = (typeof muted !== 'undefined' && muted) ? 0 : ((typeof paused !== 'undefined' && paused) ? 0.018 : 0.05) * mv;
        drone.gain.setTargetAtTime(target, AC.currentTime, 0.14);
      }
    } catch (e) {}
  }
}

function _playStereoWhisper(panDir, isHell) {
  if (typeof AC === 'undefined' || !AC || (typeof muted !== 'undefined' && muted)) return;
  const a = FLIGHT_FX.audio;
  if (!a || !a.noiseBuf) return;
  try {
    const now = AC.currentTime;
    const src = AC.createBufferSource();
    src.buffer = a.noiseBuf;
    const flt = AC.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.setValueAtTime(isHell ? 1350 : 1850, now);
    flt.frequency.exponentialRampToValueAtTime(isHell ? 720 : 1150, now + 0.45);
    flt.Q.value = 4.5;
    const g = AC.createGain();
    g.gain.setValueAtTime(0.0005, now);
    g.gain.linearRampToValueAtTime(0.032, now + 0.09);
    g.gain.exponentialRampToValueAtTime(0.0005, now + 0.52);
    src.connect(flt);
    flt.connect(g);
    if (typeof AC.createStereoPanner === 'function') {
      const pan = AC.createStereoPanner();
      pan.pan.value = panDir;
      g.connect(pan);
      pan.connect(AC.destination);
    } else {
      g.connect(AC.destination);
    }
    src.start(now, Math.random() * 1.1, 0.55);
  } catch (e) {}
}

function _playParadiseChime() {
  if (typeof AC === 'undefined' || !AC || (typeof muted !== 'undefined' && muted)) return;
  try {
    const now = AC.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    const freq = notes[Math.floor(Math.random() * notes.length)];
    const osc = AC.createOscillator();
    const g = AC.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0.0005, now);
    g.gain.linearRampToValueAtTime(0.026, now + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0004, now + 1.8);
    osc.connect(g);
    g.connect(AC.destination);
    osc.start(now);
    osc.stop(now + 1.85);
  } catch (e) {}
}

function updateFlightAudio(dt, h) {
  const activeSound = state === 'play' && !(typeof paused !== 'undefined' && paused) && !(typeof muted !== 'undefined' && muted);
  if (!activeSound) {
    stopFlightAudio();
    return;
  }
  const a = _ensureFlightAudio();
  if (!a || typeof AC === 'undefined' || !AC) return;
  const now = AC.currentTime;

  try {
    const mv = typeof musicVol === 'number' ? musicVol : 1.0;
    const sv = typeof sfxVol === 'number' ? sfxVol : 1.0;
    // Mute the low 41/43Hz sawtooth ground drone during Cloud Walk so it never rumbles like a combustion engine
    if (typeof drone !== 'undefined' && drone) {
      drone.gain.setTargetAtTime(0, now, 0.12);
    }
    a.master.gain.setTargetAtTime(Math.max(0, Math.min(1, mv)), now, 0.18);
    // Airy sky wind rises cleanly with flight speed (920Hz Paradise -> 380Hz Hell, wide soft Q)
    const speedNorm = Math.max(0, Math.min(1, (speed - FLIGHT_SPEED_CONFIG.START_SPEED) / Math.max(1, FLIGHT_SPEED_CONFIG.END_SPEED - FLIGHT_SPEED_CONFIG.START_SPEED)));
    const baseFreq = lerp(920, 380, h) + speedNorm * lerp(420, 220, h);
    const baseGain = (lerp(0.022, 0.038, h) + speedNorm * 0.024) * sv;
    a.windFlt.frequency.setTargetAtTime(baseFreq, now, 0.16);
    a.windGain.gain.setTargetAtTime(baseGain, now, 0.16);

    // Ethereal choir is lush in Paradise, detunes unsettlingly in transition, fades out in deep Hell
    const choirVol = Math.max(0.002, (1 - h * 0.85) * 0.024);
    a.choirGain.gain.setTargetAtTime(choirVol, now, 0.2);
    const detuneSpread = Math.max(0, (h - 0.22) * 95); // cents of eerie detuning
    a.choirOscs[0].detune.setTargetAtTime(-detuneSpread, now, 0.25);
    a.choirOscs[1].detune.setTargetAtTime(detuneSpread * 0.7, now, 0.25);
    a.choirOscs[2].detune.setTargetAtTime(-detuneSpread * 1.15, now, 0.25);
  } catch (e) {}

  // Periodic chimes (Paradise) vs off-rhythm asylum bell (Transition/Hell)
  FLIGHT_FX.nextChimeT -= dt;
  if (FLIGHT_FX.nextChimeT <= 0) {
    if (h < 0.42) {
      _playParadiseChime();
      FLIGHT_FX.nextChimeT = 3.8 + Math.random() * 2.8;
    } else {
      playFlightObsSfx('bell');
      FLIGHT_FX.nextChimeT = 3.2 + Math.random() * 3.4;
    }
  }

  // Lateral stereo whispers (Transition) & whispered giggles/chains (Hell)
  if (h >= 0.34) {
    FLIGHT_FX.nextWhisperT -= dt;
    if (FLIGHT_FX.nextWhisperT <= 0) {
      const side = Math.random() < 0.5 ? -0.85 : 0.85;
      _playStereoWhisper(side, h > 0.68);
      if (h > 0.72 && Math.random() < 0.35) playFlightObsSfx('chain');
      FLIGHT_FX.nextWhisperT = lerp(5.2, 2.6, (h - 0.34) / 0.66) + Math.random() * 2.0;
    }
  }

  // Subtle low heartbeat pulse in deep Hell
  if (h > 0.68) {
    FLIGHT_FX.nextHeartT -= dt;
    if (FLIGHT_FX.nextHeartT <= 0) {
      if (typeof thump === 'function') thump(0.16 + (h - 0.68) * 0.35);
      FLIGHT_FX.nextHeartT = lerp(1.05, 0.68, (h - 0.68) / 0.32);
    }
  }
}

function playFlightObsSfx(kind) {
  if (typeof AC === 'undefined' || !AC || (typeof muted !== 'undefined' && muted)) return;
  try {
    const now = AC.currentTime;
    if (kind === 'bell') {
      // Institutional asylum bell toll (inharmonic metallic chime)
      for (const [freq, amp] of [[290, 0.055], [585, 0.03], [860, 0.018]]) {
        const osc = AC.createOscillator();
        const g = AC.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(amp, now + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0008, now + 1.15);
        osc.connect(g); g.connect(AC.destination);
        osc.start(now); osc.stop(now + 1.2);
      }
    } else if (kind === 'med') {
      // Soft muffled woozy chord when passing through medication cloud
      const osc = AC.createOscillator();
      const g = AC.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(210, now);
      osc.frequency.exponentialRampToValueAtTime(145, now + 0.55);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.06, now + 0.08);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
      osc.connect(g); g.connect(AC.destination);
      osc.start(now); osc.stop(now + 0.62);
    } else if (kind === 'hand') {
      // Deep low rumble telegraphing the rising giant orderly hand
      const osc = AC.createOscillator();
      const g = AC.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(95, now);
      osc.frequency.exponentialRampToValueAtTime(52, now + 0.48);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.075, now + 0.06);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.52);
      osc.connect(g); g.connect(AC.destination);
      osc.start(now); osc.stop(now + 0.54);
    } else if (kind === 'chain') {
      // Metallic rattle
      const osc = AC.createOscillator();
      const g = AC.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(980, now);
      osc.frequency.exponentialRampToValueAtTime(420, now + 0.14);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.028, now + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.connect(g); g.connect(AC.destination);
      osc.start(now); osc.stop(now + 0.17);
    }
  } catch (e) {}
}

// Independent timers keep the longer visual aftereffect from slowing steering.
const FLIGHT_MED = Object.freeze({hw:2.45, halfHeight:1.55, hd:2.6, guide:3.82, blurSeconds:4.2});
function triggerFlightSedation(dur = 2.6, blurSeconds = dur) {
  FLIGHT_FX.blurT = Math.max(FLIGHT_FX.blurT, blurSeconds);
  FLIGHT_FX.sedatedT = Math.max(FLIGHT_FX.sedatedT, dur);
  playFlightObsSfx('med');
}

function playImpSfx(kind) {
  if (typeof AC === 'undefined' || !AC || (typeof muted !== 'undefined' && muted)) return;
  try {
    const now = AC.currentTime;
    if (kind === 'warn') {
      // Short mischievous shriek telegraph before lunge
      const osc = AC.createOscillator();
      const g = AC.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(860, now + 0.09);
      osc.frequency.exponentialRampToValueAtTime(420, now + 0.19);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.055, now + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.21);
      osc.connect(g); g.connect(AC.destination);
      osc.start(now); osc.stop(now + 0.22);
    } else if (kind === 'laugh') {
      // 3-note sly cackle when releasing & diving below the clouds
      const notes = [640, 560, 470];
      notes.forEach((freq, idx) => {
        const st = now + idx * 0.095;
        const osc = AC.createOscillator();
        const g = AC.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, st);
        osc.frequency.exponentialRampToValueAtTime(freq * 0.72, st + 0.08);
        g.gain.setValueAtTime(0.001, st);
        g.gain.linearRampToValueAtTime(0.065, st + 0.015);
        g.gain.exponentialRampToValueAtTime(0.001, st + 0.085);
        osc.connect(g); g.connect(AC.destination);
        osc.start(st); osc.stop(st + 0.09);
      });
    }
  } catch (e) {}
}

function attachImpToPlayer(impMesh) {
  ensureFlightVisuals();
  if (!impMesh) return;
  // Hide telegraph ring once attached
  if (impMesh.userData && impMesh.userData.warnRing) impMesh.userData.warnRing.visible = false;
  if (FLIGHT_FX.clingingImps.length >= FLIGHT_SPEED_CONFIG.MAX_CLINGING_IMPS) {
    // Cap simultaneous clinging imps so flight stays fair; extra imp just dives away laughing
    _sendImpDiving(impMesh, 1);
    return;
  }
  if (impMesh.parent && impMesh.parent !== FLIGHT_FX.group) impMesh.parent.remove(impMesh);
  FLIGHT_FX.group.add(impMesh);
  const slot = FLIGHT_FX.clingingImps.length;
  const side = slot === 0 ? -1 : 1;
  FLIGHT_FX.clingingImps.push({
    mesh: impMesh,
    timer: 2.05,
    side,
    latOff: side * 0.34,
    backOff: 0.78 + slot * 0.16,
    upOff: -0.22
  });
  FLIGHT_FX.impClingT = Math.max(FLIGHT_FX.impClingT, 2.05);
  FLIGHT_FX.hhOffset = Math.min(0.55, FLIGHT_FX.hhOffset + 0.14);
  if (typeof playImpSfx === 'function') playImpSfx('cling');
  if (typeof shake !== 'undefined' && (typeof screenShakeEnabled === 'undefined' || screenShakeEnabled) && !(typeof reduceMotion !== 'undefined' && reduceMotion)) shake = Math.max(shake, 0.36);
  if (typeof flash !== 'undefined' && !(typeof reduceFlashes !== 'undefined' && reduceFlashes)) flash = Math.max(flash, 0.25);
  if (typeof thump === 'function') thump(0.42);
}

function _sendImpDiving(impMesh, sideDir = 1) {
  ensureFlightVisuals();
  if (impMesh.userData && impMesh.userData.warnRing) impMesh.userData.warnRing.visible = false;
  if (impMesh.parent && impMesh.parent !== FLIGHT_FX.group) impMesh.parent.remove(impMesh);
  FLIGHT_FX.group.add(impMesh);
  FLIGHT_FX.divingImps.push({
    mesh: impMesh,
    vx: sideDir * (2.2 + Math.random() * 1.8),
    vy: -3.2 - Math.random() * 1.6,
    vz: (Math.random() - 0.5) * 2.0,
    life: 2.2
  });
  playImpSfx('laugh');
}

function releaseAllClingingImps(byCherub = false) {
  while (FLIGHT_FX.clingingImps.length > 0) {
    const c = FLIGHT_FX.clingingImps.pop();
    _sendImpDiving(c.mesh, c.side);
  }
  if (byCherub) {
    FLIGHT_FX.impClingT = 0;
  }
}

function updateFlightImps(dt) {
  const safeDt = Math.max(0.001, Math.min(0.05, dt));
  const play = state === 'play';
  const f = fwdVec(curYaw);
  const r = rightVec(curYaw);

  // Update clinging imps: drag player downward, raise heavenHell & Dread, flap furiously
  for (let i = FLIGHT_FX.clingingImps.length - 1; i >= 0; i--) {
    const c = FLIGHT_FX.clingingImps[i];
    c.timer -= safeDt;
    const m = c.mesh;
    const jig = Math.sin(t * 28 + i * 2.1) * 0.08;
    m.position.set(
      P.position.x + r.x * (c.latOff + jig) - f.x * c.backOff,
      P.position.y + c.upOff + Math.cos(t * 24 + i) * 0.06,
      P.position.z + r.z * (c.latOff + jig) - f.z * c.backOff
    );
    m.rotation.set(0.35, curYaw + Math.PI, Math.sin(t * 22 + i) * 0.25);
    if (m.userData && m.userData.wings) {
      const fl = Math.sin(t * 26 + i) * 0.65;
      m.userData.wings[0].rotation.z = 0.25 + fl;
      m.userData.wings[1].rotation.z = -0.25 - fl;
    }

    if (play) {
      // Noticeable downward pull (beatable by flying up, never unfair)
      py = Math.max(0.9, py - 3.4 * safeDt);
      FLIGHT_FX.hhOffset = Math.min(0.55, FLIGHT_FX.hhOffset + 0.14 * safeDt);
      if (!immortal) {
        dread = Math.min(1, dread + 0.085 * safeDt);
        if (dread >= 1 && typeof die === 'function') {
          releaseAllClingingImps(false);
          die(null, 'pursuer_caught');
          return;
        }
      }
      FLIGHT_FX.impClingT = Math.max(FLIGHT_FX.impClingT, c.timer);
    }

    if (c.timer <= 0) {
      FLIGHT_FX.clingingImps.splice(i, 1);
      _sendImpDiving(c.mesh, c.side);
    }
  }

  // Update released diving imps: spin & plunge beneath the clouds
  for (let i = FLIGHT_FX.divingImps.length - 1; i >= 0; i--) {
    const d = FLIGHT_FX.divingImps[i];
    d.life -= safeDt;
    d.vy -= 16 * safeDt;
    d.mesh.position.x += d.vx * safeDt;
    d.mesh.position.y += d.vy * safeDt;
    d.mesh.position.z += d.vz * safeDt;
    d.mesh.rotation.y += safeDt * 13;
    d.mesh.rotation.z += safeDt * 8.5;
    if (d.life <= 0 || d.mesh.position.y < P.position.y - 14) {
      releaseTrackRoot(d.mesh);
      FLIGHT_FX.divingImps.splice(i, 1);
    }
  }
}

function startOrbitingCherub(cherubMesh) {
  ensureFlightVisuals();
  if (!cherubMesh) return;
  if (cherubMesh.parent && cherubMesh.parent !== FLIGHT_FX.group) cherubMesh.parent.remove(cherubMesh);
  FLIGHT_FX.group.add(cherubMesh);
  FLIGHT_FX.orbitingCherubs.push({
    mesh: cherubMesh,
    angle: Math.random() * Math.PI * 2,
    life: 1.15,
    maxLife: 1.15,
    featherAccum: 0
  });
}

// Per-frame behavior for active cherubs in act2_3_clouds:
// - Normal: gentle wing flap & hover
// - High heavenHell: uncanny stillness (frozen wings, head slowly turning to watch player)
// - Rare mimic: telegraphed dark membranous wings + crimson halo before transforming into an imp
function updateFlightCherubEntry(s, dt, ds, idx) {
  const m = s.m;
  const ud = m.userData || {};
  const h = typeof heavenHell !== 'undefined' ? heavenHell : 0;

  // Rare telegraphed mimic transformation (fair reaction window: warns 26m..15.5m, morphs at 15.5m)
  if (s.mimic && ds < 26 && ds > 0) {
    if (ds > 15.5) {
      const pulse = 0.5 + 0.5 * Math.sin(t * 24);
      if (ud.haloMat) ud.haloMat.color.setRGB(1.0, 0.18 + pulse * 0.2, 0.22);
      if (ud.spriteMat) ud.spriteMat.color.setRGB(1.0, 0.28 + pulse * 0.2, 0.28);
      if (ud.wings) { ud.wings[0].visible = false; ud.wings[1].visible = false; }
      if (ud.darkWings) {
        ud.darkWings[0].visible = true;
        ud.darkWings[1].visible = true;
        const fl = Math.sin(t * 22) * 0.55;
        ud.darkWings[0].rotation.z = 0.25 + fl;
        ud.darkWings[1].rotation.z = -0.25 - fl;
      }
      if (!s.mimicWarned) {
        s.mimicWarned = true;
        playImpSfx('warn');
      }
      return false;
    } else {
      // Transform into an imp with fair dodge distance (~15m ahead)
      releaseTrackRoot(m);
      if (typeof mkImp === 'function') {
        mkImp(s.seg, s.s, s.x, s.y);
      }
      return true; // signal caller to splice from sigs
    }
  }

  const uncanny = h >= 0.40 && (s.uncannySeed != null ? s.uncannySeed < (h - 0.22) : false);
  if (ud.spriteMat) {
    // Billboard cherub: gently bobs in Paradise; completely still & cold-tinted when uncanny
    if (uncanny) {
      ud.spriteMat.color.setRGB(0.84, 0.85, 0.90);
      ud.spriteMat.rotation = 0;
    } else {
      ud.spriteMat.color.setRGB(1.0, 0.99, 0.95);
      ud.spriteMat.rotation = Math.sin(t * 3.2 + idx) * 0.08;
    }
  }
  if (uncanny) {
    // Uncanny: completely still wings & body; only the head slowly turns to track the player
    if (ud.wings) {
      ud.wings[0].rotation.z = 0.18;
      ud.wings[1].rotation.z = -0.18;
    }
    if (ud.headGrp && typeof P !== 'undefined') {
      const dx = P.position.x - m.position.x;
      const dz = P.position.z - m.position.z;
      const targetLocalYaw = Math.atan2(dx, dz) - m.rotation.y;
      let diff = ((targetLocalYaw - ud.headGrp.rotation.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      ud.headGrp.rotation.y += diff * Math.min(1, dt * 2.2);
    }
  } else {
    m.rotation.y += dt * 1.4;
    if (ud.wings) {
      const w = Math.sin(t * 9.5 + idx) * 0.42;
      ud.wings[0].rotation.z = 0.32 + w;
      ud.wings[1].rotation.z = -0.32 - w;
    }
  }
  return false;
}

function updateOrbitingCherubs(dt) {
  const safeDt = Math.max(0.001, Math.min(0.05, dt));
  for (let i = FLIGHT_FX.orbitingCherubs.length - 1; i >= 0; i--) {
    const oc = FLIGHT_FX.orbitingCherubs[i];
    oc.life -= safeDt;
    oc.angle += safeDt * 7.8;
    const prog = 1 - Math.max(0, oc.life / oc.maxLife);
    const rad = 1.15 * (1 - prog * 0.35);
    const up = 0.2 + prog * 1.1;
    oc.mesh.position.set(
      P.position.x + Math.cos(oc.angle) * rad,
      P.position.y + up,
      P.position.z + Math.sin(oc.angle) * rad
    );
    oc.mesh.rotation.y = -oc.angle;
    oc.mesh.scale.setScalar(Math.max(0.01, 1 - prog * 0.65));
    if (oc.mesh.userData && oc.mesh.userData.wings) {
      const w = Math.sin(t * 16 + i) * 0.48;
      oc.mesh.userData.wings[0].rotation.z = 0.35 + w;
      oc.mesh.userData.wings[1].rotation.z = -0.35 - w;
    }
    // Emit a short luminous feather/sparkle trail
    oc.featherAccum += safeDt * 18;
    while (oc.featherAccum >= 1) {
      oc.featherAccum -= 1;
      _spawnFlightTrailParticle(
        oc.mesh.position.x,
        oc.mesh.position.y,
        oc.mesh.position.z,
        (Math.random() - 0.5) * 0.9,
        0.3 + Math.random() * 0.6,
        (Math.random() - 0.5) * 0.9,
        0.42,
        1.0, 0.92, 0.55
      );
    }
    if (oc.life <= 0) {
      releaseTrackRoot(oc.mesh);
      FLIGHT_FX.orbitingCherubs.splice(i, 1);
    }
  }
}

function triggerFlightCherubPulse(worldPos) {
  ensureFlightVisuals();
  FLIGHT_FX.cherubPulseT = 1.0;
  FLIGHT_FX.hhOffset = Math.max(-0.45, FLIGHT_FX.hhOffset - 0.16);
  releaseAllClingingImps(true);
  if (typeof playCherubReliefSfx === 'function') playCherubReliefSfx();
  const ox = worldPos ? worldPos.x : P.position.x;
  const oy = worldPos ? worldPos.y : P.position.y;
  const oz = worldPos ? worldPos.z : P.position.z;
  // Short burst of golden feathers/sparks
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + Math.random() * 0.4;
    const sp = 1.6 + Math.random() * 2.4;
    _spawnFlightTrailParticle(
      ox + (Math.random() - 0.5) * 0.5,
      oy + (Math.random() - 0.5) * 0.5,
      oz + (Math.random() - 0.5) * 0.5,
      Math.cos(a) * sp,
      (Math.random() - 0.25) * 2.2,
      Math.sin(a) * sp,
      0.55 + Math.random() * 0.35,
      1.0, 0.88, 0.48
    );
  }
}

function triggerFlightHitJolt() {
  FLIGHT_FX.hitJoltT = 0.52;
  FLIGHT_FX.hitJoltDir = Math.random() < 0.5 ? 1 : -1;
  FLIGHT_FX.hhOffset = Math.min(0.45, FLIGHT_FX.hhOffset + 0.18);
}

function _clearFlightSetpieces() {
  for (const sp of FLIGHT_FX.setpieces) {
    releaseTrackRoot(sp.mesh);
  }
  FLIGHT_FX.setpieces.length = 0;
  FLIGHT_FX.sp600Done = false;
  FLIGHT_FX.sp1200Done = false;
  FLIGHT_FX.sp1850Done = false;
}

// Prompt 7 — Three non-blocking narrative setpieces during act2_3_clouds (never takes control from player)
function _spawnSetpiece600(sm) {
  ensureFlightVisuals();
  const f = fwdVec(curYaw), r = rightVec(curYaw);
  const g = new THREE.Group();
  // Empty hospital bed carried horizontally across the flight path by 4 cherubs
  const frame = new THREE.Mesh(new THREE.BoxGeometry(2.8, .18, 1.35), typeof _mAsylumIron !== 'undefined' ? _mAsylumIron : mStone);
  const matt = new THREE.Mesh(new THREE.BoxGeometry(2.6, .26, 1.22), mBone); matt.position.y = .20;
  const head = new THREE.Mesh(new THREE.BoxGeometry(.14, 1.0, 1.35), typeof _mAsylumIron !== 'undefined' ? _mAsylumIron : mStone); head.position.set(-1.35, .45, 0);
  const foot = new THREE.Mesh(new THREE.BoxGeometry(.14, .75, 1.35), typeof _mAsylumIron !== 'undefined' ? _mAsylumIron : mStone); foot.position.set(1.35, .32, 0);
  g.add(frame, matt, head, foot);
  if (flightArtEnabled()) flightBedTrim(g);
  const bearers = [];
  if (typeof mkCherub === 'function') {
    for (const [cx, cz] of [[-1.35, -.75], [1.35, -.75], [-1.35, .75], [1.35, .75]]) {
      const ch = mkCherub();
      ch.position.set(cx, .65, cz);
      g.add(ch);
      bearers.push(ch);
    }
  }
  const basePos = sm.pos.clone().addScaledVector(f, 34);
  g.position.copy(basePos).addScaledVector(r, -10).add(new THREE.Vector3(0, 4.7, 0));
  g.rotation.y = curYaw;
  FLIGHT_FX.group.add(ownTrackRoot(g));
  FLIGHT_FX.setpieces.push({
    kind: 'sp600',
    mesh: g,
    basePos,
    right: r.clone(),
    lat: -10,
    bearers,
    life: 14
  });
  _playParadiseChime();
}

function _spawnSetpiece1200(sm) {
  ensureFlightVisuals();
  const f = fwdVec(curYaw);
  const g = new THREE.Group();
  // Grand celestial arch opening into a dark endless psychiatric corridor behind it
  const pilMat = mBone, archMat = mSig;
  const ironMat = typeof _mAsylumIron !== 'undefined' ? _mAsylumIron : mStone;
  for (const sx of [-4.4, 4.4]) {
    const pil = new THREE.Mesh(new THREE.BoxGeometry(1.0, 8.6, 1.0), pilMat);
    pil.position.set(sx, 4.3, 0);
    g.add(pil);
  }
  const archTop = new THREE.Mesh(new THREE.BoxGeometry(10.2, 1.0, 1.2), archMat);
  archTop.position.set(0, 8.8, 0);
  g.add(archTop);

  // Two swinging barred leaves that open as player approaches
  const leafL = new THREE.Group(); leafL.position.set(-3.9, 4.2, 0);
  const leafR = new THREE.Group(); leafR.position.set(3.9, 4.2, 0);
  for (let i = 0; i < 4; i++) {
    const bL = new THREE.Mesh(new THREE.CylinderGeometry(.08, .08, 7.8, 5), ironMat); bL.position.set(.5 + i * .9, 0, 0); leafL.add(bL);
    const bR = new THREE.Mesh(new THREE.CylinderGeometry(.08, .08, 7.8, 5), ironMat); bR.position.set(-.5 - i * .9, 0, 0); leafR.add(bR);
  }
  g.add(leafL, leafR);

  // Deep psychiatric corridor illusion behind the gate (-Z in local space)
  const corrWallMat = new THREE.MeshStandardMaterial({ color: 0x26292d, emissive: 0x0a0d0e, roughness: 0.92, side: THREE.DoubleSide });
  const corrFloor = new THREE.Mesh(new THREE.PlaneGeometry(8.2, 34), corrWallMat);
  corrFloor.rotation.x = -Math.PI / 2; corrFloor.position.set(0, 0.3, -17.5);
  const corrCeil = new THREE.Mesh(new THREE.PlaneGeometry(8.2, 34), corrWallMat);
  corrCeil.rotation.x = Math.PI / 2; corrCeil.position.set(0, 8.2, -17.5);
  const corrL = new THREE.Mesh(new THREE.PlaneGeometry(34, 8.0), corrWallMat);
  corrL.rotation.y = Math.PI / 2; corrL.position.set(-4.1, 4.25, -17.5);
  const corrR = new THREE.Mesh(new THREE.PlaneGeometry(34, 8.0), corrWallMat);
  corrR.rotation.y = -Math.PI / 2; corrR.position.set(4.1, 4.25, -17.5);
  g.add(corrFloor, corrCeil, corrL, corrR);
  if (flightArtEnabled()) flightWardTrim(g, -.6);

  const flLights = [];
  const flMat = new THREE.MeshBasicMaterial({ color: 0xd8f0e8 });
  for (let z = -5; z >= -30; z -= 6.5) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.12, 0.35), flMat);
    strip.position.set(0, 8.05, z);
    g.add(strip);
    flLights.push(strip);
  }

  g.position.copy(sm.pos).addScaledVector(f, 44);
  g.rotation.y = curYaw;
  FLIGHT_FX.group.add(ownTrackRoot(g));
  FLIGHT_FX.setpieces.push({
    kind: 'sp1200',
    mesh: g,
    leafL,
    leafR,
    flLights,
    impsReleased: false,
    life: 16
  });
  playFlightObsSfx('bell');
}

function _spawnSetpiece1850(sm) {
  ensureFlightVisuals();
  const f = fwdVec(curYaw);
  const g = new THREE.Group();

  // 6 cherubs lining both sides of the False Dawn path — ALL turned away from the player!
  if (typeof mkCherub === 'function') {
    for (let i = 0; i < 6; i++) {
      const ch = mkCherub();
      const side = i % 2 === 0 ? -1 : 1;
      const zOff = -i * 6.5;
      ch.position.set(side * 4.4, 3.6 + (i % 3) * 0.65, zOff);
      // Turned completely away (facing -Z, showing only their backs)
      ch.rotation.y = Math.PI;
      if (ch.userData && ch.userData.wings) {
        ch.userData.wings[0].rotation.z = 0.16;
        ch.userData.wings[1].rotation.z = -0.16;
      }
      g.add(ch);
    }
  }

  // Final grand gate opening into the psychiatric ward at the end of the corridor
  const ironMat = typeof _mAsylumIron !== 'undefined' ? _mAsylumIron : mStone;
  const wardMat = new THREE.MeshStandardMaterial({ color: 0x32383c, emissive: 0x101416, roughness: 0.9, side: THREE.DoubleSide });
  const gateZ = -42;
  for (const sx of [-4.6, 4.6]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(1.1, 9.0, 1.1), mBone);
    p.position.set(sx, 4.5, gateZ);
    g.add(p);
  }
  const topB = new THREE.Mesh(new THREE.BoxGeometry(10.6, 1.1, 1.2), mSig);
  topB.position.set(0, 9.2, gateZ);
  g.add(topB);
  const wardFloor = new THREE.Mesh(new THREE.PlaneGeometry(8.6, 26), wardMat);
  wardFloor.rotation.x = -Math.PI / 2; wardFloor.position.set(0, 0.2, gateZ - 13);
  const wardL = new THREE.Mesh(new THREE.PlaneGeometry(26, 8.6), wardMat);
  wardL.rotation.y = Math.PI / 2; wardL.position.set(-4.3, 4.5, gateZ - 13);
  const wardR = new THREE.Mesh(new THREE.PlaneGeometry(26, 8.6), wardMat);
  wardR.rotation.y = -Math.PI / 2; wardR.position.set(4.3, 4.5, gateZ - 13);
  const wardBack = new THREE.Mesh(new THREE.PlaneGeometry(8.6, 8.6), ironMat);
  wardBack.position.set(0, 4.5, gateZ - 26);
  g.add(wardFloor, wardL, wardR, wardBack);
  if (flightArtEnabled()) flightWardTrim(g, gateZ);

  g.position.copy(sm.pos).addScaledVector(f, 38);
  g.rotation.y = curYaw;
  FLIGHT_FX.group.add(ownTrackRoot(g));
  FLIGHT_FX.setpieces.push({
    kind: 'sp1850',
    mesh: g,
    life: 20
  });
  _playParadiseChime();
}

function updateFlightSetpieces(dt, sm) {
  if (state !== 'play' || !sm) return;
  const safeDt = Math.max(0.001, Math.min(0.05, dt));

  if (!FLIGHT_FX.sp600Done && dist >= 580 && dist < 660) {
    FLIGHT_FX.sp600Done = true;
    _spawnSetpiece600(sm);
  }
  if (!FLIGHT_FX.sp1200Done && dist >= 1180 && dist < 1260) {
    FLIGHT_FX.sp1200Done = true;
    _spawnSetpiece1200(sm);
  }
  if (!FLIGHT_FX.sp1850Done && dist >= 1835 && dist < 1960) {
    FLIGHT_FX.sp1850Done = true;
    _spawnSetpiece1850(sm);
  }

  for (let i = FLIGHT_FX.setpieces.length - 1; i >= 0; i--) {
    const sp = FLIGHT_FX.setpieces[i];
    sp.life -= safeDt;
    if (sp.kind === 'sp600') {
      sp.lat += safeDt * 3.1;
      sp.mesh.position.copy(sp.basePos).addScaledVector(sp.right, sp.lat).add(new THREE.Vector3(0, 4.7 + Math.sin(t * 2.1) * 0.25, 0));
      for (let b = 0; b < sp.bearers.length; b++) {
        const w = sp.bearers[b].userData && sp.bearers[b].userData.wings;
        if (w) {
          const fl = Math.sin(t * 10 + b) * 0.42;
          w[0].rotation.z = 0.32 + fl;
          w[1].rotation.z = -0.32 - fl;
        }
      }
    } else if (sp.kind === 'sp1200') {
      const distToGate = sp.mesh.position.distanceTo(P.position);
      const openAmt = Math.max(0, Math.min(1, (38 - distToGate) / 18));
      sp.leafL.rotation.y = openAmt * 1.45;
      sp.leafR.rotation.y = -openAmt * 1.45;
      for (let k = 0; k < sp.flLights.length; k++) {
        sp.flLights[k].visible = Math.sin(t * (18 + k * 4)) > -0.65;
      }
      if (!sp.impsReleased && distToGate < 28 && typeof mkImp === 'function' && curSeg) {
        sp.impsReleased = true;
        const spawnS = Math.min(curSeg.len - 2, segS + 16);
        mkImp(curSeg, spawnS, -2.4, 3.2);
        mkImp(curSeg, spawnS, 2.4, 4.6);
      }
    }
    if (sp.life <= 0) {
      releaseTrackRoot(sp.mesh);
      FLIGHT_FX.setpieces.splice(i, 1);
    }
  }
}

function resetFlightPresentation() {
  if (flightSky) flightSky.visible = false;
  _restoreFlightMaterials();
  stopFlightAudio();
  _clearFlightSetpieces();
  for (const c of FLIGHT_FX.clingingImps) { releaseTrackRoot(c.mesh); }
  for (const d of FLIGHT_FX.divingImps) { releaseTrackRoot(d.mesh); }
  for (const oc of FLIGHT_FX.orbitingCherubs) { releaseTrackRoot(oc.mesh); }
  FLIGHT_FX.clingingImps.length = 0;
  FLIGHT_FX.divingImps.length = 0;
  FLIGHT_FX.orbitingCherubs.length = 0;
  FLIGHT_FX.impNearFrame = 0;
  FLIGHT_FX.impContam = 0;
  FLIGHT_FX.sedatedT = 0;
  FLIGHT_FX.blurT = 0;
  const cv = typeof $ === 'function' ? $('c') : null;
  if (cv && cv.style.filter) cv.style.filter = '';
  FLIGHT_FX.active = false;
  heavenHell = 0;
  FLIGHT_FX.hhOffset = 0;
  FLIGHT_FX.hhDebugOverride = null;
  FLIGHT_FX.prevVx = 0;
  FLIGHT_FX.prevVy = 0;
  FLIGHT_FX.ax = 0;
  FLIGHT_FX.ay = 0;
  FLIGHT_FX.pitch = -1.18;
  FLIGHT_FX.pitchV = 0;
  FLIGHT_FX.roll = 0;
  FLIGHT_FX.rollV = 0;
  FLIGHT_FX.yawOff = 0;
  FLIGHT_FX.yawOffV = 0;
  FLIGHT_FX.limbLagPitch = 0;
  FLIGHT_FX.limbLagRoll = 0;
  FLIGHT_FX.cherubPulseT = 0;
  FLIGHT_FX.hitJoltT = 0;
  FLIGHT_FX.impClingT = 0;
  FLIGHT_FX.camLagX = 0;
  FLIGHT_FX.camLagY = 3.6;
  FLIGHT_FX.camRoll = 0;
  FLIGHT_FX.fovBoost = 0;
  if (FLIGHT_FX.group) FLIGHT_FX.group.visible = false;
  if (FLIGHT_FX.pulseMesh) FLIGHT_FX.pulseMesh.visible = false;
  for (let i = 0; i < FLIGHT_FX.trailData.length; i++) {
    FLIGHT_FX.trailData[i].life = 0;
    if (FLIGHT_FX.trailPoints) {
      FLIGHT_FX.trailPoints.geometry.attributes.position.array[i * 3 + 1] = -999;
    }
  }
  if (FLIGHT_FX.trailPoints) {
    FLIGHT_FX.trailPoints.geometry.attributes.position.needsUpdate = true;
  }
}

function _applyFlightRigPose(dt, climb, dive, bankNorm, clingAmt, joltAmt) {
  // Smooth limb lag behind torso orientation
  const lagRate = Math.min(1, dt * 6.5);
  FLIGHT_FX.limbLagPitch += ((climb - dive) - FLIGHT_FX.limbLagPitch) * lagRate;
  FLIGHT_FX.limbLagRoll += (bankNorm - FLIGHT_FX.limbLagRoll) * lagRate;

  const lp = FLIGHT_FX.limbLagPitch;
  const lr = FLIGHT_FX.limbLagRoll;
  // Slow, irregular dreamy drift (explicitly non-rhythmic — never reads as swimming strokes!)
  const driftA = Math.sin(t * 0.93) * 0.04 + Math.sin(t * 1.61 + 1.1) * 0.025;
  const driftB = Math.cos(t * 0.77 + 0.6) * 0.035;
  const kickL = clingAmt > 0.01 ? Math.sin(t * 21.0) * 0.55 * clingAmt : 0;
  const kickR = clingAmt > 0.01 ? Math.sin(t * 24.5 + 1.7) * 0.55 * clingAmt : 0;

  // Fallback primitive limbs (if GLB hasn't loaded)
  if (typeof legs !== 'undefined' && legs.length === 2) {
    const baseLegRx = 0.22 - climb * 0.14 + dive * 0.12 + lp * 0.10;
    legs[0].rotation.x = baseLegRx + driftA * 0.5 + kickL;
    legs[1].rotation.x = baseLegRx + driftB * 0.5 + kickR;
  }
  if (typeof pArms !== 'undefined' && pArms.length === 2) {
    // Relaxed swept-back human-wing arms (NOT swimming strokes, NOT rigid superhero forward punch)
    const sweepBack = 0.58 + climb * 0.24 - dive * 0.26 - lp * 0.14;
    const outSpreadL = -0.82 - Math.max(0, -lr) * 0.26 - driftA;
    const outSpreadR = 0.82 + Math.max(0, lr) * 0.26 + driftB;
    pArms[0].rotation.set(sweepBack + joltAmt * 0.35, 0, outSpreadL);
    pArms[1].rotation.set(sweepBack - joltAmt * 0.35, 0, outSpreadR);
  }

  if (!activePlayerModel) return;

  // Flight has exclusive ownership of the rig; clear the previous ground pose.
  const controller = activePlayerModel.userData.actorAnimation;
  if (controller) controller.update(dt, 'flight');

  let b = activePlayerModel.userData.rigBones;
  if (!b) {
    b = {};
    activePlayerModel.traverse(o => {
      if (o.isBone && o.name) {
        b[o.name] = {
          bone: o,
          baseRx: o.rotation.x,
          baseRy: o.rotation.y,
          baseRz: o.rotation.z,
          baseY: o.position.y
        };
      }
    });
    activePlayerModel.userData.rigBones = b;
  }

  // Spine: dreamy arched chest opening on climb, gentle tuck on dive, soft curve follow (absolute symmetric angles)
  if (b.Hips) {
    b.Hips.bone.position.y = b.Hips.baseY;
    b.Hips.bone.rotation.set(0, 0, 0);
  }
  if (b.Spine) {
    b.Spine.bone.rotation.set(
      -0.12 - climb * 0.16 + dive * 0.14 + joltAmt * 0.20,
      lr * 0.10,
      lr * 0.12 + driftB
    );
  }
  if (b.Spine1) {
    b.Spine1.bone.rotation.set(
      -0.10 - climb * 0.12 + dive * 0.10,
      lr * 0.08,
      lr * 0.08
    );
  }
  if (b.Spine2) {
    b.Spine2.bone.rotation.set(-0.06 - climb * 0.08 + dive * 0.06, 0, 0);
  }

  // Head & Neck: looking forward along the flight trajectory and leaning into turns
  if (b.Neck) {
    b.Neck.bone.rotation.set(
      -0.36 - climb * 0.10 + dive * 0.12,
      -lr * 0.18,
      -lr * 0.08
    );
  }
  if (b.Head) {
    b.Head.bone.rotation.set(
      -0.38 - climb * 0.08 + dive * 0.14,
      -lr * 0.22,
      0
    );
  }

  // Arms: NiGHTS-inspired relaxed/sedated swept-back human wings (heavy, soft elbows — never swimming or heroic fists)
  const armSweep = 0.44 + climb * 0.26 - dive * 0.28 - lp * 0.16;
  const openL = 0.66 + Math.max(0, -lr) * 0.28 + driftA;
  const openR = 0.66 + Math.max(0, lr) * 0.28 + driftB;
  const flail = clingAmt > 0.01 ? Math.sin(t * 18) * 0.28 * clingAmt : 0;

  if (b.LeftArm) {
    b.LeftArm.bone.rotation.set(
      armSweep + joltAmt * 0.30 + flail,
      -0.42,
      openL
    );
  }
  if (b.RightArm) {
    b.RightArm.bone.rotation.set(
      armSweep - joltAmt * 0.30 - flail,
      0.42,
      -openR
    );
  }
  if (b.LeftForeArm) {
    b.LeftForeArm.bone.rotation.set(
      -0.28 + dive * 0.12 + driftB * 0.5,
      0,
      -0.18
    );
  }
  if (b.RightForeArm) {
    b.RightForeArm.bone.rotation.set(
      -0.28 + dive * 0.12 - driftA * 0.5,
      0,
      0.18
    );
  }

  // Legs: kept cleanly together with feet pointed back (sedated glide — NEVER kicking unless an imp clings)
  const floatSway = Math.sin(t * 1.25) * 0.045 + Math.sin(t * 0.72 + 0.9) * 0.025;
  const hipExt = 0.14 + climb * 0.12 - dive * 0.08 - lp * 0.06 + floatSway;
  const kneeBend = Math.max(0.06, 0.20 - climb * 0.10 + dive * 0.08 - floatSway * 0.4);
  if (b.LeftUpLeg) {
    b.LeftUpLeg.bone.rotation.set(
      hipExt + kickL,
      0,
      0.015
    );
  }
  if (b.RightUpLeg) {
    b.RightUpLeg.bone.rotation.set(
      hipExt + kickR,
      0,
      -0.015
    );
  }
  if (b.LeftLeg) b.LeftLeg.bone.rotation.set(kneeBend + Math.abs(kickL) * 0.6, 0, 0);
  if (b.RightLeg) b.RightLeg.bone.rotation.set(kneeBend + Math.abs(kickR) * 0.6, 0, 0);
  if (b.LeftFoot) b.LeftFoot.bone.rotation.set(0.56, 0, 0);
  if (b.RightFoot) b.RightFoot.bone.rotation.set(0.56, 0, 0);
}

// Prevent flight camera from clipping inside asylum walls / celestial gates
function resolveFlightCameraCollision(camPos, playerPos) {
  if (typeof obs === 'undefined' || !obs || !obs.length) return;
  const margin = 0.95;
  for (let i = 0; i < obs.length; i++) {
    const o = obs[i];
    if (!o || !o.seg || o.kind === 'imp' || (o.kind === 'med_cloud' && o.blurSeconds)) continue;
    if (o.seg !== curSeg && o.seg !== curSeg.next && o.seg !== curSeg.parent) continue;
    const smO = o.seg.sample(o.s);
    const dx = camPos.x - smO.pos.x;
    const dz = camPos.z - smO.pos.z;
    const along = dx * smO.fwd.x + dz * smO.fwd.z;
    const lat = dx * smO.right.x + dz * smO.right.z;
    const relY = camPos.y - smO.pos.y;
    const hd = (o.hd || 0.75) + margin;
    const hw = (o.hw || 1.2) + margin;
    const yMin = (o.yb != null ? o.yb : 0) - 0.75;
    const yMax = (o.yt != null ? o.yt : 5.5) + 0.75;
    if (Math.abs(along) < hd && Math.abs(lat - o.x) < hw && relY > yMin && relY < yMax) {
      // Pull camera cleanly forward toward the player (just past the wall face) to avoid clipping
      const toPlayer = playerPos.clone().sub(camPos);
      const len = toPlayer.length();
      if (len > 2.2) {
        const pull = Math.min(len - 2.1, (hd - along) + 0.65);
        if (pull > 0) {
          camPos.addScaledVector(toPlayer.normalize(), pull);
        }
      }
      // Also nudge vertically/laterally clear if still very close
      const latSign = lat >= o.x ? 1 : -1;
      const latClear = (hw - Math.abs(lat - o.x)) * 0.35;
      camPos.addScaledVector(smO.right, latSign * Math.min(0.85, latClear));
    }
  }
}

function updateFlightPresentation(dt, sm, pWorld, fallen) {
  ensureFlightVisuals();
  FLIGHT_FX.active = true;
  if (FLIGHT_FX.group) FLIGHT_FX.group.visible = true;
  const speedNorm = Math.max(0, Math.min(1, (speed - FLIGHT_SPEED_CONFIG.START_SPEED) / Math.max(1, FLIGHT_SPEED_CONFIG.END_SPEED - FLIGHT_SPEED_CONFIG.START_SPEED)));
  if (FLIGHT_FX.motesPoints) FLIGHT_FX.motesPoints.visible = true;
  if (FLIGHT_FX.windLines) FLIGHT_FX.windLines.visible = state === 'play';

  const safeDt = Math.max(0.001, Math.min(0.05, dt));
  const rawAx = (flyVx - FLIGHT_FX.prevVx) / safeDt;
  const rawAy = (flyVy - FLIGHT_FX.prevVy) / safeDt;
  FLIGHT_FX.prevVx = flyVx;
  FLIGHT_FX.prevVy = flyVy;
  FLIGHT_FX.ax += (rawAx - FLIGHT_FX.ax) * Math.min(1, safeDt * 7.5);
  FLIGHT_FX.ay += (rawAy - FLIGHT_FX.ay) * Math.min(1, safeDt * 7.5);

  FLIGHT_FX.cherubPulseT = Math.max(0, FLIGHT_FX.cherubPulseT - safeDt * 1.45);
  FLIGHT_FX.hitJoltT = Math.max(0, FLIGHT_FX.hitJoltT - safeDt);
  FLIGHT_FX.impClingT = Math.max(0, FLIGHT_FX.impClingT - safeDt);
  FLIGHT_FX.sedatedT = Math.max(0, FLIGHT_FX.sedatedT - safeDt);
  FLIGHT_FX.blurT = Math.max(0, FLIGHT_FX.blurT - safeDt);
  // Dichotomy post-processing: Paradise warm glow -> Transition desaturation before reddening -> Hell contrast
  const cv = typeof $ === 'function' ? $('c') : null;
  if (cv) {
    const h = Math.max(0, Math.min(1, heavenHell));
    const sat = h < 0.35
      ? lerp(1.08, 0.92, h / 0.35)
      : h < 0.68
        ? lerp(0.92, 0.56, (h - 0.35) / 0.33) // loses saturation before turning crimson!
        : lerp(0.56, 1.12, (h - 0.68) / 0.32);
    const bri = h < 0.35 ? lerp(1.05, 0.98, h / 0.35) : lerp(0.98, 0.92, (h - 0.35) / 0.65);
    const blur = Math.min(2.4, FLIGHT_FX.blurT * (flightArtEnabled() ? .84 : 1.15));
    const blurPart = blur > .02 ? `blur(${blur.toFixed(1)}px) ` : '';
    cv.style.filter = `${blurPart}saturate(${sat.toFixed(2)}) brightness(${bri.toFixed(2)})`;
  }

  const climb = Math.max(0, Math.min(1, flyVy / 9.5));
  const dive = Math.max(0, Math.min(1, -flyVy / 9.5));
  const bankNorm = Math.max(-1, Math.min(1, flyVx / 11.5));
  const clingAmt = Math.min(1, FLIGHT_FX.impClingT);
  const joltAmt = FLIGHT_FX.hitJoltT > 0 ? Math.sin((FLIGHT_FX.hitJoltT / 0.52) * Math.PI) * FLIGHT_FX.hitJoltDir : 0;

  // Critically damped NiGHTS-inspired orientation (gentle pace — never feels rushed):
  // - pitch from vertical & forward velocity for continuous arcs
  // - roll/banking from lateral speed + acceleration (body leans FIRST, then arcs)
  // - subtle yaw into the curve
  const trajAng = Math.atan2(flyVy, Math.max(10, speed));
  const slowDriftY = Math.sin(t * 0.89) * 0.055 + Math.sin(t * 1.47 + 2.1) * 0.032;
  const targetPitch = fallen
    ? -1.52
    : (-1.08 + trajAng * 0.78 + Math.sin(t * 0.73) * 0.025 - clingAmt * 0.16 + joltAmt * 0.22);
  const targetRoll = Math.max(-0.68, Math.min(0.68, -flyVx * 0.052 - FLIGHT_FX.ax * 0.007)) + joltAmt * 0.28;
  const targetYawOff = Math.max(-0.20, Math.min(0.20, -flyVx * 0.016));

  [FLIGHT_FX.pitch, FLIGHT_FX.pitchV] = _critDamp(FLIGHT_FX.pitch, FLIGHT_FX.pitchV, targetPitch, 0.20, safeDt);
  [FLIGHT_FX.roll, FLIGHT_FX.rollV] = _critDamp(FLIGHT_FX.roll, FLIGHT_FX.rollV, targetRoll, 0.16, safeDt);
  [FLIGHT_FX.yawOff, FLIGHT_FX.yawOffV] = _critDamp(FLIGHT_FX.yawOff, FLIGHT_FX.yawOffV, targetYawOff, 0.22, safeDt);

  P.rotation.order = 'YXZ';
  P.position.set(pWorld.x, pWorld.y + py + slowDriftY - clingAmt * 0.12, pWorld.z);
  P.rotation.y = curYaw + FLIGHT_FX.yawOff;
  P.rotation.x = FLIGHT_FX.pitch;
  P.rotation.z = FLIGHT_FX.roll;

  _applyFlightRigPose(safeDt, climb, dive, bankNorm, clingAmt, joltAmt);

  // Luminous trail behind hands/body (accelerates subtly on dive or cherub pickup)
  const play = state === 'play';
  if (play && !FP && FLIGHT_FX.trailPoints) {
    const f = fwdVec(curYaw);
    const r = rightVec(curYaw);
    const spawnRate = 18 + dive * 16 + FLIGHT_FX.cherubPulseT * 24;
    FLIGHT_FX.trailAccum += safeDt * spawnRate;
    const isGold = FLIGHT_FX.cherubPulseT > 0.12;
    const cr = isGold ? 1.0 : 0.92;
    const cg = isGold ? 0.88 : 0.95;
    const cb = isGold ? 0.45 : 1.0;
    const bankSin = Math.sin(FLIGHT_FX.roll);
    const bankCos = Math.cos(FLIGHT_FX.roll);

    while (FLIGHT_FX.trailAccum >= 1) {
      FLIGHT_FX.trailAccum -= 1;
      for (const side of [-1, 1]) {
        const wingLat = side * 0.62 * bankCos;
        const wingUp = side * 0.62 * bankSin + 0.1;
        _spawnFlightTrailParticle(
          P.position.x + r.x * wingLat - f.x * 0.35,
          P.position.y + wingUp,
          P.position.z + r.z * wingLat - f.z * 0.35,
          -f.x * (speed * (0.18 + dive * 0.12)) + (Math.random() - 0.5) * 0.35,
          (Math.random() - 0.5) * 0.25,
          -f.z * (speed * (0.18 + dive * 0.12)) + (Math.random() - 0.5) * 0.35,
          0.32 + dive * 0.14 + FLIGHT_FX.cherubPulseT * 0.22,
          cr, cg, cb
        );
      }
    }
  }

  if (FLIGHT_FX.trailPoints) {
    const posArr = FLIGHT_FX.trailPoints.geometry.attributes.position.array;
    const colArr = FLIGHT_FX.trailPoints.geometry.attributes.color.array;
    for (let i = 0; i < FLIGHT_FX.trailData.length; i++) {
      const d = FLIGHT_FX.trailData[i];
      if (d.life > 0) {
        d.life -= safeDt;
        d.x += d.vx * safeDt;
        d.y += d.vy * safeDt;
        d.z += d.vz * safeDt;
        const a = Math.max(0, d.life / d.maxLife);
        posArr[i * 3] = d.x;
        posArr[i * 3 + 1] = d.y;
        posArr[i * 3 + 2] = d.z;
        colArr[i * 3] = d.r * a;
        colArr[i * 3 + 1] = d.g * a;
        colArr[i * 3 + 2] = d.b * a;
      } else {
        posArr[i * 3 + 1] = -999;
      }
    }
    FLIGHT_FX.trailPoints.geometry.attributes.position.needsUpdate = true;
    FLIGHT_FX.trailPoints.geometry.attributes.color.needsUpdate = true;
  }

  // Golden pulse ring on cherub pickup
  if (FLIGHT_FX.pulseMesh) {
    if (FLIGHT_FX.cherubPulseT > 0.01 && !FP) {
      const k = 1 - FLIGHT_FX.cherubPulseT;
      FLIGHT_FX.pulseMesh.visible = true;
      FLIGHT_FX.pulseMesh.position.copy(P.position);
      FLIGHT_FX.pulseMesh.quaternion.copy(cam.quaternion);
      FLIGHT_FX.pulseMesh.scale.setScalar(0.85 + k * 2.2);
      FLIGHT_FX.pulseMesh.material.opacity = FLIGHT_FX.cherubPulseT * 0.38;
    } else {
      FLIGHT_FX.pulseMesh.visible = false;
    }
  }

  // Speed-responsive cloud motes & wind streak lines rushing past the camera
  const cfW = fwdVec(curYaw), crW = rightVec(curYaw);
  if (FLIGHT_FX.motesPoints) {
    const mArr = FLIGHT_FX.motesPoints.geometry.attributes.position.array;
    const moteRate = Math.max(12, speed * (1.05 + speedNorm * 0.75 + dive * 0.35));
    FLIGHT_FX.motesPoints.material.opacity = 0.28 + speedNorm * 0.36;
    for (let i = 0; i < FLIGHT_FX.motesData.length; i++) {
      const md = FLIGHT_FX.motesData[i];
      md.fwd -= moteRate * md.spd * safeDt;
      if (md.fwd < -6) {
        md.fwd = 24 + Math.random() * 14;
        md.lat = (Math.random() - 0.5) * 16;
        md.up = (Math.random() - 0.5) * 9;
      }
      mArr[i * 3] = P.position.x + crW.x * md.lat + cfW.x * md.fwd;
      mArr[i * 3 + 1] = P.position.y + md.up;
      mArr[i * 3 + 2] = P.position.z + crW.z * md.lat + cfW.z * md.fwd;
    }
    FLIGHT_FX.motesPoints.geometry.attributes.position.needsUpdate = true;
  }
  if (FLIGHT_FX.windLines && play) {
    const wArr = FLIGHT_FX.windLines.geometry.attributes.position.array;
    const windRate = Math.max(18, speed * (1.5 + speedNorm * 1.1 + dive * 0.5));
    const streakLen = 1.4 + speedNorm * 3.4 + dive * 1.4;
    FLIGHT_FX.windLines.material.opacity = Math.min(0.68, 0.14 + speedNorm * 0.42 + dive * 0.18);
    for (let i = 0; i < FLIGHT_FX.windData.length; i++) {
      const wd = FLIGHT_FX.windData[i];
      wd.fwd -= windRate * wd.spd * safeDt;
      if (wd.fwd < -8) {
        wd.fwd = 18 + Math.random() * 14;
        const ang = Math.random() * Math.PI * 2;
        const rad = 2.4 + Math.random() * 5.0;
        wd.lat = Math.cos(ang) * rad;
        wd.up = Math.sin(ang) * rad * 0.65;
      }
      const bx = P.position.x + crW.x * wd.lat + cfW.x * wd.fwd;
      const by = P.position.y + wd.up;
      const bz = P.position.z + crW.z * wd.lat + cfW.z * wd.fwd;
      wArr[i * 6] = bx;
      wArr[i * 6 + 1] = by;
      wArr[i * 6 + 2] = bz;
      wArr[i * 6 + 3] = bx - cfW.x * streakLen;
      wArr[i * 6 + 4] = by;
      wArr[i * 6 + 5] = bz - cfW.z * streakLen;
    }
    FLIGHT_FX.windLines.geometry.attributes.position.needsUpdate = true;
  }

  // FOV scales up smoothly on fast stretches, dives, and cherub pickups (respects reduceMotion)
  const allowDynFov = !(typeof reduceMotion !== 'undefined' && reduceMotion);
  const targetFovBoost = (play && allowDynFov) ? (speedNorm * 8.5 + dive * 3.8 + FLIGHT_FX.cherubPulseT * 4.2) : 0;
  FLIGHT_FX.fovBoost += (targetFovBoost - FLIGHT_FX.fovBoost) * Math.min(1, safeDt * 4.5);
  FLIGHT_FX.camRoll += ((allowDynFov ? FLIGHT_FX.roll * 0.24 : 0) - FLIGHT_FX.camRoll) * Math.min(1, safeDt * 6.0);

  // Update clinging/diving imps, orbiting cherubs, setpieces, continuous Heaven/Hell visuals & audio
  updateFlightImps(safeDt);
  updateOrbitingCherubs(safeDt);
  updateFlightSetpieces(safeDt, sm);
  updateHeavenHellAtmosphere(safeDt, sm);
  updateFlightAudio(safeDt, Math.max(0, Math.min(1, heavenHell)));
}


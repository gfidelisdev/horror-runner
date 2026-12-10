// Act II.0 — Free Fall -> Ocean Maelstrom -> Underwater Memories -> Leg Bite -> First-Person Bed & Syringe Cutscene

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
  // Tumble / spin state on collision
  tumblePitch: 0,
  tumbleRoll: 0,
  tumbleYaw: 0,
  tumbleVP: 0,
  tumbleVR: 0,
  tumbleVY: 0,
  tumbleRecoverT: 0,
  hitGrace: 0,
  hitCount: 0,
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
  // Bed cutscene
  bedInjected: false,
  // Scene groups
  root: null,
  fallGroup: null,
  oceanGroup: null,
  maelstromGroup: null,
  maelstromRings: [],
  vortexMesh: null,
  sunGroup: null,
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
  bedDoc: null,
  bedNurse: null,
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
  const g = muted ? 0 : gain;
  FF.windGain.gain.setTargetAtTime(g, AC.currentTime, 0.08);
  if (FF.windFilter) FF.windFilter.frequency.setTargetAtTime(freq, AC.currentTime, 0.08);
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

  // Sun & sky dome overhead (+Y)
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
  const cloudMat = new THREE.MeshBasicMaterial({ color: 0xdbe7f2, transparent: true, opacity: 0.34 });
  for (let i = 0; i < 24; i++) {
    const cg = new THREE.Group();
    for (let j = 0; j < 3; j++) {
      const puff = new THREE.Mesh(gSph, cloudMat);
      puff.position.set((j - 1) * 3.5, (rnd() - 0.5) * 1.6, (rnd() - 0.5) * 2.5);
      puff.scale.set(4.5 + rnd() * 3.5, 1.8 + rnd() * 1.4, 3.8 + rnd() * 2.5);
      cg.add(puff);
    }
    const ang = rnd() * Math.PI * 2, rad = 14 + rnd() * 28;
    cg.position.set(Math.cos(ang) * rad, -80 + rnd() * 160, Math.sin(ang) * rad);
    FF.fallGroup.add(cg);
    FF.clouds.push(cg);
  }

  // Ocean & Maelstrom below
  FF.oceanGroup = new THREE.Group();
  FF.oceanGroup.position.set(0, -180, 0);
  const oceanGeo = new THREE.PlaneGeometry(540, 540, 26, 26);
  oceanGeo.rotateX(-Math.PI / 2);
  const oceanMat = new THREE.MeshStandardMaterial({
    color: 0x0b2a3c,
    emissive: 0x03111c,
    roughness: 0.35,
    metalness: 0.25,
    flatShading: true
  });
  const oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
  FF.oceanGroup.add(oceanMesh);

  FF.maelstromGroup = new THREE.Group();
  FF.maelstromGroup.position.set(0, 0.35, 0);
  // Deep dark abyssal funnel center
  const pit = new THREE.Mesh(
    new THREE.CircleGeometry(7.5, 24),
    new THREE.MeshBasicMaterial({ color: 0x02090f, transparent: true, opacity: 0.92 })
  );
  pit.rotation.x = -Math.PI / 2;
  pit.position.y = 0.05;
  FF.maelstromGroup.add(pit);

  FF.maelstromRings = [];
  for (let i = 0; i < 6; i++) {
    const r = 6.5 + i * 5.2;
    const ringMat = new THREE.MeshBasicMaterial({
      color: i % 2 === 0 ? 0xaad8e6 : 0x164a64,
      transparent: true,
      opacity: 0.55 - i * 0.06,
      side: THREE.DoubleSide
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(r, r + (i % 2 === 0 ? 1.15 : 2.2), 28, 1, i * 0.9, Math.PI * 1.45), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.12 + i * 0.03;
    ring.userData.baseColor = ringMat.color.getHex();
    ring.userData.speed = (1.6 - i * 0.16) * (i % 2 === 0 ? 1 : 0.78);
    FF.maelstromGroup.add(ring);
    FF.maelstromRings.push(ring);
  }

  // Ancient One Vortex flash overlay inside the maelstrom
  FF.vortexMesh = new THREE.Group();
  FF.vortexMesh.visible = false;
  const vCore = new THREE.Mesh(
    new THREE.TorusGeometry(11, 2.2, 8, 24),
    new THREE.MeshBasicMaterial({ color: 0x3b0816 })
  );
  vCore.rotation.x = Math.PI / 2;
  FF.vortexMesh.add(vCore);
  for (let i = 0; i < 10; i++) {
    const ang = (i / 10) * Math.PI * 2;
    const eye = new THREE.Mesh(gEye, new THREE.MeshBasicMaterial({ color: 0xd6f06a }));
    eye.scale.setScalar(4.8);
    eye.position.set(Math.cos(ang) * (8 + (i % 3) * 4.5), 1.4, Math.sin(ang) * (8 + (i % 3) * 4.5));
    FF.vortexMesh.add(eye);
  }
  const vLight = new THREE.PointLight(0xd6f06a, 8, 95);
  vLight.position.set(0, 6, 0);
  FF.vortexMesh.add(vLight);
  FF.maelstromGroup.add(FF.vortexMesh);

  FF.oceanGroup.add(FF.maelstromGroup);
  FF.fallGroup.add(FF.oceanGroup);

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

  // 3. FIRST-PERSON HOSPITAL BED & SYRINGE CUTSCENE GROUP
  FF.bedScene = new THREE.Group();
  FF.bedScene.visible = false;
  FF.root.add(FF.bedScene);

  // Asylum room walls & ceiling
  const roomMat = new THREE.MeshStandardMaterial({ color: 0x9aa49e, roughness: 0.92, side: THREE.BackSide });
  const room = new THREE.Mesh(new THREE.BoxGeometry(9.5, 5.2, 9.5), roomMat);
  room.position.set(0, 2.6, 0);
  FF.bedScene.add(room);

  // Harsh glowing fluorescent ceiling lights directly overhead
  FF.bedLights = [];
  for (const lx of [-1.25, 0, 1.25]) {
    const fixture = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 0.1, 2.4),
      new THREE.MeshBasicMaterial({ color: 0xf4fffb })
    );
    fixture.position.set(lx, 5.1, -0.4);
    FF.bedScene.add(fixture);
    FF.bedLights.push(fixture);
  }
  const ceilLight = new THREE.PointLight(0xeef8ff, 2.6, 18);
  ceilLight.position.set(0, 4.6, -0.3);
  FF.bedScene.add(ceilLight);

  // Iron hospital bed & mattress
  const bedFrame = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.18, 2.6), mMetal);
  bedFrame.position.set(0, 0.82, 0.2);
  const bedMat = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.24, 2.45), mNurse);
  bedMat.position.set(0, 1.0, 0.2);
  FF.bedScene.add(bedFrame, bedMat);

  // Player's own strapped torso, legs, and right arm (visible in first person!)
  const pTorso = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.26, 0.85), mNurse);
  pTorso.position.set(0, 1.2, 0.25);
  const pLegs = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.22, 0.95), mNurse);
  pLegs.position.set(0, 1.18, 1.05);
  // Leather restraint straps across chest, waist, and wrists
  const strapMat = new THREE.MeshStandardMaterial({ color: 0x2b1d16, roughness: 0.8 });
  const chestStrap = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.08, 0.14), strapMat);
  chestStrap.position.set(0, 1.34, 0.08);
  const waistStrap = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.08, 0.14), strapMat);
  waistStrap.position.set(0, 1.32, 0.55);
  const rightArm = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.075, 0.68, 8), new THREE.MeshStandardMaterial({ color: 0xd8c2a8, roughness: 0.8 }));
  rightArm.rotation.x = Math.PI / 2;
  rightArm.rotation.z = -0.25;
  rightArm.position.set(0.46, 1.16, 0.16);
  const wristStrap = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.1, 0.12), strapMat);
  wristStrap.position.set(0.52, 1.2, 0.36);
  FF.bedScene.add(pTorso, pLegs, chestStrap, waistStrap, rightArm, wristStrap);

  // Psychiatrist standing on the left, leaning over looking at the player
  FF.bedDoc = new THREE.Group();
  FF.bedDoc.position.set(-1.12, 0, -0.35);
  FF.bedDoc.rotation.y = Math.PI * 0.42;
  const docFb = new THREE.Group();
  const dCoat = new THREE.Mesh(new THREE.BoxGeometry(0.66, 1.32, 0.38), mCoat);
  dCoat.position.y = 1.15;
  const dHead = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), new THREE.MeshStandardMaterial({ color: 0xd2c0aa, roughness: 0.85 }));
  dHead.position.y = 1.98;
  // Glasses for psychiatrist silhouette
  for (const gx of [-0.08, 0.08]) {
    const gl = new THREE.Mesh(new THREE.RingGeometry(0.03, 0.055, 8), mBlack);
    gl.position.set(gx, 2.0, 0.21);
    docFb.add(gl);
  }
  docFb.add(dCoat, dHead);
  FF.bedDoc.add(docFb);
  FF.bedDoc.userData.fb = docFb;
  FF.bedScene.add(FF.bedDoc);

  // Orderly / Nurse standing on the right with a 3D syringe
  FF.bedNurse = new THREE.Group();
  FF.bedNurse.position.set(1.1, 0, -0.15);
  FF.bedNurse.rotation.y = -Math.PI * 0.46;
  const nFb = new THREE.Group();
  const nScrub = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.3, 0.36), mScrub);
  nScrub.position.y = 1.12;
  const nHead = new THREE.Mesh(new THREE.SphereGeometry(0.21, 10, 8), new THREE.MeshStandardMaterial({ color: 0xd2c0aa, roughness: 0.85 }));
  nHead.position.y = 1.94;
  nFb.add(nScrub, nHead);
  FF.bedNurse.add(nFb);
  FF.bedNurse.userData.fb = nFb;
  FF.bedScene.add(FF.bedNurse);

  // 3D Syringe (animated directly down into the player's strapped right arm)
  FF.bedSyringe = new THREE.Group();
  const barrel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.042, 0.042, 0.34, 10),
    new THREE.MeshStandardMaterial({ color: 0xdff6ff, transparent: true, opacity: 0.55, roughness: 0.2 })
  );
  FF.bedFluid = new THREE.Mesh(
    new THREE.CylinderGeometry(0.033, 0.033, 0.26, 8),
    new THREE.MeshBasicMaterial({ color: 0x98f582 })
  );
  FF.bedFluid.position.y = -0.02;
  const needle = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.004, 0.22, 6), _ffMetalMat);
  needle.position.y = -0.26;
  FF.bedPlunger = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.26, 6), mCoat);
  FF.bedPlunger.position.y = 0.24;
  const plungerCap = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.025, 8), mCoat);
  plungerCap.position.y = 0.13;
  FF.bedPlunger.add(plungerCap);
  FF.bedSyringe.add(barrel, FF.bedFluid, needle, FF.bedPlunger);
  FF.bedSyringe.position.set(0.75, 1.72, 0.12);
  FF.bedSyringe.rotation.z = 0.42;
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

function populateUnderwaterMemories() {
  // Clear old memory objects
  for (const item of FF.uwMemItems) FF.uwGroup.remove(item.mesh);
  FF.uwMemItems.length = 0;

  const addMem = (mesh, x, y, z, rx, ry, rz) => {
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, rz);
    FF.uwGroup.add(mesh);
    FF.uwMemItems.push({
      mesh,
      baseY: y,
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

  // School chairs & desks
  addMem(buildFFSchoolChair(), -2.8, -26, -3.6, 0.6, 1.1, 0.4);
  addMem(buildFFSchoolChair(), 3.6, -18.5, -3.2, -0.5, 0.4, 0.7);
  addMem(buildFFSchoolChair(), -4.5, -12, -3.0, 0.9, -0.8, 0.3);

  // The weapon used in the attack (prominently lit & slowly rotating)
  const wpn = buildFFWeapon();
  const wGlow = new THREE.PointLight(0x9ee8ff, 2.2, 8);
  wpn.add(wGlow);
  addMem(wpn, 1.9, -22.5, -3.4, 0.2, 0.8, 0.35);

  // School lockers & additional new school assets floating underwater
  addMem(buildFFSchoolLocker(), 5.5, -26.5, -5.2, 0.35, -0.4, 0.52);
  addMem(buildFFSchoolLocker(), -5.8, -19.5, -4.8, -0.42, 0.9, -0.35);
  if (typeof ASSETS !== 'undefined') {
    const extraSchool = [
      ['school_lockers', -4.2, -33, -5.5, 1.05],
      ['school_classroom', 5.2, -36, -6.4, 0.95],
      ['school_supplies', 2.4, -15, -3.8, 1.15],
      ['school_sign', -6.2, -28, -5.8, 1.0],
      ['school_bus', 7.8, -40, -9.0, 1.1]
    ];
    for (const [k, sx, sy, sz, sc] of extraSchool) {
      if (ASSETS[k]) {
        const m = cloneAsset(k, sc);
        if (m) addMem(m, sx, sy, sz, (rnd() - 0.5) * 0.7, rnd() * 6.28, (rnd() - 0.5) * 0.7);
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
  for (const o of FF.obs) FF.fallGroup.remove(o.mesh);
  FF.obs.length = 0;
}

const FF_SCHOOL_GLBS = [
  ['school_lockers', 1.05, 1.45],
  ['school_classroom', 0.95, 1.6],
  ['school_supplies', 1.15, 1.3],
  ['school_sign', 1.0, 1.4],
  ['school_crossing', 1.0, 1.4],
  ['school_cafeteria', 0.95, 1.55],
  ['school_library', 0.95, 1.55],
  ['school_gym', 0.95, 1.55],
  ['school_bus', 0.95, 2.05]
];

function spawnFFObstacle() {
  const r = rnd();
  let mesh = null, radius = 1.4, kind = 'school';
  // Prioritize the rich school GLB assets (~58% of spawns) mixed with chairs, lockers, and street fences
  if (r < 0.58 && typeof ASSETS !== 'undefined') {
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
      radius = 1.25;
      kind = 'chair';
    } else if (r < 0.88) {
      mesh = buildFFSchoolLocker();
      radius = 1.45;
      kind = 'locker';
    } else {
      mesh = buildFFStreetFence();
      radius = 1.75;
      kind = 'fence';
    }
  }
  // Aim tightly near the player's horizontal position so obstacles are hard to dodge without feeling cluttered
  const spread = 3.2;
  const ox = Math.max(-8.2, Math.min(8.2, FF.px + (rnd() - 0.5) * spread * 2));
  const oz = Math.max(-8.2, Math.min(8.2, FF.pz + (rnd() - 0.5) * spread * 2));
  mesh.position.set(ox, -118, oz);
  mesh.rotation.set(rnd() * Math.PI, rnd() * Math.PI, rnd() * Math.PI);
  FF.fallGroup.add(mesh);
  FF.obs.push({
    mesh,
    kind,
    radius,
    vx: (rnd() - 0.5) * 1.4,
    vz: (rnd() - 0.5) * 1.4,
    rx: (rnd() - 0.5) * 2.4,
    ry: (rnd() - 0.5) * 2.4,
    rz: (rnd() - 0.5) * 2.4,
    hit: false
  });
}

function triggerFFTumble(fromHit = true) {
  if (fromHit) {
    FF.hitCount++;
    FF.hitGrace = 0.52;
    flash = 0.85;
    shake = 0.9;
    thump(0.78);
    // Narrative/explanatory phase: no real damage or death possible
  }
  // Strong rotational impulse flipping character & camera upward to look back at the sky & blinding sun!
  const dir = rnd() < 0.5 ? 1 : -1;
  FF.tumbleVP = 6.2 + rnd() * 2.2;
  FF.tumbleVR = dir * (4.6 + rnd() * 2.4);
  FF.tumbleVY = -dir * (2.6 + rnd() * 1.6);
  FF.tumbleRecoverT = 3.6;

  // On one of the sky-glances, briefly reveal the barely-perceptible Ancient One silhouette in front of the sun
  if (!FF.sunEntityShown && (FF.hitCount >= 1 || !fromHit)) {
    FF.sunEntityShown = true;
    FF.sunEntityT = 1.25;
  }
}

function initFreefall() {
  buildFFScene();
  attachFFModels();
  clearFFObstacles();
  populateUnderwaterMemories();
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
  FF.tumblePitch = 0;
  FF.tumbleRoll = 0;
  FF.tumbleYaw = 0;
  FF.tumbleVP = 0;
  FF.tumbleVR = 0;
  FF.tumbleVY = 0;
  FF.tumbleRecoverT = 0;
  FF.hitGrace = 0;
  FF.hitCount = 0;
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
  FF.uwGroup.visible = false;
  FF.bedScene.visible = false;
  FF.uwBiteGroup.visible = false;
  FF.uwLegsGroup.visible = false;
  FF.vortexMesh.visible = false;
  FF.oceanGroup.position.y = -180;
  FF.maelstromGroup.scale.setScalar(0.25);

  // Hide normal runner player/pursuer/sky/track visuals
  P.visible = false;
  D.visible = false;
  skyGroup.visible = false;
  rainLines.visible = false;

  // Reset overlays
  if ($('airHud')) $('airHud').style.display = 'none';
  if ($('solarGlare')) $('solarGlare').style.opacity = '0';
  if ($('uwTint')) $('uwTint').style.opacity = '0';
  if ($('bloodPressure')) $('bloodPressure').style.opacity = '0';
  setEyelids(0);
  $('hudLabel').textContent = 'Altitude';
  $('turnHint').classList.remove('on');
}

function cleanupFreefall() {
  FF.active = false;
  if (FF.root) FF.root.visible = false;
  clearFFObstacles();
  setFFWind(0, 400);
  if ($('airHud')) $('airHud').style.display = 'none';
  if ($('solarGlare')) $('solarGlare').style.opacity = '0';
  if ($('uwTint')) $('uwTint').style.opacity = '0';
  if ($('bloodPressure')) $('bloodPressure').style.opacity = '0';
  setEyelids(0);
  $('turnHint').classList.remove('on');
  P.visible = true;
  D.visible = true;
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

  if (FF.subPhase === 'fall') {
    updateFFFall(dt, play);
  } else if (FF.subPhase === 'sink' || FF.subPhase === 'swim' || FF.subPhase === 'surface_gasp' || FF.subPhase === 'bite' || FF.subPhase === 'blackout') {
    updateFFUnderwater(dt, play);
  } else if (FF.subPhase === 'bed') {
    updateFFBedCutscene(dt);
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
    FF.hitGrace = Math.max(0, FF.hitGrace - dt);

    // Difficult skydiving controls: sluggish responsiveness, strong inertia, wind buffeting, degraded while tumbling
    const ix = (keysDown.arrowright || keysDown.d ? 1 : 0) - (keysDown.arrowleft || keysDown.a ? 1 : 0);
    const iz = (keysDown.arrowdown || keysDown.s ? 1 : 0) - (keysDown.arrowup || keysDown.w ? 1 : 0);
    const controlFactor = FF.tumbleRecoverT > 0 ? 0.35 : 1.0;
    const windX = Math.sin(t * 2.3) * 4.2 + Math.cos(t * 5.1) * 1.8;
    const windZ = Math.cos(t * 1.9) * 3.8 + Math.sin(t * 4.7) * 1.6;
    FF.vx += (ix * 14.5 * controlFactor + windX - FF.vx * 1.35) * dt;
    FF.vz += (iz * 14.5 * controlFactor + windZ - FF.vz * 1.35) * dt;
    FF.px = Math.max(-8.5, Math.min(8.5, FF.px + FF.vx * dt));
    FF.pz = Math.max(-8.5, Math.min(8.5, FF.pz + FF.vz * dt));

    // Guarantee at least one brief wind-gust sky glance around 58% if player dodged everything, so they can see the sun/Ancient One
    if (!FF.sunEntityShown && p >= 0.58 && FF.tumbleRecoverT <= 0) {
      triggerFFTumble(false);
    }

    // Spawn falling life-debris obstacles (stop spawning near splashdown)
    if (p < 0.90) {
      FF.spawnTimer -= dt;
      if (FF.spawnTimer <= 0) {
        spawnFFObstacle();
        if (p > 0.35 && rnd() < 0.32) spawnFFObstacle();
        FF.spawnTimer = 0.68 - p * 0.16 + rnd() * 0.25;
      }
    }

    // Update obstacles rushing upward toward player
    for (let i = FF.obs.length - 1; i >= 0; i--) {
      const o = FF.obs[i];
      o.mesh.position.y += FF.fallSpeed * 0.96 * dt;
      o.mesh.position.x += o.vx * dt;
      o.mesh.position.z += o.vz * dt;
      o.mesh.rotation.x += o.rx * dt;
      o.mesh.rotation.y += o.ry * dt;
      o.mesh.rotation.z += o.rz * dt;

      // Collision check near player y = 0
      if (!o.hit && Math.abs(o.mesh.position.y) < 1.55) {
        const dx = o.mesh.position.x - FF.px;
        const dz = o.mesh.position.z - FF.pz;
        if (Math.hypot(dx, dz) < o.radius + 0.52) {
          o.hit = true;
          if (FF.hitGrace <= 0) triggerFFTumble(true);
        }
      }

      if (o.mesh.position.y > 42) {
        FF.fallGroup.remove(o.mesh);
        FF.obs.splice(i, 1);
      }
    }

    // Underdamped spring recovery for tumble/sway ("balançar durante algum tempo até conseguir se recolocar")
    if (FF.tumbleRecoverT > 0) FF.tumbleRecoverT = Math.max(0, FF.tumbleRecoverT - dt);
    const springK = FF.tumbleRecoverT > 1.8 ? 4.2 : 7.5;
    const damp = FF.tumbleRecoverT > 1.0 ? 1.45 : 2.6;
    FF.tumbleVP += (-springK * FF.tumblePitch - damp * FF.tumbleVP) * dt;
    FF.tumbleVR += (-springK * FF.tumbleRoll - damp * FF.tumbleVR) * dt;
    FF.tumbleVY += (-springK * FF.tumbleYaw - damp * FF.tumbleVY) * dt;
    FF.tumblePitch += FF.tumbleVP * dt;
    FF.tumbleRoll += FF.tumbleVR * dt;
    FF.tumbleYaw += FF.tumbleVY * dt;

    // Slight dread recovery when flying cleanly
    dread = Math.max(0.18, dread - dt * 0.018);

    // Wind audio intensity
    setFFWind(0.14 + p * 0.06, 480 + p * 260);

    // Splashdown!
    if (FF.alt <= 0) {
      enterUnderwater();
      return;
    }
  } else {
    setFFWind(0, 400);
  }

  // Animate rushing wind lines
  for (let i = 0; i < FF.windPos.length; i += 6) {
    const spd = (play ? FF.fallSpeed * 1.45 : 22) * dt;
    FF.windPos[i + 1] += spd;
    FF.windPos[i + 4] += spd;
    if (FF.windPos[i + 1] > 45) {
      const y = -45 - rnd() * 20;
      FF.windPos[i + 1] = y;
      FF.windPos[i + 4] = y + 5.2;
    }
  }
  FF.windLines.geometry.attributes.position.needsUpdate = true;

  // Animate clouds rushing upward
  for (const cg of FF.clouds) {
    cg.position.y += (play ? FF.fallSpeed * 0.62 : 12) * dt;
    if (cg.position.y > 70) {
      cg.position.y = -110 - rnd() * 30;
      const ang = rnd() * Math.PI * 2, rad = 14 + rnd() * 28;
      cg.position.x = Math.cos(ang) * rad;
      cg.position.z = Math.sin(ang) * rad;
    }
  }

  // Ocean & Maelstrom reveal from halfway (p >= 0.45) onward
  if (p < 0.44) {
    FF.oceanGroup.visible = false;
  } else {
    FF.oceanGroup.visible = true;
    const op = Math.min(1, (p - 0.44) / 0.56); // 0 -> 1 over second half
    FF.oceanGroup.position.y = lerp(-148, -1.2, Math.pow(op, 1.25));
    const mScale = lerp(0.28, 2.75, Math.pow(op, 1.35));
    FF.maelstromGroup.scale.setScalar(mScale);

    // Trigger Ancient One vortex flash around 78% of the fall
    if (!FF.vortexFlashDone && p >= 0.78 && play) {
      FF.vortexFlashDone = true;
      FF.vortexFlashT = 1.45;
      thump(0.85);
      shake = 0.75;
    }
    let vortexActive = false;
    if (FF.vortexFlashT > 0) {
      FF.vortexFlashT = Math.max(0, FF.vortexFlashT - dt);
      // Rapid unsettling flicker between ocean maelstrom and Ancient One vortex
      vortexActive = Math.sin(FF.vortexFlashT * 28) > -0.25 && FF.vortexFlashT > 0.1;
    }
    FF.vortexMesh.visible = vortexActive;
    if (vortexActive) {
      FF.vortexMesh.rotation.y += dt * 7.5;
    }

    const spinMult = (1 + op * 2.6) * (vortexActive ? 3.8 : 1);
    for (const ring of FF.maelstromRings) {
      ring.rotation.z += ring.userData.speed * spinMult * dt;
      ring.material.opacity = Math.min(0.88, (0.08 + op * 0.62));
      ring.material.color.setHex(vortexActive ? 0x8f1a2c : ring.userData.baseColor);
    }
  }

  // Ensure mc_boy GLB is attached as soon as assets finish loading
  if (!FF.boyGlb && typeof ASSETS !== 'undefined' && ASSETS.mc_boy) attachFFModels();

  // Update falling boy body pose (semi-open flailing arms trying uselessly to brake)
  FF.fallBody.visible = !FP;
  FF.fallBody.position.set(FF.px, 0, FF.pz);
  FF.fallBody.rotation.order = 'YXZ';
  FF.fallBody.rotation.set(
    FF.tumblePitch + FF.vz * 0.025,
    FF.tumbleYaw,
    FF.tumbleRoll - FF.vx * 0.04
  );
  const flail = Math.sin(t * 16) * 0.14;
  if (FF.boyBones) {
    const b = FF.boyBones;
    // Semi-open arms raised/spread against the rushing air, fluttering uselessly
    if (b.LeftArm) {
      b.LeftArm.bone.rotation.set(
        b.LeftArm.base.x - 0.55 + Math.cos(t * 13) * 0.14,
        b.LeftArm.base.y - 0.35,
        b.LeftArm.base.z + 0.48 + flail
      );
    }
    if (b.RightArm) {
      b.RightArm.bone.rotation.set(
        b.RightArm.base.x - 0.55 - Math.cos(t * 13) * 0.14,
        b.RightArm.base.y + 0.35,
        b.RightArm.base.z - 0.48 - flail
      );
    }
    if (b.LeftForeArm) {
      b.LeftForeArm.bone.rotation.set(
        b.LeftForeArm.base.x - 0.32,
        b.LeftForeArm.base.y,
        b.LeftForeArm.base.z + 0.25 + flail * 0.6
      );
    }
    if (b.RightForeArm) {
      b.RightForeArm.bone.rotation.set(
        b.RightForeArm.base.x - 0.32,
        b.RightForeArm.base.y,
        b.RightForeArm.base.z - 0.25 - flail * 0.6
      );
    }
    if (b.LeftUpLeg) {
      b.LeftUpLeg.bone.rotation.set(
        b.LeftUpLeg.base.x - 0.18 + Math.sin(t * 14) * 0.16,
        b.LeftUpLeg.base.y,
        b.LeftUpLeg.base.z + 0.14
      );
    }
    if (b.RightUpLeg) {
      b.RightUpLeg.bone.rotation.set(
        b.RightUpLeg.base.x - 0.18 - Math.sin(t * 14) * 0.16,
        b.RightUpLeg.base.y,
        b.RightUpLeg.base.z - 0.14
      );
    }
    if (b.LeftLeg) {
      b.LeftLeg.bone.rotation.set(b.LeftLeg.base.x + 0.45 + Math.sin(t * 14) * 0.12, b.LeftLeg.base.y, b.LeftLeg.base.z);
    }
    if (b.RightLeg) {
      b.RightLeg.bone.rotation.set(b.RightLeg.base.x + 0.45 - Math.sin(t * 14) * 0.12, b.RightLeg.base.y, b.RightLeg.base.z);
    }
  } else {
    FF.fallArmL.rotation.z = -0.35 + flail;
    FF.fallArmR.rotation.z = 0.35 - flail;
    FF.fallArmL.rotation.y = 0.25 + Math.cos(t * 13) * 0.1;
    FF.fallArmR.rotation.y = -0.25 - Math.cos(t * 13) * 0.1;
    FF.fallLegL.rotation.x = Math.sin(t * 14) * 0.18;
    FF.fallLegR.rotation.x = -Math.sin(t * 14) * 0.18;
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

  // High FOV for intense terminal-velocity rush
  const targetFov = (cam.aspect < 1 ? 92 : 84) + p * 6;
  cam.fov += (targetFov - cam.fov) * Math.min(1, dt * 6);
  cam.updateProjectionMatrix();

  // Solar Glare & Sky Brightness when looking upward toward the sun!
  _ffCamFwd.set(0, 0, -1).applyQuaternion(cam.quaternion);
  const sunDot = Math.max(0, _ffCamFwd.dot(_ffUp)); // 1 when looking straight up at sun
  const glare = Math.pow(sunDot, 1.5);
  if ($('solarGlare')) $('solarGlare').style.opacity = (glare * 0.96).toFixed(3);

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
  const fogBase = new THREE.Color(0x8ea4b8).lerp(new THREE.Color(0x16384d), Math.max(0, (p - 0.4) * 0.95));
  if (glare > 0.05) fogBase.lerp(new THREE.Color(0xfff5dc), glare * 0.85);
  if (FF.vortexMesh.visible) fogBase.lerp(new THREE.Color(0x3a0b16), 0.55);
  scene.background.copy(fogBase);
  scene.fog.color.copy(fogBase);
  scene.fog.density = lerp(0.0165, 0.0085, p) * (1 - glare * 0.55);
  hemi.intensity = 1.05 + glare * 1.45;

  // HUD
  $('hudLabel').textContent = 'Altitude';
  $('dist').textContent = Math.ceil(FF.alt).toLocaleString() + ' m';
  $('pbar').style.width = (p * 100).toFixed(1) + '%';
  $('vig').style.opacity = (0.18 + dread * 0.65 - glare * 0.15).toFixed(2);
}

function enterUnderwater() {
  FF.subPhase = 'sink';
  FF.subT = 0;
  FF.uwY = -0.5;
  FF.uwVy = -26.0;
  FF.uwX = 0;
  FF.uwZ = 0;
  FF.air = 1.0;

  FF.fallGroup.visible = false;
  FF.uwGroup.visible = true;
  FF.uwBiteGroup.visible = false;
  FF.uwLegsGroup.visible = false;
  if ($('solarGlare')) $('solarGlare').style.opacity = '0';
  if ($('uwTint')) $('uwTint').style.opacity = '1';
  if ($('bloodPressure')) $('bloodPressure').style.opacity = '0';
  setFFWind(0.06, 170);
  playFFSplash();
  flash = 0.85;
  shake = 0.95;

  scene.background.setHex(0x062232);
  scene.fog.color.setHex(0x062232);
  scene.fog.density = 0.044;
  hemi.color.setHex(0x6ec8e0);
  hemi.groundColor.setHex(0x04121c);
  hemi.intensity = 0.92;
  cam.up.set(0, 1, 0);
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
    th.textContent = typeof tUI === 'function' ? tUI('hintSwimUp') : '↑ SWIM TO THE SURFACE (W / ↑ / SPACE)';
    th.classList.add('on');

    if (play) {
      const up = keysDown.arrowup || keysDown.w || keysDown[' '];
      const lr = (keysDown.arrowright || keysDown.d ? 1 : 0) - (keysDown.arrowleft || keysDown.a ? 1 : 0);
      if (up) {
        FF.swimKickT += dt * 7.2;
        FF.uwVy += (3.05 - FF.uwVy) * Math.min(1, dt * 4.2);
      } else {
        FF.uwVy += (-0.75 - FF.uwVy) * Math.min(1, dt * 2.5);
      }
      FF.uwX = Math.max(-5.5, Math.min(5.5, FF.uwX + lr * 3.8 * dt));
      FF.uwY = Math.min(-0.1, Math.max(-52, FF.uwY + FF.uwVy * dt));

      // Drain air steadily for tension, never killing the player in this narrative phase
      FF.air = Math.max(0.06, FF.air - dt * 0.044);

      // Heartbeat accelerates as air gets low
      hb -= dt;
      if (hb <= 0) {
        thump(0.18 + (1 - FF.air) * 0.45);
        hb = 0.95 - (1 - FF.air) * 0.55;
      }

      // Player actually reaches the water surface and breaks through to gasp for air!
      if (FF.uwY >= -0.3) {
        FF.subPhase = 'surface_gasp';
        FF.subT = 0;
        th.classList.remove('on');
        playFFSplash();
        if ($('uwTint')) $('uwTint').style.opacity = '0.12';
        return;
      }
    }

    // Camera looking steeply upward from underwater toward the shimmering Snell's window surface
    const strokeBob = Math.sin(FF.swimKickT) * 0.22;
    cam.position.set(FF.uwX, FF.uwY + strokeBob, FF.uwZ);
    cam.lookAt(FF.uwX * 0.65, FF.uwY + 15.0, FF.uwZ - 3.4);
    cam.rotateZ(Math.cos(FF.swimKickT * 0.5) * 0.06);

    updateAirHud();
    $('hudLabel').textContent = typeof tUI === 'function' ? tUI('hudDepth') : 'Depth';
    $('dist').textContent = Math.abs(Math.floor(FF.uwY)) + ' m';
    $('pbar').style.width = Math.max(0, Math.min(100, (1 - Math.abs(FF.uwY) / 48) * 100)).toFixed(1) + '%';
    $('vig').style.opacity = (0.35 + (1 - FF.air) * 0.55).toFixed(2);
    return;
  }

  if (FF.subPhase === 'surface_gasp') {
    // Head breaks above the water — brief moment of sky & taking a breath before the monster strikes!
    FF.uwY = lerp(-0.2, 0.52, Math.min(1, FF.subT / 0.45));
    FF.air = Math.min(0.62, FF.air + dt * 0.55);
    updateAirHud();

    scene.background.setHex(0x88b4cc);
    scene.fog.color.setHex(0x88b4cc);
    scene.fog.density = 0.012;
    hemi.intensity = 1.15;

    cam.position.set(FF.uwX, FF.uwY + Math.sin(FF.subT * 8) * 0.05, FF.uwZ);
    cam.lookAt(FF.uwX, FF.uwY + 2.4, FF.uwZ - 10);
    $('hudLabel').textContent = typeof tUI === 'function' ? tUI('hudSurface') : 'Surface';
    $('dist').textContent = '0 m';
    $('pbar').style.width = '100%';
    $('vig').style.opacity = '0.18';

    // Just as he catches his breath (~0.95s), the Ancient One clamps onto his leg!
    if (FF.subT >= 0.95) {
      FF.subPhase = 'bite';
      FF.subT = 0;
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

    // Crushing pressure: red blood begins seeping down across the eyes after ~7.5s
    const bp = $('bloodPressure');
    if (bp) {
      const redP = Math.max(0, Math.min(1, (FF.subT - 7.5) / 11.0));
      const pulse = 0.88 + Math.sin(FF.subT * 6.5) * 0.12;
      bp.style.opacity = (redP * 0.96 * pulse).toFixed(3);
      bp.style.backgroundPosition = `0 0, 0 ${((FF.subT - 7.5) * 28).toFixed(1)}px`;
    }

    // Heavy underwater pressure heartbeat thumps
    hb -= dt;
    if (hb <= 0) {
      thump(0.35 + p * 0.55);
      hb = Math.max(0.34, 0.85 - p * 0.48);
    }

    $('hudLabel').textContent = 'Depth';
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
  if (!bar) return;
  bar.style.width = (FF.air * 100).toFixed(1) + '%';
  if (FF.air < 0.32) {
    bar.style.background = 'linear-gradient(90deg, #b81d2c, #ff6a5c)';
  } else {
    bar.style.background = 'linear-gradient(90deg, #2fb8e6, #a8f4ff)';
  }
}

function enterBedCutscene() {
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

  // Base first-person head position lying on the pillow of the hospital bed
  let camX = 0, camY = 1.38, camZ = -0.52;
  let lookX = 0, lookY = 4.9, lookZ = -0.35;
  let roll = 0;
  let closed = 0;
  let glareAmt = 0;

  if (bt < 2.5) {
    // 1. Slowly blinking eyes open toward the bright fluorescent lights overhead
    const u = bt / 2.5;
    if (u < 0.35) closed = lerp(1.0, 0.52, u / 0.35);
    else if (u < 0.50) closed = lerp(0.52, 0.85, (u - 0.35) / 0.15);
    else closed = lerp(0.85, 0.08, (u - 0.50) / 0.50);
    glareAmt = (1 - closed) * 0.45;
  } else if (bt < 5.0) {
    // 2. Trying to sit up, looking down at the restraint straps, then falling back
    const u = (bt - 2.5) / 2.5;
    const lift = Math.sin(u * Math.PI);
    camY = 1.38 + lift * 0.34;
    camZ = -0.52 + lift * 0.24;
    lookY = lerp(4.9, 1.25, lift);
    lookZ = lerp(-0.35, 0.65, lift);
    roll = Math.sin(bt * 24) * 0.045 * lift;
    if (u > 0.82 && u - dt / 2.5 <= 0.82) thump(0.5);
  } else if (bt < 7.2) {
    // 3. Looking left at the psychiatrist staring coldly down at you
    const u = Math.min(1, (bt - 5.0) / 0.85);
    const e = u * u * (3 - 2 * u);
    lookX = lerp(0, -1.05, e);
    lookY = lerp(4.5, 1.98, e);
    lookZ = lerp(-0.35, -0.32, e);
    FF.bedDoc.rotation.z = Math.sin(bt * 1.4) * 0.04;
  } else if (bt < 10.0) {
    // 4. Looking right as the orderly/nurse injects the syringe into your strapped arm
    const u = Math.min(1, (bt - 7.2) / 0.65);
    const e = u * u * (3 - 2 * u);
    lookX = lerp(-1.05, 0.62, e);
    lookY = lerp(1.98, 1.32, e);
    lookZ = lerp(-0.32, 0.18, e);

    // Animate syringe descending into right arm (0.48, 1.20, 0.16) and plunging
    const injP = Math.max(0, Math.min(1, (bt - 7.6) / 0.85));
    FF.bedSyringe.position.set(
      lerp(0.76, 0.53, injP),
      lerp(1.72, 1.36, injP),
      lerp(0.14, 0.16, injP)
    );
    if (bt >= 8.45) {
      if (!FF.bedInjected) {
        FF.bedInjected = true;
        flash = 0.65;
        shake = 0.55;
        thump(0.75);
      }
      const plP = Math.min(1, (bt - 8.45) / 1.1);
      FF.bedPlunger.position.y = lerp(0.24, 0.04, plP);
      FF.bedFluid.scale.y = Math.max(0.05, 1 - plP);
      FF.bedFluid.position.y = -0.02 - plP * 0.11;
    }
  } else {
    // 5. Writhing / contorting in first person against the straps, growing exhausted, eyes closing
    const u = Math.min(1, (bt - 10.0) / 3.2);
    const energy = Math.max(0, 1 - u * 1.15);
    const writhe = Math.sin(bt * 11.5) * energy;
    camX = writhe * 0.16;
    camY = 1.38 + Math.abs(writhe) * 0.1;
    lookX = writhe * 1.1;
    lookY = lerp(1.45, 4.4, Math.min(1, u * 1.4));
    lookZ = lerp(0.18, -0.35, Math.min(1, u * 1.4));
    roll = writhe * 0.24;
    closed = Math.max(0, Math.min(1, (u - 0.22) / 0.72));

    // Heavy sedation FOV drift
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
  $('vig').style.opacity = (0.3 + closed * 0.65).toFixed(2);

  // Transition directly into Heavy Sedation!
  if (bt >= 13.4) {
    cleanupFreefall();
    startAct2(1);
  }
}

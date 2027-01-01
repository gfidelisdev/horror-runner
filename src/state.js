// Shared utilities, Three.js scene setup, materials, geometries, and game state
const $ = id => document.getElementById(id);
const lerp = (a, b, t) => a + (b - a) * t;

// Game state
let FP = false;
let eyeY = 1.7;
let LV = 0;
let GOAL = 3000;
let baseHemi = .75;
let state = 'title'; // 'title' | 'cutscene' | 'play' | 'dead' | 'win'
let paused = false;
let t = 0, dist = 0, dread = .3, speed = 8, best = 0;
// Chromium 134 produced NaN for camB and spiralRoll as top-level let
// bindings in Jacob. Classic scripts share these via window instead.
var camB = 0;
let lane = 1, px = 0, pxVel = 0, py = 0, vy = 0, slide = 0, inv = 0, shake = 0, flash = 0, slow = 0, stumbleT = 0, lastDeathCause = '', deathT = 0;
let bolt = 0, nextBolt = 4, hb = 0, phase = 0, muted = false, immortal = false;
// User comfort, accessibility & audio settings (persisted in localStorage)
let reduceMotion = false;
let highContrast = false;
let screenShakeEnabled = true;
let reduceFlashes = false;
let largeText = false;
let sfxVol = 1.0;
let musicVol = 1.0;
let difficultyMode = 'normal'; // 'story' | 'normal' | 'nightmare'
let checkpointsEnabled = true;
// Chromium 134 also produced NaN for flyVx/flyVy as top-level let bindings in Cloud Walk.
var flyVx = 0, flyVy = 0;
let timeLeft = 0;
let stamina = 1, staminaExhausted = false, crouching = false, crouchBlend = 0, policeDist = 26, frVx = 0, frVz = 0, frFacing = 0;
let frX = 0, frZ = 0, frYaw = 0, frCamYaw = 0, frCamPitch = .26, frCops = [];
let copStamina = 1, copExhausted = false, copSprinting = false, copGrabT = 0;
const keysDown = {};
// Procedural vortex tuning (edit here to test):
//   coreRadius: visual vortex size in screen-height fraction (min 0.06 .. max 0.20)
//   distortRadius: outer cutoff radius of space warping around vortex (min 0.14 .. max 0.40; 0.22 ≈ 20% of screen)
//   twistStrength: spiral swirl intensity inside distortRadius (min 1.0 .. max 5.0)
//   pullStrength: gravitational inward lensing strength (min 0.08 .. max 0.45)
const VORTEX_CFG = { coreRadius: 0.31, distortRadius: 0.4, twistStrength: 3.5, pullStrength: 0.32 };
const vortexFx = { amt: 0, x: 0.5, y: 1.18, time: 0, dread: 0, scale: 1.0, useWorld: false, worldPos: new THREE.Vector3() };
let curSeg = null, segS = 0, nextSegDist = 0, havenSpawned = false, segId = 0;
// Track, camera and actor scripts share one heading. The camera follows the
// track exactly, including when debug tools reposition the current segment.
let trackYaw = 0;
function setTrackYaw(value){
  if(Number.isFinite(value))trackYaw=value;
}
for(const name of ['curYaw','camYaw']){
  Object.defineProperty(window,name,{get:()=>trackYaw,set:setTrackYaw,configurable:true});
}

// Three.js core
const R = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true });
R.setPixelRatio(Math.min(devicePixelRatio, 2));
R.toneMapping = THREE.ACESFilmicToneMapping;
R.toneMappingExposure = 0.92;

const scene = new THREE.Scene();
const bgBase = new THREE.Color(0x131c1d);
const bgFlash = new THREE.Color(0x7d98a0);
scene.background = bgBase.clone();
scene.fog = new THREE.FogExp2(0x131c1d, .034);

const cam = new THREE.PerspectiveCamera(68, 1, .1, 260);
const hemi = new THREE.HemisphereLight(0x5d7f80, 0x1a0f1c, .75);
scene.add(hemi);
const moonL = new THREE.DirectionalLight(0xa9bccc, .75);
moonL.position.set(-8, 14, -6);
scene.add(moonL);

// High-luminance neutral detail textures & urban PBR-style textures with bump maps
const texLoader = new THREE.TextureLoader();
const _maxAniso = R.capabilities && R.capabilities.getMaxAnisotropy ? Math.min(8, R.capabilities.getMaxAnisotropy()) : 1;
const loadRepTex = (url, rx, ry, rot = 0) => {
  const tx = texLoader.load(url);
  tx.wrapS = THREE.RepeatWrapping;
  tx.wrapT = THREE.RepeatWrapping;
  tx.repeat.set(rx, ry);
  tx.anisotropy = _maxAniso;
  if (rot) { tx.center.set(.5, .5); tx.rotation = rot; }
  return tx;
};

function makeDetailTex(kind, rx = 4, ry = 4) {
  const cv = document.createElement('canvas');
  cv.width = 256; cv.height = 256;
  const ctx = cv.getContext('2d');
  let seed = kind === 'ground' ? 101 : kind === 'trail' ? 202 : 303;
  const r = () => { seed = (seed * 1664525 + 1013904223) | 0; return (seed >>> 0) / 4294967296; };
  // Keep mean brightness high (~220) so applyLevel() color tinting never turns surfaces pitch-black
  ctx.fillStyle = kind === 'trail' ? 'rgb(214,212,208)' : 'rgb(224,224,224)';
  ctx.fillRect(0, 0, 256, 256);
  if (kind === 'ground') {
    for (let i = 0; i < 2200; i++) {
      const v = r() < .5 ? 185 + Math.floor(r() * 30) : 230 + Math.floor(r() * 25);
      ctx.fillStyle = `rgba(${v},${v},${v},.36)`;
      ctx.fillRect(r() * 256, r() * 256, 2 + r() * 5, 2 + r() * 5);
    }
    for (let i = 0; i < 180; i++) {
      ctx.fillStyle = 'rgba(170,170,170,.22)';
      ctx.fillRect(r() * 256, r() * 256, 1.5, 4 + r() * 8);
    }
  } else if (kind === 'trail') {
    for (let i = 0; i < 1800; i++) {
      const v = 165 + Math.floor(r() * 85);
      ctx.fillStyle = `rgba(${v},${v},${v},.38)`;
      ctx.fillRect(r() * 256, r() * 256, 2 + r() * 6, 2 + r() * 4);
    }
    ctx.fillStyle = 'rgba(165,165,165,.28)';
    ctx.fillRect(38, 0, 24, 256);
    ctx.fillRect(194, 0, 24, 256);
  } else {
    for (let i = 0; i < 900; i++) {
      const v = 175 + Math.floor(r() * 75);
      ctx.fillStyle = `rgba(${v},${v},${v},.26)`;
      ctx.fillRect(r() * 256, r() * 256, 4 + r() * 14, 3 + r() * 10);
    }
    ctx.strokeStyle = 'rgba(140,140,140,.28)';
    ctx.lineWidth = 2;
    for (let c = 0; c < 6; c++) {
      let x = r() * 256, y = r() * 256;
      ctx.beginPath(); ctx.moveTo(x, y);
      for (let s = 0; s < 5; s++) { x += (r() - .5) * 42; y += (r() - .5) * 42; ctx.lineTo(x, y); }
      ctx.stroke();
    }
  }
  const tx = new THREE.CanvasTexture(cv);
  tx.wrapS = THREE.RepeatWrapping;
  tx.wrapT = THREE.RepeatWrapping;
  tx.repeat.set(rx, ry);
  tx.anisotropy = _maxAniso;
  return tx;
}

const txGroundDetail = makeDetailTex('ground', 6, 6);
const txTrailDetail = makeDetailTex('trail', 2, 4);
const txWallDetail = makeDetailTex('wall', 3, 3);
const txStoneBump = loadRepTex('assets/urban/textures/stonewall.jpg', 2, 2);
const txConcrete = loadRepTex('assets/urban/textures/concrete_bare.jpg', 3, 3);
const txWoodTex = loadRepTex('assets/urban/textures/low_wooden_wall.jpg', 2, 2);
const txMetalTex = loadRepTex('assets/urban/textures/metal_bare_2.png', 2, 2);
const txRoadAsphalt = loadRepTex('assets/urban/textures/road2.png', 3, 1, Math.PI / 2);
const txSidewalk = loadRepTex('assets/urban/textures/sidewalk.jpg', 2, 4);
const txBrickWall = loadRepTex('assets/urban/textures/brick_wall.jpg', 2, 2);
const txStucco = loadRepTex('assets/urban/textures/sctucco.jpg', 2, 2);
const txRoofTile = loadRepTex('assets/urban/textures/rooftiles2.jpg', 3, 2);
const txWoodPainted = loadRepTex('assets/urban/textures/wood_painted_3662_4638_Small.jpg', 2, 2);

// Materials
const M = (c, e = 0, extra = null) => new THREE.MeshStandardMaterial(Object.assign({ color: c, emissive: e, roughness: .88 }, extra || {}));
const B = c => new THREE.MeshBasicMaterial({ color: c });

const mBark = M(0x2a2622, 0, { bumpMap: txWoodTex, bumpScale: .1, roughness: .86 });
const mBone = M(0x8e876f, 0, { bumpMap: txWallDetail, bumpScale: .06, roughness: .85 });
const mStone = M(0x3a4244, 0, { map: txWallDetail, bumpMap: txStoneBump, bumpScale: .14, roughness: .88 });
const mGround = M(0x1b2419, 0x0c130d, { map: txGroundDetail, bumpMap: txGroundDetail, bumpScale: .08, roughness: .94 });
const mTrail = M(0x2d261d, 0x100d09, { map: txTrailDetail, bumpMap: txTrailDetail, bumpScale: .10, roughness: .90 });
const mSide = M(0x0c130c, 0x050805, { map: txGroundDetail, bumpMap: txGroundDetail, bumpScale: .08, roughness: .95 });
const mCloak = M(0x35283f);
const mHood = M(0x35283f);
const mWall = M(0x2a2a22, 0, { map: txConcrete, bumpMap: txConcrete, bumpScale: .10, roughness: .90 });
const mDoor = M(0x3a3226, 0, { bumpMap: txWoodTex, bumpScale: .10, roughness: .84 });
const mFoliage = M(0x1f2a22, 0, { bumpMap: txGroundDetail, bumpScale: .06, roughness: .92 });
const mSnake = M(0x3f4a24);
const mSpider = M(0x5b4b42);
const mBlack = M(0x050707);
const mCoat = M(0xc8c4b4);
const mScrub = M(0x4b646b);
const mNurse = M(0xd2c8bc);
const mMetal = M(0x6e787a, 0, { map: txMetalTex, bumpMap: txMetalTex, bumpScale: .06, metalness: .55, roughness: .42 });
const mRustHook = M(0x522518, 0x0a0302, { map: txMetalTex, bumpMap: txMetalTex, bumpScale: .12, metalness: .72, roughness: .58 });
const mChainIron = M(0x302420, 0, { map: txMetalTex, bumpMap: txMetalTex, bumpScale: .08, metalness: .66, roughness: .55 });
const mBlood = M(0x5c141c, 0x100204, { roughness: .28, metalness: .15 });
const mBrick = M(0x382422, 0x0c0606, { bumpMap: txBrickWall, bumpScale: .12, roughness: .88 });
const mBully = M(0x181c24);
const mEye = B(0xd6f06a);
const mSig = B(0x7fe3c4);
const mAmber = B(0xe8a850);

const mAsphalt = new THREE.MeshStandardMaterial({ map: txRoadAsphalt, bumpMap: txRoadAsphalt, bumpScale: .08, roughness: .82 });
const mSidewalk = new THREE.MeshStandardMaterial({ map: txSidewalk, bumpMap: txSidewalk, bumpScale: .06, roughness: .88 });
const mBrickWall = new THREE.MeshStandardMaterial({ map: txBrickWall, bumpMap: txBrickWall, bumpScale: .12, roughness: .88 });
const mStucco = new THREE.MeshStandardMaterial({ map: txStucco, bumpMap: txStucco, bumpScale: .09, roughness: .88 });
const mRoofTile = new THREE.MeshStandardMaterial({ map: txRoofTile, bumpMap: txRoofTile, bumpScale: .11, roughness: .85 });
const mWoodPainted = new THREE.MeshStandardMaterial({ map: txWoodPainted, bumpMap: txWoodPainted, bumpScale: .09, roughness: .84 });

// Shared geometries
const gTrunk = new THREE.CylinderGeometry(.12, .4, 6, 5);
const gBranch = new THREE.CylinderGeometry(.03, .12, 2.6, 4);
const gMono = new THREE.BoxGeometry(1.2, 5, 1);
const gSpire = new THREE.ConeGeometry(.7, 7, 5);
const gEye = new THREE.SphereGeometry(.16, 6, 5);
const gSph = new THREE.SphereGeometry(1, 7, 5);
const gStalk = new THREE.CylinderGeometry(.06, .08, 1, 5);
const gFrond = new THREE.ConeGeometry(.12, 1.3, 4);
const gLog = new THREE.CylinderGeometry(.35, .4, 3.5, 6);
const gPost = new THREE.CylinderGeometry(.08, .11, 2.2, 5);
const gFence = new THREE.BoxGeometry(2.6, .12, .08);

const gRoot = new THREE.BoxGeometry(1.9, .5, .9);
const gSpike = new THREE.ConeGeometry(.18, .7, 5);
const gGlyph = new THREE.BoxGeometry(.5, 1, .05);
const gStone = new THREE.BoxGeometry(1.5, 3.4, 1);
const gBar = new THREE.CylinderGeometry(.33, .33, 7.8, 7);
const gObsPost = new THREE.CylinderGeometry(.3, .45, 2.8, 6);
const gRing = new THREE.TorusGeometry(.3, .06, 6, 14);
const weirdC = new THREE.Color(0x35122a);
const gThread = new THREE.CylinderGeometry(.012, .012, 1, 3);
const gLegS = new THREE.CylinderGeometry(.03, .02, 1.1, 4);
const gTwig = new THREE.CylinderGeometry(.02, .07, .9, 4);
gThread.translate(0, .5, 0);
gLegS.translate(0, .55, 0);
gLegS.rotateZ(-Math.PI / 2 - .7);

const gTent = new THREE.CylinderGeometry(.1, .5, 1, 6);
gTent.translate(0, .5, 0);
gTent.rotateX(-Math.PI / 2);

// Sky
const sp = new Float32Array(900);
for (let i = 0; i < 300; i++) {
  sp[i * 3] = (rnd() - .5) * 420;
  sp[i * 3 + 1] = 25 + rnd() * 130;
  sp[i * 3 + 2] = -110 - rnd() * 100;
}
const sg = new THREE.BufferGeometry();
sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
const stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xaab8b0, size: 1.3, fog: false }));
const moon = new THREE.Mesh(new THREE.SphereGeometry(10, 18, 12), new THREE.MeshBasicMaterial({ color: 0xb7c2b4, fog: false }));
moon.position.set(-38, 40, -190);
const bite = new THREE.Mesh(new THREE.SphereGeometry(9.2, 18, 12), new THREE.MeshBasicMaterial({ color: 0x131c1d, fog: false }));
bite.position.set(-33, 42, -185);
const skyGroup = new THREE.Group();
skyGroup.add(stars, moon, bite);
scene.add(skyGroup);

// Rain particle system (activated in Chapter 3 last km)
const rainN = 450;
const rainPos = new Float32Array(rainN * 6);
for (let i = 0; i < rainN; i++) {
  const x = (rnd() - .5) * 34, y = rnd() * 18, z = (rnd() - .5) * 34;
  rainPos[i * 6] = x; rainPos[i * 6 + 1] = y; rainPos[i * 6 + 2] = z;
  rainPos[i * 6 + 3] = x - .08; rainPos[i * 6 + 4] = y - .85; rainPos[i * 6 + 5] = z + .15;
}
const rainGeo = new THREE.BufferGeometry();
rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
const rainLines = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({ color: 0xbfd4e6, transparent: true, opacity: .55 }));
rainLines.visible = false;
scene.add(rainLines);

function weird() {
  const b = LVC[LV].biome;
  if (b === 'woods') return Math.min(1, dist / 2800);
  if (b === 'act4_finale') return Math.min(1, dist / 3600);
  if (b === 'act3_calling') return dist >= 2000 ? Math.min(.75, (dist - 2000) / 1000) : 0;
  if (b === 'act3_swamp_rural') return dist < 1800 ? .45 : .2;
  return 0;
}

function curCfg() {
  return LVC[LV];
}


// Shared geometry/material palette: never dispose when a generated mesh is retired.
if (typeof protectTrackResources === "function") protectTrackResources([
  mBark, mBone, mStone, mGround, mTrail, mSide, mCloak, mHood, mWall, mDoor, mFoliage, mSnake, mSpider, mBlack, mCoat, mScrub, mNurse, mMetal, mRustHook, mChainIron, mBlood, mBrick, mBully, mEye, mSig, mAmber, mAsphalt, mSidewalk, mBrickWall, mStucco, mRoofTile, mWoodPainted, gTrunk, gBranch, gMono, gSpire, gEye, gSph, gStalk, gFrond, gLog, gPost, gFence, gRoot, gSpike, gGlyph, gStone, gBar, gObsPost, gRing, gThread, gLegS, gTwig, gTent, sg, rainGeo
]);

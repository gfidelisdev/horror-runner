// Manifest-driven Realistic GLB Model Loader, Horror Treatment & State-Machine Animation Controller
// Supports Mixamo / Polygonal Mind (CC0) rigged GLBs with graceful fallback to built-in placeholders.

const MODEL_CACHE = new Map();
const MODEL_MANIFEST = { loaded: false, data: null };
const _warnedClips = new Set();

function applyHorrorTreatment(root, opts = {}) {
  const desat = opts.desaturate != null ? opts.desaturate : 0.68;
  const minRough = opts.minRoughness != null ? opts.minRoughness : 0.68;
  const rimCol = new THREE.Color(opts.rimHex || '#1e2e30');
  const rimInt = opts.rimIntensity != null ? opts.rimIntensity : 0.28;
  const hsl = { h: 0, s: 0, l: 0 };

  root.traverse(o => {
    if (o.isSkinnedMesh) o.frustumCulled = false;
    if (!o.isMesh || !o.material) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) {
      if (m.color) {
        m.color.getHSL(hsl);
        m.color.setHSL(hsl.h, hsl.s * desat, Math.min(hsl.l, 0.72));
      }
      if (typeof m.roughness === 'number') m.roughness = Math.max(m.roughness, minRough);
      if (m.emissive) {
        m.emissive.copy(rimCol);
        m.emissiveIntensity = rimInt;
      }
      m.fog = true;
    }
  });

  if (opts.contactShadow) {
    const sh = new THREE.Mesh(
      new THREE.CircleGeometry(0.46, 16),
      new THREE.MeshBasicMaterial({ color: 0x020405, transparent: true, opacity: 0.52, depthWrite: false })
    );
    sh.rotation.x = -Math.PI / 2;
    sh.position.y = 0.025;
    sh.name = 'contactShadow';
    root.add(sh);
  }
}

function normalizeModelToFeet(sceneRoot, targetHeight = 1.75, maxWidth = 1.2, facingYaw = 0) {
  const wrap = new THREE.Group();
  sceneRoot.rotation.y = facingYaw || 0;
  sceneRoot.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(sceneRoot);
  const sz = box.getSize(new THREE.Vector3());
  const ctr = box.getCenter(new THREE.Vector3());
  const sc = Math.min(targetHeight / Math.max(0.01, sz.y), maxWidth / Math.max(0.01, sz.x, sz.z));
  sceneRoot.scale.setScalar(sc);
  sceneRoot.position.set(-ctr.x * sc, -box.min.y * sc, -ctr.z * sc);
  wrap.add(sceneRoot);
  return wrap;
}

function loadManifestGLB(roleName, entry) {
  if (!entry || !entry.file || !THREE.GLTFLoader) return Promise.resolve(null);
  if (MODEL_CACHE.has(entry.file)) return Promise.resolve(MODEL_CACHE.get(entry.file));

  return new Promise(resolve => {
    const loader = new THREE.GLTFLoader();
    if (THREE.DRACOLoader) {
      const draco = new THREE.DRACOLoader();
      draco.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.4.1/');
      loader.setDRACOLoader(draco);
    }
    if (typeof MeshoptDecoder !== 'undefined' && loader.setMeshoptDecoder) {
      loader.setMeshoptDecoder(MeshoptDecoder);
    }
    loader.load(
      entry.file,
      gltf => {
        const wrap = normalizeModelToFeet(gltf.scene, entry.targetHeight || 1.75, entry.maxWidth || 1.2, entry.facingYaw || 0);
        if (entry.horrorTreatment) applyHorrorTreatment(wrap, entry.horrorTreatment);
        const rec = {
          role: roleName,
          file: entry.file,
          scene: wrap,
          animations: gltf.animations || [],
          entry
        };
        if (typeof protectTrackResources === "function") protectTrackResources(rec.scene);
        MODEL_CACHE.set(entry.file, rec);
        resolve(rec);
      },
      undefined,
      err => {
        console.warn(`[ModelLoader] Failed to load "${roleName}" (${entry.file}); keeping placeholder.`, err);
        resolve(null);
      }
    );
  });
}

// State-machine AnimationMixer with crossfade (idle, run, jump, slide, stumble, death)
class PlayerAnimController {
  constructor(modelRoot, animations = [], clipMap = {}) {
    this.root = modelRoot;
    this.mixer = new THREE.AnimationMixer(modelRoot);
    this.actions = {};
    this.state = null;
    this.clipMap = clipMap;
    this.availableStates = [];

    const states = ['idle', 'run', 'jump', 'slide', 'stumble', 'death'];
    for (const st of states) {
      const aliases = (clipMap[st] || [st]).map(s => s.toLowerCase());
      let match = null;
      for (const al of aliases) {
        match = animations.find(c => c.name && c.name.toLowerCase().includes(al));
        if (match) break;
      }
      if (match) {
        const act = this.mixer.clipAction(match);
        if (st === 'jump' || st === 'death' || st === 'stumble') {
          act.setLoop(THREE.LoopOnce, 1);
          act.clampWhenFinished = true;
        }
        this.actions[st] = act;
        this.availableStates.push(st);
      } else {
        const wKey = `player:${st}`;
        if (!_warnedClips.has(wKey)) {
          _warnedClips.add(wKey);
          console.warn(`[ModelLoader] Missing Mixamo clip for state "${st}" (expected one of: ${(clipMap[st] || [st]).join(', ')}). Falling back to procedural pose.`);
        }
      }
    }
    this.setState('idle', 0);
  }

  hasState(st) {
    return !!this.actions[st];
  }

  setState(nextState, fadeDur = 0.16) {
    if (this.state === nextState) return;
    const prevAct = this.state ? this.actions[this.state] : null;
    const nextAct = this.actions[nextState] || this.actions.run || this.actions.idle || null;
    this.state = nextState;
    if (!nextAct) return;
    nextAct.reset().play();
    if (prevAct && prevAct !== nextAct && fadeDur > 0) {
      nextAct.crossFadeFrom(prevAct, fadeDur, true);
    } else if (prevAct && prevAct !== nextAct) {
      prevAct.stop();
    }
  }

  update(dt, desiredState, runSpeed = 12) {
    this.setState(desiredState);
    const active = this.actions[this.state];
    if (active && this.state === 'run') {
      active.timeScale = Math.max(0.45, Math.min(2.6, runSpeed / 8.5));
    } else if (active) {
      active.timeScale = 1.0;
    }
    this.mixer.update(dt);
  }
}

// InstancedMesh pool helper for repeated static obstacle/prop GLBs
function createInstancedPropPool(roleName, maxCount = 64) {
  const entry = MODEL_MANIFEST.data && MODEL_MANIFEST.data.roles && MODEL_MANIFEST.data.roles[roleName];
  if (!entry || !entry.file || !MODEL_CACHE.has(entry.file)) return null;
  const cached = MODEL_CACHE.get(entry.file);
  let srcMesh = null;
  cached.scene.traverse(o => { if (!srcMesh && o.isMesh) srcMesh = o; });
  if (!srcMesh) return null;
  const im = new THREE.InstancedMesh(srcMesh.geometry, srcMesh.material, maxCount);
  im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  im.count = 0;
  return im;
}

let realisticPlayerCtrl = null;
let realisticPlayerMesh = null;
let _manifestInitStarted = false;

function setLoadingProgress(pct, label, show = false) {
  const ov = $('loadingOv');
  if (!ov) return;
  const bar = $('loadingBar');
  const txt = $('loadingTxt');
  if (bar) bar.style.width = Math.max(0, Math.min(100, pct)).toFixed(0) + '%';
  if (txt && label) txt.textContent = label;
  if (show && pct < 100) {
    ov.classList.add('on');
    ov.classList.remove('done');
  } else if (pct >= 100) {
    ov.classList.remove('on');
    ov.classList.add('done');
  }
}

async function initRealisticModelManifest() {
  if (_manifestInitStarted) return;
  _manifestInitStarted = true;
  const safetyTimer = setTimeout(() => setLoadingProgress(100), 12000);
  try {
    const res = await fetch('assets/models/manifest.json?v=1', { cache: 'no-cache' });
    if (!res.ok) {
      setLoadingProgress(100);
      return;
    }
    const data = await res.json();
    MODEL_MANIFEST.data = data;
    MODEL_MANIFEST.loaded = true;

    const roles = data.roles || {};
    const toLoad = Object.entries(roles).filter(([, e]) => e && e.file);
    if (!toLoad.length) {
      setLoadingProgress(100);
      return;
    }

    setLoadingProgress(15, undefined, true);
    let loadedCount = 0;
    for (const [roleName, entry] of toLoad) {
      const rec = await loadManifestGLB(roleName, entry);
      loadedCount++;
      setLoadingProgress(15 + (loadedCount / toLoad.length) * 85, undefined, true);
      if (roleName === 'player' && rec && typeof P !== 'undefined') {
        const clone = (THREE.SkeletonUtils && THREE.SkeletonUtils.clone)
          ? THREE.SkeletonUtils.clone(rec.scene)
          : rec.scene.clone();
        clone.traverse(o => { if (o.isSkinnedMesh) o.frustumCulled = false; });
        realisticPlayerMesh = clone;
        realisticPlayerCtrl = new PlayerAnimController(clone, rec.animations, entry.clips || {});
        P.add(clone);
        if (typeof playerModels !== 'undefined') {
          for (const k in playerModels) playerModels[k].visible = false;
        }
        if (typeof pFallback !== 'undefined') pFallback.visible = false;
        if (typeof activePlayerModel !== 'undefined') activePlayerModel = clone;
      }
    }
    setLoadingProgress(100);
  } catch (e) {
    setLoadingProgress(100);
  } finally {
    clearTimeout(safetyTimer);
  }
}

function updateRealisticPlayerAnim(dt) {
  if (!realisticPlayerCtrl || !realisticPlayerMesh) return false;
  realisticPlayerMesh.visible = !FP && state !== 'ending_bed';
  if (!realisticPlayerMesh.visible) return true;

  let desired = 'idle';
  if (state === 'dead' || state === 'beatdown' || state === 'finale_capture') desired = 'death';
  else if (typeof stumbleT !== 'undefined' && stumbleT > 3.1) desired = 'stumble';
  else if (typeof slide !== 'undefined' && slide > 0) desired = 'slide';
  else if (typeof py !== 'undefined' && py > 0.08) desired = 'jump';
  else if ((state === 'play' || state === 'title') && speed > 0.6) desired = 'run';

  realisticPlayerCtrl.update(dt, desired, speed);
  // If the current state lacks a native Mixamo clip, return false so procedural fallback smoothly handles it
  return realisticPlayerCtrl.hasState(desired);
}


// Manifest-driven Realistic GLB Model Loader, Horror Treatment & State-Machine Animation Controller
// Supports Mixamo / Polygonal Mind (CC0) rigged GLBs with graceful fallback to built-in placeholders.

const MODEL_CACHE = new Map();
const MODEL_MANIFEST = { loaded: false, data: null };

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
        realisticPlayerCtrl = new ActorAnimationController(clone, rec.animations, {role:'player',clipMap:entry.clips || {}});
        clone.userData.actorAnimation = realisticPlayerCtrl;
        clone.userData.mixer = realisticPlayerCtrl.mixer;
        MIXERS.push({root:clone,mixer:realisticPlayerCtrl.mixer,controller:realisticPlayerCtrl,keep:true});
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


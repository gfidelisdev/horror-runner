// GLB / DRACO asset loader with SkeletonUtils cloning & AnimationMixer support
const ASSETS = {};
const ASSET_ANIMS = {};
const MIXERS = [];

function cloneAsset(key, scaleMult = 1, animName = null) {
  const a = ASSETS[key];
  if (!a) return null;
  const c = (THREE.SkeletonUtils && THREE.SkeletonUtils.clone) ? THREE.SkeletonUtils.clone(a) : a.clone();
  c.traverse(o => { if (o.isSkinnedMesh) o.frustumCulled = false; });
  c.userData.assetKey = key;
  if (scaleMult !== 1) c.scale.multiplyScalar(scaleMult);
  const anims = ASSET_ANIMS[key];
  if (anims && anims.length) {
    const mixer = new THREE.AnimationMixer(c);
    const clip = (animName && THREE.AnimationClip.findByName(anims, animName)) || anims[0];
    mixer.clipAction(clip).play();
    c.userData.mixer = mixer;
    MIXERS.push({ mixer, root: c });
  }
  return c;
}

function releaseDetachedMixers() {
  for (let i = MIXERS.length - 1; i >= 0; i--) {
    const m = MIXERS[i];
    let p = m.root;
    while (p && p.parent) p = p.parent;
    if (p !== scene && !m.keep) {
      m.mixer.stopAllAction();
      m.mixer.uncacheRoot(m.root);
      MIXERS.splice(i, 1);
    }
  }
}

function updateMixers(dt) {
  releaseDetachedMixers();
  for (const m of MIXERS) m.mixer.update(dt);
}

function loadExtraAsset(k, def, onDone) {
  if (!THREE.GLTFLoader || ASSETS[k]) { if (onDone) onDone(); return; }
  const loader = new THREE.GLTFLoader();
  if (THREE.DRACOLoader) {
    const draco = new THREE.DRACOLoader();
    draco.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.4.1/');
    loader.setDRACOLoader(draco);
  }
  const [url, targetH, maxW] = def;
  loader.load(url, gltf => {
    const root = gltf.scene;
    root.traverse(o => { if (o.isSkinnedMesh) o.frustumCulled = false; });
    const box = new THREE.Box3().setFromObject(root);
    const sz = box.getSize(new THREE.Vector3()), ctr = box.getCenter(new THREE.Vector3());
    const sc = Math.min(targetH / Math.max(.01, sz.y), maxW / Math.max(.01, sz.x, sz.z));
    root.scale.setScalar(sc);
    root.position.set(-ctr.x * sc, -box.min.y * sc, -ctr.z * sc);
    const wrap = new THREE.Group();
    wrap.add(root);
    if (typeof protectTrackResources === "function") protectTrackResources(wrap);
    ASSETS[k] = wrap;
    ASSET_ANIMS[k] = gltf.animations || [];
    if (typeof rebuildEditorProps === 'function') rebuildEditorProps();
    if (onDone) onDone();
  }, undefined, () => { if (onDone) onDone(); });
}

function pickAsset(keys, scaleMult = 1) {
  const avail = keys.filter(k => ASSETS[k]);
  if (!avail.length) return null;
  return cloneAsset(avail[Math.floor(rnd() * avail.length)], scaleMult);
}

let assetLoadingStarted = false;
function startAssetLoading() {
  if (assetLoadingStarted || !THREE.GLTFLoader) return;
  assetLoadingStarted = true;
  const loader = new THREE.GLTFLoader();
  const keys = Object.keys(ASSET_DEFS);
  if (THREE.DRACOLoader) {
    const draco = new THREE.DRACOLoader();
    draco.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.4.1/');
    loader.setDRACOLoader(draco);
  }
  let pending = keys.length;
  if (!pending) return;
  const done = () => {
    if (--pending === 0) {
      if (state === 'title' && typeof initTrack === 'function') initTrack();
      if (typeof rebuildEditorProps === 'function') rebuildEditorProps();
    }
  };
  const b64ToBuf = s => {
    const bin = atob(s);
    const buf = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
    return buf.buffer;
  };
  for (const k of keys) {
    const [url, targetH, maxW] = ASSET_DEFS[k];
    let settled = false;
    const finish = () => { if (!settled) { settled = true; done(); } };
    const fail = error => { console.warn("[OldOneHunts][asset]", k, error); finish(); };
    const onReady = gltf => {
      if (settled) return;
      try {
        const root = gltf.scene;
        root.traverse(o => { if (o.isSkinnedMesh) o.frustumCulled = false; });
        const box = new THREE.Box3().setFromObject(root);
        const sz = box.getSize(new THREE.Vector3());
        const ctr = box.getCenter(new THREE.Vector3());
        const sc = Math.min(targetH / Math.max(.01, sz.y), maxW / Math.max(.01, sz.x, sz.z));
        root.scale.setScalar(sc);
        root.position.set(-ctr.x * sc, -box.min.y * sc, -ctr.z * sc);
        const wrap = new THREE.Group();
        wrap.add(root);
        if (typeof protectTrackResources === "function") protectTrackResources(wrap);
        ASSETS[k] = wrap;
        ASSET_ANIMS[k] = gltf.animations || [];
        if (typeof refreshEntityModels === 'function') refreshEntityModels();
      } catch (error) { fail(error); } finally { finish(); }
    };
    try {
      if (window.GLB_B64 && window.GLB_B64[k]) {
        loader.parse(b64ToBuf(window.GLB_B64[k]), '', onReady, fail);
      } else {
        loader.load(url, onReady, undefined, fail);
      }
    } catch (error) { fail(error); }
  }
}


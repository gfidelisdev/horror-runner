// GLB / DRACO asset loader with SkeletonUtils cloning & AnimationMixer support
const ASSETS = {};
const ASSET_ANIMS = {};
const MIXERS = [];

function cloneAsset(key, scaleMult = 1, animName = null, actorOptions = null) {
  const a = ASSETS[key];
  if (!a) return null;
  const independent = !!THREE.SkeletonUtils?.clone;
  const c = independent ? THREE.SkeletonUtils.clone(a) : a.clone();
  c.traverse(o => {
    if (!o.isSkinnedMesh) return;
    o.frustumCulled = false;
    // A plain clone can still use the catalog skeleton. Only SkeletonUtils
    // allocates private skeletons for each skinned mesh.
    if (independent && o.skeleton) privateRigMeshes.add(o);
  });
  c.userData.assetKey = key;
  if (scaleMult !== 1) c.scale.multiplyScalar(scaleMult);
  const anims = ASSET_ANIMS[key];
  if (actorOptions && typeof ActorAnimationController === 'function') {
    const controller = new ActorAnimationController(c, anims || [], actorOptions);
    c.userData.actorAnimation = controller;
    c.userData.mixer = controller.mixer;
    MIXERS.push({ mixer: controller.mixer, root: c, controller });
  } else if (anims && anims.length) {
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
      if (m.controller) m.controller.dispose();
      else { m.mixer.stopAllAction(); m.mixer.uncacheRoot(m.root); }
      MIXERS.splice(i, 1);
    }
  }
}

function updateMixers(dt) {
  releaseDetachedMixers();
  for (const m of MIXERS) if (!m.controller) m.mixer.update(dt);
}

// Asset packs are keyed by actual level roles and biome. The title owns only a
// small preview pack; editor and exporter explicitly opt into the full catalog.
const ASSET_PRIORITY = { current: 0, next: 1, explicit: 2 };

function levelAssetPlan(cfg = {}, catalog = ASSET_DEFS) {
  const known = Object.keys(catalog);
  const groups = {
    lamps: known.filter(k => k.startsWith('lamp_')),
    forest: ['tree_dead','tree_bare','tree_pine','tree_lpine','tree_plane','tree_shade','tree_oak_a','tree_oak_b','bush_weeds','bush_reeds','rock_boulder','rock_concrete','bench_log','monster_stalker'],
    urban: known.filter(k => /^(bld_|urban_|fence_)/.test(k)),
    hospital: known.filter(k => /^(mad_doctor|monster_nurse|surgeon|wheelchair)/.test(k)),
    yard: known.filter(k => /^(yard_|tree_cypress|tree_rcypress|tree_birch|tree_eucalyptus)/.test(k)),
    school: known.filter(k => k.startsWith('school_'))
  };
  const essential = new Set();
  const scenery = new Set();
  const add = (set, arr) => { for (const k of arr) if (catalog[k]) set.add(k); };
  const player = {boy:'mc_boy',adult:'mc_adult',hat:'mc_hat',straitjacket:'mc_straitjacket'};
  add(essential, [player[cfg.charForm] || 'mc_adult']);
  if (cfg.pursuer === 'eldritch' || cfg.freefall || cfg.endingOnWin) add(essential, ['old_one_vortex','tentacle_head']);
  if(cfg.biome==='act3_calling')add(essential,['old_one_vortex']);
  if (cfg.pursuer === 'police') add(essential, ['mc_adult','vehicle_police']);
  if (cfg.captureOnWin) add(essential, ['mc_adult','vehicle_ambulance']);
  if (['alley','street','city_to_woods','act3_swamp_rural','act3_calling','act4_finale'].includes(cfg.biome) || cfg.editorLevel) add(scenery, ['vehicle_sedan']);
  if (cfg.hasWeapon || cfg.biome === 'street') add(essential, ['vehicle_police']);
  if (cfg.pursuer === 'gang' || cfg.hasWeapon || cfg.freefall || ['street','alley','dream_shutter','dream_cracks'].includes(cfg.biome)) add(essential, ['delinquent_teen','bully_malachai']);
  if (cfg.biome === 'dream_frost') add(essential, ['monster_stalker','delinquent_teen','bully_malachai']);
  if (cfg.hasWeapon) add(essential, ['compact_rifle','monster_stalker']);
  if (cfg.freefall || cfg.endingOnWin || cfg.biome === 'act4_finale' || /^(ward|twisted|courtyard|dream_)/.test(cfg.biome || '')) {
    add(essential, groups.hospital);
  }
  if (!cfg.freeRoam && ['woods','swamp','rural','city_to_woods','act3_calling','act3_swamp_rural','act4_finale','ward','twisted','courtyard'].includes(cfg.biome)) {
    add(essential, ['monster_ghoul']);
  }
  if (cfg.endingOnWin) add(essential, ['mc_straitjacket','mc_boy']);
  // Art pack is separate from the clinical actor pack: never load it for
  // Cracks, freefall, classic maps, or unassociated dream chapters.
  if (['ward','twisted','courtyard'].includes(cfg.id) && !cfg.editorLevel && !cfg.graphMap && !cfg.freeRoam && !cfg.customMapUrl) {
    add(scenery, cfg.biome==='courtyard' ? ['asylum_bench','asylum_column','asylum_lamp'] :
      ['asylum_door','asylum_cabinet','asylum_locker','asylum_wheelchair','asylum_sink','asylum_bed','asylum_lamp']);
  }
  if (['ch1_alley','ch2_to_school','ch3_police_escape'].includes(cfg.id) &&
      !cfg.editorLevel && !cfg.graphMap && !cfg.freeRoam && !cfg.customMapUrl) {
    add(scenery, known.filter(k => k.startsWith('town_')));
  }
  const woods = () => { add(scenery, groups.forest); add(scenery, groups.lamps); };
  const urban = () => { add(scenery, groups.urban); add(scenery, groups.lamps); add(scenery, groups.forest.filter(k => /^(tree_|bench_)/.test(k))); };
  const yard = () => { woods(); add(scenery, groups.yard); add(scenery, groups.urban.filter(k => k.startsWith('fence_') || k.startsWith('bld_'))); };
  switch (cfg.biome) {
    case 'alley': case 'street': urban(); break;
    case 'city_to_woods': case 'act3_calling': urban(); woods(); add(scenery,['tree_rcypress']); break;
    case 'woods': woods(); break;
    case 'swamp': case 'rural': case 'act3_swamp_rural': woods(); add(scenery,['tree_rcypress']); break;
    case 'act4_finale': woods(); yard(); add(scenery,['tree_rcypress']); break;
    case 'courtyard': yard(); break;
    case 'dream_shutter': case 'dream_jacob': case 'dream_cracks': add(scenery, ['wheelchair','tree_dead','tree_bare','rock_boulder','rock_concrete']); break;
  }
  if (cfg.freefall || cfg.hasWeapon || cfg.biome === 'street' || cfg.biome === 'city_to_woods') add(scenery, groups.school);
  if (cfg.freefall) add(scenery, ['lamp_real','bld_brick','bld_concrete','tree_dead','tree_bare','mc_adult']);
  if (cfg.editorLevel) add(scenery, (cfg.editorLevel.props || []).map(p => p.key));
  return { essential: [...essential], keys: [...new Set([...essential, ...scenery])] };
}

function titleAssetKeys(catalog = ASSET_DEFS) {
  return ['mc_hat','old_one_vortex','tree_dead','tree_bare','tree_pine','tree_oak_a','bush_weeds','rock_boulder','bench_log','lamp_01','monster_stalker'].filter(k => catalog[k]);
}

class PrioritizedAssetQueue {
  constructor(load, limit = 3) {
    this.load = load;
    this.limit = limit;
    this.entries = new Map();
    this.active = 0;
    this.peakActive = 0;
    this.scheduled = false;
  }
  request(key, priority = ASSET_PRIORITY.current, pinned = false) {
    let entry = this.entries.get(key);
    if (entry) {
      if (entry.status === 'queued') entry.priority = Math.min(entry.priority, priority);
      if (pinned) entry.pinned = true;
      return entry.promise;
    }
    entry = { key, priority, pinned, status: 'queued' };
    entry.promise = new Promise(resolve => { entry.resolve = resolve; });
    this.entries.set(key, entry);
    this.schedule();
    return entry.promise;
  }
  schedule() {
    if (this.scheduled) return;
    this.scheduled = true;
    Promise.resolve().then(() => { this.scheduled = false; this.pump(); });
  }
  pump() {
    while (this.active < this.limit) {
      const next = [...this.entries.values()].filter(e => e.status === 'queued')
        .sort((a,b) => a.priority - b.priority)[0];
      if (!next) break;
      next.status = 'loading';
      this.active++;
      this.peakActive = Math.max(this.peakActive, this.active);
      Promise.resolve().then(() => this.load(next.key)).then(ok => this.finish(next, !!ok), () => this.finish(next, false));
    }
  }
  finish(entry, ok) {
    entry.status = ok ? 'ready' : 'failed';
    this.active--;
    entry.resolve(entry.status);
    this.schedule();
  }
  focus(currentKeys, nextKeys = []) {
    const wanted = new Set([...currentKeys, ...nextKeys]);
    for (const entry of this.entries.values()) {
      if (entry.status !== 'queued' || entry.pinned) continue;
      if (!wanted.has(entry.key)) {
        this.entries.delete(entry.key);
        entry.status = 'cancelled';
        entry.resolve(entry.status);
      } else entry.priority = currentKeys.includes(entry.key) ? ASSET_PRIORITY.current : ASSET_PRIORITY.next;
    }
    const current = currentKeys.map(k => this.request(k, ASSET_PRIORITY.current));
    for (const k of nextKeys) this.request(k, ASSET_PRIORITY.next);
    return Promise.all(current);
  }
  stats() {
    const counts = { queued:0, loading:0, ready:0, failed:0 };
    for (const entry of this.entries.values()) counts[entry.status]++;
    return { ...counts, active: this.active, peakActive: this.peakActive, limit: this.limit };
  }
}

let assetLoader = null;
let assetLoadingStarted = false;
let assetFocusToken = 0;
let assetFocusPromise = Promise.resolve([]);
let assetFullPreload = false;

function getAssetLoader() {
  if (assetLoader) return assetLoader;
  if (!THREE.GLTFLoader) return null;
  assetLoader = new THREE.GLTFLoader();
  if (THREE.DRACOLoader) {
    const draco = new THREE.DRACOLoader();
    draco.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.4.1/');
    assetLoader.setDRACOLoader(draco);
  }
  return assetLoader;
}

function readCatalogAsset(key) {
  if (ASSETS[key]) return Promise.resolve(true);
  const loader = getAssetLoader(), def = ASSET_DEFS[key];
  if (!loader || !def) return Promise.resolve(false);
  const [url, targetH, maxW, fallbackUrl] = def;
  return new Promise(resolve => {
    let settled = false;
    let timeout = null, attempt = 0;
    const finish = ok => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      resolve(ok);
    };
    const fail = (error, id) => {
      if (settled || id !== attempt) return;
      clearTimeout(timeout);
      console.warn('[OldOneHunts][asset]', key, error);
      if (fallbackUrl && attempt === 1) request(fallbackUrl, false);
      else finish(false);
    };
    const ready = (gltf, id) => {
      if (settled || id !== attempt) {
        if (gltf && gltf.scene && typeof discardUnattachedTrackRoot === 'function') discardUnattachedTrackRoot(gltf.scene);
        return;
      }
      try {
        const root = gltf.scene;
        root.traverse(o => { if (o.isSkinnedMesh) o.frustumCulled = false; });
        const box = new THREE.Box3().setFromObject(root);
        const sz = box.getSize(new THREE.Vector3()), ctr = box.getCenter(new THREE.Vector3());
        const sc = Math.min(targetH / Math.max(.01, sz.y), maxW / Math.max(.01, sz.x, sz.z));
        root.scale.setScalar(sc);
        root.position.set(-ctr.x * sc, -box.min.y * sc, -ctr.z * sc);
        const wrap = new THREE.Group();
        wrap.add(root);
        if (typeof protectTrackResources === 'function') protectTrackResources(wrap);
        ASSETS[key] = wrap;
        ASSET_ANIMS[key] = gltf.animations || [];
        refreshTrackEnemies(key);
        if(key.startsWith('town_') && typeof refreshTownDressing==='function')refreshTownDressing(key);
        if(key.startsWith('asylum_') && typeof refreshAsylumDressing==='function')refreshAsylumDressing(key);
        if (key.startsWith('vehicle_')) refreshEmergencyVehicles(key);
        if (/^(mc_|compact_rifle|old_one_vortex|tentacle_head|delinquent_teen|mad_doctor|surgeon|monster_nurse)/.test(key)) {
          if (typeof refreshEntityModels === 'function') refreshEntityModels();
          if (typeof FF !== 'undefined' && FF.active && typeof attachFFModels === 'function') attachFFModels();
        }
        finish(true);
      } catch (error) { fail(error, id); }
    };
    // Each bounded request has a deadline; an old callback cannot replace
    // a successfully loaded fallback or consume the queue slot twice.
    function request(path, allowEmbedded) {
      const id = ++attempt;
      const success = gltf => ready(gltf, id), error = e => fail(e, id);
      timeout = setTimeout(() => error(new Error('Asset load timeout')), 30000);
      try {
        if (allowEmbedded && typeof window !== 'undefined' && window.GLB_B64 && window.GLB_B64[key] && !path.endsWith('_refined.glb')) {
          const bin = atob(window.GLB_B64[key]);
          const buf = Uint8Array.from(bin, c => c.charCodeAt(0));
          loader.parse(buf.buffer, '', success, error);
        } else loader.load(path, success, undefined, error);
      } catch (e) { error(e); }
    }
    // The new Old One must not be shadowed by a legacy embedded asset.
    request(url, !fallbackUrl);
  });
}

const assetQueue = new PrioritizedAssetQueue(readCatalogAsset, 3);

function preloadAllAssets() {
  assetFullPreload = true;
  return Promise.all(Object.keys(ASSET_DEFS).map(k => assetQueue.request(k, ASSET_PRIORITY.explicit, true)));
}

function refreshLoadedPreview(cfg, token, results) {
  if (token !== assetFocusToken || !results.includes('ready')) return;
  if (typeof curCfg === 'function' && curCfg() !== cfg) return;
  if (typeof rebuildEditorProps === 'function' && cfg && cfg.editorLevel) rebuildEditorProps();
  // Never rebuild a running level, a resumed checkpoint, or a free-fall world.
  if (typeof initTrack === 'function' && cfg && !cfg.freefall && !cfg.freeRoam &&
      ((state === 'title' && LV === 0) || (state === 'cutscene' && dist === 0))) initTrack();
}

function focusLevelAssets(cfg, nextCfg = null, preview = false) {
  if (!assetLoadingStarted || !cfg || assetFullPreload) return assetFocusPromise;
  const token = ++assetFocusToken;
  const keys = preview ? titleAssetKeys() : levelAssetPlan(cfg).keys;
  const next = nextCfg ? levelAssetPlan(nextCfg).essential : [];
  assetFocusPromise = assetQueue.focus(keys, next).then(results => {
    refreshLoadedPreview(cfg, token, results);
    return results;
  });
  return assetFocusPromise;
}

function startAssetLoading({all = false} = {}) {
  if (assetLoadingStarted) return assetFocusPromise;
  assetLoadingStarted = true;
  if (all) {
    assetFocusPromise = preloadAllAssets().then(results => {
      if (typeof initTrack === 'function' && state === 'title') initTrack();
      if (typeof rebuildEditorProps === 'function') rebuildEditorProps();
      return results;
    });
    return assetFocusPromise;
  }
  return focusLevelAssets(curCfg(), null, true);
}

function loadExtraAsset(key, def, onDone) {
  ASSET_DEFS[key] = def;
  return assetQueue.request(key, ASSET_PRIORITY.current, true).then(result => {
    if (typeof rebuildEditorProps === 'function' && result === 'ready') rebuildEditorProps();
    if (onDone) onDone();
    return result;
  });
}

function pickAsset(keys, scaleMult = 1) {
  const avail = keys.filter(k => ASSETS[k]);
  if (!avail.length) return null;
  return cloneAsset(avail[Math.floor(rnd('scenery') * avail.length)], scaleMult);
}

function assetLoadingStats() {
  return { catalog: Object.keys(ASSET_DEFS).length, ...assetQueue.stats() };
}

// A track can already exist when the first GLBs decode. Replace only the
// temporary body, never the obstacle, hitbox, tentacles or current attack.
// The root retains ownership of its original geometry until normal pruning.
// Cloned GLB geometry and materials belong to the protected asset cache.
function pendingEnemy(group, keys, attach, clip=null, actorOptions=null) {
  const body=group.children.slice();
  return {keys, upgrade(key){
    const model=cloneAsset(key,1,clip,actorOptions);
    if(!model)return false;
    for(const child of body)group.remove(child);
    group.add(model);
    attach(model);
    return true;
  }};
}
function refreshTrackEnemies(key){
  if(typeof obs==='undefined')return;
  for(const o of obs){
    const pending=o.pendingEnemy;
    if(pending && pending.keys.includes(key) && pending.upgrade(key))o.pendingEnemy=null;
  }
}

// The legacy rig also has a Portal. Require the authored C01 mesh itself.
function finalMeshReady(){
  const asset=ASSETS.old_one_vortex;
  return !!(asset?.getObjectByName('NhalVeyrMesh')?.isSkinnedMesh&&asset.getObjectByName('Portal')?.isBone);
}

// Only the first frame of a new track may wait. A failed request, leaving
// play or the deadline releases the overlay. Late upgrades still work.
let openingEpoch=-1, openingPack=null;
function waitingForOpeningEnemies(now){
  const active=state==='play' && assetLoadingStarted && !assetFullPreload;
  if(openingPack && (!active || openingEpoch!==trackEpoch)){
    openingPack=null;
    setLoadingProgress(100);
  }
  if(!active)return false;
  const finale=curCfg().biome==='act4_finale';
  if(openingEpoch!==trackEpoch){
    openingEpoch=trackEpoch;
    const keys=new Set();
    if(curCfg().pursuer==='police')keys.add('mc_adult');
    if(curCfg().pursuer==='gang')keys.add('delinquent_teen');
    if(curCfg().pursuer==='eldritch')keys.add('old_one_vortex');
    if(finale&&!finalMeshReady()){
      // A previous chapter may have cached the legacy fallback after a timeout.
      const key='old_one_vortex',status=assetQueue.entries.get(key)?.status;
      if(status==='ready'||status==='failed')assetQueue.entries.delete(key);
      keys.add(key);
    }
    for(const o of obs){
      if(!o.pendingEnemy)continue;
      const key=o.pendingEnemy.keys.find(k=>assetQueue.entries.get(k)?.status!=='failed');
      if(key)keys.add(key);
    }
    const missing=[...keys].filter(k=>ASSET_DEFS[k]&&(!ASSETS[k]||(finale&&k==='old_one_vortex'&&!finalMeshReady())));
    if(missing.length){
      for(const k of missing)assetQueue.request(k,-1);
      openingPack={missing,until:now+3500};
    }
  }
  if(!openingPack)return false;
  const {missing,until}=openingPack;
  const waiting=missing.filter(k=>['loading','queued'].includes(assetQueue.entries.get(k)?.status));
  // Never pause at a particular fork. The GLB loader bounds both attempts.
  if(finale&&!finalMeshReady()&&!waiting.includes('old_one_vortex')){
    openingPack=null;
    setLoadingProgress(100);
    exitToMenu();
    window.alert(getLang()==='pt-BR'?'Falha ao carregar Nhal’Veyr. Tente iniciar a fase novamente.':
      'Could not load Nhal’Veyr. Please retry the chapter.');
    return false;
  }
  if(!waiting.length || (now>=until&&(!finale||finalMeshReady()))){
    openingPack=null;
    setLoadingProgress(100);
    return false;
  }
  setLoadingProgress(10+85*(1-waiting.length/missing.length),
    getLang()==='pt-BR'?'Preparando personagens…':'Loading characters…',true);
  return true;
}

// All vehicle consumers use the same late-upgrade path, including the school
// cinematic and already-generated track segments. Keep fallback resources
// attached (hidden) until their owning track root is released.
const emergencyVehicleMaterials=new Map();
function upgradeEmergencyVehicle(root, key) {
  if (root.userData.vehicleKey !== key || root.userData.vehicleModel || !ASSETS[key]) return false;
  const model = cloneAsset(key);
  if (!model) return false;
  model.name = key + '-glb';
  model.traverse(o=>{
    if(!o.isMesh)return;
    const tint=m=>{
      if(emergencyVehicleMaterials.has(m))return emergencyVehicleMaterials.get(m);
      const copy=m.clone();copy.color.setHex(0xb8bec1);copy.roughness=.7;copy.metalness=.12;
      protectTrackResources(copy);emergencyVehicleMaterials.set(m,copy);return copy;
    };
    o.material=Array.isArray(o.material)?o.material.map(tint):tint(o.material);
  });
  const box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3());
  const dimensions = root.userData.vehicleDimensions;
  model.scale.multiply(new THREE.Vector3(dimensions[0]/size.x, dimensions[1]/size.y, dimensions[2]/size.z));
  model.rotation.y = root.userData.vehicleYaw || 0;
  root.add(model);
  root.userData.vehicleModel = true;
  root.children.find(child=>child.name==='vehicle-fallback').visible = false;
  return true;
}
function emergencyVehicle(key, fallback, dimensions, yaw=0) {
  const root = new THREE.Group();
  root.name = key;
  root.userData.vehicleKey = key;
  root.userData.vehicleDimensions = dimensions;
  root.userData.vehicleYaw = yaw;
  fallback.name = 'vehicle-fallback';
  root.add(fallback);
  upgradeEmergencyVehicle(root,key);
  return root;
}
function refreshEmergencyVehicles(key) {
  if (typeof scene === 'undefined') return;
  const pending = [];
  scene.traverse(o=>{if(o.userData.vehicleKey===key&&!o.userData.vehicleModel)pending.push(o);});
  for (const root of pending) upgradeEmergencyVehicle(root,key);
}

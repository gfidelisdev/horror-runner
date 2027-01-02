// 3D Level Editor for Horror Runner (/level-editor)
const $ = id => document.getElementById(id);
const setStatus = (msg, err = false) => {
  const el = $('status');
  el.textContent = msg;
  el.style.color = err ? 'var(--blood)' : 'var(--sigil)';
};

// Three.js viewport setup
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x162026);

const camera = new THREE.PerspectiveCamera(60, 1, 1.0, 3000);
camera.position.set(0, 65, 55);

const controls = new THREE.OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = .12;
controls.maxPolarAngle = Math.PI * .49;
controls.minDistance = 8;
controls.maxDistance = 1400;
controls.zoomSpeed = 1.1;
controls.screenSpacePanning = false;
controls.mouseButtons = {
  LEFT: THREE.MOUSE.ROTATE,
  MIDDLE: THREE.MOUSE.DOLLY,
  RIGHT: THREE.MOUSE.PAN
};
let needsRender = true;
const requestRender = () => { needsRender = true; };
controls.addEventListener('change', requestRender);

scene.add(new THREE.HemisphereLight(0xdce8f4, 0x303840, 1.05));
const dirL = new THREE.DirectionalLight(0xfff0d4, .85);
dirL.position.set(40, 80, 30);
scene.add(dirL);

// Ground plane + grid (large enough for 1.5km+ levels)
const grid = new THREE.GridHelper(2400, 100, 0x4b6a78, 0x26343c);
grid.position.set(0, 0, -400);
scene.add(grid);
const groundPlane = new THREE.Mesh(
  new THREE.PlaneGeometry(4800, 4800),
  new THREE.MeshBasicMaterial({ visible: false })
);
groundPlane.rotation.x = -Math.PI / 2;
groundPlane.position.set(0, 0, -400);
scene.add(groundPlane);

// Asset loading (built-in ASSET_DEFS + procedural assets + custom uploaded assets)
const ED_ASSETS = {};
const PROCEDURAL_ASSETS = ['house'];
const loader = new THREE.GLTFLoader();
if (THREE.DRACOLoader) {
  const draco = new THREE.DRACOLoader();
  draco.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.4.1/');
  loader.setDRACOLoader(draco);
}

// Build shared procedural assets (zero duplication across clones)
(function buildProceduralEdAssets() {
  const g = new THREE.Group();
  const wm = new THREE.MeshStandardMaterial({ color: 0xb8a898, roughness: .85 });
  const rm = new THREE.MeshStandardMaterial({ color: 0x4a382c, roughness: .9 });
  const dm = new THREE.MeshStandardMaterial({ color: 0x3b2a20, roughness: .85 });
  const winM = new THREE.MeshStandardMaterial({ color: 0x16191f, roughness: .5 });
  const w = 5.8, h = 3.6, d = 5.6;
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wm); body.position.y = h / 2;
  const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * .76, 2.2, 4), rm);
  roof.position.y = h + 1.1; roof.rotation.y = Math.PI / 4;
  const door = new THREE.Mesh(new THREE.BoxGeometry(.95, 2.0, .14), dm);
  door.position.set(0, 1.0, d / 2 + .04);
  g.add(body, roof, door);
  for (const wx of [-w * .28, w * .28]) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(.9, .95, .12), winM);
    win.position.set(wx, h * .55, d / 2 + .04);
    g.add(win);
  }
  ED_ASSETS.house = g;
})();

let pendingAssets = 0;
let rebuildTimer = null;
function scheduleAssetRebuild() {
  if (rebuildTimer) clearTimeout(rebuildTimer);
  rebuildTimer = setTimeout(() => {
    rebuildTimer = null;
    if (levelData.props.length || levelData.enemies.length) {
      rebuildAllVisuals();
      rebindSelectionMeshes();
    }
  }, 80);
}

function b64ToBuf(s) {
  const bin = atob(s);
  const buf = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
  return buf.buffer;
}

function loadOneAsset(key, def, cb) {
  const [url, targetH, maxW] = def;
  pendingAssets++;
  const finish = () => {
    pendingAssets = Math.max(0, pendingAssets - 1);
    if (cb) cb();
  };
  const onReady = gltf => {
    const root = gltf.scene;
    root.traverse(o => { if (o.isSkinnedMesh) o.frustumCulled = false; });
    const box = new THREE.Box3().setFromObject(root);
    const sz = box.getSize(new THREE.Vector3()), ctr = box.getCenter(new THREE.Vector3());
    const sc = Math.min(targetH / Math.max(.01, sz.y), maxW / Math.max(.01, sz.x, sz.z));
    root.scale.setScalar(sc);
    root.position.set(-ctr.x * sc, -box.min.y * sc, -ctr.z * sc);
    const wrap = new THREE.Group();
    wrap.add(root);
    ED_ASSETS[key] = wrap;
    scheduleAssetRebuild();
    finish();
  };
  if (window.GLB_B64 && window.GLB_B64[key]) {
    try {
      loader.parse(b64ToBuf(window.GLB_B64[key]), '', onReady, finish);
    } catch (e) {
      finish();
    }
  } else {
    loader.load(url, onReady, undefined, finish);
  }
}

// Shared-geometry/material clone (zero GPU geometry or texture duplication across repeated items)
function cloneEdAsset(key) {
  const a = ED_ASSETS[key];
  if (!a) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(2, 2.5, 2), new THREE.MeshStandardMaterial({ color: 0x7a8a94 }));
    m.position.y = 1.25;
    const g = new THREE.Group(); g.add(m);
    return g;
  }
  const hasSkin = (() => { let s = false; a.traverse(o => { if (o.isSkinnedMesh) s = true; }); return s; })();
  const c = (hasSkin && THREE.SkeletonUtils && THREE.SkeletonUtils.clone) ? THREE.SkeletonUtils.clone(a) : a.clone(true);
  // Explicitly verify static meshes share the source BufferGeometry & Material references
  if (!hasSkin) {
    const srcMeshes = [], dstMeshes = [];
    a.traverse(o => { if (o.isMesh) srcMeshes.push(o); });
    c.traverse(o => { if (o.isMesh) dstMeshes.push(o); });
    for (let i = 0; i < Math.min(srcMeshes.length, dstMeshes.length); i++) {
      dstMeshes[i].geometry = srcMeshes[i].geometry;
      dstMeshes[i].material = srcMeshes[i].material;
    }
  }
  return c;
}

// Editor data model (Schema v2)
let levelData = {
  schemaVersion: 2,
  id: 'my_level',
  name: 'My Custom Level',
  biome: 'alley',
  charForm: 'boy',
  pursuer: 'gang',
  timeLimit: 120,
  nodes: [],    // { id, x, y, z, role: 'normal'|'start'|'haven'|'fork'|'join' }
  edges: [],    // { id, from, to, bi, biome, texture, lanes, mods, geometry }
  props: [],    // { id, key, x, y, z, rotY, scale }
  enemies: []   // { id, kind, x, y, z, rotY }
};

function makeDefaultEdge(fromId, toId, bi = true) {
  return {
    id: nextId++,
    from: fromId,
    to: toId,
    bi: !!bi,
    biome: null,
    texture: null,
    lanes: 3,
    mods: { cracks: false, spiral: false, invertLR: false, invertUD: false },
    geometry: { kind: 'straight' }
  };
}

function normalizeLevelData(d) {
  d.schemaVersion = 2;
  d.nodes = d.nodes || [];
  d.edges = d.edges || [];
  d.props = d.props || [];
  d.enemies = d.enemies || [];
  let maxId = 0;
  for (const n of d.nodes) {
    if (n.y == null) n.y = 0;
    if (n.id > maxId) maxId = n.id;
  }
  for (const p of d.props) if (p.id > maxId) maxId = p.id;
  for (const en of d.enemies) if (en.id > maxId) maxId = en.id;
  for (const e of d.edges) if (e.id != null && e.id > maxId) maxId = e.id;
  let seq = maxId + 1;
  for (const e of d.edges) {
    if (e.id == null) e.id = seq++;
    if (e.biome === undefined) e.biome = null;
    if (e.texture === undefined) e.texture = null;
    if (![1, 2, 3].includes(e.lanes)) e.lanes = 3;
    e.mods = {
      cracks: !!(e.mods && e.mods.cracks),
      spiral: !!(e.mods && e.mods.spiral),
      invertLR: !!(e.mods && e.mods.invertLR),
      invertUD: !!(e.mods && e.mods.invertUD)
    };
    if (!e.geometry || e.geometry.kind !== 'bezier' || !e.geometry.cp1 || !e.geometry.cp2) {
      e.geometry = { kind: 'straight' };
    } else {
      e.geometry = {
        kind: 'bezier',
        cp1: { x: Number(e.geometry.cp1.x) || 0, y: Number(e.geometry.cp1.y) || 0, z: Number(e.geometry.cp1.z) || 0 },
        cp2: { x: Number(e.geometry.cp2.x) || 0, y: Number(e.geometry.cp2.y) || 0, z: Number(e.geometry.cp2.z) || 0 }
      };
    }
  }
  nextId = seq;
  return d;
}

let nextId = 1;
let tool = 'select'; // 'select' | 'path' | 'prop' | 'enemy' | 'paint'
let aerialLocked = false;
let selection = []; // array of { type: 'node'|'prop'|'enemy'|'edge', data, mesh }
let dragging = false;
let dragLastPos = null;
let dragUndoPushed = false;
let boxStart = null;
let painting = false;
let paintUndoPushed = false;
const paintedEdgeIds = new Set();

// Undo history stack
const undoStack = [];
function pushUndo() {
  undoStack.push(JSON.stringify(levelData));
  if (undoStack.length > 40) undoStack.shift();
  updateUndoBtn();
}
function updateUndoBtn() {
  const b = $('btnUndo');
  if (b) b.textContent = undoStack.length ? `↶ Undo (${undoStack.length})` : '↶ Undo';
}
function undo() {
  if (!undoStack.length) return setStatus('Nothing to undo.');
  levelData = JSON.parse(undoStack.pop());
  selection = [];
  rebuildAllVisuals();
  updateUndoBtn();
  setStatus('Undid last action.');
}
$('btnUndo').onclick = undo;

// Scene groups
const nodesGroup = new THREE.Group(); scene.add(nodesGroup);
const edgesGroup = new THREE.Group(); scene.add(edgesGroup);
const propsGroup = new THREE.Group(); scene.add(propsGroup);
const enemiesGroup = new THREE.Group(); scene.add(enemiesGroup);
const handlesGroup = new THREE.Group(); scene.add(handlesGroup);
const selRingsGroup = new THREE.Group(); scene.add(selRingsGroup);
const selRingGeo = new THREE.RingGeometry(1.5, 2.0, 24);
const selRingMat = new THREE.MeshBasicMaterial({ color: 0x7fe3c4, side: THREE.DoubleSide });
const handleSphereGeo = new THREE.SphereGeometry(1.1, 14, 10);
const handleSphereMat = new THREE.MeshStandardMaterial({ color: 0x38d8ff, emissive: 0x1888aa, emissiveIntensity: .45 });
const handleLineMat = new THREE.LineBasicMaterial({ color: 0x38d8ff });

const ENEMY_COLORS = {
  bully: 0xff9838, monster: 0xd636ff, ghoul: 0x8ad65a, doc: 0xe6e0c8, tentdoc: 0x8a1f2d,
  nurse: 0xff6688, infirmier: 0x4aa8b8, car: 0x6c7c8c, crate: 0x4b7458,
  barrier: 0xe8b840, clothesline: 0xd8d0c0, spider: 0x7a5c44, snake: 0x5c8a38,
  root: 0x6a4e32, stone: 0x8a9298, arch: 0x70685c
};

const ENEMY_ASSET_MAP = {
  bully: 'delinquent_teen',
  monster: 'monster_stalker',
  ghoul: 'monster_ghoul',
  doc: 'mad_doctor',
  tentdoc: 'mad_doctor_heavy',
  nurse: 'monster_nurse',
  infirmier: 'surgeon',
  crate: 'urban_trashcan',
  barrier: 'urban_jersey'
};

const NODE_COLORS = {
  start: 0x48e088,
  haven: 0xff4858,
  fork: 0xf0a830,
  join: 0x9b7cff,
  normal: 0x7fe3c4
};

const sharedNodeCylGeo = new THREE.CylinderGeometry(1.6, 1.6, .6, 16);
const sharedForkBarGeo = new THREE.BoxGeometry(.35, .25, 1.6);
const sharedJoinConeGeo = new THREE.ConeGeometry(1.0, 1.4, 3);
const sharedArrowGeo = new THREE.ConeGeometry(.75, 1.8, 3);
const sharedArrowMat = new THREE.MeshBasicMaterial({ color: 0xe8c470 });
const sharedEnemyRingGeo = new THREE.RingGeometry(.85, 1.15, 16);
const sharedPlaceholderGeo = new THREE.BoxGeometry(2, 2.5, 2);
sharedPlaceholderGeo.translate(0, 1.25, 0);
const sharedPlaceholderMat = new THREE.MeshStandardMaterial({ color: 0x7a8a94 });
const roadMatBi = new THREE.MeshStandardMaterial({ color: 0x3b444e, roughness: .9 });
const roadMatOneWay = new THREE.MeshStandardMaterial({ color: 0x5c4a3a, roughness: .9 });
const nodeMatCache = {};
const getNodeMat = role => {
  if (!nodeMatCache[role]) {
    const col = NODE_COLORS[role] || NODE_COLORS.normal;
    nodeMatCache[role] = new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: .35 });
  }
  return nodeMatCache[role];
};
const forkMarkMat = new THREE.MeshBasicMaterial({ color: 0xfff0c0 });
const joinMarkMat = new THREE.MeshBasicMaterial({ color: 0xeadcff });

function makeNodeMesh(n) {
  const role = n.role || 'normal';
  const g = new THREE.Group();
  const base = new THREE.Mesh(sharedNodeCylGeo, getNodeMat(role));
  base.position.y = .3;
  g.add(base);

  if (role === 'fork') {
    const stem = new THREE.Mesh(sharedForkBarGeo, forkMarkMat);
    stem.position.set(0, .75, .4);
    const armL = new THREE.Mesh(sharedForkBarGeo, forkMarkMat);
    armL.position.set(-.45, .75, -.45); armL.rotation.y = .55;
    const armR = new THREE.Mesh(sharedForkBarGeo, forkMarkMat);
    armR.position.set(.45, .75, -.45); armR.rotation.y = -.55;
    g.add(stem, armL, armR);
  } else if (role === 'join') {
    const funnel = new THREE.Mesh(sharedJoinConeGeo, joinMarkMat);
    funnel.rotation.x = -Math.PI / 2;
    funnel.position.set(0, .85, 0);
    g.add(funnel);
  }

  g.position.set(n.x, 0, n.z);
  g.userData = { edType: 'node', edData: n };
  g.traverse(o => { o.userData.edRoot = g; });
  return g;
}

function makePropMesh(p) {
  const g = cloneEdAsset(p.key);
  g.position.set(p.x, p.y || 0, p.z);
  g.rotation.y = (p.rotY || 0) * Math.PI / 180;
  g.scale.setScalar(p.scale || 1);
  g.userData = { edType: 'prop', edData: p };
  g.traverse(o => { o.userData.edRoot = g; });
  return g;
}

function makeEnemyMesh(e) {
  const g = new THREE.Group();
  const col = ENEMY_COLORS[e.kind] || 0xff4444;
  const ring = new THREE.Mesh(sharedEnemyRingGeo, new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = .12;
  g.add(ring);

  const assetKey = ENEMY_ASSET_MAP[e.kind];
  if (assetKey && ED_ASSETS[assetKey]) {
    g.add(cloneEdAsset(assetKey));
  } else if (e.kind === 'clothesline') {
    const postMat = new THREE.MeshStandardMaterial({ color: 0x5c4636 });
    const sheetMat = new THREE.MeshStandardMaterial({ color: 0xd8d0c0 });
    for (const sx of [-3.4, 3.4]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(.08, .1, 2.7, 6), postMat);
      p.position.set(sx, 1.35, 0); g.add(p);
    }
    const bar = new THREE.Mesh(new THREE.BoxGeometry(6.8, .75, .12), sheetMat);
    bar.position.set(0, 2.05, 0); g.add(bar);
  } else if (e.kind === 'car') {
    const carMat = new THREE.MeshStandardMaterial({ color: col });
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.1, .85, 4.2), carMat); body.position.y = .65;
    const cab = new THREE.Mesh(new THREE.BoxGeometry(1.85, .65, 2.2), carMat); cab.position.set(0, 1.35, -.2);
    g.add(body, cab);
  } else if (e.kind === 'arch') {
    const stMat = new THREE.MeshStandardMaterial({ color: col });
    for (const sx of [-3.2, 3.2]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(.7, 2.8, .7), stMat); p.position.set(sx, 1.4, 0); g.add(p);
    }
    const top = new THREE.Mesh(new THREE.BoxGeometry(7.2, .7, .8), stMat); top.position.set(0, 2.2, 0); g.add(top);
  } else {
    const body = new THREE.Mesh(new THREE.ConeGeometry(.75, 2.1, 8), new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: .25 }));
    body.position.y = 1.05;
    const cap = new THREE.Mesh(new THREE.SphereGeometry(.38, 8, 6), new THREE.MeshStandardMaterial({ color: 0xffffff }));
    cap.position.y = 2.15;
    g.add(body, cap);
  }
  g.position.set(e.x, e.y || 0, e.z);
  g.rotation.y = (e.rotY || 0) * Math.PI / 180;
  g.userData = { edType: 'enemy', edData: e };
  g.traverse(o => { o.userData.edRoot = g; });
  return g;
}

function getOutgoingEdges(nodeId) {
  return levelData.edges.filter(e => e.from === nodeId || (e.bi && e.to === nodeId));
}

function addEditorEdge(fromNode, toNode, biRequested) {
  if (!fromNode || !toNode || fromNode.id === toNode.id) return false;
  const dup = levelData.edges.some(e =>
    (e.from === fromNode.id && e.to === toNode.id) ||
    (e.from === toNode.id && e.to === fromNode.id)
  );
  if (dup) {
    setStatus(`Nodes #${fromNode.id} and #${toNode.id} are already connected.`, true);
    return false;
  }
  if (fromNode.role === 'haven') {
    setStatus(`Haven Node #${fromNode.id} is an end node and cannot have outgoing paths.`, true);
    return false;
  }
  let bi = !!biRequested;
  if (toNode.role === 'join') {
    // Incoming paths to a Join node must be one-way into the Join so they only merge
    bi = false;
  }
  if (fromNode.role === 'join') {
    if (getOutgoingEdges(fromNode.id).length >= 1) {
      setStatus(`Join Node #${fromNode.id} can only have 1 outgoing exit. Delete its existing exit first.`, true);
      return false;
    }
    bi = false;
  }
  if (bi && toNode.role === 'haven') bi = false;
  levelData.edges.push(makeDefaultEdge(fromNode.id, toNode.id, bi));
  return true;
}

// InstancedMesh prop rendering (keeps 3,000+ props under ~30 draw calls so zoom/pan stays 60fps)
const propInstMap = new Map(); // propData -> { idx, entries: [{ im, subMat }] }
const _instDummy = new THREE.Object3D();
const _instMat = new THREE.Matrix4();
const _identMat = new THREE.Matrix4();

function updatePropTransform(p) {
  const rec = propInstMap.get(p);
  if (!rec) return false;
  _instDummy.position.set(p.x, p.y || 0, p.z);
  _instDummy.rotation.set(0, (p.rotY || 0) * Math.PI / 180, 0);
  _instDummy.scale.setScalar(p.scale || 1);
  _instDummy.updateMatrix();
  for (const { im, subMat } of rec.entries) {
    _instMat.multiplyMatrices(_instDummy.matrix, subMat);
    im.setMatrixAt(rec.idx, _instMat);
    im.instanceMatrix.needsUpdate = true;
  }
  requestRender();
  return true;
}

function rebuildPropsVisuals() {
  while (propsGroup.children.length) propsGroup.remove(propsGroup.children[0]);
  propInstMap.clear();
  const byKey = {};
  for (const p of levelData.props) (byKey[p.key] = byKey[p.key] || []).push(p);
  for (const key in byKey) {
    const list = byKey[key];
    const src = ED_ASSETS[key];
    if (!src) {
      // Placeholder InstancedMesh while GLB is still loading
      const im = new THREE.InstancedMesh(sharedPlaceholderGeo, sharedPlaceholderMat, list.length);
      im.frustumCulled = false;
      im.userData = { edInstType: 'prop', propList: list };
      for (let i = 0; i < list.length; i++) {
        const p = list[i];
        _instDummy.position.set(p.x, p.y || 0, p.z);
        _instDummy.rotation.set(0, (p.rotY || 0) * Math.PI / 180, 0);
        _instDummy.scale.setScalar(p.scale || 1);
        _instDummy.updateMatrix();
        im.setMatrixAt(i, _instDummy.matrix);
        propInstMap.set(p, { idx: i, entries: [{ im, subMat: _identMat }] });
      }
      im.instanceMatrix.needsUpdate = true;
      propsGroup.add(im);
      continue;
    }
    let hasSkin = false;
    const subMeshes = [];
    src.updateMatrixWorld(true);
    src.traverse(o => { if (o.isSkinnedMesh) hasSkin = true; else if (o.isMesh) subMeshes.push(o); });
    if (!hasSkin && subMeshes.length) {
      const entries = [];
      for (const sm of subMeshes) {
        const im = new THREE.InstancedMesh(sm.geometry, sm.material, list.length);
        im.frustumCulled = false;
        const subMat = sm.matrixWorld.clone();
        im.userData = { edInstType: 'prop', propList: list, subMat };
        for (let i = 0; i < list.length; i++) {
          const p = list[i];
          _instDummy.position.set(p.x, p.y || 0, p.z);
          _instDummy.rotation.set(0, (p.rotY || 0) * Math.PI / 180, 0);
          _instDummy.scale.setScalar(p.scale || 1);
          _instDummy.updateMatrix();
          _instMat.multiplyMatrices(_instDummy.matrix, subMat);
          im.setMatrixAt(i, _instMat);
        }
        im.instanceMatrix.needsUpdate = true;
        propsGroup.add(im);
        entries.push({ im, subMat });
      }
      for (let i = 0; i < list.length; i++) propInstMap.set(list[i], { idx: i, entries });
    } else {
      for (const p of list) propsGroup.add(makePropMesh(p));
    }
  }
  requestRender();
}

const modStripeGeo = new THREE.BoxGeometry(.35, .18, 1);
const modStripeMat = new THREE.MeshBasicMaterial({ color: 0xe8a850 });

function rebuildAllVisuals() {
  for (const m of edgesGroup.children) {
    if (m.userData && m.userData.disposeGeo && m.geometry) m.geometry.dispose();
  }
  for (const grp of [nodesGroup, edgesGroup, enemiesGroup]) {
    while (grp.children.length) grp.remove(grp.children[0]);
  }
  const nodeById = {};
  for (const n of levelData.nodes) {
    nodeById[n.id] = n;
    nodesGroup.add(makeNodeMesh(n));
  }
  const nodeStats = {};
  const recordEdgeNode = (nid, e, roadW, roadMat) => {
    const st = (nodeStats[nid] = nodeStats[nid] || { count: 0, maxRoadW: 0, roadMat });
    st.count++;
    if (roadW > st.maxRoadW) { st.maxRoadW = roadW; st.roadMat = roadMat; }
  };

  for (const e of levelData.edges) {
    const a = nodeById[e.from], b = nodeById[e.to];
    if (!a || !b) continue;
    const geo = typeof sampleEdgeGeometry === 'function' ? sampleEdgeGeometry(e, a, b, 24) : null;
    const spList = geo ? geo.samples : [
      { pos: new THREE.Vector3(a.x, a.y || 0, a.z), yaw: Math.atan2(-(b.x - a.x), -(b.z - a.z)), s: 0 },
      { pos: new THREE.Vector3(b.x, b.y || 0, b.z), yaw: Math.atan2(-(b.x - a.x), -(b.z - a.z)), s: Math.max(4, Math.hypot(b.x - a.x, b.z - a.z)) }
    ];
    const len = geo ? geo.len : spList[1].s;
    if (len < .5) continue;
    const lanes = e.lanes || 3;
    const roadW = (typeof LANE_ROAD_WIDTH !== 'undefined' && LANE_ROAD_WIDTH[lanes]) || 5.8;
    const effBiome = e.biome || levelData.biome || 'alley';
    const bMats = typeof getBiomeSurfaceMaterials === 'function' ? getBiomeSurfaceMaterials(effBiome) : null;
    const roadMat = (e.texture && typeof getRoadTextureMaterial === 'function' && getRoadTextureMaterial(e.texture))
      || (bMats ? bMats.trail : (e.bi ? roadMatBi : roadMatOneWay));
    recordEdgeNode(a.id, e, roadW, roadMat);
    recordEdgeNode(b.id, e, roadW, roadMat);

    const roadGeo = typeof buildRibbonGeometry === 'function'
      ? buildRibbonGeometry(spList, roadW, .06)
      : new THREE.BoxGeometry(roadW, .12, len);
    const road = new THREE.Mesh(roadGeo, roadMat);
    if (typeof buildRibbonGeometry !== 'function') {
      road.position.set((a.x + b.x) / 2, .06, (a.z + b.z) / 2);
      road.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
    }
    road.userData = { edType: 'edge', edData: e, disposeGeo: true };
    edgesGroup.add(road);

    const hasMods = e.mods && (e.mods.cracks || e.mods.spiral || e.mods.invertLR || e.mods.invertUD);
    if (hasMods && typeof buildRibbonGeometry === 'function') {
      const stripe = new THREE.Mesh(buildRibbonGeometry(spList, .4, .14), modStripeMat);
      stripe.userData = { disposeGeo: true };
      edgesGroup.add(stripe);
    }

    // Directional arrows for one-way edges (follow curved tangent)
    if (!e.bi) {
      const steps = Math.max(1, Math.min(4, Math.floor(len / 36)));
      for (let i = 1; i <= steps; i++) {
        const spIdx = Math.min(spList.length - 1, Math.max(0, Math.round((i / (steps + 1)) * (spList.length - 1))));
        const sp = spList[spIdx];
        const arrowYaw = Math.atan2(-Math.sin(sp.yaw), -Math.cos(sp.yaw));
        const arrow = new THREE.Mesh(sharedArrowGeo, sharedArrowMat);
        arrow.position.set(sp.pos.x, (sp.pos.y || 0) + .22, sp.pos.z);
        arrow.rotation.x = Math.PI / 2;
        arrow.rotation.z = -arrowYaw;
        edgesGroup.add(arrow);
      }
    }
  }

  // Round junction corner caps at vertices connecting >= 2 edges (eliminates corner gaps on turns/forks)
  for (const n of levelData.nodes) {
    const st = nodeStats[n.id];
    if (!st || st.count < 2) continue;
    const capGeo = new THREE.CircleGeometry(st.maxRoadW * .5, 24);
    const cap = new THREE.Mesh(capGeo, st.roadMat);
    cap.rotation.x = -Math.PI / 2;
    cap.position.set(n.x, (n.y || 0) + .058, n.z);
    cap.userData = { disposeGeo: true };
    edgesGroup.add(cap);
  }

  rebuildPropsVisuals();
  for (const en of levelData.enemies) enemiesGroup.add(makeEnemyMesh(en));
  updateSelectionRing();
  requestRender();
}

function getEdgeMidpoint(e) {
  const a = levelData.nodes.find(n => n.id === e.from);
  const b = levelData.nodes.find(n => n.id === e.to);
  if (!a || !b) return { x: 0, z: 0 };
  if (typeof sampleEdgeGeometry === 'function') {
    const sp = sampleEdgeGeometry(e, a, b, 12).samples;
    const mid = sp[Math.floor(sp.length / 2)];
    return { x: mid.pos.x, z: mid.pos.z };
  }
  return { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
}

function rebuildCurveHandles() {
  for (const c of handlesGroup.children) {
    if (c.userData && c.userData.disposeGeo && c.geometry) c.geometry.dispose();
  }
  while (handlesGroup.children.length) handlesGroup.remove(handlesGroup.children[0]);
  if (selection.length !== 1) return;
  const s0 = selection[0];
  let e = null;
  if (s0.type === 'edge' && s0.data.geometry && s0.data.geometry.kind === 'bezier') e = s0.data;
  else if (s0.type === 'handle' && s0.data.edge) e = s0.data.edge;
  if (!e || !e.geometry || !e.geometry.cp1 || !e.geometry.cp2) return;
  const a = levelData.nodes.find(n => n.id === e.from);
  const b = levelData.nodes.find(n => n.id === e.to);
  if (!a || !b) return;

  const pairs = [
    ['cp1', a, e.geometry.cp1],
    ['cp2', b, e.geometry.cp2]
  ];
  for (const [which, anchor, pt] of pairs) {
    const sph = new THREE.Mesh(handleSphereGeo, handleSphereMat);
    sph.position.set(pt.x, (pt.y || 0) + 1.0, pt.z);
    sph.userData = { edType: 'handle', edData: { edge: e, which, pt } };
    handlesGroup.add(sph);

    const lineGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(anchor.x, (anchor.y || 0) + .6, anchor.z),
      new THREE.Vector3(pt.x, (pt.y || 0) + 1.0, pt.z)
    ]);
    const line = new THREE.Line(lineGeo, handleLineMat);
    line.userData = { disposeGeo: true };
    handlesGroup.add(line);
  }
}

function updateSelectionRing() {
  while (selRingsGroup.children.length) selRingsGroup.remove(selRingsGroup.children[0]);
  rebuildCurveHandles();
  requestRender();
  if (!selection.length) {
    $('inspSec').style.display = 'none';
    return;
  }
  for (const it of selection) {
    const r = new THREE.Mesh(selRingGeo, selRingMat);
    r.rotation.x = -Math.PI / 2;
    const pos = it.type === 'edge' ? getEdgeMidpoint(it.data) : it.type === 'handle' ? it.data.pt : it.data;
    r.position.set(pos.x, .18, pos.z);
    selRingsGroup.add(r);
  }
  $('inspSec').style.display = '';
  if (selection.length > 1) {
    $('inspTitle').textContent = `${selection.length} items selected`;
    $('inX').value = ''; $('inY').value = ''; $('inZ').value = '';
    $('inspPosRow').style.display = '';
    $('inspRotRow').style.display = 'none';
    $('inspNodeRow').style.display = 'none';
    $('inspEdgeRow').style.display = 'none';
    return;
  }
  const s0 = selection[0], d = s0.data;
  if (s0.type === 'handle') {
    $('inspTitle').textContent = `Curve Handle (${d.which.toUpperCase()} of Edge #${d.edge.id})`;
    $('inspPosRow').style.display = '';
    $('inspRotRow').style.display = 'none';
    $('inspNodeRow').style.display = 'none';
    $('inspEdgeRow').style.display = 'none';
    $('inX').value = d.pt.x.toFixed(1);
    $('inY').value = (d.pt.y || 0).toFixed(1);
    $('inZ').value = d.pt.z.toFixed(1);
    return;
  }
  if (s0.type === 'edge') {
    $('inspTitle').textContent = `Road Edge #${d.id} (#${d.from} → #${d.to})`;
    $('inspPosRow').style.display = 'none';
    $('inspRotRow').style.display = 'none';
    $('inspNodeRow').style.display = 'none';
    $('inspEdgeRow').style.display = '';
    $('edBiome').value = d.biome || '';
    $('edTex').value = d.texture || '';
    $('edLanes').value = String(d.lanes || 3);
    $('edBi').checked = !!d.bi;
    const isBez = !!(d.geometry && d.geometry.kind === 'bezier');
    if ($('edCurve')) $('edCurve').value = isBez ? 'bezier' : 'straight';
    if ($('btnResetCurve')) $('btnResetCurve').style.display = isBez ? '' : 'none';
    const m = d.mods || {};
    $('edModCracks').checked = !!m.cracks;
    $('edModSpiral').checked = !!m.spiral;
    $('edModInvLR').checked = !!m.invertLR;
    $('edModInvUD').checked = !!m.invertUD;
    return;
  }
  $('inspPosRow').style.display = '';
  $('inspEdgeRow').style.display = 'none';
  const propCount = s0.type === 'prop' ? levelData.props.filter(p => p.key === d.key).length : 0;
  $('inspTitle').textContent = s0.type === 'node'
    ? `Path Node #${d.id} (${d.role})`
    : s0.type === 'prop' ? `Prop: ${d.key} (${propCount} shared clone${propCount > 1 ? 's' : ''})` : `Enemy: ${d.kind}`;
  $('inX').value = d.x.toFixed(1);
  $('inY').value = (d.y || 0).toFixed(1);
  $('inZ').value = d.z.toFixed(1);
  $('inspRotRow').style.display = s0.type === 'node' ? 'none' : '';
  $('inspNodeRow').style.display = s0.type === 'node' ? '' : 'none';
  if (s0.type !== 'node') {
    $('inRot').value = Math.round(d.rotY || 0);
    $('inScale').value = (d.scale || 1).toFixed(1);
  }
}

function isSelected(item) {
  return selection.some(s => {
    if (s.type !== item.type) return false;
    if (s.type === 'handle') return s.data.edge === item.data.edge && s.data.which === item.data.which;
    return s.data === item.data;
  });
}
function rebindSelectionMeshes() {
  for (const s of selection) {
    if (s.type === 'handle') {
      s.mesh = handlesGroup.children.find(c =>
        c.userData.edType === 'handle' &&
        c.userData.edData.edge === s.data.edge &&
        c.userData.edData.which === s.data.which
      ) || null;
    } else {
      s.mesh = findMeshFor(s.type, s.data);
    }
  }
}

function findMeshFor(type, data) {
  const grp = type === 'node' ? nodesGroup : type === 'edge' ? edgesGroup : type === 'prop' ? propsGroup : enemiesGroup;
  return grp.children.find(c => c.userData.edData === data) || null;
}

// Raycasting & Pointer interaction
const raycaster = new THREE.Raycaster();
const mouse = new THREE.Vector2();

function getMouseNDC(ev) {
  const r = canvas.getBoundingClientRect();
  mouse.x = ((ev.clientX - r.left) / r.width) * 2 - 1;
  mouse.y = -((ev.clientY - r.top) / r.height) * 2 + 1;
}

function getGroundHit(ev, snapStep) {
  getMouseNDC(ev);
  raycaster.setFromCamera(mouse, camera);
  const hits = raycaster.intersectObject(groundPlane);
  if (!hits.length) return null;
  const p = hits[0].point.clone();
  if ($('optSnap').checked && snapStep) {
    p.x = Math.round(p.x / snapStep) * snapStep;
    p.z = Math.round(p.z / snapStep) * snapStep;
  }
  return p;
}

function pickEdgeOnly(ev) {
  getMouseNDC(ev);
  raycaster.setFromCamera(mouse, camera);
  const hits = raycaster.intersectObjects(edgesGroup.children, false);
  for (const h of hits) {
    if (h.object.userData && h.object.userData.edType === 'edge') {
      return { type: 'edge', data: h.object.userData.edData, mesh: h.object };
    }
  }
  return null;
}

function pickEditable(ev) {
  getMouseNDC(ev);
  raycaster.setFromCamera(mouse, camera);
  const targets = [...handlesGroup.children, ...nodesGroup.children, ...enemiesGroup.children, ...propsGroup.children, ...edgesGroup.children];
  const hits = raycaster.intersectObjects(targets, true);
  if (!hits.length) return null;
  for (const h0 of hits) {
    let obj = h0.object;
    if (obj.userData.edInstType === 'prop' && h0.instanceId != null) {
      const data = obj.userData.propList[h0.instanceId];
      return data ? { type: 'prop', data, mesh: null } : null;
    }
    if (obj.userData.edRoot) obj = obj.userData.edRoot;
    if (obj.userData.edType) return { type: obj.userData.edType, data: obj.userData.edData, mesh: obj };
  }
  return null;
}

canvas.addEventListener('pointerdown', ev => {
  if (ev.button !== 0) return;
  if (tool === 'select') {
    const hit = pickEditable(ev);
    if (hit) {
      if (ev.shiftKey) {
        if (isSelected(hit)) selection = selection.filter(s => !(s.type === hit.type && s.data === hit.data));
        else selection.push(hit);
      } else if (!isSelected(hit)) {
        selection = [hit];
      }
      if (hit.type !== 'edge') {
        dragging = true;
        dragUndoPushed = false;
        dragLastPos = getGroundHit(ev, 1);
      }
      controls.enabled = false;
      updateSelectionRing();
    } else if (ev.shiftKey) {
      // Shift+Drag marquee box selection
      const r = canvas.getBoundingClientRect();
      boxStart = { x: ev.clientX - r.left, y: ev.clientY - r.top };
      controls.enabled = false;
      const sb = $('selBox');
      sb.style.left = boxStart.x + 'px'; sb.style.top = boxStart.y + 'px';
      sb.style.width = '0px'; sb.style.height = '0px'; sb.style.display = 'block';
    } else {
      selection = [];
      updateSelectionRing();
    }
    return;
  }
  if (tool === 'path') {
    const hitNode = pickEditable(ev);
    const prevNode = (selection.length === 1 && selection[0].type === 'node') ? selection[0].data : null;
    if (hitNode && hitNode.type === 'node') {
      if (prevNode && prevNode.id !== hitNode.data.id) {
        pushUndo();
        if (addEditorEdge(prevNode, hitNode.data, $('optBi').checked)) {
          setStatus(`Connected Node #${prevNode.id} → #${hitNode.data.id}`);
        } else {
          undoStack.pop(); updateUndoBtn();
        }
      }
      selection = [hitNode];
      rebuildAllVisuals();
      rebindSelectionMeshes();
      updateSelectionRing();
      return;
    }
    const p = getGroundHit(ev, 12);
    if (!p) return;
    pushUndo();
    const selRole = $('nodeRoleSel') ? $('nodeRoleSel').value : 'normal';
    const role = levelData.nodes.length === 0 ? 'start' : selRole;
    if (role === 'start') {
      for (const n of levelData.nodes) if (n.role === 'start') n.role = 'normal';
    } else if (role === 'haven') {
      for (const n of levelData.nodes) if (n.role === 'haven') n.role = 'normal';
    }
    const node = { id: nextId++, x: p.x, z: p.z, role };
    levelData.nodes.push(node);
    if (prevNode) {
      if (!addEditorEdge(prevNode, node, $('optBi').checked)) {
        // Node was created, just not connected if prevNode was a full join/haven
      }
    }
    rebuildAllVisuals();
    selection = [{ type: 'node', data: node, mesh: findMeshFor('node', node) }];
    updateSelectionRing();
    setStatus(`Added ${role.toUpperCase()} Node #${node.id} at (${node.x}, ${node.z})`);
    return;
  }
  if (tool === 'prop') {
    const p = getGroundHit(ev, 2);
    if (!p) return;
    pushUndo();
    const key = $('propSel').value;
    const prop = { id: nextId++, key, x: p.x, y: 0, z: p.z, rotY: 0, scale: 1 };
    levelData.props.push(prop);
    rebuildPropsVisuals();
    selection = [{ type: 'prop', data: prop, mesh: findMeshFor('prop', prop) }];
    updateSelectionRing();
    const cnt = levelData.props.filter(x => x.key === key).length;
    setStatus(`Placed shared clone #${cnt} of "${key}" at (${prop.x}, ${prop.z})`);
    return;
  }
  if (tool === 'enemy') {
    const p = getGroundHit(ev, 2);
    if (!p) return;
    pushUndo();
    const kind = $('enemySel').value;
    const en = { id: nextId++, kind, x: p.x, y: 0, z: p.z, rotY: 0 };
    levelData.enemies.push(en);
    const mesh = makeEnemyMesh(en);
    enemiesGroup.add(mesh);
    selection = [{ type: 'enemy', data: en, mesh }];
    updateSelectionRing();
    requestRender();
    const warn = warnTallObstaclesOn1Lane();
    if (!warn) setStatus(`Placed enemy "${kind}" at (${en.x}, ${en.z})`);
    return;
  }
  if (tool === 'paint') {
    painting = true;
    paintUndoPushed = false;
    paintedEdgeIds.clear();
    controls.enabled = false;
    paintEdgeAtPointer(ev);
  }
});

function paintEdgeAtPointer(ev) {
  const hit = pickEdgeOnly(ev);
  if (!hit || paintedEdgeIds.has(hit.data.id)) return;
  if (!paintUndoPushed) { pushUndo(); paintUndoPushed = true; }
  paintedEdgeIds.add(hit.data.id);
  const e = hit.data;
  const applied = [];
  if ($('paintChBiome').checked) {
    e.biome = $('paintBiome').value || null;
    applied.push('biome=' + (e.biome || 'default'));
  }
  if ($('paintChTex').checked) {
    e.texture = $('paintTex').value || null;
    applied.push('tex=' + (e.texture || 'default'));
  }
  if ($('paintChLanes').checked) {
    e.lanes = Number($('paintLanes').value) || 3;
    applied.push(e.lanes + 'L');
  }
  if ($('paintChMods').checked) {
    e.mods = {
      cracks: $('paintModCracks').checked,
      spiral: $('paintModSpiral').checked,
      invertLR: $('paintModInvLR').checked,
      invertUD: $('paintModInvUD').checked
    };
    applied.push('mods');
  }
  rebuildAllVisuals();
  rebindSelectionMeshes();
  const warn = warnTallObstaclesOn1Lane();
  if (!warn) setStatus(`Painted Edge #${e.id} (${applied.join(', ') || 'no channels checked'})`);
}

canvas.addEventListener('pointermove', ev => {
  if (painting) { paintEdgeAtPointer(ev); return; }
  if (boxStart) {
    const r = canvas.getBoundingClientRect();
    const cx = ev.clientX - r.left, cy = ev.clientY - r.top;
    const sb = $('selBox');
    sb.style.left = Math.min(boxStart.x, cx) + 'px';
    sb.style.top = Math.min(boxStart.y, cy) + 'px';
    sb.style.width = Math.abs(cx - boxStart.x) + 'px';
    sb.style.height = Math.abs(cy - boxStart.y) + 'px';
    return;
  }
  if (!dragging || !selection.length) return;
  const step = selection.some(s => s.type === 'node') ? 6 : 1;
  const p = getGroundHit(ev, step);
  if (!p || !dragLastPos) return;
  const dx = p.x - dragLastPos.x, dz = p.z - dragLastPos.z;
  if (Math.abs(dx) < .001 && Math.abs(dz) < .001) return;
  if (!dragUndoPushed) { pushUndo(); dragUndoPushed = true; }
  dragLastPos.copy(p);
  let hasNodeOrHandle = false;
  for (const s of selection) {
    if (s.type === 'handle') {
      s.data.pt.x += dx; s.data.pt.z += dz;
      hasNodeOrHandle = true;
    } else if (s.type === 'node') {
      s.data.x += dx; s.data.z += dz;
      for (const e of levelData.edges) {
        if (e.geometry && e.geometry.kind === 'bezier') {
          if (e.from === s.data.id && e.geometry.cp1) { e.geometry.cp1.x += dx; e.geometry.cp1.z += dz; }
          if (e.to === s.data.id && e.geometry.cp2) { e.geometry.cp2.x += dx; e.geometry.cp2.z += dz; }
        }
      }
      hasNodeOrHandle = true;
    } else {
      s.data.x += dx; s.data.z += dz;
      if (s.type === 'prop' && updatePropTransform(s.data)) { /* updated in InstancedMesh */ }
      else if (s.mesh) { s.mesh.position.set(s.data.x, s.data.y || 0, s.data.z); requestRender(); }
    }
  }
  if (hasNodeOrHandle) { rebuildAllVisuals(); rebindSelectionMeshes(); }
  updateSelectionRing();
});

addEventListener('pointerup', ev => {
  if (boxStart) {
    const r = canvas.getBoundingClientRect();
    const cx = ev.clientX - r.left, cy = ev.clientY - r.top;
    const minX = Math.min(boxStart.x, cx), maxX = Math.max(boxStart.x, cx);
    const minY = Math.min(boxStart.y, cy), maxY = Math.max(boxStart.y, cy);
    $('selBox').style.display = 'none';
    boxStart = null;
    controls.enabled = true;
    const v = new THREE.Vector3();
    const nextSel = [];
    const testList = (list, type) => {
      for (const d of list) {
        v.set(d.x, d.y || 0, d.z).project(camera);
        if (v.z > 1) continue;
        const sx = (v.x * .5 + .5) * r.width;
        const sy = (-v.y * .5 + .5) * r.height;
        if (sx >= minX && sx <= maxX && sy >= minY && sy <= maxY) {
          nextSel.push({ type, data: d, mesh: type === 'prop' ? findMeshFor('prop', d) : findMeshFor(type, d) });
        }
      }
    };
    testList(levelData.nodes, 'node');
    testList(levelData.props, 'prop');
    testList(levelData.enemies, 'enemy');
    selection = nextSel;
    updateSelectionRing();
    setStatus(`Selected ${selection.length} item(s).`);
    return;
  }
  if (dragging || painting) {
    dragging = false;
    painting = false;
    paintUndoPushed = false;
    paintedEdgeIds.clear();
    dragLastPos = null;
    controls.enabled = true;
  }
});

// Tool switching
function setTool(t) {
  tool = t;
  document.querySelectorAll('.toolBtn').forEach(b => b.classList.toggle('active', b.dataset.tool === t));
  $('pathOpts').style.display = t === 'path' ? '' : 'none';
  $('propOpts').style.display = t === 'prop' ? '' : 'none';
  $('enemyOpts').style.display = t === 'enemy' ? '' : 'none';
  $('paintOpts').style.display = t === 'paint' ? '' : 'none';
  controls.mouseButtons.LEFT = (t === 'select' && !aerialLocked) ? THREE.MOUSE.ROTATE : null;
}
document.querySelectorAll('.toolBtn').forEach(b => b.onclick = () => setTool(b.dataset.tool));

// Aerial Top-Down Lock
function toggleAerial() {
  aerialLocked = !aerialLocked;
  $('btnAerial').classList.toggle('active', aerialLocked);
  $('btnAerial').textContent = aerialLocked ? 'Unlock Aerial View (3D Orbit)' : 'Lock Aerial View (Top-Down)';
  if (aerialLocked) {
    const tgt = controls.target.clone();
    camera.position.set(tgt.x, 120, tgt.z + .01);
    controls.minPolarAngle = 0;
    controls.maxPolarAngle = .01;
    controls.minDistance = 12;
    controls.maxDistance = 1600;
    controls.enableRotate = false;
    controls.mouseButtons.LEFT = null;
    controls.update();
    requestRender();
    setStatus('Aerial Top-Down View LOCKED (Right-drag to pan, Wheel to zoom).');
  } else {
    controls.minPolarAngle = 0;
    controls.maxPolarAngle = Math.PI * .49;
    controls.minDistance = 8;
    controls.maxDistance = 1400;
    controls.enableRotate = true;
    controls.mouseButtons.LEFT = tool === 'select' ? THREE.MOUSE.ROTATE : null;
    const tgt = controls.target.clone();
    camera.position.set(tgt.x, 55, tgt.z + 55);
    controls.update();
    requestRender();
    setStatus('Free 3D Orbit View unlocked.');
  }
}
$('btnAerial').onclick = toggleAerial;
$('btnResetCam').onclick = () => {
  controls.target.set(0, 0, -24);
  camera.position.set(0, aerialLocked ? 120 : 65, aerialLocked ? -23.99 : 40);
  controls.update();
};

// Inspector edits
function applyInspector() {
  if (selection.length !== 1) return;
  pushUndo();
  const s0 = selection[0], d = s0.data;
  if (s0.type === 'handle') {
    d.pt.x = Number($('inX').value) || 0;
    d.pt.y = Number($('inY').value) || 0;
    d.pt.z = Number($('inZ').value) || 0;
    rebuildAllVisuals();
    rebindSelectionMeshes();
    updateSelectionRing();
    return;
  }
  d.x = Number($('inX').value) || 0;
  d.z = Number($('inZ').value) || 0;
  if (s0.type !== 'node') {
    d.y = Number($('inY').value) || 0;
    d.rotY = Number($('inRot').value) || 0;
    d.scale = Math.max(.2, Math.min(5, Number($('inScale').value) || 1));
  }
  if (s0.type === 'node') {
    rebuildAllVisuals();
    rebindSelectionMeshes();
  } else if (s0.type === 'prop' && updatePropTransform(d)) {
    // updated in InstancedMesh
  } else if (s0.mesh) {
    s0.mesh.position.set(d.x, d.y || 0, d.z);
    s0.mesh.rotation.y = (d.rotY || 0) * Math.PI / 180;
    if (s0.type === 'prop') s0.mesh.scale.setScalar(d.scale || 1);
    requestRender();
  }
  updateSelectionRing();
}
for (const id of ['inX', 'inY', 'inZ', 'inRot', 'inScale']) $(id).onchange = applyInspector;

function rotateSelected(deg) {
  const rotTargets = selection.filter(s => s.type !== 'node');
  if (!rotTargets.length) return;
  pushUndo();
  for (const s of rotTargets) {
    s.data.rotY = ((s.data.rotY || 0) + deg + 360) % 360;
    if (s.type === 'prop' && updatePropTransform(s.data)) continue;
    if (s.mesh) { s.mesh.rotation.y = s.data.rotY * Math.PI / 180; requestRender(); }
  }
  updateSelectionRing();
}
$('btnRotL').onclick = () => rotateSelected(-45);
$('btnRotR').onclick = () => rotateSelected(45);

function setSelectedNodeRole(role) {
  if (selection.length !== 1 || selection[0].type !== 'node') return;
  pushUndo();
  const n = selection[0].data;
  if (role === 'start' || role === 'haven') {
    for (const o of levelData.nodes) if (o.role === role) o.role = 'normal';
  }
  n.role = role;
  if (role === 'join') {
    // Convert bidirectional incoming edges into one-way incoming edges so the join keeps a single exit
    const directOut = levelData.edges.filter(e => e.from === n.id);
    for (const e of levelData.edges) {
      if (e.bi && e.to === n.id) {
        e.bi = false;
      } else if (e.bi && e.from === n.id && directOut.length > 1) {
        // Leave for user warning below
      }
    }
    const outs = getOutgoingEdges(n.id);
    if (outs.length > 1) {
      setStatus(`Node #${n.id} set to JOIN, but it currently has ${outs.length} exits — delete extra exits so only 1 remains.`, true);
    } else {
      if (outs.length === 1) outs[0].bi = false;
      setStatus(`Node #${n.id} set to JOIN (paths merge into single exit).`);
    }
  } else if (role === 'fork') {
    setStatus(`Node #${n.id} set to FORK (path can split from here).`);
  } else {
    setStatus(`Node #${n.id} set to ${role.toUpperCase()}.`);
  }
  rebuildAllVisuals();
  rebindSelectionMeshes();
  updateSelectionRing();
}
$('btnSetNormal').onclick = () => setSelectedNodeRole('normal');
$('btnSetFork').onclick = () => setSelectedNodeRole('fork');
$('btnSetJoin').onclick = () => setSelectedNodeRole('join');
$('btnSetStart').onclick = () => setSelectedNodeRole('start');
$('btnSetHaven').onclick = () => setSelectedNodeRole('haven');

function applyEdgeInspector() {
  if (selection.length !== 1 || selection[0].type !== 'edge') return;
  pushUndo();
  const e = selection[0].data;
  e.biome = $('edBiome').value || null;
  e.texture = $('edTex').value || null;
  e.lanes = Number($('edLanes').value) || 3;
  e.bi = $('edBi').checked;
  e.mods = {
    cracks: $('edModCracks').checked,
    spiral: $('edModSpiral').checked,
    invertLR: $('edModInvLR').checked,
    invertUD: $('edModInvUD').checked
  };
  if ($('edCurve')) {
    const curveMode = $('edCurve').value;
    if (curveMode === 'bezier') {
      if (!e.geometry || e.geometry.kind !== 'bezier' || !e.geometry.cp1 || !e.geometry.cp2) {
        const a = levelData.nodes.find(n => n.id === e.from);
        const b = levelData.nodes.find(n => n.id === e.to);
        if (a && b && typeof makeDefaultBezierHandles === 'function') {
          e.geometry = { kind: 'bezier', ...makeDefaultBezierHandles(a, b) };
        }
      }
    } else {
      e.geometry = { kind: 'straight' };
    }
  }
  rebuildAllVisuals();
  rebindSelectionMeshes();
  updateSelectionRing();
  warnTallObstaclesOn1Lane();
}
for (const id of ['edBiome', 'edTex', 'edLanes', 'edBi', 'edCurve', 'edModCracks', 'edModSpiral', 'edModInvLR', 'edModInvUD']) {
  if ($(id)) $(id).onchange = applyEdgeInspector;
}
if ($('btnResetCurve')) {
  $('btnResetCurve').onclick = () => {
    if (selection.length !== 1 || selection[0].type !== 'edge') return;
    const e = selection[0].data;
    const a = levelData.nodes.find(n => n.id === e.from);
    const b = levelData.nodes.find(n => n.id === e.to);
    if (!a || !b || typeof makeDefaultBezierHandles !== 'function') return;
    pushUndo();
    e.geometry = { kind: 'bezier', ...makeDefaultBezierHandles(a, b) };
    rebuildAllVisuals();
    rebindSelectionMeshes();
    updateSelectionRing();
  };
}

function warnTallObstaclesOn1Lane() {
  if (typeof TALL_1LANE_OBSTACLES === 'undefined' || !levelData.edges.length || !levelData.enemies.length) return false;
  const nodeById = {};
  for (const n of levelData.nodes) nodeById[n.id] = n;
  const sampledByEdge = new Map();
  for (const e of levelData.edges) {
    const a = nodeById[e.from], b = nodeById[e.to];
    if (!a || !b) continue;
    sampledByEdge.set(e, typeof sampleEdgeGeometry === 'function' ? sampleEdgeGeometry(e, a, b, 16).samples : [{ pos: a }, { pos: b }]);
  }
  const badKinds = new Set();
  let count = 0;
  for (const en of levelData.enemies) {
    if (!TALL_1LANE_OBSTACLES.has(en.kind)) continue;
    let bestEdge = null, bestD = 1e9;
    for (const [e, sp] of sampledByEdge.entries()) {
      for (let k = 0; k < sp.length - 1; k++) {
        const p0 = sp[k].pos, p1 = sp[k + 1].pos;
        const dx = p1.x - p0.x, dz = p1.z - p0.z, len = Math.hypot(dx, dz);
        if (len < 1e-4) continue;
        const ux = dx / len, uz = dz / len;
        const rx = en.x - p0.x, rz = en.z - p0.z;
        const proj = Math.max(0, Math.min(len, rx * ux + rz * uz));
        const d = Math.hypot(rx - ux * proj, rz - uz * proj);
        if (d < bestD) { bestD = d; bestEdge = e; }
      }
    }
    if (bestEdge && bestEdge.lanes === 1 && bestD < 8) {
      count++;
      badKinds.add(en.kind);
    }
  }
  if (count > 0) {
    setStatus(`Warning: ${count} tall obstacle(s) (${[...badKinds].join(', ')}) on 1-lane edge(s) cannot be jumped or dodged.`, true);
    return true;
  }
  return false;
}

function deleteSelected() {
  if (!selection.length) return;
  pushUndo();
  const nodeIds = new Set(selection.filter(s => s.type === 'node').map(s => s.data.id));
  const edgeIds = new Set(selection.filter(s => s.type === 'edge').map(s => s.data.id));
  const propIds = new Set(selection.filter(s => s.type === 'prop').map(s => s.data.id));
  const enemyIds = new Set(selection.filter(s => s.type === 'enemy').map(s => s.data.id));
  if (nodeIds.size) {
    levelData.nodes = levelData.nodes.filter(n => !nodeIds.has(n.id));
    levelData.edges = levelData.edges.filter(e => !nodeIds.has(e.from) && !nodeIds.has(e.to));
  }
  if (edgeIds.size) levelData.edges = levelData.edges.filter(e => !edgeIds.has(e.id));
  if (propIds.size) levelData.props = levelData.props.filter(p => !propIds.has(p.id));
  if (enemyIds.size) levelData.enemies = levelData.enemies.filter(e => !enemyIds.has(e.id));
  const n = selection.length;
  selection = [];
  rebuildAllVisuals();
  setStatus(`Deleted ${n} selected item(s).`);
}
$('btnDelSel').onclick = deleteSelected;

addEventListener('keydown', e => {
  if (['INPUT', 'SELECT', 'TEXTAREA'].includes(document.activeElement.tagName)) return;
  const k = e.key.toLowerCase();
  if ((e.ctrlKey || e.metaKey) && k === 'z') { e.preventDefault(); undo(); return; }
  if (k === '1') setTool('select');
  else if (k === '2') setTool('path');
  else if (k === '3') setTool('prop');
  else if (k === '4') setTool('enemy');
  else if (k === '5') setTool('paint');
  else if (k === 'a') toggleAerial();
  else if (k === 'q') rotateSelected(-45);
  else if (k === 'e') rotateSelected(45);
  else if (k === 'delete' || k === 'backspace') deleteSelected();
});

// Upload new .glb asset
$('btnUploadAsset').onclick = async () => {
  const file = $('newAssetFile').files[0];
  const key = $('newAssetKey').value.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '');
  if (!file || !key) return setStatus('Provide an asset key and choose a .glb file.', true);
  const h = Number($('newAssetH').value) || 4;
  const w = Number($('newAssetW').value) || 4;
  setStatus(`Uploading asset "${key}"...`);
  const res = await fetch(`/api/assets/upload?key=${encodeURIComponent(key)}&h=${h}&w=${w}`, {
    method: 'POST', headers: { 'Content-Type': 'application/octet-stream' }, body: file
  });
  const data = await res.json();
  if (!res.ok) return setStatus(data.error || 'Asset upload failed.', true);
  ASSET_DEFS[key] = data.def;
  loadOneAsset(key, data.def, () => {
    populateAssetSelect();
    $('propSel').value = key;
    setStatus(`Uploaded & loaded new asset "${key}"!`);
  });
};

function populateEdgeBiomeSelects() {
  const biomes = typeof ATOMIC_BIOMES !== 'undefined' ? ATOMIC_BIOMES : ['alley', 'street', 'ward', 'woods'];
  for (const id of ['paintBiome', 'edBiome']) {
    const sel = $(id);
    if (!sel) continue;
    const cur = sel.value;
    sel.innerHTML = '<option value="">(Level Default)</option>';
    for (const b of biomes) {
      const opt = document.createElement('option');
      opt.value = b; opt.textContent = b;
      sel.appendChild(opt);
    }
    if (cur && biomes.includes(cur)) sel.value = cur;
  }
}

function populateTextureSelects() {
  const defs = typeof ROAD_TEXTURE_DEFS !== 'undefined' ? ROAD_TEXTURE_DEFS : {};
  for (const id of ['paintTex', 'edTex']) {
    const sel = $(id);
    if (!sel) continue;
    const cur = sel.value;
    sel.innerHTML = '<option value="">(Biome Default)</option>';
    for (const k of Object.keys(defs)) {
      const opt = document.createElement('option');
      opt.value = k; opt.textContent = (defs[k] && defs[k].label) || k;
      sel.appendChild(opt);
    }
    if (cur && defs[cur]) sel.value = cur;
  }
}

// Upload road texture (.png, .jpg, or extract diffuse map from .glb/.gltf in browser)
async function extractTextureBlobFromGlb(file) {
  const buf = await file.arrayBuffer();
  const gltf = await new Promise((resolve, reject) => loader.parse(buf, '', resolve, reject));
  const found = [];
  const seen = new Set();
  gltf.scene.traverse(o => {
    if (!o.isMesh || !o.material) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) {
      if (m.map && m.map.image && !seen.has(m.map)) {
        seen.add(m.map);
        found.push({ tex: m.map, name: m.name || m.map.name || o.name || `Texture ${found.length}` });
      }
    }
  });
  if (!found.length) throw new Error('No diffuse texture (material.map) found inside GLB.');
  let pickIdx = 0;
  if (found.length > 1) {
    const listStr = found.map((f, i) => `${i}: ${f.name}`).join('\n');
    const ans = prompt(`Multiple textures found in GLB. Enter index (0–${found.length - 1}):\n${listStr}`, '0');
    pickIdx = Math.max(0, Math.min(found.length - 1, Number(ans) || 0));
  }
  const img = found[pickIdx].tex.image;
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 512;
  const ctx = cv.getContext('2d');
  ctx.drawImage(img, 0, 0, 512, 512);
  return await new Promise((resolve, reject) => cv.toBlob(b => b ? resolve(b) : reject(new Error('Canvas export failed')), 'image/png'));
}

if ($('btnUploadTex')) {
  $('btnUploadTex').onclick = async () => {
    const file = $('newTexFile').files[0];
    const key = $('newTexKey').value.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '');
    if (!file || !key) return setStatus('Provide a texture key and choose a .png, .jpg, or .glb file.', true);
    const fname = file.name.toLowerCase();
    const rot = Number($('newTexRot').value) || 0;
    try {
      let bodyBlob = file;
      let ext = (fname.endsWith('.jpg') || fname.endsWith('.jpeg')) ? 'jpg' : 'png';
      if (fname.endsWith('.glb') || fname.endsWith('.gltf')) {
        setStatus(`Extracting texture from "${file.name}"...`);
        bodyBlob = await extractTextureBlobFromGlb(file);
        ext = 'png';
      } else {
        setStatus(`Uploading texture "${key}"...`);
      }
      const res = await fetch(`/api/textures/upload?key=${encodeURIComponent(key)}&ext=${ext}&rot=${rot}&ru=2&rv=2`, {
        method: 'POST', headers: { 'Content-Type': 'application/octet-stream' }, body: bodyBlob
      });
      const data = await res.json();
      if (!res.ok) return setStatus(data.error || 'Texture upload failed.', true);
      if (typeof registerCustomTextures === 'function') registerCustomTextures({ [key]: data.def });
      populateTextureSelects();
      $('paintTex').value = key;
      $('paintChTex').checked = true;
      if ($('edTex')) $('edTex').value = key;
      setStatus(`Uploaded & added road texture "${key}"!`);
    } catch (err) {
      setStatus(`Texture upload error: ${err.message || err}`, true);
    }
  };
}

function populateAssetSelect() {
  const sel = $('propSel'), cur = sel.value;
  sel.innerHTML = '';
  const keys = [...Object.keys(ASSET_DEFS), ...PROCEDURAL_ASSETS];
  for (const k of keys) {
    const opt = document.createElement('option');
    opt.value = k; opt.textContent = k;
    sel.appendChild(opt);
  }
  if (cur && (ASSET_DEFS[cur] || PROCEDURAL_ASSETS.includes(cur))) sel.value = cur;
}

// Save / Load JSON levels
const BIOME_PALETTE_KEYS = [
  'bg', 'fog', 'hemi', 'moon', 'flash', 'ground', 'emissive', 'trail', 'side',
  'stone', 'bark', 'bone', 'black', 'eye', 'sig', 'cloak', 'hood', 'lamp',
  'daylight', 'noStorm', 'hasSky', 'rainFrom', 'fovWobble', 'spiralGravity', 'flight', 'hasCracks'
];

function syncMetaFromUI() {
  const prevBiome = levelData.biome;
  levelData.id = $('lvId').value.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '') || 'my_level';
  levelData.name = $('lvName').value.trim() || levelData.id;
  levelData.biome = $('lvBiome').value || prevBiome || 'alley';
  levelData.charForm = $('lvChar').value;
  levelData.pursuer = $('lvPursuer').value;
  levelData.timeLimit = Number($('lvTime').value) || 0;
  // If user changed the biome away from the source config's biome, drop biome-specific lighting/palette overrides
  if (levelData.config && levelData.config.biome && levelData.biome !== levelData.config.biome) {
    for (const k of BIOME_PALETTE_KEYS) delete levelData.config[k];
    levelData.config.biome = levelData.biome;
  }
}

async function saveLevel() {
  syncMetaFromUI();
  if (levelData.nodes.length < 2 || levelData.edges.length < 1) {
    setStatus('Add at least 2 connected path nodes (Start + Haven) before saving.', true);
    return false;
  }
  for (const n of levelData.nodes) {
    if (n.role === 'join') {
      const outs = getOutgoingEdges(n.id);
      if (outs.length > 1) {
        setStatus(`Cannot save: Join Node #${n.id} has ${outs.length} outgoing exits (max 1 allowed).`, true);
        return false;
      }
    }
  }
  const res = await fetch(`/api/editor-levels/${encodeURIComponent(levelData.id)}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(levelData)
  });
  if (!res.ok) { setStatus('Failed to save level.', true); return false; }
  if (!warnTallObstaclesOn1Lane()) setStatus(`Saved level "${levelData.id}"!`);
  await refreshLevelList();
  return true;
}

$('btnSave').onclick = saveLevel;
$('btnPlay').onclick = async () => {
  if (await saveLevel()) location.href = `/?playEditor=${encodeURIComponent(levelData.id)}`;
};
$('btnNew').onclick = () => {
  pushUndo();
  levelData = normalizeLevelData({ id: 'new_level', name: 'New Level', biome: 'alley', charForm: 'boy', pursuer: 'gang', timeLimit: 120, nodes: [], edges: [], props: [], enemies: [] });
  $('lvId').value = levelData.id; $('lvName').value = levelData.name;
  selection = []; nextId = 1;
  rebuildAllVisuals();
  setStatus('Created blank level.');
};
$('btnDelLvl').onclick = async () => {
  const id = $('loadSel').value || $('lvId').value.trim();
  if (!id) return;
  await fetch(`/api/editor-levels/${encodeURIComponent(id)}`, { method: 'DELETE' });
  await refreshLevelList();
  setStatus(`Deleted level "${id}".`);
};

function snapshotLevelConfig(cfg) {
  const out = {};
  const keys = [
    'biome', 'goal', 'base', 'maxBoost', 'startAtBase', 'timeLimit',
    'hudLabel', 'dead', 'winTtl', 'winSub',
    'beatdownOnWin', 'arrestOnWin', 'skidOnWin', 'captureOnWin', 'endingOnWin',
    'hasWeapon', 'outroCutscene',
    ...BIOME_PALETTE_KEYS
  ];
  for (const k of keys) {
    if (cfg[k] !== undefined) out[k] = Array.isArray(cfg[k]) ? [...cfg[k]] : cfg[k];
  }
  return out;
}

function buildBuiltinTemplate(cfg) {
  const nodes = [], edges = [], props = [], enemies = [];
  let nid = 1, pid = 1000;
  // Deterministic PRNG seeded by cfg.id so reloading the same built-in produces a consistent layout
  let seed = 0;
  for (let i = 0; i < cfg.id.length; i++) seed = ((seed << 5) - seed + cfg.id.charCodeAt(i)) | 0;
  const rng = () => { seed = (seed * 1664525 + 1013904223) | 0; return ((seed >>> 0) / 4294967296); };
  const pick = arr => arr[Math.floor(rng() * arr.length)];
  const addN = (x, z, role = 'normal') => { const n = { id: nid++, x, z, role }; nodes.push(n); return n; };

  const b = cfg.biome;
  const isUrban = b === 'alley' || b === 'street' || b === 'city_to_woods' || b === 'act3_calling';
  const isWard = b === 'ward' || b === 'twisted' || b === 'dream_jacob';
  const isYard = b === 'courtyard' || b === 'dream_shutter';
  const isSwamp = b === 'swamp' || b === 'act3_swamp_rural';
  const isRural = b === 'rural';
  const isDreamSky = b === 'dream_clouds' || b === 'dream_cracks';

  const sideProps = isUrban
    ? ['house', 'house', 'bld_brick', 'bld_brick_alt', 'bld_lbrick', 'bld_lshape', 'bld_stripes', 'bld_concrete', 'bld_concrete_alt', 'bld_large', 'bld_hangar']
    : isWard
      ? ['wheelchair', 'lamp_01']
      : isYard
        ? ['tree_cypress', 'tree_rcypress', 'tree_dead', 'lamp_real', 'wheelchair', 'rock_boulder']
        : isSwamp
          ? ['tree_dead', 'tree_bare', 'bush_reeds', 'rock_boulder']
          : isRural
            ? ['house', 'tree_dead', 'tree_oak_a', 'tree_pine', 'rock_boulder']
            : isDreamSky
              ? ['lamp_deco', 'rock_concrete']
              : ['tree_dead', 'tree_bare', 'tree_pine', 'tree_lpine', 'tree_plane', 'tree_shade', 'tree_oak_a', 'tree_oak_b', 'rock_boulder', 'bush_weeds'];

  const nearProps = isUrban
    ? ['lamp_real', 'lamp_01', 'lamp_deco', 'urban_trashcan', 'tree_bare', 'tree_dead', 'tree_plane', 'tree_oak_a', 'tree_oak_b', 'bench_log', 'urban_busstop']
    : isWard
      ? ['wheelchair']
      : isYard
        ? ['lamp_real', 'lamp_deco', 'bench_log', 'wheelchair', 'rock_concrete']
        : ['lamp_deco', 'bush_reeds', 'bush_weeds', 'bench_log', 'rock_concrete'];

  const enemyKinds = b === 'alley'
    ? ['crate', 'barrier', 'clothesline', 'bully']
    : isUrban
      ? ['car', 'barrier', 'clothesline', 'crate', 'bully']
      : isWard
        ? ['stone', 'root', 'arch', 'ghoul', 'doc', 'tentdoc', 'nurse', 'infirmier']
        : isYard
          ? ['stone', 'arch', 'ghoul', 'doc', 'tentdoc', 'nurse', 'infirmier']
          : isSwamp || isRural
            ? ['root', 'stone', 'arch', 'monster', 'ghoul', 'spider', 'snake']
            : ['root', 'stone', 'arch', 'monster', 'ghoul', 'spider'];

  const populateEdge = (a, bNode) => {
    const dx = bNode.x - a.x, dz = bNode.z - a.z, len = Math.hypot(dx, dz);
    if (len < 12) return;
    const ux = dx / len, uz = dz / len;
    const rx = -uz, rz = ux; // right perpendicular
    const edgeYaw = Math.atan2(-dx, -dz) * 180 / Math.PI;
    const isHavenEdge = bNode.role === 'haven';

    // Buildings / large flanking scenery (every 12m in urban matching buildAlleyGraph [6, 18] per 24m)
    const step = isUrban ? 12 : isWard ? 18 : 14;
    const margin = isUrban ? 12 : 10;
    const latBig = isUrban ? 12.6 : isWard ? 3.8 : 7.8;
    for (let d = margin; d <= len - margin; d += step) {
      const cx = a.x + ux * d, cz = a.z + uz * d;
      for (const sd of [-1, 1]) {
        const key = pick(sideProps);
        const latJitter = isUrban ? (rng() * 1.2) : (rng() * 2.4);
        props.push({
          id: pid++, key,
          x: +(cx + rx * sd * (latBig + latJitter)).toFixed(1), y: 0, z: +(cz + rz * sd * (latBig + latJitter)).toFixed(1),
          rotY: Math.round((edgeYaw + (sd > 0 ? -90 : 90) + 360) % 360), scale: 1
        });
      }
    }

    // Roadside props (lamps, trashcans, trees, benches, busstops — ~4-5 per 24m in urban)
    if (nearProps.length && !isWard) {
      const nearStep = isUrban ? 6.5 : 9;
      for (let d = 7; d < len - 7; d += nearStep) {
        const sd = rng() < .5 ? -1 : 1;
        const nk = pick(nearProps);
        const lat = nk.startsWith('lamp_') ? 5.15
          : nk === 'urban_trashcan' ? 5.5
          : nk.startsWith('tree_') ? (7.4 + rng() * 2.2)
          : nk === 'bench_log' ? 5.9
          : 6.5;
        const cx = a.x + ux * d, cz = a.z + uz * d;
        const rot = (nk === 'bench_log' || nk === 'urban_busstop')
          ? Math.round((edgeYaw + (sd > 0 ? -90 : 90) + 360) % 360)
          : Math.round(rng() * 360);
        props.push({
          id: pid++, key: nk,
          x: +(cx + rx * sd * lat).toFixed(1), y: 0, z: +(cz + rz * sd * lat).toFixed(1),
          rotY: rot, scale: 1
        });
      }
    }

    // Obstacles & enemies (every 24m matching spawnOnSeg per 24m segment, none on haven end)
    if (!isHavenEdge) {
      for (let d = 24; d < len - 14; d += 24) {
        const kind = pick(enemyKinds);
        const laneOff = (kind === 'clothesline' || kind === 'arch') ? 0 : [-2.4, 0, 2.4][Math.floor(rng() * 3)];
        enemies.push({
          id: pid++, kind,
          x: +(a.x + ux * d + rx * laneOff).toFixed(1), y: 0, z: +(a.z + uz * d + rz * laneOff).toFixed(1),
          rotY: Math.round((edgeYaw + 360) % 360)
        });
      }
    }
  };

  if (cfg.graphMap) {
    // Full Chapter 1 coherent 3x4 neighborhood graph (192m blocks, exact 1:1 match with buildAlleyGraph)
    const S = 192;
    const gridN = {};
    const getN = (gx, gz, role = 'normal') => {
      const k = `${gx},${gz}`;
      if (!gridN[k]) gridN[k] = addN(gx * S, gz * S, role);
      return gridN[k];
    };
    const start = addN(0, -S * .5, 'start');
    const e0 = getN(0, -1, 'fork');
    edges.push({ from: start.id, to: e0.id, bi: false });
    const bi = (x1, z1, x2, z2) => edges.push({ from: getN(x1, z1).id, to: getN(x2, z2).id, bi: true });
    bi(-1, -1, 0, -1); bi(0, -1, 1, -1);
    bi(-1, -2, 0, -2); bi(0, -2, 1, -2);
    bi(-1, -3, 0, -3); bi(0, -3, 1, -3);
    bi(-1, -4, 0, -4); bi(0, -4, 1, -4);
    bi(-1, -1, -1, -2); bi(-1, -2, -1, -3); bi(-1, -3, -1, -4);
    bi(0, -1, 0, -2); bi(0, -2, 0, -3);
    bi(1, -1, 1, -2); bi(1, -2, 1, -3); bi(1, -3, 1, -4);
    const haven = addN(0, -S * 4.5, 'haven');
    edges.push({ from: getN(0, -4).id, to: haven.id, bi: false });
  } else {
    // Full-scale branching & converging layout using explicit Fork and Join nodes
    const S = 144;
    const nStart = addN(0, 0, 'start');
    const nFork1 = addN(0, -S, 'fork');
    const n1L = addN(-S, -S), n1R = addN(S, -S);
    const n2L = addN(-S, -2 * S), n2C = addN(0, -2 * S), n2R = addN(S, -2 * S);
    const nJoin1 = addN(0, -3 * S, 'join');
    const nFork2 = addN(0, -4 * S, 'fork');
    const n4L = addN(-S, -4 * S), n4R = addN(S, -4 * S);
    const n5L = addN(-S, -5 * S), n5R = addN(S, -5 * S);
    const nJoin2 = addN(0, -5 * S, 'join');
    const nEnd = addN(0, -6 * S, 'haven');
    edges.push(
      { from: nStart.id, to: nFork1.id, bi: false },
      { from: nFork1.id, to: n1L.id, bi: false },
      { from: nFork1.id, to: n2C.id, bi: false },
      { from: nFork1.id, to: n1R.id, bi: false },
      { from: n1L.id, to: n2L.id, bi: false },
      { from: n1R.id, to: n2R.id, bi: false },
      { from: n2L.id, to: nJoin1.id, bi: false },
      { from: n2C.id, to: nJoin1.id, bi: false },
      { from: n2R.id, to: nJoin1.id, bi: false },
      { from: nJoin1.id, to: nFork2.id, bi: false },
      { from: nFork2.id, to: n4L.id, bi: false },
      { from: nFork2.id, to: n4R.id, bi: false },
      { from: n4L.id, to: n5L.id, bi: false },
      { from: n4R.id, to: n5R.id, bi: false },
      { from: n5L.id, to: nJoin2.id, bi: false },
      { from: n5R.id, to: nJoin2.id, bi: false },
      { from: nJoin2.id, to: nEnd.id, bi: false }
    );
  }

  for (const e of edges) {
    const a = nodes.find(n => n.id === e.from), bNode = nodes.find(n => n.id === e.to);
    if (a && bNode) populateEdge(a, bNode);
  }
  return {
    id: cfg.id,
    name: cfg.id,
    sourceId: cfg.id,
    biome: cfg.biome,
    charForm: cfg.charForm || 'adult',
    pursuer: cfg.pursuer || 'eldritch',
    timeLimit: cfg.timeLimit || 0,
    config: snapshotLevelConfig(cfg),
    nodes, edges, props, enemies
  };
}

function frameLoadedLevel() {
  if (!levelData.nodes.length) return;
  const start = levelData.nodes.find(n => n.role === 'start') || levelData.nodes[0];
  controls.target.set(start.x, 0, start.z - 40);
  camera.position.set(start.x, aerialLocked ? 180 : 75, start.z + (aerialLocked ? -39.99 : 45));
  controls.update();
}

// Runs the game's REAL generator in a hidden iframe and returns the exact props/obstacles/path it produced
function exportBuiltinFromGame(id) {
  return new Promise((resolve, reject) => {
    const ifr = document.createElement('iframe');
    ifr.style.cssText = 'position:fixed;left:-9999px;top:0;width:800px;height:600px;border:0;visibility:hidden';
    let timer = null;
    const cleanup = () => { clearTimeout(timer); removeEventListener('message', onMsg); ifr.remove(); };
    const onMsg = ev => {
      const d = ev.data;
      if (!d || d.type !== 'horror-export' || d.id !== id) return;
      cleanup();
      d.error ? reject(new Error(d.error)) : resolve(d);
    };
    addEventListener('message', onMsg);
    timer = setTimeout(() => { cleanup(); reject(new Error('timeout')); }, 90000);
    ifr.src = `/?exportBuiltin=${encodeURIComponent(id)}`;
    document.body.appendChild(ifr);
  });
}

async function loadBuiltinLevel(cfg) {
  setStatus(`Generating "${cfg.id}" with the real game generator (loading all 3D models, may take a few seconds)...`);
  const tpl = buildBuiltinTemplate(cfg); // gives the graph structure for graphMap levels + fallback content
  let exp = null;
  try { exp = await exportBuiltinFromGame(cfg.id); }
  catch (e) { setStatus(`Could not capture game scenery (${e.message}); using approximate template.`, true); return tpl; }
  let pid = 1000;
  const out = {
    ...tpl,
    id: `${cfg.id}_copy`,
    name: `${cfg.id} (copy)`,
    sourceId: cfg.id,
    props: exp.props.map(p => ({ id: pid++, ...p })),
    enemies: exp.enemies.map(e => ({ id: pid++, ...e }))
  };
  if (exp.mode === 'path') {
    out.nodes = exp.nodes.map((n, i) => ({
      id: i + 1, x: n.x, z: n.z,
      role: i === 0 ? 'start' : i === exp.nodes.length - 1 ? 'haven' : 'normal'
    }));
    out.edges = [];
    for (let i = 1; i < out.nodes.length; i++) out.edges.push({ from: i, to: i + 1, bi: false });
  }
  return out;
}

$('btnLoad').onclick = async () => {
  const val = $('loadSel').value;
  if (!val) return;
  if (val.startsWith('builtin:')) {
    const id = val.slice('builtin:'.length);
    const cfg = LVC.find(x => x.id === id);
    if (!cfg) return;
    $('btnLoad').disabled = true;
    try { levelData = normalizeLevelData(await loadBuiltinLevel(cfg)); } finally { $('btnLoad').disabled = false; }
  } else {
    const res = await fetch(`/api/editor-levels/${encodeURIComponent(val)}`);
    if (!res.ok) return setStatus('Could not load level.', true);
    levelData = normalizeLevelData(await res.json());
  }
  $('lvId').value = levelData.id;
  $('lvName').value = levelData.name || levelData.id;
  $('lvBiome').value = (typeof ATOMIC_BIOMES !== 'undefined' && ATOMIC_BIOMES.includes(levelData.biome)) ? levelData.biome : 'alley';
  $('lvChar').value = levelData.charForm || 'boy';
  $('lvPursuer').value = levelData.pursuer || 'gang';
  $('lvTime').value = levelData.timeLimit || 0;
  if (levelData.proceduralSpec && Array.isArray(levelData.proceduralSpec.stages) && levelData.proceduralSpec.stages.length) {
    procStages = JSON.parse(JSON.stringify(levelData.proceduralSpec.stages));
    if ($('procDist') && levelData.proceduralSpec.totalDist) $('procDist').value = levelData.proceduralSpec.totalDist;
    if ($('procSeed')) $('procSeed').value = levelData.proceduralSpec.seed != null ? String(levelData.proceduralSpec.seed) : '';
    renderProcStages();
  }
  selection = [];
  undoStack.length = 0;
  updateUndoBtn();
  rebuildAllVisuals();
  frameLoadedLevel();
  const suffix = pendingAssets > 0 ? ` (loading ${pendingAssets} remaining 3D assets...)` : '';
  setStatus(`Loaded "${levelData.id}" (${levelData.nodes.length} nodes, ${levelData.props.length} props, ${levelData.enemies.length} enemies).${suffix}`);
};

// Procedural Level Generator (ordered stages, distance, geometry, biomes, textures, lanes, buildings/props)
const PROC_BUILDING_GROUPS = {
  houses: { label: 'Houses', keys: ['house'] },
  buildings: { label: 'Buildings', keys: ['bld_brick', 'bld_brick_alt', 'bld_lbrick', 'bld_lshape', 'bld_stripes', 'bld_concrete', 'bld_concrete_alt', 'bld_large', 'bld_hangar'] },
  trees: { label: 'Trees', keys: ['tree_dead', 'tree_bare', 'tree_pine', 'tree_lpine', 'tree_cypress', 'tree_rcypress', 'tree_plane', 'tree_shade', 'tree_oak_a', 'tree_oak_b'] },
  lamps: { label: 'Lamps', keys: ['lamp_real', 'lamp_01', 'lamp_deco'] },
  urban_props: { label: 'Street Props', keys: ['urban_trashcan', 'urban_busstop', 'bench_log'] },
  hospital: { label: 'Hospital', keys: ['wheelchair', 'lamp_01'] },
  rocks_bushes: { label: 'Rocks/Bushes', keys: ['rock_boulder', 'rock_concrete', 'bush_weeds', 'bush_reeds'] }
};

function makeDefaultProcStage(biome = 'alley') {
  const isUrb = biome === 'alley' || biome === 'street';
  const isWard = biome === 'ward' || biome === 'twisted' || biome === 'dream_jacob';
  const isYard = biome === 'courtyard' || biome === 'dream_shutter';
  return {
    weight: 50,
    biome,
    texture: '',
    lanes: 3,
    geometry: isUrb ? 'mixed' : isWard ? 'turns' : 'curves',
    obsDensity: 'medium',
    buildings: isUrb ? ['houses', 'buildings', 'lamps', 'urban_props']
      : isWard ? ['hospital']
      : isYard ? ['trees', 'lamps', 'hospital', 'rocks_bushes']
      : ['trees', 'rocks_bushes', 'lamps'],
    extraKeys: '',
    mods: { cracks: false, spiral: false, invertLR: false, invertUD: false }
  };
}

let procStages = [
  makeDefaultProcStage('alley'),
  makeDefaultProcStage('woods')
];

function renderProcStages() {
  const box = $('procStagesList');
  if (!box) return;
  const biomes = typeof ATOMIC_BIOMES !== 'undefined' ? ATOMIC_BIOMES : ['alley', 'woods'];
  const texDefs = typeof ROAD_TEXTURE_DEFS !== 'undefined' ? ROAD_TEXTURE_DEFS : {};
  const totalW = Math.max(1, procStages.reduce((a, s) => a + Math.max(1, Number(s.weight) || 1), 0));
  const totalDist = Math.max(200, Number($('procDist') ? $('procDist').value : 1600) || 1600);
  box.innerHTML = '';

  procStages.forEach((st, idx) => {
    const shareM = Math.round(totalDist * (Math.max(1, Number(st.weight) || 1) / totalW));
    const card = document.createElement('div');
    card.className = 'stageCard';

    const head = document.createElement('div');
    head.className = 'stageHead';
    head.innerHTML = `<strong>#${idx + 1} · ~${shareM} m</strong>
      <div class="row" style="gap:3px">
        <button data-act="up" ${idx === 0 ? 'disabled' : ''}>↑</button>
        <button data-act="dn" ${idx === procStages.length - 1 ? 'disabled' : ''}>↓</button>
        <button data-act="rm" class="danger" ${procStages.length <= 1 ? 'disabled' : ''}>×</button>
      </div>`;
    head.querySelector('[data-act="up"]').onclick = () => {
      if (idx > 0) { [procStages[idx - 1], procStages[idx]] = [procStages[idx], procStages[idx - 1]]; renderProcStages(); }
    };
    head.querySelector('[data-act="dn"]').onclick = () => {
      if (idx < procStages.length - 1) { [procStages[idx + 1], procStages[idx]] = [procStages[idx], procStages[idx + 1]]; renderProcStages(); }
    };
    head.querySelector('[data-act="rm"]').onclick = () => {
      if (procStages.length > 1) { procStages.splice(idx, 1); renderProcStages(); }
    };
    card.appendChild(head);

    const row1 = document.createElement('div');
    row1.className = 'row';
    const bioOpts = biomes.map(b => `<option value="${b}" ${st.biome === b ? 'selected' : ''}>${b}</option>`).join('');
    const texOpts = `<option value="">(Biome Default)</option>` + Object.keys(texDefs).map(k =>
      `<option value="${k}" ${st.texture === k ? 'selected' : ''}>${(texDefs[k] && texDefs[k].label) || k}</option>`
    ).join('');
    row1.innerHTML = `
      <label style="flex:0 0 58px;min-width:50px">Weight<input type="number" min="1" max="100" value="${st.weight}" data-f="weight"></label>
      <label>Biome<select data-f="biome">${bioOpts}</select></label>
      <label>Texture<select data-f="texture">${texOpts}</select></label>`;
    card.appendChild(row1);

    const row2 = document.createElement('div');
    row2.className = 'row';
    row2.innerHTML = `
      <label>Geometry
        <select data-f="geometry">
          <option value="straight" ${st.geometry === 'straight' ? 'selected' : ''}>Straight</option>
          <option value="curves" ${st.geometry === 'curves' ? 'selected' : ''}>Bézier Curves</option>
          <option value="turns" ${st.geometry === 'turns' ? 'selected' : ''}>90° Turns</option>
          <option value="forks" ${st.geometry === 'forks' ? 'selected' : ''}>Forks → Join</option>
          <option value="mixed" ${st.geometry === 'mixed' ? 'selected' : ''}>Mixed</option>
        </select>
      </label>
      <label style="flex:0 0 68px;min-width:60px">Lanes
        <select data-f="lanes">
          <option value="3" ${st.lanes === 3 ? 'selected' : ''}>3L</option>
          <option value="2" ${st.lanes === 2 ? 'selected' : ''}>2L</option>
          <option value="1" ${st.lanes === 1 ? 'selected' : ''}>1L</option>
        </select>
      </label>
      <label style="flex:0 0 74px;min-width:68px">Hazards
        <select data-f="obsDensity">
          <option value="none" ${st.obsDensity === 'none' ? 'selected' : ''}>None</option>
          <option value="low" ${st.obsDensity === 'low' ? 'selected' : ''}>Low</option>
          <option value="medium" ${st.obsDensity === 'medium' ? 'selected' : ''}>Med</option>
          <option value="high" ${st.obsDensity === 'high' ? 'selected' : ''}>High</option>
        </select>
      </label>`;
    card.appendChild(row2);

    const bldWrap = document.createElement('div');
    bldWrap.className = 'chipGrid';
    for (const gk of Object.keys(PROC_BUILDING_GROUPS)) {
      const checked = (st.buildings || []).includes(gk) ? 'checked' : '';
      const lb = document.createElement('label');
      lb.innerHTML = `<input type="checkbox" data-bld="${gk}" ${checked}> ${PROC_BUILDING_GROUPS[gk].label}`;
      bldWrap.appendChild(lb);
    }
    card.appendChild(bldWrap);

    const modWrap = document.createElement('div');
    modWrap.className = 'chipGrid';
    const m = st.mods || {};
    modWrap.innerHTML = `
      <label><input type="checkbox" data-mod="cracks" ${m.cracks ? 'checked' : ''}> Cracks</label>
      <label><input type="checkbox" data-mod="spiral" ${m.spiral ? 'checked' : ''}> Spiral</label>
      <label><input type="checkbox" data-mod="invertLR" ${m.invertLR ? 'checked' : ''}> Inv L/R</label>
      <label><input type="checkbox" data-mod="invertUD" ${m.invertUD ? 'checked' : ''}> Inv U/D</label>`;
    card.appendChild(modWrap);

    const extraRow = document.createElement('div');
    extraRow.className = 'row';
    extraRow.innerHTML = `<label>Extra asset keys (comma-separated)<input data-f="extraKeys" placeholder="e.g. bld_brick, tree_pine" value="${st.extraKeys || ''}"></label>`;
    card.appendChild(extraRow);

    card.querySelectorAll('[data-f]').forEach(el => {
      el.onchange = () => {
        const f = el.dataset.f;
        st[f] = (f === 'weight' || f === 'lanes') ? (Number(el.value) || 1) : el.value;
        if (f === 'weight') renderProcStages();
      };
    });
    card.querySelectorAll('[data-bld]').forEach(el => {
      el.onchange = () => {
        const k = el.dataset.bld;
        const set = new Set(st.buildings || []);
        if (el.checked) set.add(k); else set.delete(k);
        st.buildings = [...set];
      };
    });
    card.querySelectorAll('[data-mod]').forEach(el => {
      el.onchange = () => {
        st.mods = st.mods || {};
        st.mods[el.dataset.mod] = el.checked;
      };
    });

    box.appendChild(card);
  });
}

if ($('procDist')) $('procDist').onchange = renderProcStages;
if ($('btnAddStage')) {
  $('btnAddStage').onclick = () => {
    const nextBiomes = ['woods', 'ward', 'courtyard', 'swamp', 'rural', 'alley', 'street', 'twisted'];
    const b = nextBiomes[procStages.length % nextBiomes.length];
    procStages.push(makeDefaultProcStage(b));
    renderProcStages();
  };
}

function generateProceduralLevel(spec) {
  const totalDist = Math.max(200, Math.min(6000, Number(spec.totalDist) || 1600));
  const stages = (spec.stages && spec.stages.length) ? spec.stages : [makeDefaultProcStage('alley')];
  const rawSeed = (spec.seed !== '' && spec.seed != null && !isNaN(Number(spec.seed)))
    ? Number(spec.seed)
    : ((Date.now() ^ (Math.random() * 0xffffffff)) >>> 0);
  let seed = rawSeed | 0;
  const rng = () => { seed = (seed * 1664525 + 1013904223) | 0; return ((seed >>> 0) / 4294967296); };
  const pick = arr => arr[Math.floor(rng() * arr.length)];

  const nodes = [], edges = [], props = [], enemies = [];
  let seq = 1;
  const addNode = (x, z, role = 'normal') => {
    const n = { id: seq++, x: +x.toFixed(1), y: 0, z: +z.toFixed(1), role };
    nodes.push(n);
    return n;
  };
  const makeEdge = (fromN, toN, st, geometry = { kind: 'straight' }) => {
    const e = {
      id: seq++,
      from: fromN.id,
      to: toN.id,
      bi: false,
      biome: st.biome || null,
      texture: st.texture || null,
      lanes: Number(st.lanes) || 3,
      mods: {
        cracks: !!(st.mods && st.mods.cracks),
        spiral: !!(st.mods && st.mods.spiral),
        invertLR: !!(st.mods && st.mods.invertLR),
        invertUD: !!(st.mods && st.mods.invertUD)
      },
      geometry
    };
    edges.push(e);
    return e;
  };
  const fwd = yaw => ({ x: -Math.sin(yaw), z: -Math.cos(yaw) });
  const right = yaw => ({ x: Math.cos(yaw), z: -Math.sin(yaw) });

  let curNode = addNode(0, 0, 'start');
  let curYaw = 0; // heading toward -Z
  const totalW = Math.max(1, stages.reduce((a, s) => a + Math.max(1, Number(s.weight) || 1), 0));
  const stageEdges = []; // { edge, stage, a, b }

  for (const st of stages) {
    let rem = totalDist * (Math.max(1, Number(st.weight) || 1) / totalW);
    while (rem > 24) {
      let mode = st.geometry || 'straight';
      if (mode === 'mixed') {
        const r = rng();
        mode = r < .35 ? 'straight' : r < .72 ? 'curves' : 'forks';
      }
      if (mode === 'forks' && rem >= 110) {
        // Explicit Fork -> 2 curved parallel branches -> Join (single exit)
        if (curNode.role === 'normal') curNode.role = 'fork';
        else {
          const f = fwd(curYaw);
          const fk = addNode(curNode.x + f.x * 36, curNode.z + f.z * 36, 'fork');
          stageEdges.push({ edge: makeEdge(curNode, fk, st), stage: st, a: curNode, b: fk });
          curNode = fk;
          rem -= 36;
        }
        const span = Math.min(rem, 96 + Math.round(rng() * 36));
        const f = fwd(curYaw), r = right(curYaw);
        const joinN = addNode(curNode.x + f.x * span, curNode.z + f.z * span, 'join');
        const spread = 28 + rng() * 14;
        for (const sd of [-1, 1]) {
          const cp1 = {
            x: +(curNode.x + f.x * (span * .32) + r.x * sd * spread).toFixed(1),
            y: 0,
            z: +(curNode.z + f.z * (span * .32) + r.z * sd * spread).toFixed(1)
          };
          const cp2 = {
            x: +(curNode.x + f.x * (span * .68) + r.x * sd * spread).toFixed(1),
            y: 0,
            z: +(curNode.z + f.z * (span * .68) + r.z * sd * spread).toFixed(1)
          };
          const brEdge = makeEdge(curNode, joinN, st, { kind: 'bezier', cp1, cp2 });
          stageEdges.push({ edge: brEdge, stage: st, a: curNode, b: joinN });
        }
        curNode = joinN;
        rem -= span;
        continue;
      }

      const segLen = Math.min(rem, Math.max(48, Math.min(96, rem)));
      if (mode === 'curves') {
        const prevYaw = curYaw;
        // Keep overall heading within [-75°, +75°] of -Z so track progresses forward without self-crossing
        let dYaw = (rng() < .5 ? -1 : 1) * (.35 + rng() * .4);
        if (curYaw + dYaw > 1.25) dYaw = -Math.abs(dYaw);
        if (curYaw + dYaw < -1.25) dYaw = Math.abs(dYaw);
        const nextYaw = curYaw + dYaw;
        const midYaw = prevYaw + dYaw * .5;
        const fMid = fwd(midYaw), f0 = fwd(prevYaw), f1 = fwd(nextYaw);
        const nxt = addNode(curNode.x + fMid.x * segLen, curNode.z + fMid.z * segLen, 'normal');
        const hLen = segLen * .36;
        const cp1 = { x: +(curNode.x + f0.x * hLen).toFixed(1), y: 0, z: +(curNode.z + f0.z * hLen).toFixed(1) };
        const cp2 = { x: +(nxt.x - f1.x * hLen).toFixed(1), y: 0, z: +(nxt.z - f1.z * hLen).toFixed(1) };
        stageEdges.push({ edge: makeEdge(curNode, nxt, st, { kind: 'bezier', cp1, cp2 }), stage: st, a: curNode, b: nxt });
        curNode = nxt;
        curYaw = nextYaw;
        rem -= segLen;
      } else if (mode === 'turns') {
        const f = fwd(curYaw);
        const nxt = addNode(curNode.x + f.x * segLen, curNode.z + f.z * segLen, 'normal');
        stageEdges.push({ edge: makeEdge(curNode, nxt, st), stage: st, a: curNode, b: nxt });
        curNode = nxt;
        // Alternate ±90° turns biased back toward -Z (yaw = 0)
        if (Math.abs(curYaw) > .4) curYaw = 0;
        else curYaw = rng() < .5 ? Math.PI / 2 : -Math.PI / 2;
        rem -= segLen;
      } else {
        const f = fwd(curYaw);
        const nxt = addNode(curNode.x + f.x * segLen, curNode.z + f.z * segLen, 'normal');
        stageEdges.push({ edge: makeEdge(curNode, nxt, st), stage: st, a: curNode, b: nxt });
        curNode = nxt;
        rem -= segLen;
      }
    }
  }

  // Final approach into Haven
  const lastStage = stages[stages.length - 1];
  const fEnd = fwd(curYaw);
  const havenN = addNode(curNode.x + fEnd.x * 48, curNode.z + fEnd.z * 48, 'haven');
  const havenEdge = makeEdge(curNode, havenN, lastStage);
  stageEdges.push({ edge: havenEdge, stage: lastStage, a: curNode, b: havenN, isHaven: true });

  // Populate buildings/props and hazards along every sampled edge polyline
  for (const item of stageEdges) {
    const { edge, stage, a, b, isHaven } = item;
    const geo = typeof sampleEdgeGeometry === 'function' ? sampleEdgeGeometry(edge, a, b, 24) : null;
    if (!geo || geo.len < 8) continue;
    const sampleAt = s => {
      const n = geo.samples.length - 1;
      const f = Math.max(0, Math.min(1, s / geo.len)) * n;
      const i = Math.min(n - 1, Math.floor(f)), t = f - i;
      const s0 = geo.samples[i], s1 = geo.samples[i + 1];
      let dy = s1.yaw - s0.yaw;
      while (dy > Math.PI) dy -= Math.PI * 2;
      while (dy < -Math.PI) dy += Math.PI * 2;
      const yaw = s0.yaw + dy * t;
      return {
        x: s0.pos.x + (s1.pos.x - s0.pos.x) * t,
        z: s0.pos.z + (s1.pos.z - s0.pos.z) * t,
        yaw
      };
    };

    const lanes = edge.lanes || 3;
    const walkHalf = ((typeof LANE_WALK_WIDTH !== 'undefined' && LANE_WALK_WIDTH[lanes]) || 8) * .5;
    const isWard = stage.biome === 'ward' || stage.biome === 'twisted' || stage.biome === 'dream_jacob';

    // Collect large building/scenery keys + near prop keys from stage selection
    const bigKeys = [], nearKeys = [];
    for (const gk of (stage.buildings || [])) {
      const grp = PROC_BUILDING_GROUPS[gk];
      if (!grp) continue;
      if (gk === 'houses' || gk === 'buildings' || gk === 'trees') bigKeys.push(...grp.keys);
      else nearKeys.push(...grp.keys);
    }
    if (stage.extraKeys) {
      for (const raw of stage.extraKeys.split(',')) {
        const k = raw.trim();
        if (k && (ASSET_DEFS[k] || PROCEDURAL_ASSETS.includes(k))) bigKeys.push(k);
      }
    }

    if (bigKeys.length) {
      const step = isWard ? 18 : 14;
      const baseLat = isWard ? (walkHalf - .3) : (walkHalf + 6.5);
      for (let d = 10; d <= geo.len - 10; d += step) {
        const sm = sampleAt(d);
        const rx = Math.cos(sm.yaw), rz = -Math.sin(sm.yaw);
        const yawDeg = sm.yaw * 180 / Math.PI;
        for (const sd of [-1, 1]) {
          const key = pick(bigKeys);
          const lat = baseLat + rng() * (isWard ? .2 : 3.2);
          props.push({
            id: seq++, key,
            x: +(sm.x + rx * sd * lat).toFixed(1), y: 0, z: +(sm.z + rz * sd * lat).toFixed(1),
            rotY: Math.round((yawDeg + (sd > 0 ? -90 : 90) + 360) % 360),
            scale: 1
          });
        }
      }
    }

    if (nearKeys.length) {
      const nearStep = isWard ? 16 : 9;
      for (let d = 8; d < geo.len - 8; d += nearStep) {
        const sm = sampleAt(d);
        const rx = Math.cos(sm.yaw), rz = -Math.sin(sm.yaw);
        const sd = rng() < .5 ? -1 : 1;
        const key = pick(nearKeys);
        const lat = isWard ? (walkHalf - .4) : (walkHalf + 1.3 + rng() * 1.4);
        const yawDeg = sm.yaw * 180 / Math.PI;
        props.push({
          id: seq++, key,
          x: +(sm.x + rx * sd * lat).toFixed(1), y: 0, z: +(sm.z + rz * sd * lat).toFixed(1),
          rotY: Math.round((yawDeg + (sd > 0 ? -90 : 90) + 360) % 360),
          scale: 1
        });
      }
    }

    // Hazards / enemies (automatically fair on 1-lane stretches!)
    if (!isHaven && stage.obsDensity !== 'none') {
      const b = stage.biome;
      let pool = b === 'alley' ? ['crate', 'barrier', 'clothesline', 'bully']
        : b === 'street' ? ['car', 'barrier', 'clothesline', 'crate', 'bully']
        : isWard ? ['root', 'stone', 'arch', 'ghoul', 'doc', 'tentdoc', 'nurse', 'infirmier']
        : b === 'courtyard' ? ['root', 'stone', 'arch', 'ghoul', 'doc', 'nurse']
        : b === 'dream_shutter' ? ['root', 'stone', 'arch', 'doc', 'nurse']
        : ['root', 'stone', 'arch', 'monster', 'ghoul', 'spider', 'snake'];
      if (lanes === 1 && typeof TALL_1LANE_OBSTACLES !== 'undefined') {
        const fair = pool.filter(k => !TALL_1LANE_OBSTACLES.has(k));
        pool = fair.length ? fair : ['crate', 'barrier', 'clothesline', 'root', 'arch'];
      }
      const stepObs = stage.obsDensity === 'high' ? 18 : stage.obsDensity === 'low' ? 38 : 26;
      const laneArr = (typeof LANE_LAYOUTS !== 'undefined' && LANE_LAYOUTS[lanes]) || [0];
      for (let d = 20; d < geo.len - 14; d += stepObs) {
        const sm = sampleAt(d);
        const rx = Math.cos(sm.yaw), rz = -Math.sin(sm.yaw);
        const kind = pick(pool);
        const lat = (kind === 'clothesline' || kind === 'arch') ? 0 : pick(laneArr);
        enemies.push({
          id: seq++, kind,
          x: +(sm.x + rx * lat).toFixed(1), y: 0, z: +(sm.z + rz * lat).toFixed(1),
          rotY: Math.round((sm.yaw * 180 / Math.PI + 360) % 360)
        });
      }
    }
  }

  const firstBiome = stages[0].biome || 'alley';
  const preset = (typeof BIOME_PRESETS !== 'undefined' && BIOME_PRESETS[firstBiome]) || LVC[4];
  const idBase = $('lvId') && $('lvId').value.trim() ? $('lvId').value.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '') : `proc_${firstBiome}`;
  return normalizeLevelData({
    schemaVersion: 2,
    id: idBase || `proc_${firstBiome}`,
    name: ($('lvName') && $('lvName').value.trim()) || `Procedural (${totalDist}m)`,
    biome: firstBiome,
    charForm: ($('lvChar') && $('lvChar').value) || 'adult',
    pursuer: ($('lvPursuer') && $('lvPursuer').value) || 'eldritch',
    timeLimit: Number($('lvTime') ? $('lvTime').value : 0) || 0,
    config: snapshotLevelConfig({ ...preset, biome: firstBiome, goal: totalDist }),
    proceduralSpec: { totalDist, seed: rawSeed, stages: JSON.parse(JSON.stringify(stages)) },
    nodes, edges, props, enemies
  });
}

function runProceduralGenerator() {
  pushUndo();
  const totalDist = Math.max(200, Math.min(6000, Number($('procDist').value) || 1600));
  const seed = $('procSeed').value.trim();
  levelData = generateProceduralLevel({ totalDist, seed, stages: procStages });
  $('lvId').value = levelData.id;
  $('lvName').value = levelData.name;
  $('lvBiome').value = levelData.biome;
  selection = [];
  rebuildAllVisuals();
  frameLoadedLevel();
  setStatus(`Generated procedural level "${levelData.id}" (~${totalDist}m, ${levelData.nodes.length} nodes, ${levelData.edges.length} edges, ${levelData.props.length} props, ${levelData.enemies.length} hazards, seed=${levelData.proceduralSpec.seed}).`);
  return true;
}

if ($('btnGenProc')) $('btnGenProc').onclick = runProceduralGenerator;
if ($('btnGenPlay')) {
  $('btnGenPlay').onclick = async () => {
    runProceduralGenerator();
    if (await saveLevel()) location.href = `/?playEditor=${encodeURIComponent(levelData.id)}`;
  };
}

async function refreshLevelList() {
  const res = await fetch('/api/editor-levels');
  if (!res.ok) return;
  const data = await res.json();
  const sel = $('loadSel');
  sel.innerHTML = '<option value="">-- Select Level to Load --</option>';

  const ogSaved = document.createElement('optgroup');
  ogSaved.label = 'Saved Editor Levels';
  for (const l of (data.levels || [])) {
    const o = document.createElement('option');
    o.value = l.id; o.textContent = `${l.name} (${l.nodes}n/${l.props}p/${l.enemies}e)`;
    ogSaved.appendChild(o);
  }
  if (ogSaved.children.length) sel.appendChild(ogSaved);

  const ogBuilt = document.createElement('optgroup');
  ogBuilt.label = 'Built-in Game Levels';
  for (const c of LVC) {
    const o = document.createElement('option');
    o.value = 'builtin:' + c.id;
    o.textContent = `${c.id} (${c.biome})`;
    ogBuilt.appendChild(o);
  }
  sel.appendChild(ogBuilt);

  if (data.customAssets) {
    for (const k in data.customAssets) {
      if (!ASSET_DEFS[k]) {
        ASSET_DEFS[k] = data.customAssets[k];
        loadOneAsset(k, ASSET_DEFS[k]);
      }
    }
  }
  if (data.customTextures && typeof registerCustomTextures === 'function') {
    registerCustomTextures(data.customTextures);
  }
  populateAssetSelect();
  populateEdgeBiomeSelects();
  populateTextureSelects();
  renderProcStages();
}

// Init
function resize() {
  const w = $('view').clientWidth, h = $('view').clientHeight;
  renderer.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  requestRender();
}
addEventListener('resize', resize);
resize();

populateAssetSelect();
populateEdgeBiomeSelects();
populateTextureSelects();
renderProcStages();
for (const k of Object.keys(ASSET_DEFS)) loadOneAsset(k, ASSET_DEFS[k]);
refreshLevelList();

(function loop() {
  requestAnimationFrame(loop);
  if (controls.target.y !== 0) controls.target.y = 0;
  if (controls.update() || needsRender) {
    needsRender = false;
    renderer.render(scene, camera);
  }
})();

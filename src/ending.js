// Act IV Finale Ending Sequence:
// 1. Padded Cell (straitjacket + unintelligible psychiatrist)
// 2. Ice Bath Shock Treatment
// 3. Electroshock (ECT)
// 4. Lobotomy Implied (orbitoclast + mallet overhead -> cut to black)
// 5. Empty Gray Void -> Spiral of Madness -> Return to Empty Void -> Begins Spiraling Again

const ENDING_DUR = 41.0;
const endingCamPos = new THREE.Vector3();
const endingCamLook = new THREE.Vector3();
let endingCamRoll = 0;

const END3D = {
  built: false,
  root: null,
  // Sub-scenes
  cellGroup: null,
  cellPatient: null,
  cellPatientFb: null,
  cellPatientModel: null,
  cellDoc: null,
  cellDocFb: null,
  cellDocModel: null,
  cellDocJaw: null,
  iceGroup: null,
  iceWater: null,
  iceChunks: [],
  iceNurses: [],
  ectGroup: null,
  ectLight: null,
  ectArcs: [],
  ectPatient: null,
  ectPatientFb: null,
  ectPatientModel: null,
  ectBody: null,
  ectHead: null,
  loboGroup: null,
  loboDoc: null,
  loboDocFb: null,
  loboDocModel: null,
  loboPick: null,
  loboMallet: null,
  loboLamp: null,
  voidGroup: null,
  voidMat: null,
  limboGroup: null,
  madnessGroup: null,
  madnessItems: [],
  madnessPopulated: false,
  // Audio cues
  lastMumbleT: -1,
  lastZapT: -1,
  loboThudDone: false,
  lastStage: -1
};

function playMuffledSpeech() {
  if (!AC || muted) return;
  try {
    const n = AC.currentTime;
    const dur = 0.22 + Math.random() * 0.24;
    const o = AC.createOscillator();
    const lfo = AC.createOscillator();
    const lfoG = AC.createGain();
    const f = AC.createBiquadFilter();
    const g = AC.createGain();
    o.type = 'sawtooth';
    const baseF = 115 + Math.random() * 55;
    o.frequency.setValueAtTime(baseF, n);
    o.frequency.linearRampToValueAtTime(baseF * (0.8 + Math.random() * 0.4), n + dur);
    lfo.frequency.value = 14 + Math.random() * 10;
    lfoG.gain.value = 26;
    lfo.connect(lfoG);
    lfoG.connect(o.frequency);
    f.type = 'lowpass';
    f.frequency.setValueAtTime(310 + Math.random() * 140, n);
    f.Q.value = 3.5;
    g.gain.setValueAtTime(0.001, n);
    g.gain.linearRampToValueAtTime(0.11, n + 0.04);
    g.gain.exponentialRampToValueAtTime(0.001, n + dur);
    o.connect(f);
    f.connect(g);
    g.connect(AC.destination);
    o.start(n);
    lfo.start(n);
    o.stop(n + dur + 0.02);
    lfo.stop(n + dur + 0.02);
  } catch (e) {}
}

function playElectricZap() {
  if (!AC || muted) return;
  try {
    const n = AC.currentTime;
    const dur = 0.16;
    const o = AC.createOscillator();
    const g = AC.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(120, n);
    o.frequency.linearRampToValueAtTime(60, n + dur);
    g.gain.setValueAtTime(0.22, n);
    g.gain.exponentialRampToValueAtTime(0.001, n + dur);
    o.connect(g);
    g.connect(AC.destination);
    o.start(n);
    o.stop(n + dur + 0.02);
    if (typeof playStaticBurst === 'function') playStaticBurst(0.12, 0.18);
  } catch (e) {}
}

function mkPaddedTex() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const x = c.getContext('2d');
  x.fillStyle = '#c8c4b8';
  x.fillRect(0, 0, 256, 256);
  // Diamond quilted padded-cell cushions
  x.strokeStyle = 'rgba(72,68,58,0.55)';
  x.lineWidth = 3;
  for (let i = -256; i < 512; i += 64) {
    x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 256, 256); x.stroke();
    x.beginPath(); x.moveTo(i, 256); x.lineTo(i + 256, 0); x.stroke();
  }
  // Tufted buttons at intersections
  x.fillStyle = 'rgba(55,50,42,0.75)';
  for (let gx = 0; gx <= 256; gx += 32) {
    for (let gy = 0; gy <= 256; gy += 32) {
      if (((gx + gy) / 32) % 2 === 0) {
        x.beginPath(); x.arc(gx, gy, 4, 0, Math.PI * 2); x.fill();
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  return tex;
}

function buildEndingScene() {
  if (END3D.built) return;
  END3D.built = true;

  END3D.root = new THREE.Group();
  END3D.root.position.set(0, 220, 0); // isolated high above track so no world geometry interferes
  END3D.root.visible = false;
  scene.add(END3D.root);

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xd6bfa4, roughness: 0.85 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xaab4ba, roughness: 0.22, metalness: 0.85 });
  const strapMat = new THREE.MeshStandardMaterial({ color: 0x241710, roughness: 0.78 });

  // =========================================================================
  // 1. PADDED CELL (Straitjacket + Unintelligible Psychiatrist)
  // =========================================================================
  END3D.cellGroup = new THREE.Group();
  END3D.root.add(END3D.cellGroup);

  const padMat = new THREE.MeshStandardMaterial({ map: mkPaddedTex(), roughness: 0.92, side: THREE.BackSide });
  const cellRoom = new THREE.Mesh(new THREE.BoxGeometry(5.6, 3.6, 5.6), padMat);
  cellRoom.position.set(0, 1.8, 0);
  const cellFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(5.6, 5.6),
    new THREE.MeshStandardMaterial({ map: mkPaddedTex(), roughness: 0.95 })
  );
  cellFloor.rotation.x = -Math.PI / 2;
  cellFloor.position.y = 0.01;
  // Heavy steel cell door on the far wall (-Z)
  const cellDoor = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.5, 0.14), mMetal);
  cellDoor.position.set(0, 1.25, -2.74);
  const cellSlot = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.22, 0.16), mBlack);
  cellSlot.position.set(0, 1.75, -2.72);
  const cellBulb = new THREE.PointLight(0xeef3e0, 2.2, 12);
  cellBulb.position.set(0, 3.25, 0);
  END3D.cellGroup.add(cellRoom, cellFloor, cellDoor, cellSlot, cellBulb);

  // Seated patient in straitjacket on the padded floor (uses real mc_straitjacket GLB; fallback only while loading)
  END3D.cellPatient = new THREE.Group();
  END3D.cellPatient.position.set(0, 0, 1.15);
  END3D.cellPatientFb = new THREE.Group();
  const sjMat = new THREE.MeshStandardMaterial({ color: 0xdcd8cc, roughness: 0.9 });
  const sjTorso = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.74, 0.34), sjMat);
  sjTorso.position.set(0, 0.62, 0);
  for (const sy of [0.56, 0.72]) {
    const sl = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.14, 0.38), sjMat);
    sl.position.set(0, sy, -0.02);
    sl.rotation.z = sy > 0.6 ? 0.22 : -0.22;
    const st = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.045, 0.40), strapMat);
    st.position.set(0, sy, -0.02);
    END3D.cellPatientFb.add(sl, st);
  }
  const sjHead = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), skinMat);
  sjHead.position.set(0, 1.14, -0.04);
  const sjHair = new THREE.Mesh(
    new THREE.SphereGeometry(0.188, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.62),
    new THREE.MeshStandardMaterial({ color: 0x1a1512, roughness: 0.95 })
  );
  sjHair.position.set(0, 1.16, -0.02);
  for (const lx of [-0.15, 0.15]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.08, 0.72, 8), mScrub);
    leg.rotation.x = Math.PI / 2;
    leg.position.set(lx, 0.14, -0.34);
    END3D.cellPatientFb.add(leg);
  }
  END3D.cellPatientFb.add(sjTorso, sjHead, sjHair);
  END3D.cellPatient.add(END3D.cellPatientFb);
  END3D.cellGroup.add(END3D.cellPatient);

  // Mad Doctor psychiatrist standing in front, speaking unintelligibly (uses real mad_doctor GLB)
  END3D.cellDoc = new THREE.Group();
  END3D.cellDoc.position.set(0, 0, -1.25);
  END3D.cellDocFb = new THREE.Group();
  const cdCoat = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.38, 0.34), mCoat);
  cdCoat.position.y = 1.12;
  const cdHead = new THREE.Mesh(new THREE.SphereGeometry(0.21, 10, 8), skinMat);
  cdHead.position.y = 1.96;
  for (const gx of [-0.075, 0.075]) {
    const gl = new THREE.Mesh(new THREE.RingGeometry(0.028, 0.052, 8), mBlack);
    gl.position.set(gx, 1.98, 0.20);
    END3D.cellDocFb.add(gl);
  }
  END3D.cellDocJaw = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.045, 0.05), mBlack);
  END3D.cellDocJaw.position.set(0, 1.84, 0.19);
  END3D.cellDocFb.add(cdCoat, cdHead, END3D.cellDocJaw);
  END3D.cellDoc.add(END3D.cellDocFb);
  END3D.cellGroup.add(END3D.cellDoc);

  // =========================================================================
  // 2. ICE BATH SHOCK TREATMENT
  // =========================================================================
  END3D.iceGroup = new THREE.Group();
  END3D.iceGroup.visible = false;
  END3D.root.add(END3D.iceGroup);

  const tileRoom = new THREE.Mesh(
    new THREE.BoxGeometry(7.2, 4.2, 7.2),
    new THREE.MeshStandardMaterial({ color: 0x5c7278, roughness: 0.78, side: THREE.BackSide })
  );
  tileRoom.position.set(0, 2.1, 0);
  const iceLight = new THREE.PointLight(0xaee6ff, 2.6, 14);
  iceLight.position.set(0, 3.6, 0);
  // Heavy iron/porcelain hydrotherapy tub
  const tubMat = new THREE.MeshStandardMaterial({ color: 0xc8d2d6, roughness: 0.45, metalness: 0.25 });
  const tubWallL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.95, 2.3), tubMat); tubWallL.position.set(-0.72, 0.48, 0);
  const tubWallR = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.95, 2.3), tubMat); tubWallR.position.set(0.72, 0.48, 0);
  const tubWallF = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.95, 0.14), tubMat); tubWallF.position.set(0, 0.48, -1.15);
  const tubWallB = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.95, 0.14), tubMat); tubWallB.position.set(0, 0.48, 1.15);
  END3D.iceWater = new THREE.Mesh(
    new THREE.PlaneGeometry(1.38, 2.2),
    new THREE.MeshStandardMaterial({ color: 0x62b8d8, transparent: true, opacity: 0.84, roughness: 0.15, metalness: 0.15, side: THREE.DoubleSide })
  );
  END3D.iceWater.rotation.x = -Math.PI / 2;
  END3D.iceWater.position.y = 0.78;
  END3D.iceGroup.add(tileRoom, iceLight, tubWallL, tubWallR, tubWallF, tubWallB, END3D.iceWater);

  // Floating ice blocks in the tub
  const iceMat = new THREE.MeshStandardMaterial({ color: 0xdff7ff, transparent: true, opacity: 0.88, roughness: 0.12 });
  END3D.iceChunks = [];
  for (let i = 0; i < 18; i++) {
    const ch = new THREE.Mesh(new THREE.DodecahedronGeometry(0.08 + (i % 3) * 0.035, 0), iceMat);
    ch.position.set((Math.random() - 0.5) * 1.05, 0.80, (Math.random() - 0.5) * 1.85);
    END3D.iceGroup.add(ch);
    END3D.iceChunks.push(ch);
  }
  // Two orderlies holding the player down into the ice tub (uses real monster_nurse GLB)
  END3D.iceNurses = [];
  for (const sx of [-1.05, 1.05]) {
    const n = new THREE.Group();
    n.position.set(sx, 0, -0.15);
    n.rotation.y = sx > 0 ? -Math.PI * 0.48 : Math.PI * 0.48;
    const fb = new THREE.Group();
    const tr = new THREE.Mesh(new THREE.BoxGeometry(0.56, 1.3, 0.34), mScrub); tr.position.y = 1.1;
    const hd = new THREE.Mesh(new THREE.SphereGeometry(0.19, 10, 8), skinMat); hd.position.y = 1.88;
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.055, 0.72, 8), mScrub);
    arm.position.set(0, 1.36, 0.36); arm.rotation.x = 1.25;
    fb.add(tr, hd, arm);
    n.add(fb);
    n.userData.fb = fb;
    END3D.iceGroup.add(n);
    END3D.iceNurses.push(n);
  }

  // =========================================================================
  // 3. ELECTROSHOCK THERAPY (ECT)
  // =========================================================================
  END3D.ectGroup = new THREE.Group();
  END3D.ectGroup.visible = false;
  END3D.root.add(END3D.ectGroup);

  const ectRoom = new THREE.Mesh(
    new THREE.BoxGeometry(7.6, 4.4, 7.6),
    new THREE.MeshStandardMaterial({ color: 0x383e42, roughness: 0.9, side: THREE.BackSide })
  );
  ectRoom.position.set(0, 2.2, 0);
  const ectTable = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.2, 2.4), steelMat);
  ectTable.position.set(0, 0.9, 0);
  END3D.ectPatient = new THREE.Group();
  END3D.ectPatientFb = new THREE.Group();
  END3D.ectBody = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.26, 1.5), sjMat);
  END3D.ectBody.position.set(0, 1.14, 0.2);
  END3D.ectHead = new THREE.Mesh(new THREE.SphereGeometry(0.19, 10, 8), skinMat);
  END3D.ectHead.position.set(0, 1.18, -0.78);
  END3D.ectPatientFb.add(END3D.ectBody, END3D.ectHead);
  END3D.ectPatient.add(END3D.ectPatientFb);
  // Temple electrodes + voltage machine
  for (const ex of [-0.20, 0.20]) {
    const el = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.06, 8), steelMat);
    el.rotation.z = Math.PI / 2;
    el.position.set(ex, 1.18, -0.78);
    END3D.ectGroup.add(el);
  }
  const ectBox = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.55, 0.45), mMetal);
  ectBox.position.set(-1.35, 1.15, -0.75);
  END3D.ectLight = new THREE.PointLight(0x88d8ff, 0.6, 16);
  END3D.ectLight.position.set(0, 2.2, -0.5);
  END3D.ectGroup.add(ectRoom, ectTable, END3D.ectPatient, ectBox, END3D.ectLight);

  // Jagged electric arc bolts flashing around the temples
  const arcMat = new THREE.LineBasicMaterial({ color: 0xc2f0ff });
  END3D.ectArcs = [];
  for (let i = 0; i < 6; i++) {
    const pts = [];
    for (let k = 0; k < 6; k++) {
      pts.push(new THREE.Vector3((Math.random() - 0.5) * 0.7, 1.18 + (Math.random() - 0.5) * 0.5, -0.78 + (Math.random() - 0.5) * 0.4));
    }
    const ln = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), arcMat);
    ln.visible = false;
    END3D.ectGroup.add(ln);
    END3D.ectArcs.push(ln);
  }

  // =========================================================================
  // 4. LOBOTOMY IMPLIED (First-person looking up at Doctor + Orbitoclast & Mallet)
  // =========================================================================
  END3D.loboGroup = new THREE.Group();
  END3D.loboGroup.visible = false;
  END3D.root.add(END3D.loboGroup);

  const loboRoom = new THREE.Mesh(
    new THREE.BoxGeometry(7.2, 4.8, 7.2),
    new THREE.MeshStandardMaterial({ color: 0x2e3634, roughness: 0.9, side: THREE.BackSide })
  );
  loboRoom.position.set(0, 2.4, 0);
  // Overhead circular surgical lamp
  const lampDish = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.92, 0.22, 18), steelMat);
  lampDish.position.set(0, 3.65, 0);
  const lampLens = new THREE.Mesh(
    new THREE.CircleGeometry(0.72, 18),
    new THREE.MeshBasicMaterial({ color: 0xf4fff9, side: THREE.DoubleSide })
  );
  lampLens.rotation.x = Math.PI / 2;
  lampLens.position.set(0, 3.53, 0);
  END3D.loboLamp = new THREE.PointLight(0xeef8f4, 3.2, 14);
  END3D.loboLamp.position.set(0, 3.2, 0);
  END3D.loboGroup.add(loboRoom, lampDish, lampLens, END3D.loboLamp);

  // Mad Doctor looming directly over the camera (uses real mad_doctor GLB)
  END3D.loboDoc = new THREE.Group();
  END3D.loboDoc.position.set(0, 2.25, -0.35);
  END3D.loboDocFb = new THREE.Group();
  const ldBody = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.9, 0.42), mCoat);
  ldBody.position.set(0, 0.15, -0.32);
  const ldHead = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), skinMat);
  ldHead.position.set(0, 0.0, 0.08);
  const ldMask = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.14), mScrub);
  ldMask.position.set(0, -0.09, 0.24);
  for (const gx of [-0.085, 0.085]) {
    const gl = new THREE.Mesh(new THREE.RingGeometry(0.032, 0.06, 10), mBlack);
    gl.position.set(gx, 0.03, 0.28);
    gl.rotation.x = Math.PI * 0.35;
    END3D.loboDocFb.add(gl);
  }
  END3D.loboDocFb.add(ldBody, ldHead, ldMask);
  END3D.loboDoc.add(END3D.loboDocFb);
  END3D.loboGroup.add(END3D.loboDoc);

  // Stainless-steel transorbital pick (orbitoclast) descending toward the eye
  END3D.loboPick = new THREE.Group();
  const pickShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.003, 0.42, 8), steelMat);
  const pickHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.022, 0.16, 8), steelMat);
  pickHandle.position.y = 0.26;
  END3D.loboPick.add(pickShaft, pickHandle);
  END3D.loboPick.position.set(0.04, 2.05, 0.02);
  END3D.loboGroup.add(END3D.loboPick);

  // Surgical mallet poised above the pick handle
  END3D.loboMallet = new THREE.Group();
  const mHead = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.18, 10), steelMat);
  mHead.rotation.z = Math.PI / 2;
  const mGrip = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.36, 8), steelMat);
  mGrip.position.set(0.20, 0, 0);
  mGrip.rotation.z = Math.PI / 2;
  END3D.loboMallet.add(mHead, mGrip);
  END3D.loboMallet.position.set(0.18, 2.45, 0.02);
  END3D.loboGroup.add(END3D.loboMallet);

  // =========================================================================
  // 5. LUMINOUS LIMBO STREET (King's Cross inspired) + SPIRAL OF MADNESS
  // =========================================================================
  END3D.voidGroup = new THREE.Group();
  END3D.voidGroup.visible = false;
  END3D.root.add(END3D.voidGroup);

  END3D.voidMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSpiral: { value: 0 }
    },
    vertexShader: `
      varying vec2 vXZ;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vXZ = wp.xz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uSpiral;
      varying vec2 vXZ;
      void main() {
        float r = length(vXZ);
        vec3 limboWhite = vec3(0.91, 0.93, 0.95);
        vec3 col = limboWhite;
        if (uSpiral > 0.005) {
          float ang = atan(vXZ.y, vXZ.x);
          float sw = sin(r * 0.42 - ang * 3.0 - uTime * 4.4);
          float band = smoothstep(-0.2, 0.65, sw);
          vec3 madCol = mix(vec3(0.10, 0.11, 0.16), vec3(0.84, 0.87, 0.90), band);
          col = mix(limboWhite, madCol, uSpiral * 0.82);
        }
        float fog = 1.0 - exp(-r * r * 0.00048);
        col = mix(col, limboWhite, clamp(fog, 0.0, 1.0));
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
  const voidFloor = new THREE.Mesh(new THREE.PlaneGeometry(460, 460), END3D.voidMat);
  voidFloor.rotation.x = -Math.PI / 2;
  END3D.voidGroup.add(voidFloor);

  // Calm, radiant alabaster-white existential limbo street (inspired by King's Cross in Deathly Hallows)
  END3D.limboGroup = new THREE.Group();
  const lRoadMat = new THREE.MeshStandardMaterial({ color: 0xe6eaee, roughness: 0.82 });
  const lWalkMat = new THREE.MeshStandardMaterial({ color: 0xf4f6f8, roughness: 0.78 });
  const lBldMat = new THREE.MeshStandardMaterial({ color: 0xf7f9fb, roughness: 0.75 });
  const lArchMat = new THREE.MeshStandardMaterial({ color: 0xe2e7ec, roughness: 0.7 });
  const lGlowMat = new THREE.MeshBasicMaterial({ color: 0xfffdf2 });

  const lRoad = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 160), lRoadMat);
  lRoad.rotation.x = -Math.PI / 2;
  lRoad.position.set(0, 0.03, -65);
  END3D.limboGroup.add(lRoad);

  for (const sx of [-5.2, 5.2]) {
    const walk = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.16, 160), lWalkMat);
    walk.position.set(sx, 0.08, -65);
    END3D.limboGroup.add(walk);
  }

  // Serene luminous facades, classical arches, benches & glowing streetlamps receding into white mist
  for (let z = 6; z >= -130; z -= 14) {
    for (const sx of [-1, 1]) {
      // Soft alabaster building silhouette
      const h = 8.5 + (Math.abs(z * 7) % 5);
      const bld = new THREE.Mesh(new THREE.BoxGeometry(6.5, h, 11.2), lBldMat);
      bld.position.set(sx * 10.2, h * 0.5, z);
      END3D.limboGroup.add(bld);

      // Clean white streetlamp with warm ethereal orb
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 4.4, 8), lArchMat);
      post.position.set(sx * 4.1, 2.2, z + 3.5);
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), lGlowMat);
      orb.position.set(sx * 4.1, 4.5, z + 3.5);
      END3D.limboGroup.add(post, orb);

      // Quiet park bench every other block
      if (Math.abs(z) % 28 === 0) {
        const seat = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.08, 2.2), lArchMat);
        seat.position.set(sx * 5.6, 0.52, z);
        const back = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.45, 2.2), lArchMat);
        back.position.set(sx * 5.88, 0.78, z);
        END3D.limboGroup.add(seat, back);
      }
    }
    // Delicate sunlit overhead glass/stone station-like arch every 28m
    if (Math.abs(z) % 28 === 0) {
      const archTop = new THREE.Mesh(new THREE.TorusGeometry(6.8, 0.16, 8, 28, Math.PI), lArchMat);
      archTop.position.set(0, 5.4, z);
      END3D.limboGroup.add(archTop);
    }
  }
  const limboSun = new THREE.PointLight(0xfffef8, 2.6, 95);
  limboSun.position.set(0, 18, -32);
  END3D.limboGroup.add(limboSun);
  END3D.voidGroup.add(END3D.limboGroup);

  // Swirling 3D Spiral of Madness container (populated with real monsters, bullies, doctors, Ancient One, imps & cherubs)
  END3D.madnessGroup = new THREE.Group();
  END3D.madnessGroup.visible = false;
  END3D.voidGroup.add(END3D.madnessGroup);
}

function mkStandaloneImp() {
  const g = new THREE.Group();
  const bd = new THREE.Mesh(new THREE.SphereGeometry(0.36, 8, 6), mBlood); bd.scale.set(0.9, 1.15, 0.8);
  const hd = new THREE.Mesh(new THREE.SphereGeometry(0.26, 7, 5), mBlood); hd.position.y = 0.48;
  for (const sx of [-0.13, 0.13]) {
    const hn = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.26, 4), mBlack);
    hn.position.set(sx, 0.72, 0); hn.rotation.z = -sx * 2.2; g.add(hn);
    const e = new THREE.Mesh(gEye, mEye); e.position.set(sx * 0.7, 0.50, 0.22); e.scale.setScalar(0.6); g.add(e);
  }
  const wL = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.26, 0.05), mBlack); wL.position.set(-0.44, 0.24, -0.08);
  const wR = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.26, 0.05), mBlack); wR.position.set(0.44, 0.24, -0.08);
  g.add(bd, hd, wL, wR);
  g.userData.wL = wL;
  g.userData.wR = wR;
  return g;
}

function populateMadnessSpiral() {
  if (END3D.madnessPopulated || !END3D.madnessGroup) return;
  END3D.madnessPopulated = true;
  END3D.madnessItems = [];

  const specs = [
    // Monsters
    { kind: 'asset', key: 'monster_stalker', scale: 1.05, rad: 6.2, zOff: -12, spd: 1.45, ph: 0.0 },
    { kind: 'asset', key: 'tentacle_head', scale: 1.15, rad: 4.8, zOff: -9.5, spd: -1.7, ph: 1.2 },
    { kind: 'asset', key: 'monster_stalker', scale: 0.95, rad: 7.4, zOff: -16, spd: 1.25, ph: 3.1 },
    // Bullies
    { kind: 'asset', key: 'delinquent_teen', scale: 1.05, rad: 5.4, zOff: -10.5, spd: 1.6, ph: 0.65 },
    { kind: 'asset', key: 'delinquent_teen', scale: 1.0, rad: 6.8, zOff: -14.5, spd: -1.35, ph: 2.4 },
    // Evil doctors & nurses
    { kind: 'asset', key: 'mad_doctor_v2', scale: 1.1, rad: 5.6, zOff: -11.5, spd: 1.5, ph: 1.85 },
    { kind: 'asset', key: 'mad_doctor_heavy', scale: 1.1, rad: 7.2, zOff: -15.5, spd: -1.2, ph: 4.1 },
    { kind: 'asset', key: 'monster_nurse', scale: 1.05, rad: 5.0, zOff: -10.0, spd: 1.75, ph: 5.1 },
    // The Ancient One looming in the center of the spiral
    { kind: 'asset', key: 'old_one_vortex', scale: 0.72, rad: 3.2, zOff: -18.5, spd: 0.85, ph: 0.4 },
    // Little demons / imps
    { kind: 'imp', scale: 1.35, rad: 4.2, zOff: -8.5, spd: 2.35, ph: 0.9 },
    { kind: 'imp', scale: 1.25, rad: 5.2, zOff: -11.0, spd: -2.15, ph: 2.9 },
    { kind: 'imp', scale: 1.4, rad: 4.6, zOff: -13.5, spd: 2.5, ph: 4.7 },
    // Cherubs
    { kind: 'cherub', scale: 1.3, rad: 4.4, zOff: -9.0, spd: -2.0, ph: 1.55 },
    { kind: 'cherub', scale: 1.25, rad: 5.8, zOff: -12.5, spd: 1.9, ph: 3.65 },
    { kind: 'cherub', scale: 1.35, rad: 4.9, zOff: -15.0, spd: -2.25, ph: 5.6 }
  ];

  for (const sp of specs) {
    let mesh = null;
    if (sp.kind === 'asset' && typeof cloneAsset === 'function' && typeof ASSETS !== 'undefined' && ASSETS[sp.key]) {
      mesh = cloneAsset(sp.key, sp.scale);
      if (mesh) mesh.traverse(o => { if (o.isSkinnedMesh) o.frustumCulled = false; });
    } else if (sp.kind === 'imp') {
      mesh = mkStandaloneImp();
      mesh.scale.setScalar(sp.scale);
    } else if (sp.kind === 'cherub' && typeof mkCherub === 'function') {
      mesh = mkCherub();
      mesh.scale.setScalar(sp.scale);
    }
    if (!mesh) {
      // Fallback twisted silhouette if an asset is still loading
      mesh = mkStandaloneImp();
      mesh.scale.setScalar(sp.scale);
    }
    const wrap = new THREE.Group();
    wrap.add(mesh);
    END3D.madnessGroup.add(wrap);
    END3D.madnessItems.push({ wrap, mesh, ...sp });
  }
}

function resetEndingScene() {
  if (END3D.root) END3D.root.visible = false;
  END3D.lastMumbleT = -1;
  END3D.lastZapT = -1;
  END3D.loboThudDone = false;
  END3D.lastStage = -1;
  if (typeof setEyelids === 'function') setEyelids(0);
  if (typeof vortexFx !== 'undefined') {
    vortexFx.amt = 0;
    vortexFx.useWorld = false;
  }
}

function attachEndingModels() {
  if (typeof ASSETS === 'undefined' || typeof cloneAsset !== 'function') return;
  const sjKey = ASSETS.mc_straitjacket ? 'mc_straitjacket' : ASSETS.mc_boy ? 'mc_boy' : null;
  const docKey = ASSETS.mad_doctor_v2 ? 'mad_doctor_v2' : ASSETS.mad_doctor_2 ? 'mad_doctor_2' : ASSETS.mad_doctor ? 'mad_doctor' : null;

  // 1. Padded Cell: real protagonist in straitjacket seated on the floor
  if (sjKey && END3D.cellPatient && !END3D.cellPatientModel) {
    const m = cloneAsset(sjKey, 1.0, 'Struggle');
    if (m) {
      m.traverse(o => { if (o.isSkinnedMesh) o.frustumCulled = false; });
      m.rotation.y = Math.PI; // face the psychiatrist at -Z
      m.position.set(0, -0.42, 0.08);
      // Bend hips/legs into seated posture if rigged bones are present
      m.traverse(o => {
        if (!o.isBone || !o.name) return;
        if (o.name === 'LeftUpLeg' || o.name === 'RightUpLeg') o.rotation.x -= 1.25;
        if (o.name === 'LeftLeg' || o.name === 'RightLeg') o.rotation.x += 0.95;
      });
      END3D.cellPatient.add(m);
      END3D.cellPatientModel = m;
      if (END3D.cellPatientFb) END3D.cellPatientFb.visible = false;
    }
  }

  // 2. Padded Cell: real Mad Doctor as the speaking psychiatrist
  if (docKey && END3D.cellDoc && !END3D.cellDocModel) {
    const m = cloneAsset(docKey, 1.0);
    if (m) {
      m.traverse(o => { if (o.isSkinnedMesh) o.frustumCulled = false; });
      END3D.cellDoc.add(m);
      END3D.cellDocModel = m;
      if (END3D.cellDocFb) END3D.cellDocFb.visible = false;
    }
  }

  // 3. Ice Bath: real monster_nurse orderlies
  if (ASSETS.monster_nurse && END3D.iceNurses.length) {
    for (const n of END3D.iceNurses) {
      if (!n.userData.model) {
        const m = cloneAsset('monster_nurse', 1.0);
        if (m) {
          m.traverse(o => { if (o.isSkinnedMesh) o.frustumCulled = false; });
          n.add(m);
          n.userData.model = m;
          if (n.userData.fb) n.userData.fb.visible = false;
        }
      }
    }
  }

  // 4. Electroshock Table: real protagonist in straitjacket lying face-up on the shock table
  if (sjKey && END3D.ectPatient && !END3D.ectPatientModel) {
    const m = cloneAsset(sjKey, 1.0, 'Struggle');
    if (m) {
      m.traverse(o => { if (o.isSkinnedMesh) o.frustumCulled = false; });
      m.rotation.x = -Math.PI / 2;
      m.position.set(0, 1.08, 0.95);
      END3D.ectPatient.add(m);
      END3D.ectPatientModel = m;
      if (END3D.ectPatientFb) END3D.ectPatientFb.visible = false;
    }
  }

  // 5. Lobotomy Room: real Mad Doctor looming directly overhead
  if (docKey && END3D.loboDoc && !END3D.loboDocModel) {
    const m = cloneAsset(docKey, 1.0);
    if (m) {
      m.traverse(o => { if (o.isSkinnedMesh) o.frustumCulled = false; });
      m.rotation.x = 0.78;
      m.position.set(0, -1.25, -0.55);
      END3D.loboDoc.add(m);
      END3D.loboDocModel = m;
      if (END3D.loboDocFb) END3D.loboDocFb.visible = false;
    }
  }
}

function updateEndingSequence(bt, dt) {
  buildEndingScene();
  attachEndingModels();
  D.visible = false;
  P.visible = false;
  if (typeof finaleCaptureGroup !== 'undefined') finaleCaptureGroup.visible = false;
  if (typeof bedGroup !== 'undefined') bedGroup.visible = false;
  END3D.root.visible = true;

  const ox = END3D.root.position.x;
  const oy = END3D.root.position.y;
  const oz = END3D.root.position.z;
  const s01 = v => { const c = Math.max(0, Math.min(1, v)); return c * c * (3 - 2 * c); };

  // Reset stage visibility
  END3D.cellGroup.visible = false;
  END3D.iceGroup.visible = false;
  END3D.ectGroup.visible = false;
  END3D.loboGroup.visible = false;
  END3D.voidGroup.visible = false;
  endingCamRoll = 0;

  let lids = 0;
  let spiralAmt = 0;

  if (bt < 6.0) {
    // STAGE 1: PADDED CELL — Seated in straitjacket, Psychiatrist speaking unintelligibly
    if (END3D.lastStage !== 1) {
      END3D.lastStage = 1;
      flash = 0.7;
      thump(0.5);
    }
    END3D.cellGroup.visible = true;
    scene.background.setHex(0x2a2924);
    scene.fog.color.setHex(0x2a2924);
    scene.fog.density = 0.04;
    hemi.intensity = 0.85;

    // Patient gently rocks back and forth in the straitjacket
    END3D.cellPatient.rotation.z = Math.sin(bt * 2.4) * 0.08;
    END3D.cellPatient.rotation.x = Math.sin(bt * 1.7) * 0.05;

    // Psychiatrist gestures & talks, but only muffled gibberish is heard
    END3D.cellDoc.rotation.z = Math.sin(bt * 2.1) * 0.05;
    END3D.cellDocJaw.scale.y = 0.4 + Math.abs(Math.sin(bt * 15)) * 1.4;
    if (bt - END3D.lastMumbleT > 0.34) {
      END3D.lastMumbleT = bt;
      playMuffledSpeech();
    }

    const u = s01(bt / 6.0);
    endingCamPos.set(ox + lerp(1.35, 0.75, u), oy + lerp(1.55, 1.38, u), oz + lerp(2.15, 1.75, u));
    endingCamLook.set(ox, oy + lerp(1.15, 1.65, u), oz + lerp(0.5, -1.15, u));
    if (bt > 5.5) lids = (bt - 5.5) / 0.5;
  } else if (bt < 10.5) {
    // STAGE 2: ICE BATH SHOCK TREATMENT
    const st = bt - 6.0;
    if (END3D.lastStage !== 2) {
      END3D.lastStage = 2;
      flash = 0.9;
      shake = 0.75;
      thump(0.8);
      if (typeof playFFSplash === 'function') playFFSplash();
    }
    END3D.iceGroup.visible = true;
    scene.background.setHex(0x162b36);
    scene.fog.color.setHex(0x162b36);
    scene.fog.density = 0.045;
    hemi.intensity = 1.05;

    for (let i = 0; i < END3D.iceChunks.length; i++) {
      END3D.iceChunks[i].position.y = 0.79 + Math.sin(bt * 8 + i) * 0.03;
      END3D.iceChunks[i].rotation.y += dt * 1.2;
    }
    // First-person plunged under the ice water and gasping up repeatedly
    const plunge = Math.sin(st * 2.2) > 0.15 ? 1 : 0;
    const targetY = plunge ? 0.62 : 1.08;
    const camY = oy + lerp(1.05, targetY, 0.85) + (Math.random() - 0.5) * 0.08;
    endingCamPos.set(ox + (Math.random() - 0.5) * 0.07, camY, oz + 0.35);
    endingCamLook.set(ox, oy + (plunge ? 0.55 : 1.55), oz - 1.1);
    endingCamRoll = Math.sin(st * 18) * 0.09;
    if ($('uwTint')) $('uwTint').style.opacity = plunge ? '0.88' : '0.28';
    if (st > 4.05) lids = (st - 4.05) / 0.45;
  } else if (bt < 15.0) {
    // STAGE 3: ELECTROSHOCK THERAPY (ECT)
    const st = bt - 10.5;
    if (END3D.lastStage !== 3) {
      END3D.lastStage = 3;
      if ($('uwTint')) $('uwTint').style.opacity = '0';
      flash = 1.0;
      shake = 0.95;
      playElectricZap();
    }
    END3D.ectGroup.visible = true;
    const zap = Math.sin(st * 28) > 0.35;
    END3D.ectLight.intensity = zap ? 8.5 : 0.45;
    scene.background.setHex(zap ? 0x263c4c : 0x101418);
    scene.fog.color.copy(scene.background);
    scene.fog.density = 0.038;
    hemi.intensity = zap ? 1.8 : 0.55;

    END3D.ectPatient.position.x = zap ? (Math.random() - 0.5) * 0.11 : 0;
    END3D.ectPatient.position.y = zap ? 0.05 : 0;
    END3D.ectHead.position.x = zap ? (Math.random() - 0.5) * 0.14 : 0;
    END3D.ectBody.position.y = 1.14 + (zap ? 0.06 : 0);
    for (let i = 0; i < END3D.ectArcs.length; i++) {
      END3D.ectArcs[i].visible = zap && (i % 2 === Math.floor(st * 24) % 2);
      END3D.ectArcs[i].rotation.z = Math.random() * Math.PI * 2;
    }
    if (zap && bt - END3D.lastZapT > 0.22) {
      END3D.lastZapT = bt;
      flash = 0.65;
      shake = 0.9;
      playElectricZap();
    }
    endingCamPos.set(ox + 1.15 + (Math.random() - 0.5) * 0.12, oy + 1.95 + (Math.random() - 0.5) * 0.12, oz + 1.15);
    endingCamLook.set(ox, oy + 1.18, oz - 0.45);
    endingCamRoll = zap ? (Math.random() - 0.5) * 0.22 : 0;
    if (st > 4.05) lids = (st - 4.05) / 0.45;
  } else if (bt < 20.8) {
    // STAGE 4: LOBOTOMY IMPLIED — Doctor overhead lowers orbitoclast + raises surgical mallet -> CUT TO BLACK
    const st = bt - 15.0;
    if (END3D.lastStage !== 4) {
      END3D.lastStage = 4;
      flash = 0.55;
      shake = 0.2;
    }
    END3D.loboGroup.visible = true;
    scene.background.setHex(0x1b2220);
    scene.fog.color.setHex(0x1b2220);
    scene.fog.density = 0.03;
    hemi.intensity = 1.15;

    // First-person lying flat on the operating table, staring straight up into the surgical lamp & Doctor's eyes
    endingCamPos.set(ox, oy + 1.25, oz);
    endingCamLook.set(ox, oy + 3.4, oz - 0.08);
    endingCamRoll = Math.sin(st * 1.4) * 0.03;

    // Orbitoclast tip descends slowly right toward the player's eye
    const descP = s01(st / 3.8);
    END3D.loboPick.position.set(0.03, lerp(2.15, 1.56, descP), 0.02);
    // Surgical mallet raises high, then strikes downward right before hard cut to black!
    if (st < 4.1) {
      const raiseP = s01((st - 2.2) / 1.7);
      END3D.loboMallet.position.set(0.16, lerp(2.38, 2.75, raiseP), 0.02);
      END3D.loboMallet.rotation.z = lerp(0, -0.42, raiseP);
    } else if (st < 4.45) {
      const strikeP = (st - 4.1) / 0.35;
      END3D.loboMallet.position.set(0.12, lerp(2.75, 1.88, strikeP), 0.02);
      END3D.loboMallet.rotation.z = lerp(-0.42, 0.18, strikeP);
    } else {
      // Hard cut to black on impact!
      lids = 1;
      if (!END3D.loboThudDone) {
        END3D.loboThudDone = true;
        thump(1.0);
        shake = 0.85;
      }
    }
  } else {
    // STAGE 5: LUMINOUS LIMBO STREET (King's Cross) -> SPIRAL OF MADNESS (ALL MEMORIES) -> CALM LIMBO -> BEGINS SPIRALING AGAIN
    const st = bt - 20.8; // 0 .. 20.2s
    if (END3D.lastStage !== 5) {
      END3D.lastStage = 5;
      shake = 0;
      flash = 0;
      populateMadnessSpiral();
    }
    END3D.voidGroup.visible = true;

    // Slow eyes opening into the radiant white limbo street
    if (st < 1.8) lids = 1 - s01(st / 1.8);
    else if (st > 19.2) lids = s01((st - 19.2) / 1.0);

    // 0.0..3.4s: Bright, tranquil white-pearl limbo street
    // 3.4..12.2s: Spiral of madness erupts with swirling distorted monsters, bullies, doctors, Ancient One, imps & cherubs — then diminishes
    // 12.2..16.5s: Returns to the serene, bright, empty limbo street
    // 16.5..20.2s: Begins spiraling all over again...
    if (st >= 3.4 && st < 5.0) {
      spiralAmt = s01((st - 3.4) / 1.6);
    } else if (st >= 5.0 && st < 9.6) {
      spiralAmt = 1.0;
    } else if (st >= 9.6 && st < 12.2) {
      spiralAmt = 1.0 - s01((st - 9.6) / 2.6);
    } else if (st >= 16.5) {
      spiralAmt = s01((st - 16.5) / 3.5) * 0.72;
    }

    // Sky & fog shift from radiant King's Cross white-pearl to moody vortex gray during the spiral, then back to pure white calm
    const limboSky = new THREE.Color(0xeef2f6);
    const madSky = new THREE.Color(0x525864);
    scene.background.copy(limboSky).lerp(madSky, spiralAmt * 0.75);
    scene.fog.color.copy(scene.background);
    scene.fog.density = lerp(0.015, 0.024, spiralAmt);
    hemi.color.setHex(0xffffff);
    hemi.groundColor.setHex(0xd8dfe6);
    hemi.intensity = lerp(1.85, 1.05, spiralAmt);

    if (END3D.voidMat) {
      END3D.voidMat.uniforms.uTime.value = bt;
      END3D.voidMat.uniforms.uSpiral.value = spiralAmt;
    }

    // Gentle drift down the luminous limbo street
    const camZOff = -st * 1.15;
    endingCamPos.set(ox, oy + 1.68, oz + camZOff);
    endingCamLook.set(ox, oy + 1.58, oz + camZOff - 22);
    endingCamRoll = spiralAmt * Math.sin(st * 2.1) * 0.19;

    // Animate all swirling, distorted memories of his life inside the spiral!
    if (END3D.madnessGroup) {
      END3D.madnessGroup.visible = spiralAmt > 0.015;
      if (END3D.madnessGroup.visible) {
        END3D.madnessGroup.position.set(0, 1.65, camZOff);
        for (let i = 0; i < END3D.madnessItems.length; i++) {
          const it = END3D.madnessItems[i];
          const ang = it.ph + st * it.spd * (0.85 + spiralAmt * 0.9);
          // As spiralAmt diminishes, radius shrinks inward and figures vanish into the vortex eye
          const r = it.rad * (0.28 + 0.72 * spiralAmt);
          const cx = Math.cos(ang) * r;
          const cy = Math.sin(ang) * (r * 0.58) + 0.65;
          const cz = it.zOff + Math.sin(st * 1.4 + it.ph) * 2.4;
          it.wrap.position.set(cx, cy, cz);
          it.wrap.rotation.set(
            Math.sin(st * 2.6 + it.ph) * 0.85 * spiralAmt,
            ang + st * 1.8,
            Math.cos(st * 3.1 + it.ph) * 0.95 * spiralAmt
          );
          // Grotesque non-uniform squash/stretch distortion while spinning, shrinking smoothly to 0 as spiral calms
          const warpX = 1.0 + Math.sin(st * 6.5 + it.ph) * 0.42 * spiralAmt;
          const warpY = 1.0 + Math.cos(st * 5.8 + it.ph * 1.7) * 0.48 * spiralAmt;
          const warpZ = 1.0 + Math.sin(st * 7.2 + it.ph * 2.3) * 0.36 * spiralAmt;
          const visS = Math.pow(spiralAmt, 0.75);
          it.wrap.scale.set(visS * warpX, visS * warpY, visS * warpZ);
          // Flap wings on imps & cherubs
          if (it.mesh.userData && it.mesh.userData.wL) {
            const fl = Math.sin(st * 18 + it.ph) * 0.6;
            it.mesh.userData.wL.rotation.z = 0.25 + fl;
            it.mesh.userData.wR.rotation.z = -0.25 - fl;
          }
        }
      }
    }
  }

  // Drive screen-space spiral vortex shader during Stage 5's madness spirals
  if (typeof vortexFx !== 'undefined') {
    if (spiralAmt > 0.005) {
      vortexFx.useWorld = false;
      vortexFx.x = 0.5;
      vortexFx.y = 0.5;
      vortexFx.amt = spiralAmt;
      vortexFx.scale = 1.65;
      vortexFx.time = bt * 1.35;
      vortexFx.dread = spiralAmt;
    } else {
      vortexFx.amt = 0;
      vortexFx.useWorld = false;
    }
  }

  if (typeof setEyelids === 'function') setEyelids(lids);
  $('vig').style.opacity = (bt >= 20.8 ? (0.12 + spiralAmt * 0.55) : 0.42).toFixed(2);
}

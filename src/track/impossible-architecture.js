// A second ward above the track. All perspective is baked at construction:
// neither the camera nor the sampled path ever passes through the false doors.
function impossibleArchitecturePlan(seg, biome, chapter, goal) {
  const jacob = biome === 'dream_jacob' && chapter === 'act2_1_jacob';
  const twisted = biome === 'twisted' && chapter === 'act4_2_twisted';
  if ((!jacob && !twisted) || seg.type !== 'straight' || seg.len < 24 ||
      seg.isBranchStart || seg.special || seg.edgeBiome || seg.mods ||
      seg.trackStart < 48 || seg.trackStart + seg.len > goal - 72) return [];

  // Leave the lights, arches and clocks at their existing stations.
  const depth = seg.trackStart / goal;
  const hand = Math.floor(seg.trackStart / 96) % 2 ? -1 : 1;
  const rooms = [];
  for (const repeat of [0,1]) {
    const s = seg.len * (.20 + repeat * .5) + (twisted ? 1.50 : 0);
    if (jacob) {
      // The same barred door recurs on the other side of gravity.
      rooms.push({s, x:0, width:6.4, height:2.05, y:5.67,
        drift:hand * depth * 1.45, inverted:depth >= .48 && !!repeat});
    } else {
      // Twin galleries disagree about the horizon, then trade places.
      for (const side of [-1,1]) {
        const mirrored = side === (repeat ? -hand : hand);
        rooms.push({s, x:side * 1.26, width:2.44, height:1.65, y:5.50,
          drift:side * (mirrored ? -1 : 1) * (.15 + .58 * depth), inverted:mirrored});
      }
    }
  }
  return rooms;
}

function buildWardGallery(batch, frame, room, light) {
  const {x, y, width, height, inverted, drift} = room;
  const up = inverted ? -1 : 1;
  const add = (key, dx, dy, z, w, h, d, color) =>
    batch.shape(frame, key, x + dx, y + up * dy, z, w, h, d, color);
  const iron = 0x877565, shadow = 0x201719;
  // A dark rear wall isolates the vanishing point from the real corridor.
  add('metal', 0, 0, -2.05, width, height, .06, shadow);
  // Compress five landings into two metres of real space. Narrowing the
  // steps faster than the ceiling creates a staircase with a false horizon.
  for (let i=0; i<5; i++) {
    const u = i/4, z = -1.72*u, cx = drift*u;
    const w = width * (1 - .76*u), h = height * (1 - .64*u);
    const base = -h*.5 + u*.10, top = h*.5 + u*.10;
    add('metal', cx, base+.065, z, w, .13, .45, iron);
    add('metal', cx, top-.05, z, w, .10, .45, iron);
    add('lightPanel', cx, top-.11, z+.13, w*.36, .068, .09, light);
    for (const side of [-1,1]) {
      const post = cx + side*(w*.5-.065);
      add('metal', post, (base+top)*.5, z, .13, h-.14, .35, iron);
      add('lightPanel', post, base+h*.56, z+.18, .04, h*.45, .025, light);
    }
    add('lightPanel', cx, base+.11, z+.23, w*.90, .024, .02, 0xb59a7a);
    if (i < 3) {
      // Short balusters make the inversion visible even in silhouette.
      for (const side of [-1,1]) {
        const rail = cx + side*w*.34;
        add('metal', rail, base+h*.24, z, .052, h*.42, .055, iron);
        add('lightPanel', rail, base+h*.45, z, .075, .07, .075, light);
      }
    }
  }
  add('metal', drift, .10, -1.99, width*.24, height*.36, .10, shadow);
  add('lightPanel', drift, .18, -1.92, .43, .19, .03, light);
  for (const bar of [-1,0,1]) add('metal', drift+bar*.11, .18, -1.89, .033, .21, .04, iron);
}

function buildImpossibleArchitecture(seg, biome) {
  const rooms = impossibleArchitecturePlan(seg, biome, activeStoryChapterId, GOAL);
  if (!rooms.length) return;
  const batch = new EnvironmentBatch();
  for (const s of new Set(rooms.map(room => room.s))) {
    const frame = urbanFrameAt(seg.sample(s));
    const sill = rooms[0].y - rooms[0].height*.5;
    batch.shape(frame, 'metal', 0, sill-.045, -.92, 10.94, .09, 2.38, 0x4c403b);
    // Echo the hospital strip lamps under each landing.
    for (const z of [-.25,-1.58]) {
      batch.shape(frame, 'metal', 0, sill-.108, z, 10.94, .04, .18, 0x352823);
    }
    batch.shape(frame, 'metal', 0, sill-.105, -.92, 2.70, .04, .44, 0x302927);
    for (const z of [-.84,-1.00]) {
      batch.shape(frame, 'lightPanel', 0, sill-.128, z, 2.46, .014, .07, 0xa2846f);
    }
    for (const x of [-3.55,3.55]) {
      batch.shape(frame, 'metal', x, sill+.96, -.92, .18, 1.96, 2.36, 0x574339);
    }
  }
  for (const room of rooms) {
    buildWardGallery(batch, urbanFrameAt(seg.sample(room.s)), room,
      biome === 'dream_jacob' ? 0xe2ba89 : 0xf58c60);
  }
  // Attached before ownTrackRoot: geometry follows normal retirement, shared
  // palette materials survive. No global list or per-frame work.
  const root = batch.finish(seg.group, 'impossible-architecture');
  root.visible = !reduceMotion && !reduceFlashes;
}

function syncImpossibleArchitecture() {
  for (const seg of segs) {
    const root = seg.group.children.find(o => o.name === 'impossible-architecture');
    if (root) root.visible = !reduceMotion && !reduceFlashes;
  }
}

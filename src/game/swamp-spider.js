// Campaign III.2 only. Keep all decisions on the obstacle so clearTrack()
// also discards commitments on death, checkpoint retry and chapter changes.
function swampSpiderPose(o, ds, runnerX) {
  // The ordinary runner caps at 26.5 m/s + 12 m/s of sprint. Even at that
  // speed, require >0.9 s of warning before contact. An unseen branch
  // (Infinity) or a late first sighting cannot arm a surprise strike.
  if (Number.isFinite(ds) && ds >= 36) o.warned = true;
  if (ds <= 22 && o.committed === undefined) {
    o.committed = !!o.warned && Math.abs(runnerX - o.x) < o.hw + .3;
  }
  const smooth = value => {
    const u = Math.max(0, Math.min(1, value));
    return u * u * (3 - 2 * u);
  };
  const lower = smooth((40 - ds) / 18);
  const decide = smooth((22 - ds) / 12);
  // At dt <= .05 a 38.5 m/s sweep can land just past the .90 m
  // contact window. Hold the pose through that frame before recoiling.
  const recoil = smooth((-ds - 1.2) / (o.hit ? 4 : 7));
  const reach = o.committed ? decide : 0;
  const phase = ds >= 40 ? 'observe' : ds > 22 ? 'approach' :
    ds < -1.2 ? 'recoil' : o.committed ? 'strike' : 'withdraw';
  // Bottom of the visible body. A slide is .75 m high and even the
  // continuous jump apex plus standing height stays below 3.65 m.
  const start = 2.75 - lower * .85;
  const bottom = start + ((o.committed ? 1 : 3.65) - start) * decide;
  return {
    phase, bottom: bottom + (2.75 - bottom) * recoil,
    gaze: Math.max(-1, Math.min(1, (runnerX - o.x) / 2.4)) * (1 - lower),
    spread: (.32 + lower * .36 + reach * .32 - (decide - reach) * .6) * (1 - recoil)
  };
}

function addSwampSpider(group, seg, s, x, spider, thread, body, abdomen, scale) {
  // Reuse the generated parts and the existing enemy random draws. Tuck
  // the abdomen and legs into the same depth as the contact box.
  const legs = spider.children.filter(part => part.isGroup);
  const eyes = new THREE.Group();
  const glints = spider.children.filter(part => part.geometry === gEye);
  for (const [i, eye] of glints.entries()) {
    const row = Math.floor(i / 2);
    eye.position.set((i % 2 ? -1 : 1) * [.079, .167, glints.length === 5 ? 0 : .117][row], [.02, .105, .177][row], row ? .387 : .451);
    eye.scale.setScalar(row ? .22 : .38);
    eyes.add(eye);
  }
  spider.add(eyes);
  spider.scale.z = 1;
  body.scale.set(.26, .375, .32);
  body.position.set(0, -.025, .13);
  abdomen.scale.set(.32, .34, .33);
  abdomen.position.set(0, -.025, -.2);
  // Four articulated pairs. gLegS is 1.1 units long, rising from the
  // origin at -.7 radians. Fold the tips inward on a missed approach.
  const pairs = legs.length / 2;
  for (const [i, leg] of legs.entries()) {
    const j = i % pairs;
    const side = i < pairs ? 1 : -1;
    leg.rotation.y = side === 1 ? 0 : Math.PI;
    leg.position.set(side * .12, .03 - j * .079, -.17 + j * .13);
    const knee = leg.children[0];
    const dx = .23 + j * .045, dy = .29 - j * .105;
    knee.rotation.z = .7 + Math.atan2(dy, dx);
    knee.scale.setScalar(Math.hypot(dx,dy) / 1.1);
    const tip = new THREE.Mesh(gLegS, mRimHigh);
    tip.position.set(dx,dy,0);
    const tx = .097 + j * .004, ty = -.22 + j * .022;
    tip.rotation.z = .7 + Math.atan2(ty,tx);
    tip.scale.setScalar(Math.hypot(tx,ty) / 1.1);
    leg.add(tip);
  }
  for (const side of [-1,1]) {
    const fang = new THREE.Mesh(gSpike, mRimHigh);
    fang.position.set(side * .088, -.228, .39);
    fang.rotation.z = Math.PI - side * .2;
    fang.scale.set(.35,.29,.35);
    spider.add(fang);
  }

  const o = {
    kind: 'swamp_spider', hw: .6 * scale, hd: .55,
    pacingBounds: { x, hw: .6 * scale, yb: 1, yt: 3.65 + .75 * scale },
    upd(o, dt, ds) {
      const pose = swampSpiderPose(o, ds, px);
      o.phase = pose.phase;
      o.yb = pose.bottom;
      o.yt = o.yb + .75 * scale;
      spider.position.y = thread.position.y = o.yb + .4 * scale;
      thread.scale.y = 9 - spider.position.y;
      eyes.position.x = reduceMotion ? 0 : pose.gaze * .052;
      for (const leg of legs) leg.scale.x = .5 + pose.spread * .5;
    }
  };
  addObs(group, seg, s, x, o);
  o.upd(o, 0, Infinity);
}

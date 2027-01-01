// Drive a generated encounter, including the real phone gesture handlers,
// game loop, camera and collision code. No injected obstacle or forced hit.
const assert = require('node:assert/strict');

module.exports = async (page, saveImage) => {
  await page.setViewportSize({width:390, height:844});
  const result = await page.evaluate(() => {
    window.requestAnimationFrame = () => 0;
    applyGraphicsQuality('low');
    difficultyMode = 'normal';
    const chapter = 'act3_2_swamp_escape';
    const frames = {};
    function swipe(dx, dy) {
      for (const type of ['touchstart','touchend']) {
        const end = type === 'touchend';
        const finger = new Touch({identifier:1, target:R.domElement,
          clientX:180 + (end ? dx : 0), clientY:440 + (end ? dy : 0)});
        R.domElement.dispatchEvent(new TouchEvent(type, {bubbles:true, changedTouches:[finger]}));
      }
    }
    function exercise(action) {
      start(12, false, chapter, {debug:true, seed:1, offset:500});
      const o = obs.find(o => o.kind === 'swamp_spider' && o.x > 0);
      if (!o || o.committed !== undefined) throw Error('Expected a fresh spider on the right');
      reduceMotion = action === 'slide';
      setView(action === 'slide');
      const distance = () => segDistFromPlayer(o.seg, o.s);
      function runTo(limit) {
        for (let i=0; i<300 && distance()>limit; i++) update(1/60);
        if (distance()>limit) throw Error('Missed spider in ' + action + ' at ' + limit);
      }
      function shot(label) {
        R.render(scene,cam);
        frames[label] = R.domElement.toDataURL('image/png');
      }
      swipe(85,0);
      runTo(52); swipe(0,90); // Clear the overhead beam before the spider.
      runTo(32);
      if (action === 'slide') {
        const before = [distance(), o.phase, o.yb, t];
        pauseGame(); update(.05); update(.05);
        if ([distance(),o.phase,o.yb,t].some((v,i)=>v!==before[i])) throw Error('Paused spider advanced');
        resumeGame();
      }
      if (action === 'early') swipe(-85,0);
      runTo(26);
      if (action === 'stand') shot('approach');
      runTo(18);
      if (action === 'late') swipe(-85,0);
      if (action === 'early') swipe(85,0);
      runTo(8);
      const phase = o.phase;
      if (action === 'slide') swipe(0,90);
      runTo(4);
      if (action !== 'late') shot(action);
      runTo(0);
      const spider = o.m.children[0];
      const body = spider.children[0];
      const bottom = spider.position.y + (body.position.y - body.scale.y) * spider.scale.y;
      const aligned = Math.abs(bottom - o.yb) < 1e-6 &&
        Math.abs(bottom + body.scale.y * 2 * spider.scale.y - o.yt) < 1e-6;
      const contact = {action, phase, aligned, hit:!!o.hit, lane, bottom, slide, dread};
      runTo(-3);
      if (o.phase !== 'recoil') throw Error('Expected recoil');
      return contact;
    }
    const contacts = ['stand','slide','early','late'].map(exercise);
    const original = obs.find(o => o.kind === 'swamp_spider');
    checkpointsEnabled = true;
    captureRunCheckpoint(1600);
    start(12, true, chapter, {debug:true});
    const retry = runTrace.checkpoint && runTrace.seed === 1 && runTrace.offset === 1600 &&
      !obs.includes(original) && obs.some(o => o.kind === 'swamp_spider' && o.committed === undefined);
    exitToMenu();
    return {contacts, frames, retry};
  });
  for (const [label,image] of Object.entries(result.frames)) saveImage('spider15-' + label + '.png', image);
  console.log('Swamp spider encounters:', JSON.stringify(result.contacts));
  assert.ok(result.retry);
  assert.ok(result.contacts.every(c => c.aligned));
  assert.deepEqual(result.contacts.map(c => c.phase), ['strike','strike','withdraw','strike']);
  assert.deepEqual(result.contacts.map(c => c.hit), [true,false,false,false]);
  assert.deepEqual(result.contacts.map(c => c.lane), [2,2,2,1]);
  assert.ok(result.contacts[1].slide > 0);
  assert.ok(Math.abs(result.contacts[0].dread - result.contacts[1].dread - .28) < .005);
};

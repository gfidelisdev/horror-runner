// The same generated path and encounter in both views, with live comfort
// changes while paused. Drive the actual runner and phone gesture handlers.
const assert = require('node:assert/strict');

module.exports = async (page, saveImage) => {
  await page.evaluate(() => new Promise(resolve => {
    const raf = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = () => 0;
    raf(() => resolve());
  }));
  await page.evaluate(async () => {
    // Finish pending title work before stepping the two chapters synchronously.
    await assetFocusPromise;
    assetFullPreload = true;
    for (const key of ['mc_boy','mc_straitjacket']) await assetQueue.request(key,0,true);
  });
  for (const mobile of [false, true]) {
    await page.setViewportSize(mobile ? {width:390, height:844} : {width:960, height:540});
    const results = await page.evaluate(mobile => {
      safeStorageSet('oldone-gfx', mobile ? 'low' : 'high');
      applySettings();
      resize(); // Viewport resize events can arrive after the synchronous simulation.
      if (R.domElement.width !== (mobile ? 390 : 960) || R.domElement.height !== (mobile ? 844 : 540))
        throw Error('Unexpected capture dimensions');
      const frames = {}, encounters = [];
      function swipe(dx, dy) {
        for (const type of ['touchstart','touchend']) {
          const end = type === 'touchend';
          const finger = new Touch({identifier:1, target:R.domElement,
            clientX:180 + (end ? dx : 0), clientY:300 + (end ? dy : 0)});
          R.domElement.dispatchEvent(new TouchEvent(type, {bubbles:true, changedTouches:[finger]}));
        }
      }
      const gallery = seg => seg.group.getObjectByName('impossible-architecture');
      function capture(label) {
        R.render(scene,cam);
        const pose = [...cam.position.toArray(), ...cam.quaternion.toArray(), cam.fov];
        console.log('[smoke] ' + JSON.stringify({label,pose,metres:runPosition(),calls:R.info.render.calls}));
        if (!pose.every(Number.isFinite)) throw Error('Invalid camera in ' + label);
        frames[label] = R.domElement.toDataURL('image/png');
      }
      for (const [level,chapter,offset,name] of [
        [7,'act2_1_jacob',1250,'jacob'], [2,'act4_2_twisted',1980,'twisted']
      ]) {
        start(level,false,chapter,{debug:true,seed:62,offset});
        const first = curSeg, root = gallery(first);
        if (!root?.visible || root.userData.batches !== 2 || root.userData.triangles > 3000)
          throw Error('Missing or costly gallery in ' + chapter);
        const bounds = new THREE.Box3().setFromObject(root);
        if (!(bounds.min.y >= 4.5)) throw Error('Low lintel in ' + chapter);
        let disposed = 0;
        for (const mesh of root.children) mesh.geometry.addEventListener('dispose', () => disposed++);
        const cases = [];
        for (const fp of [false,true]) {
          if (fp) {
            retryRun();
            if (disposed !== 2 || curSeg === first || !gallery(curSeg)?.visible)
              throw Error('Gallery did not retire and rebuild');
          }
          const label = name + (fp ? '-1p' : '-3p');
          const o = obs[0];
          if (segDistFromPlayer(o.seg,o.s) !== 24 || !gallery(o.seg)) throw Error('Unexpected encounter');
          // Start from a clean view, independent of title loading time and
          // the previous chapter's roll. The real update sets the camera.
          cam.position.set(0,0,0);
          cam.up.set(0,1,0);
          cam.quaternion.identity();
          camB = 1;
          eyeY = fp ? 2.15 : 1.7;
          setView(fp);
          for (let i=0; i<37; i++) {
            update(1/60);
            if (camB !== 1 || !Number.isFinite(eyeY) || !Number.isFinite(spiralRoll))
              throw Error('Invalid camera transition in '+label+' at frame '+(i+1)+': '+[camB,eyeY,spiralRoll]);
          }
          capture(label);
          const position = runPosition();
          pauseGame();
          const control = $(fp ? 'setReduceMotion' : 'setReduceFlashes');
          control.click();
          update(.05);
          if (!paused || runPosition() !== position || segs.some(s => gallery(s)?.visible))
            throw Error('Pause or comfort setting ignored');
          capture(label+'-comfort');
          if (!fp) control.click();
          resumeGame();
          // Retry clears the resume grace timer. Seed 62 puts a spider on
          // the left in both chapters. Compare standing and sliding there.
          retryRun();
          if (gallery(curSeg).visible === fp) throw Error('Retry lost comfort setting');
          const target = obs[0];
          if (target.x !== -2.4 || target.s !== o.s) throw Error('Encounter changed');
          const remaining = () => segDistFromPlayer(target.seg,target.s);
          swipe(-85,0);
          let slid = false;
          for (let i=0; i<200 && remaining()>-2; i++) {
            if (fp && !slid && remaining()<5) { swipe(0,90); slid = true; }
            const before = runPosition();
            update(1/60);
            const step = runPosition() - before;
            if (!(step > 0 && step < .5)) throw Error('Discontinuous track');
          }
          if (remaining()>-2 || curSeg !== target.seg || (fp && !slide)) throw Error('Crossing failed');
          cases.push({position, lane, hit:!!target.hit, dread});
          if (fp) control.click();
        }
        encounters.push({name, clearance:bounds.min.y, cases});
        exitToMenu();
        if (scene.getObjectByName('impossible-architecture')) throw Error('Stale gallery');
        start(level,false,null,{debug:true,seed:62,offset});
        if (segs.some(gallery)) throw Error('Classic received story art');
      }
      exitToMenu();
      return {frames, encounters};
    },mobile);
    for (const [label,img] of Object.entries(results.frames)) {
      saveImage('architecture17-' + (mobile ? 'mobile-' : '') + label + '.png', img);
    }
    for (const [label,img] of Object.entries(results.frames)) {
      if (!label.endsWith('-comfort')) assert.ok(img !== results.frames[label+'-comfort'], label);
    }
    console.log('Ward galleries:',JSON.stringify(results.encounters));
    for (const {name,cases:[stand,slide]} of results.encounters) {
      assert.equal(stand.position,slide.position);
      assert.equal(stand.lane,0);
      assert.equal(slide.lane,stand.lane);
      assert.ok(stand.hit && !slide.hit && stand.dread > slide.dread, name);
    }
  }
};

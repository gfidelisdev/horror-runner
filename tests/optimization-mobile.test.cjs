const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');

const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
const plain = v => JSON.parse(JSON.stringify(v));

function perfContext(overrides = {}) {
  let dpr = 2;
  const ctx = vm.createContext({
    R: {
      getPixelRatio: () => dpr,
      setPixelRatio: n => { dpr = n; },
      domElement: { width: 800, height: 600 },
      info: { render: { calls: 8, triangles: 90 } }
    },
    devicePixelRatio: 2,
    document: { hidden: false },
    state: 'play',
    paused: false,
    immortal: false,
    location: { search: '' },
    $: () => null,
    assetLoadingStats: () => ({ ready: 1 }),
    trackResourceStats: () => ({ roots: 1 }),
    ...overrides
  });
  vm.runInContext(read('src/game/performance.js'), ctx);
  return { ctx, run: code => vm.runInContext(code, ctx) };
}

test('computeResponsiveBaseFov scales narrow portrait viewports while preserving 16:9 and desktop FOV', () => {
  const { run } = perfContext();
  assert.equal(run('computeResponsiveBaseFov(16 / 9)'), 68);
  assert.equal(run('computeResponsiveBaseFov(1)'), 68);
  assert.equal(run('computeResponsiveBaseFov(9 / 16)'), 84);
  const tallPhone = run('computeResponsiveBaseFov(390 / 844)');
  assert.ok(tallPhone > 84 && tallPhone <= 92, `expected 84 < ${tallPhone} <= 92`);
  const ultraNarrow = run('computeResponsiveBaseFov(320 / 900)');
  assert.equal(ultraNarrow, 92);
  assert.equal(run('computeResponsiveBaseFov(NaN)'), 68);
});

test('defaultGraphicsQualityMode defaults to auto on coarse-pointer touch devices and high on desktop', () => {
  const touch = perfContext({
    matchMedia: q => ({ matches: q === '(pointer: coarse)' })
  });
  assert.equal(touch.run('defaultGraphicsQualityMode()'), 'auto');

  const desktop = perfContext({
    matchMedia: () => ({ matches: false })
  });
  assert.equal(desktop.run('defaultGraphicsQualityMode()'), 'high');
});

test('performanceStats reports vortexTargets allocation state', () => {
  const { ctx, run } = perfContext();
  assert.deepEqual(plain(run('performanceStats().vortexTargets')), {
    allocated: false,
    width: 0,
    height: 0
  });
  ctx._vortexRT = { width: 640, height: 360 };
  ctx._monsterRT = { width: 640, height: 360 };
  assert.deepEqual(plain(run('performanceStats().vortexTargets')), {
    allocated: true,
    width: 640,
    height: 360
  });
});

test('bootstrap preloadScripts injects preload links and preserves sequential script loading', async () => {
  const preloadLinks = [];
  const loadOrder = [];
  let initCalled = false;
  const manifest = [{ src: 'src/a.js' }, { src: 'src/b.js' }];
  const fakeDoc = {
    documentElement: { dataset: {} },
    head: {
      appendChild(el) {
        if (el.tagName === 'LINK') {
          preloadLinks.push(el);
        } else if (el.tagName === 'SCRIPT') {
          loadOrder.push(el.src);
          setImmediate(() => el.onload && el.onload());
        }
      }
    },
    getElementById(id) {
      if (id === 'game-script-manifest') return { textContent: JSON.stringify(manifest) };
      return { hidden: false, textContent: '', inert: false, addEventListener() {} };
    },
    createElement(tag) {
      return { tagName: tag.toUpperCase(), remove() {} };
    }
  };
  const ctx = vm.createContext({
    document: fakeDoc,
    window: {
      location: { hostname: 'example.github.io', search: '' },
      addEventListener() {},
      removeEventListener() {}
    },
    location: { hostname: 'example.github.io', search: '', reload() {} },
    HTMLLinkElement: function HTMLLinkElement() {},
    initializeGame() { initCalled = true; },
    setTimeout,
    clearTimeout,
    setImmediate,
    console
  });
  vm.runInContext(read('src/bootstrap.js'), ctx);
  // Drain the two mocked script load events in order, independent of CPU load.
  assert.deepEqual(loadOrder, ['src/a.js']);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(initCalled, false);
  assert.deepEqual(loadOrder, ['src/a.js','src/b.js']);
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(
    preloadLinks.map(el => ({ tag: el.tagName, rel: el.rel, as: el.as, href: el.href })),
    [
      { tag: 'LINK', rel: 'preload', as: 'script', href: 'src/a.js' },
      { tag: 'LINK', rel: 'preload', as: 'script', href: 'src/b.js' }
    ]
  );
  assert.deepEqual(loadOrder, ['src/a.js', 'src/b.js']);
  assert.equal(initCalled, true);
  assert.equal(fakeDoc.documentElement.dataset.gameReady, 'true');
});

test('Cloud Walk flight velocities use var to avoid Chromium JIT NaN miscompilation', () => {
  const stateSrc = read('src/state.js');
  assert.match(stateSrc, /\bvar\s+flyVx\s*=\s*0\s*,\s*flyVy\s*=\s*0\s*;/);
});

test('releaseVortexPostTargets disposes offscreen render targets and frost refreshes texture binding', () => {
  const mainSrc = read('src/main.js');
  const flowSrc = read('src/game/flow.js');
  const frostSrc = read('src/track/frost.js');

  assert.match(flowSrc, /releaseVortexPostTargets\(\)/);
  assert.match(frostSrc, /u\.picture\.value\s*=\s*_vortexRT\.texture/);

  const start = mainSrc.indexOf('function releaseVortexPostTargets()');
  assert.ok(start >= 0, 'releaseVortexPostTargets must exist in src/main.js');
  const end = mainSrc.indexOf('\nconst _vortexProj', start);
  const fnSrc = mainSrc.slice(start, end);

  const disposed = [];
  const ctx = vm.createContext({
    _vortexRT: { dispose() { disposed.push('vortexRT'); } },
    _monsterRT: { dispose() { disposed.push('monsterRT'); } },
    _vortexPostScene: {
      traverse(fn) { fn({ geometry: { dispose() { disposed.push('quadGeo'); } } }); }
    },
    _vortexPostMat: { dispose() { disposed.push('postMat'); } },
    _vortexPostCam: { isCam: true }
  });
  vm.runInContext(fnSrc + '\nreleaseVortexPostTargets();', ctx);
  assert.deepEqual(disposed, ['vortexRT', 'monsterRT', 'quadGeo', 'postMat']);
  assert.equal(ctx._vortexRT, null);
  assert.equal(ctx._monsterRT, null);
  assert.equal(ctx._vortexPostScene, null);
  assert.equal(ctx._vortexPostMat, null);
  assert.equal(ctx._vortexPostCam, null);
});

test('input.js handles visualViewport resize, orientationchange, and visibilitychange auto-pause', () => {
  const inputSrc = read('src/game/input.js');
  assert.match(inputSrc, /visualViewport/);
  assert.match(inputSrc, /addEventListener\(\s*['"]orientationchange['"]/);
  assert.match(inputSrc, /addEventListener\(\s*['"]visibilitychange['"]/);
  assert.match(inputSrc, /document\.hidden/);
  assert.match(inputSrc, /pauseGame\(\)/);
});

test('mobile CSS guarantees 44px touch targets for HUD buttons and separates HUD cues from banners', () => {
  const css = read('styles/main.css');
  assert.match(css, /@media\s*\(pointer:\s*coarse\)[\s\S]*#muteHudBtn[\s\S]*min-width:\s*44px;[\s\S]*min-height:\s*44px;/);
  assert.match(css, /@media\s*\(pointer:\s*coarse\)[\s\S]*#tutBanner\s*\{\s*bottom:\s*calc\(84px/);
  assert.match(css, /@media\s*\(max-height:\s*480px\)[\s\S]*#horrorCue,\s*#memoryCue/);
  assert.match(css, /@media\s*\(max-height:\s*480px\)[\s\S]*#forkTouchZones/);
});

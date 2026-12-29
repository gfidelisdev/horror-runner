// Full-build startup check with the same pinned Three.js version as index.html.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

(async () => {
  const root = path.resolve(__dirname, '../dist');
  const threeRoot = path.resolve(path.dirname(require.resolve('three')), '..');
  const mime = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css',
    '.json': 'application/json', '.glb': 'model/gltf-binary', '.png': 'image/png', '.jpg': 'image/jpeg' };
  const server = http.createServer((req, res) => {
    const pathname = new URL(req.url, 'http://localhost').pathname;
    const file = path.resolve(root, '.' + (pathname === '/' ? '/index.html' : pathname));
    if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
      res.writeHead(404).end(); return;
    }
    res.setHeader('Content-Type', mime[path.extname(file)] || 'application/octet-stream');
    fs.createReadStream(file).pipe(res);
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  let browser;
  try {
    browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'] });
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    // No CDN availability dependency in CI; serve byte-equivalent pinned Three scripts.
    await page.route(/^https:\/\/(cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net)\//, async route => {
      const p = new URL(route.request().url()).pathname;
      const file = p.includes('/three.min.js') ? 'build/three.min.js' : p.slice(p.indexOf('/examples/') + 1);
      await route.fulfill({ path: path.join(threeRoot, file), contentType: 'application/javascript' });
    });
    await page.goto('http://127.0.0.1:' + server.address().port + '/', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => document.documentElement.dataset.gameReady, null, { timeout: 90000 });
    const readiness = await page.evaluate(() => ({
      ready: document.documentElement.dataset.gameReady,
      detail: document.getElementById('bootDetail').textContent
    }));
    assert.equal(readiness.ready, 'true', readiness.detail + '\n' + errors.join('\n'));
    assert.equal(await page.locator('#customWrap').count(), 0);
    await page.locator('#go').evaluate(button => button.click());
    assert.equal(await page.evaluate(() => state), 'play');
    await page.waitForTimeout(500);
    assert.deepEqual(errors, []);
    console.log('Pages started and classic run entered play state.');
  } finally {
    if (browser) await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
})().catch(error => { console.error(error); process.exitCode = 1; });

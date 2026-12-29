// Build the static Pages artifact without editor/server-only functionality.
const fs = require('node:fs');
const path = require('node:path');
const MANIFEST = /(<script type="application\/json" id="game-script-manifest">)([\s\S]*?)(<\/script>)/;
const DEV_BLOCK = /<!-- DEV_ONLY_BEGIN -->[\s\S]*?<!-- DEV_ONLY_END -->/g;

function buildPages(root, out) {
  root = path.resolve(root);
  out = path.resolve(out);
  if (out === root || !out.startsWith(root + path.sep)) throw new Error('Output must be a subdirectory of the project');
  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(out, { recursive: true });
  for (const name of ['index.html', 'assets-data.js', 'styles', 'src', 'assets']) {
    fs.cpSync(path.join(root, name), path.join(out, name), { recursive: true });
  }
  const file = path.join(out, 'index.html');
  let html = fs.readFileSync(file, 'utf8').replace(DEV_BLOCK, '');
  const match = html.match(MANIFEST);
  if (!match) throw new Error('Game script manifest missing');
  const entries = JSON.parse(match[2]);
  for (const { src, devOnly } of entries) {
    if (devOnly) {
      fs.rmSync(path.join(out, src.split('?')[0]), { force: true });
    } else if (!/^https:\/\//.test(src) && !fs.existsSync(path.join(out, src.split('?')[0]))) {
      throw new Error('Missing script in Pages artifact: ' + src);
    }
  }
  html = html.replace(MANIFEST, (_, before, body, after) =>
    before + '\n' + JSON.stringify(entries.filter(e => !e.devOnly), null, 2) + '\n  ' + after);
  fs.rmSync(path.join(out, 'src/editor.js'), { force: true });
  fs.rmSync(path.join(out, 'assets/maps'), { recursive: true, force: true });
  if (!fs.existsSync(path.join(out, 'src/bootstrap.js'))) throw new Error('Bootstrap missing');
  if (/DEV_ONLY_(BEGIN|END)|id="customWrap"|href="\/level-editor"|href="\/manage-levels"/.test(html)) {
    throw new Error('Editor-only HTML leaked into Pages');
  }
  fs.writeFileSync(file, html);
  fs.writeFileSync(path.join(out, '.nojekyll'), '');
}
if (require.main === module) {
  const root = path.resolve(__dirname, '..');
  buildPages(root, path.join(root, 'dist'));
  console.log('Pages artifact built at dist/');
}
module.exports = { buildPages };

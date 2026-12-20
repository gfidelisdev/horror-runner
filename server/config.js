// Server paths, limits, and MIME configuration
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const PORT = Number(process.env.PORT) || 8080;

const PATHS = {
  root: ROOT,
  mapsDir: path.join(ROOT, 'assets', 'maps'),
  editorDir: path.join(ROOT, 'assets', 'maps', 'editor'),
  customAssetsDir: path.join(ROOT, 'assets', 'custom'),
  customTexturesDir: path.join(ROOT, 'assets', 'custom', 'textures'),
  manifestFile: path.join(ROOT, 'assets', 'maps', 'manifest.json'),
  customAssetsFile: path.join(ROOT, 'assets', 'maps', 'custom-assets.json'),
  customTexturesFile: path.join(ROOT, 'assets', 'maps', 'custom-textures.json')
};

const LIMITS = {
  maxLevelBytes: 100 * 1024 * 1024,
  maxTextureBytes: 15 * 1024 * 1024,
  maxAssetBytes: 50 * 1024 * 1024,
  maxJsonBytes: 10 * 1024 * 1024
};

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm'
};

function ensureDirectories() {
  fs.mkdirSync(PATHS.editorDir, { recursive: true });
  fs.mkdirSync(PATHS.customAssetsDir, { recursive: true });
  fs.mkdirSync(PATHS.customTexturesDir, { recursive: true });
}

module.exports = { PORT, PATHS, LIMITS, MIME, ensureDirectories };

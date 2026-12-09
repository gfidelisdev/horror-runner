// JSON file persistence for level manifests, editor levels, custom assets, and custom textures
const fs = require('fs');
const path = require('path');
const { PATHS } = require('./config');

function readJson(filePath, fallback) {
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return fallback;
  }
}

function writeJson(filePath, data) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
}

const readManifest = () => readJson(PATHS.manifestFile, { overrides: {}, custom: [] });
const writeManifest = data => writeJson(PATHS.manifestFile, data);

const readCustomAssets = () => readJson(PATHS.customAssetsFile, {});
const writeCustomAssets = data => writeJson(PATHS.customAssetsFile, data);

const readCustomTextures = () => readJson(PATHS.customTexturesFile, {});
const writeCustomTextures = data => writeJson(PATHS.customTexturesFile, data);

function listEditorLevels() {
  const files = fs.readdirSync(PATHS.editorDir).filter(f => f.endsWith('.json'));
  return files
    .map(file => {
      const d = readJson(path.join(PATHS.editorDir, file), null);
      if (!d) return null;
      return {
        id: d.id,
        name: d.name || d.id,
        biome: d.biome || 'alley',
        nodes: (d.nodes || []).length,
        props: (d.props || []).length,
        enemies: (d.enemies || []).length
      };
    })
    .filter(Boolean);
}

function editorLevelPath(id) {
  return path.join(PATHS.editorDir, `${id}.json`);
}

module.exports = {
  readJson,
  writeJson,
  readManifest,
  writeManifest,
  readCustomAssets,
  writeCustomAssets,
  readCustomTextures,
  writeCustomTextures,
  listEditorLevels,
  editorLevelPath
};

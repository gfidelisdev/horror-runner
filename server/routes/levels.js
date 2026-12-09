// API routes for custom/replaced .glb levels (/api/levels*)
const fs = require('fs');
const path = require('path');
const { PATHS, LIMITS } = require('../config');
const { sendJson, sanitizeId, clampNumber, readBodyBuffer } = require('../http');
const { readManifest, writeManifest } = require('../storage');

async function handleLevelsRoutes(req, res, pathname, query) {
  if (req.method === 'GET' && pathname === '/api/levels') {
    sendJson(res, 200, readManifest());
    return true;
  }

  if (req.method === 'POST' && pathname === '/api/levels/upload') {
    const mode = query.mode === 'new' ? 'new' : 'replace';
    const id = sanitizeId(query.id);
    if (!id) {
      sendJson(res, 400, { error: 'Invalid or missing level id (use a-z, 0-9, _, -).' });
      return true;
    }
    try {
      const buf = await readBodyBuffer(req, LIMITS.maxLevelBytes);
      if (!buf.length) {
        sendJson(res, 400, { error: 'Empty file upload.' });
        return true;
      }
      const fileName = `${id}.glb`;
      fs.writeFileSync(path.join(PATHS.mapsDir, fileName), buf);
      const relUrl = `assets/maps/${fileName}`;
      const manifest = readManifest();
      if (mode === 'replace') {
        manifest.overrides[id] = { url: relUrl, updatedAt: new Date().toISOString(), bytes: buf.length };
      } else {
        const entry = {
          id,
          name: String(query.name || id).slice(0, 60),
          biome: String(query.biome || 'alley'),
          charForm: String(query.charForm || 'adult'),
          pursuer: String(query.pursuer || 'eldritch'),
          goal: clampNumber(query.goal, 2000, 500, 10000),
          url: relUrl,
          updatedAt: new Date().toISOString(),
          bytes: buf.length
        };
        const idx = manifest.custom.findIndex(c => c.id === id);
        if (idx >= 0) manifest.custom[idx] = entry;
        else manifest.custom.push(entry);
      }
      writeManifest(manifest);
      sendJson(res, 200, { ok: true, id, url: relUrl, manifest });
    } catch (err) {
      if (err.statusCode === 413) {
        res.writeHead(413);
        res.end('File too large');
      } else {
        sendJson(res, 500, { error: 'Failed to upload level.' });
      }
    }
    return true;
  }

  if (req.method === 'DELETE' && pathname.startsWith('/api/levels/')) {
    const id = sanitizeId(decodeURIComponent(pathname.slice('/api/levels/'.length)));
    if (!id) {
      sendJson(res, 400, { error: 'Invalid id' });
      return true;
    }
    const manifest = readManifest();
    delete manifest.overrides[id];
    manifest.custom = manifest.custom.filter(c => c.id !== id);
    writeManifest(manifest);
    const glbPath = path.join(PATHS.mapsDir, `${id}.glb`);
    if (fs.existsSync(glbPath)) fs.unlinkSync(glbPath);
    sendJson(res, 200, { ok: true, manifest });
    return true;
  }

  return false;
}

module.exports = { handleLevelsRoutes };

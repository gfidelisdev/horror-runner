// API routes for 3D Level Editor JSON levels (/api/editor-levels*)
const fs = require('fs');
const { LIMITS } = require('../config');
const { sendJson, sanitizeId, readBodyBuffer } = require('../http');
const {
  readJson,
  writeJson,
  readCustomAssets,
  readCustomTextures,
  listEditorLevels,
  editorLevelPath
} = require('../storage');

async function handleEditorLevelRoutes(req, res, pathname) {
  if (req.method === 'GET' && pathname === '/api/editor-levels') {
    sendJson(res, 200, {
      levels: listEditorLevels(),
      customAssets: readCustomAssets(),
      customTextures: readCustomTextures()
    });
    return true;
  }

  if (!pathname.startsWith('/api/editor-levels/')) return false;
  const id = sanitizeId(decodeURIComponent(pathname.slice('/api/editor-levels/'.length)));

  if (req.method === 'GET') {
    const fp = editorLevelPath(id);
    if (!id || !fs.existsSync(fp)) {
      sendJson(res, 404, { error: 'Level not found' });
      return true;
    }
    sendJson(res, 200, readJson(fp, {}));
    return true;
  }

  if (req.method === 'POST') {
    if (!id) {
      sendJson(res, 400, { error: 'Invalid level id' });
      return true;
    }
    try {
      const buf = await readBodyBuffer(req, LIMITS.maxJsonBytes);
      const data = JSON.parse(buf.toString('utf8'));
      data.id = id;
      writeJson(editorLevelPath(id), data);
      sendJson(res, 200, { ok: true, id });
    } catch (err) {
      if (err.statusCode === 413) {
        res.writeHead(413);
        res.end('Payload too large');
      } else {
        sendJson(res, 400, { error: 'Invalid JSON payload' });
      }
    }
    return true;
  }

  if (req.method === 'DELETE') {
    const fp = editorLevelPath(id);
    if (id && fs.existsSync(fp)) fs.unlinkSync(fp);
    sendJson(res, 200, { ok: true });
    return true;
  }

  return false;
}

module.exports = { handleEditorLevelRoutes };

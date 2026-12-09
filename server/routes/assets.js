// API routes for custom 3D assets (.glb) and custom road/surface textures
const fs = require('fs');
const path = require('path');
const { PATHS, LIMITS } = require('../config');
const { sendJson, sanitizeId, clampNumber, readBodyBuffer } = require('../http');
const {
  readCustomAssets,
  writeCustomAssets,
  readCustomTextures,
  writeCustomTextures
} = require('../storage');

async function handleAssetRoutes(req, res, pathname, query) {
  if (req.method === 'GET' && pathname === '/api/custom-assets') {
    sendJson(res, 200, readCustomAssets());
    return true;
  }

  if (req.method === 'GET' && pathname === '/api/custom-textures') {
    sendJson(res, 200, readCustomTextures());
    return true;
  }

  if (req.method === 'POST' && pathname === '/api/textures/upload') {
    const key = sanitizeId(query.key);
    if (!key) {
      sendJson(res, 400, { error: 'Invalid texture key (use a-z, 0-9, _, -).' });
      return true;
    }
    const rawExt = String(query.ext || 'png').trim().toLowerCase();
    const ext = (rawExt === 'jpg' || rawExt === 'jpeg') ? 'jpg' : 'png';
    const rot = Number(query.rot) || 0;
    const ru = clampNumber(query.ru, 1, .1, 32);
    const rv = clampNumber(query.rv, 1, .1, 32);
    try {
      const buf = await readBodyBuffer(req, LIMITS.maxTextureBytes);
      if (!buf.length) {
        sendJson(res, 400, { error: 'Empty texture file.' });
        return true;
      }
      const fileName = `${key}.${ext}`;
      fs.writeFileSync(path.join(PATHS.customTexturesDir, fileName), buf);
      const relUrl = `assets/custom/textures/${fileName}`;
      const textures = readCustomTextures();
      textures[key] = { label: key, url: relUrl, rot, ru, rv };
      writeCustomTextures(textures);
      sendJson(res, 200, { ok: true, key, def: textures[key], textures });
    } catch (err) {
      if (err.statusCode === 413) {
        res.writeHead(413);
        res.end('Texture too large');
      } else {
        sendJson(res, 500, { error: 'Failed to upload texture.' });
      }
    }
    return true;
  }

  if (req.method === 'POST' && pathname === '/api/assets/upload') {
    const key = sanitizeId(query.key);
    if (!key) {
      sendJson(res, 400, { error: 'Invalid asset key (use a-z, 0-9, _, -).' });
      return true;
    }
    try {
      const buf = await readBodyBuffer(req, LIMITS.maxAssetBytes);
      if (!buf.length) {
        sendJson(res, 400, { error: 'Empty asset file.' });
        return true;
      }
      const fileName = `${key}.glb`;
      fs.writeFileSync(path.join(PATHS.customAssetsDir, fileName), buf);
      const relUrl = `assets/custom/${fileName}`;
      const h = clampNumber(query.h, 3.0, .2, 30);
      const w = clampNumber(query.w, 3.0, .2, 30);
      const assets = readCustomAssets();
      assets[key] = [relUrl, h, w];
      writeCustomAssets(assets);
      sendJson(res, 200, { ok: true, key, def: assets[key], assets });
    } catch (err) {
      if (err.statusCode === 413) {
        res.writeHead(413);
        res.end('Asset too large');
      } else {
        sendJson(res, 500, { error: 'Failed to upload asset.' });
      }
    }
    return true;
  }

  return false;
}

module.exports = { handleAssetRoutes };

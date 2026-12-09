// Central HTTP request router with static file fallback
const path = require('path');
const url = require('url');
const { PATHS } = require('../config');
const { serveFile, sendJson } = require('../http');
const { handlePageRoutes } = require('./pages');
const { handleLevelsRoutes } = require('./levels');
const { handleEditorLevelRoutes } = require('./editor-levels');
const { handleAssetRoutes } = require('./assets');

async function handleRequest(req, res) {
  try {
    const parsed = url.parse(req.url, true);
    const pathname = parsed.pathname;
    const query = parsed.query || {};

    if (handlePageRoutes(req, res, pathname)) return;
    if (await handleLevelsRoutes(req, res, pathname, query)) return;
    if (await handleEditorLevelRoutes(req, res, pathname)) return;
    if (await handleAssetRoutes(req, res, pathname, query)) return;

    // Static file fallback
    const safePath = path.normalize(decodeURIComponent(pathname)).replace(/^(\.\.[/\\])+/, '');
    serveFile(res, path.join(PATHS.root, safePath));
  } catch (err) {
    if (!res.headersSent) {
      sendJson(res, 500, { error: 'Internal server error' });
    }
  }
}

module.exports = { handleRequest };

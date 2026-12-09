// HTML page routes (game, level manager, 3D level editor)
const path = require('path');
const { PATHS } = require('../config');
const { serveFile } = require('../http');

const PAGE_MAP = {
  '/': 'index.html',
  '/manage-levels': 'manage-levels.html',
  '/manage-levels/': 'manage-levels.html',
  '/level-editor': 'level-editor.html',
  '/level-editor/': 'level-editor.html'
};

function handlePageRoutes(req, res, pathname) {
  if (req.method !== 'GET') return false;
  const file = PAGE_MAP[pathname];
  if (!file) return false;
  serveFile(res, path.join(PATHS.root, file));
  return true;
}

module.exports = { handlePageRoutes };

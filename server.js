// Zero-dependency Node.js server entrypoint for Horror Runner
const http = require('http');
const { PORT, ensureDirectories } = require('./server/config');
const { handleRequest } = require('./server/routes');

ensureDirectories();

const server = http.createServer(handleRequest);

server.listen(PORT, () => {
  console.log(`Horror Runner server running at http://localhost:${PORT}`);
  console.log(`Level Manager: http://localhost:${PORT}/manage-levels`);
  console.log(`Level Editor:  http://localhost:${PORT}/level-editor`);
});

#!/usr/bin/env node
// Serves dist/ on 127.0.0.1 with caching disabled, so a rebuild shows on the next reload.
// Usage: node scripts/serve.mjs [port]   (or PORT=8091 node scripts/serve.mjs)

import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, normalize, extname, sep } from 'node:path';
import { ROOT } from './lib/bank.mjs';

const DIST = join(ROOT, 'dist');
const PORT = Number(process.argv[2] || process.env.PORT || 8080);
// Windows users run make.ps1, so hints name the command they actually type.
const WINDOWS = process.platform === 'win32';
const BUILD_CMD = WINDOWS ? '.\\make.ps1 build' : 'make build';
const SERVE_CMD = WINDOWS ? '.\\make.ps1 serve -Port 8091' : 'make serve PORT=8091';
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

try {
  await stat(join(DIST, 'index.html'));
} catch {
  console.error(`dist/index.html not found. Run "${BUILD_CMD}" first.`);
  process.exit(1);
}

const server = createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  const file = normalize(join(DIST, path.endsWith('/') ? path + 'index.html' : path));
  if (file !== DIST && !file.startsWith(DIST + sep)) {
    res.writeHead(403).end('Forbidden');
    return;
  }
  try {
    const body = await readFile(file);
    res.writeHead(200, {
      'Content-Type': TYPES[extname(file)] || 'application/octet-stream',
      'Cache-Control': 'no-store',
    });
    res.end(req.method === 'HEAD' ? undefined : body);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Not found');
  }
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`Port ${PORT} is in use. Try "${SERVE_CMD}".`);
  } else {
    console.error(err.message);
  }
  process.exit(1);
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Serving dist/ at http://localhost:${PORT}  (Ctrl+C to stop)`);
});

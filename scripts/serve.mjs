#!/usr/bin/env node

// Serves dist/ on 127.0.0.1 with caching disabled, so a rebuild shows on the next reload.
// Usage: node scripts/serve.mjs [port]   (or PORT=8091 node scripts/serve.mjs)
// createStaticServer() is also what the browser tests use to serve a build.

import { readFile, stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, normalize, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT } from './lib/bank.mjs';

const DIST = join(ROOT, 'dist');
// Windows users run make.ps1, so hints name the command they actually type.
const WINDOWS = process.platform === 'win32';
const BUILD_CMD = WINDOWS ? '.\\make.ps1 build' : 'make build';
const SERVE_CMD = WINDOWS ? '.\\make.ps1 serve -Port 8091' : 'make serve PORT=8091';
export const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

// A server for the files under root and nothing outside it.
export function createStaticServer(root) {
  return createServer(async (req, res) => {
    let path;
    try {
      path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    } catch {
      res.writeHead(400).end('Bad request');
      return;
    }
    const file = normalize(join(root, path.endsWith('/') ? `${path}index.html` : path));
    if (file !== root && !file.startsWith(root + sep)) {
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
}

async function main() {
  const port = Number(process.argv[2] || process.env.PORT || 8080);
  try {
    await stat(join(DIST, 'index.html'));
  } catch {
    console.error(`dist/index.html not found. Run "${BUILD_CMD}" first.`);
    process.exit(1);
  }
  const server = createStaticServer(DIST);
  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.error(`Port ${port} is in use. Try "${SERVE_CMD}".`);
    } else {
      console.error(err.message);
    }
    process.exit(1);
  });
  server.listen(port, '127.0.0.1', () => {
    console.log(`Serving dist/ at http://localhost:${server.address().port}  (Ctrl+C to stop)`);
  });
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) main();

import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { createStaticServer, TYPES } from '../scripts/serve.mjs';

let parent;
let server;
let port;

before(async () => {
  parent = mkdtempSync(join(tmpdir(), 'ccarf-serve-'));
  const root = join(parent, 'site');
  mkdirSync(join(root, 'data'), { recursive: true });
  mkdirSync(join(root, 'guide'));
  writeFileSync(join(root, 'index.html'), '<!DOCTYPE html><title>home</title>');
  writeFileSync(join(root, 'app.js'), 'console.log(1);');
  writeFileSync(join(root, 'data', 'exam.json'), '{}');
  writeFileSync(join(root, 'guide', 'index.html'), 'guide');
  writeFileSync(join(root, 'notes.bin'), 'raw');
  writeFileSync(join(parent, 'secret.txt'), 'outside the site');
  server = createStaticServer(root);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  port = server.address().port;
});
after(() => {
  server.close();
  rmSync(parent, { recursive: true, force: true });
});

// node:http sends the path exactly as written, unlike fetch, which would tidy it first.
function get(path, method = 'GET') {
  return new Promise((resolve, reject) => {
    const req = request({ host: '127.0.0.1', port, path, method }, (res) => {
      let body = '';
      res.setEncoding('utf8');
      res.on('data', (c) => (body += c));
      res.on('end', () => resolve({ status: res.statusCode, type: res.headers['content-type'], cache: res.headers['cache-control'], body }));
    });
    req.on('error', reject);
    req.end();
  });
}

test('the root and folders serve their index.html', async () => {
  const home = await get('/');
  assert.equal(home.status, 200);
  assert.equal(home.type, TYPES['.html']);
  assert.match(home.body, /<title>home<\/title>/);
  assert.equal((await get('/guide/')).body, 'guide');
});

test('files are served with their type and never cached', async () => {
  const js = await get('/app.js');
  assert.equal(js.type, 'text/javascript; charset=utf-8');
  assert.equal(js.cache, 'no-store');
  assert.equal((await get('/data/exam.json')).type, 'application/json; charset=utf-8');
  assert.equal((await get('/notes.bin')).type, 'application/octet-stream');
});

test('a HEAD request has headers but no body', async () => {
  const head = await get('/app.js', 'HEAD');
  assert.equal(head.status, 200);
  assert.equal(head.body, '');
});

test('missing files are 404', async () => {
  const r = await get('/nothing.js');
  assert.equal(r.status, 404);
  assert.equal(r.body, 'Not found');
});

test('nothing outside the site can be read', async () => {
  const r = await get('/..%2fsecret.txt');
  assert.equal(r.status, 403);
  assert.equal(r.body, 'Forbidden');
  assert.equal((await get('/../secret.txt')).status, 404, 'plain dot segments are resolved inside the site');
});

test('a malformed address gets a 400 instead of hanging', async () => {
  const r = await get('/%E0%A4%A');
  assert.equal(r.status, 400);
});

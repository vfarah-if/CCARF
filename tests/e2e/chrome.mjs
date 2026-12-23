// A small Chrome DevTools Protocol client, enough to drive the app in headless
// Chrome with nothing to install. It launches Chrome, opens pages that share no
// storage with each other, runs code in them, records page errors, and hands
// the browser's JavaScript coverage to Node's coverage report.
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

// CHROME_PATH wins; otherwise the usual install locations for each platform.
export function findChrome() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  if (process.platform === 'darwin') {
    return ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium'].find(existsSync) ?? null;
  }
  if (process.platform === 'win32') {
    const roots = [process.env.PROGRAMFILES, process.env['PROGRAMFILES(X86)'], process.env.LOCALAPPDATA].filter(Boolean);
    return roots.map((r) => join(r, 'Google', 'Chrome', 'Application', 'chrome.exe')).find(existsSync) ?? null;
  }
  for (const name of ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser']) {
    const r = spawnSync('which', [name], { encoding: 'utf8' });
    if (r.status === 0) return r.stdout.trim();
  }
  return null;
}

// One WebSocket to the browser; pages are reached through flattened sessions on it.
class Connection {
  #id = 0;
  #pending = new Map();
  #listeners = new Set();

  constructor(ws) {
    this.ws = ws;
    ws.onmessage = (e) => {
      const msg = JSON.parse(e.data);
      if (msg.id) {
        const call = this.#pending.get(msg.id);
        this.#pending.delete(msg.id);
        if (msg.error) call.reject(new Error(`${call.method}: ${msg.error.message}`));
        else call.resolve(msg.result);
      } else for (const fn of this.#listeners) fn(msg);
    };
  }

  send(method, params = {}, sessionId) {
    const id = ++this.#id;
    this.ws.send(JSON.stringify({ id, method, params, sessionId }));
    return new Promise((resolve, reject) => this.#pending.set(id, { resolve, reject, method }));
  }

  on(fn) {
    this.#listeners.add(fn);
    return () => this.#listeners.delete(fn);
  }
}

export async function launchChrome(path = findChrome()) {
  const profile = mkdtempSync(join(tmpdir(), 'ccarf-chrome-'));
  const args = [
    '--headless',
    '--remote-debugging-port=0',
    `--user-data-dir=${profile}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-extensions',
    '--disable-background-networking',
    '--disable-component-update',
    '--disable-sync',
    '--mute-audio',
    '--window-size=1280,900',
    'about:blank',
  ];
  // Linux CI runners do not allow Chrome's sandbox to create user namespaces.
  if (process.platform === 'linux') args.unshift('--no-sandbox');
  const proc = spawn(path, args, { stdio: ['ignore', 'ignore', 'pipe'] });
  const url = await new Promise((resolve, reject) => {
    let log = '';
    const timer = setTimeout(() => reject(new Error(`Chrome did not start within 30 seconds:\n${log}`)), 30_000);
    const onData = (chunk) => {
      log += chunk;
      const m = log.match(/DevTools listening on (ws:\/\/\S+)/);
      if (m) {
        clearTimeout(timer);
        proc.stderr.off('data', onData);
        proc.stderr.resume();
        resolve(m[1]);
      }
    };
    proc.stderr.setEncoding('utf8');
    proc.stderr.on('data', onData);
    proc.once('exit', (code) => {
      clearTimeout(timer);
      reject(new Error(`Chrome exited with code ${code}:\n${log}`));
    });
  });
  const ws = new WebSocket(url);
  await new Promise((resolve, reject) => {
    ws.onopen = resolve;
    ws.onerror = () => reject(new Error(`Could not connect to Chrome at ${url}`));
  });
  const connection = new Connection(ws);
  return {
    connection,
    async close() {
      ws.close();
      const exited = once(proc, 'exit');
      proc.kill();
      await exited;
      // Chrome's helper processes can outlive it briefly and still write to the profile,
      // so a folder that cannot be removed is reported rather than failing the tests.
      try {
        rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
      } catch (err) {
        console.warn(`Could not remove Chrome's temporary profile: ${err.message}`);
      }
    },
  };
}

// A page in its own browser context, so storage never leaks between tests.
export async function openPage(connection, { blockUrls = [] } = {}) {
  const { browserContextId } = await connection.send('Target.createBrowserContext');
  const { targetId } = await connection.send('Target.createTarget', { url: 'about:blank', browserContextId });
  const { sessionId } = await connection.send('Target.attachToTarget', { targetId, flatten: true });
  const page = new Page(connection, sessionId, browserContextId);
  await page.send('Runtime.enable');
  await page.send('Page.enable');
  await page.send('Network.enable');
  if (blockUrls.length) await page.send('Network.setBlockedURLs', { urls: blockUrls });
  // A light system theme on every machine, so theme tests do not depend on the host's setting.
  await page.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'light' }] });
  // Reused compiled code reports call counts without block detail, so caching is
  // turned off and the debugger domain enabled, which stops V8 reusing scripts.
  await page.send('Network.setCacheDisabled', { cacheDisabled: true });
  await page.send('Debugger.enable');
  await page.send('Profiler.enable');
  await page.send('Profiler.startPreciseCoverage', { callCount: true, detailed: true });
  return page;
}

class Page {
  errors = [];
  coverage = [];
  #handlers = new Map();

  constructor(connection, sessionId, browserContextId) {
    this.connection = connection;
    this.sessionId = sessionId;
    this.browserContextId = browserContextId;
    this.off = connection.on((msg) => {
      if (msg.sessionId !== sessionId) return;
      if (msg.method === 'Runtime.exceptionThrown') {
        const d = msg.params.exceptionDetails;
        this.errors.push(d.exception?.description || d.text);
      } else if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
        this.errors.push(msg.params.args.map((a) => a.value ?? a.description).join(' '));
      }
      this.#handlers.get(msg.method)?.(msg.params);
    });
  }

  send(method, params = {}) {
    return this.connection.send(method, params, this.sessionId);
  }

  // Calls fn(params) for every event of this kind from this page.
  handle(method, fn) {
    this.#handlers.set(method, fn);
  }

  // Coverage is taken before each navigation, because a new document replaces the scripts it counts.
  async collect() {
    const { result } = await this.send('Profiler.takePreciseCoverage');
    this.coverage.push(...result);
  }

  async goto(url) {
    await this.collect();
    const loaded = new Promise((resolve) => this.handle('Page.loadEventFired', resolve));
    await this.send('Page.navigate', { url });
    await loaded;
  }

  async reload() {
    await this.collect();
    const loaded = new Promise((resolve) => this.handle('Page.loadEventFired', resolve));
    await this.send('Page.reload');
    await loaded;
  }

  // Runs fn in the page with JSON arguments and returns its JSON result.
  async eval(fn, ...args) {
    const r = await this.send('Runtime.evaluate', {
      expression: `(${fn})(...${JSON.stringify(args)})`,
      awaitPromise: true,
      returnByValue: true,
      userGesture: true,
    });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  }

  // Polls fn in the page until it returns something truthy, and returns that.
  async waitFor(fn, { timeout = 5_000, args = [] } = {}) {
    const end = Date.now() + timeout;
    for (;;) {
      const value = await this.eval(fn, ...args);
      if (value) return value;
      if (Date.now() > end) {
        const view = await this.eval(() => document.querySelector('#view')?.textContent.replace(/\s+/g, ' ').trim().slice(0, 300));
        throw new Error(`Timed out waiting for ${fn}\nThe page shows: ${view}`);
      }
      await new Promise((r) => setTimeout(r, 25));
    }
  }

  async close() {
    await this.collect();
    this.off();
    await this.connection.send('Target.disposeBrowserContext', { browserContextId: this.browserContextId });
  }
}

// Combines coverage snapshots of the same script into one, summing counts block
// by block. Node can merge overlapping reports itself, but when one snapshot
// skipped a block that another ran, its shortcut can leave the block marked as
// uncovered, so the browser's snapshots are combined here first. Each function
// is cut at every range boundary seen in any snapshot; each piece takes the
// count of the innermost range around it, summed over snapshots; pieces whose
// count differs from the whole function's become its nested ranges, as V8 reports them.
// tests/coverage-merge.test.mjs checks that a block no run reached stays uncovered.
export function mergeScripts(scripts) {
  const byUrl = new Map();
  for (const s of scripts) byUrl.set(s.url, [...(byUrl.get(s.url) ?? []), s]);
  return [...byUrl].map(([url, list]) => {
    const fns = new Map();
    for (const s of list)
      for (const f of s.functions) {
        const [whole] = f.ranges;
        const key = `${whole.startOffset}:${whole.endOffset}`;
        if (!fns.has(key)) fns.set(key, { functionName: f.functionName, start: whole.startOffset, end: whole.endOffset, runs: [] });
        fns.get(key).runs.push(f);
      }
    const functions = [...fns.values()].sort((a, b) => a.start - b.start || b.end - a.end).map(mergeFunction);
    return { scriptId: list[0].scriptId, url, functions };
  });
}

// A run without block detail (V8 reports these for reused compiled code) says
// nothing about which blocks ran, so when any run has block detail the others
// are left out. That can only under-report coverage, never over-report it.
function mergeFunction({ functionName, start, end, runs: all }) {
  const block = all.some((f) => f.isBlockCoverage);
  const runs = all.filter((f) => f.isBlockCoverage === block).map((f) => f.ranges);
  const innermost = (ranges, from, to) => {
    let best = ranges[0];
    for (const r of ranges) if (r.startOffset <= from && r.endOffset >= to && r.endOffset - r.startOffset <= best.endOffset - best.startOffset) best = r;
    return best.count;
  };
  const total = runs.reduce((n, ranges) => n + ranges[0].count, 0);
  const cuts = [...new Set(runs.flat().flatMap((r) => [r.startOffset, r.endOffset]))].sort((a, b) => a - b);
  const ranges = [{ startOffset: start, endOffset: end, count: total }];
  for (let i = 0; i + 1 < cuts.length; i++) {
    const [from, to] = [cuts[i], cuts[i + 1]];
    const count = runs.reduce((n, rs) => n + innermost(rs, from, to), 0);
    if (count === total) continue;
    const last = ranges.at(-1);
    if (ranges.length > 1 && last.endOffset === from && last.count === count) last.endOffset = to;
    else ranges.push({ startOffset: from, endOffset: to, count });
  }
  return { functionName, isBlockCoverage: block, ranges };
}

// Under `node --test --experimental-test-coverage`, Node collects V8 coverage
// files from the folder in NODE_V8_COVERAGE. Coverage from Chrome has the same
// shape, so writing it there with each URL mapped back to its source file adds
// the browser's run to the same report. `files` limits it to the scripts only
// the browser can run. Outside a coverage run this does nothing.
export function saveCoverage(entries, origin, sourceDir, files) {
  const dir = process.env.NODE_V8_COVERAGE;
  if (!dir || !entries.length) return 0;
  const mapped = [];
  for (const script of entries) {
    if (!script.url.startsWith(`${origin}/`)) continue;
    const rel = decodeURIComponent(script.url.slice(origin.length + 1).split(/[?#]/)[0]);
    const file = join(sourceDir, rel);
    if (files.includes(rel) && existsSync(file)) mapped.push({ ...script, url: pathToFileURL(file).href });
  }
  const result = mergeScripts(mapped);
  // Node reads only files named coverage-<pid>-<13-digit time>-<n>.json; a high n keeps clear of V8's own file.
  if (result.length) writeFileSync(join(dir, `coverage-${process.pid}-${Date.now()}-9999.json`), JSON.stringify({ result }));
  return result.length;
}

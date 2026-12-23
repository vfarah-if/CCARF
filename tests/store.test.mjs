// The store runs in the browser, so these tests give it the two things it
// reaches for, localStorage and window.claude for the artifact database, as
// small in-memory fakes defined below.

import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { createStore } from '../app/store.js';

const ATTEMPTS = 'ccaf.attempts.v1';
const CURRENT = 'ccaf.current.v1';
const BASE = 'data/users/u1';

class MemoryStorage {
  constructor(seed = {}) {
    this.map = new Map(Object.entries(seed).map(([k, v]) => [k, typeof v === 'string' ? v : JSON.stringify(v)]));
    this.blocked = false;
  }
  check() {
    if (this.blocked) throw new Error('storage is blocked');
  }
  getItem(k) {
    this.check();
    return this.map.has(k) ? this.map.get(k) : null;
  }
  setItem(k, v) {
    this.check();
    this.map.set(k, String(v));
  }
  removeItem(k) {
    this.check();
    this.map.delete(k);
  }
  read(k) {
    return this.map.has(k) ? JSON.parse(this.map.get(k)) : null;
  }
}

// The parts of the artifact database the store uses, which are documents with
// get, set and delete, and collections whose get lists their direct children.
function fakeHost({ uid = 'u1', noDb = false, docs = {}, failList = false, failSet = false, failCurrent = false, listWhen = null } = {}) {
  const data = new Map(Object.entries(docs));
  const writes = [];
  const doc = (path) => ({
    collection: (name) => collection(`${path}/${name}`),
    async get() {
      if (failCurrent) throw new Error('offline');
      return { exists: data.has(path), data: () => data.get(path) };
    },
    async set(value) {
      if (failSet) throw new Error('offline');
      writes.push(['set', path, structuredClone(value)]);
      data.set(path, structuredClone(value));
    },
    async delete() {
      writes.push(['delete', path]);
      data.delete(path);
    },
  });
  const collection = (path) => ({
    doc: (id) => doc(`${path}/${id}`),
    async get() {
      if (listWhen) await listWhen;
      if (failList) throw new Error('offline');
      const children = [...data].filter(([p]) => p.startsWith(`${path}/`) && !p.slice(path.length + 1).includes('/'));
      return { docs: children.map(([, v]) => ({ data: () => v })) };
    },
  });
  const user = { id: async () => uid };
  return { data, writes, claude: { use: async (name) => (name === 'db' ? (noDb ? null : { doc }) : name === 'user' ? user : null) } };
}

let storage;
function setup({ local = {}, host = null } = {}) {
  storage = new MemoryStorage(local);
  Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true, writable: true });
  globalThis.window = host ? { claude: host.claude } : {};
  const changes = [];
  return { changes, store: createStore((what) => changes.push(what)) };
}

afterEach(() => {
  delete globalThis.window;
  delete globalThis.localStorage;
});

// Lets queued promise chains (the store's one-write-at-a-time queue) run to the end.
const settle = () => new Promise((r) => setImmediate(r));

test('without Claude, attempts are kept in this browser', async () => {
  const { store, changes } = setup();
  await store.connect();
  assert.deepEqual(store.status(), { mode: 'local', note: '' });
  await store.saveAttempt({ id: 'a', score: 1 });
  await store.saveAttempt({ id: 'b', score: 5 });
  await store.saveAttempt({ id: 'a', score: 2 });
  assert.deepEqual(
    store.attempts(),
    [
      { id: 'b', score: 5 },
      { id: 'a', score: 2 },
    ],
    'saving the same id replaces it',
  );
  assert.deepEqual(storage.read(ATTEMPTS), store.attempts());
  assert.deepEqual(createStore().attempts(), store.attempts(), 'a new page load reads them back');
  await store.deleteAttempt('a');
  assert.deepEqual(storage.read(ATTEMPTS), [{ id: 'b', score: 5 }]);
  assert.deepEqual(changes, ['attempts', 'attempts', 'attempts', 'attempts']);
});

test('the session in progress is saved, read back and cleared locally', async () => {
  const { store } = setup();
  assert.equal(await store.loadCurrent(), null);
  store.saveCurrent({ id: 's1', updatedAt: 1 });
  assert.deepEqual(await store.loadCurrent(), { id: 's1', updatedAt: 1 });
  store.clearCurrent();
  assert.equal(storage.getItem(CURRENT), null);
  assert.equal(await store.loadCurrent(), null);
});

test('unreadable or blocked storage never breaks the app', async () => {
  let { store } = setup({ local: { [ATTEMPTS]: 'not json' } });
  assert.deepEqual(store.attempts(), [], 'corrupt history starts empty');

  storage.blocked = true;
  ({ store } = setup({ local: { [ATTEMPTS]: [{ id: 'x' }] } }));
  storage.blocked = true;
  store = createStore();
  assert.deepEqual(store.attempts(), []);
  await store.saveAttempt({ id: 'kept-in-memory' });
  assert.deepEqual(store.attempts(), [{ id: 'kept-in-memory' }]);
  store.saveCurrent({ id: 's' });
  assert.equal(await store.loadCurrent(), null);
  store.clearCurrent();
});

test('signed out of Claude, history stays in the browser with a note', async () => {
  for (const host of [fakeHost({ uid: null }), fakeHost({ noDb: true })]) {
    const { store, changes } = setup({ host });
    await store.connect();
    assert.equal(store.status().mode, 'local');
    assert.match(store.status().note, /Sign in to Claude/);
    assert.deepEqual(changes, ['status']);
  }
});

test('connecting merges history from Claude and uploads attempts made in this browser once', async () => {
  const host = fakeHost({
    docs: {
      [`${BASE}/profile/attempts/both`]: { id: 'both', from: 'claude' },
      [`${BASE}/profile/attempts/r1`]: { id: 'r1' },
      [`${BASE}/profile/attempts/r1/nested`]: { id: 'not a direct child' },
    },
  });
  const { store, changes } = setup({ local: { [ATTEMPTS]: [{ id: 'l1' }, { id: 'both', from: 'browser' }] }, host });
  await store.connect();
  await settle();
  assert.deepEqual(store.status(), { mode: 'cloud', note: '' });
  assert.deepEqual(store.attempts(), [{ id: 'both', from: 'claude' }, { id: 'r1' }, { id: 'l1' }]);
  assert.deepEqual(host.writes, [['set', `${BASE}/profile/attempts/l1`, { id: 'l1' }]]);
  assert.deepEqual(storage.read(ATTEMPTS), [], 'the browser copy is dropped once uploaded');
  assert.deepEqual(changes, ['attempts']);
});

test('a failed upload keeps the browser copy and logs a warning', async (t) => {
  const warn = t.mock.method(console, 'warn', () => {});
  const host = fakeHost({ failSet: true });
  const { store } = setup({ local: { [ATTEMPTS]: [{ id: 'l1' }] }, host });
  await store.connect();
  await settle();
  assert.deepEqual(storage.read(ATTEMPTS), [{ id: 'l1' }]);
  assert.equal(warn.mock.callCount(), 1);
  assert.equal(warn.mock.calls[0].arguments[0], 'Save failed');
});

test('unreachable history in Claude falls back to the browser', async () => {
  const { store, changes } = setup({ host: fakeHost({ failList: true }) });
  await store.connect();
  assert.deepEqual(store.status(), { mode: 'local', note: 'History is kept in this browser for now.' });
  assert.deepEqual(changes, ['status']);
});

test('slow history shows a note after ten seconds and clears it when the history arrives', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let release;
  const host = fakeHost({ listWhen: new Promise((r) => (release = r)) });
  const { store, changes } = setup({ host });
  const connecting = store.connect();
  await settle();
  t.mock.timers.tick(9_999);
  assert.equal(store.status().note, '');
  t.mock.timers.tick(1);
  assert.match(store.status().note, /cannot be reached yet/);
  release();
  await connecting;
  assert.deepEqual(store.status(), { mode: 'cloud', note: '' });
  assert.deepEqual(changes, ['status', 'attempts']);
});

test('in Claude, saves and deletes go to the private collection one at a time, in order', async () => {
  const host = fakeHost();
  const { store } = setup({ host });
  await store.connect();
  await store.saveAttempt({ id: 'n1' });
  await store.deleteAttempt('n1');
  await store.saveAttempt({ id: 'n2' });
  await settle();
  assert.deepEqual(host.writes, [
    ['set', `${BASE}/profile/attempts/n1`, { id: 'n1' }],
    ['delete', `${BASE}/profile/attempts/n1`],
    ['set', `${BASE}/profile/attempts/n2`, { id: 'n2' }],
  ]);
  assert.deepEqual(storage.read(ATTEMPTS), [], 'new attempts are not written to the browser');
  assert.deepEqual(store.attempts(), [{ id: 'n2' }]);
});

test('the session in progress is saved locally at once and to Claude after a pause', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const host = fakeHost();
  const { store } = setup({ host });
  await store.connect();
  store.saveCurrent({ id: 's', updatedAt: 1 });
  assert.deepEqual(storage.read(CURRENT), { id: 's', updatedAt: 1 });
  t.mock.timers.tick(1_499);
  store.saveCurrent({ id: 's', updatedAt: 2 });
  t.mock.timers.tick(1_499);
  await settle();
  assert.deepEqual(host.writes, [], 'each save restarts the pause');
  t.mock.timers.tick(1);
  await settle();
  assert.deepEqual(host.writes, [['set', `${BASE}/current`, { session: { id: 's', updatedAt: 2 } }]]);
});

test('resuming takes the newer of the browser and Claude copies of the session', async () => {
  const remote = { session: { id: 'remote', updatedAt: 5 } };
  const load = async (local, docs, opts = {}) => {
    const { store } = setup({ local: local ? { [CURRENT]: local } : {}, host: fakeHost({ docs, ...opts }) });
    await store.connect();
    return (await store.loadCurrent())?.id ?? null;
  };
  const current = { [`${BASE}/current`]: remote };
  assert.equal(await load({ id: 'local', updatedAt: 3 }, current), 'remote');
  assert.equal(await load({ id: 'local', updatedAt: 9 }, current), 'local');
  assert.equal(await load({ id: 'local' }, { [`${BASE}/current`]: { session: { id: 'remote' } } }), 'local', 'a tie keeps the browser copy');
  assert.equal(await load(null, current), 'remote');
  assert.equal(await load({ id: 'local', updatedAt: 3 }, {}), 'local');
  assert.equal(await load({ id: 'local', updatedAt: 3 }, { [`${BASE}/current`]: {} }), 'local');
  assert.equal(await load({ id: 'local', updatedAt: 3 }, current, { failCurrent: true }), 'local');
});

test('clearing the session cancels a pending upload and deletes the Claude copy', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const host = fakeHost();
  const { store } = setup({ host });
  await store.connect();
  store.saveCurrent({ id: 's', updatedAt: 1 });
  store.clearCurrent();
  t.mock.timers.tick(5_000);
  await settle();
  assert.deepEqual(host.writes, [['delete', `${BASE}/current`]]);
  assert.equal(storage.getItem(CURRENT), null);
});

// theme.js is a plain script that runs as soon as it loads, so each test runs
// it in a fresh vm context with just the browser objects it touches.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import vm from 'node:vm';
import { ROOT } from './helpers/fixtures.mjs';

const FILE = join(ROOT, 'app', 'theme.js');
const SOURCE = readFileSync(FILE, 'utf8');
const KEY = 'ccaf.theme';

function loadTheme({ saved, systemDark = false, blocked = false, button = true } = {}) {
  const store = new Map(saved === undefined ? [] : [[KEY, saved]]);
  // Handlers are kept by event type, so a test fires the event a browser would
  // send and fails if the script listens for a different one.
  const on = { document: {}, button: {}, system: {} };
  const fire = (target, type) => {
    assert.equal(typeof on[target][type], 'function', `nothing listens for ${type} on the ${target}`);
    on[target][type]();
  };
  const btn = {
    dataset: {},
    attrs: {},
    title: '',
    setAttribute(k, v) {
      this.attrs[k] = v;
    },
    addEventListener: (type, fn) => (on.button[type] = fn),
  };
  const media = {
    matches: systemDark,
    addEventListener: (type, fn) => (on.system[type] = fn),
  };
  const root = { dataset: {} };
  const document = {
    documentElement: root,
    getElementById: (id) => (id === 'theme' && button ? btn : null),
    addEventListener: (type, fn) => (on.document[type] = fn),
  };
  const localStorage = {
    getItem: (k) => {
      if (blocked) throw new Error('blocked');
      return store.has(k) ? store.get(k) : null;
    },
    setItem: (k, v) => {
      if (blocked) throw new Error('blocked');
      store.set(k, v);
    },
  };
  vm.runInContext(SOURCE, vm.createContext({ document, localStorage, matchMedia: () => media }), { filename: FILE });
  return {
    root,
    btn,
    media,
    store,
    ready: () => fire('document', 'DOMContentLoaded'),
    click: () => fire('button', 'click'),
    systemChange: () => fire('system', 'change'),
  };
}

test('with no saved choice the page follows the system and the button offers the other theme', () => {
  const light = loadTheme();
  light.ready();
  assert.equal(light.root.dataset.theme, undefined);
  assert.equal(light.btn.dataset.next, 'dark');
  assert.equal(light.btn.attrs['aria-label'], 'Switch to dark theme');
  assert.equal(light.btn.title, 'Switch to dark theme');

  const dark = loadTheme({ systemDark: true });
  dark.ready();
  assert.equal(dark.btn.dataset.next, 'light');
});

test('a saved choice applies before the page paints', () => {
  const t = loadTheme({ saved: JSON.stringify('dark') });
  assert.equal(t.root.dataset.theme, 'dark', 'set before DOMContentLoaded');
  t.ready();
  assert.equal(t.btn.dataset.next, 'light');
});

test('an unknown or corrupt saved value is ignored', () => {
  assert.equal(loadTheme({ saved: JSON.stringify('blue') }).root.dataset.theme, undefined);
  assert.equal(loadTheme({ saved: '{not json' }).root.dataset.theme, undefined);
});

test('the button switches theme, remembers it and relabels itself', () => {
  const t = loadTheme();
  t.ready();
  t.click();
  assert.equal(t.root.dataset.theme, 'dark');
  assert.equal(t.store.get(KEY), '"dark"');
  assert.equal(t.btn.dataset.next, 'light');
  t.click();
  assert.equal(t.root.dataset.theme, 'light');
  assert.equal(t.store.get(KEY), '"light"');
});

test('a system change relabels the button', () => {
  const t = loadTheme();
  t.ready();
  t.media.matches = true;
  t.systemChange();
  assert.equal(t.btn.dataset.next, 'light');
});

test('blocked storage still lets the theme switch for this visit', () => {
  const t = loadTheme({ blocked: true });
  t.ready();
  t.click();
  assert.equal(t.root.dataset.theme, 'dark');
});

test('a page without the button still loads', () => {
  const t = loadTheme({ button: false });
  t.ready();
  t.systemChange();
  assert.equal(t.root.dataset.theme, undefined);
});

// End-to-end tests run the built app in headless Chrome and use it the way a
// candidate does. Each test gets a fresh page with its own storage, drives it
// through the DOM, and fails on any error the page logs or throws. Under
// `make coverage` the browser's coverage of app/app.js joins the unit tests'
// coverage in one report.
//
// Chrome is found automatically (or set CHROME_PATH). Without it these tests are
// skipped locally and fail in CI, where CI=true.

import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, test } from 'node:test';
import { buildSite } from '../../scripts/build.mjs';
import { createStaticServer } from '../../scripts/serve.mjs';
import { multi as multiItem, ROOT } from '../helpers/fixtures.mjs';
import { findChrome, launchChrome, openPage, saveCoverage } from './chrome.mjs';

const CHROME = findChrome();
const REQUIRED = process.env.CI === 'true';
const skip = CHROME || REQUIRED ? false : 'Chrome was not found; install it or set CHROME_PATH to run the browser tests';
const FONTS = ['*fonts.googleapis.com*', '*fonts.gstatic.com*'];

// Small helpers installed in every page before the app loads. The tests call
// them through page.eval(), so each step reads like what a candidate does.
function pageHelpers() {
  const t = {
    $(sel) {
      const el = document.querySelector(sel);
      if (!el) throw new Error(`Nothing matches ${sel}`);
      return el;
    },
    count: (sel) => document.querySelectorAll(sel).length,
    has: (sel) => !!document.querySelector(sel),
    text: (sel = '#view') => t.$(sel).textContent.replace(/\s+/g, ' ').trim(),
    click: (sel) => t.$(sel).click(),
    // Sets a form control and fires the event the app listens for.
    set(sel, value = true) {
      const el = t.$(sel);
      if (el.type === 'checkbox' || el.type === 'radio') el.checked = value;
      else el.value = value;
      el.dispatchEvent(new Event(el.type === 'search' ? 'input' : 'change', { bubbles: true }));
    },
    // Presses a key, with any modifiers given as { metaKey: true } and so on.
    key: (key, sel, mods) => t.$(sel || 'body').dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...mods })),
    dialog: () => (document.querySelector('#dialog').hidden ? null : { title: t.text('#dialog-title'), body: t.text('#dialog-body') }),
    reply(label) {
      const b = [...document.querySelectorAll('#dialog-actions button')].find((x) => x.textContent === label);
      if (!b) throw new Error(`The dialog has no "${label}" button`);
      b.click();
    },
    session: () => JSON.parse(localStorage.getItem('ccaf.current.v1')),
    attempts: () => JSON.parse(localStorage.getItem('ccaf.attempts.v1') || '[]'),
    question: () => Number(t.text('.qhead .qnum').match(/Question (\d+)/)[1]),
    // Where the right and wrong options sit on screen for the question shown.
    async positions() {
      t.bank ??= await (await fetch('data/questions.json')).json();
      const item = t.session().items[t.question() - 1];
      const q = t.bank.find((x) => x.id === item.id);
      const right = (Array.isArray(q.answer) ? q.answer : [q.answer]).map((ci) => item.order.indexOf(ci)).sort();
      return { right, wrong: item.order.map((_, pos) => pos).filter((pos) => !right.includes(pos)) };
    },
    pick(pos) {
      const sel = `input[name=opt][value="${pos}"]`;
      t.set(sel, !t.$(sel).checked);
    },
    // What each option inside `root` shows, in screen order: its element, letter and
    // text, its mark once answers show, its form control, and its pill and rationale.
    options: (root) =>
      [...document.querySelectorAll(`${root} .opt`)].map((o) => {
        const input = o.querySelector('input');
        const text = o.querySelector('.letter + span').cloneNode(true);
        for (const extra of text.querySelectorAll('.pill, .why')) extra.remove();
        return {
          tag: o.tagName,
          letter: o.querySelector('.letter').textContent,
          text: text.textContent.replace(/\s+/g, ' ').trim(),
          mark: o.className.replace('opt', '').trim(),
          control: input ? { type: input.type, value: input.value, checked: input.checked, disabled: input.disabled } : null,
          yours: !!o.querySelector('.pill')?.textContent.includes('Your answer'),
          why: o.querySelector('.why')?.textContent ?? '',
        };
      }),
    // How many domains and scenarios the questions of the session in progress come from.
    async spread() {
      t.bank ??= await (await fetch('data/questions.json')).json();
      const qs = t.session().items.map((it) => t.bank.find((x) => x.id === it.id));
      return { domains: new Set(qs.map((q) => q.domain)).size, scenarios: new Set(qs.map((q) => q.scenario)).size };
    },
    hash: () => location.hash,
    scrollY: () => window.scrollY,
    scrollTo: (y) => window.scrollTo(0, y === 'end' ? document.body.scrollHeight : y),
    // Marks an element, so a test can tell whether the page drew it again.
    mark(sel) {
      t.$(sel).dataset.stale = 'yes';
    },
    isMarked: (sel) => t.$(sel).dataset.stale === 'yes',
    // Clicks a control in the table row whose text includes `text`.
    clickInRow(text, sel) {
      const row = [...document.querySelectorAll('tbody tr')].find((r) => r.textContent.includes(text));
      if (!row) throw new Error(`No table row contains ${text}`);
      row.querySelector(sel).click();
    },
    // Sends a click even to a disabled control, which .click() never reaches.
    send: (sel) => t.$(sel).dispatchEvent(new MouseEvent('click', { bubbles: true })),
    // Stands in for a stale button left on the page: added, clicked and removed.
    stray(act) {
      const b = Object.assign(document.createElement('button'), { type: 'button' });
      b.dataset.act = act;
      document.body.append(b);
      b.click();
      b.remove();
    },
  };
  window.__t = t;
}

// A fake Claude host with the artifact database, the viewer's id, the desktop
// app and hot reload, enough for the app's code paths inside Claude. `seed`
// fills the database, `hotData` offers a session through hot.data in place of
// hot.ready, `signedOut` leaves the viewer without an id, and `__host.reads`
// lists every path the app reads, in order.
const claudeHost = (opts) => `(() => {
  const opts = ${JSON.stringify(opts)};
  const data = new Map(Object.entries(opts.seed ?? {}));
  const reads = [];
  const doc = (path) => ({
    collection: (name) => col(path + '/' + name),
    get: async () => (reads.push(path), { exists: data.has(path), data: () => data.get(path) }),
    set: async (v) => void data.set(path, JSON.parse(JSON.stringify(v))),
    delete: async () => void data.delete(path),
  });
  const col = (path) => ({
    doc: (id) => doc(path + '/' + id),
    get: async () => (reads.push(path), { docs: [...data].filter(([p]) => p.startsWith(path + '/') && !p.slice(path.length + 1).includes('/')).map(([, v]) => ({ data: () => v })) }),
  });
  const host = (window.__host = { data, reads, icon: null, installs: [], snapshot: null });
  const desktop = opts.dock
    ? { app: { dock: { setIcon: async (url) => void (host.icon = url) } } }
    : { install: {
        state: async () => opts.install,
        request: async () => (host.installs.push('request'), 'installed'),
        open: async () => (host.installs.push('open'), 'opened'),
      } };
  window.claude = {
    use: async (name) => ({ db: { doc }, user: { id: async () => (opts.signedOut ? null : 'viewer-1') }, desktop })[name] ?? null,
    hot: opts.hot ? { ready: (fn) => fn({ session: opts.hot }), snapshot: (fn) => void (host.snapshot = fn) } : opts.hotData ? { data: { session: opts.hotData } } : undefined,
  };
})();`;

describe('the app in a browser', { skip }, () => {
  let site;
  let server;
  let origin;
  let chrome;
  let questions;
  // Coverage from every page, saved once at the end so it can be merged in one pass.
  const coverage = [];

  before(async () => {
    if (!CHROME) throw new Error('Chrome is required in CI but was not found; set CHROME_PATH');
    site = mkdtempSync(join(tmpdir(), 'ccarf-e2e-'));
    buildSite({ edition: '2026', out: site });
    // The current bank holds single-answer items only, so multiple-response ones are added to keep the app's support for them tested.
    const { _file, ...item } = multiItem();
    const extra = Array.from({ length: 12 }, (_, i) => ({ ...item, id: `e2e-multi-${i}`, stem: `Case ${i}. ${item.stem}` }));
    questions = [...JSON.parse(readFileSync(join(site, 'data', 'questions.json'), 'utf8')), ...extra];
    writeFileSync(join(site, 'data', 'questions.json'), JSON.stringify(questions));
    server = createStaticServer(site);
    await new Promise((r) => server.listen(0, '127.0.0.1', r));
    origin = `http://127.0.0.1:${server.address().port}`;
    chrome = await launchChrome(CHROME);
  });

  after(async () => {
    // The server goes first: if a later step throws while it still listens, Node never exits and the run hangs.
    server?.close();
    // The other modules in app/ load in Node too, where the unit tests measure them directly.
    saveCoverage(coverage, origin, join(ROOT, 'app'), ['app.js']);
    await chrome?.close();
    if (site) rmSync(site, { recursive: true, force: true });
  });

  // Opens the app at path in a fresh page and waits for it to finish loading.
  // Requests matching an `intercept` pattern get a 404, to test failed loads, and
  // a file named in `replace` (such as data/questions.json) is served the text given.
  async function open(t, path = '', { init, intercept = [], replace = {}, ready = () => document.querySelector('#build-info')?.textContent } = {}) {
    const page = await openPage(chrome.connection, { blockUrls: FONTS });
    t.after(async () => {
      await page.close();
      coverage.push(...page.coverage);
    });
    await page.send('Page.addScriptToEvaluateOnNewDocument', { source: `(${pageHelpers})();` });
    if (init) await page.send('Page.addScriptToEvaluateOnNewDocument', { source: init });
    const patterns = [...intercept, ...Object.keys(replace).map((file) => `*/${file}`)];
    if (patterns.length) {
      await page.send('Fetch.enable', { patterns: patterns.map((urlPattern) => ({ urlPattern })) });
      page.handle('Fetch.requestPaused', (p) => {
        const text = replace[new URL(p.request.url).pathname.slice(1)];
        if (text === undefined) return page.send('Fetch.fulfillRequest', { requestId: p.requestId, responseCode: 404, body: '' });
        return page.send('Fetch.fulfillRequest', { requestId: p.requestId, responseCode: 200, body: Buffer.from(text).toString('base64') });
      });
    }
    await page.goto(`${origin}/${path}`);
    await page.waitFor(ready);
    return page;
  }

  // Short names for the steps every test takes.
  const steps = (page) => ({
    click: (sel) => page.eval((s) => __t.click(s), sel),
    set: (sel, value = true) => page.eval((s, v) => __t.set(s, v), sel, value),
    key: (k, sel, mods) => page.eval((k, s, m) => __t.key(k, s, m), k, sel, mods),
    text: (sel) => page.eval((s) => __t.text(s), sel),
    count: (sel) => page.eval((s) => __t.count(s), sel),
    has: (sel) => page.eval((s) => __t.has(s), sel),
    until: (fn, ...args) => page.waitFor(fn, { args }),
    // Waits for the dialog, checks its title and presses one of its buttons.
    reply: async (title, label) => {
      const d = await page.waitFor(() => __t.dialog());
      assert.equal(d.title, title);
      await page.eval((l) => __t.reply(l), label);
      return d.body;
    },
    view: () => page.eval(() => __t.text()),
    // The session in progress as saved, which is what a reload resumes.
    session: () => page.eval(() => __t.session()),
    question: () => page.eval(() => __t.question()),
    positions: () => page.eval(() => __t.positions()),
    pick: (pos) => page.eval((p) => __t.pick(p), pos),
    options: (root = '.opts') => page.eval((r) => __t.options(r), root),
    spread: () => page.eval(() => __t.spread()),
    hash: () => page.eval(() => __t.hash()),
    scrollY: () => page.eval(() => __t.scrollY()),
    scrollTo: (y) => page.eval((v) => __t.scrollTo(v), y),
    mark: (sel) => page.eval((s) => __t.mark(s), sel),
    isMarked: (sel) => page.eval((s) => __t.isMarked(s), sel),
    clickInRow: (text, sel) => page.eval((x, s) => __t.clickInRow(x, s), text, sel),
    send: (sel) => page.eval((s) => __t.send(s), sel),
    stray: (act) => page.eval((a) => __t.stray(a), act),
  });

  // Starts quick practice from the home page, answers the first question rightly when asked, and finishes at the results.
  const finishQuickPractice = async (s, { answerFirst = false } = {}) => {
    await s.click('[data-act=quick][data-prefer=mixed]');
    await s.until(() => __t.has('.qhead'));
    if (answerFirst) for (const pos of (await s.positions()).right) await s.key(String(pos + 1));
    await s.click('[data-act=review]');
    await s.click('[data-act=submit]');
    await s.reply('Finish this session?', 'Finish');
    await s.until(() => __t.has('input[name=review-filter]'));
  };

  // A session in progress as the app saves it: one practice question, unanswered, unless `extra` says otherwise.
  const savedSession = (extra = {}) => ({
    id: 'saved-1',
    mode: 'practice',
    scenarios: [],
    items: [{ id: questions[0].id, order: [...questions[0].options.keys()], choice: null, flagged: false }],
    limitMs: null,
    deadline: null,
    startedAt: Date.now(),
    settings: { feedback: 'each', label: 'Saved session' },
    index: 0,
    screen: 'question',
    updatedAt: Date.now(),
    ...extra,
  });
  const saveLocally = (session) => `localStorage.setItem('ccaf.current.v1', ${JSON.stringify(JSON.stringify(session))});`;

  test('a first visit shows the home page and every section', async (t) => {
    const page = await open(t);
    const s = steps(page);
    assert.match(await s.view(), /Unofficial practice exam for the Claude Certified Architect/);
    assert.match(await s.text('#build-info'), /^Edition 2026, \d+ questions\.$/);
    // Before any mock exam there is nothing to judge, so the readiness check names no domain to work on.
    assert.equal(await s.text('.hero .checks li:nth-child(2)'), 'Every domain at 70%+ across those mocks');
    const marked = () => page.eval(() => [...document.querySelectorAll('#nav a[aria-current]')].map((a) => a.getAttribute('href')));
    assert.deepEqual(await marked(), ['#home'], 'the nav marks the current section');

    await s.click('#nav a[href="#practice"]');
    await s.until(() => __t.has('#practice-form'));
    assert.deepEqual(await marked(), ['#practice'], 'the nav moves its mark to the section shown');
    await s.click('#nav a[href="#practice"]');
    assert.equal(await s.text('#view h1'), 'Practice', 'the current section re-renders in place');

    await s.click('#nav a[href="#bank"]');
    assert.match(await s.until(() => __t.has('#bank-count') && __t.text('#bank-count')), /^Showing 25 of \d+ matching questions/);

    await s.click('#nav a[href="#history"]');
    await s.until(() => __t.text().includes('Your mock exams and practice sessions will be listed here.'));

    await s.click('#nav a[href="#study"]');
    await s.until(() => __t.has('.toc a'));
    assert.match(await s.view(), /Your readiness/);
    await s.click('.toc a');
    if (await s.has('.guide a[href^="#"]')) await s.click('.guide a[href^="#"]');

    await page.eval(() => (location.hash = '#nowhere'));
    await s.until(() => document.querySelector('#nav a[aria-current]')?.getAttribute('href') === '#home');
    await s.click('a.brand');

    await s.click('#theme');
    assert.equal(await page.eval(() => document.documentElement.dataset.theme), 'dark');
    assert.deepEqual(page.errors, []);
  });

  test('a link to the page already showing draws it again', async (t) => {
    const page = await open(t, '#practice');
    const s = steps(page);
    await s.until(() => __t.has('#practice-form'));
    // The hash does not change, so no hashchange event follows: only the click itself can draw the page again.
    await s.mark('#view h1');
    await s.click('#nav a[href="#practice"]');
    assert.equal(await s.isMarked('#view h1'), false, 'a fresh heading replaces the marked one');
    assert.equal(await s.text('#view h1'), 'Practice');
    assert.deepEqual(page.errors, []);
  });

  test('links within the study guide scroll to their section and stay on the guide', async (t) => {
    const page = await open(t, '#study');
    const s = steps(page);
    await s.until(() => __t.has('.toc a'));
    for (const link of ['.toc a:last-child', '.guide a[href="#resources"]']) {
      await s.scrollTo(0);
      await s.click(link);
      await s.until(() => __t.scrollY() > 0);
      assert.equal(await s.hash(), '#study', `${link} does not change the address`);
      assert.equal(await s.has('.toc'), true, `${link} leaves the guide showing`);
    }
    assert.deepEqual(page.errors, []);
  });

  test('results on the home page close with the Home button, the menu link or the logo', async (t) => {
    const page = await open(t, '#home');
    const s = steps(page);
    // Practice starts from the home page, so the address is already #home: no hashchange can close the results, only the click.
    for (const closer of ['[data-act=home]', '#nav a[href="#home"]', 'a.brand']) {
      await finishQuickPractice(s);
      assert.equal(await s.hash(), '#home', 'the results show at the home page address');
      await s.click(closer);
      await s.until(() => !__t.has('input[name=review-filter]') && __t.has('[data-act=quick][data-prefer=mixed]'));
    }
    assert.deepEqual(page.errors, []);
  });

  test('Review in the history opens the session on its own row, at the top of the page', async (t) => {
    const page = await open(t, '#home');
    const s = steps(page);
    await finishQuickPractice(s, { answerFirst: true });
    await s.click('[data-act=home]');
    await finishQuickPractice(s);
    await page.eval(() => (location.hash = '#history'));
    await s.until(() => __t.count('table.stack tbody tr') === 2);

    // A short window makes the history scroll.
    await page.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 400, deviceScaleFactor: 1, mobile: false });
    await s.scrollTo('end');
    assert.ok((await s.scrollY()) > 0, 'the history page scrolls');
    await s.clickInRow('1 / 20', '[data-act=open-attempt]');
    await s.until(() => __t.has('input[name=review-filter]'));
    assert.equal(await s.text('.hero h1'), 'Not yet a pass: 1 of 20 correct (5%)', 'the session on the row clicked opens');
    assert.equal(await s.scrollY(), 0, 'the results open at the top');
    assert.deepEqual(page.errors, []);
  });

  test('practice with feedback after each question, then results and the missed deck', async (t) => {
    const page = await open(t, '#practice');
    const s = steps(page);
    await s.set('input[name=domains][value="1"]');
    await s.set('input[name=count][value="10"]');
    await s.set('input[name=kind][value="single"]');
    assert.match(await s.text('#pool'), /^\d+ matching questions; this session uses 10\.$/);
    await s.set('input[name=tasks][value="1.1"]');
    await s.set('input[name=tasks][value="1.1"]', false);
    await s.set('input[name=prefer][value="missed"]');
    assert.equal(await s.text('#pool'), 'No questions match these filters.', 'the missed deck starts empty');
    assert.equal(await page.eval(() => __t.$('#practice-form button[type=submit]').disabled), true);
    await s.set('input[name=prefer][value="mixed"]');
    const saved = await page.eval(() => JSON.parse(localStorage.getItem('ccaf.practice')));
    assert.deepEqual([saved.domains, saved.count, saved.kind, saved.feedback], [[1], 10, 'single', 'each']);

    await page.eval(() => __t.$('#practice-form').requestSubmit());
    await s.until(() => __t.has('.qhead'));
    assert.equal(await s.text('#session-label'), 'Practice, 10 questions: 0 of 10 answered');
    assert.equal(await page.eval(() => __t.$('#nav').hidden), true);

    // A wrong answer, checked, then locked.
    let p = await s.positions();
    await s.pick(p.wrong[0]);
    await s.click('[data-act=check]');
    assert.match(await s.text('.feedback'), /^Not quite\. The answer is [A-D]\./);
    assert.equal((await s.session()).items[0].checked, true, 'the check is saved');
    await s.key(String(p.right[0] + 1));
    assert.match(await s.text('.feedback'), /^Not quite/, 'a checked answer cannot change');

    // A right answer by keyboard, after a number key held with Cmd, Ctrl or Alt is left to the browser.
    await s.click('[data-act=next]');
    for (const mod of ['metaKey', 'ctrlKey', 'altKey']) {
      assert.equal(await s.key('1', null, { [mod]: true }), true, `a number key with ${mod} keeps its default`);
      assert.equal(await s.text('#session-label'), 'Practice, 10 questions: 1 of 10 answered', `a number key with ${mod} picks no answer`);
    }
    p = await s.positions();
    await s.key(String(p.right[0] + 1));
    await s.click('[data-act=check]');
    assert.match(await s.text('.feedback'), /^Correct\./);

    // Flag, move with the arrows and the navigator.
    await s.click('[data-act=next]');
    await s.key('f');
    assert.equal(await s.text('[data-act=flag]'), 'Flagged for review');
    await s.click('[data-act=flag]');
    assert.equal(await s.text('[data-act=flag]'), 'Flag for review', 'the button clears the flag');
    await s.click('[data-act=flag]');
    assert.equal(await page.eval(() => __t.$('[data-act=flag]').getAttribute('aria-pressed')), 'true');
    assert.equal((await s.session()).items[2].flagged, true, 'the flag is saved');
    await s.key('ArrowLeft');
    assert.equal(await s.question(), 2);
    await s.key('ArrowRight');
    await s.key('x');
    assert.equal(await s.question(), 3);
    await s.click('[data-act=jump][data-i="6"]');
    assert.equal((await s.session()).index, 6, 'the jump is saved');
    await s.click('[data-act=prev]');
    assert.equal(await s.question(), 6);

    // The review screen.
    await s.click('[data-act=review]');
    assert.match(await s.view(), /Review your answers 2 of 10 answered, 1 flagged, 8 unanswered\./);
    assert.equal((await s.session()).screen, 'review', 'the review screen is saved');
    await s.key('1');
    assert.match(await s.view(), /Review your answers 2 of 10 answered, 1 flagged, 8 unanswered\./, 'number keys change no answer on the review screen');
    await s.click('[data-act=first][data-kind=flagged]');
    assert.equal(await s.question(), 3);
    await s.click('[data-act=review]');
    await s.click('[data-act=first][data-kind=unanswered]');
    assert.equal(await s.question(), 3);
    await s.click('[data-act=review]');
    await s.click('[data-act=back]');
    assert.equal(await s.question(), 3, 'Return to questions shows the question left');
    // The navigator on the review screen goes straight to a question.
    await s.click('[data-act=review]');
    await s.click('[data-act=jump][data-i="9"]');
    assert.equal(await s.text('.controls .go'), 'Finish');
    await s.click('.controls .go');

    await s.click('[data-act=submit]');
    assert.match(await s.reply('Finish this session?', 'Keep working'), /You have 8 unanswered questions and 1 flagged question\./);
    assert.equal(await page.eval(() => __t.dialog()), null);
    await s.click('[data-act=submit]');
    await s.reply('Finish this session?', 'Finish');

    // Results, with the review filters.
    await s.until(() => __t.has('input[name=review-filter]'));
    assert.equal(await s.count('#nav a[aria-current]'), 0, 'no section is marked on the results page');
    assert.equal(await s.text('.hero h1'), 'Not yet a pass: 1 of 10 correct (10%)');
    // Only D1 was practised, so every other domain shows a dash in place of a percentage.
    assert.deepEqual(await page.eval(() => [...document.querySelectorAll('.hero .bar .num')].map((n) => n.textContent)), [
      '10%',
      '\u2013',
      '\u2013',
      '\u2013',
      '\u2013',
    ]);
    assert.equal(await s.text('.hero .bars + p'), 'The line marks 69%, roughly the pass mark. 5 domains weighted 27% / 18% / 20% / 20% / 15%.');
    assert.equal(await s.count('.review article'), 9, 'practice results open on the incorrect answers');
    for (const [filter, n] of [
      ['all', 10],
      ['flagged', 1],
      ['unanswered', 8],
    ]) {
      await s.set(`input[name=review-filter][value=${filter}]`);
      assert.equal(await s.count('.review article'), n, filter);
    }
    assert.equal((await page.eval(() => __t.attempts())).length, 1);

    // Practise the ones missed, then leave without scoring.
    await s.click('[data-act=retry-wrong]');
    await s.until(() => __t.has('.qhead'));
    assert.equal(await s.text('#session-label'), 'Missed in last session: 0 of 9 answered');
    await s.click('[data-act=quit]');
    await page.waitFor(() => __t.dialog());
    await s.key('1');
    await s.reply('Leave without scoring?', 'Keep going');
    assert.equal(await s.text('#session-label'), 'Missed in last session: 0 of 9 answered', 'a number key pressed over a dialog changes no answer behind it');
    await s.click('[data-act=quit]');
    await page.waitFor(() => __t.dialog());
    await s.click('#dialog');
    assert.equal(await page.eval(() => __t.dialog()), null, 'a click on the backdrop closes the dialog');
    await s.click('[data-act=quit]');
    await s.key('Escape');
    assert.equal(await page.eval(() => __t.dialog()), null, 'Escape closes the dialog');
    await s.click('[data-act=quit]');
    await s.reply('Leave without scoring?', 'Discard session');
    await s.until(() => !__t.$('#nav').hidden && __t.has('#practice-form'));
    assert.equal(await s.session(), null, 'a discarded session is not kept for a reload to resume');
    // Quick practice ignores these saved settings: feedback at the end, timed, only task 5.6 (which has 11 questions)
    // and only scenario 1, on top of domain 1, which the form has kept since the start of this test.
    await s.set('input[name=feedback][value=end]');
    await s.set('input[name=timed][value=true]');
    await s.set('input[name=tasks][value="5.6"]');
    await s.set('input[name=scenarios][value="1"]');

    // Home now offers the weakest domain, the missed deck and quick practice.
    await s.click('#nav a[href="#home"]');
    await s.until(() => __t.text().includes('Practise D1, your weakest domain'));
    // With no session in progress a shortcut key does nothing; a throw would fail the closing check on page errors.
    await s.key('1');
    for (const [button, label] of [
      ['[data-act=quick][data-domain="1"]', /^Practice, D1: 0 of \d+ answered$/],
      ['[data-act=quick][data-prefer=missed]', /^Missed questions: 0 of 9 answered$/],
      ['[data-act=quick][data-prefer=unseen]', /^Practice, 20 questions: 0 of 20 answered$/],
    ]) {
      await s.click(button);
      await s.until(() => __t.has('.qhead'));
      assert.match(await s.text('#session-label'), label);
      const { settings, limitMs } = await s.session();
      assert.equal(settings.feedback, 'each', 'quick practice checks each answer, whatever the practice form says');
      assert.equal(limitMs, null, 'quick practice is untimed, whatever the practice form says');
      if (button.includes('unseen')) {
        // Twenty questions drawn from the whole bank come from several domains and scenarios.
        const { domains, scenarios } = await s.spread();
        assert.ok(domains > 1 && scenarios > 1, `quick practice ignores the form's domain and scenario filters (${domains} domains, ${scenarios} scenarios)`);
      }
      await s.click('[data-act=quit]');
      await s.reply('Leave without scoring?', 'Discard session');
      await s.until(() => !__t.$('#nav').hidden);
    }
    assert.deepEqual(page.errors, []);
  });

  test('saved practice settings that cannot be read fall back to the defaults', async (t) => {
    const page = await open(t, '#practice', { init: `localStorage.setItem('ccaf.practice', '{not json');` });
    await page.waitFor(() => __t.has('#practice-form'));
    assert.equal(await page.eval(() => document.querySelector('input[name=count]:checked').value), '20');
    assert.equal(await page.eval(() => document.querySelector('input[name=feedback]:checked').value), 'each');
    assert.deepEqual(page.errors, []);
  });

  test('the domain bars fill to each score and mark a domain under the pass line as low', async (t) => {
    // One practice session on record, with D1 exactly on the 69% line, D2 just under it and the rest not practised.
    const attempt = {
      id: 'seeded-1',
      mode: 'practice',
      finishedAt: Date.now(),
      items: [],
      byDomain: { 1: { correct: 138, total: 200 }, 2: { correct: 136, total: 200 } },
    };
    const page = await open(t, '#home', { init: `localStorage.setItem('ccaf.attempts.v1', ${JSON.stringify(JSON.stringify([attempt]))});` });
    const shown = await page.eval(() => {
      const box = __t.$('.bars');
      return {
        nodes: [...box.childNodes].map((n) => n.className ?? n.textContent),
        bars: [...box.querySelectorAll('.bar')].map((b) => [
          b.querySelector('.num').textContent,
          b.querySelector('.fill').style.width,
          b.querySelector('.fill').classList.contains('low'),
        ]),
      };
    });
    assert.deepEqual(shown.nodes, ['bar', 'bar', 'bar', 'bar', 'bar'], 'nothing shows between the bars');
    assert.deepEqual(shown.bars, [
      ['69%', '69%', false],
      ['68%', '68%', true],
      ['\u2013', '0%', false],
      ['\u2013', '0%', false],
      ['\u2013', '0%', false],
    ]);
    assert.deepEqual(page.errors, []);
  });

  test('a bank of single-answer questions offers no question type filter, and ignores one saved earlier', async (t) => {
    const singles = questions.filter((q) => !Array.isArray(q.answer));
    const page = await open(t, '#practice', {
      init: "localStorage.setItem('ccaf.practice', JSON.stringify({ kind: 'multi' }));",
      replace: { 'data/questions.json': JSON.stringify(singles) },
    });
    const s = steps(page);
    await s.until(() => __t.has('#practice-form'));
    assert.equal(await s.has('input[name=kind]'), false);
    assert.match(await s.text('#pool'), new RegExp(`^${singles.length} matching questions`));
    await page.eval(() => {
      location.hash = '#bank';
    });
    await s.until(() => __t.has('#bank-form'));
    assert.equal(await s.has('#f-kind'), false);
    await s.set('#f-domain', '2');
    const inDomain = singles.filter((q) => q.domain === 2).length;
    assert.match(await s.text('#bank-count'), new RegExp(`of ${inDomain} matching questions`));
    assert.deepEqual(page.errors, []);
  });

  test('a bank with both question types keeps the type chosen earlier', async (t) => {
    const page = await open(t, '#practice', { init: "localStorage.setItem('ccaf.practice', JSON.stringify({ kind: 'multi' }));" });
    const s = steps(page);
    await s.until(() => __t.has('#practice-form'));
    assert.equal(await page.eval(() => __t.$('input[name=kind][value="multi"]').checked), true);
    const multis = questions.filter((q) => Array.isArray(q.answer)).length;
    assert.match(await s.text('#pool'), new RegExp(`^${multis} matching questions`));
    assert.deepEqual(page.errors, []);
  });

  test('multiple-response questions, timed, with feedback at the end', async (t) => {
    const page = await open(t, '#practice');
    const s = steps(page);
    const types = await page.eval(() => [...document.querySelectorAll('input[name=kind]')].map((i) => i.closest('label').textContent.trim()));
    assert.deepEqual(types, ['Both', 'Single answer', 'Multiple response (select two)']);
    await s.set('input[name=kind][value="multi"]');
    await s.set('input[name=count][value="10"]');
    await s.set('input[name=feedback][value="end"]');
    await s.set('input[name=timed][value="true"]');
    await page.eval(() => __t.$('#practice-form').requestSubmit());
    await s.until(() => __t.has('.qhead'));
    assert.equal(await page.eval(() => __t.$('#timer').hidden), false);
    assert.match(await s.text('#timer'), /^(19:5\d|20:00)$/, 'two minutes per question');
    assert.match(await s.text('.stem'), /Select two\.$/);
    assert.match(await s.text('.legend'), /Dashed: incomplete/);
    assert.equal(await s.has('[data-act=check]'), false, 'no checking when feedback is at the end');

    // A third pick is refused until one is cleared.
    let p = await s.positions();
    await s.pick(p.wrong[0]);
    assert.equal(await s.text('.opt-note'), '1 of 2 selected.');
    await s.pick(p.wrong[1]);
    await s.pick(p.wrong[2]);
    assert.equal(await s.text('.opt-note'), 'You can select two. Clear one of your choices before picking another.');
    await s.pick(p.wrong[1]);
    assert.equal(await s.text('.opt-note'), '1 of 2 selected.');
    assert.match(await page.eval(() => __t.$('[data-act=jump][data-i="0"]').className), /partial/);

    // The second question answered correctly.
    await s.click('[data-act=next]');
    p = await s.positions();
    await s.pick(p.right[0]);
    await s.pick(p.right[1]);
    assert.equal(await s.text('#session-label'), 'Practice, 10 questions: 1 of 10 answered');

    await s.click('[data-act=review]');
    assert.match(await s.view(), /9 unanswered \(1 with too few options selected\)\./);
    await s.click('[data-act=submit]');
    assert.match(await s.reply('Finish this session?', 'Finish'), /including any where fewer options are selected/);
    await s.until(() => __t.has('input[name=review-filter]'));
    await s.set('input[name=review-filter][value=all]');
    const pills = await page.eval(() => [...document.querySelectorAll('.review article')].slice(0, 2).map((a) => a.querySelector('.meta').textContent));
    assert.match(pills[0], /Incomplete/);
    assert.match(pills[1], /Correct/);
    assert.match(await s.text('.review article:nth-child(2) .explain'), /^Why [A-E] and [A-E] are right\./);
    assert.match(await s.text('.hero'), /Time used: 1 min of 20 min\./);
    assert.deepEqual(page.errors, []);
  });

  // The built bank names no option by a placeholder and leaves the right option's
  // rationale empty, so two questions written for this test show the relabelling,
  // and that a rationale appears only on a wrong option.
  test('a resumed session shows each option where the candidate saw it, and marks it once checked', async (t) => {
    const bp = JSON.parse(readFileSync(join(site, 'data', 'exam.json'), 'utf8'));
    const plain = (s) =>
      s
        .replace(/`([^`]+)`/g, '$1')
        .replace(/\s+/g, ' ')
        .trim();
    const base = questions.find((q) => !Array.isArray(q.answer));
    const single = {
      ...base,
      id: 'e2e-single',
      stem: 'Which one?',
      options: ['First', 'Second', 'Third', 'Fourth'],
      answer: 2,
      explanation: '{C} is right; {A} is not.',
      rationale: ['{A} misses {C}.', 'Second is wrong.', 'Third has a rationale that must stay hidden.', 'Fourth is wrong.'],
    };
    const multi = {
      ...questions.find((q) => Array.isArray(q.answer)),
      id: 'e2e-multi',
      stem: 'Which two?',
      options: ['One', 'Two', 'Three', 'Four', 'Five'],
      answer: [1, 3],
      explanation: '{B} and {D} are right.',
      rationale: ['{A} is not {B}.', 'Two is right.', 'Three is wrong.', 'Four is right.', 'Five is wrong.'],
    };
    const later = questions.find((q) => !Array.isArray(q.answer) && q.options.length === 4 && q.id !== base.id);
    const lastMulti = questions.find((q) => Array.isArray(q.answer));
    const reversed = (q) => [...q.options.keys()].reverse();
    const session = {
      id: 'shown-1',
      mode: 'practice',
      scenarios: [],
      items: [
        { id: single.id, order: reversed(single), choice: 0, flagged: false, checked: true },
        { id: multi.id, order: reversed(multi), choice: [0, 3], flagged: false, checked: true },
        { id: later.id, order: reversed(later), choice: null, flagged: false },
        { id: lastMulti.id, order: reversed(lastMulti), choice: null, flagged: false },
      ],
      limitMs: null,
      deadline: null,
      startedAt: Date.now(),
      settings: { feedback: 'each', label: 'Shown' },
      index: 0,
      screen: 'question',
      updatedAt: Date.now(),
    };
    const page = await open(t, '', {
      init: `localStorage.setItem('ccaf.current.v1', ${JSON.stringify(JSON.stringify(session))});`,
      replace: { 'data/questions.json': JSON.stringify([...questions, single, multi]) },
    });
    const s = steps(page);
    const options = (control, rows) =>
      rows.map(([letter, text, mark, value, checked, yours, why]) => ({
        tag: 'LABEL',
        letter,
        text,
        mark,
        control: { ...control, value, checked },
        yours,
        why,
      }));
    const controls = () =>
      page.eval(() => ({
        prev: __t.$('[data-act=prev]').disabled ? 'disabled' : 'enabled',
        check: __t.has('[data-act=check]') ? (__t.$('[data-act=check]').disabled ? 'disabled' : 'enabled') : 'absent',
        next: __t.has('[data-act=next]') ? __t.$('[data-act=next]').className || 'plain' : 'absent',
        finish: __t.has('.controls .go'),
      }));
    const fieldset = () => page.eval(() => [__t.$('fieldset.opts').classList.contains('multi'), __t.$('fieldset.opts').getAttribute('aria-label')]);
    await s.reply('Resume your unfinished session?', 'Resume');
    await s.until(() => __t.has('.qhead'));

    // A checked single answer: the wrong choice is marked, the right option shown, and letters follow the screen order.
    const sc = bp.scenarios.find((x) => x.id === single.scenario);
    assert.equal(await s.text('#scenario-box summary'), `Scenario: ${sc.name}`);
    assert.equal(await s.text('#scenario-box p'), plain(sc.text));
    assert.equal(await s.text('.qhead .qnum'), 'Question 1 of 4');
    assert.equal(await s.text('.stem'), 'Which one?');
    assert.deepEqual(await fieldset(), [false, 'Choose one answer']);
    const checkedRadio = { type: 'radio', disabled: true };
    assert.deepEqual(
      await s.options(),
      options(checkedRadio, [
        ['A', 'Fourth', '', '0', false, false, 'Fourth is wrong.'],
        ['B', 'Third', 'right', '1', false, false, ''],
        ['C', 'Second', '', '2', false, false, 'Second is wrong.'],
        ['D', 'First', 'wrong', '3', true, true, 'D misses B.'],
      ]),
    );
    assert.equal(await s.has('.opt-note'), false, 'a single-answer item has no selection note');
    assert.equal(await page.eval(() => __t.$('.feedback').className), 'feedback no');
    assert.equal(await s.text('.feedback strong'), 'Not quite. The answer is B.');
    assert.equal(await s.text('.feedback'), 'Not quite. The answer is B.B is right; D is not.');
    assert.deepEqual(await controls(), { prev: 'disabled', check: 'absent', next: 'plain', finish: false });
    assert.equal(await s.text('.controls + p'), 'Keys: 1 to 4 or A to D choose, arrows move, F flags.');

    // A checked multiple-response item with one right and one wrong pick.
    await s.click('[data-act=next]');
    assert.equal(await s.text('.qhead .qnum'), 'Question 2 of 4');
    assert.deepEqual(await fieldset(), [true, 'Choose two answers']);
    assert.deepEqual(
      await s.options(),
      options({ type: 'checkbox', disabled: true }, [
        ['A', 'Five', '', '0', false, false, 'Five is wrong.'],
        ['B', 'Four', 'right', '1', true, true, ''],
        ['C', 'Three', '', '2', false, false, 'Three is wrong.'],
        ['D', 'Two', 'right', '3', false, false, ''],
        ['E', 'One', 'wrong', '4', true, true, 'E is not D.'],
      ]),
    );
    assert.equal(await s.has('.opt-note'), false, 'no selection note once feedback shows');
    assert.equal(await s.text('.feedback'), 'Not quite. The answers are B and D.D and B are right.');
    assert.deepEqual(await controls(), { prev: 'enabled', check: 'absent', next: 'plain', finish: false });
    assert.equal(await s.text('.controls + p'), 'Keys: 1 to 5 or A to E select or clear an option, arrows move, F flags.');

    // Before a check nothing is marked, and the Check answer button waits for an answer.
    await s.click('[data-act=next]');
    const unmarked = (q) => reversed(q).map((ci, pos) => ['ABCDE'[pos], plain(q.options[ci]), '', String(pos), false, false, '']);
    assert.deepEqual(await s.options(), options({ type: 'radio', disabled: false }, unmarked(later)));
    assert.equal(await s.has('.feedback'), false);
    assert.equal(await s.has('.opt-note'), false, 'a single-answer item has no selection note before a check either');
    assert.deepEqual(await controls(), { prev: 'enabled', check: 'disabled', next: 'ghost', finish: false });
    await s.pick(0);
    const picked = unmarked(later);
    picked[0][4] = true;
    assert.deepEqual(await s.options(), options({ type: 'radio', disabled: false }, picked), 'a choice is checked but not yet marked');
    assert.equal((await s.session()).items[2].choice, 3, 'the choice is saved as the option it shows');
    assert.deepEqual(await controls(), { prev: 'enabled', check: 'enabled', next: 'ghost', finish: false });

    await s.click('[data-act=next]');
    assert.equal(await s.text('.opt-note'), '0 of 2 selected.');
    assert.deepEqual(await controls(), { prev: 'enabled', check: 'disabled', next: 'absent', finish: true });

    // The answer review shows the same marks as plain blocks, with no form controls.
    await s.click('.controls .go');
    await s.click('[data-act=submit]');
    await s.reply('Finish this session?', 'Finish');
    await s.until(() => __t.has('input[name=review-filter]'));
    await s.set('input[name=review-filter][value=all]');
    assert.deepEqual(
      await s.options('.review article:first-child'),
      [
        ['A', 'Fourth', '', false, 'Fourth is wrong.'],
        ['B', 'Third', 'right', false, ''],
        ['C', 'Second', '', false, 'Second is wrong.'],
        ['D', 'First', 'wrong', true, 'D misses B.'],
      ].map(([letter, text, mark, yours, why]) => ({ tag: 'DIV', letter, text, mark, control: null, yours, why })),
    );
    assert.deepEqual(page.errors, []);
  });

  test('a checked wrong answer looks different from the correct one, in words, icons and colour', async (t) => {
    const page = await open(t, '#practice');
    const s = steps(page);
    await s.until(() => __t.has('#practice-form'));
    await page.eval(() => __t.$('#practice-form').requestSubmit());
    await s.until(() => __t.has('.qhead'));
    const p = await s.positions();
    await s.pick(p.wrong[0]);
    await s.click('[data-act=check]');
    const look = (pos) =>
      page.eval((i) => {
        const o = document.querySelectorAll('.opts .opt')[i];
        const css = getComputedStyle(o);
        const probe = (name) => {
          const d = document.body.appendChild(document.createElement('i'));
          d.style.color = `var(${name})`;
          const { color } = getComputedStyle(d);
          d.remove();
          return color;
        };
        const names = Object.fromEntries(['--red', '--red-bg', '--green', '--mist'].map((n) => [probe(n), n]));
        return {
          pill: o.querySelector('.pill').textContent,
          background: names[css.backgroundColor],
          border: names[css.borderTopColor],
          style: css.borderTopStyle,
          ring: css.boxShadow,
          letter: names[getComputedStyle(o.querySelector('.letter')).backgroundColor],
        };
      }, pos);
    assert.deepEqual(await look(p.wrong[0]), {
      pill: '✗ Your answer, incorrect',
      background: '--red-bg',
      border: '--red',
      style: 'dashed',
      ring: 'none',
      letter: '--red',
    });
    assert.deepEqual(await look(p.right[0]), {
      pill: '✓ Correct answer',
      background: '--mist',
      border: '--green',
      style: 'solid',
      ring: 'none',
      letter: '--green',
    });
    const nav = await page.eval(() => {
      const b = __t.$('.navgrid button');
      return [b.getAttribute('aria-label'), getComputedStyle(b, '::before').content];
    });
    assert.deepEqual(nav, ['Question 1, answered, incorrect', '"✗"']);
    assert.match(await s.text('.legend'), /✓: correct✗: incorrect/);
    assert.deepEqual(page.errors, []);
  });

  test('a mock exam resumes after a reload, submits, and is scored when time runs out', async (t) => {
    const page = await open(t, '?minutes=1#home');
    const s = steps(page);
    const startExam = async () => {
      await s.click('[data-act=start-exam]');
      await s.reply('Start a mock exam?', 'Start the clock');
      await s.until(() => __t.has('.qhead'));
    };
    const moveDeadline = (ms) =>
      page.eval((ms) => {
        const session = __t.session();
        session.deadline = Date.now() + ms;
        localStorage.setItem('ccaf.current.v1', JSON.stringify(session));
      }, ms);

    await s.click('[data-act=start-exam]');
    assert.match(await s.reply('Start a mock exam?', 'Not now'), /60 questions from 4 random scenarios, 1 minutes\./);
    assert.equal(await s.has('.qhead'), false);
    await startExam();
    assert.equal(await s.text('#session-label'), 'Mock exam: 0 of 60 answered');
    assert.equal(await page.eval(() => __t.$('#timer').className), 'late', 'under five minutes left');

    // The scenario box stays closed once closed.
    await s.click('#scenario-box summary');
    await s.until(() => !__t.$('#scenario-box').open);
    await s.click('[data-act=next]');
    assert.equal(await page.eval(() => __t.$('#scenario-box').open), false);
    await s.click('[data-act=prev]');

    for (let i = 0; i < 3; i++) {
      const p = await s.positions();
      for (const pos of p.right) await s.key(String(pos + 1));
      await s.click('[data-act=next]');
    }

    // Reload and resume where it was.
    await page.reload();
    assert.match(await s.reply('Resume your unfinished session?', 'Resume'), /^Mock exam started .+, 3 of 60 answered\.$/);
    await s.until(() => __t.has('.qhead'));
    assert.equal(await s.text('#session-label'), 'Mock exam: 3 of 60 answered');

    // Submit through the review screen.
    await s.click('[data-act=review]');
    await s.click('[data-act=submit]');
    await s.reply('Submit your exam?', 'Submit exam');
    await s.until(() => __t.has('input[name=review-filter]'));
    assert.match(await s.text('.hero h1'), /^Not yet a pass: 3 of 60 correct \(5%\)$/);
    assert.equal(await page.eval(() => document.querySelectorAll('table.stack')[0].tBodies[0].rows.length), 4, 'one row per scenario');
    assert.equal(await page.eval(() => document.querySelector('input[name=review-filter]:checked').value), 'all');

    // Time ran out while the page was closed.
    await startExam();
    await moveDeadline(-1_000);
    await page.reload();
    assert.match(await s.reply('An unfinished exam ran out of time', 'Score it'), /It will be scored with the answers given\./);
    await s.reply('Time is up', 'See results');
    assert.match(await s.view(), /submitted when time ran out/);

    // Time runs out on screen.
    await startExam();
    await moveDeadline(1_200);
    await page.reload();
    await s.reply('Resume your unfinished session?', 'Resume');
    await s.reply('Time is up', 'See results');

    // An unfinished exam can be thrown away.
    await startExam();
    await page.reload();
    await s.reply('Resume your unfinished session?', 'Discard');
    await s.until(() => !__t.$('#nav').hidden);
    assert.equal(await page.eval(() => __t.session()), null);

    // History lists the three scored mocks; one is reviewed and one deleted.
    await page.eval(() => (location.hash = '#history'));
    await s.until(() => __t.count('table.stack tbody tr') === 3);
    await s.click('[data-act=open-attempt]');
    await s.until(() => __t.has('input[name=review-filter]'));
    assert.equal(await page.eval(() => document.querySelector('input[name=review-filter]:checked').value), 'incorrect');
    await s.click('[data-act=start-exam]');
    await s.reply('Start a mock exam?', 'Not now');
    await s.click('[data-act=home]');
    await s.until(() => __t.text().includes('Latest mock exam'));
    assert.match(await s.text('.hero h1'), /^Not yet a pass: \d+ of 60 correct$/);
    // No domain is near 70% after three low mocks, so the advice names all five.
    assert.equal(await s.text('.hero .checks li:nth-child(2)'), 'Every domain at 70%+ across those mocks (work on D1, D2, D3, D4, D5)');

    await page.eval(() => (location.hash = '#history'));
    await s.until(() => __t.has('[data-act=delete-attempt]'));
    await s.click('[data-act=delete-attempt]');
    await s.reply('Delete this session?', 'Keep it');
    assert.equal(await s.count('table.stack tbody tr'), 3);
    await s.click('[data-act=delete-attempt]');
    await s.reply('Delete this session?', 'Delete');
    await s.until(() => __t.count('table.stack tbody tr') === 2);
    assert.deepEqual(page.errors, []);
  });

  test('a button whose action does not apply where it is clicked does nothing', async (t) => {
    const page = await open(t, '#history');
    const s = steps(page);
    // Session actions with no session in progress, and an action the app does not know; a throw would fail the check on page errors.
    for (const act of ['next', 'flag', 'jump', 'no-such-action']) await s.stray(act);
    // The missed deck starts empty, so its button is disabled, and a click sent to it anyway is ignored.
    await s.send('[data-act=quick][data-prefer=missed]');
    assert.equal(await page.eval(() => __t.dialog()), null, 'no "Nothing to practise" dialog opens');
    assert.equal(await s.has('.qhead'), false, 'no session starts');

    // In a session, an action the app does not know still does nothing.
    await page.eval(() => (location.hash = '#home'));
    await s.until(() => __t.has('[data-act=quick][data-prefer=mixed]'));
    await s.click('[data-act=quick][data-prefer=mixed]');
    await s.until(() => __t.has('.qhead'));
    await s.stray('no-such-action');
    assert.equal(await s.question(), 1, 'the session stays on its first question');
    assert.deepEqual(page.errors, []);
  });

  test('the question bank searches, filters, reveals answers and exports rows', async (t) => {
    const page = await open(t, '#bank');
    const s = steps(page);
    const counted = () => page.eval(() => __t.text('#bank-count'));
    await s.until(() => __t.has('#bank-count') && __t.text('#bank-count'));
    const total = Number((await counted()).match(/\((\d+) in the bank\)/)[1]);
    assert.equal(total, questions.length);

    await s.set('#f-q', 'zzqqxx nothing');
    await s.until(() => __t.text('#bank-list') === 'No questions match.');
    await s.set('#f-q', '');
    await s.until(() => __t.text('#bank-count').startsWith('Showing 25 of'));

    await s.set('#f-domain', '2');
    const tasks = await page.eval(() => [...document.querySelectorAll('#f-task option')].map((o) => o.value));
    assert.ok(
      tasks.slice(1).every((v) => v.startsWith('2.')),
      'tasks follow the chosen domain',
    );
    assert.equal(await page.eval(() => document.activeElement.id), 'f-domain');
    await s.set('#f-task', tasks[1]);
    await s.set('#f-source', 'claude');
    await s.set('#f-kind', 'single');
    await s.set('#f-scenario', String(questions.find((q) => q.task === tasks[1]).scenario));
    assert.match(await counted(), /^Showing \d+ of \d+ matching questions/);
    await s.set('#f-reveal');
    assert.equal(await page.eval(() => [...document.querySelectorAll('#bank-list details')].every((d) => d.open)), true);

    for (const sel of ['#f-domain', '#f-source', '#f-kind', '#f-scenario']) await s.set(sel, '');
    assert.equal(await counted(), `Showing 25 of ${total} matching questions (${total} in the bank).`);
    await s.click('#bank-more');
    assert.match(await counted(), /^Showing 50 of/);

    // A filter change after scrolling brings the results back into view.
    await page.eval(() => window.scrollTo(0, document.body.scrollHeight));
    await s.set('#f-kind', 'multi');
    assert.ok(await page.eval(() => __t.$('#bank-list').getBoundingClientRect().top >= -1));

    // Export hands the matching rows to the host, with answers as letters.
    const exported = () =>
      page.eval(() => {
        let out = null;
        dispatchEvent(new CustomEvent('claude:export', { detail: { setRows: (sel, rows) => (out = { sel, rows }) } }));
        return out;
      });
    const rows = await exported();
    assert.equal(rows.sel, '#bank-list');
    assert.equal(rows.rows.length, questions.filter((q) => Array.isArray(q.answer)).length);
    assert.deepEqual(Object.keys(rows.rows[0]), [
      'ID',
      'Domain',
      'Task',
      'Scenario',
      'Question',
      'Option A',
      'Option B',
      'Option C',
      'Option D',
      'Option E',
      'Type',
      'Answer',
      'Explanation',
    ]);
    assert.equal(rows.rows[0].Type, 'Multiple response');
    assert.match(rows.rows[0].Answer, /^[A-E], [A-E]$/);
    await page.eval(() => (location.hash = '#home'));
    await s.until(() => !__t.has('#bank-list'));
    assert.equal(await exported(), null, 'nothing to export away from the bank');
    assert.deepEqual(page.errors, []);
  });

  test("shortcut keys choose, move and flag, and leave other keys and an option group's own arrows alone", async (t) => {
    const four = questions.filter((q) => !Array.isArray(q.answer) && q.options.length === 4).slice(0, 2);
    const items = four.map((q) => ({ id: q.id, order: [...q.options.keys()], choice: null, flagged: false }));
    const page = await open(t, '', { init: saveLocally(savedSession({ items })) });
    const s = steps(page);
    // The page helper returns whether the event went through, so a key the app acts on comes back false.
    const prevented = async (key, sel) => !(await s.key(key, sel));
    await s.reply('Resume your unfinished session?', 'Resume');
    await s.until(() => __t.has('.qhead'));

    assert.equal(await prevented('e'), false, 'E is not an option of a four-option question');
    assert.equal((await s.session()).items[0].choice, null);
    assert.equal(await prevented('2'), true);
    assert.equal((await s.session()).items[0].choice, 1);
    assert.equal(await prevented('ArrowRight', 'input[name=opt][value="0"]'), false, 'on an option, arrows are left to move between the options');
    assert.equal(await s.question(), 1);
    assert.equal(await prevented('ArrowRight'), true);
    assert.equal(await s.question(), 2);
    assert.equal(await prevented('F'), false, 'F flags but has no usual effect to stop');
    assert.equal((await s.session()).items[1].flagged, true, 'F flags in either case');
    assert.deepEqual(page.errors, []);
  });

  test('the home page sums up a first visit, a failed and a passed mock, missed and unseen questions', async (t) => {
    const bp = JSON.parse(readFileSync(join(site, 'data', 'exam.json'), 'utf8'));
    const ex = bp.exam;
    const n = questions.length;
    // Mock exams over the first 60 questions, the first `right` of them answered correctly.
    const exam = (right, extra) => {
      const items = questions.slice(0, 60).map((q, i) => ({ id: q.id, order: [...q.options.keys()], choice: null, flagged: false, correct: i < right }));
      const byDomain = {};
      for (const [i, q] of questions.slice(0, 60).entries()) {
        byDomain[q.domain] ??= { correct: 0, total: 0 };
        byDomain[q.domain].total++;
        if (i < right) byDomain[q.domain].correct++;
      }
      return {
        id: `exam-${right}`,
        mode: 'exam',
        edition: '2026',
        label: 'Mock exam',
        startedAt: Date.UTC(2026, 5, 15, 10),
        finishedAt: Date.UTC(2026, 5, 15, 12),
        items,
        correct: right,
        total: 60,
        byDomain,
        ...extra,
      };
    };
    // A later practice session: one more question from the bank, answered rightly, and one since
    // retired from the bank, answered wrongly, which can no longer be practised and so is not counted as missed.
    const practice = {
      id: 'practice-1',
      mode: 'practice',
      label: 'Practice',
      finishedAt: Date.UTC(2026, 5, 16, 12),
      items: [questions[60].id, 'retired-question'].map((id, i) => ({ id, order: [0, 1, 2, 3], choice: 0, flagged: false, correct: i === 0 })),
      correct: 1,
      total: 2,
      scaled: 1000,
      passed: true,
      byDomain: {},
    };
    const withAttempts = (attempts, host) =>
      `${host ? claudeHost(host) : ''}localStorage.setItem('ccaf.attempts.v1', ${JSON.stringify(JSON.stringify(attempts))});`;
    const home = async (attempts, host) => {
      const page = await open(t, '', { init: withAttempts(attempts, host) });
      await page.waitFor(() => __t.has('[data-act=start-exam]'));
      const summary = await page.eval(() => {
        const text = (el) => el.textContent.replace(/\s+/g, ' ').trim();
        const cards = [...document.querySelectorAll('#view .grid .card')];
        const missed = __t.$('[data-act=quick][data-prefer=missed]');
        return {
          fail: __t.$('.hero').classList.contains('fail'),
          hero: [...document.querySelectorAll('.hero-grid > div:first-child > p, .hero .big, .hero h1')].map(text),
          bars: !!cards[0].querySelector('.bars'),
          accuracyNote: cards[0].querySelector('p.muted') ? text(cards[0].querySelector('p.muted')) : null,
          weakest: cards[0].querySelector('[data-domain]')?.dataset.domain ?? null,
          missed: [text(cards[1].querySelector('.qnum')), missed.dataset.n, missed.disabled],
          readiness: text(document.querySelector('.hero .checks li:nth-child(3)')),
          bank: text(cards[2].querySelector('p')),
          facts: [...cards[3].querySelectorAll('li')].map(text),
          storage: text(document.querySelector('#view section:last-of-type > p.wrap')),
        };
      });
      assert.deepEqual(page.errors, []);
      return summary;
    };
    const facts = bp.facts.map((f) => `${f.fact} (${f.basis})`.replace(/\s+/g, ' ').trim());

    assert.deepEqual(await home([]), {
      fail: false,
      hero: [
        'Unofficial practice exam for the Claude Certified Architect (Foundations)',
        String(ex.questions),
        `questions, ${ex.minutes} minutes, ${ex.scenariosPerExam} of ${bp.scenarios.length} scenarios`,
        `Scored from ${ex.scaleMin} to ${ex.scaleMax}, pass at ${ex.passScaled}. No feedback until you submit, then every answer is explained.`,
      ],
      bars: false,
      accuracyNote: 'Your accuracy per domain appears here after your first session.',
      weakest: null,
      missed: ['0', '0', true],
      readiness: 'Missed deck cleared (0 questions waiting)',
      bank: `${n} questions, ${n} not yet seen.`,
      facts,
      storage: 'Your history is saved in this browser.',
    });

    // The latest mock exam leads, even with a practice session after it; 45 missed questions offer at most 40.
    const failed = await home([exam(15, { scaled: 412, passed: false }), practice]);
    assert.match(failed.hero[0], /^Latest mock exam, \d{1,2} [A-Z][a-z]{2} \d{4}, \d{2}:\d{2}$/);
    assert.deepEqual(failed.hero.slice(1), [
      '412',
      'Not yet a pass: 15 of 60 correct',
      `Scaled score out of ${ex.scaleMax}; the pass mark is ${ex.passScaled}.`,
    ]);
    assert.equal(failed.fail, true);
    assert.equal(failed.bars, true);
    assert.match(failed.weakest, /^\d$/);
    assert.deepEqual(failed.missed, ['45', '40', false]);
    assert.equal(failed.readiness, 'Missed deck cleared (45 questions waiting)');
    assert.equal(failed.bank, `${n} questions, ${n - 61} not yet seen.`, 'a retired question does not count as seen');

    // The history page counts the same deck.
    const history = await open(t, '#history', { init: withAttempts([exam(15, { scaled: 412, passed: false }), practice]) });
    await history.waitFor(() => __t.has('[data-act=quick][data-prefer=missed]'));
    const deck = await history.eval(() => {
      const card = [...document.querySelectorAll('.card')].find((c) => c.querySelector('h2')?.textContent === 'Missed deck');
      return [card.querySelector('.qnum').textContent, card.querySelector('[data-act=quick]').dataset.n];
    });
    assert.deepEqual(deck, ['45', '40']);
    assert.deepEqual(history.errors, []);

    const passed = await home([exam(60, { scaled: 900, passed: true })]);
    assert.deepEqual([passed.fail, passed.hero[1], passed.hero[2], passed.missed], [false, '900', 'Pass: 60 of 60 correct', ['0', '0', true]]);

    // Inside Claude but signed out, the storage line says how to keep history across devices.
    const signedOut = await home([], { install: 'unavailable', signedOut: true });
    assert.equal(
      signedOut.storage,
      'Your history is saved in this browser. Sign in to Claude to keep your history across devices. For now it stays in this browser.',
    );
  });

  test('inside Claude, history is saved to the account and the app can be installed', async (t) => {
    const page = await open(t, '', { init: claudeHost({ install: 'available' }) });
    const s = steps(page);
    await s.until(() => __t.text().includes('Your history is saved privately to your Claude account.'));
    await s.until(() => !__t.$('#install').hidden);
    assert.equal(await s.text('#install'), 'Install as app');
    await s.click('#install');
    await s.until(() => __t.text('#install') === 'Open app');
    await s.click('#install');
    await s.until(() => window.__host.installs.length === 2);
    assert.deepEqual(await page.eval(() => window.__host.installs), ['request', 'open']);

    await s.click('[data-act=quick][data-prefer=unseen]');
    await s.until(() => __t.has('.qhead'));
    await s.click('[data-act=review]');
    await s.click('[data-act=submit]');
    await s.reply('Finish this session?', 'Finish');
    await s.until(() => [...window.__host.data.keys()].some((k) => k.startsWith('data/users/viewer-1/profile/attempts/')));
    await page.eval(() => (location.hash = '#history'));
    await s.until(() => __t.text().includes('Saved privately to your Claude account; nobody else can see it.'));
    assert.deepEqual(page.errors, []);
  });

  test('in the desktop app, the dock gets the app icon', async (t) => {
    const page = await open(t, '', { init: claudeHost({ dock: true }) });
    assert.match(await page.waitFor(() => window.__host.icon), /^data:image\/png;base64,/);
    assert.equal(await page.eval(() => __t.$('#install').hidden), true);
    assert.deepEqual(page.errors, []);
  });

  test('an unfinished session offered on opening can be dismissed and kept, or discarded once its time is up', async (t) => {
    const page = await open(t, '', { init: saveLocally(savedSession()) });
    const s = steps(page);
    await page.waitFor(() => __t.dialog());
    await s.key('Escape');
    await s.until(() => __t.has('[data-act=quick][data-prefer=mixed]'));
    assert.equal((await s.session()).id, 'saved-1', 'dismissing the offer keeps the session for later');
    await page.reload();
    assert.match(await s.reply('Resume your unfinished session?', 'Discard'), /^Saved session started /);
    assert.equal(await s.session(), null);

    const expired = await open(t, '', { init: saveLocally(savedSession({ limitMs: 60_000, deadline: Date.now() - 1_000 })) });
    const e = steps(expired);
    assert.match(await e.reply('An unfinished exam ran out of time', 'Discard'), /It will be scored with the answers given\.$/);
    await e.until(() => __t.has('[data-act=quick][data-prefer=mixed]'));
    assert.equal(await e.session(), null, 'the expired session is gone');
    assert.deepEqual(await expired.eval(() => __t.attempts()), [], 'and was not scored');
    assert.deepEqual([page.errors, expired.errors], [[], []]);
  });

  // A saved practice session of three questions, left on the second, which has since been retired.
  const shortened = (extra = {}) => {
    const item = (id, choice = null) => ({ id, order: [0, 1, 2, 3], choice, flagged: false });
    const [first, second] = questions.filter((q) => !Array.isArray(q.answer));
    return savedSession({ items: [item(first.id, first.answer), item('retired-1', 0), item(second.id)], index: 1, ...extra });
  };
  const outOfTime = () => ({ limitMs: 60_000, deadline: Date.now() - 1_000 });
  const SHORTENED = '1 question has left the question bank since this session started, so the session and its score no longer include it.';

  test('resuming a saved session leaves out a retired question, says so, and moves on to the next one', async (t) => {
    const page = await open(t, '', { init: saveLocally(shortened()) });
    const s = steps(page);
    const offer = await s.reply('Resume your unfinished session?', 'Resume');
    assert.match(offer, /, 1 of 2 answered\./);
    assert.ok(offer.endsWith(SHORTENED), offer);
    await s.until(() => __t.has('.qhead'));
    assert.equal(await s.question(), 2);
    assert.equal(await s.count('[data-act=jump]'), 2);
    await s.click('[data-act=prev]');
    assert.equal(await s.question(), 1);
    assert.deepEqual(page.errors, []);
  });

  test('a saved session that ran out of time is scored without its retired question', async (t) => {
    const page = await open(t, '', { init: saveLocally(shortened(outOfTime())) });
    const s = steps(page);
    assert.ok((await s.reply('An unfinished exam ran out of time', 'Score it')).endsWith(SHORTENED));
    await s.reply('Time is up', 'See results');
    assert.match(await s.text('.hero h1'), /1 of 2 correct \(50%\)/);
    assert.deepEqual(page.errors, []);
  });

  // A hot reload makes no offer that could carry the note, so it shows a message of its own.
  test('a hot reload leaves out a retired question and says so, whether or not time is up', async (t) => {
    const host = (extra) => claudeHost({ install: 'unavailable', hot: shortened(extra) });
    const live = await open(t, '', { init: host(), ready: () => document.querySelector('.qhead') });
    assert.equal(await steps(live).reply('Your session has changed', 'Continue'), SHORTENED);
    assert.equal(await steps(live).question(), 2);
    const late = await open(t, '', { init: host(outOfTime()) });
    assert.ok((await steps(late).reply('Time is up', 'See results')).endsWith(SHORTENED));
    assert.deepEqual([live.errors, late.errors], [[], []]);
  });

  test('a session whose questions have all been retired is cleared, and the candidate is told once', async (t) => {
    const gone = savedSession({ items: [{ id: 'retired-1', order: [0, 1, 2, 3], choice: 0, flagged: false }] });
    // It is offered by a hot reload as well as saved, as it would be in Claude.
    const page = await open(t, '', { init: claudeHost({ install: 'unavailable', signedOut: true, hot: gone }) + saveLocally(gone) });
    const s = steps(page);
    const told = await s.reply('Your unfinished session has ended', 'OK');
    assert.equal(told, 'Its questions have all left the question bank since it started, so it cannot be resumed or scored.');
    await s.until(() => __t.has('[data-act=quick][data-prefer=mixed]'));
    assert.equal(await s.session(), null);
    assert.equal(await page.eval(() => __t.dialog()), null);
    assert.deepEqual(page.errors, []);
  });

  test('the answer review of a past session says how many of its questions have been retired', async (t) => {
    const [q] = questions;
    const item = (id) => ({ id, order: [0, 1, 2, 3], choice: null, flagged: false, correct: false });
    const attempt = (id, label, items) => ({
      id,
      label,
      items,
      mode: 'practice',
      finishedAt: Date.now(),
      durationMs: 1_000,
      scenarios: [],
      settings: {},
      correct: 0,
      total: items.length,
      unanswered: items.length,
      scaled: 100,
      passed: false,
      byDomain: {},
      byTask: {},
      byScenario: {},
    });
    const list = [attempt('p-1', 'Shortened', [item(q.id), item('retired-1'), item('retired-2')]), attempt('p-2', 'Whole', [item(q.id)])];
    const page = await open(t, '#history', { init: `localStorage.setItem('ccaf.attempts.v1', ${JSON.stringify(JSON.stringify(list))});` });
    const s = steps(page);
    await s.until(() => __t.has('[data-act=open-attempt]'));
    await s.click('[data-act=open-attempt][data-id="p-1"]');
    await s.until(() => __t.has('.review'));
    assert.match(await s.text('.hero h1'), /0 of 3 correct/);
    assert.match(await s.text('#review-note'), /^2 questions from this session have since left the question bank/);
    assert.equal(await s.count('.review article'), 1);

    await page.eval(() => (location.hash = '#home'));
    await page.eval(() => (location.hash = '#history'));
    await s.until(() => __t.has('[data-act=open-attempt]'));
    await s.click('[data-act=open-attempt][data-id="p-2"]');
    await s.until(() => __t.has('.review'));
    assert.equal(await s.has('#review-note'), false);
    assert.deepEqual(page.errors, []);
  });

  test('inside Claude, a session saved to the account is offered once the account connects', async (t) => {
    const cloud = savedSession({ settings: { feedback: 'each', label: 'Cloud session' } });
    const page = await open(t, '', { init: claudeHost({ install: 'unavailable', seed: { 'data/users/viewer-1/current': { session: cloud } } }) });
    const s = steps(page);
    assert.match(await s.reply('Resume your unfinished session?', 'Resume'), /^Cloud session started .+, 0 of 1 answered\.$/);
    await s.until(() => __t.has('.qhead'));
    assert.equal(await s.text('#session-label'), 'Cloud session: 0 of 1 answered');
    assert.deepEqual(page.errors, []);
  });

  test('a hot reload restores the session in progress, and scores it if its time is up', async (t) => {
    const q = questions[0];
    const session = (extra = {}) => ({
      id: 'hot-1',
      mode: 'practice',
      scenarios: [],
      items: [{ id: q.id, order: [...q.options.keys()], choice: null, flagged: false }],
      limitMs: null,
      deadline: null,
      startedAt: Date.now(),
      settings: { feedback: 'each', label: 'Hot session' },
      index: 0,
      screen: 'question',
      updatedAt: Date.now(),
      ...extra,
    });
    const live = await open(t, '', { init: claudeHost({ install: 'unavailable', hot: session() }), ready: () => document.querySelector('.qhead') });
    assert.equal(await steps(live).text('#session-label'), 'Hot session: 0 of 1 answered');
    assert.equal(await live.eval(() => window.__host.snapshot().session.id), 'hot-1');
    assert.deepEqual(live.errors, []);

    // A hot session in progress wins over one saved earlier: the saved one is not even read.
    const both = await open(t, '', {
      init: claudeHost({ install: 'unavailable', hot: session() }) + saveLocally(savedSession()),
      ready: () => document.querySelector('.qhead'),
    });
    await both.waitFor(() => window.__host.reads.includes('data/users/viewer-1/profile/attempts'));
    assert.equal(await both.eval(() => __t.dialog()), null, 'no offer to resume the saved session');
    assert.deepEqual(await both.eval(() => window.__host.reads), ['data/users/viewer-1/profile/attempts']);
    assert.equal(await steps(both).text('#session-label'), 'Hot session: 0 of 1 answered');
    assert.deepEqual(both.errors, []);

    // A timed session keeps its clock running.
    const timed = await open(t, '', {
      init: claudeHost({ install: 'unavailable', hot: session({ limitMs: 600_000, deadline: Date.now() + 600_000 }) }),
      ready: () => document.querySelector('.qhead'),
    });
    assert.equal(await timed.eval(() => __t.$('#timer').hidden), false);
    assert.match(await steps(timed).text('#timer'), /^(9:5\d|10:00)$/);
    assert.deepEqual(timed.errors, []);

    // A session whose questions have left the bank is dropped, and the home page shows.
    const stale = await open(t, '', {
      init: claudeHost({ install: 'unavailable', hot: session({ items: [{ id: 'no-such-question', order: [0, 1, 2, 3], choice: null, flagged: false }] }) }),
    });
    await stale.waitFor(() => __t.has('[data-act=quick][data-prefer=mixed]'));
    assert.equal(await stale.eval(() => __t.has('.qhead')), false);
    assert.deepEqual(stale.errors, []);

    // A host that offers the session as hot.data, without hot.ready, restores it too.
    const data = await open(t, '', { init: claudeHost({ install: 'unavailable', hotData: session() }), ready: () => document.querySelector('.qhead') });
    assert.equal(await steps(data).text('#session-label'), 'Hot session: 0 of 1 answered');
    assert.deepEqual(data.errors, []);

    const late = await open(t, '', { init: claudeHost({ install: 'unavailable', hot: session({ limitMs: 60_000, deadline: Date.now() - 1 }) }) });
    await steps(late).reply('Time is up', 'See results');
    assert.match(await steps(late).view(), /Hot session, .+, submitted when time ran out/);
    assert.deepEqual(late.errors, []);
  });

  test('a bank that fails to load explains how to run the app', async (t) => {
    const page = await open(t, '', {
      intercept: ['*/data/questions.json'],
      ready: () => document.querySelector('#view h1')?.textContent.includes('did not load'),
    });
    assert.match(await steps(page).view(), /The question bank did not load\s*data\/questions\.json: 404\s*Run make serve/);
    assert.deepEqual(page.errors, []);
  });

  test('a build without its study guide or build details still runs', async (t) => {
    const page = await open(t, '#study', {
      intercept: ['*/data/guide.json', '*/data/build.json'],
      ready: () => document.querySelector('#view h1, #view .guide'),
    });
    assert.match(await steps(page).view(), /The study guide is missing from this build\./);
    assert.equal(await steps(page).text('#build-info'), '');
    assert.deepEqual(page.errors, []);
  });

  test('a bank of one question counts it in the singular', async (t) => {
    const [only] = questions;
    // One practice session that answered the question wrongly, so it is also the one question in the missed deck.
    const attempt = {
      id: 'practice-1',
      mode: 'practice',
      label: 'Practice',
      finishedAt: Date.UTC(2026, 5, 16, 12),
      items: [{ id: only.id, order: [...only.options.keys()], choice: 0, flagged: false, correct: false }],
      correct: 0,
      total: 1,
      scaled: 100,
      passed: false,
      byDomain: {},
    };
    const page = await open(t, '', {
      init: `localStorage.setItem('ccaf.attempts.v1', ${JSON.stringify(JSON.stringify([attempt]))});`,
      replace: {
        'data/questions.json': JSON.stringify([only]),
        'data/build.json': JSON.stringify({ edition: '2026', questions: 1, builtAt: new Date().toISOString(), commit: null }),
      },
    });
    const s = steps(page);
    // The text of the first paragraph in the card with this title.
    const card = (title) =>
      page.eval((title) => {
        const found = [...document.querySelectorAll('#view .card')].find((c) => c.querySelector('h2')?.textContent === title);
        return found?.querySelector('p').textContent.replace(/\s+/g, ' ').trim();
      }, title);

    await s.until(() => __t.has('[data-act=start-exam]'));
    assert.equal(await s.text('#build-info'), 'Edition 2026, 1 question.');
    assert.equal(await card('Question bank'), '1 question, 0 not yet seen.');

    await s.click('#nav a[href="#bank"]');
    assert.equal(await s.until(() => __t.has('#bank-count') && __t.text('#bank-count')), 'Showing 1 of 1 matching question (1 in the bank).');

    await s.click('#nav a[href="#practice"]');
    assert.equal(await s.until(() => __t.has('#pool') && __t.text('#pool')), '1 matching question; this session uses 1.');

    await s.click('#nav a[href="#history"]');
    await s.until(() => __t.has('[data-act=quick][data-prefer=missed]'));
    assert.equal(await card('Missed deck'), '1 question');
    assert.deepEqual(page.errors, []);
  });
});

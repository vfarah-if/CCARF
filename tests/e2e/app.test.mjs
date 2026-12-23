// End-to-end tests run the built app in headless Chrome and use it the way a
// candidate does. Each test gets a fresh page with its own storage, drives it
// through the DOM, and fails on any error the page logs or throws. Under
// `make coverage` the browser's coverage of app/app.js joins the unit tests'
// coverage in one report.
//
// Chrome is found automatically (or set CHROME_PATH). Without it these tests are
// skipped locally and fail in CI, where CI=true.

import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, test } from 'node:test';
import { buildSite } from '../../scripts/build.mjs';
import { createStaticServer } from '../../scripts/serve.mjs';
import { ROOT } from '../helpers/fixtures.mjs';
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
  };
  window.__t = t;
}

// A fake Claude host with the artifact database, the viewer's id, the desktop
// app and hot reload, enough for the app's code paths inside Claude.
const claudeHost = (opts) => `(() => {
  const opts = ${JSON.stringify(opts)};
  const data = new Map();
  const doc = (path) => ({
    collection: (name) => col(path + '/' + name),
    get: async () => ({ exists: data.has(path), data: () => data.get(path) }),
    set: async (v) => void data.set(path, JSON.parse(JSON.stringify(v))),
    delete: async () => void data.delete(path),
  });
  const col = (path) => ({
    doc: (id) => doc(path + '/' + id),
    get: async () => ({ docs: [...data].filter(([p]) => p.startsWith(path + '/') && !p.slice(path.length + 1).includes('/')).map(([, v]) => ({ data: () => v })) }),
  });
  const host = (window.__host = { data, icon: null, installs: [], snapshot: null });
  const desktop = opts.dock
    ? { app: { dock: { setIcon: async (url) => void (host.icon = url) } } }
    : { install: {
        state: async () => opts.install,
        request: async () => (host.installs.push('request'), 'installed'),
        open: async () => (host.installs.push('open'), 'opened'),
      } };
  window.claude = {
    use: async (name) => ({ db: { doc }, user: { id: async () => 'viewer-1' }, desktop })[name] ?? null,
    hot: opts.hot ? { ready: (fn) => fn({ session: opts.hot }), snapshot: (fn) => void (host.snapshot = fn) } : undefined,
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
    questions = JSON.parse(readFileSync(join(site, 'data', 'questions.json'), 'utf8'));
    server = createStaticServer(site);
    await new Promise((r) => server.listen(0, '127.0.0.1', r));
    origin = `http://127.0.0.1:${server.address().port}`;
    chrome = await launchChrome(CHROME);
  });

  after(async () => {
    // The other modules in app/ load in Node too, where the unit tests measure them directly.
    saveCoverage(coverage, origin, join(ROOT, 'app'), ['app.js']);
    await chrome?.close();
    server?.close();
    if (site) rmSync(site, { recursive: true, force: true });
  });

  // Opens the app at path in a fresh page and waits for it to finish loading.
  // Requests matching an `intercept` pattern get a 404, to test failed loads.
  async function open(t, path = '', { init, intercept = [], ready = () => document.querySelector('#build-info')?.textContent } = {}) {
    const page = await openPage(chrome.connection, { blockUrls: FONTS });
    t.after(async () => {
      await page.close();
      coverage.push(...page.coverage);
    });
    await page.send('Page.addScriptToEvaluateOnNewDocument', { source: `(${pageHelpers})();` });
    if (init) await page.send('Page.addScriptToEvaluateOnNewDocument', { source: init });
    if (intercept.length) {
      await page.send('Fetch.enable', { patterns: intercept.map((urlPattern) => ({ urlPattern })) });
      page.handle('Fetch.requestPaused', (p) => page.send('Fetch.fulfillRequest', { requestId: p.requestId, responseCode: 404, body: '' }));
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
  });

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
    // The hash does not change, so only the click handler can draw the page again: a fresh heading replaces the marked one.
    await page.eval(() => (__t.$('#view h1').dataset.stale = 'yes'));
    await s.click('#nav a[href="#practice"]');
    assert.equal(await s.text('#view h1'), 'Practice', 'the current section re-renders in place');
    assert.equal(await page.eval(() => __t.$('#view h1').dataset.stale), undefined, 'the heading is drawn afresh');

    await s.click('#nav a[href="#bank"]');
    assert.match(await s.until(() => __t.has('#bank-count') && __t.text('#bank-count')), /^Showing 25 of \d+ matching questions/);

    await s.click('#nav a[href="#history"]');
    await s.until(() => __t.text().includes('Your mock exams and practice sessions will be listed here.'));

    await s.click('#nav a[href="#study"]');
    await s.until(() => __t.has('.toc a'));
    assert.match(await s.view(), /Your readiness/);
    // A contents link scrolls to its section and stays on the guide, instead of following the link.
    await page.eval(() => window.scrollTo(0, 0));
    await s.click('.toc a:last-child');
    await s.until(() => window.scrollY > 0);
    assert.equal(await page.eval(() => location.hash), '#study');
    assert.equal(await s.has('.toc'), true);
    if (await s.has('.guide a[href^="#"]')) await s.click('.guide a[href^="#"]');

    await page.eval(() => (location.hash = '#nowhere'));
    await s.until(() => document.querySelector('#nav a[aria-current]')?.getAttribute('href') === '#home');
    await s.click('a.brand');

    await s.click('#theme');
    assert.equal(await page.eval(() => document.documentElement.dataset.theme), 'dark');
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
      assert.equal((await s.session()).settings.feedback, 'each', 'quick practice checks each answer');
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

  test('multiple-response questions, timed, with feedback at the end', async (t) => {
    const page = await open(t, '#practice');
    const s = steps(page);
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
    // The exam began on the home page, so the hash is already #home and only the Home button can close the results.
    await s.click('[data-act=home]');
    await s.until(() => __t.text().includes('Latest mock exam'));

    // Time ran out while the page was closed.
    await startExam();
    await moveDeadline(-1_000);
    await page.reload();
    assert.match(await s.reply('An unfinished exam ran out of time', 'Score it'), /It will be scored with the answers given\./);
    await s.reply('Time is up', 'See results');
    assert.match(await s.view(), /submitted when time ran out/);
    // The menu's link to the page already showing closes the results too.
    await s.click('#nav a[href="#home"]');
    await s.until(() => __t.text().includes('Latest mock exam'));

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

    // Review opens the session on its own row, at the top of the page. A short window makes the history scroll.
    await page.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 400, deviceScaleFactor: 1, mobile: false });
    await page.eval(() => window.scrollTo(0, document.body.scrollHeight));
    assert.ok((await page.eval(() => window.scrollY)) > 0, 'the history page scrolls');
    await page.eval(() =>
      [...document.querySelectorAll('table.stack tbody tr')]
        .find((row) => row.textContent.includes('3 / 60'))
        .querySelector('[data-act=open-attempt]')
        .click(),
    );
    await s.until(() => __t.has('input[name=review-filter]'));
    assert.match(await s.text('.hero h1'), /^Not yet a pass: 3 of 60 correct/);
    assert.equal(await page.eval(() => window.scrollY), 0);
    assert.deepEqual(page.errors, []);
  });

  test('a button whose action does not apply where it is clicked does nothing', async (t) => {
    const page = await open(t, '#history');
    const s = steps(page);
    // Stands in for a stale button left on the page: added, clicked and removed.
    const stray = (act) =>
      page.eval((a) => {
        const b = Object.assign(document.createElement('button'), { type: 'button' });
        b.dataset.act = a;
        document.body.append(b);
        b.click();
        b.remove();
      }, act);

    // Session actions with no session in progress, and an action the app does not know.
    for (const act of ['next', 'flag', 'jump', 'no-such-action']) await stray(act);
    // The missed deck starts empty, so its button is disabled, and a click sent to it anyway is ignored.
    await page.eval(() => __t.$('[data-act=quick][data-prefer=missed]').dispatchEvent(new MouseEvent('click', { bubbles: true })));
    assert.equal(await page.eval(() => __t.dialog()), null);
    assert.equal(await s.has('.qhead'), false);

    // In a session, an action the app does not know still does nothing.
    await page.eval(() => (location.hash = '#home'));
    await s.until(() => __t.has('[data-act=quick][data-prefer=mixed]'));
    await s.click('[data-act=quick][data-prefer=mixed]');
    await s.until(() => __t.has('.qhead'));
    await stray('no-such-action');
    assert.equal(await s.question(), 1);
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
});

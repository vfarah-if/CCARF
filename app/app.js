import { buildExam, buildPractice } from './lib/select.js';
import { grade, missedDeck, seenSet, readiness, percent } from './lib/score.js';
import { relabel, LETTERS } from './lib/text.js';
import { optionOrder } from './lib/random.js';
import { createStore } from './store.js';
import { isMulti, answerList, chosenList, isAnswered, isCorrect, toggleChoice, selectLabel, countWord, selectCount } from './lib/question.js';

{
  // ---------- helpers ----------
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const view = $('#view');
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const rich = (s) => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>');
  const paras = (s) => String(s ?? '').split(/\n{2,}/).map((p) => `<p>${rich(p).replace(/\n/g, '<br>')}</p>`).join('');
  const pad = (n) => String(n).padStart(2, '0');
  const fmtClock = (ms) => {
    const s = Math.max(0, Math.ceil(ms / 1000));
    const h = Math.floor(s / 3600);
    return h ? `${h}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}` : `${Math.floor(s / 60)}:${pad(s % 60)}`;
  };
  const fmtDur = (ms) => {
    const m = Math.max(1, Math.round(ms / 60000));
    return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`;
  };
  const fmtDate = (t) => new Date(t).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const joinAnd = (xs) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
  // Correct letters as the candidate saw them (order) or as stored (no order).
  const answerLetters = (q, order) => joinAnd(answerList(q).map((ci) => LETTERS[order ? order.indexOf(ci) : ci]).sort());
  const stemHtml = (q) => `${paras(q.stem)}${isMulti(q) ? `<p class="select-n"><strong>${selectLabel(q)}</strong></p>` : ''}`;
  const readPref = (k, d) => {
    try {
      return JSON.parse(localStorage.getItem(k)) ?? d;
    } catch {
      return d;
    }
  };
  const writePref = (k, v) => {
    try {
      localStorage.setItem(k, JSON.stringify(v));
    } catch {}
  };

  // ---------- state ----------
  const S = {
    bp: null,
    questions: [],
    byId: new Map(),
    guide: null,
    build: null,
    session: null,
    result: null,
    reviewFilter: 'all',
    scenarioOpen: true,
    practice: { domains: [], scenarios: [], tasks: [], count: 20, prefer: 'mixed', kind: 'all', feedback: 'each', timed: false, ...readPref('ccaf.practice', {}) },
    bankView: { domain: '', task: '', scenario: '', source: '', kind: '', q: '', reveal: false, shown: 25 },
    optNote: null,
  };
  let store = null;
  let tick = null;
  const testMinutes = Number(new URLSearchParams(location.search).get('minutes')) || 0;

  const domain = (id) => S.bp.domains.find((d) => d.id === id);
  const task = (id) => S.bp.tasks.find((t) => t.id === id);
  const scenario = (id) => S.bp.scenarios.find((s) => s.id === id);

  // ---------- dialog ----------
  function dialog(title, bodyHtml, actions) {
    const box = $('#dialog');
    $('#dialog-title').textContent = title;
    $('#dialog-body').innerHTML = bodyHtml;
    $('#dialog-actions').innerHTML = actions
      .map((a, i) => `<button type="button" class="${a.kind || (i === actions.length - 1 ? '' : 'ghost')}" data-i="${i}">${esc(a.label)}</button>`)
      .join('');
    box.hidden = false;
    return new Promise((resolve) => {
      const done = (v) => {
        box.hidden = true;
        box.onclick = null;
        document.removeEventListener('keydown', onKey, true);
        resolve(v);
      };
      const onKey = (e) => {
        if (e.key === 'Escape') {
          e.stopPropagation();
          done(null);
        }
      };
      document.addEventListener('keydown', onKey, true);
      box.onclick = (e) => {
        const b = e.target.closest('button[data-i]');
        if (b) done(actions[Number(b.dataset.i)].value);
        else if (e.target === box) done(null);
      };
      $('#dialog-actions button:last-child')?.focus();
    });
  }

  // ---------- derived data ----------
  const attempts = () => store?.attempts() ?? [];
  const sortedAttempts = () => [...attempts()].sort((a, b) => (b.finishedAt || 0) - (a.finishedAt || 0));

  function domainAccuracy(list = attempts()) {
    const acc = Object.fromEntries(S.bp.domains.map((d) => [d.id, { correct: 0, total: 0 }]));
    for (const a of list)
      for (const [id, t] of Object.entries(a.byDomain || {}))
        if (acc[id]) {
          acc[id].correct += t.correct;
          acc[id].total += t.total;
        }
    return acc;
  }

  function bars(acc, { mark = 69 } = {}) {
    return `<div class="bars">${S.bp.domains
      .map((d) => {
        const t = acc[d.id] || { correct: 0, total: 0 };
        const p = percent(t.correct, t.total);
        return `<div class="bar"><span>D${d.id} ${esc(d.short)}</span>
          <span class="track" aria-hidden="true"><span class="fill ${t.total && p < mark ? 'low' : ''}" style="width:${t.total ? p : 0}%"></span><span class="mark" style="left:${mark}%"></span></span>
          <span class="num">${t.total ? p + '%' : '–'}</span></div>`;
      })
      .join('')}</div><p class="small muted">The line marks ${mark}%, roughly the pass mark. ${S.bp.domains.length} domains weighted ${S.bp.domains.map((d) => d.weight + '%').join(' / ')}.</p>`;
  }

  function readinessHtml() {
    const r = readiness(attempts(), S.bp);
    const atTarget = r.mocks.filter((m) => m.scaled >= r.mockScaled).length;
    const weak = S.bp.domains.filter((d) => {
      const t = r.domains[d.id];
      return !t.total || percent(t.correct, t.total) < r.domainPct;
    });
    const missed = missedDeck(attempts()).size;
    return `<ul class="checks">
      <li class="${r.mocks.length === r.streak && atTarget === r.streak ? 'ok' : ''}">Last ${r.streak} mocks at ${r.mockScaled}+ (${atTarget} of ${r.streak} so far)</li>
      <li class="${r.mocks.length && !weak.length ? 'ok' : ''}">Every domain at ${r.domainPct}%+ across those mocks${weak.length && r.mocks.length ? ` (work on ${weak.map((d) => 'D' + d.id).join(', ')})` : ''}</li>
      <li class="${missed === 0 && attempts().length ? 'ok' : ''}">Missed deck cleared (${plural(missed, 'question')} waiting)</li>
    </ul>
    <p class="small" style="margin-top:10px">${r.ready ? '<strong>You meet the readiness target. Book the exam while it is fresh.</strong>' : 'Meet all three before booking the real exam.'}</p>`;
  }

  // ---------- navigation ----------
  function markNav(name) {
    for (const a of $$('#nav a')) {
      if (a.getAttribute('href') === '#' + name) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    }
  }

  function route() {
    const inSession = !!S.session;
    $('#nav').hidden = inSession;
    $('#session-bar').hidden = !inSession;
    if (inSession) return renderSession();
    stopTimer();
    if (S.result) {
      markNav(null);
      return renderResults();
    }
    const name = (location.hash || '#home').slice(1);
    const views = { home: renderHome, practice: renderPractice, bank: renderBank, history: renderHistory, study: renderStudy };
    (views[name] || renderHome)();
    markNav(views[name] ? name : 'home');
  }

  // ---------- home ----------
  function renderHome() {
    const list = sortedAttempts();
    const last = list.find((a) => a.mode === 'exam');
    const missed = missedDeck(list);
    const seen = seenSet(list);
    const acc = domainAccuracy(list);
    const weakest = S.bp.domains
      .filter((d) => acc[d.id].total >= 5)
      .sort((a, b) => percent(acc[a.id].correct, acc[a.id].total) - percent(acc[b.id].correct, acc[b.id].total))[0];
    const ex = S.bp.exam;
    const status = store.status();
    view.innerHTML = `
      <section class="band hero ${last && !last.passed ? 'fail' : ''}">
        <div class="wrap hero-grid">
          <div>
            <p>${last ? `Latest mock exam, ${esc(fmtDate(last.finishedAt))}` : 'Unofficial practice exam for the Claude Certified Architect (Foundations)'}</p>
            <div class="big">${last ? last.scaled : ex.questions}</div>
            <h1>${last ? `${last.passed ? 'Pass' : 'Not yet a pass'}: ${last.correct} of ${last.total} correct` : `questions, ${ex.minutes} minutes, ${ex.scenariosPerExam} of ${S.bp.scenarios.length} scenarios`}</h1>
            <p>${last ? `Scaled score out of ${ex.scaleMax}; the pass mark is ${ex.passScaled}.` : `Scored from ${ex.scaleMin} to ${ex.scaleMax}, pass at ${ex.passScaled}. No feedback until you submit, then every answer is explained.`}</p>
            <div class="row">
              <button type="button" data-act="start-exam">Start a mock exam</button>
              <button type="button" class="ghost" data-act="quick" data-n="20" data-prefer="mixed">Quick practice: 20 questions</button>
            </div>
          </div>
          <div class="card" style="background:transparent;border-color:currentColor">
            <h2 class="h3">Ready to book?</h2>
            ${readinessHtml()}
          </div>
        </div>
      </section>
      <section class="band">
        <div class="wrap grid">
          <div class="card">
            <h2 class="h3">Accuracy by domain</h2>
            ${list.length ? bars(acc) : '<p class="muted">Your accuracy per domain appears here after your first session.</p>'}
            ${weakest ? `<button type="button" class="ghost" data-act="quick" data-n="20" data-domain="${weakest.id}">Practise D${weakest.id}, your weakest domain</button>` : ''}
          </div>
          <div class="card">
            <h2 class="h3">Missed questions</h2>
            <p><span class="qnum">${missed.size}</span> <span class="muted">waiting. A question leaves the deck after two correct answers in a row.</span></p>
            <button type="button" class="ghost" data-act="quick" data-prefer="missed" data-n="${Math.min(40, missed.size)}" ${missed.size ? '' : 'disabled'}>Practise missed questions</button>
          </div>
          <div class="card">
            <h2 class="h3">Question bank</h2>
            <p><span class="qnum">${S.questions.length}</span> <span class="muted">questions, ${S.questions.length - [...seen].filter((id) => S.byId.has(id)).length} not yet seen.</span></p>
            <div class="row"><button type="button" class="ghost" data-act="quick" data-n="20" data-prefer="unseen">20 unseen questions</button><a class="button ghost" href="#bank">Browse with answers</a></div>
          </div>
          <div class="card">
            <h2 class="h3">How the real exam works</h2>
            <ul class="small">${S.bp.facts.map((f) => `<li>${esc(f.fact)} <span class="muted">(${esc(f.basis)})</span></li>`).join('')}</ul>
          </div>
        </div>
        <p class="wrap small muted" style="margin-top:16px">${status.mode === 'cloud' ? 'Your history is saved privately to your Claude account.' : 'Your history is saved in this browser.'} ${esc(status.note)}</p>
      </section>`;
  }

  // ---------- practice setup ----------
  function practicePool(p = S.practice) {
    const list = attempts();
    return buildPractice(S.questions, { seen: seenSet(list), missed: missedDeck(list), domains: p.domains, tasks: p.tasks, scenarios: p.scenarios, prefer: p.prefer, kind: p.kind, count: 9999 }).items.length;
  }

  function renderPractice() {
    const p = S.practice;
    const chip = (name, value, label, checked) =>
      `<label class="chip"><input type="checkbox" name="${name}" value="${value}" ${checked ? 'checked' : ''}> ${label}</label>`;
    const radio = (name, value, label) =>
      `<label class="chip"><input type="radio" name="${name}" value="${value}" ${String(p[name]) === String(value) ? 'checked' : ''}> ${label}</label>`;
    view.innerHTML = `
      <section class="band"><div class="narrow">
        <h1>Practice</h1>
        <p class="muted">Pick what to drill. Leave a group empty to include everything.</p>
        <form id="practice-form">
          <h2 class="h3">Domains</h2>
          <div class="chips">${S.bp.domains.map((d) => chip('domains', d.id, `D${d.id} ${esc(d.short)}`, p.domains.includes(d.id))).join('')}</div>
          <details style="margin-top:12px"><summary class="small">Narrow to specific tasks (${p.tasks.length || 'all'})</summary>
            <div class="chips" style="margin-top:10px">${S.bp.tasks.map((t) => chip('tasks', t.id, `${t.id} ${esc(t.title)}`, p.tasks.includes(t.id))).join('')}</div>
          </details>
          <h2 class="h3" style="margin-top:20px">Scenarios</h2>
          <div class="chips">${S.bp.scenarios.map((s) => chip('scenarios', s.id, esc(s.name), p.scenarios.includes(s.id))).join('')}</div>
          <h2 class="h3" style="margin-top:20px">Question type</h2>
          <div class="chips">${radio('kind', 'all', 'Both, as in the exam')}${radio('kind', 'single', 'Single answer')}${radio('kind', 'multi', 'Multiple response (select two)')}</div>
          <h2 class="h3" style="margin-top:20px">Questions</h2>
          <div class="chips">${[10, 20, 40, 60].map((n) => radio('count', n, String(n))).join('')}</div>
          <h2 class="h3" style="margin-top:20px">Which questions first</h2>
          <div class="chips">${radio('prefer', 'mixed', 'Missed, then unseen')}${radio('prefer', 'unseen', 'Unseen only first')}${radio('prefer', 'missed', 'Missed deck only')}</div>
          <h2 class="h3" style="margin-top:20px">Feedback</h2>
          <div class="chips">${radio('feedback', 'each', 'After each question')}${radio('feedback', 'end', 'At the end, like the exam')}</div>
          <h2 class="h3" style="margin-top:20px">Timing</h2>
          <div class="chips">${radio('timed', 'false', 'Untimed')}${radio('timed', 'true', 'Exam pace: 2 minutes per question')}</div>
          <p id="pool" class="muted" style="margin-top:18px"></p>
          <button type="submit" class="go">Start practice</button>
        </form>
      </div></section>`;
    updatePool();
  }

  function readPracticeForm() {
    const f = $('#practice-form');
    if (!f) return;
    const nums = (name) => $$(`input[name=${name}]:checked`, f).map((i) => Number(i.value));
    S.practice = {
      domains: nums('domains'),
      scenarios: nums('scenarios'),
      tasks: $$('input[name=tasks]:checked', f).map((i) => i.value),
      count: Number($('input[name=count]:checked', f)?.value || 20),
      prefer: $('input[name=prefer]:checked', f)?.value || 'mixed',
      kind: $('input[name=kind]:checked', f)?.value || 'all',
      feedback: $('input[name=feedback]:checked', f)?.value || 'each',
      timed: $('input[name=timed]:checked', f)?.value === 'true',
    };
    writePref('ccaf.practice', S.practice);
  }

  function updatePool() {
    const n = practicePool();
    const el = $('#pool');
    if (el) el.textContent = n ? `${n} matching questions; this session uses ${Math.min(n, S.practice.count)}.` : 'No questions match these filters.';
    const b = $('#practice-form button[type=submit]');
    if (b) b.disabled = !n;
  }

  // ---------- sessions ----------
  function startExam() {
    const ex = S.bp.exam;
    const { scenarios, items } = buildExam(S.questions, S.bp, { seen: seenSet(attempts()) });
    const limitMs = (testMinutes || ex.minutes) * 60000;
    beginSession({ mode: 'exam', scenarios, items, limitMs, settings: { feedback: 'end', label: 'Mock exam' } });
  }

  function startPractice(opts) {
    const list = attempts();
    const p = { ...S.practice, ...opts };
    const { items } = buildPractice(S.questions, { seen: seenSet(list), missed: missedDeck(list), ...p });
    if (!items.length) return dialog('Nothing to practise', '<p>No questions match. Try wider filters.</p>', [{ label: 'OK' }]);
    beginSession({
      mode: 'practice',
      scenarios: [],
      items,
      limitMs: p.timed ? items.length * 120000 : null,
      settings: { feedback: p.feedback, label: opts.label || `Practice, ${plural(items.length, 'question')}` },
    });
  }

  function startFromIds(ids, label) {
    const items = ids.filter((id) => S.byId.has(id)).map((id) => ({ id, order: optionOrder(S.byId.get(id).options.length), choice: null, flagged: false }));
    if (!items.length) return;
    beginSession({ mode: 'practice', scenarios: [], items, limitMs: null, settings: { feedback: 'each', label } });
  }

  function beginSession({ mode, scenarios, items, limitMs, settings }) {
    const now = Date.now();
    S.session = { id: newId(), mode, scenarios, items, limitMs, deadline: limitMs ? now + limitMs : null, startedAt: now, settings, index: 0, screen: 'question', updatedAt: now };
    S.result = null;
    persist();
    route();
    startTimer();
    view.focus();
  }

  function persist() {
    if (!S.session) return;
    S.session.updatedAt = Date.now();
    store.saveCurrent(S.session);
  }

  function startTimer() {
    stopTimer();
    const t = $('#timer');
    if (!S.session?.deadline) {
      t.hidden = true;
      return;
    }
    t.hidden = false;
    const step = () => {
      if (!S.session) return stopTimer();
      const left = S.session.deadline - Date.now();
      t.textContent = fmtClock(left);
      t.className = left < 5 * 60000 ? 'late' : left < 15 * 60000 ? 'warn' : '';
      t.setAttribute('aria-label', `Time remaining ${fmtClock(left)}`);
      if (left <= 0) finish(true);
    };
    step();
    tick = setInterval(step, 1000);
  }
  function stopTimer() {
    clearInterval(tick);
    tick = null;
  }

  const current = () => S.session.items[S.session.index];
  const answeredItem = (it) => isAnswered(S.byId.get(it.id), it.choice);
  const partialItem = (it) => !answeredItem(it) && chosenList(it.choice).length > 0;
  const partNote = (n) => (n ? ` (${n} with too few options selected)` : '');
  const showsFeedback = (item) => S.session.mode === 'practice' && S.session.settings.feedback === 'each' && item.checked;

  // static: render as a plain block (answer review), not a form control.
  function optionHtml(q, item, pos, reveal, staticView = false) {
    const ci = item.order[pos];
    const right = answerList(q).includes(ci);
    const chosen = chosenList(item.choice).includes(ci);
    const cls = reveal ? (right ? 'right' : chosen ? 'wrong' : '') : '';
    const why = reveal && !right && q.rationale?.[ci] ? `<span class="why">${rich(relabel(q.rationale[ci], item.order))}</span>` : '';
    const tag = reveal && chosen ? ' <span class="pill">Your answer</span>' : '';
    const body = `<span class="letter">${LETTERS[pos]}</span><span>${rich(q.options[ci])}${tag}${why}</span>`;
    if (staticView) return `<div class="opt ${cls}">${body}</div>`;
    return `<label class="opt ${cls}"><input type="${isMulti(q) ? 'checkbox' : 'radio'}" name="opt" value="${pos}" ${chosen ? 'checked' : ''} ${reveal ? 'disabled' : ''}>${body}</label>`;
  }

  function navGrid(reveal = false) {
    const s = S.session;
    return `<div class="navgrid" aria-label="Jump to a question">${s.items
      .map((it, i) => {
        const q = S.byId.get(it.id);
        const done = isAnswered(q, it.choice);
        const started = chosenList(it.choice).length > 0;
        const state = reveal || showsFeedback(it) ? (isCorrect(q, it.choice) ? 'right' : started ? 'wrong' : '') : done ? 'answered' : started ? 'partial' : '';
        return `<button type="button" class="${state} ${it.flagged ? 'flagged' : ''} ${i === s.index && s.screen === 'question' ? 'current' : ''}" data-act="jump" data-i="${i}" aria-label="Question ${i + 1}${done ? ', answered' : started ? ', incomplete' : ', unanswered'}${it.flagged ? ', flagged' : ''}">${i + 1}</button>`;
      })
      .join('')}</div>
      <div class="legend"><span>Grey: answered</span>${s.items.some((it) => isMulti(S.byId.get(it.id))) ? '<span>Dashed: incomplete</span>' : ''}<span>White: unanswered</span><span>Dot: flagged</span></div>`;
  }

  function renderSession() {
    const s = S.session;
    const answered = s.items.filter(answeredItem).length;
    $('#session-label').textContent = `${s.settings.label}: ${answered} of ${s.items.length} answered`;
    if (s.screen === 'review') return renderReviewScreen();
    const item = current();
    const q = S.byId.get(item.id);
    const sc = scenario(q.scenario);
    const reveal = showsFeedback(item);
    const eachMode = s.mode === 'practice' && s.settings.feedback === 'each';
    const last = s.index === s.items.length - 1;
    const ok = isCorrect(q, item.choice);
    const multi = isMulti(q);
    const n = item.order.length;
    const note = S.optNote?.id === item.id ? S.optNote.text : multi ? `${chosenList(item.choice).length} of ${selectCount(q)} selected.` : '';
    S.optNote = null;
    view.innerHTML = `
      <section class="band"><div class="exam">
        <div>
          <details class="scenario" ${S.scenarioOpen ? 'open' : ''} id="scenario-box"><summary>Scenario: ${esc(sc?.name)}</summary><p style="margin:.6em 0 0">${rich(sc?.text)}</p></details>
          <div class="qhead">
            <span class="qnum">Question ${s.index + 1} <span class="muted">of ${s.items.length}</span></span>
            <button type="button" class="ghost" data-act="flag" aria-pressed="${!!item.flagged}">${item.flagged ? 'Flagged for review' : 'Flag for review'}</button>
          </div>
          <div class="stem">${stemHtml(q)}</div>
          <fieldset class="opts ${multi ? 'multi' : ''}" aria-label="${multi ? `Choose ${countWord(selectCount(q))} answers` : 'Choose one answer'}">${item.order.map((_, pos) => optionHtml(q, item, pos, reveal)).join('')}</fieldset>
          ${multi && !reveal ? `<p class="small muted opt-note" role="status">${esc(note)}</p>` : ''}
          ${reveal ? `<div class="feedback ${ok ? 'ok' : 'no'}" role="status"><strong>${ok ? 'Correct.' : `Not quite. The ${multi ? 'answers are' : 'answer is'} ${answerLetters(q, item.order)}.`}</strong>${rich(relabel(q.explanation, item.order))}</div>` : ''}
          <div class="controls">
            <button type="button" class="ghost" data-act="prev" ${s.index === 0 ? 'disabled' : ''}>Previous</button>
            <div class="row">
              ${eachMode && !item.checked ? `<button type="button" data-act="check" ${isAnswered(q, item.choice) ? '' : 'disabled'}>Check answer</button>` : ''}
              <button type="button" class="ghost" data-act="review">Review all</button>
              ${last ? `<button type="button" class="go" data-act="review">Finish</button>` : `<button type="button" ${eachMode && !item.checked ? 'class="ghost"' : ''} data-act="next">Next</button>`}
            </div>
          </div>
          <p class="small muted" style="margin-top:12px">Keys: 1 to ${n} or A to ${LETTERS[n - 1]} ${multi ? 'select or clear an option' : 'choose'}, arrows move, F flags.</p>
        </div>
        <aside>
          <h2 class="h3">Questions</h2>
          ${navGrid()}
          <button type="button" class="ghost" style="margin-top:16px;width:100%;justify-content:center" data-act="quit">Leave without scoring</button>
        </aside>
      </div></section>`;
  }

  function renderReviewScreen() {
    const s = S.session;
    const un = s.items.filter((i) => !answeredItem(i)).length;
    const part = s.items.filter(partialItem).length;
    const fl = s.items.filter((i) => i.flagged).length;
    view.innerHTML = `
      <section class="band"><div class="narrow">
        <h1>Review your answers</h1>
        <p>${s.items.length - un} of ${s.items.length} answered, ${fl} flagged, ${un} unanswered${partNote(part)}.${s.deadline ? ` Time remaining: <strong id="review-left">${fmtClock(s.deadline - Date.now())}</strong>.` : ''}</p>
        ${navGrid()}
        <div class="row" style="margin-top:20px">
          <button type="button" class="ghost" data-act="first" data-kind="unanswered" ${un ? '' : 'disabled'}>First unanswered</button>
          <button type="button" class="ghost" data-act="first" data-kind="flagged" ${fl ? '' : 'disabled'}>First flagged</button>
          <button type="button" class="ghost" data-act="back">Return to questions</button>
          <button type="button" class="go" data-act="submit">${s.mode === 'exam' ? 'Submit exam' : 'Finish and score'}</button>
        </div>
      </div></section>`;
  }

  function choose(pos) {
    const item = current();
    if (showsFeedback(item)) return;
    const q = S.byId.get(item.id);
    const ci = item.order[pos];
    if (isMulti(q)) {
      const t = toggleChoice(q, item.choice, ci);
      item.choice = t.choice;
      if (t.refused) S.optNote = { id: item.id, text: `You can select ${countWord(selectCount(q))}. Clear one of your choices before picking another.` };
    } else item.choice = ci;
    persist();
    renderSession();
    $(`input[name=opt][value="${pos}"]`)?.focus();
  }

  function go(delta) {
    const s = S.session;
    const i = s.index + delta;
    if (i < 0 || i >= s.items.length) return;
    s.index = i;
    s.screen = 'question';
    persist();
    renderSession();
    view.focus();
  }

  async function submit() {
    const s = S.session;
    const un = s.items.filter((i) => !answeredItem(i)).length;
    const part = s.items.filter(partialItem).length;
    const fl = s.items.filter((i) => i.flagged).length;
    const warn = un || fl ? `<p>You have ${plural(un, 'unanswered question')}${partNote(part)} and ${plural(fl, 'flagged question')}. Unanswered questions count as incorrect, including any where fewer options are selected than the question asks for.</p>` : '<p>Every question is answered.</p>';
    const ok = await dialog(s.mode === 'exam' ? 'Submit your exam?' : 'Finish this session?', warn, [
      { label: 'Keep working', value: false },
      { label: s.mode === 'exam' ? 'Submit exam' : 'Finish', value: true, kind: 'go' },
    ]);
    if (ok) finish(false);
  }

  async function finish(timedOut) {
    const s = S.session;
    if (!s) return;
    stopTimer();
    const g = grade(s.items, S.byId, S.bp);
    const end = Date.now();
    const attempt = {
      id: s.id,
      mode: s.mode,
      edition: S.bp.edition,
      label: s.settings.label,
      startedAt: s.startedAt,
      finishedAt: end,
      durationMs: s.limitMs ? Math.min(end - s.startedAt, s.limitMs) : end - s.startedAt,
      limitMs: s.limitMs,
      timedOut,
      scenarios: s.scenarios,
      settings: s.settings,
      items: g.items.map(({ id, order, choice, flagged, correct }) => ({ id, order, choice: choice ?? null, flagged: !!flagged, correct })),
      correct: g.correct,
      total: g.total,
      unanswered: g.unanswered,
      scaled: g.scaled,
      passed: g.passed,
      byDomain: g.byDomain,
      byTask: g.byTask,
      byScenario: g.byScenario,
    };
    S.session = null;
    store.clearCurrent();
    await store.saveAttempt(attempt);
    S.result = attempt;
    S.reviewFilter = attempt.mode === 'exam' ? 'all' : 'incorrect';
    route();
    window.scrollTo(0, 0);
    if (timedOut) dialog('Time is up', '<p>Your answers were submitted automatically, as in the real exam.</p>', [{ label: 'See results' }]);
  }

  // ---------- results ----------
  function reviewArticle(item, n, q) {
    const sc = scenario(q.scenario);
    const status = !chosenList(item.choice).length ? '<span class="pill">Unanswered</span>' : !isAnswered(q, item.choice) ? '<span class="pill fail">Incomplete</span>' : item.correct ? '<span class="pill pass">Correct</span>' : '<span class="pill fail">Incorrect</span>';
    return `<article>
      <div class="meta"><span class="pill">Question ${n}</span>${status}${item.flagged ? '<span class="pill flag">Flagged</span>' : ''}
        <span class="pill">D${q.domain} ${esc(domain(q.domain).short)}</span><span class="pill">Task ${esc(q.task)}</span><span class="pill">${esc(sc?.name)}</span></div>
      <div class="stem">${stemHtml(q)}</div>
      <div class="opts ${isMulti(q) ? 'multi' : ''}">${item.order.map((_, pos) => optionHtml(q, item, pos, true, true)).join('')}</div>
      <div class="explain"><strong>Why ${answerLetters(q, item.order)} ${isMulti(q) ? 'are' : 'is'} right.</strong> ${rich(relabel(q.explanation, item.order))}</div>
      <p class="small muted" style="margin:8px 0 0">${esc(task(q.task)?.title)}</p>
    </article>`;
  }

  function renderResults() {
    const a = S.result;
    const ex = S.bp.exam;
    const items = a.items.map((it, i) => ({ it, n: i + 1, q: S.byId.get(it.id) })).filter((x) => x.q);
    const counts = {
      all: items.length,
      incorrect: items.filter((x) => !x.it.correct).length,
      flagged: items.filter((x) => x.it.flagged).length,
      unanswered: items.filter((x) => !isAnswered(x.q, x.it.choice)).length,
    };
    const shown = items.filter(({ it }) =>
      S.reviewFilter === 'incorrect' ? !it.correct : S.reviewFilter === 'flagged' ? it.flagged : S.reviewFilter === 'unanswered' ? !isAnswered(S.byId.get(it.id), it.choice) : true,
    );
    const wrongIds = items.filter((x) => !x.it.correct).map((x) => x.it.id);
    const isExam = a.mode === 'exam';
    view.innerHTML = `
      <section class="band hero ${a.passed ? '' : 'fail'}">
        <div class="wrap hero-grid">
          <div>
            <p>${esc(a.label)}, ${esc(fmtDate(a.finishedAt))}${a.timedOut ? ', submitted when time ran out' : ''}</p>
            <div class="big">${a.scaled}</div>
            <h1>${a.passed ? 'Pass' : 'Not yet a pass'}: ${a.correct} of ${a.total} correct (${percent(a.correct, a.total)}%)</h1>
            <p>Scaled score out of ${ex.scaleMax}, pass at ${ex.passScaled} (an approximation of the real scaling). Time used: ${fmtDur(a.durationMs)}${a.limitMs ? ` of ${fmtDur(a.limitMs)}` : ''}.${a.unanswered ? ` ${plural(a.unanswered, 'question')} left unanswered.` : ''}</p>
            <div class="row">
              ${wrongIds.length ? `<button type="button" data-act="retry-wrong">Practise the ${wrongIds.length} you missed</button>` : ''}
              <button type="button" class="ghost" data-act="start-exam">New mock exam</button>
              <button type="button" class="ghost" data-act="home">Home</button>
            </div>
          </div>
          <div class="card" style="background:var(--bg);color:var(--ink)">
            <h2 class="h3">By domain</h2>
            ${bars(a.byDomain)}
          </div>
        </div>
      </section>
      <section class="band"><div class="wrap">
        ${isExam ? `<h2>By scenario</h2><div class="scroll"><table class="stack"><thead><tr><th>Scenario</th><th class="num">Correct</th><th class="num">Score</th></tr></thead><tbody>
          ${a.scenarios.map((id) => { const t = a.byScenario[id] || { correct: 0, total: 0 }; return `<tr><td>${esc(scenario(id)?.name)}</td><td class="num">${t.correct} / ${t.total}</td><td class="num">${percent(t.correct, t.total)}%</td></tr>`; }).join('')}
          </tbody></table></div>` : ''}
        <details style="margin-top:18px"><summary><strong>By task</strong> <span class="muted small">(30 task statements)</span></summary>
          <div class="scroll"><table class="stack"><thead><tr><th>Task</th><th class="num">Correct</th></tr></thead><tbody>
          ${S.bp.tasks.filter((t) => a.byTask[t.id]?.total).map((t) => `<tr><td>${esc(t.id)} ${esc(t.title)}</td><td class="num">${a.byTask[t.id].correct} / ${a.byTask[t.id].total}</td></tr>`).join('')}
          </tbody></table></div></details>
        <h2 style="margin-top:32px">Answer review</h2>
        <div class="chips" role="group" aria-label="Filter the review">${['all', 'incorrect', 'flagged', 'unanswered']
          .map((f) => `<label class="chip"><input type="radio" name="review-filter" value="${f}" ${S.reviewFilter === f ? 'checked' : ''}> ${f[0].toUpperCase() + f.slice(1)} (${counts[f]})</label>`)
          .join('')}</div>
        <div class="review" style="margin-top:18px">${shown.length ? shown.map(({ it, n, q }) => reviewArticle(it, n, q)).join('') : '<p class="muted">Nothing to show for this filter.</p>'}</div>
      </div></section>`;
  }

  // ---------- question bank ----------
  function bankFiltered() {
    const v = S.bankView;
    const words = v.q.toLowerCase().split(/\s+/).filter(Boolean);
    return S.questions.filter((q) => {
      if (v.domain && q.domain !== Number(v.domain)) return false;
      if (v.task && q.task !== v.task) return false;
      if (v.scenario && q.scenario !== Number(v.scenario)) return false;
      if (v.source && q.source !== v.source) return false;
      if (v.kind && (v.kind === 'multi') !== isMulti(q)) return false;
      if (words.length) {
        const hay = `${q.id} ${q.stem} ${q.options.join(' ')} ${q.explanation}`.toLowerCase();
        if (!words.every((w) => hay.includes(w))) return false;
      }
      return true;
    });
  }

  function bankCard(q) {
    const sc = scenario(q.scenario);
    const answer = answerLetters(q);
    return `<article>
      <div class="meta"><span class="pill">${esc(q.id)}</span><span class="pill">D${q.domain} ${esc(domain(q.domain).short)}</span><span class="pill">Task ${esc(q.task)}</span><span class="pill">${esc(sc?.name)}</span></div>
      <div class="stem">${stemHtml(q)}</div>
      <ol type="A" class="small">${q.options.map((o) => `<li>${rich(o)}</li>`).join('')}</ol>
      <details ${S.bankView.reveal ? 'open' : ''}><summary><strong>Show answer</strong></summary>
        <div class="explain" style="margin-top:8px"><strong>${isMulti(q) ? 'Answers' : 'Answer'}: ${answer}.</strong> ${rich(relabel(q.explanation))}
          ${q.rationale?.some(Boolean) ? `<ul style="margin:8px 0 0">${q.rationale.map((r, i) => (r ? `<li><strong>${LETTERS[i]}:</strong> ${rich(relabel(r))}</li>` : '')).join('')}</ul>` : ''}
        </div>
      </details>
    </article>`;
  }

  function renderBankList() {
    const list = bankFiltered();
    const shown = list.slice(0, S.bankView.shown);
    const box = $('#bank-list');
    if (!box) return;
    box.innerHTML = shown.map(bankCard).join('') || '<p class="muted">No questions match.</p>';
    $('#bank-count').textContent = `Showing ${shown.length} of ${list.length} matching questions (${S.questions.length} in the bank).`;
    $('#bank-more').hidden = shown.length >= list.length;
  }

  function renderBank() {
    const v = S.bankView;
    const opt = (value, label, sel) => `<option value="${esc(value)}" ${String(sel) === String(value) ? 'selected' : ''}>${esc(label)}</option>`;
    view.innerHTML = `
      <section class="band"><div class="bank">
        <header class="bank-head">
          <h1>Question bank</h1>
          <p class="muted">Every question with its answer and the reasoning behind each option. Use it to learn a topic, then test yourself without looking.</p>
        </header>
        <aside class="bank-side" aria-labelledby="bank-side-title">
        <h2 id="bank-side-title" class="side-title">Filter questions</h2>
        <form id="bank-form" class="filters">
          <input id="f-q" class="span-all" type="search" placeholder="Search, e.g. stop_reason" value="${esc(v.q)}" aria-label="Search">
          <select id="f-domain" aria-label="Domain">${opt('', 'All domains', v.domain)}${S.bp.domains.map((d) => opt(d.id, `D${d.id} ${d.short}`, v.domain)).join('')}</select>
          <select id="f-task" aria-label="Task">${opt('', 'All tasks', v.task)}${S.bp.tasks.filter((t) => !v.domain || t.domain === Number(v.domain)).map((t) => opt(t.id, `${t.id} ${t.title}`, v.task)).join('')}</select>
          <select id="f-scenario" aria-label="Scenario">${opt('', 'All scenarios', v.scenario)}${S.bp.scenarios.map((s) => opt(s.id, s.name, v.scenario)).join('')}</select>
          <select id="f-source" aria-label="Source">${opt('', 'All sources', v.source)}${opt('legris', 'Original practice exam', v.source)}${opt('claude', 'Written with Claude', v.source)}</select>
          <select id="f-kind" aria-label="Question type">${opt('', 'Both question types', v.kind)}${opt('single', 'Single answer', v.kind)}${opt('multi', 'Multiple response', v.kind)}</select>
          <label class="chip"><input id="f-reveal" type="checkbox" ${v.reveal ? 'checked' : ''}> Show all answers</label>
        </form>
        <p id="bank-count" class="small muted" aria-live="polite"></p>
        </aside>
        <div class="bank-main">
          <div id="bank-list" class="review"></div>
          <button type="button" id="bank-more" class="ghost" data-act="bank-more">Show 25 more</button>
        </div>
      </div></section>`;
    renderBankList();
  }

  // After a filter change, bring the top of the new results into view if the reader had scrolled past it.
  function bankToTop() {
    const list = $('#bank-list');
    if (list && list.getBoundingClientRect().top < 0) list.scrollIntoView({ block: 'start' });
  }

  // ---------- history ----------
  function renderHistory() {
    const list = sortedAttempts();
    const missed = missedDeck(list);
    const status = store.status();
    view.innerHTML = `
      <section class="band"><div class="wrap">
        <h1>History</h1>
        <p class="muted">${status.mode === 'cloud' ? 'Saved privately to your Claude account; nobody else can see it.' : 'Saved in this browser only.'} ${esc(status.note)}</p>
        <div class="grid">
          <div class="card"><h2 class="h3">Ready to book?</h2>${readinessHtml()}</div>
          <div class="card"><h2 class="h3">Accuracy by domain, all sessions</h2>${list.length ? bars(domainAccuracy(list)) : '<p class="muted">No sessions yet.</p>'}</div>
          <div class="card"><h2 class="h3">Missed deck</h2><p><span class="qnum">${missed.size}</span> <span class="muted">questions</span></p>
            <button type="button" class="ghost" data-act="quick" data-prefer="missed" data-n="${Math.min(40, missed.size)}" ${missed.size ? '' : 'disabled'}>Practise them</button></div>
        </div>
        <h2 style="margin-top:32px">Sessions</h2>
        ${list.length ? `<div class="scroll"><table class="stack"><thead><tr><th>When</th><th>Session</th><th class="num">Score</th><th>Result</th><th class="num">Correct</th><th class="num">Time</th><th></th></tr></thead><tbody>
          ${list.map((a) => `<tr><td>${esc(fmtDate(a.finishedAt))}</td><td>${esc(a.label)}</td><td class="num">${a.scaled}</td>
            <td><span class="pill ${a.passed ? 'pass' : 'fail'}">${a.passed ? 'Pass' : 'Below pass'}</span></td>
            <td class="num">${a.correct} / ${a.total}</td><td class="num">${fmtDur(a.durationMs)}</td>
            <td><div class="row"><button type="button" class="ghost" data-act="open-attempt" data-id="${esc(a.id)}">Review</button><button type="button" class="ghost" data-act="delete-attempt" data-id="${esc(a.id)}" aria-label="Delete this session">Delete</button></div></td></tr>`).join('')}
          </tbody></table></div>` : '<p class="muted">Your mock exams and practice sessions will be listed here.</p><button type="button" data-act="start-exam">Start a mock exam</button>'}
      </div></section>`;
  }

  // ---------- study guide ----------
  function renderStudy() {
    // The guide's title and introduction come first, then the section links and readiness, then the sections.
    const html = S.guide?.html || '<p class="muted">The study guide is missing from this build.</p>';
    const cut = html.indexOf('<h2');
    const [intro, body] = cut < 0 ? [html, ''] : [html.slice(0, cut), html.slice(cut)];
    view.innerHTML = `
      <section class="band"><div class="narrow">
        <div class="guide">${intro}</div>
        <nav class="toc scroll" aria-label="Guide sections">${(S.guide?.toc || []).map((t) => `<a href="#${esc(t.id)}" data-anchor="${esc(t.id)}">${esc(t.text)}</a>`).join('')}</nav>
        <div class="card" style="margin:16px 0 8px"><h2 class="h3">Your readiness</h2>${readinessHtml()}</div>
        <div class="guide">${body}</div>
      </div></section>`;
  }

  // ---------- events ----------
  document.addEventListener('click', async (e) => {
    const anchor = e.target.closest('a[data-anchor], .guide a[href^="#"]');
    if (anchor) {
      e.preventDefault();
      document.getElementById(anchor.dataset.anchor || anchor.getAttribute('href').slice(1))?.scrollIntoView({ behavior: 'smooth' });
      return;
    }
    const navLink = e.target.closest('#nav a, a.brand, a.button[href^="#"]');
    if (navLink) {
      S.result = null;
      if (navLink.getAttribute('href') === (location.hash || '#home')) {
        e.preventDefault();
        route();
      }
      return;
    }
    const b = e.target.closest('[data-act]');
    if (!b || b.disabled) return;
    const act = b.dataset.act;
    const s = S.session;
    if (act === 'start-exam') {
      const ok = await dialog(
        'Start a mock exam?',
        `<p>${S.bp.exam.questions} questions from ${S.bp.exam.scenariosPerExam} random scenarios, ${testMinutes || S.bp.exam.minutes} minutes. The clock keeps running if you leave, and the exam submits itself when time runs out. You can move back and forth and flag questions. Answers are revealed only after you submit.</p>`,
        [{ label: 'Not now', value: false }, { label: 'Start the clock', value: true, kind: 'go' }],
      );
      if (ok) startExam();
    } else if (act === 'quick') {
      const n = Number(b.dataset.n) || 20;
      const opts = { count: n, prefer: b.dataset.prefer || 'mixed', domains: b.dataset.domain ? [Number(b.dataset.domain)] : [], tasks: [], scenarios: [], feedback: 'each', timed: false };
      opts.label = opts.prefer === 'missed' ? 'Missed questions' : opts.domains.length ? `Practice, D${opts.domains[0]}` : `Practice, ${n} questions`;
      startPractice(opts);
    } else if (act === 'home') {
      S.result = null;
      location.hash = '#home';
      route();
    } else if (act === 'retry-wrong') {
      startFromIds(S.result.items.filter((i) => !i.correct).map((i) => i.id), 'Missed in last session');
    } else if (act === 'open-attempt') {
      S.result = attempts().find((a) => a.id === b.dataset.id) || null;
      S.reviewFilter = 'incorrect';
      route();
      window.scrollTo(0, 0);
    } else if (act === 'delete-attempt') {
      const ok = await dialog('Delete this session?', '<p>Its score and answers will be removed from your history and readiness.</p>', [
        { label: 'Keep it', value: false },
        { label: 'Delete', value: true, kind: 'danger' },
      ]);
      if (ok) store.deleteAttempt(b.dataset.id);
    } else if (act === 'bank-more') {
      S.bankView.shown += 25;
      renderBankList();
    } else if (s) {
      if (act === 'prev') go(-1);
      else if (act === 'next') go(1);
      else if (act === 'jump') {
        s.index = Number(b.dataset.i);
        s.screen = 'question';
        persist();
        renderSession();
      } else if (act === 'flag') {
        current().flagged = !current().flagged;
        persist();
        renderSession();
      } else if (act === 'check') {
        current().checked = true;
        persist();
        renderSession();
      } else if (act === 'review') {
        s.screen = 'review';
        persist();
        renderSession();
      } else if (act === 'back') {
        s.screen = 'question';
        renderSession();
      } else if (act === 'first') {
        const i = s.items.findIndex((it) => (b.dataset.kind === 'flagged' ? it.flagged : !answeredItem(it)));
        if (i >= 0) {
          s.index = i;
          s.screen = 'question';
          renderSession();
        }
      } else if (act === 'submit') submit();
      else if (act === 'quit') {
        const ok = await dialog('Leave without scoring?', '<p>This session will be discarded and will not count towards your history.</p>', [
          { label: 'Keep going', value: false },
          { label: 'Discard session', value: true, kind: 'danger' },
        ]);
        if (ok) {
          S.session = null;
          store.clearCurrent();
          route();
        }
      }
    }
  });

  document.addEventListener('change', (e) => {
    const t = e.target;
    if (t.name === 'opt' && S.session) choose(Number(t.value));
    else if (t.name === 'review-filter') {
      S.reviewFilter = t.value;
      renderResults();
      $(`input[name=review-filter][value=${t.value}]`)?.focus();
    } else if (t.closest('#practice-form')) {
      readPracticeForm();
      updatePool();
    } else if (t.closest('#bank-form')) {
      const v = S.bankView;
      const domainChanged = t.id === 'f-domain';
      Object.assign(v, { domain: $('#f-domain').value, task: domainChanged ? '' : $('#f-task').value, scenario: $('#f-scenario').value, source: $('#f-source').value, kind: $('#f-kind').value, reveal: $('#f-reveal').checked, shown: 25 });
      if (domainChanged) {
        renderBank();
        $('#f-domain').focus();
      } else renderBankList();
      bankToTop();
    }
  });

  let searchTimer = null;
  document.addEventListener('input', (e) => {
    if (e.target.id !== 'f-q') return;
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      S.bankView.q = e.target.value;
      S.bankView.shown = 25;
      renderBankList();
      bankToTop();
    }, 200);
  });

  document.addEventListener('submit', (e) => {
    if (e.target.id === 'practice-form') {
      e.preventDefault();
      readPracticeForm();
      startPractice({});
    } else e.preventDefault();
  });

  document.addEventListener(
    'toggle',
    (e) => {
      if (e.target.id === 'scenario-box') S.scenarioOpen = e.target.open;
    },
    true,
  );

  document.addEventListener('keydown', (e) => {
    const s = S.session;
    if (!s || s.screen !== 'question' || !$('#dialog').hidden || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.target.matches('input[type=search], input[type=number], select, textarea')) return;
    const k = e.key.toLowerCase();
    const pos = k.length === 1 ? Math.max('12345'.indexOf(k), 'abcde'.indexOf(k)) : -1;
    if (pos >= 0 && pos < current().order.length) {
      e.preventDefault();
      choose(pos);
    } else if ((k === 'arrowright' || k === 'arrowleft') && e.target.name !== 'opt') {
      e.preventDefault();
      go(k === 'arrowright' ? 1 : -1);
    } else if (k === 'f') {
      current().flagged = !current().flagged;
      persist();
      renderSession();
    }
  });

  addEventListener('hashchange', () => {
    if (!S.session) S.result = null;
    route();
    view.focus();
  });

  addEventListener('claude:export', (e) => {
    if (!$('#bank-list')) return;
    e.detail.setRows(
      '#bank-list',
      bankFiltered().map((q) => ({
        ID: q.id,
        Domain: `D${q.domain}`,
        Task: q.task,
        Scenario: scenario(q.scenario)?.name || '',
        Question: q.stem,
        ...Object.fromEntries(q.options.map((o, i) => [`Option ${LETTERS[i]}`, o])),
        Type: isMulti(q) ? 'Multiple response' : 'Single answer',
        Answer: answerList(q).map((i) => LETTERS[i]).join(', '),
        Explanation: relabel(q.explanation),
      })),
    );
  });

  // ---------- desktop app ----------
  function drawIcon() {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#00a862';
    g.fillRect(0, 0, 256, 256);
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.roundRect(56, 36, 144, 184, 14);
    g.fill();
    g.fillStyle = '#0b0b10';
    for (let i = 0; i < 4; i++) g.fillRect(80, 70 + i * 26, i % 2 ? 64 : 96, 10);
    g.strokeStyle = '#00a862';
    g.lineWidth = 16;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.beginPath();
    g.moveTo(102, 184);
    g.lineTo(124, 204);
    g.lineTo(172, 152);
    g.stroke();
    return c.toDataURL('image/png');
  }

  async function setupDesktop() {
    if (!window.claude?.use) return;
    const desktop = await window.claude.use('desktop');
    if (desktop?.app?.dock) {
      desktop.app.dock.setIcon(drawIcon()).catch(() => {});
      return;
    }
    const btn = $('#install');
    const offer = (state) => {
      if (state === 'opened' || state === 'cancelled') return;
      const open = state === 'installed' && desktop?.install?.open;
      if (open || state === 'available') {
        btn.hidden = false;
        btn.textContent = open ? 'Open app' : 'Install as app';
        btn.onclick = () => desktop.install[open ? 'open' : 'request']().then(offer, console.error);
      } else btn.hidden = true;
    };
    offer(await desktop?.install?.state?.().catch(() => 'unavailable'));
  }

  // ---------- boot ----------
  async function load(path) {
    const r = await fetch(path);
    if (!r.ok) throw new Error(`${path}: ${r.status}`);
    return r.json();
  }

  async function start(hot = {}) {
    try {
      const [bp, questions, guide, build] = await Promise.all([load('data/exam.json'), load('data/questions.json'), load('data/guide.json').catch(() => null), load('data/build.json').catch(() => null)]);
      Object.assign(S, { bp, questions, guide, build, byId: new Map(questions.map((q) => [q.id, q])) });
    } catch (err) {
      view.innerHTML = `<section class="band"><div class="narrow"><h1>The question bank did not load</h1><p>${esc(err.message)}</p><p class="muted">Run <code>make serve</code> and open the address it prints; opening index.html directly from disk cannot load the data files.</p></div></section>`;
      return;
    }
    if (S.build) $('#build-info').textContent = `Edition ${S.build.edition}, ${S.build.questions} questions.`;

    store = createStore(() => {
      if (!S.session) route();
    });
    window.claude?.hot?.snapshot?.(() => ({ session: S.session }));

    const restored = hot.session || null;
    if (restored && S.byId.has(restored.items?.[0]?.id)) S.session = restored;
    route();
    if (S.session) {
      if (S.session.deadline && Date.now() >= S.session.deadline) finish(true);
      else startTimer();
    }
    setupDesktop().catch(() => {});

    await store.connect().catch(() => {});
    if (!S.session) {
      const saved = await store.loadCurrent();
      if (saved?.items?.length && S.byId.has(saved.items[0].id)) {
        const expired = saved.deadline && Date.now() >= saved.deadline;
        const resume = await dialog(
          expired ? 'An unfinished exam ran out of time' : 'Resume your unfinished session?',
          `<p>${esc(saved.settings?.label)} started ${esc(fmtDate(saved.startedAt))}, ${saved.items.filter(answeredItem).length} of ${saved.items.length} answered.${expired ? ' It will be scored with the answers given.' : ''}</p>`,
          expired ? [{ label: 'Discard', value: 'discard' }, { label: 'Score it', value: 'score', kind: 'go' }] : [{ label: 'Discard', value: 'discard' }, { label: 'Resume', value: 'resume', kind: 'go' }],
        );
        if (resume === 'resume' || resume === 'score') {
          S.session = saved;
          route();
          if (resume === 'score') finish(true);
          else startTimer();
        } else if (resume === 'discard') store.clearCurrent();
      }
    }
    if (!S.session) route();
  }

  const hot = window.claude?.hot;
  if (hot?.ready) hot.ready(start);
  else start(hot?.data ?? {});
}

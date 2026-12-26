import assert from 'node:assert/strict';
import { test } from 'node:test';
import { gaps } from '../scripts/stats.mjs';
import { multi, multiBlueprint, single } from './helpers/fixtures.mjs';

const bp = multiBlueprint();
const sum = (o) => Object.values(o).reduce((s, n) => s + n, 0);

test('with an empty bank every task needs its full target, spread over its own scenarios', () => {
  const g = gaps(bp, []);
  for (const t of bp.tasks) {
    assert.equal(g[t.id].need, t.target, t.id);
    assert.equal(sum(g[t.id].byScenario), t.target, t.id);
    for (const s of Object.keys(g[t.id].byScenario)) assert.ok(t.scenarios.includes(Number(s)), `${t.id} gets scenario ${s}`);
    assert.equal(g[t.id].multiNeed, 2);
  }
});

test('single-answer questions count towards the target and multiple-response ones towards their own', () => {
  const t11 = bp.tasks.find((t) => t.id === '1.1');
  const bank = [single({ id: 's1' }), single({ id: 's2' }), multi({ id: 'm1' })];
  const g = gaps(bp, bank)['1.1'];
  assert.equal(g.need, t11.target - 2);
  assert.equal(g.multiNeed, t11.multiTarget - 1);
});

test('an edition without multiple-response targets asks for none', () => {
  const plain = { ...bp, tasks: bp.tasks.map(({ multiTarget, ...t }) => t) };
  for (const g of Object.values(gaps(plain, []))) assert.equal(g.multiNeed, 0);
});

test('a task at its target needs nothing', () => {
  const small = { ...bp, tasks: [{ id: '1.1', domain: 1, target: 1, scenarios: [1] }] };
  assert.deepEqual(gaps(small, [single()]), { '1.1': { need: 0, byScenario: {}, multiNeed: 0 } });
});

test('slots go to the scenario that is shortest, then alternate to keep the task varied', () => {
  const plan = {
    ...bp,
    bank: { targetPerScenario: 75 },
    tasks: [
      { id: '1.1', domain: 1, target: 2, scenarios: [1, 2] },
      { id: '1.2', domain: 1, target: 0, scenarios: [1] },
    ],
  };
  // Scenario 1 already holds five questions from another task, so the first slot goes to scenario 2.
  const bank = Array.from({ length: 5 }, (_, i) => single({ id: `x${i}`, task: '1.2', scenario: 1 }));
  assert.deepEqual(gaps(plan, bank)['1.1'].byScenario, { 1: 1, 2: 1 });
});

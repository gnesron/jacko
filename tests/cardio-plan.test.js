import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parsePlan, describePlan, groupByActivity, PlanError } from '../js/cardio-plan.js';

test('parsePlan leser tall med komma og punktum', () => {
  assert.deepEqual(parsePlan({ intervals: '4', workMinutes: '4', restMinutes: '2' }), { intervals: 4, workMinutes: 4, restMinutes: 2 });
  assert.deepEqual(parsePlan({ intervals: '8', workMinutes: '1,5', restMinutes: '0.5' }), { intervals: 8, workMinutes: 1.5, restMinutes: 0.5 });
});

test('ett drag får alltid 0 min pause, og tom pause er 0', () => {
  assert.equal(parsePlan({ intervals: '1', workMinutes: '30', restMinutes: '5' }).restMinutes, 0);
  assert.equal(parsePlan({ intervals: '4', workMinutes: '4', restMinutes: '' }).restMinutes, 0);
});

test('parsePlan avviser ugyldige verdier med en forklaring', () => {
  const rejects = (plan, pattern) => assert.throws(() => parsePlan(plan), (e) => e instanceof PlanError && pattern.test(e.message));
  rejects({ intervals: '0', workMinutes: '4' }, /Antall drag/);
  rejects({ intervals: '2,5', workMinutes: '4' }, /Antall drag/);
  rejects({ intervals: '', workMinutes: '4' }, /Antall drag/);
  rejects({ intervals: '4', workMinutes: '0' }, /Minutter drag/);
  rejects({ intervals: '4', workMinutes: 'x' }, /Minutter drag/);
  rejects({ intervals: '4', workMinutes: '4', restMinutes: '-1' }, /pause/);
});

test('describePlan viser pause bare når den finnes', () => {
  assert.equal(describePlan({ intervals: 4, workMinutes: 4, restMinutes: 2 }), '4 × 4 min · 2 min pause');
  assert.equal(describePlan({ intervals: 1, workMinutes: 30, restMinutes: 0 }), '1 × 30 min');
  assert.equal(describePlan({ intervals: 8, workMinutes: 1.5, restMinutes: 0.5 }), '8 × 1,5 min · 0,5 min pause');
});

test('groupByActivity grupperer og sorterer, og dropper tomme grupper', () => {
  const groups = groupByActivity([
    { name: 'Rolig tur', activity: 'running' },
    { name: '4×4 løping', activity: 'running' },
  ]);
  assert.deepEqual(groups.map((g) => [g.label, g.exercises.map((e) => e.name)]), [['Løping', ['4×4 løping', 'Rolig tur']]]);
  assert.deepEqual(groupByActivity([]), []);
});

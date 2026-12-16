import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parsePlan, describePlan, groupByActivity, PlanError } from '../js/cardio-plan.js';

test('parsePlan leser tall med komma og punktum', () => {
  assert.deepEqual(parsePlan({ workMinutes: '4', restMinutes: '2' }), { workMinutes: 4, restMinutes: 2 });
  assert.deepEqual(parsePlan({ workMinutes: '1,5', restMinutes: '0.5' }), { workMinutes: 1.5, restMinutes: 0.5 });
});

test('tom pause er 0, og antall drag tas ikke med', () => {
  assert.deepEqual(parsePlan({ intervals: '4', workMinutes: '45', restMinutes: '' }), { workMinutes: 45, restMinutes: 0 });
});

test('parsePlan avviser ugyldige verdier med en forklaring', () => {
  const rejects = (plan, pattern) => assert.throws(() => parsePlan(plan), (e) => e instanceof PlanError && pattern.test(e.message));
  rejects({ workMinutes: '0' }, /Minutter drag/);
  rejects({ workMinutes: '' }, /Minutter drag/);
  rejects({ workMinutes: 'x' }, /Minutter drag/);
  rejects({ workMinutes: '4', restMinutes: '-1' }, /pause/);
});

test('describePlan viser pause bare når den finnes, og overser gammelt intervals-felt', () => {
  assert.equal(describePlan({ workMinutes: 4, restMinutes: 2 }), '4 min drag · 2 min pause');
  assert.equal(describePlan({ workMinutes: 45, restMinutes: 0 }), '45 min');
  assert.equal(describePlan({ intervals: 8, workMinutes: 1.5, restMinutes: 0.5 }), '1,5 min drag · 0,5 min pause');
});

test('groupByActivity grupperer og sorterer, og dropper tomme grupper', () => {
  const groups = groupByActivity([
    { name: 'Rolig tur', activity: 'running' },
    { name: '4×4 løping', activity: 'running' },
  ]);
  assert.deepEqual(groups.map((g) => [g.label, g.exercises.map((e) => e.name)]), [['Løping', ['4×4 løping', 'Rolig tur']]]);
  assert.deepEqual(groupByActivity([]), []);
});

test('aktivitetene har navn og målemåte, og ukjent aktivitet regnes som fart', async () => {
  const { activityLabel, activityMetric } = await import('../js/cardio-plan.js');
  assert.equal(activityLabel('cycling'), 'Sykling');
  assert.equal(activityMetric('skiing'), 'watt');
  assert.equal(activityMetric('running'), 'speed');
  assert.equal(activityMetric('ukjent'), 'speed');
});

test('grupperingen følger rekkefølgen i ACTIVITIES', () => {
  const groups = groupByActivity([{ name: 'Terskel', activity: 'cycling' }, { name: '4×4', activity: 'running' }]);
  assert.deepEqual(groups.map((g) => g.label), ['Løping', 'Sykling']);
});

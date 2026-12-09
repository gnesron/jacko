import { test } from 'node:test';
import assert from 'node:assert/strict';
import { summarizeSession, setLabels, groupByExercise } from '../js/session-summary.js';

const done = '2026-12-09T18:10:00.000Z';
const set = (over) => ({ exerciseId: 'a', weightKg: 100, reps: 5, isWarmup: false, completedAt: done, ...over });

test('oppsummering teller bare avhukede arbeidssett', () => {
  const session = { startedAt: '2026-12-09T18:00:00.000Z', finishedAt: '2026-12-09T19:00:00.000Z' };
  const summary = summarizeSession(session, [
    set({}),
    set({ weightKg: 80, reps: 8 }),
    set({ isWarmup: true, weightKg: 40, reps: 10 }),
    set({ exerciseId: 'b', weightKg: null, reps: 12 }),
    set({ completedAt: null }),
  ]);
  assert.equal(summary.durationMs, 60 * 60 * 1000);
  assert.equal(summary.setCount, 3);
  assert.equal(summary.exerciseCount, 2);
  assert.equal(summary.volumeKg, 100 * 5 + 80 * 8);
  assert.equal(summary.uncompletedCount, 1);
});

test('pågående økt måles mot nå', () => {
  const summary = summarizeSession({ startedAt: '2026-12-09T18:00:00.000Z' }, [], new Date('2026-12-09T18:01:30.000Z'));
  assert.equal(summary.durationMs, 90 * 1000);
});

test('oppvarmingssett får «O» og hoppes over i nummereringen', () => {
  assert.deepEqual(setLabels([{ isWarmup: true }, { isWarmup: false }, { isWarmup: true }, { isWarmup: false }]), ['O', '1', 'O', '2']);
});

test('sett grupperes per øvelse i den rekkefølgen de kommer', () => {
  const groups = groupByExercise([{ exerciseId: 'b' }, { exerciseId: 'a' }, { exerciseId: 'b' }]);
  assert.deepEqual(groups.map((g) => [g.exerciseId, g.sets.length]), [['b', 2], ['a', 1]]);
});

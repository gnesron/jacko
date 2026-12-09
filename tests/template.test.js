import { test } from 'node:test';
import assert from 'node:assert/strict';
import { templateExercisesFromSets } from '../js/template-store.js';

const done = '2026-01-01T00:00:00Z';

test('malen får øvelsene i rekkefølge med antall avhukede arbeidssett', () => {
  const sets = [
    { exerciseId: 'bench', completedAt: done, isWarmup: true },
    { exerciseId: 'bench', completedAt: done, isWarmup: false },
    { exerciseId: 'bench', completedAt: done, isWarmup: false },
    { exerciseId: 'squat', completedAt: done, isWarmup: false },
    { exerciseId: 'squat', completedAt: null, isWarmup: false },
    { exerciseId: 'curl', completedAt: null, isWarmup: false },
  ];
  assert.deepEqual(templateExercisesFromSets(sets), [
    { exerciseId: 'bench', sets: 2 },
    { exerciseId: 'squat', sets: 1 },
  ]);
});

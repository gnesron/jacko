import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateBackup, planReplace, planMerge, ImportError } from '../js/import.js';
import { SCHEMA_VERSION } from '../js/migrations.js';

const backup = (data, over = {}) => ({ app: 'jacko', schemaVersion: 1, exportedAt: '2026-12-09T12:00:00Z', data, ...over });
const empty = { exercises: [], sessions: [], sets: [], templates: [], meta: [] };
const ex = (id, name) => ({ id, name, type: 'weight_reps', muscleGroup: null, archived: false, createdAt: '2026-01-01T00:00:00Z' });
const session = (id, finishedAt = '2026-01-01T11:00:00Z') => ({ id, name: 'Økt', startedAt: '2026-01-01T10:00:00Z', finishedAt });
const set = (id, sessionId, exerciseId) => ({ id, sessionId, exerciseId, order: 1, setIndex: 1, weightKg: 80, reps: 8, isWarmup: false, completedAt: '2026-01-01T10:10:00Z' });

test('gyldig fil godtas, og manglende lister blir tomme', () => {
  const data = validateBackup(backup({ exercises: [ex('a', 'Benk')] }));
  assert.equal(data.exercises.length, 1);
  assert.deepEqual(data.sets, []);
});

test('ugyldige filer avvises med en forklaring', () => {
  const rejects = (input, pattern) => assert.throws(() => validateBackup(input), (e) => e instanceof ImportError && pattern.test(e.message));
  rejects(null, /ikke en JACKO-backup/);
  rejects({ app: 'annet' }, /ikke en JACKO-backup/);
  rejects(backup(empty, { schemaVersion: SCHEMA_VERSION + 1 }), /nyere versjon/);
  rejects(backup({ ...empty, sets: 'x' }), /ikke en liste/);
  rejects(backup({ ...empty, exercises: [{ name: 'Benk', type: 'weight_reps' }] }), /mangler id/);
  rejects(backup({ ...empty, exercises: [{ id: 'a', name: 'Benk', type: 'svømming' }] }), /Ukjent øvelsestype/);
  rejects(backup({ ...empty, sets: [{ id: 's' }] }), /mangler økt eller øvelse/);
});

test('erstatt skriver alt unntatt schemaVersion i meta', () => {
  const data = validateBackup(backup({
    ...empty,
    exercises: [ex('a', 'Benk')],
    meta: [{ key: 'schemaVersion', value: 1 }, { key: 'lastBackupAt', value: 'x' }],
  }));
  const plan = planReplace(data);
  assert.equal(plan.exercises.length, 1);
  assert.deepEqual(plan.meta, [{ key: 'lastBackupAt', value: 'x' }]);
});

test('slå sammen legger bare til det nye og peker sett om til lokale øvelser med samme navn', () => {
  const existing = { ...empty, exercises: [ex('local-bench', 'Benkpress')], sessions: [session('s1')], sets: [set('x1', 's1', 'local-bench')] };
  const data = validateBackup(backup({
    ...empty,
    exercises: [ex('file-bench', 'benkpress'), ex('squat', 'Knebøy')],
    sessions: [session('s1'), session('s2')],
    sets: [set('x1', 's1', 'file-bench'), set('x2', 's1', 'file-bench'), set('x3', 's2', 'file-bench'), set('x4', 's2', 'squat')],
  }));
  const plan = planMerge(existing, data);
  assert.deepEqual(plan.exercises.map((e) => e.id), ['squat']);
  assert.deepEqual(plan.sessions.map((s) => s.id), ['s2']);
  assert.deepEqual(plan.sets.map((s) => [s.id, s.exerciseId]), [['x3', 'local-bench'], ['x4', 'squat']]);
});

test('slå sammen tar ikke inn en uferdig økt når en økt allerede er aktiv', () => {
  const existing = { ...empty, sessions: [session('active', null)] };
  const data = validateBackup(backup({ ...empty, sessions: [session('other', null), session('done')] }));
  assert.deepEqual(planMerge(existing, data).sessions.map((s) => s.id), ['done']);
  assert.deepEqual(planMerge(empty, data).sessions.map((s) => s.id), ['other', 'done']);
});

test('slå sammen hopper over maler med samme navn og peker om øvelsene', () => {
  const existing = { ...empty, exercises: [ex('local', 'Benk')], templates: [{ id: 't1', name: 'Push', exercises: [] }] };
  const data = validateBackup(backup({
    ...empty,
    exercises: [ex('file', 'Benk')],
    templates: [{ id: 't2', name: 'push', exercises: [] }, { id: 't3', name: 'Pull', exercises: [{ exerciseId: 'file', sets: 3 }] }],
  }));
  const plan = planMerge(existing, data);
  assert.deepEqual(plan.templates.map((t) => [t.id, t.exercises[0]?.exerciseId]), [['t3', 'local']]);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  e1rm, compareSet, isGoodStatus, previousSessionSets, matchPrevious,
  priorSets, setPRs, sessionVolumePR, sessionPRs, exerciseTimeline, personalRecords,
} from '../js/progress.js';

let nextId = 0;
const set = (over) => ({
  id: `s${++nextId}`, sessionId: 'x', exerciseId: 'bench', setIndex: 1,
  weightKg: 100, reps: 5, isWarmup: false, completedAt: '2026-01-01T00:00:00Z', ...over,
});
const sessions = (...list) => new Map(list.map((s) => [s.id, s]));
const s1 = { id: 's1', startedAt: '2026-01-01T10:00:00Z', finishedAt: '2026-01-01T11:00:00Z' };
const s2 = { id: 's2', startedAt: '2026-01-03T10:00:00Z', finishedAt: '2026-01-03T11:00:00Z' };
const active = { id: 'now', startedAt: '2026-01-05T10:00:00Z', finishedAt: null };

test('e1RM etter Epley, bare 1–12 reps', () => {
  assert.equal(e1rm(100, 0), null);
  assert.ok(Math.abs(e1rm(100, 1) - 103.333) < 0.001);
  assert.ok(Math.abs(e1rm(100, 12) - 140) < 1e-9);
  assert.equal(e1rm(100, 13), null);
  assert.equal(e1rm(null, 5), null);
});

test('alle fem statusene', () => {
  const prev = { weightKg: 80, reps: 8 };
  // Bedre
  assert.equal(compareSet({ weightKg: 82.5, reps: 8 }, prev), 'better');
  assert.equal(compareSet({ weightKg: 80, reps: 9 }, prev), 'better');
  assert.equal(compareSet({ weightKg: 85, reps: 10 }, prev), 'better');
  // Likt
  assert.equal(compareSet({ weightKg: 80, reps: 8 }, prev), 'same');
  // Bytte: høyere e1RM blir grønn, ellers nøytral
  assert.equal(compareSet({ weightKg: 90, reps: 7 }, prev), 'tradeoff_up'); // 111 mot 101,3
  assert.equal(compareSet({ weightKg: 82.5, reps: 5 }, prev), 'tradeoff'); // 96,25 mot 101,3
  assert.equal(compareSet({ weightKg: 70, reps: 12 }, prev), 'tradeoff'); // 98 mot 101,3
  // Dårligere
  assert.equal(compareSet({ weightKg: 75, reps: 6 }, prev), 'worse');
  assert.equal(compareSet({ weightKg: 80, reps: 7 }, prev), 'worse');
  // Ingen data
  assert.equal(compareSet({ weightKg: 80, reps: 8 }, null), 'none');
  assert.equal(compareSet({ weightKg: 80, reps: null }, prev), 'none');
});

test('bytte over 12 reps har ingen e1RM og blir nøytral', () => {
  assert.equal(compareSet({ weightKg: 60, reps: 15 }, { weightKg: 80, reps: 8 }), 'tradeoff');
});

test('flyttall gir ikke falsk forskjell', () => {
  assert.equal(compareSet({ weightKg: 0.1 + 0.2, reps: 5 }, { weightKg: 0.3, reps: 5 }), 'same');
});

test('kroppsvekt sammenligner bare reps', () => {
  assert.equal(compareSet({ reps: 12 }, { reps: 10 }, 'bodyweight_reps'), 'better');
  assert.equal(compareSet({ reps: 10 }, { reps: 10 }, 'bodyweight_reps'), 'same');
  assert.equal(compareSet({ reps: 8 }, { reps: 10 }, 'bodyweight_reps'), 'worse');
});

test('grønne statuser', () => {
  assert.deepEqual(['better', 'tradeoff_up', 'same', 'tradeoff', 'worse', 'none'].map(isGoodStatus),
    [true, true, false, false, false, false]);
});

test('forrige økt er siste fullførte økt med arbeidssett på øvelsen', () => {
  const unfinished = { id: 'u', startedAt: '2026-01-04T10:00:00Z', finishedAt: null };
  const later = { id: 'later', startedAt: '2026-01-06T10:00:00Z', finishedAt: '2026-01-06T11:00:00Z' };
  const history = [
    set({ sessionId: 's1', setIndex: 1, weightKg: 70 }),
    set({ sessionId: 's2', setIndex: 2, weightKg: 82.5 }),
    set({ sessionId: 's2', setIndex: 1, weightKg: 80 }),
    set({ sessionId: 's2', setIndex: 3, weightKg: 40, isWarmup: true }),
    set({ sessionId: 'u', weightKg: 999 }),
    set({ sessionId: 'later', weightKg: 999 }),
    set({ sessionId: 'now', weightKg: 999 }),
  ];
  const result = previousSessionSets(history, sessions(s1, s2, unfinished, later, active), active);
  assert.deepEqual(result.map((s) => s.weightKg), [80, 82.5]);
});

test('økt med bare oppvarming eller uavhukede sett hoppes over', () => {
  const history = [
    set({ sessionId: 's1', weightKg: 70 }),
    set({ sessionId: 's2', isWarmup: true }),
    set({ sessionId: 's2', completedAt: null }),
  ];
  assert.deepEqual(previousSessionSets(history, sessions(s1, s2, active), active).map((s) => s.weightKg), [70]);
});

test('første gang gir ingen forrige', () => {
  assert.deepEqual(previousSessionSets([], sessions(active), active), []);
});

test('sett N matches med arbeidssett N, oppvarming hoppes over og manglende gir null', () => {
  const prev = [{ weightKg: 80 }, { weightKg: 85 }];
  const current = [{ isWarmup: true }, {}, {}, {}];
  assert.deepEqual(matchPrevious(current, prev).map((p) => p?.weightKg ?? null), [null, 80, 85, null]);
});

test('tidligere sett omfatter tidligere økter og tidligere sett i samme økt', () => {
  const history = [
    set({ id: 'a', sessionId: 's1' }),
    set({ id: 'b', sessionId: 'now', setIndex: 1 }),
    set({ id: 'c', sessionId: 'now', setIndex: 2 }),
    set({ id: 'd', sessionId: 'now', setIndex: 3 }),
  ];
  const result = priorSets(history[2], history, sessions(s1, active), active);
  assert.deepEqual(result.map((s) => s.id).sort(), ['a', 'b']);
});

test('PR for tyngste vekt, beste e1RM og flest reps på en vekt', () => {
  const prior = [set({ weightKg: 100, reps: 5 }), set({ weightKg: 80, reps: 10 })];
  const kinds = (s) => setPRs(set(s), prior).map((pr) => pr.kind);
  assert.deepEqual(kinds({ weightKg: 105, reps: 3 }), ['weight']); // e1RM 115,5 < 116,7
  assert.deepEqual(kinds({ weightKg: 105, reps: 5 }), ['weight', 'e1rm']);
  assert.deepEqual(kinds({ weightKg: 80, reps: 12 }), ['repsAtWeight']); // e1RM 112
  assert.deepEqual(kinds({ weightKg: 100, reps: 6 }), ['e1rm', 'repsAtWeight']);
  assert.deepEqual(kinds({ weightKg: 100, reps: 5 }), []);
  assert.deepEqual(kinds({ weightKg: 90, reps: 3 }), []); // ny vekt, men ikke tyngste
});

test('ingen PR første gang, og aldri for oppvarming', () => {
  assert.deepEqual(setPRs(set({ weightKg: 200 }), []), []);
  assert.deepEqual(setPRs(set({ weightKg: 200, isWarmup: true }), [set({})]), []);
});

test('kroppsvekt-PR gjelder bare reps', () => {
  const prior = [set({ weightKg: null, reps: 10 })];
  assert.deepEqual(setPRs(set({ weightKg: null, reps: 11 }), prior, 'bodyweight_reps'), [{ kind: 'reps', value: 11 }]);
  assert.deepEqual(setPRs(set({ weightKg: null, reps: 10 }), prior, 'bodyweight_reps'), []);
});

test('volum-PR sammenligner hele økta mot tidligere økter', () => {
  const history = [
    set({ sessionId: 's1', weightKg: 100, reps: 5 }),
    set({ sessionId: 's1', weightKg: 100, reps: 5, setIndex: 2 }),
    set({ sessionId: 'now', weightKg: 100, reps: 5 }),
    set({ sessionId: 'now', weightKg: 100, reps: 6, setIndex: 2 }),
  ];
  assert.deepEqual(sessionVolumePR(history, sessions(s1, active), active), { kind: 'volume', value: 1100 });
  assert.equal(sessionVolumePR(history.slice(0, 3), sessions(s1, active), active), null);
  assert.equal(sessionVolumePR(history.slice(2), sessions(active), active), null);
});

test('oppsummeringen viser beste PR per type', () => {
  const history = [
    set({ sessionId: 's1', weightKg: 100, reps: 5 }),
    set({ sessionId: 'now', setIndex: 1, weightKg: 105, reps: 5 }),
    set({ sessionId: 'now', setIndex: 2, weightKg: 110, reps: 3 }),
  ];
  const prs = sessionPRs(history, sessions(s1, active), active);
  const byKind = Object.fromEntries(prs.map((pr) => [pr.kind, pr.value]));
  assert.equal(byKind.weight, 110);
  assert.ok(Math.abs(byKind.e1rm - 122.5) < 1e-9);
  assert.equal(byKind.volume, 105 * 5 + 110 * 3);
});

test('tidslinjen har ett punkt per fullført økt, eldste først', () => {
  const unfinished = { id: 'u', startedAt: '2026-01-04T10:00:00Z', finishedAt: null };
  const history = [
    set({ sessionId: 's2', weightKg: 100, reps: 3 }),
    set({ sessionId: 's2', weightKg: 90, reps: 8, setIndex: 2 }),
    set({ sessionId: 's2', weightKg: 120, reps: 1, isWarmup: true }),
    set({ sessionId: 's1', weightKg: 80, reps: 5 }),
    set({ sessionId: 'u', weightKg: 200, reps: 1 }),
  ];
  const timeline = exerciseTimeline(history, sessions(s1, s2, unfinished));
  assert.deepEqual(timeline.map((p) => [p.sessionId, p.topWeight, p.maxReps, p.volume]), [
    ['s1', 80, 5, 400],
    ['s2', 100, 8, 300 + 720],
  ]);
  assert.ok(Math.abs(timeline[1].bestE1rm - 114) < 1e-9); // 90 × 8 slår 100 × 3 (110)
  assert.ok(Math.abs(timeline[1].avgE1rm - (110 + 114) / 2) < 1e-9);
});

test('rekorder peker på økta der de først ble satt', () => {
  const history = [
    set({ sessionId: 's1', weightKg: 100, reps: 5 }),
    set({ sessionId: 's1', weightKg: 80, reps: 10, setIndex: 2 }),
    set({ sessionId: 's2', weightKg: 100, reps: 4 }),
    set({ sessionId: 's2', weightKg: 80, reps: 12, setIndex: 2 }),
  ];
  const records = personalRecords(history, sessions(s1, s2));
  assert.deepEqual(records.weight, { value: 100, date: s1.startedAt, sessionId: 's1' });
  assert.equal(records.e1rm.sessionId, 's1'); // 116,7 mot 112
  assert.equal(records.volume.sessionId, 's2'); // 1360 mot 1300
  assert.deepEqual(records.repsAtWeight, [{ weightKg: 100, reps: 5 }, { weightKg: 80, reps: 12 }]);
});

test('kroppsvekt har bare reps-rekord, og tom historikk gir ingen rekorder', () => {
  const history = [set({ sessionId: 's1', weightKg: null, reps: 10 }), set({ sessionId: 's2', weightKg: null, reps: 12 })];
  assert.deepEqual(personalRecords(history, sessions(s1, s2), 'bodyweight_reps'), {
    reps: { value: 12, date: s2.startedAt, sessionId: 's2' },
  });
  assert.deepEqual(personalRecords([], sessions()), { weight: null, e1rm: null, volume: null, repsAtWeight: [] });
});

test('snitt-e1RM hopper over sett med over 12 reps', () => {
  const history = [
    set({ sessionId: 's1', weightKg: 60, reps: 15 }),
    set({ sessionId: 's1', weightKg: 90, reps: 6, setIndex: 2 }),
  ];
  const [point] = exerciseTimeline(history, sessions(s1));
  assert.ok(Math.abs(point.avgE1rm - 108) < 1e-9);
  assert.equal(exerciseTimeline([set({ sessionId: 's1', reps: 20 })], sessions(s1))[0].avgE1rm, null);
});

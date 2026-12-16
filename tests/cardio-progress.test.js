import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  speedAtReference, compareDrag, dragPRs, sessionDistancePR, cardioSessionPRs, cardioTimeline, cardioRecords, DEFAULT_HR,
} from '../js/progress.js';

const hr = { restingHr: 50, referenceHr: 170 };
const drag = (speedKmh, avgHr, over = {}) => ({
  id: crypto.randomUUID(), sessionId: 's2', exerciseId: 'r', setIndex: 1, speedKmh, avgHr, durationSec: 240,
  isWarmup: false, weightKg: null, reps: null, completedAt: '2026-12-16T10:10:00Z', ...over,
});
const sessions = new Map([
  ['s1', { id: 's1', startedAt: '2026-12-01T10:00:00Z', finishedAt: '2026-12-01T11:00:00Z' }],
  ['s2', { id: 's2', startedAt: '2026-12-08T10:00:00Z', finishedAt: '2026-12-08T11:00:00Z' }],
]);
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} ≠ ${b}`);

test('fart ved 170 skalerer farten etter pulsreserven', () => {
  close(speedAtReference(drag(12, 170), hr), 12);
  close(speedAtReference(drag(12, 110), hr), 12 * (120 / 60));
  close(speedAtReference(drag(13.3, 165)), 13.3 * (110 / 105));
  assert.equal(DEFAULT_HR.referenceHr, 170);
});

test('fart ved 170 mangler uten puls eller med puls under hvilepuls', () => {
  assert.equal(speedAtReference(drag(12, null), hr), null);
  assert.equal(speedAtReference(drag(12, 45), hr), null);
  assert.equal(speedAtReference(drag(null, 160), hr), null);
});

test('status sammenligner fart ved 170 når begge har puls', () => {
  assert.equal(compareDrag(drag(13, 160), drag(13, 165), hr), 'better');
  assert.equal(compareDrag(drag(13.5, 175), drag(13, 160), hr), 'worse');
  assert.equal(compareDrag(drag(13, 165), drag(13, 165), hr), 'same');
});

test('status bruker farten alene når puls mangler på ett av dragene', () => {
  assert.equal(compareDrag(drag(14, null), drag(13, 150), hr), 'better');
  assert.equal(compareDrag(drag(12, 150), drag(13, null), hr), 'worse');
  assert.equal(compareDrag(drag(13.04, null), drag(13, null), hr), 'same');
});

test('ingen data gir status none', () => {
  assert.equal(compareDrag(drag(13, 160), null, hr), 'none');
  assert.equal(compareDrag(drag(null, 160), drag(13, 160), hr), 'none');
});

test('PR for fart ved 170 og raskeste drag, men ikke første gang', () => {
  assert.deepEqual(dragPRs(drag(13, 160), [], hr), []);
  const prior = [drag(13, 160, { sessionId: 's1' })];
  assert.deepEqual(dragPRs(drag(13, 155), prior, hr).map((p) => p.kind), ['speedAtRef']);
  assert.deepEqual(dragPRs(drag(14, 180), prior, hr).map((p) => p.kind), ['speed']);
  assert.deepEqual(dragPRs(drag(12, 170), prior, hr), []);
  assert.deepEqual(dragPRs(drag(14, 160, { completedAt: null }), prior, hr), []);
});

test('distanse-PR gjelder hele økta', () => {
  const history = [
    drag(12, 160, { sessionId: 's1' }), drag(12, 160, { sessionId: 's1', setIndex: 2 }),
    drag(12, 160), drag(12, 160, { setIndex: 2 }), drag(12, 160, { setIndex: 3 }),
  ];
  const pr = sessionDistancePR(history, sessions, sessions.get('s2'));
  close(pr.value, 2.4);
  assert.equal(sessionDistancePR(history, sessions, sessions.get('s1')), null);
});

test('oppsummeringen gir beste PR per type for økta', () => {
  const history = [drag(12, 160, { sessionId: 's1' }), drag(13, 160), drag(14, 175, { setIndex: 2 })];
  const kinds = cardioSessionPRs(history, sessions, sessions.get('s2'), hr).map((p) => p.kind).sort();
  assert.deepEqual(kinds, ['distance', 'speed', 'speedAtRef']);
  const speed = cardioSessionPRs(history, sessions, sessions.get('s2'), hr).find((p) => p.kind === 'speed');
  assert.equal(speed.value, 14);
});

test('tidslinja gir beste og snitt fart ved 170 og distanse per økt', () => {
  const history = [drag(12, 170, { sessionId: 's1' }), drag(12, 170), drag(15, 170, { setIndex: 2 }), drag(16, null, { setIndex: 3 })];
  const timeline = cardioTimeline(history, sessions, hr);
  assert.deepEqual(timeline.map((p) => p.sessionId), ['s1', 's2']);
  close(timeline[1].bestSpeedAtRef, 15);
  close(timeline[1].avgSpeedAtRef, 13.5);
  assert.equal(timeline[1].topSpeed, 16);
  close(timeline[1].distanceKm, (12 + 15 + 16) * (240 / 3600));
  const records = cardioRecords(history, sessions, hr);
  assert.equal(records.speed.sessionId, 's2');
  close(records.speedAtRef.value, 15);
});

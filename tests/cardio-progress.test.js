import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  valueAtReference, compareDrag, dragPRs, sessionTotalPR, cardioSessionPRs, cardioTimeline, cardioRecords,
  dragWorkKj, DEFAULT_HR,
} from '../js/progress.js';

const hr = { restingHr: 50, referenceHr: 170 };
const drag = (speedKmh, avgHr, over = {}) => ({
  id: crypto.randomUUID(), sessionId: 's2', exerciseId: 'r', setIndex: 1, speedKmh, avgHr, durationSec: 240,
  isWarmup: false, weightKg: null, reps: null, completedAt: '2026-12-16T10:10:00Z', ...over,
});
const wattDrag = (watts, avgHr, over = {}) => drag(null, avgHr, { watts, ...over });
const sessions = new Map([
  ['s1', { id: 's1', startedAt: '2026-12-01T10:00:00Z', finishedAt: '2026-12-01T11:00:00Z' }],
  ['s2', { id: 's2', startedAt: '2026-12-08T10:00:00Z', finishedAt: '2026-12-08T11:00:00Z' }],
]);
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} ≠ ${b}`);

test('fart ved 170 skalerer farten etter pulsreserven', () => {
  close(valueAtReference(drag(12, 170), hr), 12);
  close(valueAtReference(drag(12, 110), hr), 12 * (120 / 60));
  close(valueAtReference(drag(13.3, 165)), 13.3 * (110 / 105));
  assert.equal(DEFAULT_HR.referenceHr, 170);
});

test('watt ved 170 bruker samme formel på watt', () => {
  close(valueAtReference(wattDrag(250, 160), hr, 'watt'), 250 * (120 / 110));
  assert.equal(valueAtReference(wattDrag(250, 160), hr, 'speed'), null);
});

test('verdi ved 170 mangler uten puls eller med puls under hvilepuls', () => {
  assert.equal(valueAtReference(drag(12, null), hr), null);
  assert.equal(valueAtReference(drag(12, 45), hr), null);
  assert.equal(valueAtReference(drag(null, 160), hr), null);
});

test('status sammenligner verdi ved 170 når begge har puls', () => {
  assert.equal(compareDrag(drag(13, 160), drag(13, 165), hr), 'better');
  assert.equal(compareDrag(drag(13.5, 175), drag(13, 160), hr), 'worse');
  assert.equal(compareDrag(drag(13, 165), drag(13, 165), hr), 'same');
  assert.equal(compareDrag(wattDrag(250, 160), wattDrag(250, 165), hr, 'watt'), 'better');
  assert.equal(compareDrag(wattDrag(240, 165), wattDrag(250, 165), hr, 'watt'), 'worse');
});

test('status bruker verdien alene når puls mangler på ett av dragene', () => {
  assert.equal(compareDrag(drag(14, null), drag(13, 150), hr), 'better');
  assert.equal(compareDrag(drag(12, 150), drag(13, null), hr), 'worse');
  assert.equal(compareDrag(drag(13.04, null), drag(13, null), hr), 'same');
  assert.equal(compareDrag(wattDrag(251, null), wattDrag(250, 150), hr, 'watt'), 'better');
});

test('ingen data gir status none', () => {
  assert.equal(compareDrag(drag(13, 160), null, hr), 'none');
  assert.equal(compareDrag(drag(null, 160), drag(13, 160), hr), 'none');
  assert.equal(compareDrag(wattDrag(250, 160), drag(13, 160), hr, 'watt'), 'none');
});

test('PR for verdi ved 170 og toppverdi, men ikke første gang', () => {
  assert.deepEqual(dragPRs(drag(13, 160), [], hr), []);
  const prior = [drag(13, 160, { sessionId: 's1' })];
  assert.deepEqual(dragPRs(drag(13, 155), prior, hr).map((p) => p.kind), ['atRef']);
  assert.deepEqual(dragPRs(drag(14, 180), prior, hr).map((p) => p.kind), ['top']);
  assert.deepEqual(dragPRs(drag(12, 170), prior, hr), []);
  assert.deepEqual(dragPRs(drag(14, 160, { completedAt: null }), prior, hr), []);
  const wattPrior = [wattDrag(250, 160, { sessionId: 's1' })];
  assert.deepEqual(dragPRs(wattDrag(260, 175), wattPrior, hr, 'watt').map((p) => p.kind), ['top']);
});

test('distanse-PR og arbeid-PR gjelder hele økta', () => {
  const history = [
    drag(12, 160, { sessionId: 's1' }), drag(12, 160, { sessionId: 's1', setIndex: 2 }),
    drag(12, 160), drag(12, 160, { setIndex: 2 }), drag(12, 160, { setIndex: 3 }),
  ];
  close(sessionTotalPR(history, sessions, sessions.get('s2')).value, 2.4);
  assert.equal(sessionTotalPR(history, sessions, sessions.get('s1')), null);

  close(dragWorkKj(wattDrag(250, 160)), 60);
  const watts = [wattDrag(250, 160, { sessionId: 's1' }), wattDrag(200, 160), wattDrag(200, 160, { setIndex: 2 })];
  close(sessionTotalPR(watts, sessions, sessions.get('s2'), 'watt').value, 96);
});

test('oppsummeringen gir beste PR per type for økta', () => {
  const history = [drag(12, 160, { sessionId: 's1' }), drag(13, 160), drag(14, 175, { setIndex: 2 })];
  const prs = cardioSessionPRs(history, sessions, sessions.get('s2'), hr);
  assert.deepEqual(prs.map((p) => p.kind).sort(), ['atRef', 'top', 'total']);
  assert.equal(prs.find((p) => p.kind === 'top').value, 14);
});

test('tidslinja gir beste og snitt verdi ved 170 og total per økt', () => {
  const history = [drag(12, 170, { sessionId: 's1' }), drag(12, 170), drag(15, 170, { setIndex: 2 }), drag(16, null, { setIndex: 3 })];
  const timeline = cardioTimeline(history, sessions, hr);
  assert.deepEqual(timeline.map((p) => p.sessionId), ['s1', 's2']);
  close(timeline[1].bestAtRef, 15);
  close(timeline[1].avgAtRef, 13.5);
  assert.equal(timeline[1].top, 16);
  close(timeline[1].total, (12 + 15 + 16) * (240 / 3600));
  const records = cardioRecords(history, sessions, hr);
  assert.equal(records.top.sessionId, 's2');
  close(records.atRef.value, 15);
});

test('tidslinja for watt bruker arbeid i kJ som total', () => {
  const history = [wattDrag(200, 170, { sessionId: 's1' }), wattDrag(250, 170), wattDrag(300, 170, { setIndex: 2 })];
  const timeline = cardioTimeline(history, sessions, hr, 'watt');
  close(timeline[1].bestAtRef, 300);
  close(timeline[1].avgAtRef, 275);
  close(timeline[1].total, 132);
});

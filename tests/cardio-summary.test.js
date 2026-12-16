import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dragDistanceKm, summarizeCardio, inRange, SPEED_RANGE } from '../js/cardio-summary.js';
import { formatPace, formatSpeed, formatDistance } from '../js/format.js';

const drag = (speedKmh, avgHr, durationSec = 240, completedAt = '2026-12-16T10:10:00Z') => ({
  speedKmh, avgHr, durationSec, completedAt, isWarmup: false, weightKg: null, reps: null,
});
const session = { startedAt: '2026-12-16T10:00:00Z', finishedAt: '2026-12-16T10:30:00Z' };

test('distanse er fart × varighet', () => {
  assert.equal(dragDistanceKm(drag(15, null, 240)), 1);
  assert.equal(dragDistanceKm(drag(null, null)), 0);
});

test('snitt vektes med dragtid, og drag uten puls teller ikke i snittpuls', () => {
  const summary = summarizeCardio(session, [drag(12, 160, 600), drag(15, null, 240), drag(18, 180, 200)]);
  assert.equal(summary.dragCount, 3);
  assert.equal(summary.durationMs, 30 * 60 * 1000);
  assert.ok(Math.abs(summary.distanceKm - 4) < 1e-9);
  assert.ok(Math.abs(summary.avgSpeedKmh - 4 / (1040 / 3600)) < 1e-9);
  assert.equal(summary.avgHr, (160 * 600 + 180 * 200) / 800);
});

test('drag som ikke er huket av teller ikke, men telles som uferdige', () => {
  const summary = summarizeCardio(session, [drag(12, 160), drag(14, 170, 240, null)]);
  assert.equal(summary.dragCount, 1);
  assert.equal(summary.uncompletedCount, 1);
});

test('ingen drag gir tomme snitt', () => {
  const summary = summarizeCardio(session, []);
  assert.equal(summary.distanceKm, 0);
  assert.equal(summary.avgSpeedKmh, null);
  assert.equal(summary.avgHr, null);
});

test('tempo, fart og distanse formateres på norsk', () => {
  assert.equal(formatPace(13.333333), '4:30/km');
  assert.equal(formatPace(10), '6:00/km');
  assert.equal(formatPace(null), '–');
  assert.equal(formatSpeed(13.333), '13,3 km/t');
  assert.equal(formatDistance(3.456), '3,46 km');
});

test('fart utenfor grensene avvises', () => {
  assert.ok(inRange(13.3, SPEED_RANGE));
  assert.ok(!inRange(133, SPEED_RANGE));
  assert.ok(!inRange(null, SPEED_RANGE));
});

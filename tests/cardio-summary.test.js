import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  dragDistanceKm, summarizeCardio, inRange, describeCardioSummary, describeCardioPR, METRIC_TEXT,
} from '../js/cardio-summary.js';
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
  assert.ok(Math.abs(summary.total - 4) < 1e-9);
  assert.ok(Math.abs(summary.avg - 4 / (1040 / 3600)) < 1e-9);
  assert.equal(summary.avgHr, (160 * 600 + 180 * 200) / 800);
});

test('drag som ikke er huket av teller ikke, men telles som uferdige', () => {
  const summary = summarizeCardio(session, [drag(12, 160), drag(14, 170, 240, null)]);
  assert.equal(summary.dragCount, 1);
  assert.equal(summary.uncompletedCount, 1);
});

test('ingen drag gir tomme snitt', () => {
  const summary = summarizeCardio(session, []);
  assert.equal(summary.total, 0);
  assert.equal(summary.avg, null);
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
  const range = METRIC_TEXT.speed.range;
  assert.ok(inRange(13.3, range));
  assert.ok(!inRange(133, range));
  assert.ok(!inRange(null, range));
  assert.ok(inRange(250, METRIC_TEXT.watt.range));
  assert.ok(!inRange(2500, METRIC_TEXT.watt.range));
});

test('watt-økter oppsummeres med snittwatt og arbeid', () => {
  const watt = (watts, avgHr, durationSec) => ({ ...drag(null, avgHr, durationSec), watts });
  const summary = summarizeCardio(session, [watt(200, 160, 600), watt(300, 170, 200)], 'watt');
  assert.equal(summary.total, (200 * 600 + 300 * 200) / 1000);
  assert.equal(summary.avg, (200 * 600 + 300 * 200) / 800);
  assert.equal(describeCardioSummary(summary, 'watt'), '2 drag · 180 kJ · 225 W · puls 163');
});

test('PR-tekster følger målemåten', () => {
  const hr = { referenceHr: 170 };
  assert.equal(describeCardioPR({ kind: 'atRef', value: 13.94 }, hr), 'Beste fart ved 170: 13,9 km/t');
  assert.equal(describeCardioPR({ kind: 'top', value: 312 }, hr, 'watt'), 'Høyeste watt: 312 W');
  assert.equal(describeCardioPR({ kind: 'total', value: 245.6 }, hr, 'watt'), 'Mest arbeid: 246 kJ');
});

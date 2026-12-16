import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatInputNumber, parseDecimal, parseReps } from '../js/format.js';

test('kg godtar både komma og punktum', () => {
  assert.equal(parseDecimal('82,5'), 82.5);
  assert.equal(parseDecimal('82.5'), 82.5);
  assert.equal(parseDecimal(' 100 '), 100);
  assert.equal(parseDecimal(''), null);
  assert.equal(parseDecimal('abc'), null);
  assert.equal(parseDecimal('-5'), null);
});

test('reps må være heltall', () => {
  assert.equal(parseReps('8'), 8);
  assert.equal(parseReps('8,5'), null);
  assert.equal(parseReps(''), null);
});

test('tall i feltene vises med komma', () => {
  assert.equal(formatInputNumber(82.5), '82,5');
  assert.equal(formatInputNumber(null), '');
});

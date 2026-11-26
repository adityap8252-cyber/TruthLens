import test from 'node:test';
import assert from 'node:assert/strict';
import { cosineSimilarity } from '../src/utils/cosineSimilarity.js';

test('cosineSimilarity returns 1 for identical vectors', () => {
  const score = cosineSimilarity([1, 2, 3], [1, 2, 3]);
  assert.ok(Math.abs(score - 1) < 1e-9);
});

test('cosineSimilarity returns 0 for orthogonal vectors', () => {
  const score = cosineSimilarity([1, 0], [0, 1]);
  assert.equal(score, 0);
});

test('cosineSimilarity returns -1 for opposite vectors', () => {
  const score = cosineSimilarity([1, -2], [-1, 2]);
  assert.ok(Math.abs(score + 1) < 1e-9);
});

test('cosineSimilarity handles mismatched lengths and zero vectors safely', () => {
  assert.equal(cosineSimilarity([1, 2], [1]), 0);
  assert.equal(cosineSimilarity([0, 0], [1, 2]), 0);
  assert.equal(cosineSimilarity(null, [1, 2]), 0);
});

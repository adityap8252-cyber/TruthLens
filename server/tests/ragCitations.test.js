import test from 'node:test';
import assert from 'node:assert/strict';
import { parseAndVerifyRagResponse } from '../src/services/ragService.js';

const mockChunks = [
  {
    documentId: 'doc1',
    documentName: 'Policy.pdf',
    pageNumber: 1,
    content: 'Employees get 20 paid days off per year.',
    score: 0.78,
  },
  {
    documentId: 'doc1',
    documentName: 'Policy.pdf',
    pageNumber: 2,
    content: 'Office hours are 9 AM to 6 PM.',
    score: 0.62,
  },
  {
    documentId: 'doc1',
    documentName: 'Policy.pdf',
    pageNumber: 3,
    content: 'Expense receipts must be submitted within 14 days.',
    score: 0.51,
  },
];

test('parseAndVerifyRagResponse returns only the cited chunks and ignores unused ones', () => {
  const raw = JSON.stringify({
    sufficientEvidence: true,
    answer: 'Employees receive 20 paid days off [Policy.pdf, Page 1].',
    citedSources: [1],
  });

  const result = parseAndVerifyRagResponse(raw, mockChunks);
  assert.equal(result.insufficientEvidence, false);
  assert.equal(result.citations.length, 1);
  assert.equal(result.citations[0].pageNumber, 1);
});

test('parseAndVerifyRagResponse rejects out-of-range and duplicate source numbers', () => {
  const raw = JSON.stringify({
    sufficientEvidence: true,
    answer: 'Submit receipts within 14 days [Policy.pdf, Page 3].',
    citedSources: [99, 0, -1, 3, 3, 'invalid'],
  });

  const result = parseAndVerifyRagResponse(raw, mockChunks);
  assert.equal(result.insufficientEvidence, false);
  assert.equal(result.citations.length, 1);
  assert.equal(result.citations[0].pageNumber, 3);
});

test('parseAndVerifyRagResponse strips all citations when sufficientEvidence is false', () => {
  const raw = JSON.stringify({
    sufficientEvidence: false,
    answer: 'Not enough info.',
    citedSources: [1, 2],
  });

  const result = parseAndVerifyRagResponse(raw, mockChunks);
  assert.equal(result.insufficientEvidence, true);
  assert.deepEqual(result.citations, []);
});

test('parseAndVerifyRagResponse rejects answers with zero valid citations', () => {
  const raw = JSON.stringify({
    sufficientEvidence: true,
    answer: 'I think it is 30 days.',
    citedSources: [99],
  });

  const result = parseAndVerifyRagResponse(raw, mockChunks);
  assert.equal(result.insufficientEvidence, true);
  assert.deepEqual(result.citations, []);
});

test('parseAndVerifyRagResponse handles malformed JSON safely', () => {
  const result = parseAndVerifyRagResponse('not valid json at all', mockChunks);
  assert.equal(result.insufficientEvidence, true);
  assert.deepEqual(result.citations, []);
});

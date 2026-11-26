import test from 'node:test';
import assert from 'node:assert/strict';
import { chunkPages } from '../src/utils/chunker.js';

test('chunkPages preserves exact page numbers and never merges across pages', () => {
  const pages = [
    { pageNumber: 1, text: 'First page short content.' },
    { pageNumber: 2, text: '   ' },
    { pageNumber: 3, text: 'Third page short content.' },
  ];

  const chunks = chunkPages(pages, { maxChars: 1500, overlapChars: 250 });

  assert.equal(chunks.length, 2);
  assert.equal(chunks[0].pageNumber, 1);
  assert.equal(chunks[0].chunkIndex, 0);
  assert.equal(chunks[1].pageNumber, 3);
  assert.equal(chunks[1].chunkIndex, 1);
});

test('chunkPages splits long pages with overlap', () => {
  const sentence = 'TruthLens verifies every claim with page citations. ';
  const longText = sentence.repeat(50); // ~2600 chars
  const chunks = chunkPages([{ pageNumber: 4, text: longText }], {
    maxChars: 1000,
    overlapChars: 200,
  });

  assert.ok(chunks.length >= 3, 'Expected at least 3 chunks for long page');
  assert.ok(chunks.every((c) => c.pageNumber === 4));
  assert.ok(chunks.every((c) => c.content.length <= 1000));
});

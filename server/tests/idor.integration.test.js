import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import mongoose from 'mongoose';
import { createApp } from '../src/app.js';
import { Document } from '../src/models/Document.js';
import { QueryLog } from '../src/models/QueryLog.js';
import { ComparisonLog } from '../src/models/ComparisonLog.js';

let app;

const TEST_URI = process.env.MONGO_TEST_URI || 'mongodb://mongo:27017/truthlens_test';

before(async () => {
  await mongoose.connect(TEST_URI);
  await mongoose.connection.dropDatabase(); // start clean
  app = createApp();
});

after(async () => {
  await mongoose.connection.dropDatabase(); // leave nothing behind
  await mongoose.disconnect();
});

test('User B cannot read, delete, query, or compare User A documents or answers (returns 404 / empty)', async () => {
  // 1. Register User A and User B via Supertest
  const agentA = request.agent(app);
  const resA = await agentA
    .post('/api/auth/register')
    .send({ name: 'Alice', email: 'alice@example.com', password: 'password123' });
  assert.equal(resA.status, 201);
  const userAId = resA.body.user.id;

  const agentB = request.agent(app);
  const resB = await agentB
    .post('/api/auth/register')
    .send({ name: 'Bob', email: 'bob@example.com', password: 'password123' });
  assert.equal(resB.status, 201);

  // 2. Seed two ready documents, a QueryLog, and a ComparisonLog owned by User A
  const docA1 = await Document.create({
    userId: userAId,
    originalName: 'Secret_Contract_v1.pdf',
    storedName: 'fake-uuid-1.pdf',
    storagePath: '/tmp/fake-uuid-1.pdf',
    fileSize: 1024,
    pageCount: 2,
    chunkCount: 2,
    pages: [{ pageNumber: 1, text: 'Confidential clause A.' }],
    status: 'ready',
  });

  const docA2 = await Document.create({
    userId: userAId,
    originalName: 'Secret_Contract_v2.pdf',
    storedName: 'fake-uuid-2.pdf',
    storagePath: '/tmp/fake-uuid-2.pdf',
    fileSize: 1024,
    pageCount: 2,
    chunkCount: 2,
    pages: [{ pageNumber: 1, text: 'Confidential clause B.' }],
    status: 'ready',
  });

  await QueryLog.create({
    userId: userAId,
    documentIds: [docA1._id],
    question: 'What is the confidential clause?',
    answer: 'Confidential clause A [Secret_Contract_v1.pdf, Page 1].',
    insufficientEvidence: false,
    citations: [],
  });

  await ComparisonLog.create({
    userId: userAId,
    docIdA: docA1._id,
    docIdB: docA2._id,
    docAName: docA1.originalName,
    docBName: docA2.originalName,
    summary: 'Clause A changed to Clause B.',
    changes: [],
  });

  // 3. Verify User A can access their own resources
  const listA = await agentA.get('/api/documents');
  assert.equal(listA.status, 200);
  assert.equal(listA.body.documents.length, 2);

  const getA = await agentA.get(`/api/documents/${docA1._id}`);
  assert.equal(getA.status, 200);

  const qaHistoryA = await agentA.get('/api/qa/history');
  assert.equal(qaHistoryA.status, 200);
  assert.equal(qaHistoryA.body.history.length, 1);

  const cmpHistoryA = await agentA.get('/api/compare/history');
  assert.equal(cmpHistoryA.status, 200);
  assert.equal(cmpHistoryA.body.history.length, 1);

  // 4. Verify User B is completely isolated (wrong-owner returns 404, histories are empty)
  const listB = await agentB.get('/api/documents');
  assert.equal(listB.status, 200);
  assert.equal(listB.body.documents.length, 0);

  const getB = await agentB.get(`/api/documents/${docA1._id}`);
  assert.equal(getB.status, 404);

  const delB = await agentB.delete(`/api/documents/${docA1._id}`);
  assert.equal(delB.status, 404);

  const askB = await agentB
    .post('/api/qa/ask')
    .send({ question: 'What is in Alice doc?', documentIds: [docA1._id.toString()] });
  assert.equal(askB.status, 404);

  const qaHistoryB = await agentB.get('/api/qa/history');
  assert.equal(qaHistoryB.status, 200);
  assert.equal(qaHistoryB.body.history.length, 0);

  const compareB = await agentB
    .post('/api/compare')
    .send({ docIdA: docA1._id.toString(), docIdB: docA2._id.toString() });
  assert.equal(compareB.status, 404);

  const cmpHistoryB = await agentB.get('/api/compare/history');
  assert.equal(cmpHistoryB.status, 200);
  assert.equal(cmpHistoryB.body.history.length, 0);
});

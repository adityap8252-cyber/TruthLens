import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import jwt from 'jsonwebtoken';
import { AUTH_COOKIE_NAME, requireAuth } from '../src/middleware/auth.js';
import { env } from '../src/config/env.js';
import { verifyPdfMagicBytes } from '../src/services/pdfService.js';

function createMockRes() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
}

test('requireAuth rejects missing cookie with 401', () => {
  const req = { cookies: {} };
  const res = createMockRes();
  let nextCalled = false;

  requireAuth(req, res, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 401);
});

test('requireAuth rejects tampered JWT with 401', () => {
  const req = { cookies: { [AUTH_COOKIE_NAME]: 'invalid.jwt.token' } };
  const res = createMockRes();
  let nextCalled = false;

  requireAuth(req, res, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 401);
});

test('requireAuth attaches userId for valid JWT cookie', () => {
  const token = jwt.sign({ userId: 'user_123' }, env.jwtSecret, { expiresIn: '1h' });
  const req = { cookies: { [AUTH_COOKIE_NAME]: token } };
  const res = createMockRes();
  let nextCalled = false;

  requireAuth(req, res, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, true);
  assert.equal(req.userId, 'user_123');
});

test('verifyPdfMagicBytes accepts %PDF- header and rejects spoofed files', async () => {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'truthlens-test-'));
  const validPath = path.join(tmpDir, 'valid.pdf');
  const spoofedPath = path.join(tmpDir, 'spoofed.pdf');

  try {
    await fs.writeFile(validPath, '%PDF-1.4\n%fake body');
    await fs.writeFile(spoofedPath, 'MZ_NOT_A_PDF_EXECUTABLE');

    await assert.doesNotReject(() => verifyPdfMagicBytes(validPath));
    await assert.rejects(() => verifyPdfMagicBytes(spoofedPath), {
      message: 'Invalid file content. Uploaded file is not a valid PDF.',
    });
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
});

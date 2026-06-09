import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import { join } from 'node:path';
import { createServer } from '../apps/api/server.js';

test('API accepts text send jobs and exposes status', async () => {
  const dataDir = await fs.mkdtemp(join(os.tmpdir(), 'sak-api-'));
  process.env.DATA_DIR = dataDir;
  process.env.FROM_EMAIL = 'sender@example.com';
  delete process.env.SMTP_URL;
  const server = createServer();
  await new Promise((resolve) => server.listen(0, resolve));
  const port = server.address().port;
  try {
    const response = await fetch(`http://localhost:${port}/api/send`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ kindleEmail: 'reader@kindle.com', text: 'Hello Kindle' })
    });
    assert.equal(response.status, 202);
    const { id } = await response.json();
    await new Promise((resolve) => setTimeout(resolve, 200));
    const statusResponse = await fetch(`http://localhost:${port}/api/jobs/${id}`);
    const job = await statusResponse.json();
    assert.equal(statusResponse.status, 200);
    assert.equal(job.status, 'sent');
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

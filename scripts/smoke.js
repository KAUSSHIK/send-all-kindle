import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import { join } from 'node:path';
import { createServer } from '../apps/api/server.js';

const dataDir = await fs.mkdtemp(join(os.tmpdir(), 'send-all-kindle-smoke-'));
process.env.DATA_DIR = dataDir;
process.env.FROM_EMAIL = process.env.FROM_EMAIL || 'kindle@example.test';
delete process.env.SMTP_URL;

const server = createServer({ dataDir });
await new Promise((resolve) => server.listen(0, resolve));
const baseUrl = `http://localhost:${server.address().port}`;

try {
  const health = await fetch(`${baseUrl}/healthz`);
  assert.equal(health.status, 200, 'health check should succeed');

  const send = await fetch(`${baseUrl}/api/send`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      kindleEmail: 'reader@kindle.com',
      title: 'Smoke Test Document',
      markdown: '# Smoke Test Document\n\nThis proves conversion and outbox delivery work.'
    })
  });
  assert.equal(send.status, 202, 'send endpoint should queue a job');
  const queued = await send.json();
  assert.match(queued.id, /^job_/, 'send endpoint should return a job id');

  const job = await waitForJob(baseUrl, queued.id);
  assert.equal(job.status, 'sent', `job should be sent, got ${job.status}: ${job.error || ''}`);
  assert.equal(job.delivery.transport, 'outbox', 'smoke test should use local outbox mode');

  const message = await fs.readFile(job.delivery.path, 'utf8');
  assert.match(message, /Content-Type: application\/epub\+zip/, 'outbox email should include an EPUB attachment');
  assert.match(message, /reader@kindle\.com/, 'outbox email should target the Kindle address');

  console.log(`Smoke test passed.`);
  console.log(`API base URL: ${baseUrl}`);
  console.log(`Temporary data dir: ${dataDir}`);
  console.log(`Job id: ${job.id}`);
  console.log(`Outbox email: ${job.delivery.path}`);
} finally {
  await new Promise((resolve) => server.close(resolve));
}

async function waitForJob(baseUrl, id) {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const response = await fetch(`${baseUrl}/api/jobs/${encodeURIComponent(id)}`);
    assert.equal(response.status, 200, 'job status endpoint should succeed');
    const job = await response.json();
    if (!['queued', 'processing', 'retrying'].includes(job.status)) return job;
    await new Promise((resolve) => setTimeout(resolve, 150));
  }
  throw new Error(`Timed out waiting for job ${id}`);
}

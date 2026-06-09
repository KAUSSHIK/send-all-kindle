import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import { join } from 'node:path';
import { buildEmail, sendToKindle } from '../packages/mailer/mailer.js';

test('buildEmail attaches an EPUB as base64', () => {
  const email = buildEmail({ to: 'a@kindle.com', from: 'b@example.com', subject: 'Doc', text: 'Hi', attachmentName: 'doc.epub', attachmentBuffer: Buffer.from('EPUB') });
  assert.match(email, /Content-Type: application\/epub\+zip/);
  assert.match(email, /RVBVQg==/);
});

test('sendToKindle writes outbox when SMTP is not configured', async () => {
  const dataDir = await fs.mkdtemp(join(os.tmpdir(), 'sak-'));
  const result = await sendToKindle({ to: 'reader@kindle.com', from: 'sender@example.com', subject: 'Doc', text: 'Hi', attachmentName: 'doc.epub', attachmentBuffer: Buffer.from('EPUB'), dataDir, smtpUrl: '' });
  assert.equal(result.transport, 'outbox');
  assert.match(await fs.readFile(result.path, 'utf8'), /reader@kindle.com/);
});

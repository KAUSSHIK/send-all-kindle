import test from 'node:test';
import assert from 'node:assert/strict';
import { fromEmail, fromHtml, fromMarkdown, fromText } from '../packages/ingest/adapters.js';

test('markdown adapter produces normalized HTML', () => {
  const doc = fromMarkdown('# Hello Kindle\n\nThis is **bold**.', { sourceUrl: 'file.md' });
  assert.equal(doc.title, 'Hello Kindle');
  assert.match(doc.contentHtml, /<strong>bold<\/strong>/);
});

test('html adapter extracts title and strips scripts', () => {
  const doc = fromHtml('<html><head><title>Article</title></head><body><article><h1>Hi</h1><script>alert(1)</script><p>Readable</p></article></body></html>');
  assert.equal(doc.title, 'Article');
  assert.match(doc.contentHtml, /Readable/);
  assert.doesNotMatch(doc.contentHtml, /script/);
});

test('text adapter escapes HTML input', () => {
  const doc = fromText('<b>not html</b>');
  assert.match(doc.contentHtml, /&lt;b&gt;not html&lt;\/b&gt;/);
});

test('email adapter reads multipart HTML', () => {
  const raw = [
    'Subject: Newsletter',
    'From: writer@example.com',
    'Content-Type: multipart/alternative; boundary="x"',
    '',
    '--x',
    'Content-Type: text/plain',
    '',
    'Plain',
    '--x',
    'Content-Type: text/html',
    '',
    '<h1>HTML</h1>',
    '--x--'
  ].join('\r\n');
  const doc = fromEmail(raw);
  assert.equal(doc.title, 'Newsletter');
  assert.match(doc.contentHtml, /HTML/);
});

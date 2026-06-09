import test from 'node:test';
import assert from 'node:assert/strict';
import { createEpub } from '../packages/converter/epub.js';

test('createEpub returns a valid zip-shaped EPUB buffer', () => {
  const epub = createEpub({ title: 'Zip Test', contentHtml: '<p>Hello</p>' });
  assert.equal(epub.slice(0, 4).toString('hex'), '504b0304');
  assert.match(epub.toString('binary'), /mimetype/);
  assert.match(epub.toString('binary'), /application\/epub\+zip/);
  assert.match(epub.toString('binary'), /content.xhtml/);
});

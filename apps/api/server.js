import http from 'node:http';
import fs from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { JobStore } from './job-store.js';
import { cleanupArtifacts, processJob } from './processor.js';

const root = process.cwd();
const webRoot = join(root, 'apps/web');
const port = Number(process.env.PORT || 8787);

export function createServer(options = {}) {
  const store = options.store || new JobStore(options.dataDir || process.env.DATA_DIR || './data');
  return http.createServer(async (request, response) => {
    try {
      const url = new URL(request.url, `http://${request.headers.host || 'localhost'}`);
      if (request.method === 'POST' && url.pathname === '/api/send') return handleSend(request, response, store);
      if (request.method === 'POST' && url.pathname === '/api/inbound-email') return handleInboundEmail(request, response, url, store);
      if (request.method === 'GET' && url.pathname.startsWith('/api/jobs/')) return handleJob(response, decodeURIComponent(url.pathname.split('/').pop()), store);
      if (request.method === 'GET' && url.pathname === '/healthz') return json(response, 200, { ok: true });
      if (request.method === 'GET') return staticFile(response, url.pathname === '/' ? '/index.html' : url.pathname);
      return json(response, 405, { error: 'Method not allowed' });
    } catch (error) {
      return json(response, 500, { error: error.message });
    }
  });
}

async function handleSend(request, response, store) {
  const body = await readBody(request);
  const payload = JSON.parse(body || '{}');
  validateSendPayload(payload);
  const job = await store.create(payload);
  setImmediate(() => processJob(store, job).then(() => cleanupArtifacts(store)).catch(console.error));
  return json(response, 202, { id: job.id, status: job.status });
}

async function handleInboundEmail(request, response, url, store) {
  const expected = process.env.INBOUND_WEBHOOK_TOKEN;
  if (expected && url.searchParams.get('token') !== expected) return json(response, 401, { error: 'Invalid inbound token' });
  const kindleEmail = url.searchParams.get('kindleEmail');
  if (!kindleEmail) return json(response, 400, { error: 'kindleEmail query parameter is required' });
  validateKindleEmail(kindleEmail);
  const email = await readBody(request);
  const job = await store.create({ email, kindleEmail });
  setImmediate(() => processJob(store, job).catch(console.error));
  return json(response, 202, { id: job.id, status: job.status });
}

async function handleJob(response, id, store) {
  const job = await store.get(id);
  if (!job) return json(response, 404, { error: 'Job not found' });
  const { payload, ...safeJob } = job;
  return json(response, 200, safeJob);
}

function validateSendPayload(payload) {
  if (!payload || typeof payload !== 'object') throw new Error('JSON object body is required');
  validateKindleEmail(payload.kindleEmail);
  if (!payload.url && !payload.markdown && !payload.html && !payload.text && !payload.email) throw new Error('One content field is required');
  if (payload.url) new URL(payload.url);
}

function validateKindleEmail(email) {
  if (!/@(?:free\.)?kindle\.com$/i.test(String(email || ''))) throw new Error('kindleEmail must end with @kindle.com or @free.kindle.com');
}

async function staticFile(response, pathname) {
  const safe = normalize(pathname).replace(/^\.\.(\/|\\|$)/, '');
  const path = join(webRoot, safe);
  try {
    const content = await fs.readFile(path);
    response.writeHead(200, { 'content-type': contentType(path), 'cache-control': 'no-store' });
    response.end(content);
  } catch {
    json(response, 404, { error: 'Not found' });
  }
}

function json(response, status, value) {
  response.writeHead(status, { 'content-type': 'application/json' });
  response.end(JSON.stringify(value));
}

function readBody(request) {
  return new Promise((resolve, reject) => {
    let body = '';
    request.setEncoding('utf8');
    request.on('data', (chunk) => {
      body += chunk;
      if (body.length > 10_000_000) reject(new Error('Request body too large'));
    });
    request.on('end', () => resolve(body));
    request.on('error', reject);
  });
}

function contentType(path) {
  return {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.webmanifest': 'application/manifest+json',
    '.svg': 'image/svg+xml'
  }[extname(path)] || 'application/octet-stream';
}

if (import.meta.url === `file://${process.argv[1]}`) {
  createServer().listen(port, () => console.log(`Send All Kindle listening on http://localhost:${port}`));
}

import { cleanText, escapeHtml, normalizeDocument, sanitizeHtml } from '../core/document.js';

export async function fromUrl(url, fetchImpl = globalThis.fetch) {
  if (!fetchImpl) throw new Error('No fetch implementation available');
  const parsed = new URL(url);
  const response = await fetchImpl(parsed.toString(), { headers: { 'user-agent': 'send-all-kindle/0.1' } });
  if (!response.ok) throw new Error(`Failed to fetch URL: ${response.status}`);
  const html = await response.text();
  return fromHtml(html, { sourceUrl: parsed.toString() });
}

export function fromMarkdown(markdown, metadata = {}) {
  const title = metadata.title || firstMarkdownHeading(markdown) || 'Markdown document';
  const contentHtml = markdownToHtml(markdown);
  return normalizeDocument({ ...metadata, title, contentHtml });
}

export function fromText(text, metadata = {}) {
  const title = metadata.title || firstLine(text) || 'Text document';
  return normalizeDocument({ ...metadata, title, text });
}

export function fromHtml(html, metadata = {}) {
  const title = metadata.title || extractTitle(html) || 'Article';
  const author = metadata.author || extractMeta(html, 'author') || extractMeta(html, 'article:author');
  const publishedAt = metadata.publishedAt || extractMeta(html, 'article:published_time') || '';
  const article = extractReadableHtml(html);
  return normalizeDocument({ ...metadata, title, author, publishedAt, contentHtml: article });
}

export function fromEmail(rawEmail, metadata = {}) {
  const parsed = parseEmail(rawEmail);
  const title = metadata.title || parsed.subject || 'Forwarded email';
  const contentHtml = parsed.html || escapeHtml(parsed.text).replace(/\n{2,}/g, '</p><p>').replace(/\n/g, '<br>');
  return normalizeDocument({
    ...metadata,
    title,
    author: metadata.author || parsed.from,
    sourceUrl: metadata.sourceUrl || '',
    contentHtml,
    metadata: { ...metadata.metadata, messageId: parsed.messageId, from: parsed.from }
  });
}

export function markdownToHtml(markdown) {
  const lines = String(markdown || '').split(/\r?\n/);
  const html = [];
  let inList = false;
  for (const line of lines) {
    if (/^\s*[-*]\s+/.test(line)) {
      if (!inList) html.push('<ul>');
      inList = true;
      html.push(`<li>${inlineMarkdown(line.replace(/^\s*[-*]\s+/, ''))}</li>`);
      continue;
    }
    if (inList) {
      html.push('</ul>');
      inList = false;
    }
    if (/^#{1,6}\s+/.test(line)) {
      const depth = line.match(/^#+/)[0].length;
      html.push(`<h${depth}>${inlineMarkdown(line.replace(/^#{1,6}\s+/, ''))}</h${depth}>`);
    } else if (line.trim()) {
      html.push(`<p>${inlineMarkdown(line)}</p>`);
    }
  }
  if (inList) html.push('</ul>');
  return html.join('\n');
}

function inlineMarkdown(value) {
  return escapeHtml(value)
    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.*?)\*/g, '<em>$1</em>')
    .replace(/\[([^\]]+)\]\((https?:[^)]+)\)/g, '<a href="$2">$1</a>');
}

function extractReadableHtml(html) {
  const body = matchFirst(html, /<article[\s\S]*?<\/article>/i) || matchFirst(html, /<main[\s\S]*?<\/main>/i) || matchFirst(html, /<body[\s\S]*?<\/body>/i) || html;
  return sanitizeHtml(body)
    .replace(/<nav[\s\S]*?<\/nav>/gi, '')
    .replace(/<header[\s\S]*?<\/header>/gi, '')
    .replace(/<footer[\s\S]*?<\/footer>/gi, '')
    .replace(/<aside[\s\S]*?<\/aside>/gi, '');
}

function extractTitle(html) {
  return cleanText(matchFirst(html, /<title[^>]*>([\s\S]*?)<\/title>/i) || extractMeta(html, 'og:title') || '');
}

function extractMeta(html, name) {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return cleanText(
    matchFirst(html, new RegExp(`<meta[^>]+(?:name|property)=["']${escaped}["'][^>]+content=["']([^"']+)["'][^>]*>`, 'i')) ||
    matchFirst(html, new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+(?:name|property)=["']${escaped}["'][^>]*>`, 'i')) || ''
  );
}

function matchFirst(value, regex) {
  const match = String(value || '').match(regex);
  return match ? (match[1] || match[0]) : '';
}

function firstMarkdownHeading(markdown) {
  return cleanText(matchFirst(markdown, /^#\s+(.+)$/m));
}

function firstLine(text) {
  return cleanText(String(text || '').split(/\r?\n/).find(Boolean) || '').slice(0, 80);
}

export function parseEmail(rawEmail) {
  const raw = String(rawEmail || '');
  const [rawHeaders, ...bodyParts] = raw.split(/\r?\n\r?\n/);
  const body = bodyParts.join('\n\n');
  const headers = parseHeaders(rawHeaders);
  const contentType = headers['content-type'] || '';
  const subject = decodeMimeHeader(headers.subject || '');
  const from = decodeMimeHeader(headers.from || '');
  const messageId = headers['message-id'] || '';

  if (/multipart\//i.test(contentType)) {
    const boundary = (contentType.match(/boundary="?([^";]+)"?/i) || [])[1];
    if (boundary) {
      const parts = body.split(`--${boundary}`).map((part) => part.trim()).filter((part) => part && part !== '--');
      let html = '';
      let text = '';
      for (const part of parts) {
        const [partHeadersRaw, ...partBodyParts] = part.split(/\r?\n\r?\n/);
        const partHeaders = parseHeaders(partHeadersRaw);
        const partBody = decodeTransfer(partBodyParts.join('\n\n'), partHeaders['content-transfer-encoding']);
        if (/text\/html/i.test(partHeaders['content-type'] || '')) html ||= partBody;
        if (/text\/plain/i.test(partHeaders['content-type'] || '')) text ||= partBody;
      }
      return { subject, from, messageId, html, text };
    }
  }

  const decodedBody = decodeTransfer(body, headers['content-transfer-encoding']);
  return /text\/html/i.test(contentType)
    ? { subject, from, messageId, html: decodedBody, text: '' }
    : { subject, from, messageId, html: '', text: decodedBody };
}

function parseHeaders(rawHeaders) {
  const unfolded = String(rawHeaders || '').replace(/\r?\n[\t ]+/g, ' ');
  return Object.fromEntries(unfolded.split(/\r?\n/).map((line) => {
    const index = line.indexOf(':');
    return index === -1 ? ['', ''] : [line.slice(0, index).toLowerCase(), line.slice(index + 1).trim()];
  }).filter(([key]) => key));
}

function decodeTransfer(value, encoding = '') {
  if (/base64/i.test(encoding)) return Buffer.from(value.replace(/\s/g, ''), 'base64').toString('utf8');
  if (/quoted-printable/i.test(encoding)) return value.replace(/=\r?\n/g, '').replace(/=([0-9A-F]{2})/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
  return value;
}

function decodeMimeHeader(value) {
  return String(value || '').replace(/=\?utf-8\?b\?([^?]+)\?=/gi, (_, data) => Buffer.from(data, 'base64').toString('utf8'));
}

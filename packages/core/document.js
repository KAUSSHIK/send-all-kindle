export function normalizeDocument(input) {
  const now = new Date().toISOString();
  const title = cleanText(input.title || 'Untitled document') || 'Untitled document';
  const contentHtml = input.contentHtml || escapeHtml(input.text || '').replace(/\n{2,}/g, '</p><p>').replace(/\n/g, '<br>');

  return {
    id: input.id || `doc_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`,
    title,
    author: cleanText(input.author || ''),
    sourceUrl: input.sourceUrl || '',
    publishedAt: input.publishedAt || '',
    createdAt: input.createdAt || now,
    contentHtml: sanitizeHtml(contentHtml),
    assets: Array.isArray(input.assets) ? input.assets : [],
    metadata: input.metadata && typeof input.metadata === 'object' ? input.metadata : {}
  };
}

export function cleanText(value) {
  return String(value || '').replace(/\s+/g, ' ').trim();
}

export function escapeHtml(value) {
  return String(value || '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function sanitizeHtml(html) {
  return String(html || '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(['"]).*?\1/gi, '')
    .replace(/javascript:/gi, '')
    .trim();
}

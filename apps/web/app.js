const form = document.querySelector('#send-form');
const statusBox = document.querySelector('#status');
const params = new URLSearchParams(location.search);

if (params.get('url') || params.get('text') || params.get('title')) {
  form.elements.url.value = params.get('url') || '';
  form.elements.body.value = params.get('text') || '';
  form.elements.title.value = params.get('title') || '';
}

if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(console.warn);

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  show('Creating job…');
  const data = new FormData(form);
  const payload = { kindleEmail: data.get('kindleEmail'), title: data.get('title') || undefined };
  if (data.get('url')) payload.url = data.get('url');
  else if (data.get('body')) payload[data.get('bodyType')] = data.get('body');

  const response = await fetch('/api/send', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload)
  });
  const result = await response.json();
  if (!response.ok) return show(`Error: ${result.error}`);
  show(`Queued ${result.id}. Waiting for delivery…`);
  poll(result.id);
});

async function poll(id) {
  const response = await fetch(`/api/jobs/${encodeURIComponent(id)}`);
  const job = await response.json();
  if (!response.ok) return show(`Error: ${job.error}`);
  const lines = [`Status: ${job.status}`];
  if (job.document?.title) lines.push(`Title: ${job.document.title}`);
  if (job.delivery?.transport === 'outbox') lines.push(`Local outbox: ${job.delivery.path}`);
  if (job.error) lines.push(`Error: ${job.error}`);
  show(lines.join('\n'));
  if (['queued', 'processing', 'retrying'].includes(job.status)) setTimeout(() => poll(id), 1500);
}

function show(message) {
  statusBox.hidden = false;
  statusBox.textContent = message;
}

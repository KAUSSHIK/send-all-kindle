chrome.action.onClicked.addListener(async (tab) => {
  const options = await chrome.storage.sync.get({ apiBase: 'http://localhost:8787', kindleEmail: '' });
  if (!options.kindleEmail) {
    chrome.runtime.openOptionsPage();
    return;
  }
  const payload = { url: tab.url, title: tab.title, kindleEmail: options.kindleEmail };
  const response = await fetch(`${options.apiBase.replace(/\/$/, '')}/api/send`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload)
  });
  const result = await response.json();
  const message = response.ok ? `Queued ${result.id}` : `Send failed: ${result.error}`;
  await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    func: (text) => alert(text),
    args: [message]
  });
});

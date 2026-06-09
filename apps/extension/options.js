const apiBase = document.querySelector('#apiBase');
const kindleEmail = document.querySelector('#kindleEmail');
const status = document.querySelector('#status');

chrome.storage.sync.get({ apiBase: 'http://localhost:8787', kindleEmail: '' }, (items) => {
  apiBase.value = items.apiBase;
  kindleEmail.value = items.kindleEmail;
});

document.querySelector('#save').addEventListener('click', () => {
  chrome.storage.sync.set({ apiBase: apiBase.value, kindleEmail: kindleEmail.value }, () => {
    status.textContent = 'Saved. Make sure this server sender is approved in Amazon Kindle settings.';
  });
});

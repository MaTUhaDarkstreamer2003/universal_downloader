const statusEl = document.getElementById('status');
const toggleButton = document.getElementById('toggle');
const exportButton = document.getElementById('export');
const clearButton = document.getElementById('clear');

async function send(type, extra = {}) {
  return chrome.runtime.sendMessage({ type, ...extra });
}

async function refresh() {
  const state = await send('UD_X_GET_STATE');
  statusEl.textContent = (state.enabled ? 'Сбор включён' : 'Сбор выключен') + ' · записей: ' + state.count;
  toggleButton.textContent = state.enabled ? 'Выключить сбор' : 'Включить сбор';
  exportButton.disabled = state.count === 0;
  clearButton.disabled = state.count === 0;
}

toggleButton.addEventListener('click', async () => {
  const state = await send('UD_X_GET_STATE');
  await send('UD_X_SET_ENABLED', { enabled: !state.enabled });
  await refresh();
});

exportButton.addEventListener('click', async () => {
  const result = await send('UD_X_GET_RECORDS');
  const payload = {
    tool: 'X Response Collector',
    version: '0.1.0',
    exportedAt: new Date().toISOString(),
    note: 'Request headers, cookies and request bodies are intentionally not collected.',
    records: result.records || []
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const filename = 'x-response-capture-' + new Date().toISOString().replace(/[:.]/g, '-') + '.json';
  await chrome.downloads.download({ url, filename, saveAs: true });
  setTimeout(() => URL.revokeObjectURL(url), 30000);
});

clearButton.addEventListener('click', async () => {
  if (!confirm('Удалить все собранные ответы?')) return;
  await send('UD_X_CLEAR');
  await refresh();
});

refresh().catch(error => { statusEl.textContent = 'Ошибка: ' + error.message; });
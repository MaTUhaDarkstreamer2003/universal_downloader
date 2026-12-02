const statusEl = document.getElementById('status');
const diagnosticsEl = document.getElementById('diagnostics');
const hintEl = document.getElementById('hint');
const toggleButton = document.getElementById('toggle');
const exportButton = document.getElementById('export');
const clearButton = document.getElementById('clear');

async function send(type, extra) {
  return chrome.runtime.sendMessage(Object.assign({ type: type }, extra || {}));
}

function diagnosticLine(d) {
  if (!d || !d.ready) return 'MAIN world: не подтвердил загрузку скрипта';
  const hooks = (d.fetchHook ? 'fetch ✓' : 'fetch ✗') + ' · ' + (d.xhrHook ? 'XHR ✓' : 'XHR ✗');
  return 'MAIN world: готов · ' + hooks +
    ' · запросов X: ' + (d.requestsSeen || 0) +
    ' · ответов: ' + (d.responsesSeen || 0) +
    ' · ошибок чтения: ' + (d.readErrors || 0);
}

async function refresh() {
  const state = await send('UD_X_GET_STATE_V3');
  statusEl.textContent = (state.enabled ? 'Сбор включён' : 'Сбор выключен') +
    ' · всего: ' + state.count +
    ' · тела: ' + state.bodyCount +
    ' · метаданные: ' + state.metadataCount +
    ' · пустые: ' + state.emptyCount +
    ' · ошибки: ' + state.errorCount;
  diagnosticsEl.textContent = diagnosticLine(state.diagnostics) +
    (state.diagnostics && state.diagnostics.lastUrl ? '\nПоследний endpoint: ' + state.diagnostics.lastUrl : '');
  toggleButton.textContent = state.enabled ? 'Выключить сбор' : 'Включить сбор';
  exportButton.disabled = state.count === 0;
  clearButton.disabled = state.count === 0;
}

toggleButton.addEventListener('click', async () => {
  const state = await send('UD_X_GET_STATE_V3');
  await send('UD_X_SET_ENABLED_V3', { enabled: !state.enabled });
  hintEl.textContent = !state.enabled
    ? 'Сбор включён. Обнови вкладку X сочетанием Ctrl+R, затем повтори один сценарий.'
    : 'Сбор выключен. Экспортируй записи для анализа.';
  await refresh();
});

exportButton.addEventListener('click', async () => {
  const result = await send('UD_X_GET_RECORDS_V3');
  const state = await send('UD_X_GET_STATE_V3');
  const payload = {
    tool: 'X Response Collector',
    version: '0.3.0',
    exportedAt: new Date().toISOString(),
    diagnostics: state.diagnostics,
    note: 'Cookies, authorization headers and outgoing request bodies are intentionally not collected.',
    records: result.records || []
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const filename = 'x-response-capture-v0.3-' + new Date().toISOString().replace(/[:.]/g, '-') + '.json';
  try {
    await chrome.downloads.download({ url: url, filename: filename, saveAs: true });
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }
});

clearButton.addEventListener('click', async () => {
  if (!confirm('Удалить все собранные ответы и диагностические счётчики?')) return;
  await send('UD_X_CLEAR_V3');
  hintEl.textContent = 'Записи очищены. Перезагрузи X для нового чистого теста.';
  await refresh();
});

refresh().catch(error => { statusEl.textContent = 'Ошибка: ' + error.message; });
setInterval(() => refresh().catch(() => {}), 1000);
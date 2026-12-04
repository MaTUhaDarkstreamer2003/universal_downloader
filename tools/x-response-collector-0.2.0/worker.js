const MAX_RECORDS = 12;
const MAX_BODY_CHARS = 1800000;
const MAX_TOTAL_CHARS = 6800000;

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type === 'UD_X_CAPTURE_RECORD_V2') {
    saveRecord(message.record).then(() => sendResponse({ ok: true })).catch(error => sendResponse({ ok: false, error: String(error) }));
    return true;
  }
  if (message?.type === 'UD_X_GET_STATE') {
    chrome.storage.local.get({ captureEnabled: false, records: [] }).then(data => {
      const records = Array.isArray(data.records) ? data.records : [];
      sendResponse({
        enabled: data.captureEnabled === true,
        count: records.length,
        emptyCount: records.filter(record => record.bodyReadEmpty).length,
        errorCount: records.filter(record => record.bodyReadError).length
      });
    });
    return true;
  }
  if (message?.type === 'UD_X_GET_RECORDS') {
    chrome.storage.local.get({ records: [] }).then(data => sendResponse({ records: Array.isArray(data.records) ? data.records : [] }));
    return true;
  }
  if (message?.type === 'UD_X_SET_ENABLED') {
    chrome.storage.local.set({ captureEnabled: message.enabled === true }).then(() => sendResponse({ ok: true }));
    return true;
  }
  if (message?.type === 'UD_X_CLEAR') {
    chrome.storage.local.set({ records: [] }).then(() => sendResponse({ ok: true }));
    return true;
  }
});

async function saveRecord(record) {
  if (!record || typeof record.url !== 'string' || typeof record.body !== 'string') return;
  const data = await chrome.storage.local.get({ captureEnabled: false, records: [] });
  if (!data.captureEnabled) return;

  const clean = {
    timestamp: Number(record.timestamp) || Date.now(),
    url: record.url.slice(0, 3000),
    method: String(record.method || 'GET').slice(0, 12),
    status: Number(record.status) || 0,
    contentType: String(record.contentType || '').slice(0, 200),
    transport: String(record.transport || 'unknown').slice(0, 12),
    responseType: String(record.responseType || '').slice(0, 24),
    body: record.body.slice(0, MAX_BODY_CHARS),
    bodyTruncated: record.bodyTruncated === true || record.body.length > MAX_BODY_CHARS,
    originalBodyLength: Number(record.originalBodyLength) || record.body.length,
    bodyReadEmpty: record.bodyReadEmpty === true || record.body.length === 0,
    bodyReadError: record.bodyReadError ? String(record.bodyReadError).slice(0, 500) : undefined
  };

  const records = [clean, ...(Array.isArray(data.records) ? data.records : [])].slice(0, MAX_RECORDS);
  const estimateSize = list => list.reduce((sum, item) => sum + item.body.length + item.url.length + 700, 0);
  while (estimateSize(records) > MAX_TOTAL_CHARS && records.length > 1) records.pop();
  await chrome.storage.local.set({ records });
}
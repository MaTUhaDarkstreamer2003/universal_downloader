const MAX_RECORDS = 8;
const MAX_TOTAL_CHARS = 7200000;

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type === 'UD_X_CAPTURE_RECORD') {
    saveRecord(message.record).then(() => sendResponse({ ok: true })).catch(error => sendResponse({ ok: false, error: String(error) }));
    return true;
  }
  if (message?.type === 'UD_X_GET_STATE') {
    chrome.storage.local.get({ captureEnabled: false, records: [] }).then(data => {
      sendResponse({ enabled: data.captureEnabled === true, count: data.records.length });
    });
    return true;
  }
  if (message?.type === 'UD_X_GET_RECORDS') {
    chrome.storage.local.get({ records: [] }).then(data => sendResponse({ records: data.records }));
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
    contentType: String(record.contentType || '').slice(0, 160),
    body: record.body.slice(0, 900000),
    bodyTruncated: record.bodyTruncated === true,
    originalBodyLength: Number(record.originalBodyLength) || record.body.length,
    skipped: record.skipped || undefined
  };

  const records = [clean, ...data.records].slice(0, MAX_RECORDS);
  while (records.reduce((sum, item) => sum + item.body.length + item.url.length + 500, 0) > MAX_TOTAL_CHARS) {
    if (records.length <= 1) break;
    records.pop();
  }
  await chrome.storage.local.set({ records });
}
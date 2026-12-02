const MAX_RECORDS = 16;
const MAX_BODY_CHARS = 1800000;
const MAX_TOTAL_CHARS = 9000000;

const EMPTY_DIAGNOSTICS = {
  ready: false,
  enabled: false,
  fetchHook: false,
  xhrHook: false,
  requestsSeen: 0,
  responsesSeen: 0,
  readErrors: 0,
  lastUrl: '',
  lastEventAt: 0
};

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message && message.type === 'UD_X_CAPTURE_STATUS_V3') {
    saveDiagnostics(message.status).then(() => sendResponse({ ok: true })).catch(error => sendResponse({ ok: false, error: String(error) }));
    return true;
  }
  if (message && message.type === 'UD_X_CAPTURE_RECORD_V3') {
    saveRecord(message.record).then(() => sendResponse({ ok: true })).catch(error => sendResponse({ ok: false, error: String(error) }));
    return true;
  }
  if (message && message.type === 'UD_X_GET_STATE_V3') {
    chrome.storage.local.get({
      captureEnabledV3: false,
      recordsV3: [],
      diagnosticsV3: EMPTY_DIAGNOSTICS
    }).then(data => {
      const records = Array.isArray(data.recordsV3) ? data.recordsV3 : [];
      sendResponse({
        enabled: data.captureEnabledV3 === true,
        count: records.length,
        bodyCount: records.filter(item => item.body.length > 0).length,
        metadataCount: records.filter(item => item.body.length === 0 && !item.bodyReadError).length,
        emptyCount: records.filter(item => item.bodyReadEmpty).length,
        errorCount: records.filter(item => item.bodyReadError).length,
        diagnostics: data.diagnosticsV3 || EMPTY_DIAGNOSTICS
      });
    });
    return true;
  }
  if (message && message.type === 'UD_X_GET_RECORDS_V3') {
    chrome.storage.local.get({ recordsV3: [] }).then(data => {
      sendResponse({ records: Array.isArray(data.recordsV3) ? data.recordsV3 : [] });
    });
    return true;
  }
  if (message && message.type === 'UD_X_SET_ENABLED_V3') {
    chrome.storage.local.set({ captureEnabledV3: message.enabled === true }).then(() => sendResponse({ ok: true }));
    return true;
  }
  if (message && message.type === 'UD_X_CLEAR_V3') {
    chrome.storage.local.set({ recordsV3: [], diagnosticsV3: EMPTY_DIAGNOSTICS }).then(() => sendResponse({ ok: true }));
    return true;
  }
});

async function saveDiagnostics(input) {
  if (!input || typeof input !== 'object') return;
  const clean = {
    ready: input.ready === true,
    enabled: input.enabled === true,
    fetchHook: input.fetchHook === true,
    xhrHook: input.xhrHook === true,
    requestsSeen: Math.max(0, Number(input.requestsSeen) || 0),
    responsesSeen: Math.max(0, Number(input.responsesSeen) || 0),
    readErrors: Math.max(0, Number(input.readErrors) || 0),
    lastUrl: String(input.lastUrl || '').slice(0, 1000),
    lastEventAt: Number(input.lastEventAt) || Date.now()
  };
  await chrome.storage.local.set({ diagnosticsV3: clean });
}

async function saveRecord(input) {
  if (!input || typeof input.url !== 'string' || typeof input.body !== 'string') return;
  const state = await chrome.storage.local.get({ captureEnabledV3: false, recordsV3: [] });
  if (!state.captureEnabledV3) return;

  const clean = {
    timestamp: Number(input.timestamp) || Date.now(),
    url: input.url.slice(0, 3000),
    method: String(input.method || 'GET').slice(0, 12),
    status: Number(input.status) || 0,
    contentType: String(input.contentType || '').slice(0, 200),
    transport: String(input.transport || 'unknown').slice(0, 12),
    responseType: String(input.responseType || '').slice(0, 24),
    body: input.body.slice(0, MAX_BODY_CHARS),
    bodyTruncated: input.bodyTruncated === true || input.body.length > MAX_BODY_CHARS,
    originalBodyLength: Number(input.originalBodyLength) || input.body.length,
    bodyReadEmpty: input.bodyReadEmpty === true || input.body.length === 0,
    bodyReadError: input.bodyReadError ? String(input.bodyReadError).slice(0, 500) : undefined
  };

  const records = [clean, ...(Array.isArray(state.recordsV3) ? state.recordsV3 : [])].slice(0, MAX_RECORDS);
  const estimateSize = list => list.reduce((sum, item) => sum + item.body.length + item.url.length + 700, 0);
  while (estimateSize(records) > MAX_TOTAL_CHARS && records.length > 1) records.pop();
  await chrome.storage.local.set({ recordsV3: records });
}
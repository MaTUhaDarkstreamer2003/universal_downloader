importScripts('shared/media.js');

console.log('[Universal] Background service worker loaded v0.31.0 PRO');

// --- 1. KEEP-ALIVE MECHANISM ---
// Предотвращает убийство Service Worker'а браузером каждые 5 минут во время долгих загрузок
chrome.runtime.onConnect.addListener((port) => {
  if (port.name === 'keepAlive') {
    port.onMessage.addListener((msg) => {
      if (msg.ping) port.postMessage({ pong: true });
    });
    port.onDisconnect.addListener(() => {
      console.log('[Universal] Keep-alive port disconnected. Waiting for popup to reconnect...');
    });
  }
});

async function ensureCdnRules() {
  try {
    if (!chrome.declarativeNetRequest) return;
    await chrome.declarativeNetRequest.updateEnabledRulesets({
      enableRulesetIds: ['cdn_rules']
    });
  } catch (error) {
    console.warn('[Universal] Could not enable CDN ruleset:', error);
  }
}

chrome.runtime.onInstalled.addListener(ensureCdnRules);
chrome.runtime.onStartup.addListener(ensureCdnRules);
ensureCdnRules();

chrome.runtime.onInstalled.addListener(() => {
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(console.error);
});
chrome.runtime.onStartup.addListener(() => {
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(console.error);
});

chrome.action.onClicked.addListener(async (tab) => {
  try { await chrome.sidePanel.open({ windowId: tab.windowId }); } 
  catch (error) { console.error('[Universal] Could not open side panel:', error); }
});

// --- 2. INDEXEDDB WITH COLD CACHE RECOVERY ---
const HISTORY_DB_NAME = 'pbdHistory';
const HISTORY_DB_VERSION = 1;
const HISTORY_STORE = 'media';
let historyDbPromise = null;

function openHistoryDb() {
  if (historyDbPromise) return historyDbPromise;
  historyDbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(HISTORY_DB_NAME, HISTORY_DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(HISTORY_STORE)) {
        const store = db.createObjectStore(HISTORY_STORE, { keyPath: 'key' });
        store.createIndex('status', 'status', { unique: false });
        store.createIndex('updatedAt', 'updatedAt', { unique: false });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('IndexedDB Error.'));
  });
  return historyDbPromise;
}

function canonicalHistoryKey(url, type = 'image', variant = 'original') {
  if (typeof url !== 'string') return null;
  try {
    const parsed = new URL(url);
    parsed.hash = ''; parsed.search = '';
    return `${type}|${variant}|${parsed.href}`;
  } catch { return `${type}|${variant}|${url}`; }
}

async function getHistoryRecords() {
  const db = await openHistoryDb();
  const records = await new Promise((resolve, reject) => {
    const tx = db.transaction(HISTORY_STORE, 'readonly');
    const request = tx.objectStore(HISTORY_STORE).getAll();
    request.onsuccess = () => resolve(request.result || []);
    request.onerror = () => reject(request.error);
  });
  return records;
}

async function putHistoryRecords(records) {
  if (!records.length) return;
  const db = await openHistoryDb();
  await new Promise((resolve, reject) => {
    const tx = db.transaction(HISTORY_STORE, 'readwrite');
    const store = tx.objectStore(HISTORY_STORE);
    for (const record of records) store.put(record);
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

async function markHistoryAttempt(media) {
  media = globalThis.UDMedia.normalizeItem(media) || media;
  const key = canonicalHistoryKey(media?.url, media?.type, media?.variant);
  if (!key) throw new Error('Некорректный URL медиа.');
  const db = await openHistoryDb();
  const previous = await new Promise((resolve, reject) => {
    const tx = db.transaction(HISTORY_STORE, 'readonly');
    const request = tx.objectStore(HISTORY_STORE).get(key);
    request.onsuccess = () => resolve(request.result || null);
    request.onerror = () => reject(request.error);
  });
  const now = Date.now();
  await putHistoryRecords([{
    ...(previous || {}),
    key, url: media.url, type: media.type || 'image', variant: media.variant || 'original',
    pinId: media.pinId || null, pinUrl: media.pinUrl || null,
    sourceSite: media.sourceSite || previous?.sourceSite || null,
    title: media.title || previous?.title || null,
    status: 'pending', attempts: Number(previous?.attempts || 0) + 1,
    lastAttemptAt: now, updatedAt: now, lastError: null
  }]);
}

async function markHistoryResult(media, success, extra = {}) {
  media = globalThis.UDMedia.normalizeItem(media) || media;
  const key = canonicalHistoryKey(media?.url, media?.type, media?.variant);
  if (!key) return;
  const db = await openHistoryDb();
  const previous = await new Promise((resolve, reject) => {
    const tx = db.transaction(HISTORY_STORE, 'readonly');
    const request = tx.objectStore(HISTORY_STORE).get(key);
    request.onsuccess = () => resolve(request.result || null);
    request.onerror = () => reject(request.error);
  });
  const now = Date.now();
  const record = {
    ...(previous || {}),
    key, url: media.url, type: media.type || 'image', variant: media.variant || 'original',
    pinId: media.pinId || previous?.pinId || null, pinUrl: media.pinUrl || previous?.pinUrl || null,
    sourceSite: media.sourceSite || previous?.sourceSite || null,
    title: media.title || previous?.title || null,
    status: success ? 'success' : 'failed', attempts: Number(previous?.attempts || 1),
    updatedAt: now, lastAttemptAt: previous?.lastAttemptAt || now,
    lastError: success ? null : String(extra.error || 'Неизвестная ошибка'),
    downloadedAt: success ? now : (previous?.downloadedAt || null),
    filename: extra.filename || previous?.filename || null
  };
  await putHistoryRecords([record]);
}

async function clearHistoryRecords(message) {
  const db = await openHistoryDb();
  if (message.all) {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(HISTORY_STORE, 'readwrite');
      const request = tx.objectStore(HISTORY_STORE).clear();
      request.onsuccess = () => resolve(request.result || 0);
      request.onerror = () => reject(request.error);
    });
  }
  const pinIds = new Set((Array.isArray(message.pinIds) ? message.pinIds : []).filter(Boolean).map(String));
  if (!pinIds.size) return 0;
  return await new Promise((resolve, reject) => {
    const tx = db.transaction(HISTORY_STORE, 'readwrite');
    const store = tx.objectStore(HISTORY_STORE);
    const request = store.openCursor();
    let deleted = 0;
    request.onsuccess = () => {
      const cursor = request.result;
      if (!cursor) return;
      if (pinIds.has(String(cursor.value?.pinId || ''))) { cursor.delete(); deleted++; }
      cursor.continue();
    };
    tx.oncomplete = () => resolve(deleted);
    tx.onerror = () => reject(tx.error);
  });
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'download') {
    chrome.downloads.download({ url: message.url, filename: message.filename, saveAs: false, conflictAction: 'uniquify' }, (id) => {
      if (chrome.runtime.lastError) sendResponse({ success: false, error: chrome.runtime.lastError.message });
      else sendResponse({ success: true, downloadId: id });
    });
    return true;
  }
  if (message.action === 'getHistory') {
    getHistoryRecords().then(records => sendResponse({ success: true, records })).catch(error => sendResponse({ success: false, error: String(error), records: [] }));
    return true;
  }
  if (message.action === 'clearHistory') {
    clearHistoryRecords(message).then(deleted => sendResponse({ success: true, deleted })).catch(error => sendResponse({ success: false, error: String(error) }));
    return true;
  }
  if (message.action === 'markHistoryAttempt') {
    markHistoryAttempt(message.media).then(() => sendResponse({ success: true })).catch(error => sendResponse({ success: false, error: String(error) }));
    return true;
  }
  if (message.action === 'markHistoryResult') {
    markHistoryResult(message.media, Boolean(message.success), message).then(() => sendResponse({ success: true })).catch(error => sendResponse({ success: false, error: String(error) }));
    return true;
  }
});

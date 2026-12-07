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
    status: previous?.status === 'success' ? 'success' : 'pending', attempts: Number(previous?.attempts || 0) + 1,
    lastAttemptAt: now, updatedAt: now, lastError: null
  }]);
}

async function markHistoryCancelled(media) {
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
  if (previous?.status === 'success') return;
  const now = Date.now();
  await putHistoryRecords([{
    ...(previous || {}),
    key, url: media.url, type: media.type || 'image', variant: media.variant || 'original',
    pinId: media.pinId || previous?.pinId || null, pinUrl: media.pinUrl || previous?.pinUrl || null,
    sourceSite: media.sourceSite || previous?.sourceSite || null,
    title: media.title || previous?.title || null,
    status: 'cancelled', attempts: Number(previous?.attempts || 1),
    updatedAt: now, lastAttemptAt: previous?.lastAttemptAt || now,
    lastError: null, downloadedAt: previous?.downloadedAt || null,
    filename: previous?.filename || null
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
    status: success || previous?.status === 'success' ? 'success' : 'failed', attempts: Number(previous?.attempts || 1),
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
      const store = tx.objectStore(HISTORY_STORE);
      let deleted = 0;
      const countRequest = store.count();
      countRequest.onsuccess = () => { deleted = Number(countRequest.result || 0); };
      store.clear();
      tx.oncomplete = () => resolve(deleted);
      tx.onerror = () => reject(tx.error || new Error('Не удалось очистить историю.'));
      tx.onabort = () => reject(tx.error || new Error('Очистка истории отменена.'));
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


const DOWNLOAD_QUEUE_KEY = 'udDownloadQueueV1';
let downloadQueueWrite = Promise.resolve();

async function readDownloadQueue() {
  const result = await chrome.storage.local.get({ [DOWNLOAD_QUEUE_KEY]: [] });
  return Array.isArray(result[DOWNLOAD_QUEUE_KEY]) ? result[DOWNLOAD_QUEUE_KEY] : [];
}

function writeDownloadQueue(items, notify = true) {
  downloadQueueWrite = downloadQueueWrite.catch(() => {}).then(() => chrome.storage.local.set({ [DOWNLOAD_QUEUE_KEY]: items }));
  return downloadQueueWrite.then(() => {
    if (notify) chrome.runtime.sendMessage({ action: 'downloadQueueChanged' }, () => void chrome.runtime.lastError);
  });
}

// Serialize queue read-modify-write operations, not only the final storage.set.
// Otherwise a progress update that read an old snapshot can overwrite a cancel.
let downloadQueueMutation = Promise.resolve();
function mutateDownloadQueue(mutator) {
  const operation = downloadQueueMutation.catch(() => {}).then(async () => {
    const current = await readDownloadQueue();
    const result = await mutator(current);
    if (result?.changed) await writeDownloadQueue(result.items || current, result.notify !== false);
    return result?.value;
  });
  downloadQueueMutation = operation.then(() => undefined, () => undefined);
  return operation;
}

function makeQueueId() {
  return globalThis.crypto?.randomUUID?.() || `ud-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function findBrowserDownload(downloadId) {
  return new Promise(resolve => {
    chrome.downloads.search({ id: downloadId }, items => {
      if (chrome.runtime.lastError) return resolve(null);
      resolve(items?.[0] || null);
    });
  });
}

const DOWNLOAD_QUEUE_STALE_AFTER_MS = 2 * 60 * 60 * 1000;

async function reconcileDownloadQueue() {
  const items = await readDownloadQueue();
  let changed = false;
  const now = Date.now();
  for (const task of items) {
    if (!['processing', 'paused'].includes(task.status)) continue;

    const lastActivityAt = Number(task.updatedAt || task.createdAt || 0);
    const isStale = lastActivityAt > 0 && now - lastActivityAt > DOWNLOAD_QUEUE_STALE_AFTER_MS;

    if (!Number.isInteger(task.downloadId)) {
      // Fetch/conversion can run before Chrome creates a download ID. Give it
      // a generous window, then release records abandoned by a closed panel.
      if (isStale) {
        task.status = 'failed';
        task.error = 'Processing was left unfinished for over 2 hours; no browser download was registered.';
        task.updatedAt = now;
        changed = true;
      }
      continue;
    }

    const download = await findBrowserDownload(task.downloadId);
    if (!download) {
      if (isStale) {
        task.status = 'failed';
        task.error = 'No active browser download was found after 2 hours; this task may have been interrupted.';
        task.updatedAt = now;
        changed = true;
      }
      continue;
    }
    task.canResume = Boolean(download.canResume);
    if (download.state === 'complete') {
      task.status = 'completed';
      task.progress = 100;
      task.error = null;
      task.updatedAt = now;
      changed = true;
    } else if (download.state === 'interrupted') {
      task.status = 'failed';
      task.error = download.error || 'Browser download interrupted';
      task.updatedAt = now;
      changed = true;
    } else if (download.state === 'in_progress') {
      const nextStatus = download.paused ? 'paused' : 'processing';
      if (task.status !== nextStatus) { task.status = nextStatus; changed = true; }
      const progress = download.totalBytes > 0 ? Math.max(0, Math.min(99, Math.round(download.bytesReceived / download.totalBytes * 100))) : task.progress;

      if (task.progress !== progress) {
        task.progress = progress;
        task.updatedAt = now;
        changed = true;
      }
    }
  }
  if (changed) await writeDownloadQueue(items);
  return items;
}

chrome.runtime.onStartup.addListener(() => {
  reconcileDownloadQueue().catch(error => console.warn('[Universal] Could not reconcile download queue on startup:', error));
});

chrome.downloads.onChanged.addListener(delta => {
  if (!Number.isInteger(delta.id)) return;
  (async () => {
    const items = await readDownloadQueue();
    const tasks = items.filter(item => item.downloadId === delta.id && ['processing', 'paused'].includes(item.status));
    if (!tasks.length) return;
    if (delta.state?.current === 'complete') {
      for (const task of tasks) { task.status = 'completed'; task.progress = 100; task.error = null; }
    } else if (delta.state?.current === 'interrupted') {
      const browserDownload = await findBrowserDownload(delta.id);
      for (const task of tasks) { task.status = 'failed'; task.error = delta.error?.current || 'Browser download interrupted'; task.canResume = Boolean(browserDownload?.canResume); }
    } else if (delta.paused) {
      for (const task of tasks) task.status = delta.paused.current ? 'paused' : 'processing';
    } else if (delta.bytesReceived || delta.totalBytes) {
      const received = delta.bytesReceived?.current;
      const total = delta.totalBytes?.current;
      if (Number.isFinite(received) && Number.isFinite(total) && total > 0) {
        for (const task of tasks) task.progress = Math.max(0, Math.min(99, Math.round(received / total * 100)));
      }
    } else {
      return;
    }
    for (const task of tasks) task.updatedAt = Date.now();
    await writeDownloadQueue(items);
  })().catch(error => console.warn('[Universal] Could not sync browser download state:', error));
});

async function addDownloadQueueItems(items) {
  const current = await readDownloadQueue();
  const added = [];
  const pendingUrls = new Set(current
    .filter(existing => ['queued', 'processing', 'paused'].includes(existing.status) && existing.url)
    .map(existing => normalizeQueueUrl(existing.url)).filter(Boolean));
  let duplicateCount = 0;
  for (const input of (Array.isArray(items) ? items : []).slice(0, 5000)) {
    if (!input || (input.url && (typeof input.url !== 'string' || !/^https?:\/\//i.test(input.url))) || (!input.url && !input.filename)) continue;
    const normalizedUrl = input.url ? normalizeQueueUrl(input.url) : '';
    if (normalizedUrl && pendingUrls.has(normalizedUrl)) { duplicateCount++; continue; }
    if (normalizedUrl) pendingUrls.add(normalizedUrl);
    const now = Date.now();
    const item = {
      id: makeQueueId(),
      url: input.url,
      filename: String(input.filename || 'download').slice(0, 500),
      title: String(input.title || '').slice(0, 500),
      type: ['image', 'video', 'gif', 'other'].includes(input.type) ? input.type : 'other',
      sourceSite: String(input.sourceSite || '').slice(0, 80),
      saveMode: input.saveMode === 'zip' ? 'zip' : 'folder',
      batchId: String(input.batchId || makeQueueId()).slice(0, 120),
      rootName: String(input.rootName || '').slice(0, 180),
      media: input.media && typeof input.media === 'object' ? input.media : null,
      settingsSnapshot: input.settingsSnapshot && typeof input.settingsSnapshot === 'object' ? input.settingsSnapshot : null,
      status: 'queued',
      progress: 0,
      downloadId: null,
      attempts: 0,
      error: null,
      createdAt: now,
      updatedAt: now
    };
    current.push(item);
    added.push(item);
  }
  await writeDownloadQueue(current);
  return { items: added, duplicateCount };
}

function normalizeQueueUrl(value) {
  try { const url = new URL(value); url.hash = ''; return url.href; } catch { return ''; }
}

async function updateDownloadQueueItem(id, patch) {
  return mutateDownloadQueue(current => {
    const index = current.findIndex(item => item.id === id);
    if (index < 0) return {value:null,changed:false};
    const allowed = ['status', 'progress', 'downloadId', 'attempts', 'error', 'filename', 'canResume'];
    let changed = false;
    for (const key of allowed) {
      if (!Object.prototype.hasOwnProperty.call(patch || {}, key)) continue;
      if (key === 'status' && (['completed', 'cancelled'].includes(current[index].status) || (current[index].status === 'paused' && patch.status === 'processing'))) continue;
      current[index][key] = patch[key]; changed = true;
    }
    if (changed) current[index].updatedAt = Date.now();
    const onlyProgress = Object.keys(patch || {}).length > 0 && Object.keys(patch || {}).every(key => key === 'progress');
    return {value:current[index],changed,notify:!onlyProgress};
  });
}

async function removeDownloadQueueItem(id) {
  const current = await readDownloadQueue();
  const next = current.filter(item => item.id !== id);
  await writeDownloadQueue(next);
  return current.length - next.length;
}

async function removeDownloadQueueItems(ids) {
  const idSet = new Set((Array.isArray(ids) ? ids : []).filter(id => typeof id === 'string').slice(0, 5000));
  if (!idSet.size) return 0;
  return mutateDownloadQueue(current => {
    const next = current.filter(item => !(idSet.has(item.id) && ['queued','completed','failed','cancelled'].includes(item.status)));
    return {value:current.length-next.length,changed:next.length!==current.length,items:next};
  });
}

async function cancelDownloadQueueItems(ids) {
  const idSet = new Set((Array.isArray(ids) ? ids : []).filter(id => typeof id === 'string').slice(0, 5000));
  if (!idSet.size) return {cancelled:0,errors:[]};
  const items = await readDownloadQueue();
  const downloadIds = new Set();
  const failedDownloadIds = new Set();
  const targets = items.filter(item => idSet.has(item.id) && ['queued','processing','paused'].includes(item.status));
  const errors = [];
  for (const item of targets) {
    if (!Number.isInteger(item.downloadId)) continue;
    if (downloadIds.has(item.downloadId)) continue;
    downloadIds.add(item.downloadId);
    try {
      const download = await findBrowserDownload(item.downloadId);
      if (download?.state === 'in_progress') await runDownloadApi('cancel', item.downloadId);
      else if (download?.state !== 'complete' && download?.state !== 'interrupted') {
        failedDownloadIds.add(item.downloadId);
        errors.push('Browser download ' + item.downloadId + ' is no longer available.');
      }
    } catch (error) {
      failedDownloadIds.add(item.downloadId);
      errors.push(String(error?.message || error));
    }
  }
  const cancelled = await mutateDownloadQueue(current => {
    let count = 0;
    for (const item of current) {
      if (!idSet.has(item.id) || !['queued','processing','paused'].includes(item.status)) continue;
      if (Number.isInteger(item.downloadId) && failedDownloadIds.has(item.downloadId)) continue;
      item.status = 'cancelled'; item.error = null; item.updatedAt = Date.now(); count++;
    }
    return {value:count,changed:count>0};
  });
  return {cancelled:cancelled||0,errors};
}

async function clearFinishedDownloadQueue() {
  const current = await readDownloadQueue();
  const next = current.filter(item => !['completed', 'failed', 'cancelled'].includes(item.status));
  await writeDownloadQueue(next);
  return current.length - next.length;
}

function runDownloadApi(method, downloadId) {
  return new Promise((resolve, reject) => {
    const api = chrome.downloads?.[method];
    if (typeof api !== 'function') return reject(new Error('Browser download action is unavailable.'));
    api.call(chrome.downloads, downloadId, () => {
      const error = chrome.runtime.lastError;
      if (error) reject(new Error(error.message));
      else resolve(true);
    });
  });
}

async function controlDownloadQueueItem(id, action) {
  const items = await readDownloadQueue();
  const task = items.find(item => item.id === id);
  if (!task) throw new Error('Queue task was not found.');

  if (!Number.isInteger(task.downloadId)) {
    if (action === 'pause' && ['queued', 'processing'].includes(task.status)) {
      // Pausing a batch must also hold items that have not started yet.
      task.status = 'paused';
    } else if (action === 'resume' && task.status === 'paused') {
      task.status = 'queued';
      task.error = null;
    } else if (action === 'retry' && task.status === 'failed') {
      task.status = 'queued';
      task.progress = 0;
      task.error = null;
      task.attempts = 0;
    } else if (action === 'cancel' && ['queued', 'processing', 'paused'].includes(task.status)) {
      task.status = 'cancelled';
      task.error = null;
    } else {
      throw new Error('This queue task cannot perform that action in its current state.');
    }
    task.updatedAt = Date.now();
    await writeDownloadQueue(items);
    return task;
  }

  const download = await findBrowserDownload(task.downloadId);
  if (!download) {
    if (action === 'retry') {
      task.status = 'queued'; task.downloadId = null; task.progress = 0; task.attempts = 0; task.error = null; task.updatedAt = Date.now();
      await writeDownloadQueue(items);
      return task;
    }
    throw new Error('The browser download no longer exists.');
  }

  if (action === 'pause') {
    if (download.state !== 'in_progress' || download.paused) throw new Error('This download cannot be paused.');
    await runDownloadApi('pause', task.downloadId);
    task.status = 'paused';
  } else if (action === 'retry') {
    const resumable = (download.state === 'in_progress' && download.paused) ||
      (download.state === 'interrupted' && download.canResume);
    if (resumable) {
      await runDownloadApi('resume', task.downloadId);
      task.status = 'processing';
    } else {
      task.status = 'queued';
      task.downloadId = null;
      task.progress = 0;
      task.attempts = 0;
    }
    task.error = null;
  } else if (action === 'resume') {
    const resumable = download.state === 'in_progress' && download.paused;
    if (!resumable) throw new Error('The browser cannot resume this download.');
    await runDownloadApi('resume', task.downloadId);
    task.status = 'processing';
    task.error = null;
  } else if (action === 'cancel') {
    if (download.state !== 'in_progress') throw new Error('This download is no longer active.');
    await runDownloadApi('cancel', task.downloadId);
    task.status = 'cancelled';
    task.error = null;
  } else {
    throw new Error('Unsupported download action.');
  }
  task.updatedAt = Date.now();
  await writeDownloadQueue(items);
  return task;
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
  if (message.action === 'markHistoryCancelled') {
    markHistoryCancelled(message.media).then(() => sendResponse({ success: true })).catch(error => sendResponse({ success: false, error: String(error) }));
    return true;
  }

  if (['pauseDownloadQueueItem', 'resumeDownloadQueueItem', 'retryDownloadQueueItem', 'cancelDownloadQueueItem'].includes(message.action)) {
    const action = {
      pauseDownloadQueueItem: 'pause',
      resumeDownloadQueueItem: 'resume',
      retryDownloadQueueItem: 'retry',
      cancelDownloadQueueItem: 'cancel'
    }[message.action];
    controlDownloadQueueItem(message.id, action)
      .then(item => sendResponse({ success: true, item }))
      .catch(error => sendResponse({ success: false, error: String(error?.message || error) }));
    return true;
  }
  if (message.action === 'getDownloadQueue') {
    reconcileDownloadQueue().then(items => sendResponse({ success: true, items })).catch(error => sendResponse({ success: false, error: String(error), items: [] }));
    return true;
  }
  if (message.action === 'addDownloadQueueItems') {
    addDownloadQueueItems(message.items).then(result => sendResponse({ success: true, items: result.items, duplicateCount: result.duplicateCount })).catch(error => sendResponse({ success: false, error: String(error), items: [], duplicateCount: 0 }));
    return true;
  }
  if (message.action === 'updateDownloadQueueItem') {
    updateDownloadQueueItem(message.id, message.patch).then(item => sendResponse({ success: Boolean(item), item })).catch(error => sendResponse({ success: false, error: String(error) }));
    return true;
  }
  if (message.action === 'removeDownloadQueueItem') {
    removeDownloadQueueItem(message.id).then(deleted => sendResponse({ success: true, deleted })).catch(error => sendResponse({ success: false, error: String(error) }));
    return true;
  }
  if (message.action === 'removeDownloadQueueItems') {
    removeDownloadQueueItems(message.ids).then(deleted => sendResponse({success:true,deleted})).catch(error => sendResponse({success:false,error:String(error)}));
    return true;
  }
  if (message.action === 'cancelDownloadQueueItems') {
    cancelDownloadQueueItems(message.ids).then(result => sendResponse({success:result.errors.length===0,...result})).catch(error => sendResponse({success:false,error:String(error),cancelled:0,errors:[String(error)]}));
    return true;
  }
  if (message.action === 'clearFinishedDownloadQueue') {
    clearFinishedDownloadQueue().then(deleted => sendResponse({ success: true, deleted })).catch(error => sendResponse({ success: false, error: String(error) }));
    return true;
  }
  if (message.action === 'releaseQueueRunner') {
    (async () => {
      const items = await readDownloadQueue();
      const ids = new Set(Array.isArray(message.ids) ? message.ids : []);
      let changed = 0;
      for (const item of items) {
        if (ids.has(item.id) && item.status === 'processing' && !Number.isInteger(item.downloadId)) {
          item.status = 'queued'; item.progress = 0; item.updatedAt = Date.now(); changed++;
        }
      }
      if (changed) await writeDownloadQueue(items);
      sendResponse({ success: true, changed });
    })().catch(error => sendResponse({ success: false, error: String(error) }));
    return true;
  }

});

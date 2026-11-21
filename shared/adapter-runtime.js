/*
 * Universal Downloader — site adapter runtime.
 * Each content script registers one adapter with named actions. The runtime
 * owns message dispatch, cancellation and the common scan response contract.
 */
(() => {
  'use strict';

  const adapters = new Map();
  let activeAdapter = null;
  let activeAction = null;

  function register(adapter) {
    if (!adapter || typeof adapter.id !== 'string' || !adapter.id.trim()) {
      throw new TypeError('Adapter registration requires a stable id.');
    }
    if (adapters.has(adapter.id)) {
      throw new Error(`Adapter already registered: ${adapter.id}`);
    }
    const actions = { ...(adapter.actions || {}) };
    if (typeof adapter.scan === 'function' && !actions.fetchBoardPins) {
      actions.fetchBoardPins = adapter.scan;
    }
    if (!Object.keys(actions).length) {
      throw new TypeError(`Adapter ${adapter.id} has no actions.`);
    }
    for (const [name, handler] of Object.entries(actions)) {
      if (typeof handler !== 'function') {
        throw new TypeError(`Adapter action ${name} must be a function.`);
      }
    }
    adapters.set(adapter.id, Object.freeze({
      id: adapter.id,
      actions: Object.freeze(actions),
      cancel: typeof adapter.cancel === 'function' ? adapter.cancel : null
    }));
  }

  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message?.action === 'cancelScan') {
      try { activeAdapter?.cancel?.(); }
      catch (error) { console.warn('[Universal] Adapter cancellation failed:', error); }
      sendResponse({ success: true });
      return;
    }

    const entry = [...adapters.values()].find(item => item.actions[message?.action]);
    if (!entry) return;

    if (activeAction) {
      sendResponse({
        success: false,
        error: `Adapter is already processing ${activeAction}.`
      });
      return;
    }

    const action = message.action;
    activeAdapter = entry;
    activeAction = action;

    Promise.resolve()
      .then(() => entry.actions[action](message, sender))
      .then(result => {
        if (action === 'fetchProfileBoards') {
          sendResponse({ success: true, ...(result || {}) });
          return;
        }

        const normalized = globalThis.UDMedia.normalizeResult(result, { sourceSite: entry.id });
        if (action === 'fetchSelectedBoards') {
          sendResponse({
            success: true,
            ...(result && typeof result === 'object' && !Array.isArray(result) ? result : {}),
            media: normalized.media,
            stats: normalized.stats
          });
          return;
        }

        sendResponse({
          success: true,
          data: normalized.media,
          stats: normalized.stats
        });
      })
      .catch(error => {
        sendResponse({
          success: false,
          error: error?.message || String(error)
        });
      })
      .finally(() => {
        activeAdapter = null;
        activeAction = null;
      });

    return true;
  });

  globalThis.UDAdapter = Object.freeze({ register });
})();

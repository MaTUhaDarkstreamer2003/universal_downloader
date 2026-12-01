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
  let activeController = null;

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
      const wasActive = Boolean(activeAction);
      try { activeController?.abort(); } catch {}
      try { activeAdapter?.cancel?.(); }
      catch (error) { console.warn('[Universal] Adapter cancellation failed:', error); }
      sendResponse({ success: true, cancelled: wasActive, action: activeAction });
      return;
    }

    const entry = [...adapters.values()].find(item => item.actions[message?.action]);
    if (!entry) {
      if (message?.action === 'fetchBoardPins') {
        sendResponse({
          success: false,
          errorCode: 'NO_ADAPTER',
          error: 'No registered site adapter handles fetchBoardPins.',
          errorInfo: {
            code: 'NO_ADAPTER',
            message: 'No registered site adapter handles fetchBoardPins.',
            registeredAdapters: [...adapters.keys()]
          }
        });
      }
      return; 
    }

    if (activeAction) {
      sendResponse({
        success: false,
        error: `Adapter is already processing ${activeAction}.`
      });
      return;
    }

    const action = message.action;
    const controller = new AbortController();
    activeAdapter = entry;
    activeAction = action;
    activeController = controller;

    const context = Object.freeze({
      signal: controller.signal,
      get isCancelled() { return controller.signal.aborted; },
      throwIfCancelled() {
        if (controller.signal.aborted) {
          const error = new Error('Operation cancelled.');
          error.name = 'PBD_CANCELLED';
          error.code = 'CANCELLED';
          throw error;
        }
      },
      reportProgress(progress) {
        if (!progress || typeof progress !== 'object') return;
        try {
          chrome.runtime.sendMessage({
            action: 'adapterProgress',
            adapterId: entry.id,
            task: action,
            progress
          }, () => void chrome.runtime.lastError);
        } catch {}
      }
    });

    Promise.resolve()
      .then(() => {
        // A cancel message can arrive before this microtask starts the handler.
        // Do not let adapter wrappers reset their local cancellation flags and
        // accidentally begin work after the user has already stopped it.
        if (controller.signal.aborted) {
          const error = new Error('Operation cancelled before start.');
          error.name = 'PBD_CANCELLED';
          error.code = 'CANCELLED';
          throw error;
        }
        return entry.actions[action](message, sender, context);
      })
      .then(result => {
        if (action === 'fetchProfileBoards') {
          sendResponse({ success: true, adapterId: entry.id, action, ...(result || {}) });
          return;
        }

        const normalized = globalThis.UDMedia.normalizeResult(result, { sourceSite: entry.id });
        if (action === 'fetchSelectedBoards') {
          sendResponse({
            success: true,
            adapterId: entry.id,
            action,
            ...(result && typeof result === 'object' && !Array.isArray(result) ? result : {}),
            media: normalized.media,
            stats: normalized.stats
          });
          return;
        }

        sendResponse({
          success: true,
          adapterId: entry.id,
          action,
          data: normalized.media,
          stats: normalized.stats
        });
      })
      .catch(error => {
        const cancelled = controller.signal.aborted ||
          error?.name === 'AbortError' || error?.name === 'PBD_CANCELLED' ||
          error?.code === 'CANCELLED';
        const messageText = error?.message || String(error);
        sendResponse({
          success: false,
          adapterId: entry.id,
          action,
          error: messageText,
          errorInfo: {
            code: error?.code || (cancelled ? 'CANCELLED' : 'ADAPTER_ERROR'),
            message: messageText,
            cancelled
          }
        });
      })
      .finally(() => {
        if (activeController === controller) {
          activeAdapter = null;
          activeAction = null;
          activeController = null;
        }
      });

    return true;
  });

  globalThis.UDAdapter = Object.freeze({ register });
})();

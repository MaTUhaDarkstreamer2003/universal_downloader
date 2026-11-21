/*
 * Universal Downloader — reusable asynchronous task queue.
 * This is the 0.31 queue foundation; download persistence and cross-tab
 * orchestration are layered on top in the Download Manager milestone.
 */
(() => {
  'use strict';

  function isRateLimitError(error) {
    const message = String(error?.message || error || '');
    return /(?:429|403|too many|rate.?limit)/i.test(message);
  }

  function run(items, maxConcurrency, worker, options = {}) {
    const list = Array.isArray(items) ? items : [];
    const maxLimit = Math.max(1, Math.floor(Number(maxConcurrency) || 1));
    if (typeof worker !== 'function') {
      return Promise.reject(new TypeError('Queue worker must be a function.'));
    }
    if (!list.length) return Promise.resolve();

    const shouldStop = typeof options.shouldStop === 'function'
      ? options.shouldStop
      : () => false;
    const onThrottle = typeof options.onThrottle === 'function'
      ? options.onThrottle
      : () => {};
    const onError = typeof options.onError === 'function'
      ? options.onError
      : () => {};

    let nextIndex = 0;
    let activeWorkers = 0;
    let currentLimit = maxLimit;

    return new Promise(resolve => {
      let settled = false;

      function finish() {
        if (settled) return;
        settled = true;
        resolve();
      }

      function pump() {
        if (settled) return;
        if (shouldStop()) return finish();

        while (activeWorkers < currentLimit && nextIndex < list.length && !shouldStop()) {
          const index = nextIndex++;
          activeWorkers++;

          Promise.resolve()
            .then(() => worker(list[index], index))
            .catch(error => {
              if (error?.name === 'PBD_CANCELLED') return;
              if (isRateLimitError(error)) {
                currentLimit = 1;
                try { onThrottle(error, currentLimit); } catch {}
              }
              try { onError(error, list[index], index); } catch {}
            })
            .finally(() => {
              activeWorkers--;
              // Gradually restore concurrency after the server stops throttling.
              if (currentLimit < maxLimit && Math.random() > 0.6) currentLimit++;
              pump();
            });
        }

        if (nextIndex >= list.length && activeWorkers === 0) finish();
        else if (shouldStop()) finish();
      }

      pump();
    });
  }

  globalThis.UDQueue = Object.freeze({ run });
})();

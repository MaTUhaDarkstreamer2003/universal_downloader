/*
 * Universal Downloader — reusable asynchronous task queue.
 * Stop prevents new work from starting and waits for active workers to settle.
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
    if (typeof worker !== 'function') return Promise.reject(new TypeError('Queue worker must be a function.'));
    if (!list.length) return Promise.resolve({ total: 0, started: 0, completed: 0, failed: 0, cancelled: 0, stopped: false });

    const shouldStop = typeof options.shouldStop === 'function' ? options.shouldStop : () => false;
    const onThrottle = typeof options.onThrottle === 'function' ? options.onThrottle : () => {};
    const onError = typeof options.onError === 'function' ? options.onError : () => {};
    let nextIndex = 0;
    let activeWorkers = 0;
    let currentLimit = maxLimit;
    let successfulSinceThrottle = 0;
    const summary = { total: list.length, started: 0, completed: 0, failed: 0, cancelled: 0, stopped: false };

    return new Promise(resolve => {
      let settled = false;
      function finishIfIdle() {
        if (settled || activeWorkers !== 0) return;
        const stopped = Boolean(shouldStop());
        if (stopped || nextIndex >= list.length) {
          summary.stopped = stopped && nextIndex < list.length;
          settled = true;
          resolve({ ...summary });
        }
      }
      function pump() {
        if (settled) return;
        if (shouldStop()) { finishIfIdle(); return; }
        while (activeWorkers < currentLimit && nextIndex < list.length && !shouldStop()) {
          const index = nextIndex++;
          const item = list[index];
          activeWorkers++;
          summary.started++;
          Promise.resolve()
            .then(() => worker(item, index))
            .then(() => {
              successfulSinceThrottle++;
              if (currentLimit < maxLimit && successfulSinceThrottle >= 5) {
                currentLimit++;
                successfulSinceThrottle = 0;
              }
            })
            .catch(error => {
              if (error?.name === 'PBD_CANCELLED' || error?.code === 'CANCELLED') {
                summary.cancelled++;
                return;
              }
              summary.failed++;
              if (isRateLimitError(error)) {
                const previousLimit = currentLimit;
                currentLimit = 1;
                successfulSinceThrottle = 0;
                if (previousLimit !== 1) { try { onThrottle(error, currentLimit); } catch {} }
              }
              try { onError(error, item, index); } catch {}
            })
            .finally(() => {
              activeWorkers--;
              summary.completed++;
              pump();
            });
        }
        finishIfIdle();
      }
      pump();
    });
  }

  globalThis.UDQueue = Object.freeze({ run });
})();

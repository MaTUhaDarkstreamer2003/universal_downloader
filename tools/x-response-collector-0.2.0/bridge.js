(() => {
  'use strict';
  const SOURCE = 'UD_X_RESPONSE_COLLECTOR_02';
  const CONTROL = 'UD_X_COLLECTOR_CONTROL';
  const MAX_BODY_CHARS = 1800000;

  function setPageEnabled(enabled) {
    window.postMessage({ source: CONTROL, version: 2, enabled: enabled === true }, location.origin);
  }

  chrome.storage.local.get({ captureEnabled: false }).then(data => setPageEnabled(data.captureEnabled));
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes.captureEnabled) {
      setPageEnabled(changes.captureEnabled.newValue === true);
    }
  });

  window.addEventListener('message', event => {
    if (event.source !== window || event.origin !== location.origin) return;
    const message = event.data;
    if (!message || message.source !== SOURCE || message.version !== 2 || !message.record) return;
    const record = message.record;
    if (typeof record.url !== 'string' || !/^https:\/\//i.test(record.url)) return;
    if (typeof record.body !== 'string' || record.body.length > MAX_BODY_CHARS) return;
    chrome.runtime.sendMessage({ type: 'UD_X_CAPTURE_RECORD_V2', record }).catch(() => {});
  });
})();
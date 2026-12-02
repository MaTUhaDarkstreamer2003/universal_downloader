(() => {
  'use strict';
  const SOURCE = 'UD_X_RESPONSE_COLLECTOR_03';
  const CONTROL = 'UD_X_COLLECTOR_CONTROL_03';
  const MAX_BODY_CHARS = 1800000;

  function setPageEnabled(enabled) {
    window.postMessage({
      source: CONTROL,
      version: 3,
      enabled: enabled === true
    }, location.origin);
  }

  chrome.storage.local.get({ captureEnabledV3: false }).then(data => {
    setPageEnabled(data.captureEnabledV3 === true);
  }).catch(() => setPageEnabled(false));

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes.captureEnabledV3) {
      setPageEnabled(changes.captureEnabledV3.newValue === true);
    }
  });

  window.addEventListener('message', event => {
    if (event.source !== window || event.origin !== location.origin) return;
    const message = event.data;
    if (!message || message.source !== SOURCE || message.version !== 3) return;

    if (message.kind === 'status' && message.payload && typeof message.payload === 'object') {
      chrome.runtime.sendMessage({
        type: 'UD_X_CAPTURE_STATUS_V3',
        status: message.payload
      }).catch(() => {});
      return;
    }

    if (message.kind !== 'record' || !message.payload) return;
    const record = message.payload;
    if (typeof record.url !== 'string' || !/^https:\/\//i.test(record.url)) return;
    if (typeof record.body !== 'string' || record.body.length > MAX_BODY_CHARS) return;
    chrome.runtime.sendMessage({
      type: 'UD_X_CAPTURE_RECORD_V3',
      record: record
    }).catch(() => {});
  });
})();
(() => {
  'use strict';
  if (window.__UD_X_RESPONSE_COLLECTOR__) return;
  window.__UD_X_RESPONSE_COLLECTOR__ = true;

  const SOURCE = 'UD_X_RESPONSE_COLLECTOR_01';
  const MAX_BODY_CHARS = 900000;
  let enabled = false;

  function relevant(rawUrl) {
    try {
      const url = new URL(rawUrl, location.href);
      const host = url.hostname.toLowerCase();
      const isXHost = host === 'x.com' || host.endsWith('.x.com') ||
        host === 'twitter.com' || host.endsWith('.twitter.com') ||
        host === 'api.x.com' || host === 'cdn.syndication.twimg.com';
      if (!isXHost) return false;
      return /\/graphql\/|tweet-result|\/i\/api\/.*(timeline|tweet|search|conversation)/i.test(url.pathname);
    } catch { return false; }
  }

  function publish(record) {
    if (!enabled) return;
    window.postMessage({
      source: SOURCE,
      version: 1,
      record
    }, location.origin);
  }

  function recordResponse(url, method, status, contentType, body) {
    if (!enabled || !relevant(url)) return;
    if (contentType && !/json|text\\/plain/i.test(contentType)) {
      publish({
        url: String(url),
        method: String(method || 'GET'),
        status: Number(status) || 0,
        contentType: String(contentType),
        body: '',
        skipped: 'non-json-content-type',
        timestamp: Date.now()
      });
      return;
    }
    const raw = typeof body === 'string' ? body : '';
    publish({
      url: String(url),
      method: String(method || 'GET'),
      status: Number(status) || 0,
      contentType: String(contentType || ''),
      body: raw.slice(0, MAX_BODY_CHARS),
      bodyTruncated: raw.length > MAX_BODY_CHARS,
      originalBodyLength: raw.length,
      timestamp: Date.now()
    });
  }

  window.addEventListener('message', event => {
    if (event.source !== window || event.origin !== location.origin) return;
    const data = event.data;
    if (data?.source === 'UD_X_COLLECTOR_CONTROL' && data.version === 1) {
      enabled = data.enabled === true;
    }
  });

  const originalFetch = window.fetch;
  if (typeof originalFetch === 'function') {
    window.fetch = function (...args) {
      const promise = originalFetch.apply(this, args);
      const rawUrl = args[0]?.url || args[0];
      if (relevant(rawUrl)) {
        promise.then(response => {
          if (!enabled) return;
          const contentType = response.headers?.get?.('content-type') || '';
          let url = response.url || String(rawUrl);
          let method = args[1]?.method || 'GET';
          try {
            response.clone().text().then(body => {
              recordResponse(url, method, response.status, contentType, body);
            }).catch(() => {});
          } catch {}
        }).catch(() => {});
      }
      return promise;
    };
  }

  const xhrOpen = XMLHttpRequest.prototype.open;
  const xhrSend = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.open = function (method, url, ...rest) {
    this.__udXCollector = { method: String(method || 'GET'), url: String(url || '') };
    return xhrOpen.call(this, method, url, ...rest);
  };
  XMLHttpRequest.prototype.send = function (...args) {
    const meta = this.__udXCollector;
    if (meta && relevant(meta.url)) {
      this.addEventListener('load', () => {
        if (!enabled) return;
        const contentType = this.getResponseHeader('content-type') || '';
        try {
          const body = this.responseType === 'json'
            ? JSON.stringify(this.response)
            : ((this.responseType === '' || this.responseType === 'text') ? this.responseText : '');
          recordResponse(this.responseURL || meta.url, meta.method, this.status, contentType, body);
        } catch {}
      }, { once: true });
    }
    return xhrSend.apply(this, args);
  };
})();
(() => {
  'use strict';
  if (window.__UD_X_RESPONSE_COLLECTOR_V2__) return;
  window.__UD_X_RESPONSE_COLLECTOR_V2__ = true;

  const SOURCE = 'UD_X_RESPONSE_COLLECTOR_02';
  const CONTROL = 'UD_X_COLLECTOR_CONTROL';
  const MAX_BODY_CHARS = 1800000;
  let enabled = false;

  function relevant(rawUrl) {
    try {
      const url = new URL(rawUrl, location.href);
      const host = url.hostname.toLowerCase();
      const isXHost = host === 'x.com' || host.endsWith('.x.com') ||
        host === 'twitter.com' || host.endsWith('.twitter.com') ||
        host === 'api.x.com' || host === 'cdn.syndication.twimg.com';
      if (!isXHost) return false;
      return /\/graphql\/|tweet-result|\/i\/api\/.*(timeline|tweet|search|conversation|media)/i.test(url.pathname) ||
        /\/i\/api\/1\.1\/flow\/timeline\.json/i.test(url.pathname);
    } catch {
      return false;
    }
  }

  function publish(record) {
    if (!enabled) return;
    window.postMessage({ source: SOURCE, version: 2, record }, location.origin);
  }

  function publishBody(meta, body, extra = {}) {
    const raw = typeof body === 'string' ? body : '';
    publish({
      url: String(meta.url || ''),
      method: String(meta.method || 'GET'),
      status: Number(meta.status) || 0,
      contentType: String(meta.contentType || ''),
      transport: String(meta.transport || 'unknown'),
      responseType: String(meta.responseType || ''),
      body: raw.slice(0, MAX_BODY_CHARS),
      bodyTruncated: raw.length > MAX_BODY_CHARS,
      originalBodyLength: raw.length,
      bodyReadEmpty: raw.length === 0,
      timestamp: Date.now(),
      ...extra
    });
  }

  function publishReadError(meta, error) {
    publishBody(meta, '', {
      bodyReadError: String(error?.message || error || 'Unknown body read error').slice(0, 500)
    });
  }

  function readXhrBody(xhr) {
    const type = String(xhr.responseType || '').toLowerCase();
    if (type === 'json') {
      try {
        if (xhr.response == null) return Promise.resolve('');
        return Promise.resolve(typeof xhr.response === 'string' ? xhr.response : JSON.stringify(xhr.response));
      } catch (error) {
        return Promise.reject(error);
      }
    }
    if (type === 'blob') {
      const blob = xhr.response;
      if (!blob) return Promise.resolve('');
      if (typeof blob.text === 'function') return blob.text();
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(reader.error || new Error('FileReader failed for Blob response'));
        reader.readAsText(blob);
      });
    }
    if (type === 'arraybuffer') {
      const buffer = xhr.response;
      if (!buffer) return Promise.resolve('');
      try {
        return Promise.resolve(new TextDecoder('utf-8').decode(buffer));
      } catch (error) {
        return Promise.reject(error);
      }
    }
    if (type === 'document') {
      if (!xhr.response) return Promise.resolve('');
      try {
        return Promise.resolve(new XMLSerializer().serializeToString(xhr.response));
      } catch (error) {
        return Promise.reject(error);
      }
    }
    if (type === '' || type === 'text') {
      try {
        return Promise.resolve(xhr.responseText || '');
      } catch (error) {
        try {
          const response = xhr.response;
          if (typeof response === 'string') return Promise.resolve(response);
          if (response != null) return Promise.resolve(JSON.stringify(response));
        } catch {}
        return Promise.reject(error);
      }
    }
    try {
      const response = xhr.response;
      if (typeof response === 'string') return Promise.resolve(response);
      if (response instanceof ArrayBuffer) return Promise.resolve(new TextDecoder('utf-8').decode(response));
      if (response != null && typeof response === 'object') return Promise.resolve(JSON.stringify(response));
      return Promise.resolve('');
    } catch (error) {
      return Promise.reject(error);
    }
  }

  window.addEventListener('message', event => {
    if (event.source !== window || event.origin !== location.origin) return;
    const data = event.data;
    if (data?.source === CONTROL && data.version === 2) enabled = data.enabled === true;
  });

  const originalFetch = window.fetch;
  if (typeof originalFetch === 'function') {
    window.fetch = function (...args) {
      const rawUrl = args[0]?.url || args[0];
      const shouldCapture = relevant(rawUrl);
      const promise = originalFetch.apply(this, args);
      if (shouldCapture) {
        promise.then(response => {
          if (!enabled) return;
          const meta = {
            url: response.url || String(rawUrl),
            method: args[1]?.method || args[0]?.method || 'GET',
            status: response.status,
            contentType: response.headers?.get?.('content-type') || '',
            transport: 'fetch',
            responseType: 'text'
          };
          try {
            response.clone().text().then(body => publishBody(meta, body)).catch(error => publishReadError(meta, error));
          } catch (error) {
            publishReadError(meta, error);
          }
        }).catch(() => {});
      }
      return promise;
    };
  }

  const xhrOpen = XMLHttpRequest.prototype.open;
  const xhrSend = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.open = function (method, url, ...rest) {
    this.__udXCollectorMeta = { method: String(method || 'GET'), url: String(url || '') };
    return xhrOpen.call(this, method, url, ...rest);
  };
  XMLHttpRequest.prototype.send = function (...args) {
    const requestMeta = this.__udXCollectorMeta;
    if (requestMeta && relevant(requestMeta.url)) {
      this.addEventListener('load', () => {
        if (!enabled) return;
        const meta = {
          url: this.responseURL || requestMeta.url,
          method: requestMeta.method,
          status: this.status,
          contentType: (() => { try { return this.getResponseHeader('content-type') || ''; } catch { return ''; } })(),
          transport: 'xhr',
          responseType: this.responseType || 'text'
        };
        readXhrBody(this).then(body => publishBody(meta, body)).catch(error => publishReadError(meta, error));
      }, { once: true });
      this.addEventListener('error', () => {
        if (enabled) publishReadError({ ...requestMeta, transport: 'xhr', status: this.status }, new Error('XHR network error'));
      }, { once: true });
    }
    return xhrSend.apply(this, args);
  };
})();
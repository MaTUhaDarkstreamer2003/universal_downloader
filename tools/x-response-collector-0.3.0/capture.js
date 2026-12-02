(() => {
  'use strict';
  if (window.__UD_X_RESPONSE_COLLECTOR_V3__) return;
  window.__UD_X_RESPONSE_COLLECTOR_V3__ = true;

  const SOURCE = 'UD_X_RESPONSE_COLLECTOR_03';
  const CONTROL = 'UD_X_COLLECTOR_CONTROL_03';
  const MAX_BODY_CHARS = 1800000;
  let enabled = false;

  const diagnostics = {
    ready: false,
    enabled: false,
    fetchHook: false,
    xhrHook: false,
    requestsSeen: 0,
    responsesSeen: 0,
    readErrors: 0,
    lastUrl: '',
    lastEventAt: 0
  };

  function isXHost(host) {
    host = String(host || '').toLowerCase();
    return host === 'x.com' || host.endsWith('.x.com') ||
      host === 'twitter.com' || host.endsWith('.twitter.com') ||
      host === 'twimg.com' || host.endsWith('.twimg.com');
  }

  function relevant(rawUrl) {
    try {
      const url = new URL(rawUrl, location.href);
      if (!isXHost(url.hostname) && url.hostname !== 'cdn.syndication.twimg.com') return false;
      const path = url.pathname.toLowerCase();
      return path.includes('/graphql/') ||
        path.startsWith('/i/api/') ||
        path.includes('tweet-result') ||
        path.includes('/timeline') ||
        path.includes('/conversation') ||
        path.includes('/search');
    } catch {
      return false;
    }
  }

  function post(kind, payload) {
    window.postMessage({
      source: SOURCE,
      version: 3,
      kind: kind,
      payload: payload
    }, location.origin);
  }

  function publishStatus() {
    diagnostics.enabled = enabled;
    diagnostics.lastEventAt = Date.now();
    post('status', diagnostics);
  }

  function noteRequest(url) {
    diagnostics.requestsSeen += 1;
    diagnostics.lastUrl = String(url || '').slice(0, 1000);
    publishStatus();
  }

  function publishRecord(meta, body, extra) {
    const raw = typeof body === 'string' ? body : '';
    diagnostics.responsesSeen += 1;
    if (extra && extra.bodyReadError) diagnostics.readErrors += 1;
    publishStatus();
    post('record', {
      timestamp: Date.now(),
      url: String(meta.url || '').slice(0, 3000),
      method: String(meta.method || 'GET').slice(0, 12),
      status: Number(meta.status) || 0,
      contentType: String(meta.contentType || '').slice(0, 200),
      transport: String(meta.transport || 'unknown'),
      responseType: String(meta.responseType || ''),
      body: raw.slice(0, MAX_BODY_CHARS),
      bodyTruncated: raw.length > MAX_BODY_CHARS,
      originalBodyLength: raw.length,
      bodyReadEmpty: raw.length === 0,
      ...extra
    });
  }

  function publishReadError(meta, error) {
    publishRecord(meta, '', {
      bodyReadError: String(error && error.message || error || 'Unknown body read error').slice(0, 500)
    });
  }

  function readXhrBody(xhr) {
    const type = String(xhr.responseType || '').toLowerCase();
    if (type === 'json') {
      try {
        if (xhr.response == null) return Promise.resolve('');
        return Promise.resolve(typeof xhr.response === 'string' ? xhr.response : JSON.stringify(xhr.response));
      } catch (error) { return Promise.reject(error); }
    }
    if (type === 'blob') {
      const blob = xhr.response;
      if (!blob) return Promise.resolve('');
      if (typeof blob.text === 'function') return blob.text();
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(reader.error || new Error('FileReader failed'));
        reader.readAsText(blob);
      });
    }
    if (type === 'arraybuffer') {
      try {
        return Promise.resolve(xhr.response ? new TextDecoder('utf-8').decode(xhr.response) : '');
      } catch (error) { return Promise.reject(error); }
    }
    if (type === 'document') {
      try {
        return Promise.resolve(xhr.response ? new XMLSerializer().serializeToString(xhr.response) : '');
      } catch (error) { return Promise.reject(error); }
    }
    if (type === '' || type === 'text') {
      try { return Promise.resolve(xhr.responseText || ''); }
      catch (error) {
        try {
          if (typeof xhr.response === 'string') return Promise.resolve(xhr.response);
          if (xhr.response != null) return Promise.resolve(JSON.stringify(xhr.response));
        } catch {}
        return Promise.reject(error);
      }
    }
    try {
      const value = xhr.response;
      if (typeof value === 'string') return Promise.resolve(value);
      if (value instanceof ArrayBuffer) return Promise.resolve(new TextDecoder('utf-8').decode(value));
      if (value != null && typeof value === 'object') return Promise.resolve(JSON.stringify(value));
      return Promise.resolve('');
    } catch (error) { return Promise.reject(error); }
  }

  window.addEventListener('message', event => {
    if (event.source !== window || event.origin !== location.origin) return;
    const data = event.data;
    if (data && data.source === CONTROL && data.version === 3) {
      enabled = data.enabled === true;
      diagnostics.enabled = enabled;
      publishStatus();
    }
  });

  const originalFetch = window.fetch;
  if (typeof originalFetch === 'function') {
    window.fetch = function (...args) {
      const request = args[0];
      const rawUrl = request && request.url || request;
      const shouldCapture = relevant(rawUrl);
      if (shouldCapture) noteRequest(rawUrl);
      const promise = originalFetch.apply(this, args);
      if (shouldCapture) {
        promise.then(response => {
          if (!enabled) return;
          const meta = {
            url: response.url || String(rawUrl),
            method: args[1] && args[1].method || request && request.method || 'GET',
            status: response.status,
            contentType: response.headers && response.headers.get && response.headers.get('content-type') || '',
            transport: 'fetch',
            responseType: 'text'
          };
          try {
            response.clone().text().then(body => publishRecord(meta, body)).catch(error => publishReadError(meta, error));
          } catch (error) { publishReadError(meta, error); }
        }).catch(() => {});
      }
      return promise;
    };
    diagnostics.fetchHook = true;
  }

  const xhrOpen = XMLHttpRequest.prototype.open;
  const xhrSend = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.open = function (method, url, ...rest) {
    this.__udXCollectorMetaV3 = { method: String(method || 'GET'), url: String(url || '') };
    return xhrOpen.call(this, method, url, ...rest);
  };
  XMLHttpRequest.prototype.send = function (...args) {
    const meta = this.__udXCollectorMetaV3;
    if (meta && relevant(meta.url)) {
      noteRequest(meta.url);
      this.addEventListener('load', () => {
        if (!enabled) return;
        const responseMeta = {
          url: this.responseURL || meta.url,
          method: meta.method,
          status: this.status,
          contentType: (() => { try { return this.getResponseHeader('content-type') || ''; } catch { return ''; } })(),
          transport: 'xhr',
          responseType: this.responseType || 'text'
        };
        readXhrBody(this).then(body => publishRecord(responseMeta, body)).catch(error => publishReadError(responseMeta, error));
      }, { once: true });
      this.addEventListener('error', () => {
        if (enabled) publishReadError({ ...meta, transport: 'xhr', status: this.status }, new Error('XHR network error'));
      }, { once: true });
    }
    return xhrSend.apply(this, args);
  };
  diagnostics.xhrHook = true;
  diagnostics.ready = true;
  publishStatus();
})();
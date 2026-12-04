'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const dir = __dirname;
for (const file of ['capture.js', 'bridge.js', 'worker.js', 'popup.js']) {
  new vm.Script(fs.readFileSync(path.join(dir, file), 'utf8'), { filename: file });
}
const manifest = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8'));
assert.equal(manifest.manifest_version, 3);
assert.equal(manifest.version, '0.2.0');

async function testXhrResponseType(responseType, response, expectedText) {
  const pageListeners = {};
  const posted = [];
  class MockXHR {
    constructor() { this.listeners = {}; this.responseType = responseType; this.response = response; this.status = 200; this.responseURL = 'https://x.com/i/api/1.1/flow/timeline.json'; }
    addEventListener(type, callback) { (this.listeners[type] ||= []).push(callback); }
    open() { return undefined; }
    send() { return undefined; }
    getResponseHeader() { return 'application/json'; }
    fire(type) { for (const callback of this.listeners[type] || []) callback.call(this); }
  }
  const window = {
    __UD_X_RESPONSE_COLLECTOR_V2__: false,
    addEventListener(type, callback) { (pageListeners[type] ||= []).push(callback); },
    postMessage(message) { posted.push(message); },
    fetch: undefined
  };
  const context = {
    window,
    XMLHttpRequest: MockXHR,
    location: { href: 'https://x.com/home', origin: 'https://x.com' },
    URL,
    TextDecoder,
    Blob,
    FileReader: class FileReader {},
    XMLSerializer: class XMLSerializer {},
    Date,
    Promise,
    JSON,
    String,
    Number,
    Error,
    ArrayBuffer
  };
  vm.runInNewContext(fs.readFileSync(path.join(dir, 'capture.js'), 'utf8'), context, { filename: 'capture.js' });
  for (const callback of pageListeners.message || []) {
    callback({ source: window, origin: 'https://x.com', data: { source: 'UD_X_COLLECTOR_CONTROL', version: 2, enabled: true } });
  }
  const xhr = new MockXHR();
  xhr.open('POST', 'https://x.com/i/api/1.1/flow/timeline.json');
  xhr.send();
  xhr.fire('load');
  await new Promise(resolve => setTimeout(resolve, 0));
  const captured = posted.find(item => item.source === 'UD_X_RESPONSE_COLLECTOR_02');
  assert.ok(captured, `No capture emitted for responseType=${responseType}`);
  assert.equal(captured.record.body, expectedText);
  assert.equal(captured.record.transport, 'xhr');
  assert.equal(captured.record.bodyReadError, undefined);
}

(async () => {
  await testXhrResponseType('blob', new Blob(['{"timeline":[]}'], { type: 'application/json' }), '{"timeline":[]}');
  const bytes = new TextEncoder().encode('{"cursor":"next"}').buffer;
  await testXhrResponseType('arraybuffer', bytes, '{"cursor":"next"}');
  const capture = fs.readFileSync(path.join(dir, 'capture.js'), 'utf8');
  for (const marker of ['responseType', 'arraybuffer', "type === 'blob'", 'bodyReadError', 'UD_X_RESPONSE_COLLECTOR_02']) {
    assert.ok(capture.includes(marker), `Missing capture capability: ${marker}`);
  }
  const bridge = fs.readFileSync(path.join(dir, 'bridge.js'), 'utf8');
  const worker = fs.readFileSync(path.join(dir, 'worker.js'), 'utf8');
  assert.ok(bridge.includes('UD_X_CAPTURE_RECORD_V2') && worker.includes('UD_X_CAPTURE_RECORD_V2'), 'Bridge/worker message mismatch');
  console.log('X Response Collector 0.2.0 smoke test: PASS (Blob + ArrayBuffer XHR)');
})().catch(error => { console.error(error); process.exitCode = 1; });

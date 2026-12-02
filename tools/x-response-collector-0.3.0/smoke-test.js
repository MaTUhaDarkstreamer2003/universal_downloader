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
assert.equal(manifest.version, '0.3.0');
assert.ok(manifest.content_scripts.some(item => item.world === 'MAIN' && item.js.includes('capture.js')));
assert.ok(manifest.content_scripts.some(item => item.world === 'ISOLATED' && item.js.includes('bridge.js')));

const capture = fs.readFileSync(path.join(dir, 'capture.js'), 'utf8');
for (const marker of [
  'UD_X_RESPONSE_COLLECTOR_03',
  'fetchHook',
  'xhrHook',
  'requestsSeen',
  'responsesSeen',
  'bodyReadError',
  "path.startsWith('/i/api/')",
  "path.includes('/graphql/')"
]) {
  assert.ok(capture.includes(marker), 'Missing diagnostic/capture capability: ' + marker);
}
const bridge = fs.readFileSync(path.join(dir, 'bridge.js'), 'utf8');
const worker = fs.readFileSync(path.join(dir, 'worker.js'), 'utf8');
assert.ok(bridge.includes('UD_X_CAPTURE_STATUS_V3') && worker.includes('UD_X_CAPTURE_STATUS_V3'));
assert.ok(bridge.includes('UD_X_CAPTURE_RECORD_V3') && worker.includes('UD_X_CAPTURE_RECORD_V3'));
const popup = fs.readFileSync(path.join(dir, 'popup.js'), 'utf8');
for (const marker of ['MAIN world', 'запросов X', 'UD_X_GET_STATE_V3', 'UD_X_GET_RECORDS_V3']) {
  assert.ok(popup.includes(marker), 'Missing popup diagnostic: ' + marker);
}
console.log('X Response Collector 0.3.0 smoke test: PASS (syntax, manifest, bridge and diagnostics)');

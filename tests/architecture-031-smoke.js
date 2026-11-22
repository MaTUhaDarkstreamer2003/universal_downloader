'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const context = vm.createContext({
  console,
  URL,
  AbortController,
  setTimeout,
  clearTimeout,
  TextDecoder,
  Blob,
  Response
});
context.globalThis = context;

function load(relativePath) {
  const source = fs.readFileSync(path.join(root, relativePath), 'utf8');
  new vm.Script(source, { filename: relativePath }).runInContext(context);
  return source;
}

function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function testMediaContract() {
  load('shared/media.js');

  const legacy = [{ id: 'pin-1', url: 'https://cdn.example/a.jpg' }];
  legacy.stats = { boardPinCount: 1 };
  const normalized = context.UDMedia.normalizeResult(legacy, { sourceSite: 'smoke' });

  assert.equal(normalized.media.length, 1);
  assert.equal(normalized.media[0].pinId, 'pin-1');
  assert.equal(normalized.media[0].id, 'pin-1');
  assert.equal(normalized.media[0].sourceSite, 'smoke');
  assert.equal(normalized.stats.boardPinCount, 1);

  const carousel = context.UDMedia.normalizeList([
    { id: 'pin-2', url: 'https://cdn.example/one.jpg' },
    { id: 'pin-2', url: 'https://cdn.example/two.jpg' }
  ]);
  assert.equal(carousel[0].pinId, carousel[1].pinId);
  assert.notEqual(carousel[0].mediaId, carousel[1].mediaId);

  const ugoira = context.UDMedia.normalizeItem({
    id: 'illust-3',
    url: 'https://i.pximg.net/example.zip',
    type: 'video',
    mediaKind: 'ugoira',
    ugoiraFrames: [{ file: '000000.jpg', delay: 80 }]
  });
  assert.equal(ugoira.type, 'video');
  assert.equal(ugoira.variant, 'webm');
  assert.equal(ugoira.previewUrl, '');
  assert.equal(ugoira.ugoiraFrames.length, 1);
}

async function testAdapterRuntime() {
  let messageListener;
  context.chrome = {
    runtime: {
      onMessage: {
        addListener(listener) { messageListener = listener; }
      },
      sendMessage(_message, callback) { callback?.(); }
    }
  };
  load('shared/adapter-runtime.js');

  let cancelledHandlerStarted = false;
  let cancelCallbackCount = 0;
  context.UDAdapter.register({
    id: 'smoke',
    actions: {
      fetchBoardPins: async () => [{ id: 'p-1', url: 'https://cdn.example/p.jpg' }],
      fetchSelectedBoards: () => {
        cancelledHandlerStarted = true;
        return Promise.resolve({ media: [] });
      }
    },
    cancel: () => { cancelCallbackCount++; }
  });

  const success = await new Promise(resolve => {
    const keepAlive = messageListener({ action: 'fetchBoardPins' }, {}, resolve);
    assert.equal(keepAlive, true);
  });
  assert.equal(success.success, true);
  assert.equal(success.data.length, 1);
  assert.equal(success.data[0].sourceSite, 'smoke');
  // Let the runtime's finally handler release its active-action lock.
  await delay(0);

  const cancelled = new Promise(resolve => {
    messageListener({ action: 'fetchSelectedBoards', boards: [] }, {}, resolve);
  });
  const cancelReply = await new Promise(resolve => {
    messageListener({ action: 'cancelScan' }, {}, resolve);
  });
  assert.equal(cancelReply.success, true);
  const response = await cancelled;
  assert.equal(response.success, false);
  assert.equal(response.errorInfo.cancelled, true);
  assert.equal(cancelledHandlerStarted, false);
  assert.equal(cancelCallbackCount, 1);
}

async function testQueue() {
  load('shared/queue.js');

  let active = 0;
  let maxActive = 0;
  const normal = await context.UDQueue.run(
    Array.from({ length: 8 }, (_, i) => i),
    3,
    async () => {
      active++;
      maxActive = Math.max(maxActive, active);
      await delay(3);
      active--;
    }
  );
  assert.equal(normal.completed, 8);
  assert.equal(normal.failed, 0);
  assert.ok(maxActive <= 3 && maxActive > 1);

  let stop = false;
  setTimeout(() => { stop = true; }, 1);
  const stopped = await context.UDQueue.run(
    Array.from({ length: 10 }, (_, i) => i),
    2,
    async () => {
      await delay(10);
      if (stop) {
        const error = new Error('cancelled');
        error.name = 'PBD_CANCELLED';
        throw error;
      }
    },
    { shouldStop: () => stop }
  );
  assert.equal(stopped.started, 2);
  assert.equal(stopped.cancelled, 2);
  assert.equal(stopped.stopped, true);

  let throttled = 0;
  const rateLimited = await context.UDQueue.run(
    Array.from({ length: 8 }, (_, i) => i),
    3,
    async (_item, index) => {
      await delay(2);
      if (index === 0) throw new Error('HTTP 429 rate limit');
    },
    { onThrottle: () => throttled++ }
  );
  assert.equal(rateLimited.failed, 1);
  assert.equal(rateLimited.completed, 8);
  assert.equal(throttled, 1);
}

async function testStaticCompatibility() {
  const manifest = JSON.parse(fs.readFileSync(path.join(root, 'manifest.json'), 'utf8'));
  assert.equal(manifest.manifest_version, 3);
  for (const entry of manifest.content_scripts) {
    assert.ok(entry.js.includes('shared/media.js'));
    assert.ok(entry.js.includes('shared/adapter-runtime.js'));
    assert.ok(entry.js.indexOf('shared/media.js') < entry.js.indexOf('shared/adapter-runtime.js'));
  }

  for (const file of [
    'popup.js',
    'background.js',
    'content.js',
    'pixiv_content.js',
    'booru_content.js',
    'joyreactor_content.js'
  ]) {
    const source = fs.readFileSync(path.join(root, file), 'utf8');
    new vm.Script(source, { filename: file });
  }

  const popup = fs.readFileSync(path.join(root, 'popup.js'), 'utf8');
  assert.match(popup, /summary\.stopped \|\| summary\.cancelled > 0/);
  assert.match(popup, /resumeDownloadPins = saveModeForBatch === 'zip'/);

  const popupHtml = fs.readFileSync(path.join(root, 'popup.html'), 'utf8');
  const sidepanelHtml = fs.readFileSync(path.join(root, 'sidepanel.html'), 'utf8');
  assert.match(popupHtml, /Ограничение медиа при сканировании/);
  assert.match(sidepanelHtml, /Ограничение медиа при сканировании/);
  assert.match(sidepanelHtml, /Pinterest и Booru-сайтам/);

  const pinterest = fs.readFileSync(path.join(root, 'content.js'), 'utf8');
  const pixiv = fs.readFileSync(path.join(root, 'pixiv_content.js'), 'utf8');
  const booru = fs.readFileSync(path.join(root, 'booru_content.js'), 'utf8');
  const joyreactor = fs.readFileSync(path.join(root, 'joyreactor_content.js'), 'utf8');
  const background = fs.readFileSync(path.join(root, 'background.js'), 'utf8');

  assert.match(pinterest, /sectionName/);
  assert.match(pinterest, /mediaCount/);
  assert.match(pinterest, /getPinterestMediaLimit/);
  assert.match(pinterest, /tabId/);
  assert.match(pixiv, /fetchUgoiraMeta/);
  assert.match(pixiv, /ugoiraFrames/);
  assert.match(booru, /booruLimit/);
  assert.match(joyreactor, /booruLimit/);
  assert.match(background, /HISTORY_DB_NAME = 'pbdHistory'/);
  assert.match(background, /HISTORY_DB_VERSION = 1/);
  assert.match(background, /HISTORY_STORE = 'media'/);
}

(async () => {
  await testMediaContract();
  await testAdapterRuntime();
  await testQueue();
  await testStaticCompatibility();
  process.stdout.write('0.31 smoke tests: PASS\n');
})().catch(error => {
  console.error('0.31 smoke tests: FAIL');
  console.error(error);
  process.exitCode = 1;
});

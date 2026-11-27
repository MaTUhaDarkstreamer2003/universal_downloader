const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'manifest.json'), 'utf8'));
const captureSource = fs.readFileSync(path.join(root, 'x_capture.js'), 'utf8');
const adapterSource = fs.readFileSync(path.join(root, 'x_content.js'), 'utf8');

new vm.Script(captureSource, { filename: 'x_capture.js' });
new vm.Script(adapterSource, { filename: 'x_content.js' });

const xScripts = manifest.content_scripts.filter(entry =>
  entry.matches.some(match => match.includes('x.com') || match.includes('twitter.com'))
);
assert.ok(xScripts.some(entry => entry.world === 'MAIN' &&
  entry.run_at === 'document_start' && entry.js.includes('x_capture.js')),
'X response capture must run in MAIN world at document_start');
assert.ok(xScripts.some(entry => entry.world === 'ISOLATED' &&
  entry.js.includes('x_content.js') && entry.js.includes('shared/adapter-runtime.js')),
'X adapter must run in the isolated world with the common runtime');

for (const host of [
  'https://x.com/*',
  'https://twitter.com/*',
  'https://pbs.twimg.com/*',
  'https://video.twimg.com/*',
  'https://cdn.syndication.twimg.com/*'
]) {
  assert.ok(manifest.host_permissions.includes(host), 'Missing X host permission: ' + host);
}

const registered = [];
const listeners = {};
const context = {
  console,
  URL,
  Map,
  Set,
  Promise,
  AbortController,
  setTimeout,
  clearTimeout,
  location: {
    hostname: 'x.com',
    origin: 'https://x.com',
    href: 'https://x.com/example/status/1234567890123456789',
    pathname: '/example/status/1234567890123456789'
  },
  document: { querySelectorAll: () => [] },
  window: {
    addEventListener: (name, callback) => { listeners[name] = callback; }
  },
  UDAdapter: {
    register: adapter => registered.push(adapter)
  }
};
vm.createContext(context);
vm.runInContext(adapterSource, context, { filename: 'x_content.js' });

assert.equal(registered.length, 1, 'X adapter must register exactly once');
assert.equal(registered[0].id, 'x');
assert.equal(typeof registered[0].actions.fetchBoardPins, 'function');
assert.equal(typeof listeners.message, 'function', 'X adapter must install its capture bridge listener');

const normalize = context.UDXAdapter036.normalizeSyndicationPost;
const post = normalize({
  id_str: '1234567890123456789',
  text: 'A post with a carousel',
  user: { screen_name: 'example', name: 'Example' },
  mediaDetails: [
    {
      type: 'photo',
      media_url_https: 'https://pbs.twimg.com/media/photo.jpg?format=jpg&name=small',
      ext_alt_text: 'First image'
    },
    {
      type: 'photo',
      media_url_https: 'https://pbs.twimg.com/media/photo2.png?format=png&name=small'
    },
    {
      type: 'video',
      media_url_https: 'https://pbs.twimg.com/ext_tw_video_thumb/video.jpg',
      video_info: {
        variants: [
          { content_type: 'video/mp4', bitrate: 256000, url: 'https://video.twimg.com/low.mp4' },
          { content_type: 'video/mp4', bitrate: 832000, url: 'https://video.twimg.com/high.mp4' }
        ]
      }
    }
  ]
}, '1234567890123456789');

assert.ok(post, 'Syndication post should normalize');
assert.equal(post.media.length, 3, 'All carousel photos and video must be extracted');
assert.match(post.media[0].url, /format=jpg.*name=orig|name=orig.*format=jpg/,
  'Original photo URL must retain its source format and request original size');
assert.match(post.media[1].url, /format=png/,
  'PNG source format must not be rewritten to JPG');
assert.equal(post.media[0].altText, 'First image');
assert.equal(post.media[2].url, 'https://video.twimg.com/high.mp4',
  'The highest-bitrate progressive MP4 variant must be selected');
assert.equal(post.handle, 'example');
assert.match(post.url, /x\.com\/example\/status\/1234567890123456789$/);

const hlsOnly = normalize({
  id_str: '1234567890123456790',
  mediaDetails: [{
    type: 'video',
    video_info: {
      variants: [{ content_type: 'application/x-mpegURL', url: 'https://video.twimg.com/playlist.m3u8' }]
    }
  }]
}, '1234567890123456790');
assert.equal(hlsOnly.media.length, 0);
assert.equal(hlsOnly.unsupportedHls, true, 'HLS-only posts must be marked unsupported, not saved as ordinary video');

assert.equal(context.UDXAdapter036.normalizeMediaUrl('https://pbs.twimg.com/media/a.jpg#fragment'),
  'https://pbs.twimg.com/media/a.jpg');
console.log('0.36a X adapter smoke tests: PASS');
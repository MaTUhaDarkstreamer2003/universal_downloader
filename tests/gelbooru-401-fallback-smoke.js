const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'booru_content.js'), 'utf8');
new vm.Script(source, { filename: 'booru_content.js' });

const listingAnchor = {
  getAttribute(name) {
    return name === 'href'
      ? '/index.php?page=post&s=view&id=12345'
      : null;
  }
};
const listingDocument = {
  querySelectorAll(selector) {
    return selector.includes('a[href') ? [listingAnchor] : [];
  },
  querySelector() { return null; }
};
const image = {
  getAttribute(name) {
    if (name === 'src') return 'https://img.gelbooru.com/images/2026/11/27/sample.jpg';
    if (name === 'alt') return 'sample_tag';
    return null;
  }
};
class FakeDOMParser {
  parseFromString() {
    return {
      title: 'Gelbooru post',
      querySelector(selector) {
        if (selector === '#image, img#image') return image;
        return null;
      },
      querySelectorAll() { return []; }
    };
  }
}

const calls = [];
const adapterRegistrations = [];
const context = {
  console: { log() {}, warn() {} },
  URL,
  URLSearchParams,
  AbortController,
  DOMParser: FakeDOMParser,
  navigator: { language: 'en-US' },
  location: {
    hostname: 'www.gelbooru.com',
    origin: 'https://www.gelbooru.com',
    href: 'https://www.gelbooru.com/index.php?page=post&s=list&tags=test&pid=0',
    pathname: '/index.php',
    search: '?page=post&s=list&tags=test&pid=0'
  },
  document: listingDocument,
  chrome: { storage: { local: { get: async () => ({ booruLimit: '500' }) } } },
  fetch: async url => {
    calls.push(String(url));
    if (calls.length === 1) return { ok: false, status: 401 };
    return { ok: true, status: 200, text: async () => '<html>post page</html>' };
  },
  setTimeout,
  clearTimeout
};
context.globalThis = context;
context.UDAdapter = { register(adapter) { adapterRegistrations.push(adapter); } };
vm.createContext(context);
vm.runInContext(source, context, { filename: 'booru_content.js' });

(async () => {
  assert.equal(adapterRegistrations.length, 1);
  const result = await adapterRegistrations[0].actions.fetchBoardPins();
  assert.equal(calls.length, 2, '401 API response should trigger one HTML post request');
  assert.match(calls[0], /page=dapi/);
  assert.match(calls[1], /s=view&id=12345/);
  assert.equal(result.media.length, 1);
  assert.equal(result.media[0].url, 'https://img.gelbooru.com/images/2026/11/27/sample.jpg');
  assert.equal(result.media[0].type, 'image');
  console.log('Gelbooru 401 HTML fallback smoke test: PASS');
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
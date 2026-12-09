const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const rulesPath = path.join(__dirname, '..', 'rules', 'cdn_rules.json');
const rules = JSON.parse(fs.readFileSync(rulesPath, 'utf8'));
const joyReactorRules = rules.filter(rule => [3, 4].includes(rule.id));

assert.equal(joyReactorRules.length, 2, 'JoyReactor must have separate WEBM and MP4 rules');
const expectedPaths = new Map([[3, '/pics/post/webm/'], [4, '/pics/post/mp4/']]);
for (const rule of joyReactorRules) {
  assert.equal(rule.action.type, 'modifyHeaders');
  assert.deepEqual(rule.action.requestHeaders, [
    { header: 'Referer', operation: 'set', value: 'https://joyreactor.cc/' }
  ]);
  assert.deepEqual(
    [...rule.condition.requestDomains].sort(),
    ['joyreactor.cc', 'joyreactor.com', 'reactor.cc', 'safereactor.cc']
  );
  assert.equal(rule.condition.urlFilter, expectedPaths.get(rule.id));
  for (const type of ['xmlhttprequest', 'media', 'other']) {
    assert.ok(rule.condition.resourceTypes.includes(type), `Missing resource type: ${type}`);
  }
}

console.log('JoyReactor video Referer rules smoke test: PASS');

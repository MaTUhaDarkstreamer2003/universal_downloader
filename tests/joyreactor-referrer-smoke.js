const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const rulesPath = path.join(__dirname, '..', 'rules', 'cdn_rules.json');
const rules = JSON.parse(fs.readFileSync(rulesPath, 'utf8'));
const joyReactorRule = rules.find(rule => rule.id === 3);

assert.ok(joyReactorRule, 'JoyReactor CDN Referer rule must exist');
assert.equal(joyReactorRule.action.type, 'modifyHeaders');
assert.deepEqual(joyReactorRule.action.requestHeaders, [
  { header: 'Referer', operation: 'set', value: 'https://joyreactor.cc/' }
]);
assert.deepEqual(
  [...joyReactorRule.condition.requestDomains].sort(),
  ['joyreactor.cc', 'joyreactor.com', 'reactor.cc', 'safereactor.cc']
);
for (const type of ['xmlhttprequest', 'media', 'other']) {
  assert.ok(joyReactorRule.condition.resourceTypes.includes(type), `Missing resource type: ${type}`);
}

console.log('JoyReactor Referer rule smoke test: PASS');

'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'joyreactor_content.js'), 'utf8');
let now = 0;
const FakeDate = class extends Date {
  static now() {
    now += 250;
    return now;
  }
};

const requests = [];
let responses = [
  {
    data: {
      me: {
        blockedTags: [{ id: 'blocked-id', name: 'AI-generated', seoName: 'ai-generated' }],
        subscribedTags: []
      },
      secretSectionsTag: { id: 'secret-tag-id', name: 'секретные разделы' },
      tag: {
        postPager: {
          posts: [
            {
              id: 'UG9zdDoxMDE=',
              nsfw: false,
              unsafe: false,
              tags: [{ id: 'blocked-id', name: 'AI-generated' }],
              seoAttributes: { title: 'Blocked post' },
              attributes: [{
                id: 'UG9zdEF0dHJpYnV0ZVBpY3R1cmU6NTAwMQ==',
                image: { type: 'JPEG', hasVideo: false }
              }]
            },
            {
              id: 'UG9zdDoxMDI=',
              nsfw: true,
              unsafe: false,
              tags: [{ id: 'safe-id', name: 'Genshin Impact' }],
              seoAttributes: { title: 'NSFW post' },
              attributes: [{
                id: 'UG9zdEF0dHJpYnV0ZVBpY3R1cmU6NTAwMg==',
                image: { type: 'JPEG', hasVideo: false }
              }]
            },
            {
              id: 'UG9zdDoxMDM=',
              nsfw: false,
              unsafe: false,
              tags: [{ id: 'safe-id', name: 'Genshin Impact' }],
              seoAttributes: { title: 'Allowed post' },
              attributes: [{
                id: 'UG9zdEF0dHJpYnV0ZVBpY3R1cmU6NTAwMw==',
                image: { type: 'JPEG', hasVideo: false }
              }]
            },
            {
              id: 'UG9zdDoxMDQ=',
              nsfw: true,
              unsafe: false,
              tags: [{ id: 'secret-tag-id', name: 'секретные разделы' }],
              seoAttributes: { title: 'Secret sections post' },
              attributes: [{
                id: 'UG9zdEF0dHJpYnV0ZVBpY3R1cmU6NTAwNA==',
                image: { type: 'JPEG', hasVideo: false }
              }]
            }
          ]
        }
      }
    }
  },
  {
    data: {
      visiblePost0: {
        id: 'UG9zdDoxMDU=',
        nsfw: true,
        unsafe: false,
        tags: [{ id: 'safe-id', name: 'Asuna' }],
        seoAttributes: { title: 'Visible DOM-only post before banner' },
        attributes: [{
          id: 'UG9zdEF0dHJpYnV0ZVBpY3R1cmU6NTAwNQ==',
          image: { type: 'JPEG', hasVideo: false }
        }]
      }
    }
  },
  {
    data: {
      me: { blockedTags: [], subscribedTags: [] },
      secretSectionsTag: { id: 'secret-tag-id', name: 'секретные разделы' },
      tag: { postPager: { posts: [] } }
    }
  }
];

const decodedIds = {
  'UG9zdDoxMDE=': 'Post:101',
  'UG9zdDoxMDI=': 'Post:102',
  'UG9zdDoxMDM=': 'Post:103',
  'UG9zdDoxMDQ=': 'Post:104',
  'UG9zdDoxMDU=': 'Post:105',
  'UG9zdEF0dHJpYnV0ZVBpY3R1cmU6NTAwNQ==': 'PostAttributePicture:5005',
  'UG9zdEF0dHJpYnV0ZVBpY3R1cmU6NTAwMQ==': 'PostAttributePicture:5001',
  'UG9zdEF0dHJpYnV0ZVBpY3R1cmU6NTAwMg==': 'PostAttributePicture:5002',
  'UG9zdEF0dHJpYnV0ZVBpY3R1cmU6NTAwMw==': 'PostAttributePicture:5003',
  'UG9zdEF0dHJpYnV0ZVBpY3R1cmU6NTAwNA==': 'PostAttributePicture:5004'
};

let registeredAdapter;
let nsfwMode = 'nsfw';
let visibleCards = [{ querySelector: () => ({ getAttribute: () => '/post/105' }) }];
const context = vm.createContext({
  console: { log() {}, warn() {}, error() {} },
  chrome: { storage: { local: { get: async () => ({ booruLimit: '1', joyreactorLimit: 'unlimited' }) } } },
  location: {
    pathname: '/tag/genshin-impact/top',
    origin: 'https://joyreactor.cc'
  },
  document: {
    querySelector: selector => {
      if (selector === '.nsfw_sswither') {
        return { classList: { contains: value => value === nsfwMode } };
      }
      return null;
    },
    querySelectorAll: selector => {
      if (selector === 'a[href]') {
        return [{
          textContent: 'Дальше',
          getAttribute: () => '/tag/Asuna%20(Blue%20archive)/24'
        }];
      }
      if (selector === '.content-card.post-card') return visibleCards;
      return [];
    }
  },
  fetch: async (_url, options) => {
    requests.push(JSON.parse(options.body));
    const data = responses.shift();
    return {
      ok: true,
      status: 200,
      headers: { get: () => null },
      json: async () => data
    };
  },
  atob: value => decodedIds[value] || '',
  btoa: value => Buffer.from(value, 'binary').toString('base64'),
  setTimeout: callback => {
    callback();
    return 1;
  },
  Date: FakeDate
});
context.globalThis = context;
context.UDAdapter = {
  register(adapter) {
    registeredAdapter = adapter;
  }
};

new vm.Script(source, { filename: 'joyreactor_content.js' }).runInContext(context);

(async () => {
  const result = await registeredAdapter.actions.fetchBoardPins();

  assert.equal(result.media.length, 3, 'JoyReactor must ignore the shared Booru cap of 1 and include its own unlimited feed results after filtering');
  assert.match(source, /joyreactorLimit/, 'JoyReactor must read its dedicated scan limit setting');
  assert.match(source, /chrome\.storage\.local\.get\(\{ joyreactorLimit:/, 'JoyReactor must load its dedicated scan limit');
  assert.doesNotMatch(source, /settings\.booruLimit/, 'JoyReactor must not read the shared Pinterest+Booru scan limit');
  assert.deepEqual(result.media.map(media => media.pinId), ['105', '102', '104'], 'Visible DOM-only cards must be restored in page order and still pass account filters');
  assert.equal(requests[0].variables.lineType, 'BEST', 'The /top feed must map to PostLineType.BEST');
  assert.equal(requests[0].variables.page, 25, 'The current «Дальше» link to /24 must resolve to API page 25');
  assert.match(requests[1].query, /visiblePost0:\s*node\(id:/, 'DOM-only visible cards must be fetched through GraphQL');
  assert.equal(requests[2].variables.page, 24, 'Pagination must continue toward older posts in descending order');
  assert.doesNotMatch(requests[1].query, /blockedTags/, 'The account block list should only be fetched once');
  assert.match(source, /if \(!Array\.isArray\(blockedTags\)\)/, 'Scanning must stop if the account block list cannot be read');
  assert.match(source, /isNsfwOnly && !postIsNsfw/, 'NSFW-only mode must exclude SFW posts');
  assert.match(source, /isSubscribedToSecretSections = isNsfwOnly \|\| subscribedTags\.some/, 'NSFW-only mode must implicitly include Secret Sections posts');
  assert.match(source, /feed === 'top'.*lineType = 'BEST'/s, 'The /top URL suffix must select BEST');
  assert.match(source, /page--/, 'Older pages must be scanned by decrementing the API page');
  assert.match(source, /seenPageSignatures/, 'Repeated API pages must not create an endless scan loop');
  assert.match(source, /\[500, 502, 503, 504\]\.includes\(response\.status\)/, 'Temporary server errors must use backoff retries');
  assert.match(requests[0].query, /me\s*\{\s*blockedTags/, 'The account blocked-tag list must be requested');
  assert.match(requests[0].query, /subscribedTags\s*\{\s*id\s*name\s*\}/, 'The account subscribed-tag list must be requested');
  assert.match(requests[0].query, /secretSectionsTag:\s*tag\(name:\s*"секретные разделы"\)/, 'The Secret Sections tag ID must be resolved');
  assert.match(source, /!isSubscribedToSecretSections[\s\S]*hasSecretSectionsJoyReactorTag/, 'Secret Sections posts must be excluded when the account is not subscribed');
  assert.match(requests[0].query, /tags\s*\{\s*id\s*name/, 'Post tags must be requested for local filtering');

  // Verify the empty suffix remains GOOD, an explicit /25 starts at API page 25,
  // and SFW-only mode removes NSFW posts.
  requests.length = 0;
  visibleCards = [];
  nsfwMode = 'sfw';
  context.location.pathname = '/tag/genshin-impact/25';
  responses = [
    {
      data: {
        me: { blockedTags: [], subscribedTags: [] },
        secretSectionsTag: { id: 'secret-tag-id', name: 'секретные разделы' },
        tag: {
          postPager: {
            posts: [
              {
                id: 'UG9zdDoxMDM=',
                nsfw: false,
                unsafe: false,
                tags: [],
                seoAttributes: { title: 'SFW post' },
                attributes: [{
                  id: 'UG9zdEF0dHJpYnV0ZVBpY3R1cmU6NTAwMw==',
                  image: { type: 'JPEG', hasVideo: false }
                }]
              },
              {
                id: 'UG9zdDoxMDI=',
                nsfw: true,
                unsafe: false,
                tags: [],
                seoAttributes: { title: 'NSFW post' },
                attributes: [{
                  id: 'UG9zdEF0dHJpYnV0ZVBpY3R1cmU6NTAwMg==',
                  image: { type: 'JPEG', hasVideo: false }
                }]
              }
            ]
          }
        }
      }
    },
    { data: { tag: { postPager: { posts: [] } } } }
  ];

  responses[0].data.tag.postPager.posts.push({
    id: 'UG9zdDoxMDQ=',
    nsfw: false,
    unsafe: false,
    tags: [{ id: 'secret-tag-id', name: 'секретные разделы' }],
    seoAttributes: { title: 'Secret sections post' },
    attributes: [{
      id: 'UG9zdEF0dHJpYnV0ZVBpY3R1cmU6NTAwNA==',
      image: { type: 'JPEG', hasVideo: false }
    }]
  });
  const sfwResult = await registeredAdapter.actions.fetchBoardPins();
  assert.equal(sfwResult.media.length, 1, 'SFW-only and Secret Sections filters must both be applied');
  assert.equal(sfwResult.media[0].pinId, '103', 'SFW-only mode must retain safe posts');
  assert.equal(requests[0].variables.lineType, 'GOOD', 'No feed suffix must select GOOD');
  assert.equal(requests[0].variables.page, 25, 'An explicit /25 URL must start at API page 25');
  assert.equal(requests[1].variables.page, 24, 'The next visible page must map to API page 24');

  // A subscribed account must retain Secret Sections posts.
  requests.length = 0;
  nsfwMode = 'default';
  context.location.pathname = '/tag/genshin-impact/25';
  responses = [
    {
      data: {
        me: {
          blockedTags: [],
          subscribedTags: [{ id: 'secret-tag-id', name: 'секретные разделы' }]
        },
        secretSectionsTag: { id: 'secret-tag-id', name: 'секретные разделы' },
        tag: {
          postPager: {
            posts: [{
              id: 'UG9zdDoxMDQ=',
              nsfw: true,
              unsafe: false,
              tags: [{ id: 'secret-tag-id', name: 'секретные разделы' }],
              seoAttributes: { title: 'Subscribed secret post' },
              attributes: [{
                id: 'UG9zdEF0dHJpYnV0ZVBpY3R1cmU6NTAwNA==',
                image: { type: 'JPEG', hasVideo: false }
              }]
            }]
          }
        }
      }
    },
    { data: { tag: { postPager: { posts: [] } } } }
  ];
  const subscribedResult = await registeredAdapter.actions.fetchBoardPins();
  assert.equal(subscribedResult.media.length, 1, 'Subscribed users must keep Secret Sections posts');
  assert.equal(subscribedResult.media[0].pinId, '104');

  context.location.pathname = '/search/-/tags/genshin';
  await assert.rejects(
    registeredAdapter.actions.fetchBoardPins(),
    /Сканирование поиска JoyReactor пока не поддерживается/,
    'Search pages must not be mistaken for single-tag pages'
  );

  process.stdout.write('JoyReactor feed smoke tests: PASS\n');
})().catch(error => {
  console.error('JoyReactor feed smoke tests: FAIL');
  console.error(error);
  process.exitCode = 1;
});

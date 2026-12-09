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
let visibleCards = [{ querySelector: () => ({ getAttribute: () => '/post/105' }), querySelectorAll: () => [{ currentSrc: 'https://img10.joyreactor.cc/pics/post/Asuna-Bunnysuit-5005.webp' }] }];
let playerVideos = [];
let scanLimit = '1';
let hasNextLink = true;
const context = vm.createContext({
  console: { log() {}, warn() {}, error() {} },
  chrome: { storage: { local: { get: async () => ({ booruLimit: scanLimit }) } } },
  location: {
    pathname: '/tag/genshin-impact/top',
    origin: 'https://joyreactor.cc',
    hostname: 'joyreactor.cc'
  },
  document: {
    querySelector: selector => {
      if (selector === '.nsfw_sswither') {
        return { classList: { contains: value => value === nsfwMode } };
      }
      return null;
    },
    querySelectorAll: selector => {
      if (selector === 'a[href]' && hasNextLink) {
        return [{
          textContent: 'Дальше',
          getAttribute: () => '/tag/Asuna%20(Blue%20archive)/24'
        }];
      }
      if (selector === '.content-card.post-card') return visibleCards;
      if (selector === 'video') return playerVideos;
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

  assert.equal(result.media.length, 1, 'The shared scan limit of 1 must cap JoyReactor results');
  assert.match(source, /chrome\.storage\.local\.get\(\{ booruLimit:/, 'JoyReactor must load the shared Pinterest+Booru scan limit');
  assert.match(source, /settings\.booruLimit/, 'JoyReactor must read the configured shared scan limit');
  assert.doesNotMatch(source, /joyreactorLimit/, 'JoyReactor must not use a separate scan limit setting');
  assert.deepEqual(result.media.map(media => media.pinId), ['105'], 'The shared cap must apply after visible DOM cards are restored and account filters are applied');
  assert.equal(requests[0].variables.lineType, 'BEST', 'The /top feed must map to PostLineType.BEST');
  assert.equal(requests[0].variables.page, 25, 'The current «Дальше» link to /24 must resolve to API page 25');
  assert.match(requests[1].query, /visiblePost0:\s*node\(id:/, 'DOM-only visible cards must be fetched through GraphQL');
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

  // Raise the shared limit for pagination and filtering checks below.
  scanLimit = '500';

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

  // Search results use the same visible post cards but are not a tag.postPager feed.
  requests.length = 0;
  nsfwMode = 'default';
  hasNextLink = false;
  visibleCards = [{ querySelector: () => ({ getAttribute: () => '/post/105' }), querySelectorAll: () => [{ currentSrc: 'https://img10.joyreactor.cc/pics/post/Asuna-Bunnysuit-5005.webp' }] }];
  context.location.pathname = '/search/-/tags/Asuna%20(Blue%20archive)%2CBunnysuit';
  responses = [
    {
      data: {
        me: { blockedTags: [], subscribedTags: [] },
        secretSectionsTag: { id: 'secret-tag-id', name: 'секретные разделы' }
      }
    },
    {
      data: {
        visiblePost0: {
          id: 'UG9zdDoxMDU=',
          nsfw: false,
          unsafe: false,
          tags: [{ id: 'safe-id', name: 'Asuna' }],
          seoAttributes: { title: 'Search result post' },
          attributes: [{
            id: 'UG9zdEF0dHJpYnV0ZVBpY3R1cmU6NTAwNQ==',
            image: { type: 'JPEG', hasVideo: false }
          }]
        }
      }
    }
  ];
  const searchResult = await registeredAdapter.actions.fetchBoardPins();
  assert.equal(searchResult.media.length, 1, 'Search results must be scanned');
  assert.equal(searchResult.media[0].pinId, '105');
  assert.equal(searchResult.media[0].cropBottomRatio, 0.012, 'JoyReactor still images must request a small bottom crop to remove the site yellow watermark');
  assert.ok(searchResult.media[0].url.includes('img1.joyreactor.cc/pics/post/full/Asuna-Bunnysuit-5005.webp'), 'Image downloads must preserve the real slug filename while requesting the clean full-resolution CDN variant');
  assert.ok(requests[0].query.includes('me { blockedTags'), 'Search scanning must still load account filters');
  assert.ok(requests[1].query.includes('visiblePost0: node(id:'), 'Search result post data must be resolved through GraphQL');


  // A single-post page must use the exact video URL exposed by its player.
  requests.length = 0;
  context.location.pathname = '/post/6284076';
  visibleCards = [];
  playerVideos = [{
    getAttribute: () => '',
    querySelectorAll: selector => selector === 'source[src]' ? [
      { getAttribute: () => 'https://img10.joyreactor.cc/pics/post/webm/Asuna-(Blue-archive)-Blue-Archive-Игры-9302584.webm' },
      { getAttribute: () => 'https://img10.joyreactor.cc/pics/post/mp4/Asuna-(Blue-archive)-Blue-Archive-Игры-9302584.mp4' }
    ] : []
  }];
  responses = [{
    data: {
      node: {
        id: 'UG9zdDo2Mjg0MDc2',
        nsfw: false,
        unsafe: false,
        seoAttributes: { title: 'Video post' },
        attributes: [{
          id: 'UG9zdEF0dHJpYnV0ZVBpY3R1cmU6NTAwNg==',
          image: { type: 'WEBM', hasVideo: true }
        }]
      }
    }
  }];
  decodedIds['UG9zdDo2Mjg0MDc2'] = 'Post:6284076';
  decodedIds['UG9zdEF0dHJpYnV0ZVBpY3R1cmU6NTAwNg=='] = 'PostAttributePicture:5006';
  const videoResult = await registeredAdapter.actions.fetchBoardPins();
  assert.equal(videoResult.media.length, 1, 'The single-post video should be included');
  assert.equal(videoResult.media[0].url, 'https://img10.joyreactor.cc/pics/post/webm/Asuna-(Blue-archive)-Blue-Archive-Игры-9302584.webm', 'Video downloads must use the matching exact WEBM source from the single-post player, not a URL synthesized from the post ID');
  assert.equal(videoResult.media[0].fallbackUrl, 'https://img10.joyreactor.cc/pics/post/mp4/Asuna-(Blue-archive)-Blue-Archive-Игры-9302584.mp4', 'The alternate player source must be retained as a fallback');
  assert.equal(videoResult.media[0].type, 'video');

  process.stdout.write('JoyReactor feed smoke tests: PASS\n');
})().catch(error => {
  console.error('JoyReactor feed smoke tests: FAIL');
  console.error(error);
  process.exitCode = 1;
});

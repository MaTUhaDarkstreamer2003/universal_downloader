console.log('[Universal] JoyReactor adapter loaded v0.10.3 (visible feed card recovery)');

let scanCancelled = false;

globalThis.UDAdapter.register({
  id: 'joyreactor',
  actions: {
    fetchBoardPins: () => { scanCancelled = false; return scanJoyReactorApi(); }
  },
  cancel: () => {
    scanCancelled = true;
  }
});

async function scanJoyReactorApi() {
  // Keep JoyReactor on the shared Pinterest/Booru scan limit so the limit selected
  // in Settings consistently applies to every supported feed scanner.
  const settings = await chrome.storage.local.get({ booruLimit: '500' });
  const configuredLimit = String(settings.booruLimit ?? '500');
  const numericLimit = Number(configuredLimit);
  const maxPosts = configuredLimit === 'unlimited' || !Number.isFinite(numericLimit) || numericLimit <= 0
    ? Infinity
    : Math.floor(numericLimit);

  const path = location.pathname.toLowerCase();
  const postMatch = path.match(/^\/post\/(\d+)(?:\/|$)/);
  const targetPostId = postMatch ? postMatch[1] : '';
  let tagName = '';
  let lineType = 'GOOD';
  let isSearchPage = false;
  let searchDocument = document;
  let searchNextUrl = '';
  const visibleImageUrlsByPost = new Map();
  let page = null;
  let hasOlderPage = false;

  if (path.startsWith('/tag/')) {
    const parts = location.pathname.split('/').filter(Boolean);
    tagName = decodeURIComponent(parts[1] || '');

    const tail = parts.slice(2);
    const feed = (tail.find(part => ['new', 'top', 'all'].includes(part.toLowerCase())) || '').toLowerCase();
    if (feed === 'new') lineType = 'NEW';
    else if (feed === 'top') lineType = 'BEST';
    else if (feed === 'all') lineType = 'ALL';

    // JoyReactor displays pages in reverse chronological order.
    // The URL's numeric suffix is the visible page number. The first page
    // has no suffix, so derive its API page from the site's "next/older" link.
    const explicitPage = tail.find(part => /^\d+$/.test(part));
    if (explicitPage) {
      page = Number(explicitPage);
      hasOlderPage = page > 1;
    } else {
      const legacyNextLink = document.querySelector('li.ant-pagination-next a[href]') ||
        document.querySelector('a.ant-pagination-next[href]') ||
        document.querySelector('a[rel="next"][href]');
      // Current JoyReactor markup uses <a class="w-5/12"><button>Дальше</button></a>
      // instead of the Ant Design pagination selectors above.
      const buttonNextLink = Array.from(document.querySelectorAll('a[href]')).find(link =>
        (link.textContent || '').replace(/\\s+/g, ' ').trim().toLocaleLowerCase() === 'дальше'
      );
      const nextLink = legacyNextLink || buttonNextLink;
      const nextHref = nextLink?.getAttribute('href') || '';
      const nextPageMatch = nextHref.match(/\/(\d+)(?:\/rev)?\/?(?:[?#].*)?$/i);
      if (nextPageMatch) {
        page = Number(nextPageMatch[1]) + 1;
        hasOlderPage = page > 1;
      }
    }
  } else if (path.startsWith('/search/')) {
    // Search results are rendered as ordinary post cards, but JoyReactor does
    // not expose the same tag.postPager GraphQL connection for combined searches.
    // Read only cards rendered in the current search page and resolve their full
    // metadata through GraphQL, preserving account filters and hidden-post rules.
    isSearchPage = true;
    const searchParts = location.pathname.split('/').filter(Boolean);
    if (searchParts.length < 2) {
      throw new Error('Не удалось разобрать адрес поиска JoyReactor.');
    }
    searchNextUrl = findJoyReactorNextPageUrl(searchDocument);
  }

  if (!tagName && !targetPostId && !isSearchPage) {
    throw new Error('Откройте страницу тега, результаты поиска или отдельную публикацию JoyReactor.');
  }

  // JoyReactor switcher has three modes: default (all allowed by site),
  // sfw (exclude NSFW), and nsfw (NSFW only).
  const nsfwSwitcher = document.querySelector('.nsfw_sswither');
  const isSfwOnly = Boolean(nsfwSwitcher?.classList.contains('sfw'));
  const isNsfwOnly = Boolean(nsfwSwitcher?.classList.contains('nsfw'));

  const allMedia = [];
  const seenUrls = new Set();
  const blockedTagIds = new Set();
  const blockedTagNames = new Set();
  const seenPageSignatures = new Set();
  const seenPostIds = new Set();
  let accountFiltersLoaded = false;
  let secretSectionsTagId = '';
  let isSubscribedToSecretSections = false;
  let visibleDomPostsLoaded = false;
  // Map each visible post's real image URLs to its GraphQL attributes. JoyReactor
  // filenames contain slugs, so rebuilding them from the numeric attribute ID
  // silently falls back to a watermarked/invalid CDN variant.

  console.log(targetPostId
    ? `[JoyReactor API] Сканируем пост: ${targetPostId}`
    : `[JoyReactor API] Тег: ${tagName}; лента: ${lineType}; API page: ${page ?? 'first'}; NSFW mode: ${isNsfwOnly ? 'only' : isSfwOnly ? 'SFW' : 'default'}`);

  while (allMedia.length < maxPosts) {
    if (scanCancelled) throw cancelledError();

    const accountFiltersQuery = accountFiltersLoaded
      ? ''
      : 'me { blockedTags { id name seoName } subscribedTags { id name } } secretSectionsTag: tag(name: "секретные разделы") { id name }';
    const query = isSearchPage
      ? `{ ${accountFiltersQuery} }`
      : targetPostId
      ? `{
          node(id:"${btoa(`Post:${targetPostId}`)}") {
            ... on Post {
              id
              nsfw
              unsafe
              seoAttributes { title }
              attributes {
                ... on AttributePicture {
                  id
                  image { type width height hasVideo }
                }
              }
            }
          }
        }`
      : `query TagPageQuery($name: String, $lineType: PostLineType!, $page: Int) {
          ${accountFiltersQuery}
          tag(name: $name) {
            postPager(type: $lineType) {
              posts(page: $page) {
                id
                nsfw
                unsafe
                tags {
                  id
                  name
                  seoName
                  mainTag { id name seoName }
                }
                seoAttributes { title }
                attributes {
                  ... on AttributePicture {
                    id
                    image { type width height hasVideo }
                  }
                }
              }
            }
          }
        }`;

    const variables = (targetPostId || isSearchPage) ? undefined : {
      name: tagName,
      lineType,
      page
    };

    const json = isSearchPage && accountFiltersLoaded
      ? { data: {} }
      : await fetchJoyReactorGraphQL(query, variables);
    if (scanCancelled) throw cancelledError();

    if (!targetPostId && !accountFiltersLoaded) {
      const blockedTags = json?.data?.me?.blockedTags;
      const subscribedTags = json?.data?.me?.subscribedTags;
      const secretSectionsTag = json?.data?.secretSectionsTag;
      if (!Array.isArray(blockedTags) || !Array.isArray(subscribedTags) || !secretSectionsTag?.id) {
        const details = (json?.errors || []).map(error => error.message).filter(Boolean).join('; ');
        throw new Error(
          'Не удалось надёжно получить настройки тегов JoyReactor (блокировки и подписки). Сканирование остановлено, чтобы не скачать скрытые публикации.' +
          (details ? ` Детали API: ${details}` : '')
        );
      }
      for (const tag of blockedTags) {
        if (tag?.id) blockedTagIds.add(String(tag.id));
        for (const value of [tag?.name, tag?.seoName]) {
          const normalized = normalizeJoyReactorTag(value);
          if (normalized) blockedTagNames.add(normalized);
        }
      }
      const secretTagId = String(secretSectionsTag.id);
      const secretTagName = normalizeJoyReactorTag(secretSectionsTag.name || 'секретные разделы');
      // The site's NSFW-only switcher implicitly enables Secret Sections
      // for the current feed, even when the account subscription list says otherwise.
      isSubscribedToSecretSections = isNsfwOnly || subscribedTags.some(tag =>
        String(tag?.id || '') === secretTagId ||
        normalizeJoyReactorTag(tag?.name) === secretTagName
      );
      secretSectionsTagId = secretTagId;
      accountFiltersLoaded = true;
      console.log(`[JoyReactor API] Загружено заблокированных тегов: ${blockedTagIds.size || blockedTagNames.size}; подписка на «Секретные разделы»: ${isSubscribedToSecretSections ? 'есть' : 'нет'}`);
    }

    if (json?.errors?.length && !json?.data?.node && !json?.data?.tag) {
      throw new Error(json.errors.map(error => error.message).join('; '));
    }

    // On a single-post page GraphQL provides media metadata, but not the player's CDN URL.
    if (targetPostId && !visibleDomPostsLoaded) {
      visibleDomPostsLoaded = true;
      collectSingleJoyReactorPlayerMediaUrls(document, targetPostId, visibleImageUrlsByPost);
    }

    let posts = isSearchPage
      ? await fetchVisibleJoyReactorTagPosts(searchDocument, visibleImageUrlsByPost)
      : targetPostId
      ? (json?.data?.node ? [json.data.node] : [])
      : json?.data?.tag?.postPager?.posts;

    // The current JoyReactor page can render visible cards that are absent
    // from tag.postPager.posts (notably cards above the "Скрыто постов" banner).
    // Recover only cards actually present in the DOM, then ask GraphQL for their
    // full post data so the normal NSFW / blocked-tag / Secret Sections filters
    // still apply. Hidden posts have no .content-card.post-card in the DOM.
    if (!targetPostId && !isSearchPage && !visibleDomPostsLoaded) {
      visibleDomPostsLoaded = true;
      try {
        const visiblePosts = await fetchVisibleJoyReactorTagPosts(document, visibleImageUrlsByPost);
        if (visiblePosts.length) {
          const visibleIds = new Set(visiblePosts.map(post => post.id).filter(Boolean));
          posts = [
            ...visiblePosts,
            ...(Array.isArray(posts) ? posts.filter(post => !visibleIds.has(post?.id)) : [])
          ];
          console.log(`[JoyReactor API] Восстановлено видимых карточек из DOM: ${visiblePosts.length}.`);
        }
      } catch (error) {
        console.warn('[JoyReactor API] Не удалось дополнить ленту видимыми карточками DOM:', error?.message || error);
      }
    }

    if (!posts || posts.length === 0) {
      console.log('[JoyReactor API] Посты закончились.');
      break;
    }

    const pagePostIds = posts.map(post => post?.id).filter(Boolean);
    const pageSignature = pagePostIds.join('|');
    if (pageSignature && seenPageSignatures.has(pageSignature)) {
      throw new Error(`JoyReactor повторно вернул страницу ${page}. Сканирование остановлено, чтобы не зациклить запросы и не перегружать сайт.`);
    }
    if (pageSignature) seenPageSignatures.add(pageSignature);

    console.log(`[JoyReactor API] Страница ${page}: получено ${posts.length} постов.`);

    for (const post of posts) {
      if (post?.id && seenPostIds.has(post.id)) continue;
      if (post?.id) seenPostIds.add(post.id);
      if (allMedia.length >= maxPosts) break;

      const postIsNsfw = Boolean(post.nsfw || post.unsafe);
      if (isSfwOnly && postIsNsfw) continue;
      if (isNsfwOnly && !postIsNsfw) continue;
      if (!targetPostId && hasBlockedJoyReactorTag(post.tags, blockedTagIds, blockedTagNames)) continue;
      if (!targetPostId && !isSubscribedToSecretSections &&
          hasSecretSectionsJoyReactorTag(post.tags, secretSectionsTagId)) continue;

      const postId = atob(post.id).replace('Post:', '');
      let title = post.seoAttributes?.title || `jr_post_${postId}`;
      title = title.split(' :: ')[0].substring(0, 80).replace(/[^a-zA-Z0-9_а-яА-ЯёЁ -]/g, '_');

      const attrs = post.attributes || [];
      for (let i = 0; i < attrs.length; i++) {
        if (allMedia.length >= maxPosts) break;
        const attr = attrs[i];
        if (!attr.image) continue;

        const decodedAttrId = atob(attr.id);
        const picId = decodedAttrId
          .replace('PostAttributePicture:', '')
          .replace('CommentAttributePicture:', '');

        const type = (attr.image.type || '').toUpperCase();
        const hasVideo = attr.image.hasVideo;

        let ext = 'jpeg';
        let mediaType = 'image';
        let folder = 'full';

        if (type === 'GIF') {
          ext = 'gif';
          folder = '';
        } else if (type === 'WEBM' || hasVideo) {
          ext = 'webm';
          mediaType = 'video';
          folder = 'webm';
        } else if (type === 'MP4') {
          ext = 'mp4';
          mediaType = 'video';
          folder = 'mp4';
        }

        const visibleMediaUrls = visibleImageUrlsByPost.get(postId) || [];
        const visibleMediaUrl = visibleMediaUrls[i] || '';
        // A single-post player exposes the real CDN URLs in nested <source> elements.
        // Prefer the source matching GraphQL's media type (WEBM/MP4), not the post ID.
        const preferredVideoPath = type === 'MP4' ? '/mp4/' : '/webm/';
        const videoSourceUrls = mediaType === 'video' ? visibleMediaUrls.filter(isJoyReactorVideoUrl) : [];
        const directVideoUrl = mediaType === 'video'
          ? videoSourceUrls.find(candidate => new URL(candidate, location.origin).pathname.toLowerCase().includes(preferredVideoPath)) || videoSourceUrls[0] || (isJoyReactorVideoUrl(visibleMediaUrl) ? visibleMediaUrl : '')
          : '';
        const fallbackVideoUrl = directVideoUrl
          ? videoSourceUrls.find(candidate => candidate !== directVideoUrl) || ''
          : '';
        const cleanOriginalUrl = mediaType === 'image' && visibleMediaUrl
          ? getJoyReactorCleanOriginalUrl(visibleMediaUrl)
          : '';
        const imageHost = location.hostname;
        const cdnHost = `img1.${imageHost}`;
        const fallbackUrl = folder === ''
          ? `https://${cdnHost}/pics/post/post-${picId}.${ext}`
          : `https://${cdnHost}/pics/post/${folder}/post-${picId}.${ext}`;
        const url = directVideoUrl || cleanOriginalUrl || fallbackUrl;
        const previewUrl = `https://img10.reactor.cc/pics/post/post-${picId}.jpeg`;

        if (!seenUrls.has(url)) {
          seenUrls.add(url);
          allMedia.push({
            url,
            ...(fallbackVideoUrl ? { fallbackUrl: fallbackVideoUrl } : {}),
            previewUrl: type === 'GIF' ? url : previewUrl,
            type: mediaType,
            pinId: postId,
            id: `jr_${postId}_${i}`,
            title,
            pinUrl: `${location.origin}/post/${postId}`,
            boardName: tagName || `post-${postId}`,
            mediaIndex: i,
            cropBottomRatio: mediaType === 'image' && type !== 'GIF' ? 0.012 : 0,
            mediaCount: attrs.length,
            isCarousel: attrs.length > 1
          });
        }
      }
    }

    if (targetPostId) break;

    if (isSearchPage) {
      if (!searchNextUrl) break;
      // Search results are HTML-paginated rather than exposed through the tag API.
      // Keep the user's session cookies so account-specific visible results match the page.
      await waitForJoyReactorNextPage(3000 + Math.floor(Math.random() * 3001));
      const pageResponse = await fetch(searchNextUrl, { credentials: 'include' });
      if (!pageResponse.ok) throw new Error(`Не удалось открыть следующую страницу поиска JoyReactor: HTTP ${pageResponse.status}`);
      const pageHtml = await pageResponse.text();
      searchDocument = new DOMParser().parseFromString(pageHtml, 'text/html');
      searchNextUrl = findJoyReactorNextPageUrl(searchDocument);
      continue;
    }

    if (!hasOlderPage || page === null || page <= 1) break;
    page--;
    // У API Реактора строгие лимиты. Делаем паузу 3–6 секунд между страницами.
    await waitForJoyReactorNextPage(3000 + Math.floor(Math.random() * 3001));
  }

  if (allMedia.length === 0) {
    throw new Error('Медиа не найдены: возможно, публикации скрыты режимом SFW/NSFW или заблокированными тегами.');
  }

  return {
    media: allMedia,
    stats: {
      uniqueMedia: allMedia.length,
      uniqueImages: allMedia.filter(media => media.type === 'image').length,
      uniqueVideos: allMedia.filter(media => media.type === 'video').length,
      boardPinCount: allMedia.length
    }
  };
}

function findJoyReactorNextPageUrl(rootDocument) {
  const links = Array.from(rootDocument.querySelectorAll('a[href]'));
  const next = links.find(link =>
    (link.textContent || '').replace(/\\s+/g, ' ').trim().toLocaleLowerCase() === 'дальше'
  );
  const href = next?.getAttribute('href') || '';
  if (!href) return '';
  try {
    const url = new URL(href, location.origin);
    return url.origin === location.origin ? url.href : '';
  } catch {
    return '';
  }
}

function getJoyReactorCleanOriginalUrl(sourceUrl) {
  try {
    const url = new URL(sourceUrl, location.origin);
    if (!/(^|\.)joyreactor\.(?:cc|com)$/i.test(url.hostname)) return '';
    url.hostname = url.hostname.replace(/^img\d+\./i, 'img1.');
    if (url.pathname.includes('/pics/post/') && !url.pathname.includes('/pics/post/full/')) {
      url.pathname = url.pathname.replace('/pics/post/', '/pics/post/full/');
    }
    return url.href;
  } catch {
    return '';
  }
}

function collectVisibleJoyReactorMediaUrls(rootDocument = document, mediaUrlMap = new Map()) {
  const cards = Array.from(rootDocument.querySelectorAll('.content-card.post-card'));
  for (const card of cards) {
    const postLink = card.querySelector('a[href^="/post/"]');
    const href = postLink?.getAttribute('href') || '';
    const match = href.match(/^\/post\/(\d+)(?:\/|$)/);
    if (!match) continue;

    // Preserve DOM order: GraphQL attributes use the same order as rendered media.
    const mediaUrls = Array.from(card.querySelectorAll(
      'img[src*="/pics/post/"], video[src], video source[src], source[src]'
    )).map(media => media.currentSrc || media.src || media.getAttribute('src') || '')
      .filter((url, index, urls) => {
        if (!url || urls.indexOf(url) !== index) return false;
        try {
          const parsed = new URL(url, location.origin);
          return /(^|\.)joyreactor\.(?:cc|com)$/i.test(parsed.hostname) &&
            (/\/pics\/post\//i.test(parsed.pathname) || /\/(?:webm|mp4)\//i.test(parsed.pathname));
        } catch { return false; }
      });
    mediaUrlMap.set(match[1], mediaUrls);
  }
  return mediaUrlMap;
}

function collectSingleJoyReactorPlayerMediaUrls(rootDocument, postId, mediaUrlMap) {
  const urls = [];
  for (const video of Array.from(rootDocument.querySelectorAll('video'))) {
    const sources = Array.from(video.querySelectorAll('source[src]'));
    // Prefer the browser-resolved URL: source.getAttribute('src') may contain
    // raw non-ASCII characters, while source.src returns the correctly encoded
    // absolute URL that the browser actually requests when opening the video.
    const candidates = sources.length
      ? sources.map(source => source.src || source.getAttribute('src') || '')
      : [video.currentSrc || video.src || video.getAttribute('src') || ''];
    for (const candidate of candidates) {
      if (candidate && isJoyReactorVideoUrl(candidate) && !urls.includes(candidate)) urls.push(candidate);
    }
  }
  if (urls.length) mediaUrlMap.set(String(postId), urls);
  return mediaUrlMap;
}

function isJoyReactorVideoUrl(sourceUrl) {
  try {
    const url = new URL(sourceUrl, location.origin);
    return /(^|\.)joyreactor\.(?:cc|com)$/i.test(url.hostname) &&
      /\/(?:webm|mp4)\//i.test(url.pathname);
  } catch { return false; }
}
async function fetchVisibleJoyReactorTagPosts(rootDocument = document, imageUrlMap = new Map()) {
  const cards = Array.from(rootDocument.querySelectorAll('.content-card.post-card'));
  const postIds = [];
  const seenIds = new Set();
  collectVisibleJoyReactorMediaUrls(rootDocument, imageUrlMap);

  for (const card of cards) {
    const postLink = card.querySelector('a[href^="/post/"]');
    const href = postLink?.getAttribute('href') || '';
    const match = href.match(/^\/post\/(\d+)(?:\/|$)/);
    if (match && !seenIds.has(match[1])) {
      seenIds.add(match[1]);
      postIds.push(match[1]);
    }
  }

  if (!postIds.length) return [];

  const fields = `... on Post {
    id
    nsfw
    unsafe
    tags {
      id
      name
      seoName
      mainTag { id name seoName }
    }
    seoAttributes { title }
    attributes {
      ... on AttributePicture {
        id
        image { type width height hasVideo }
      }
    }
  }`;
  const aliases = postIds.map((id, index) =>
    `visiblePost${index}: node(id:"${btoa(`Post:${id}`)}") { ${fields} }`
  );
  const query = `query VisibleTagFeedPosts { ${aliases.join(' ')} }`;
  const json = await fetchJoyReactorGraphQL(query);
  return postIds.map((_id, index) => json?.data?.[`visiblePost${index}`]).filter(post => post?.id);
}

async function fetchJoyReactorGraphQL(query, variables) {
  const maxAttempts = 3;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    if (scanCancelled) throw cancelledError();

    let response;
    try {
      response = await fetch('https://api.joyreactor.cc/graphql', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(variables ? { query, variables } : { query }),
        credentials: 'include'
      });
    } catch (error) {
      if (attempt === maxAttempts - 1) {
        throw new Error(`Не удалось связаться с JoyReactor после нескольких попыток: ${error?.message || error}`);
      }
      const delay = Math.min(15000 * (2 ** attempt), 120000);
      console.warn(`[JoyReactor API] Ошибка сети. Повтор через ${Math.round(delay / 1000)} сек.`);
      await waitForJoyReactorNextPage(delay);
      continue;
    }

    if (response.status === 429 || [500, 502, 503, 504].includes(response.status)) {
      if (attempt === maxAttempts - 1) {
        throw new Error('JoyReactor продолжает ограничивать или отклонять запросы. Сканирование остановлено; подождите несколько минут и попробуйте снова.');
      }
      const retryAfter = Number(response.headers.get('Retry-After'));
      const delay = response.status === 429 && Number.isFinite(retryAfter) && retryAfter > 0
        ? Math.min(retryAfter * 1000, 300000)
        : Math.min(15000 * (2 ** attempt), 120000);
      console.warn(`[JoyReactor API] HTTP ${response.status}. Повтор через ${Math.round(delay / 1000)} сек.`);
      await waitForJoyReactorNextPage(delay);
      continue;
    }

    if (!response.ok) throw new Error(`JoyReactor API Error: HTTP ${response.status}`);

    const json = await response.json();
    const errors = json?.errors || [];
    const rateLimitError = errors.some(error => /rate.?limit|too many requests|try again later/i.test(error.message || ''));

    if (rateLimitError && attempt < maxAttempts - 1) {
      const delay = 15000 * (2 ** attempt);
      console.warn(`[JoyReactor API] Лимит GraphQL. Повтор через ${Math.round(delay / 1000)} сек.`);
      await waitForJoyReactorNextPage(delay);
      continue;
    }

    if (rateLimitError) {
      throw new Error('JoyReactor временно ограничил запросы. Подождите несколько минут и попробуйте снова.');
    }

    return json;
  }

  throw new Error('Не удалось получить ответ от JoyReactor API.');
}

async function waitForJoyReactorNextPage(ms) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (scanCancelled) throw cancelledError();
    await new Promise(resolve => setTimeout(resolve, Math.min(250, end - Date.now())));
  }
}

function normalizeJoyReactorTag(value) {
  return String(value || '').trim().toLocaleLowerCase();
}

function hasBlockedJoyReactorTag(postTags, blockedIds, blockedNames) {
  if (!blockedIds.size && !blockedNames.size) return false;
  if (!Array.isArray(postTags)) return true;

  return postTags.some(tag => {
    const candidates = [tag, tag?.mainTag].filter(Boolean);
    return candidates.some(candidate => {
      if (candidate.id && blockedIds.has(String(candidate.id))) return true;
      return [candidate.name, candidate.seoName]
        .map(normalizeJoyReactorTag)
        .some(name => name && blockedNames.has(name));
    });
  });
}

function hasSecretSectionsJoyReactorTag(postTags, secretTagId) {
  // When the account is not subscribed, missing tag data must fail closed:
  // otherwise a secret-section post could slip into the download list.
  if (!Array.isArray(postTags)) return true;

  return postTags.some(tag => {
    const candidates = [tag, tag?.mainTag].filter(Boolean);
    return candidates.some(candidate =>
      (candidate.id && String(candidate.id) === String(secretTagId)) ||
      ['секретные разделы', 'secret sections'].includes(normalizeJoyReactorTag(candidate.name)) ||
      ['секретные-разделы', 'secret-sections'].includes(normalizeJoyReactorTag(candidate.seoName))
    );
  });
}

function cancelledError() {
  const err = new Error('Операция остановлена.');
  err.name = 'PBD_CANCELLED';
  return err;
}

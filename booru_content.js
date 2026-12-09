console.log('[Universal] Booru adapter loaded v0.4.0 (Rule34 throttling + e621/e926)');

let scanCancelled = false;
let activeController = null;
const rule34Controllers = new Set();

globalThis.UDAdapter.register({
  id: 'booru',
  actions: {
    fetchBoardPins: () => { scanCancelled = false; return scanBooru(); }
  },
  cancel: () => {
    scanCancelled = true;
    try { activeController?.abort(); } catch {}
    for (const controller of rule34Controllers) {
      try { controller.abort(); } catch {}
    }
  }
});

async function scanBooru() {
  // This is the shared Pinterest+Booru media cap exposed in Settings; do not reuse it for other adapters.
  const settings = await chrome.storage.local.get({ booruLimit: '500' });
  const maxPosts = settings.booruLimit === 'unlimited' ? Infinity : Number(settings.booruLimit);
  
  const host = location.hostname;
  const params = new URLSearchParams(location.search);
  const tags = params.get('tags') || '';
  
  let engine = 'unknown';
  let isGelbooruFamily = false;
  let isE621Family = false;
  
  if (host === 'e621.net' || host.endsWith('.e621.net') || host === 'e926.net' || host.endsWith('.e926.net')) {
    engine = 'e621';
    isE621Family = true;
  } else if (host.includes('donmai.us') || host.includes('safebooru.donmai.us')) {
    engine = 'danbooru';
  } else if (host.match(/gelbooru\.com|safebooru\.org|xbooru\.com|realbooru\.com|tbib\.org|hypnohub\.net/)) {
    engine = 'gelbooru';
    isGelbooruFamily = true;
  } else if (host.includes('rule34.xxx')) {
    engine = 'rule34';
    isGelbooruFamily = true;
  } else if (host.match(/yande\.re|konachan\.com|konachan\.net/)) {
    engine = 'moebooru';
  } else {
    throw new Error(navigator.language.startsWith('ru') ? 'Сайт не поддерживается.' : 'Unsupported Booru site.');
  }

  // Rule34 now requires authentication for its DAPI endpoint. Use the public
  // search/post HTML pages instead; leave the API-based adapters unchanged.
  if (engine === 'rule34') {
    return scanRule34(tags, maxPosts);
  }

  const allMedia = [];
  const seenIds = new Set();
  let page = isGelbooruFamily ? 0 : 1;
  const limitPerPage = isGelbooruFamily ? 100 : (isE621Family ? 200 : 200); 

  while (allMedia.length < maxPosts) {
    if (scanCancelled) throw cancelledError();

    let apiUrl = '';
    if (engine === 'e621') {
      // e621/e926 support the posts JSON endpoint. The _client query parameter
      // identifies browser clients because extensions cannot set User-Agent.
      apiUrl = `${location.origin}/posts.json?tags=${encodeURIComponent(tags)}&page=${page}&limit=${limitPerPage}&_client=${encodeURIComponent('UniversalDownloader/0.31.0')}`;
    } else if (engine === 'danbooru' || engine === 'moebooru') {
      const endpoint = engine === 'danbooru' ? '/posts.json' : '/post.json';
      apiUrl = `${location.origin}${endpoint}?tags=${encodeURIComponent(tags)}&page=${page}&limit=${limitPerPage}`;
    } else if (isGelbooruFamily) {
      // Rule34 требует обращения строго к api.rule34.xxx
      const baseUrl = engine === 'rule34' ? 'https://api.rule34.xxx' : location.origin;
      apiUrl = `${baseUrl}/index.php?page=dapi&s=post&q=index&json=1&tags=${encodeURIComponent(tags)}&pid=${page}&limit=${limitPerPage}`;
    }

    activeController = new AbortController();
    const response = await fetch(apiUrl, { signal: activeController.signal });
    if (!response.ok) {
      // Gelbooru may deny anonymous DAPI requests (HTTP 401) while its
      // regular HTML search and post pages remain available to the browser.
      // Fall back to parsing those pages instead of failing the whole scan.
      if (engine === 'gelbooru' && (host === 'gelbooru.com' || host.endsWith('.gelbooru.com')) && response.status === 401) {
        return scanGelbooruHtml(tags, maxPosts);
      }
      throw new Error(`API Error: ${response.status}`);
    }

    const text = await response.text();
    let data;
    try {
      data = JSON.parse(text);
      if (data && data.post) data = data.post;
      if (data && Array.isArray(data.posts)) data = data.posts; 
    } catch (e) {
      if (text.includes('<posts') || text.includes('<?xml')) {
        const parser = new DOMParser();
        const xmlDoc = parser.parseFromString(text, "text/xml");
        const posts = xmlDoc.getElementsByTagName("post");
        data = [];
        for (let i = 0; i < posts.length; i++) {
          const p = posts[i];
          const postObj = {};
          for (const attr of p.attributes) {
            postObj[attr.name] = attr.value;
          }
          data.push(postObj);
        }
      } else {
        throw new Error(navigator.language.startsWith('ru') ? "API не вернул поддерживаемый формат (ожидался JSON или XML)." : "API did not return a supported format (JSON or XML expected).");
      }
    }

    if (!Array.isArray(data) || data.length === 0) break;

    for (const post of data) {
      if (allMedia.length >= maxPosts) break;
      if (!post.id || seenIds.has(post.id)) continue;
      
      let fileUrl = post.file_url || post.large_file_url || post.sample_url || post.file?.url || post.sample?.url;
      if (!fileUrl && post.image) {
        if (post.directory) {
          fileUrl = `https://${host}/images/${post.directory}/${post.image}`;
        } else {
          fileUrl = `https://${host}/images/${post.image}`;
        }
      }
      if (!fileUrl) continue;
      
      seenIds.add(post.id);
      
      let previewUrl = post.preview_file_url || post.preview_url || post.preview?.url || post.sample?.url;
      if (!previewUrl && post.image) {
        if (post.directory) {
          previewUrl = `https://${host}/thumbnails/${post.directory}/thumbnail_${post.image}`;
        }
      }
      previewUrl = previewUrl || fileUrl;
      
      if (fileUrl.startsWith('//')) {
        fileUrl = `https:${fileUrl}`;
      } else if (fileUrl.startsWith('/')) {
        fileUrl = `${location.origin}${fileUrl}`;
      }
      
      if (previewUrl.startsWith('//')) {
        previewUrl = `https:${previewUrl}`;
      } else if (previewUrl.startsWith('/')) {
        previewUrl = `${location.origin}${previewUrl}`;
      }

      const ext = (post.file?.ext || fileUrl.split('?')[0].split('.').pop() || '').toLowerCase();
      const type = ['mp4', 'webm', 'mov', 'm4v'].includes(ext) ? 'video' : 'image';
      const e621Tags = post.tags && typeof post.tags === 'object'
        ? ['general', 'species', 'character', 'copyright', 'artist', 'meta'].flatMap(group => Array.isArray(post.tags[group]) ? post.tags[group] : []).join(' ')
        : '';
      const titleTags = String(post.tag_string_character || e621Tags || post.tags || engine).substring(0, 100).replace(/[^a-zA-Z0-9_]/g, '_');
      
      allMedia.push({
        url: fileUrl,
        previewUrl: previewUrl,
        type: type,
        pinId: String(post.id),
        id: `${engine}_${post.id}`,
        title: titleTags,
        pinUrl: engine === 'e621' ? `${location.origin}/posts/${post.id}` : `${location.origin}/index.php?page=post&s=view&id=${post.id}`, 
        boardName: tags || 'Booru Search',
        mediaIndex: 0,
        mediaCount: 1,
        isCarousel: false
      });
    }
    
    page++;
    await new Promise(r => setTimeout(r, isE621Family ? 550 : 300));
  }

  if (allMedia.length === 0) {
      const lang = navigator.language.startsWith('ru') ? 'ru' : 'en';
      throw new Error(lang === 'ru' ? 'По данным тегам ничего не найдено.' : 'No media found for these tags.');
  }

  return { 
    media: allMedia, 
    stats: {
      uniqueMedia: allMedia.length,
      uniqueImages: allMedia.filter(m => m.type === 'image').length,
      uniqueVideos: allMedia.filter(m => m.type === 'video').length,
      boardPinCount: allMedia.length
    }
  };
}

function cancelledError() {
  const lang = navigator.language.startsWith('ru') ? 'ru' : 'en';
  const err = new Error(lang === 'ru' ? 'Операция остановлена.' : 'Scan cancelled.');
  err.name = 'PBD_CANCELLED';
  return err;
}


// Prefer Rule34's authenticated JSON API when the user has configured their
// own credentials. One API response can contain up to 1000 posts, avoiding
// the old HTML fallback's one-request-per-post discovery loop.
async function scanRule34(tags, maxPosts) {
  const settings = await chrome.storage.local.get({
    rule34ApiKey: '',
    rule34UserId: ''
  });
  const apiKey = String(settings.rule34ApiKey || '').trim();
  const userId = String(settings.rule34UserId || '').trim();

  if (!apiKey && !userId) return scanRule34Html(tags, maxPosts);
  if (!apiKey || !userId) {
    throw new Error(navigator.language.startsWith('ru')
      ? 'Для Rule34 нужно заполнить и API Key, и User ID в настройках.'
      : 'Rule34 requires both API Key and User ID in Settings.');
  }

  const allMedia = [];
  const seenIds = new Set();
  const lang = navigator.language.startsWith('ru') ? 'ru' : 'en';
  const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
  let page = 0;

  while (allMedia.length < maxPosts) {
    if (scanCancelled) throw cancelledError();
    // Rule34 documents a 60-requests-per-minute API limit.
    if (page > 0) await sleep(1100);
    if (scanCancelled) throw cancelledError();

    const remaining = maxPosts === Infinity ? 1000 : Math.min(1000, maxPosts - allMedia.length);
    const params = new URLSearchParams({
      page: 'dapi',
      s: 'post',
      q: 'index',
      json: '1',
      tags: tags,
      limit: String(remaining),
      pid: String(page),
      api_key: apiKey,
      user_id: userId
    });
    const controller = new AbortController();
    activeController = controller;
    let response;
    try {
      response = await fetch('https://api.rule34.xxx/index.php?' + params.toString(), {
        signal: controller.signal,
        credentials: 'omit'
      });
    } catch (error) {
      if (scanCancelled || error?.name === 'AbortError') throw cancelledError();
      throw new Error(lang === 'ru'
        ? 'Не удалось обратиться к API Rule34: ' + (error?.message || error)
        : 'Could not reach the Rule34 API: ' + (error?.message || error));
    } finally {
      if (activeController === controller) activeController = null;
    }

    if (!response.ok) {
      throw new Error(lang === 'ru'
        ? 'API Rule34 вернул HTTP ' + response.status + '. Проверьте доступ и API-ключ.'
        : 'Rule34 API returned HTTP ' + response.status + '. Check access and API credentials.');
    }

    const body = await response.text();
    let data;
    try {
      data = JSON.parse(body);
    } catch {
      throw new Error(lang === 'ru'
        ? 'API Rule34 вернул некорректный ответ. Проверьте API-ключ и User ID.'
        : 'Rule34 API returned an invalid response. Check the API key and User ID.');
    }
    if (data && data.post) data = data.post;
    if (data && Array.isArray(data.posts)) data = data.posts;
    if (!Array.isArray(data)) {
      const apiMessage = String(data?.message || data?.error || body).slice(0, 180);
      throw new Error(lang === 'ru' ? 'Ошибка API Rule34: ' + apiMessage : 'Rule34 API error: ' + apiMessage);
    }
    if (data.length === 0) break;

    for (const post of data) {
      if (allMedia.length >= maxPosts) break;
      const id = String(post.id || '');
      if (!id || seenIds.has(id)) continue;

      let fileUrl = post.file_url || post.large_file_url || post.sample_url || '';
      if (!fileUrl) continue;
      if (fileUrl.startsWith('//')) fileUrl = 'https:' + fileUrl;
      else if (fileUrl.startsWith('/')) fileUrl = 'https://rule34.xxx' + fileUrl;

      let previewUrl = post.preview_url || post.preview_file_url || post.sample_url || fileUrl;
      if (previewUrl.startsWith('//')) previewUrl = 'https:' + previewUrl;
      else if (previewUrl.startsWith('/')) previewUrl = 'https://rule34.xxx' + previewUrl;

      seenIds.add(id);
      let ext = '';
      try { ext = new URL(fileUrl).pathname.split('.').pop().toLowerCase(); } catch {}
      const type = ['mp4', 'webm', 'mov', 'm4v'].includes(ext) ? 'video' : 'image';
      const tagText = String(post.tags || post.tag_string || tags || 'Rule34');
      const titleTags = tagText.substring(0, 100).replace(/[^a-zA-Z0-9_]+/g, '_').replace(/^_+|_+$/g, '') || 'Rule34';

      allMedia.push({
        url: fileUrl,
        previewUrl: previewUrl,
        type: type,
        pinId: id,
        id: 'rule34_' + id,
        title: titleTags,
        pinUrl: 'https://rule34.xxx/index.php?page=post&s=view&id=' + encodeURIComponent(id),
        boardName: tags || 'Rule34 Search',
        mediaIndex: 0,
        mediaCount: 1,
        isCarousel: false
      });
    }

    if (data.length < remaining || allMedia.length >= maxPosts) break;
    page++;
  }

  if (allMedia.length === 0) {
    throw new Error(lang === 'ru'
      ? 'API Rule34 не вернул медиа. Проверьте теги, API-ключ и User ID.'
      : 'Rule34 API returned no media. Check the tags, API key and User ID.');
  }

  return {
    media: allMedia,
    stats: {
      uniqueMedia: allMedia.length,
      uniqueImages: allMedia.filter(item => item.type === 'image').length,
      uniqueVideos: allMedia.filter(item => item.type === 'video').length,
      boardPinCount: allMedia.length
    }
  };
}


async function scanRule34Html(tags, maxPosts) {
  const allMedia = [];
  const seenIds = new Set();
  const seenPages = new Set();
  const lang = navigator.language.startsWith('ru') ? 'ru' : 'en';
  const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

  // Always start from the tag-search page, even if the user opened a post page.
  const searchUrl = new URL(location.href);
  searchUrl.searchParams.set('page', 'post');
  searchUrl.searchParams.set('s', 'list');
  searchUrl.searchParams.delete('id');
  if (tags) searchUrl.searchParams.set('tags', tags);
  searchUrl.searchParams.delete('pid');

  let nextRule34RequestAt = 0;
  async function waitForRule34Slot() {
    const now = Date.now();
    const startAt = Math.max(now, nextRule34RequestAt);
    nextRule34RequestAt = startAt + 500; // at most about 2 requests/second
    if (startAt > now) await sleep(startAt - now);
    if (scanCancelled) throw cancelledError();
  }

  async function fetchHtml(url) {
    if (scanCancelled) throw cancelledError();
    let lastError = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      await waitForRule34Slot();
      const controller = new AbortController();
      rule34Controllers.add(controller);
      let response;
      try {
        response = await fetch(url, {
          signal: controller.signal,
          credentials: 'same-origin'
        });
        if ((response.status === 429 || response.status === 503) && attempt < 2) {
          const retryHeader = Number(response.headers.get('Retry-After'));
          const backoff = Number.isFinite(retryHeader) && retryHeader > 0
            ? Math.min(retryHeader * 1000, 60000)
            : (3000 * (attempt + 1));
          await sleep(backoff);
          continue;
        }
        if (!response.ok) {
          throw new Error(lang === 'ru'
            ? `Rule34 вернул HTTP ${response.status}.`
            : `Rule34 returned HTTP ${response.status}.`);
        }
        const body = await response.text();
        if (/too many requests|rate.?limit|slow down|please wait/i.test(body.slice(0, 1200)) && attempt < 2) {
          await sleep(5000 * (attempt + 1));
          continue;
        }
        return body;
      } catch (error) {
        if (scanCancelled || error?.name === 'AbortError') throw cancelledError();
        lastError = error;
        if (attempt < 2 && /HTTP 429|HTTP 503/i.test(String(error?.message || error))) {
          await sleep(3000 * (attempt + 1));
          continue;
        }
        throw new Error(lang === 'ru'
          ? `Не удалось открыть страницу Rule34: ${error?.message || error}`
          : `Could not fetch Rule34 page: ${error?.message || error}`);
      } finally {
        rule34Controllers.delete(controller);
      }
    }
    throw lastError || new Error('Rule34 request failed after retries');
  }

  function parseHtml(html) {
    return new DOMParser().parseFromString(html, 'text/html');
  }

  function getPostLinks(doc) {
    const result = [];
    const ids = new Set();
    for (const anchor of doc.querySelectorAll('a[href*="page=post"][href*="s=view"]')) {
      const url = new URL(anchor.href, location.origin);
      const id = url.searchParams.get('id');
      if (!id || ids.has(id)) continue;
      ids.add(id);
      result.push({ id, url: url.href });
    }
    return result;
  }

  function getNextPage(doc, currentUrl, postCount) {
    const next = doc.querySelector('#paginator a[alt="next"], #paginator a[rel="next"], a[rel="next"]');
    if (next?.href) return new URL(next.href, location.origin).href;

    // Rule34's standard result pages contain 42 posts; use pid only as a
    // fallback if the paginator markup changes.
    if (postCount >= 42) {
      const url = new URL(currentUrl);
      const pid = Number(url.searchParams.get('pid') || 0);
      url.searchParams.set('pid', String(pid + postCount));
      return url.href;
    }
    return null;
  }

  function absoluteMediaUrl(raw, postUrl) {
    if (!raw) return '';
    try { return new URL(raw.trim(), postUrl).href; }
    catch { return ''; }
  }

  function extensionOf(url) {
    try {
      return new URL(url).pathname.split('.').pop().toLowerCase();
    } catch { return ''; }
  }

  async function extractPost(post) {
    const html = await fetchHtml(post.url);
    const doc = parseHtml(html);
    const image = doc.querySelector('#image');
    const video = doc.querySelector('video#gelcomVideoPlayer, video, #gelcomVideoPlayer video');
    const source = doc.querySelector('video source[src], #gelcomVideoPlayer source[src], source[src]');

    let rawFile = '';
    let typeHint = '';
    if (source?.getAttribute('src')) {
      rawFile = source.getAttribute('src');
      typeHint = 'video';
    } else if (video) {
      rawFile = video.getAttribute('src') || video.getAttribute('file_url') || video.getAttribute('data-file-url') || '';
      typeHint = 'video';
    } else if (image?.getAttribute('src')) {
      rawFile = image.getAttribute('src');
      typeHint = 'image';
    }

    // Some post layouts expose the original through metadata/attributes.
    if (!rawFile) {
      const player = doc.querySelector('#gelcomVideoPlayer');
      rawFile = player?.getAttribute('file_url') || player?.getAttribute('data-file-url') ||
        doc.querySelector('meta[property="og:video"], meta[property="og:video:url"]')?.content || '';
      if (rawFile) typeHint = 'video';
    }

    const fileUrl = absoluteMediaUrl(rawFile, post.url);
    if (!fileUrl) return null;
    const ext = extensionOf(fileUrl);
    const type = typeHint === 'video' || ['mp4', 'webm', 'mov', 'm4v'].includes(ext) ? 'video' : 'image';

    const previewRaw = image?.getAttribute('src') || doc.querySelector('meta[property="og:image"]')?.content || fileUrl;
    const previewUrl = absoluteMediaUrl(previewRaw, post.url) || fileUrl;
    const titleText = image?.getAttribute('alt') || doc.title || tags || 'Rule34';
    const titleTags = titleText.substring(0, 100).replace(/[^a-zA-Z0-9_]+/g, '_').replace(/^_+|_+$/g, '') || 'Rule34';

    return {
      url: fileUrl,
      previewUrl,
      type,
      pinId: String(post.id),
      id: `rule34_${post.id}`,
      title: titleTags,
      pinUrl: post.url,
      boardName: tags || 'Rule34 Search',
      mediaIndex: 0,
      mediaCount: 1,
      isCarousel: false
    };
  }

  let currentUrl = searchUrl.href;
  let currentDoc = null;
  const currentPageUrl = new URL(location.href);
  const currentPid = currentPageUrl.searchParams.get('pid');
  if (currentPageUrl.searchParams.get('s') === 'list' &&
      currentPageUrl.pathname === searchUrl.pathname &&
      currentPageUrl.searchParams.get('tags') === tags &&
      (!currentPid || currentPid === '0')) {
    currentDoc = document;
    currentUrl = location.href;
  }

  while (currentUrl && allMedia.length < maxPosts) {
    if (scanCancelled) throw cancelledError();
    if (seenPages.has(currentUrl)) break;
    seenPages.add(currentUrl);

    if (!currentDoc) {
      const html = await fetchHtml(currentUrl);
      currentDoc = parseHtml(html);
    }

    const posts = getPostLinks(currentDoc);
    if (posts.length === 0) break;

    const pagePosts = posts.filter(post => {
      if (seenIds.has(post.id)) return false;
      seenIds.add(post.id);
      return true;
    }).slice(0, Math.max(0, maxPosts - allMedia.length));
    let nextPostIndex = 0;
    // Two workers overlap network latency, while fetchHtml globally spaces
    // request starts to ~2/sec. This is faster without flooding the site.
    async function worker() {
      while (!scanCancelled && allMedia.length < maxPosts) {
        const index = nextPostIndex++;
        if (index >= pagePosts.length) return;
        const post = pagePosts[index];
        try {
          const media = await extractPost(post);
          if (media) allMedia.push(media);
        } catch (error) {
          if (scanCancelled || error?.name === 'PBD_CANCELLED') throw cancelledError();
          console.warn('[Universal] Rule34 post skipped:', post.id, error?.message || error);
        }
      }
    }
    await Promise.all([worker(), worker()]);
    if (scanCancelled) throw cancelledError();

    if (allMedia.length >= maxPosts) break;
    const nextUrl = getNextPage(currentDoc, currentUrl, posts.length);
    if (!nextUrl || seenPages.has(nextUrl)) break;
    currentUrl = nextUrl;
    currentDoc = null;
    await sleep(180);
  }

  if (allMedia.length === 0) {
    throw new Error(lang === 'ru'
      ? 'Не удалось найти медиа в HTML-страницах Rule34. Возможно, сайт изменил разметку или ограничил доступ.'
      : 'No media found in Rule34 HTML pages. The site may have changed its markup or restricted access.');
  }

  return {
    media: allMedia,
    stats: {
      uniqueMedia: allMedia.length,
      uniqueImages: allMedia.filter(item => item.type === 'image').length,
      uniqueVideos: allMedia.filter(item => item.type === 'video').length,
      boardPinCount: allMedia.length
    }
  };
}


// Gelbooru HTML fallback for installations where anonymous DAPI requests
// return HTTP 401. It uses the same public search/post pages as the browser.
async function scanGelbooruHtml(tags, maxPosts) {
  const allMedia = [];
  const seenIds = new Set();
  const seenPages = new Set();
  const lang = navigator.language.startsWith('ru') ? 'ru' : 'en';
  let nextRequestAt = 0;

  async function fetchPage(url) {
    if (scanCancelled) throw cancelledError();
    const wait = Math.max(0, nextRequestAt - Date.now());
    if (wait) await new Promise(resolve => setTimeout(resolve, wait));
    nextRequestAt = Date.now() + 450;

    const controller = new AbortController();
    activeController = controller;
    try {
      const response = await fetch(url, {
        signal: controller.signal,
        credentials: 'same-origin'
      });
      if (!response.ok) {
        throw new Error(lang === 'ru'
          ? 'Gelbooru вернул HTTP ' + response.status + ' при открытии HTML-страницы.'
          : 'Gelbooru returned HTTP ' + response.status + ' while opening an HTML page.');
      }
      return await response.text();
    } catch (error) {
      if (scanCancelled || error?.name === 'AbortError') throw cancelledError();
      throw error;
    } finally {
      if (activeController === controller) activeController = null;
    }
  }

  function parse(html) {
    return new DOMParser().parseFromString(html, 'text/html');
  }

  function listingUrl() {
    const url = new URL(location.href);
    url.searchParams.set('page', 'post');
    url.searchParams.set('s', 'list');
    url.searchParams.delete('id');
    url.searchParams.delete('pid');
    if (tags) url.searchParams.set('tags', tags);
    return url.href;
  }

  function postLinks(doc) {
    const found = [];
    const ids = new Set();
    for (const anchor of doc.querySelectorAll('a[href*="page=post"][href*="s=view"]')) {
      try {
        const url = new URL(anchor.getAttribute('href'), location.origin);
        const id = url.searchParams.get('id');
        if (!id || ids.has(id)) continue;
        ids.add(id);
        found.push({ id, url: url.href });
      } catch {}
    }
    return found;
  }

  function nextPage(doc, currentUrl, count) {
    const anchor = doc.querySelector('#paginator a[alt="next"], #paginator a[rel="next"], a[rel="next"]');
    if (anchor?.getAttribute('href')) return new URL(anchor.getAttribute('href'), currentUrl).href;
    if (count >= 42) {
      const url = new URL(currentUrl);
      const pid = Number(url.searchParams.get('pid') || 0);
      url.searchParams.set('pid', String(pid + count));
      return url.href;
    }
    return null;
  }

  function absolute(raw, base) {
    if (!raw) return '';
    try {
      const url = new URL(raw.trim(), base);
      return /^https?:$/.test(url.protocol) ? url.href : '';
    } catch { return ''; }
  }

  async function extract(post) {
    const doc = parse(await fetchPage(post.url));
    const image = doc.querySelector('#image, img#image');
    const video = doc.querySelector('video#gelcomVideoPlayer, #gelcomVideoPlayer video, video');
    const source = doc.querySelector('#gelcomVideoPlayer source[src], video source[src], source[src]');
    let raw = '';
    let typeHint = '';

    if (source?.getAttribute('src')) {
      raw = source.getAttribute('src');
      typeHint = 'video';
    } else if (video) {
      raw = video.getAttribute('src') || video.getAttribute('file_url') ||
        video.getAttribute('data-file-url') || video.getAttribute('data-src') || '';
      typeHint = 'video';
    } else if (image) {
      raw = image.getAttribute('src') || image.getAttribute('data-src') || '';
      typeHint = 'image';
    }

    if (!raw) {
      const player = doc.querySelector('#gelcomVideoPlayer');
      raw = player?.getAttribute('file_url') || player?.getAttribute('data-file-url') ||
        doc.querySelector('meta[property="og:video"], meta[property="og:video:url"]')?.content || '';
      if (raw) typeHint = 'video';
    }

    const fileUrl = absolute(raw, post.url);
    if (!fileUrl) return null;
    const ext = (() => {
      try { return new URL(fileUrl).pathname.split('.').pop().toLowerCase(); }
      catch { return ''; }
    })();
    const type = typeHint === 'video' || ['mp4', 'webm', 'mov', 'm4v'].includes(ext)
      ? 'video' : 'image';
    const preview = absolute(
      image?.getAttribute('src') || image?.getAttribute('data-src') ||
      doc.querySelector('meta[property="og:image"]')?.content || '',
      post.url
    ) || fileUrl;
    const title = String(image?.getAttribute('alt') || doc.title || tags || 'Gelbooru')
      .slice(0, 100).replace(/[^a-zA-Z0-9_]+/g, '_').replace(/^_+|_+$/g, '') || 'Gelbooru';

    return {
      url: fileUrl,
      previewUrl: preview,
      type,
      pinId: String(post.id),
      id: 'gelbooru_' + post.id,
      title,
      pinUrl: post.url,
      boardName: tags || 'Gelbooru Search',
      mediaIndex: 0,
      mediaCount: 1,
      isCarousel: false
    };
  }

  let currentUrl = listingUrl();
  let currentDoc = null;
  if (location.pathname === new URL(currentUrl).pathname &&
      new URL(location.href).searchParams.get('s') === 'list' &&
      (new URL(location.href).searchParams.get('pid') || '0') === '0') {
    currentDoc = document;
    currentUrl = location.href;
  }

  while (currentUrl && allMedia.length < maxPosts) {
    if (scanCancelled) throw cancelledError();
    if (seenPages.has(currentUrl)) break;
    seenPages.add(currentUrl);

    if (!currentDoc) currentDoc = parse(await fetchPage(currentUrl));
    const links = postLinks(currentDoc);
    if (!links.length) break;

    const pagePosts = links.filter(post => {
      if (seenIds.has(post.id)) return false;
      seenIds.add(post.id);
      return true;
    }).slice(0, Math.max(0, maxPosts - allMedia.length));

    for (const post of pagePosts) {
      if (scanCancelled) throw cancelledError();
      try {
        const media = await extract(post);
        if (media) allMedia.push(media);
      } catch (error) {
        if (scanCancelled || error?.name === 'PBD_CANCELLED') throw cancelledError();
        console.warn('[Universal] Gelbooru post skipped:', post.id, error?.message || error);
      }
    }

    if (allMedia.length >= maxPosts) break;
    const next = nextPage(currentDoc, currentUrl, links.length);
    if (!next || seenPages.has(next)) break;
    currentUrl = next;
    currentDoc = null;
  }

  if (!allMedia.length) {
    throw new Error(lang === 'ru'
      ? 'Gelbooru не вернул медиа через HTML-страницы. Возможно, сайт требует входа или изменил разметку.'
      : 'Gelbooru returned no media from HTML pages. The site may require login or have changed its markup.');
  }

  return {
    media: allMedia,
    stats: {
      uniqueMedia: allMedia.length,
      uniqueImages: allMedia.filter(item => item.type === 'image').length,
      uniqueVideos: allMedia.filter(item => item.type === 'video').length,
      boardPinCount: allMedia.length
    }
  };
}

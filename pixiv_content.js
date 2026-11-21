console.log('[Universal] Pixiv adapter loaded v0.1.6');

let pixivCancelled = false;
let pixivController = null;

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'cancelScan') {
    pixivCancelled = true;
    try { pixivController?.abort(); } catch {}
    sendResponse({ success: true });
    return;
  }

  if (message.action !== 'fetchBoardPins') return;

  pixivCancelled = false;
  scanPixiv()
    .then(result => {
      const normalized = globalThis.UDMedia.normalizeResult(result);
      sendResponse({ success: true, data: normalized.media, stats: normalized.stats });
    })
    .catch(err => sendResponse({ success: false, error: err?.message || String(err) }));

  return true;
});

async function scanPixiv() {
  if (!/^www\.pixiv\.net$/i.test(location.hostname) && !/^pixiv\.net$/i.test(location.hostname)) {
    throw new Error('Откройте страницу Pixiv.');
  }

  const path = location.pathname;
  const workMatch = path.match(/^\/[^/]+\/artworks\/(\d+)/i) || path.match(/^\/artworks\/(\d+)/i);
  const userMatch = path.match(/^\/[^/]+\/users\/(\d+)/i) || path.match(/^\/users\/(\d+)/i);

  if (workMatch) return scanArtwork(workMatch[1]);

  let userId = userMatch?.[1] || extractUserIdFromPage();
  if (!userId) {
    const m = location.href.match(/\/users\/(\d+)/i);
    userId = m?.[1] || null;
  }

  if (userId) {
    const isBookmarks = /\/bookmarks\/artworks/i.test(path);
    if (isBookmarks) return scanBookmarks(userId);
    return scanUserWorks(userId);
  }

  throw new Error('Не удалось определить страницу Pixiv. Откройте профиль, закладки или работу.');
}

async function scanArtwork(id) {
  const data = await pixivAjax(`/ajax/illust/${encodeURIComponent(id)}?lang=en`);
  const work = data?.body || data?.data || data;
  if (!work) throw new Error('Pixiv не вернул данные работы.');

  const title = first(work.title, work.illustTitle, `Pixiv ${id}`);

  // Ugoira is Pixiv's animated-illustration format. It is exposed as
  // illustType=2 and has a separate metadata endpoint containing the ZIP
  // of frames plus per-frame delays.
  if (Number(work.illustType ?? work.illust_type) === 2) {
    const ugoira = await fetchUgoiraMeta(id);
    const item = makeUgoiraMedia(id, title, ugoira);
    if (!item) throw new Error('Не удалось получить метаданные Ugoira.');
    return { media: [item], stats: makeStats([item]) };
  }

  let media = [];
  const pageCount = Number(work.pageCount || work.page_count || 1);

  if (pageCount > 1) {
    const pagesData = await pixivAjax(`/ajax/illust/${encodeURIComponent(id)}/pages?lang=en`);
    const pages = pagesData?.body || pagesData?.data || [];
    media = pages.map((page, index) => {
      const urls = page?.urls || {};
      const original = urls.original || urls.regular || urls.large;
      const preview = urls.regular || urls.small || original;
      return original ? {
        url: normalizePixivUrl(original),
        previewUrl: normalizePixivUrl(preview),
        type: 'image',
        mediaIndex: index
      } : null;
    }).filter(Boolean);
  } else {
    media = extractArtworkMedia(work);
  }

  if (!media.length) throw new Error('В работе не найдено доступное медиа.');

  const result = media.map((m, index) => ({
    ...m,
    pinId: String(id),
    id: String(id) + (pageCount > 1 ? `_p${m.mediaIndex ?? index}` : ''),
    title,
    pinUrl: location.href,
    boardName: title,
    mediaIndex: m.mediaIndex ?? index,
    mediaCount: media.length,
    isCarousel: media.length > 1
  }));

  return { media: result, stats: makeStats(result) };
}

async function fetchUgoiraMeta(id) {
  const data = await pixivAjax(`/ajax/illust/${encodeURIComponent(id)}/ugoira_meta?lang=en`);
  const body = data?.body || data?.data || data;
  if (!body) throw new Error('Pixiv не вернул Ugoira metadata.');

  const zipUrl = normalizePixivUrl(body.originalSrc || body.src || '');
  const frames = Array.isArray(body.frames)
    ? body.frames
        .map(frame => ({
          file: String(frame?.file || ''),
          delay: Math.max(1, Number(frame?.delay || 0))
        }))
        .filter(frame => frame.file)
    : [];

  if (!zipUrl || !frames.length) {
    throw new Error('В Ugoira metadata нет ZIP или кадров.');
  }

  return {
    zipUrl,
    mimeType: body.mime_type || 'image/jpeg',
    frames
  };
}

function makeUgoiraMedia(id, title, meta) {
  if (!meta?.zipUrl || !Array.isArray(meta.frames) || !meta.frames.length) return null;

  return {
    // Keep the ZIP URL as the source/history identity, while the downloader
    // recognizes mediaKind=ugoira and turns it into a WebM locally.
    url: meta.zipUrl,
    previewUrl: '',
    type: 'video',
    mediaKind: 'ugoira',
    ugoiraZipUrl: meta.zipUrl,
    ugoiraMimeType: meta.mimeType || 'image/jpeg',
    ugoiraFrames: meta.frames,
    pinId: String(id),
    id: String(id),
    title,
    pinUrl: `https://www.pixiv.net/artworks/${id}`,
    boardName: title,
    mediaIndex: 0,
    mediaCount: 1,
    isCarousel: false
  };
}

async function fetchWorkPages(id, fallbackSummary) {
  try {
     const pagesData = await pixivAjax(`/ajax/illust/${encodeURIComponent(id)}/pages?lang=en`);
     const pages = pagesData?.body || pagesData?.data || [];
     if (!pages.length) return [fallbackSummary];

     return pages.map((page, index) => {
        const urls = page?.urls || {};
        const original = urls.original || urls.regular;
        return {
           ...fallbackSummary,
           url: normalizePixivUrl(original),
           previewUrl: normalizePixivUrl(urls.regular || urls.small || original),
           id: `${id}_p${index}`,
           mediaIndex: index,
           mediaCount: pages.length,
           isCarousel: true
        };
     });
  } catch (e) {
     return [fallbackSummary];
  }
}

async function scanUserWorks(userId) {
  const all = await pixivAjax(`/ajax/user/${encodeURIComponent(userId)}/profile/all?lang=en`);
  const body = all?.body || {};

  const path = location.pathname.toLowerCase();
  const wantIllust = path.includes('/illustrations') || (!path.includes('/manga') && !path.includes('/bookmarks'));
  const wantManga = path.includes('/manga') || (!path.includes('/illustrations') && !path.includes('/bookmarks'));

  const illustIds = wantIllust ? Object.keys(body?.illusts || {}) : [];
  const mangaIds = wantManga ? Object.keys(body?.manga || {}) : [];
  const media = [];
  const seen = new Set();

  // Profile categories are requested separately because Pixiv exposes
  // illustrations and manga through different ID maps in profile/all.
  if (illustIds.length) await collectProfileWorks(userId, illustIds, 'illust', media, seen);
  if (mangaIds.length) await collectProfileWorks(userId, mangaIds, 'manga', media, seen);

  if (!media.length) throw new Error('В этом разделе профиля не найдено работ.');
  return { media, stats: makeStats(media) };
}

async function collectProfileWorks(userId, ids, category, media, seen) {
  const chunkSize = 50;

  for (let offset = 0; offset < ids.length; offset += chunkSize) {
    checkCancelled();
    const chunk = ids.slice(offset, offset + chunkSize);
    if (!chunk.length) continue;

    const params = new URLSearchParams();
    for (const id of chunk) params.append('ids[]', id);
    params.set('work_category', category);
    params.set('is_first_page', offset === 0 ? '1' : '0');
    params.set('lang', 'en');

    const response = await pixivAjax(
      `/ajax/user/${encodeURIComponent(userId)}/profile/illusts?${params.toString()}`
    );
    const works = response?.body?.works || {};

    for (const id of chunk) {
      checkCancelled();
      const work = works[id] || works[String(id)];
      if (!work) continue;

      const workId = String(work.id || work.illustId || id);
      if (!workId || seen.has(workId)) continue;
      seen.add(workId);

      const item = await extractWorkMedia(work, workId);
      if (Array.isArray(item)) {
        for (const page of item) {
          page.workCategory = category;
          media.push(page);
        }
      } else if (item) {
        item.workCategory = category;
        media.push(item);
      }
    }
  }
}

async function scanBookmarks(userId) {
  const media = [];
  const seen = new Set();
  let offset = 0;
  const limit = 48;

  for (let page = 0; page < 100; page++) {
    checkCancelled();
    const url = `/ajax/user/${userId}/illusts/bookmarks?tag=&offset=${offset}&limit=${limit}&rest=show&order=desc&mode=all&lang=en`;
    const response = await pixivAjax(url);
    const body = response?.body || response?.data || {};
    const works = Array.isArray(body.works) ? body.works : [];
    if (!works.length) break;

    for (const work of works) {
      const id = String(work.id || work.illustId || '');
      if (!id || seen.has(id)) continue;
      seen.add(id);
      const item = await extractWorkMedia(work, id);
      if (Array.isArray(item)) media.push(...item);
      else if (item) media.push(item);
    }

    const next = body.next_url || body.nextUrl;
    if (!next || works.length < limit) break;
    offset += limit;
  }

  if (!media.length) throw new Error('В закладках не найдено доступных работ.');
  return { media, stats: makeStats(media) };
}

function extractWorkSummary(work, id) {
  const title = first(work.title, work.illustTitle, `Pixiv ${id}`);
  const original = work?.urls?.original || work?.image_urls?.original || derivePixivOriginal(work?.image_urls?.large || work?.url) || work?.image_urls?.large || work?.url;
  const preview = work?.urls?.regular || work?.image_urls?.medium || work?.image_urls?.large || work?.url || original;
  if (!original) return null;

  return {
    url: normalizePixivUrl(original),
    previewUrl: normalizePixivUrl(preview),
    type: 'image',
    pinId: id,
    id,
    title,
    pinUrl: `https://www.pixiv.net/artworks/${id}`,
    boardName: title,
    isCarousel: false,
    mediaIndex: 0,
    mediaCount: 1,
    illustType: Number(work?.illustType ?? work?.illust_type ?? 0)
  };
}

async function extractWorkMedia(work, id) {
  const type = Number(work?.illustType ?? work?.illust_type ?? 0);
  if (type === 2) {
    const meta = await fetchUgoiraMeta(id);
    return makeUgoiraMedia(id, first(work.title, work.illustTitle, `Pixiv ${id}`), meta);
  }

  const item = extractWorkSummary(work, id);
  if (!item) return null;

  const pageCount = Number(work.pageCount || work.page_count || 1);
  if (pageCount > 1) {
    return fetchWorkPages(id, item);
  }
  return item;
}

function extractArtworkMedia(work) {
  const pages = Array.isArray(work.meta_pages) ? work.meta_pages : [];
  if (pages.length) {
    return pages.map((page, index) => {
      const urls = page?.image_urls || page?.urls || {};
      const original = urls.original || urls.regular || urls.large;
      const preview = urls.square_medium || urls.medium || urls.large || original;
      return original ? {
        url: normalizePixivUrl(original),
        previewUrl: normalizePixivUrl(preview),
        type: 'image',
        mediaIndex: index
      } : null;
    }).filter(Boolean);
  }

  const original = work?.meta_single_page?.original_image_url || work?.urls?.original || work?.urls?.regular;
  if (!original) return [];
  return [{
    url: normalizePixivUrl(original),
    previewUrl: normalizePixivUrl(work?.urls?.regular || work?.urls?.small || original),
    type: 'image',
    mediaIndex: 0
  }];
}

async function pixivAjax(pathOrUrl) {
  checkCancelled();
  const url = pathOrUrl.startsWith('http') ? pathOrUrl : `${location.origin}${pathOrUrl}`;
  pixivController = new AbortController();
  const timeout = setTimeout(() => pixivController.abort(), 30000);
  try {
    const response = await fetch(url, {
      credentials: 'include',
      cache: 'no-store',
      headers: { 'Accept': 'application/json' },
      signal: pixivController.signal
    });
    if (!response.ok) throw new Error(`Pixiv API HTTP ${response.status}`);
    const json = await response.json();
    if (json?.error) throw new Error(json.message || 'Pixiv API вернул ошибку.');
    return json;
  } catch (err) {
    if (err?.name === 'AbortError' && pixivCancelled) throw cancelledError();
    if (err?.name === 'AbortError') throw new Error('Таймаут запроса к Pixiv.');
    throw err;
  } finally {
    clearTimeout(timeout);
    pixivController = null;
  }
}

function extractUserIdFromPage() {
  const html = document.documentElement?.innerHTML || '';
  const patterns = [
    /"userId"\s*:\s*"(\d+)"/,
    /"user_id"\s*:\s*"(\d+)"/,
    /\/users\/(\d+)/
  ];
  for (const pattern of patterns) {
    const match = html.match(pattern);
    if (match) return match[1];
  }
  return null;
}

function normalizePixivUrl(url) {
  if (!url) return '';
  return String(url).replace(/\\u0026/g, '&').replace(/\\\//g, '/');
}

function derivePixivOriginal(url) {
  if (!url) return '';
  let value = normalizePixivUrl(url);
  if (!/pximg\.net/i.test(value)) return '';

  value = value.replace(/\/c\/[^/]+\//i, '/');
  value = value.replace(/\/(?:img-master|custom-thumb)\//i, '/img-original/');
  value = value.replace(/_(?:master1200|square1200|custom1200)(?=\.[a-z0-9]+$)/i, '');
  return value;
}

function makeStats(media) {
  return {
    uniqueMedia: media.length,
    uniqueImages: media.filter(x => x.type === 'image').length,
    uniqueVideos: media.filter(x => x.type === 'video').length,
    duplicateImages: 0
  };
}

function first(...values) {
  return values.find(v => typeof v === 'string' && v.trim()) || '';
}

function checkCancelled() {
  if (pixivCancelled) throw cancelledError();
}

function cancelledError() {
  const err = new Error('Операция остановлена.');
  err.name = 'PBD_CANCELLED';
  return err;
}

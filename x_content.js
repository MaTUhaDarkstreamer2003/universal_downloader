console.log('[Universal] X adapter loaded v0.36a');

const X_CAPTURE_SOURCE = 'UD_X_CAPTURE_036';
const xCapturedPosts = new Map();
let xScanCancelled = false;

window.addEventListener('message', event => {
  if (event.source !== window || event.origin !== location.origin) return;
  const message = event.data;
  if (!message || message.source !== X_CAPTURE_SOURCE || message.version !== 1 || !Array.isArray(message.posts)) return;

  for (const post of message.posts) {
    if (!post || !/^\d{5,}$/.test(String(post.id || '')) ||
        !Array.isArray(post.media) || post.media.length > 20) continue;
    const media = post.media.filter(item =>
      item && ['image', 'video'].includes(item.type) &&
      isAllowedXMediaUrl(item.url, item.type) &&
      (item.previewUrl === '' || isAllowedXPreviewUrl(item.previewUrl))
    );
    xCapturedPosts.set(String(post.id), {
      ...post,
      id: String(post.id),
      media
    });
  }

  while (xCapturedPosts.size > 2000) {
    xCapturedPosts.delete(xCapturedPosts.keys().next().value);
  }
});

globalThis.UDAdapter.register({
  id: 'x',
  actions: {
    fetchBoardPins: () => {
      xScanCancelled = false;
      return scanX();
    }
  },
  cancel: () => { xScanCancelled = true; }
});

async function scanX() {
  if (!/^(?:www\.|mobile\.)?(?:x\.com|twitter\.com)$/i.test(location.hostname)) {
    throw new Error('Откройте X (Twitter).');
  }

  await delay(450);
  checkXCancelled();

  const statusMatch = location.pathname.match(/\/(?:[^/]+\/)?status\/(\d+)/i) ||
    location.pathname.match(/^\/i\/web\/status\/(\d+)/i);
  let posts = [];

  if (statusMatch) {
    const id = statusMatch[1];
    let post = xCapturedPosts.get(id) || null;
    if (!post || (!post.media.length && !post.unsupportedHls)) {
      post = await fetchPublicSyndicationPost(id).catch(error => {
        console.warn('[Universal] X syndication fallback failed:', error?.message || error);
        return post;
      });
    }
    if (post) posts = [post];
  } else {
    const visibleIds = getVisibleStatusIds();
    if (visibleIds.size) {
      posts = [...visibleIds]
        .map(id => xCapturedPosts.get(id))
        .filter(Boolean);
    }
    if (!posts.length) posts = [...xCapturedPosts.values()];
  }

  checkXCancelled();
  if (!posts.length) {
    throw new Error('X пока не передал данные публикаций. Дождитесь загрузки поста и повторите сканирование.');
  }

  const media = [];
  const seenUrls = new Set();
  let unsupportedHlsPosts = 0;

  for (const post of posts) {
    checkXCancelled();
    if (post.unsupportedHls && !post.media.length) unsupportedHlsPosts++;
    const postMedia = Array.isArray(post.media) ? post.media : [];
    for (let index = 0; index < postMedia.length; index++) {
      const item = postMedia[index];
      if (!isHttpUrl(item?.url)) continue;
      const key = normalizeMediaUrl(item.url);
      if (seenUrls.has(key)) continue;
      seenUrls.add(key);

      const handle = String(post.handle || '').replace(/^@/, '');
      const text = String(post.text || '').replace(/\s+/g, ' ').trim();
      const title = [handle ? '@' + handle : 'X', text].filter(Boolean).join(' - ').slice(0, 140);
      const count = postMedia.length;
      media.push({
        url: item.url,
        previewUrl: isHttpUrl(item.previewUrl) ? item.previewUrl : item.url,
        type: item.type,
        mediaKind: item.mediaKind || undefined,
        pinId: String(post.id),
        mediaId: 'x:' + post.id + ':' + index,
        id: 'x_' + post.id + '_' + index,
        title: title || 'X_' + post.id,
        author: post.author || handle || '',
        altText: item.altText || '',
        pinUrl: post.url || ('https://x.com/i/web/status/' + post.id),
        boardName: handle ? 'X - @' + handle : 'X',
        mediaIndex: index,
        mediaCount: count,
        isCarousel: count > 1,
        width: item.width || null,
        height: item.height || null
      });
    }
  }

  if (!media.length) {
    if (unsupportedHlsPosts) {
      throw new Error('В этой публикации доступен только HLS-поток. Текущий загрузчик пока не умеет сохранять его как обычный видеофайл.');
    }
    throw new Error('В загруженных публикациях X не найдено доступных фотографий или видео.');
  }

  return {
    media,
    stats: {
      uniqueMedia: media.length,
      uniqueImages: media.filter(item => item.type === 'image').length,
      uniqueVideos: media.filter(item => item.type === 'video').length,
      boardPinCount: posts.length,
      duplicateImages: Math.max(0,
        posts.reduce((sum, post) => sum + (post.media || []).filter(item => item.type === 'image').length, 0) -
        media.filter(item => item.type === 'image').length),
      duplicateMedia: Math.max(0,
        posts.reduce((sum, post) => sum + (post.media?.length || 0), 0) - media.length)
    }
  };
}

function getVisibleStatusIds() {
  const ids = new Set();
  for (const anchor of document.querySelectorAll('a[href*="/status/"]')) {
    try {
      const url = new URL(anchor.href, location.origin);
      const match = url.pathname.match(/\/status\/(\d+)/i);
      if (match) ids.add(match[1]);
    } catch {}
  }
  return ids;
}

async function fetchPublicSyndicationPost(id) {
  checkXCancelled();
  const token = (Number(id) / 1000000 * Math.PI)
    .toString(36)
    .replace(/(0+|\.)/g, '');
  const url = new URL('https://cdn.syndication.twimg.com/tweet-result');
  url.searchParams.set('id', id);
  url.searchParams.set('lang', 'en');
  url.searchParams.set('token', token);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const response = await fetch(url.href, {
      method: 'GET',
      credentials: 'omit',
      cache: 'no-store',
      headers: { Accept: 'application/json' },
      signal: controller.signal
    });
    if (!response.ok) throw new Error('X syndication HTTP ' + response.status);
    const data = await response.json();
    const post = normalizeSyndicationPost(data, id);
    if (!post) throw new Error('X не вернул доступные медиа для этой публикации.');
    return post;
  } finally {
    clearTimeout(timeout);
  }
}

function normalizeSyndicationPost(data, requestedId) {
  if (!data || typeof data !== 'object') return null;
  const legacy = data.legacy && typeof data.legacy === 'object' ? data.legacy : data;
  let entries = Array.isArray(data.mediaDetails) ? data.mediaDetails
    : (Array.isArray(data.photos) ? data.photos
      : (Array.isArray(legacy.extended_entities?.media) ? legacy.extended_entities.media
        : (Array.isArray(legacy.entities?.media) ? legacy.entities.media : [])));
  if (!entries.length) {
    const video = data.video?.video_info || data.video || data.video_info ||
      legacy.video_info || null;
    if (video && Array.isArray(video.variants)) {
      entries = [{ type: data.isVideo ? 'video' : 'video', video_info: video }];
    }
  }
  const user = data.user || legacy.user || {};
  const handle = String(user.screen_name || user.screenName || user.username || '').replace(/^@/, '');
  const id = String(data.id_str || data.id || legacy.id_str || requestedId);
  const media = [];
  let unsupportedHls = false;

  for (const entry of entries) {
    const kind = String(entry?.type || 'photo').toLowerCase();
    const rawImage = entry?.media_url_https || entry?.media_url || entry?.url || '';
    const poster = xImageUrl(rawImage, 'small');
    if (kind === 'photo' || (!entry?.video_info && rawImage)) {
      const original = xImageUrl(rawImage, 'orig');
      if (original) media.push({
        type: 'image',
        url: original,
        previewUrl: poster || original,
        altText: String(entry?.ext_alt_text || '')
      });
      continue;
    }

    const variants = entry?.video_info?.variants || entry?.video?.variants || [];
    const mp4 = variants
      .filter(item => /^video\/mp4(?:;|$)/i.test(String(item?.content_type || '')) && isAllowedXMediaUrl(item.url, 'video'))
      .sort((a, b) => Number(b.bitrate || 0) - Number(a.bitrate || 0));
    if (mp4.length) {
      media.push({
        type: 'video',
        url: mp4[0].url,
        previewUrl: poster,
        mediaKind: kind === 'animated_gif' ? 'x-gif' : 'video',
        altText: String(entry?.ext_alt_text || '')
      });
    } else if (variants.some(item => /mpegurl|x-mpegurl/i.test(String(item?.content_type || '')))) {
      unsupportedHls = true;
    }
  }

  if (!media.length && !unsupportedHls) return null;
  const text = String(data.text || data.full_text || legacy.full_text || legacy.text || '').trim();
  const postUrl = handle
    ? 'https://x.com/' + encodeURIComponent(handle) + '/status/' + id
    : 'https://x.com/i/web/status/' + id;
  return {
    id,
    handle,
    author: String(user.name || handle || ''),
    text,
    url: postUrl,
    media,
    unsupportedHls
  };
}

function xImageUrl(raw, size) {
  if (!isHttpUrl(raw)) return '';
  try {
    const url = new URL(raw);
    if (url.hostname !== 'pbs.twimg.com') return '';
    url.searchParams.set('name', size);
    return url.href;
  } catch {
    return '';
  }
}

function isAllowedXMediaUrl(value, type) {
  if (!isHttpUrl(value)) return false;
  try {
    const url = new URL(value);
    return type === 'image'
      ? url.hostname === 'pbs.twimg.com'
      : url.hostname === 'video.twimg.com';
  } catch {
    return false;
  }
}

function isAllowedXPreviewUrl(value) {
  if (!isHttpUrl(value)) return false;
  try { return new URL(value).hostname === 'pbs.twimg.com'; }
  catch { return false; }
}

function normalizeMediaUrl(value) {
  try {
    const url = new URL(value);
    url.hash = '';
    return url.href;
  } catch {
    return value;
  }
}

function isHttpUrl(value) {
  return typeof value === 'string' && /^https?:\/\//i.test(value);
}

function checkXCancelled() {
  if (!xScanCancelled) return;
  const error = new Error('Операция остановлена.');
  error.name = 'PBD_CANCELLED';
  error.code = 'CANCELLED';
  throw error;
}

function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

globalThis.UDXAdapter036 = Object.freeze({
  normalizeSyndicationPost,
  getVisibleStatusIds,
  normalizeMediaUrl
});
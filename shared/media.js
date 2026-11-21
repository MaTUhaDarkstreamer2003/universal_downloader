/*
 * Universal Downloader — shared media model
 * Version 0.31 foundation.
 *
 * Adapters may keep their legacy fields; this module adds a stable common
 * shape at the scan boundary so the UI, history and future queue can consume
 * media from every site consistently.
 */
(() => {
  'use strict';

  const HTTP_URL = /^https?:\/\//i;
  const VIDEO_EXTENSIONS = new Set(['mp4', 'webm', 'mov', 'm4v', 'mkv', 'avi', 'm3u8', 'mpd']);
  const IMAGE_EXTENSIONS = new Set(['jpg', 'jpeg', 'png', 'webp', 'gif', 'avif', 'bmp', 'tif', 'tiff', 'svg']);

  function cleanString(value) {
    return typeof value === 'string' ? value.trim() : '';
  }

  function getExtension(value) {
    const raw = cleanString(value);
    if (!raw) return '';
    try {
      const url = new URL(raw, globalThis.location?.href || 'https://localhost/');
      const match = url.pathname.match(/\.([a-z0-9]{2,8})$/i);
      return match ? match[1].toLowerCase() : '';
    } catch {
      const match = raw.split(/[?#]/, 1)[0].match(/\.([a-z0-9]{2,8})$/i);
      return match ? match[1].toLowerCase() : '';
    }
  }

  function isMediaUrl(value) {
    return typeof value === 'string' && (HTTP_URL.test(value) || /^blob:/i.test(value));
  }

  function inferType(item, url) {
    const declared = cleanString(item?.type).toLowerCase();
    if (declared === 'video' || declared === 'image') return declared;
    if (cleanString(item?.mediaKind).toLowerCase() === 'ugoira') return 'video';
    const extension = getExtension(url);
    if (VIDEO_EXTENSIONS.has(extension)) return 'video';
    if (IMAGE_EXTENSIONS.has(extension)) return 'image';
    return 'image';
  }

  function normalizeItem(input, defaults = {}) {
    if (!input || typeof input !== 'object') return null;

    const url = cleanString(input.url || input.fileUrl || input.src || input.originalUrl);
    if (!isMediaUrl(url)) return null;

    const type = inferType(input, url);
    const mediaKind = cleanString(input.mediaKind || defaults.mediaKind);
    const rawPreview = cleanString(input.previewUrl || input.thumbnailUrl || input.thumbnail || input.preview);
    const previewUrl = isMediaUrl(rawPreview)
      ? rawPreview
      : (mediaKind === 'ugoira' ? '' : url);

    // mediaId identifies one actual file/variant; pinId continues to identify its parent post.
    // This matters for carousels where several media entries share the same legacy id.
    const pinId = input.pinId ?? input.postId ?? input.workId ?? input.id ?? null;
    const mediaId = cleanString(input.mediaId) || `media:${type}:${url}`;
    const mediaIndex = Number.isFinite(Number(input.mediaIndex)) ? Number(input.mediaIndex) : 0;
    const mediaCount = input.mediaCount !== null && input.mediaCount !== undefined && Number.isFinite(Number(input.mediaCount)) && Number(input.mediaCount) > 0
      ? Number(input.mediaCount)
      : 1;
    const width = input.width === null || input.width === undefined || input.width === '' ? null : Number(input.width);
    const height = input.height === null || input.height === undefined || input.height === '' ? null : Number(input.height);
    const variant = cleanString(input.variant) ||
      (mediaKind === 'ugoira' ? 'webm' : (type === 'video' ? (getExtension(url) || 'mp4') : 'original'));

    return {
      ...defaults,
      ...input,
      id: cleanString(input.id) || (pinId !== null ? String(pinId) : mediaId),
      mediaId,
      url,
      previewUrl,
      type,
      variant,
      mediaKind: mediaKind || undefined,
      pinId: pinId === null || pinId === undefined ? null : String(pinId),
      title: cleanString(input.title || input.name || defaults.title),
      pinUrl: cleanString(input.pinUrl || input.sourceUrl || input.postUrl || defaults.pinUrl) || null,
      boardName: cleanString(input.boardName || input.collectionName || defaults.boardName),
      sourceSite: cleanString(input.sourceSite || input.site || defaults.sourceSite) || null,
      mediaIndex,
      mediaCount,
      isCarousel: Boolean(input.isCarousel || mediaCount > 1),
      width: Number.isFinite(width) ? width : null,
      height: Number.isFinite(height) ? height : null
    };
  }

  function normalizeList(items, defaults = {}) {
    if (!Array.isArray(items)) return [];
    return items.map(item => normalizeItem(item, defaults)).filter(Boolean);
  }

  function makeStats(media, supplied = {}) {
    const computed = {
      uniqueMedia: media.length,
      uniqueImages: media.filter(item => item.type === 'image').length,
      uniqueVideos: media.filter(item => item.type === 'video').length
    };
    return { ...(supplied && typeof supplied === 'object' ? supplied : {}), ...computed };
  }

  function normalizeResult(result, defaults = {}) {
    if (Array.isArray(result)) {
      const media = normalizeList(result, defaults);
      return { media, stats: makeStats(media, result.stats), raw: result };
    }

    const source = result && typeof result === 'object' ? result : {};
    const rawMedia = Array.isArray(source.media) ? source.media :
      (Array.isArray(source.data) ? source.data : []);
    const media = normalizeList(rawMedia, defaults);
    return {
      ...source,
      media,
      stats: makeStats(media, source.stats || rawMedia.stats),
      raw: source
    };
  }

  globalThis.UDMedia = Object.freeze({
    isMediaUrl,
    inferType,
    normalizeItem,
    normalizeList,
    normalizeResult,
    makeStats
  });
})();

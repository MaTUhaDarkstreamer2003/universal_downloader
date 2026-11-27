(() => {
  'use strict';

  if (window.__UD_X_CAPTURE_036__) return;
  window.__UD_X_CAPTURE_036__ = true;

  const MESSAGE_SOURCE = 'UD_X_CAPTURE_036';
  const MAX_RESPONSE_CHARS = 12 * 1024 * 1024;
  const seenSignatures = new Map();

  function absoluteUrl(value, allowedHost = '') {
    if (typeof value !== 'string' || !value.trim()) return '';
    try {
      const url = new URL(value, location.href);
      if (!/^https?:$/.test(url.protocol)) return '';
      if (allowedHost && url.hostname !== allowedHost) return '';
      return url.href;
    } catch {
      return '';
    }
  }

  function imageUrl(raw, size) {
    const value = absoluteUrl(raw, 'pbs.twimg.com');
    if (!value) return '';
    try {
      const url = new URL(value);
      if (url.hostname !== 'pbs.twimg.com') return value;
      url.searchParams.set('name', size);
      return url.href;
    } catch {
      return value;
    }
  }

  function getVideoUrl(media) {
    const variants = Array.isArray(media?.video_info?.variants)
      ? media.video_info.variants
      : [];
    const mp4 = variants
      .filter(item => item && /^video\/mp4(?:;|$)/i.test(String(item.content_type || '')) && absoluteUrl(item.url, 'video.twimg.com'))
      .sort((a, b) => Number(b.bitrate || 0) - Number(a.bitrate || 0));
    return mp4.length ? absoluteUrl(mp4[0].url) : '';
  }

  function userInfo(tweet) {
    const user = tweet?.core?.user_results?.result?.legacy ||
      tweet?.user?.legacy || tweet?.user || {};
    const handle = String(user.screen_name || user.username || '').replace(/^@/, '');
    return {
      handle,
      name: String(user.name || handle || ''),
      profileImage: absoluteUrl(user.profile_image_url_https || user.profile_image_url || '')
    };
  }

  function normalizeTweet(tweet) {
    if (!tweet || typeof tweet !== 'object') return null;
    const legacy = tweet.legacy && typeof tweet.legacy === 'object' ? tweet.legacy : tweet;
    const id = String(tweet.rest_id || legacy.id_str || tweet.id_str || tweet.id || '');
    if (!/^\d{5,}$/.test(id)) return null;

    const entities = legacy.extended_entities || legacy.entities || {};
    const mediaEntries = Array.isArray(entities.media) ? entities.media : [];
    const user = userInfo(tweet);
    const text = String(legacy.full_text || legacy.text || tweet.full_text || '').trim();
    const postUrl = user.handle
      ? 'https://x.com/' + encodeURIComponent(user.handle) + '/status/' + id
      : 'https://x.com/i/web/status/' + id;
    const media = [];
    let unsupportedHls = false;

    for (const entry of mediaEntries) {
      if (!entry || typeof entry !== 'object') continue;
      const kind = String(entry.type || '').toLowerCase();
      const poster = imageUrl(entry.media_url_https || entry.media_url || '', 'small');

      if (kind === 'photo') {
        const original = imageUrl(entry.media_url_https || entry.media_url || '', 'orig');
        if (!original) continue;
        media.push({
          type: 'image',
          url: original,
          previewUrl: poster || imageUrl(entry.media_url_https || entry.media_url || '', 'small') || original,
          altText: String(entry.ext_alt_text || ''),
          width: Number(entry.original_info?.width) || null,
          height: Number(entry.original_info?.height) || null
        });
        continue;
      }

      if (kind === 'video' || kind === 'animated_gif') {
        const videoUrl = getVideoUrl(entry);
        if (!videoUrl) {
          if ((entry.video_info?.variants || []).some(item => /mpegurl|x-mpegurl/i.test(String(item?.content_type || '')))) {
            unsupportedHls = true;
          }
          continue;
        }
        media.push({
          type: 'video',
          url: videoUrl,
          previewUrl: poster || '',
          mediaKind: kind === 'animated_gif' ? 'x-gif' : 'video',
          altText: String(entry.ext_alt_text || ''),
          width: Number(entry.original_info?.width) || null,
          height: Number(entry.original_info?.height) || null
        });
      }
    }

    if (!media.length && !unsupportedHls) return null;
    return {
      id,
      handle: user.handle,
      author: user.name,
      text,
      url: postUrl,
      media,
      unsupportedHls,
      mediaCount: media.length
    };
  }

  function collectTweets(root) {
    const found = new Map();
    const stack = [root];
    const visited = new WeakSet();
    let inspected = 0;

    while (stack.length && inspected < 60000) {
      const value = stack.pop();
      if (!value || typeof value !== 'object' || visited.has(value)) continue;
      visited.add(value);
      inspected++;

      if (!Array.isArray(value)) {
        const normalized = normalizeTweet(value);
        if (normalized) {
          const previous = found.get(normalized.id);
          if (!previous || normalized.media.length > previous.media.length) {
            found.set(normalized.id, normalized);
          }
        }
        for (const [key, child] of Object.entries(value)) {
          if (child && typeof child === 'object') stack.push(child);
        }
      } else {
        for (const child of value) {
          if (child && typeof child === 'object') stack.push(child);
        }
      }
    }
    return [...found.values()];
  }

  function consumeJson(value) {
    const posts = collectTweets(value);
    if (!posts.length) return;

    const changed = [];
    for (const post of posts) {
      const signature = JSON.stringify(post);
      if (seenSignatures.get(post.id) === signature) continue;
      seenSignatures.set(post.id, signature);
      changed.push(post);
    }
    if (!changed.length) return;

    while (seenSignatures.size > 2000) {
      seenSignatures.delete(seenSignatures.keys().next().value);
    }

    window.postMessage({
      source: MESSAGE_SOURCE,
      version: 1,
      posts: changed
    }, location.origin);
  }

  function relevantUrl(value) {
    const url = String(value || '');
    return /\/graphql\/|tweet-result|\/status\//i.test(url);
  }

  const originalFetch = window.fetch;
  if (typeof originalFetch === 'function') {
    window.fetch = function (...args) {
      const promise = originalFetch.apply(this, args);
      promise.then(response => {
        const responseUrl = response?.url || args[0]?.url || args[0];
        if (!relevantUrl(responseUrl) || !response?.ok) return;
        const contentType = response.headers?.get?.('content-type') || '';
        if (contentType && !/json/i.test(contentType)) return;
        try {
          response.clone().text().then(body => {
            if (!body || body.length > MAX_RESPONSE_CHARS) return;
            try { consumeJson(JSON.parse(body)); } catch {}
          }).catch(() => {});
        } catch {}
      }).catch(() => {});
      return promise;
    };
  }

  const originalOpen = XMLHttpRequest.prototype.open;
  const originalSend = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.open = function (method, url, ...rest) {
    this.__udXUrl = String(url || '');
    return originalOpen.call(this, method, url, ...rest);
  };
  XMLHttpRequest.prototype.send = function (...args) {
    if (relevantUrl(this.__udXUrl)) {
      this.addEventListener('load', () => {
        try {
          const raw = this.responseType === 'json'
            ? this.response
            : (this.responseType === '' || this.responseType === 'text' ? this.responseText : null);
          if (typeof raw === 'string' && raw.length <= MAX_RESPONSE_CHARS) {
            consumeJson(JSON.parse(raw));
          } else if (raw && typeof raw === 'object') {
            consumeJson(raw);
          }
        } catch {}
      }, { once: true });
    }
    return originalSend.apply(this, args);
  };
})();
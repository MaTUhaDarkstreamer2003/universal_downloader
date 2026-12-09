console.log('[PBD] Content script loaded v0.22.2');

let scanCancelled = false;
let activeRequestController = null;

globalThis.UDAdapter.register({
  id: 'pinterest',
  actions: {
    fetchBoardPins: () => { scanCancelled = false; return getBoardPins(); },
    fetchProfileBoards: () => { scanCancelled = false; return getProfileBoards(); },
    fetchSelectedBoards: message => { scanCancelled = false; return getSelectedBoardsMedia(
      Array.isArray(message.boards) ? message.boards : []
    ); }
  },
  cancel: () => {
    scanCancelled = true;
    try { activeRequestController?.abort(); } catch {}
  }
});

async function getProfileBoards() {
  const profile = parseProfileUrl();
  if (!profile) {
    throw new Error('Откройте страницу профиля Pinterest вида /username/.');
  }

  // The Created tab is a pin feed, not a collection of boards.
  if (profile.mode === 'created') {
    const userResponse = await requestPinterestResource(
      'UserResource',
      `/${profile.username}/_created`,
      { username: profile.username, field_set_key: 'unauth_profile' }
    );
    const user = userResponse?.resource_response?.data || {};
    const userId = firstString(user.id, user.user_id);
    if (!userId) {
      throw new Error('Pinterest не вернул ID пользователя для вкладки созданных пинов.');
    }

    const createdCount = Number.isFinite(Number(user.pin_count))
      ? Number(user.pin_count)
      : null;
    const createdName = 'Созданные пины';
    return {
      profile: { ...profile, userId, mode: 'created' },
      boards: [{
        id: `created:${profile.username}`,
        type: 'created',
        userId,
        name: createdName,
        slug: '_created',
        username: profile.username,
        url: `/${encodeURIComponent(profile.username)}/_created/`,
        pinCount: createdCount,
        cover: firstString(user.image_xlarge_url, user.image_medium_url, user.image_small_url)
      }]
    };
  }

  const response = await requestPinterestResource(
    'BoardsFeedResource',
    `/${profile.username}/_saved`,
    {
      field_set_key: 'profile_grid_item',
      filter_stories: false,
      sort: 'last_pinned_to',
      username: profile.username
    }
  );

  const raw = Array.isArray(response?.resource_response?.data)
    ? response.resource_response.data
    : [];

  const boards = [];
  const seen = new Set();

  for (const item of raw) {
    const id = firstString(
      item?.node_id,
      item?.id,
      item?.board_id,
      item?.board?.id,
      item?.node?.id
    );

    const url = normalizeBoardUrl(
      firstString(
        item?.url,
        item?.seo_url,
        item?.board_url,
        item?.link,
        item?.board?.url,
        item?.board?.seo_url
      ),
      profile.username
    );

    const explicitSlug = firstString(
      item?.slug,
      item?.board_slug,
      item?.board?.slug,
      item?.board?.board_slug
    );

    const slug = explicitSlug || extractBoardSlug(url);
    const name = firstString(
      item?.name,
      item?.title,
      item?.board_name,
      item?.board?.name,
      item?.board?.title,
      slug
    ) || 'Без названия';

    if (!id && !slug) continue;

    const dedupeKey = id || `${profile.username}|${slug}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    const cover = firstString(
      item?.image_cover_hd_url,
      item?.images?.['474x']?.url,
      item?.images?.orig?.url,
      item?.cover_image_url,
      item?.board?.image_cover_hd_url,
      item?.board?.cover_image_url
    ) || '';

    const pinCount = Number.isFinite(Number(item?.pin_count)) ? Number(item.pin_count) :
      (Number.isFinite(Number(item?.board?.pin_count)) ? Number(item.board.pin_count) : null);

    // Pinterest иногда отдаёт служебные/неполные записи без названия и pin_count.
    // Такие записи не являются нормальными досками для скачивания — просто игнорируем их.
    if (pinCount === null || !name || /^без названия$/i.test(String(name).trim()) || /^untitled$/i.test(String(name).trim())) {
      continue;
    }

    const safeSlug = slug || slugifyBoardName(name);
    const safeUrl = url || `/${encodeURIComponent(profile.username)}/${encodeURIComponent(safeSlug)}/`;

    boards.push({
      id: id || '',
      name,
      slug: safeSlug,
      username: profile.username,
      url: safeUrl,
      pinCount,
      cover
    });
  }

  if (!boards.length) {
    throw new Error('Pinterest не вернул список досок этого профиля.');
  }

  return { profile, boards };
}

function firstString(...values) {
  for (const value of values) {
    if (typeof value === 'string' && value.trim()) return value.trim();
    if (typeof value === 'number' && Number.isFinite(value)) return String(value);
    if (value && typeof value === 'object') {
      const nested = firstString(value.text, value.name, value.title, value.value, value.label, value.url);
      if (nested) return nested;
    }
  }
  return '';
}

function normalizeBoardUrl(value, username) {
  if (!value) return '';
  try {
    const raw = String(value).trim();
    if (!raw || raw === '[object Object]') return '';
    const url = new URL(raw, location.origin);
    const parts = url.pathname.split('/').filter(Boolean);
    if (parts.length < 2) return '';
    if (parts[0].toLowerCase() !== username.toLowerCase()) return '';
    return `/${encodeURIComponent(decodeURIComponent(parts[0]))}/${encodeURIComponent(decodeURIComponent(parts[1]))}/`;
  } catch {
    return '';
  }
}

function extractBoardSlug(url) {
  if (!url) return '';
  const parts = String(url).split('/').filter(Boolean);
  return parts.length >= 2 ? decodeURIComponent(parts[1]) : '';
}

function slugifyBoardName(name) {
  return String(name || 'board')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9а-яё]+/gi, '-')
    .replace(/^-+|-+$/g, '') || 'board';
}

async function getCreatedProfileMedia(profileBoard) {
  const username = String(profileBoard.username || '').trim();
  const userId = firstString(profileBoard.userId);
  if (!username || !userId) {
    throw new Error('Не удалось определить пользователя для загрузки созданных пинов.');
  }

  const sourceUrl = `/${encodeURIComponent(username)}/_created`;
  const allMedia = [];
  const seenPinIds = new Set();
  const seenBookmarks = new Set();
  let bookmark = null;
  let rawPinCount = 0;

  // Pinterest exposes Created pins through UserActivityPinsResource.
  // Follow its cursor instead of relying on the number shown on the profile.
  for (let page = 0; page < 100; page++) {
    const options = {
      exclude_add_pin_rep: true,
      field_set_key: 'grid_item',
      is_own_profile_pins: false,
      user_id: userId,
      username,
      page_size: 25
    };
    if (bookmark) options.bookmarks = [bookmark];

    const response = await requestPinterestResource(
      'UserActivityPinsResource',
      sourceUrl,
      options
    );
    const resource = response?.resource_response || {};
    const items = Array.isArray(resource.data) ? resource.data : [];
    rawPinCount += items.length;

    for (const pin of items) {
      const pinId = firstString(pin?.id, pin?.pin_id, pin?.node_id);
      if (pinId && seenPinIds.has(pinId)) continue;
      if (pinId) seenPinIds.add(pinId);
      allMedia.push(...extractMedia(pin).map(item => ({
        ...item,
        boardId: String(profileBoard.id || ''),
        boardName: profileBoard.name || 'Created pins',
        boardUrl: sourceUrl,
        sourceType: 'created'
      })));
    }

    const next = extractNextBookmark(response, resource);
    if (!items.length || !next || next === '-end-' || next === bookmark || seenBookmarks.has(next)) {
      break;
    }
    seenBookmarks.add(next);
    bookmark = next;
    await sleep(200);
  }

  const unique = [];
  const seenUrls = new Set();
  for (const media of allMedia) {
    if (!media?.url) continue;
    const key = `${media.type || 'image'}|${media.url}`;
    if (seenUrls.has(key)) continue;
    seenUrls.add(key);
    unique.push(media);
  }

  if (!unique.length) {
    throw new Error('В созданных публикациях этого профиля не найдено доступного медиа.');
  }

  Object.defineProperty(unique, 'stats', {
    value: {
      uniqueMedia: unique.length,
      uniqueImages: unique.filter(item => item.type === 'image').length,
      uniqueVideos: unique.filter(item => item.type === 'video').length,
      profileBoards: 1,
      boardStats: [{
        id: String(profileBoard.id || ''),
        name: profileBoard.name || 'Created pins',
        pinCount: profileBoard.pinCount ?? rawPinCount,
        mediaCount: unique.length
      }],
      rawFeedPinCount: rawPinCount,
      duplicateImages: Math.max(0, allMedia.length - unique.length)
    },
    enumerable: false
  });

  return { media: unique, stats: unique.stats };
}

async function getPinterestMediaLimit() {
  // Pinterest shares booruLimit with Booru by design; JoyReactor uses its own independent setting.
  try {
    const settings = await chrome.storage.local.get({ booruLimit: '500' });
    if (String(settings.booruLimit) === 'unlimited') return Infinity;
    const value = Number(settings.booruLimit);
    return Number.isFinite(value) && value > 0 ? Math.floor(value) : 500;
  } catch {
    return 500;
  }
}

async function getSelectedBoardsMedia(boards) {
  if (!boards.length) throw new Error('Не выбрано ни одной доски.');

  if (boards.some(board => board?.type === 'created')) {
    if (boards.length !== 1 || boards[0]?.type !== 'created') {
      throw new Error('Созданные пины обрабатываются отдельно от сохранённых досок.');
    }
    return getCreatedProfileMedia(boards[0]);
  }

  const allMedia = [];
  const boardStats = [];
  const mediaLimit = await getPinterestMediaLimit();

  for (let i = 0; i < boards.length && allMedia.length < mediaLimit; i++) {
    const board = boards[i];
    const boardInfo = {
      username: String(board.username || '').trim(),
      slug: String(board.slug || '').trim(),
      boardName: String(board.name || board.slug || `Доска ${i + 1}`).trim(),
      sourceUrl: String(board.url || '').trim()
    };

    if (!boardInfo.username || !boardInfo.slug || !boardInfo.sourceUrl) {
      throw new Error(`Некорректные данные доски №${i + 1}.`);
    }

    const media = await getBoardPins(boardInfo, { maxMedia: mediaLimit - allMedia.length });
    const tagged = media.map((item) => ({
      ...item,
      boardId: String(board.id || item.boardId || ''),
      boardName: boardInfo.boardName,
      boardUrl: boardInfo.sourceUrl
    }));
    allMedia.push(...tagged);
    boardStats.push({
      id: String(board.id || ''),
      name: boardInfo.boardName,
      pinCount: board.pinCount ?? null,
      mediaCount: tagged.length
    });
  }

  const unique = [];
  const seen = new Set();
  for (const media of allMedia) {
    if (!media?.url) continue;
    const key = `${media.type || 'image'}|${media.url}`;
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(media);
  }

  Object.defineProperty(unique, 'stats', {
    value: {
      uniqueMedia: unique.length,
      uniqueImages: unique.filter((item) => item.type === 'image').length,
      uniqueVideos: unique.filter((item) => item.type === 'video').length,
      profileBoards: boards.length,
      boardStats,
      duplicateImages: Math.max(0, allMedia.length - unique.length)
    },
    enumerable: false
  });

  return { media: unique, stats: unique.stats };
}

function parseProfileUrl(urlString = location.href) {
  try {
    const url = new URL(urlString);
    if (!/pinterest\.[^/]+$/i.test(url.hostname)) return null;
    const parts = url.pathname.split('/').filter(Boolean);
    if (!(parts.length === 1 || (parts.length >= 2 && ['_saved', '_created'].includes(parts[1].toLowerCase())))) return null;
    const username = decodeURIComponent(parts[0]);
    if (!username || ['pin', 'settings', 'search', 'ideas', 'categories'].includes(username.toLowerCase())) return null;
    const section = (parts[1] || '').toLowerCase();
    return {
      username,
      mode: section === '_created' ? 'created' : 'saved'
    };
  } catch {
    return null;
  }
}

async function getBoardPins(board = parseBoardUrl(), options = {}) {
  if (!board) {
    throw new Error(
      'Текущая страница не похожа на Pinterest-доску. Откройте страницу вида /username/board-name/.'
    );
  }

  console.log('[PBD] Board:', board);

  let boardObject = null;
  let boardId = firstString(board.id);

  // Profile mode already gives us the board id. Prefer it because a profile
  // response can occasionally contain a non-string URL/title representation.
  if (boardId) {
    try {
      const byId = await requestPinterestResource(
        'BoardResource',
        board.sourceUrl || `/${encodeURIComponent(board.username)}/${encodeURIComponent(board.slug)}/`,
        {
          board_id: boardId,
          field_set_key: 'detailed'
        }
      );
      boardObject = byId?.resource_response?.data || null;
    } catch (err) {
      console.warn('[PBD] BoardResource by board_id failed, trying username/slug:', err);
    }
  }

  if (!boardObject) {
    const boardData = await requestPinterestResource(
      'BoardResource',
      board.sourceUrl,
      {
        username: board.username,
        slug: board.slug,
        field_set_key: 'detailed'
      }
    );
    boardObject = boardData?.resource_response?.data || null;
  }

  boardId = firstString(boardObject?.id, boardId);

  // When the board was opened via ?tabId=..., resolve its canonical URL and
  // owner from BoardResource so feed requests use the same context as a
  // regular /username/board-name/ page.
  if (boardObject) {
    const rawBoardUrl = firstString(boardObject.url, boardObject.url_with_slug);
    if (rawBoardUrl) {
      try {
        const canonicalUrl = new URL(rawBoardUrl, location.origin);
        const canonicalParts = canonicalUrl.pathname.split('/').filter(Boolean);
        if (canonicalParts.length >= 2) {
          board.username = decodeURIComponent(canonicalParts[0]);
          board.slug = decodeURIComponent(canonicalParts[1]);
          board.sourceUrl = `/${encodeURIComponent(board.username)}/${encodeURIComponent(board.slug)}/`;
        }
      } catch {}
    }
    if (!board.username && boardObject.owner?.username) {
      board.username = String(boardObject.owner.username);
    }
  }

  const boardPinCount = Number.isFinite(Number(boardObject?.pin_count))
    ? Number(boardObject.pin_count)
    : (Number.isFinite(Number(board.pinCount)) ? Number(board.pinCount) : null);

  if (!boardId) {
    throw new Error(
      'Не удалось получить ID доски через Pinterest. Возможно, Pinterest изменил свой внутренний API.'
    );
  }

  console.log('[PBD] Board ID:', boardId);

  const allMedia = [];
  const mediaLimit = Number.isFinite(options.maxMedia) ? Math.max(0, Math.floor(options.maxMedia)) : await getPinterestMediaLimit();
  const seenMediaKeys = new Set();
  const appendMedia = (items) => {
    for (const item of items || []) {
      if (!item?.url) continue;
      const key = `${item.type || 'image'}|${item.url}`;
      if (seenMediaKeys.has(key)) continue;
      if (allMedia.length >= mediaLimit) break;
      seenMediaKeys.add(key);
      allMedia.push(item);
    }
  };
  let rawFeedPinCount = 0;
  let detectedSections = [];

  try {
    detectedSections = await getBoardSections(boardId, board.sourceUrl);
    if (detectedSections.length) {
      console.log(`[PBD] Board has ${detectedSections.length} sections`);
    }
  } catch (err) {
    console.warn('[PBD] BoardSectionsResource failed; continuing with board feed:', err);
  }

  const pinsWithoutMedia = [];
  let bookmark = null;
  const seenBookmarks = new Set();
  let carouselPins = 0;
  let carouselImages = 0;
  let detectedVideos = 0;

  // Сначала собираем разделы, чтобы при дедупликации медиа сохранилась
  // привязка пина к разделу. Родительская лента идёт после них и служит
  // источником для пинов без раздела.
  const feeds = [...detectedSections, { sectionId: null, sectionName: null }];

  for (const feed of feeds) {
    if (allMedia.length >= mediaLimit) break;
    try {
      const result = await collectBoardFeed({
        boardId,
        sourceUrl: board.sourceUrl,
        sectionId: feed.sectionId,
        sectionName: feed.sectionName,
        sectionUrl: feed.sectionUrl,
        onMedia: appendMedia,
        shouldStop: () => allMedia.length >= mediaLimit,
        onPinCount: (count) => { rawFeedPinCount += count; },
        onCarousel: (pins, images) => { carouselPins += pins; carouselImages += images; },
        onVideos: (count) => { detectedVideos += count; },
        onMissing: (items) => pinsWithoutMedia.push(...items)
      });
      console.log(`[PBD] Feed ${feed.sectionName ? `section "${feed.sectionName}"` : 'board'} collected ${result.items} pins`);
    } catch (err) {
      if (feed.sectionId) {
        console.warn(`[PBD] Section "${feed.sectionName}" failed:`, err);
      } else if (detectedSections.length) {
        // Some Pinterest versions reject the parent feed when sections exist.
        // The section feeds above/below are still useful, so don't abort here.
        console.warn('[PBD] Parent board feed failed; sections will be used:', err);
      } else {
        throw err;
      }
    }
  }

  // Resolve only pins for which BoardFeedResource returned no usable media.
  // A carousel can also be returned here; extractImageMedia() handles both.
  if (pinsWithoutMedia.length && allMedia.length < mediaLimit) {
    const uniqueMissing = [];
    const seenMissingIds = new Set();

    for (const candidate of pinsWithoutMedia) {
      if (!seenMissingIds.has(candidate.id)) {
        seenMissingIds.add(candidate.id);
        uniqueMissing.push(candidate);
      }
    }

    console.log(
      `[PBD] ${uniqueMissing.length} pins had no media in BoardFeedResource; resolving via PinResource`
    );

    for (let i = 0; i < uniqueMissing.length && allMedia.length < mediaLimit; i++) {
      const candidate = uniqueMissing[i];
      let resolved = [];

      for (let attempt = 1; attempt <= 2; attempt++) {
        try {
          const pinResponse = await requestPinterestResource(
            'PinResource',
            `/pin/${candidate.id}/`,
            {
              id: candidate.id,
              field_set_key: 'detailed'
            }
          );

          const pin = pinResponse?.resource_response?.data;
          resolved = extractMedia(pin);
          break;
        } catch (err) {
          if (attempt === 2) {
            console.warn(`[PBD] PinResource failed for ${candidate.id}:`, err);
          } else {
            await sleep(500);
          }
        }
      }

      if (resolved.length) {
        appendMedia(resolved);
        if (resolved.some((item) => item.isCarousel)) {
          carouselPins++;
          carouselImages += resolved.length;
        }
        console.log(
          `[PBD] Resolved missing media ${i + 1}/${uniqueMissing.length}: ${candidate.id} (${resolved.length} media)`
        );
      } else {
        console.warn(`[PBD] Could not resolve media for pin ${candidate.id}`);
      }

      if (i + 1 < uniqueMissing.length) await sleep(250);
    }
  }

  // De-duplicate actual media, not pins. One carousel pin can therefore
  // legitimately produce many gallery entries, while repeated URLs are kept once.
  const unique = [];
  const seenUrls = new Set();

  for (const media of allMedia) {
    if (!media?.url) continue;
    const dedupeKey = `${media.type || 'image'}|${media.url}`;
    if (seenUrls.has(dedupeKey)) continue;
    seenUrls.add(dedupeKey);
    unique.push(media);
  }

  if (!unique.length) {
    throw new Error('Pinterest вернул доску, но не вернул ни одной картинки.');
  }

  const pinsWithImages = new Set(
    allMedia.map((item) => item.pinId).filter(Boolean)
  ).size;

  Object.defineProperty(unique, 'stats', {
    value: {
      boardPinCount,
      rawFeedPinCount,
      pinsWithImages,
      rawImageMediaCount: allMedia.length,
      uniqueImages: unique.filter((item) => item.type === 'image').length,
      duplicateImages: Math.max(0, allMedia.length - unique.length),
      uniqueMedia: unique.length,
      uniqueVideos: unique.filter((item) => item.type === 'video').length,
      unresolvedPins: Math.max(0, rawFeedPinCount - pinsWithImages),
      carouselPins,
      carouselImages,
      detectedVideos
    },
    enumerable: false
  });

  console.log(
    `[PBD] Collected ${unique.length} unique media from ${rawFeedPinCount} pins; carousels=${carouselPins}, videos=${detectedVideos}`
  );

  return unique;
}

async function getBoardSections(boardId, sourceUrl) {
  const sections = [];
  let bookmark = null;
  const seen = new Set();
  let boardParts = null;

  try {
    const u = new URL(sourceUrl, location.origin);
    const parts = u.pathname.split('/').filter(Boolean);
    if (parts.length >= 2) boardParts = { username: parts[0], boardSlug: parts[1] };
  } catch {}

  for (let page = 0; page < 100; page++) {
    const options = { board_id: String(boardId), page_size: 250 };
    if (bookmark) options.bookmarks = [bookmark];

    const response = await requestPinterestResource('BoardSectionsResource', sourceUrl || '/', options);
    const resource = response?.resource_response || {};
    const data = resource.data;
    const items = Array.isArray(data)
      ? data
      : Array.isArray(data?.items)
        ? data.items
        : Array.isArray(data?.sections)
          ? data.sections
          : Array.isArray(resource.items)
            ? resource.items
            : [];

    for (const item of items) {
      const id = firstString(item?.id, item?.section_id, item?.node_id);
      if (!id || seen.has(id)) continue;
      seen.add(id);

      const name = firstString(item?.name, item?.title, item?.section_name) || `Раздел ${sections.length + 1}`;
      const rawUrl = firstString(item?.url, item?.section_url, item?.link);
      let sectionUrl = rawUrl;
      let slug = firstString(item?.slug, item?.section_slug);

      if (sectionUrl) {
        try {
          const u = new URL(sectionUrl, location.origin);
          const parts = u.pathname.split('/').filter(Boolean);
          if (parts.length >= 3) slug = slug || parts[2];
          sectionUrl = u.pathname;
        } catch {}
      }

      if (!slug) {
        slug = name
          .toLowerCase()
          .normalize('NFKD')
          .replace(/[\\u0300-\\u036f]/g, '')
          .replace(/[^a-z0-9а-яё]+/gi, '-')
          .replace(/^-+|-+$/g, '');
      }

      if (!sectionUrl && boardParts && slug) {
        sectionUrl = `/${encodeURIComponent(boardParts.username)}/${encodeURIComponent(boardParts.boardSlug)}/${encodeURIComponent(slug)}/`;
      }

      sections.push({ sectionId: id, sectionName: name, sectionSlug: slug, sectionUrl: sectionUrl || sourceUrl || '/' });
    }

    const next = extractNextBookmark(response, resource);
    if (!next || next === '-end-' || next === bookmark || seen.has(`bookmark:${next}`)) break;
    seen.add(`bookmark:${next}`);
    bookmark = next;
    if (items.length === 0) break;
    await sleep(200);
  }

  return sections;
}

async function collectBoardFeed({ boardId, sourceUrl, sectionId, sectionName, sectionUrl, onMedia, onPinCount, onCarousel, onVideos, onMissing, shouldStop = () => false }) {
  async function collectPages(resourceName, feedSourceUrl, baseOptions) {
    let bookmark = null;
    const seenBookmarks = new Set();
    let totalItems = 0;

    for (let page = 0; page < 100; page++) {
      const options = { ...baseOptions };
      if (bookmark) options.bookmarks = [bookmark];

      const response = await requestPinterestResource(
        resourceName,
        feedSourceUrl || sourceUrl || '/',
        options
      );

      const resource = response?.resource_response || {};
      let items = resource.data;
      if (items && !Array.isArray(items) && Array.isArray(items.results)) {
        items = items.results;
      }
      if (!Array.isArray(items)) items = [];

      totalItems += items.length;
      onPinCount(items.length);

      for (const pin of items) {
        if (shouldStop()) break;
        const media = extractMedia(pin);
        if (hasCarousel(pin)) onCarousel(1, media.length);
        onVideos(countVideos(pin));

        if (!media.length) {
          if (pin?.id) {
            onMissing([{
              id: String(pin.id),
              pinUrl: `${location.origin}/pin/${pin.id}/`
            }]);
          }
          continue;
        }

        onMedia(media.map((item) => sectionName
          ? ({ ...item, sectionName })
          : item));
        if (shouldStop()) break;
      }

      if (shouldStop()) break;
      const nextBookmark = extractNextBookmark(response, resource);
      if (
        !nextBookmark ||
        nextBookmark === '-end-' ||
        nextBookmark === bookmark ||
        seenBookmarks.has(nextBookmark)
      ) break;

      seenBookmarks.add(nextBookmark);
      bookmark = nextBookmark;
      await sleep(200);
    }

    return { items: totalItems };
  }

  // IMPORTANT: Pinterest does NOT use BoardFeedResource + section_id for
  // section contents. The current web API has a dedicated
  // BoardSectionPinsResource, with options: { section_id }.
  // See also gallery-dl's current PinterestAPI implementation.
  if (sectionId) {
    return collectPages(
      'BoardSectionPinsResource',
      sectionUrl || sourceUrl,
      { section_id: String(sectionId) }
    );
  }

  return collectPages(
    'BoardFeedResource',
    sourceUrl,
    {
      board_id: String(boardId),
      board_url: sourceUrl,
      page_size: 250,
      field_set_key: 'react_grid_pin',
      currentFilter: -1,
      sort: 'default',
      layout: 'default'
    }
  );
}

function hasCarousel(pin) {
  return Boolean(
    pin &&
    pin.carousel_data &&
    Array.isArray(pin.carousel_data.carousel_slots) &&
    pin.carousel_data.carousel_slots.length > 0
  );
}

function countVideos(value) {
  if (!value || typeof value !== 'object') return 0;

  let count = 0;
  if (value.videos?.video_list && typeof value.videos.video_list === 'object') {
    count += 1;
  }

  if (Array.isArray(value.carousel_data?.carousel_slots)) {
    for (const slot of value.carousel_data.carousel_slots) {
      if (slot?.videos?.video_list) count += 1;
    }
  }

  return count;
}

function getPinTitle(pin) {
  return firstString(
    pin?.title,
    pin?.grid_title,
    pin?.name,
    pin?.seo_title
  );
}

function extractMedia(pin) {
  if (!pin || typeof pin !== 'object') return [];

  const pinId = pin.id ? String(pin.id) : null;
  const pinUrl = pinId ? `${location.origin}/pin/${pinId}/` : null;
  const slots = pin.carousel_data?.carousel_slots;

  if (Array.isArray(slots) && slots.length) {
    const result = [];

    slots.forEach((slot, index) => {
      const video = getBestVideo(slot);
      const imageUrl = getOriginalImageUrl(slot);

      if (video?.url) {
        result.push({
          id: pinId ? `${pinId}:video:${index}` : null,
          pinId,
          url: video.url,
          previewUrl: imageUrl || video.thumbnail || null,
          type: 'video',
          variant: video.variant || 'mp4',
          isCarousel: true,
          mediaIndex: index,
          mediaCount: slots.length,
          width: video.width || null,
          height: video.height || null,
          duration: video.duration || null,
          title: getPinTitle(pin)
        });
      } else if (imageUrl) {
        result.push({
          id: pinId ? `${pinId}:${index}` : null,
          pinId,
          url: imageUrl,
          previewUrl: imageUrl,
          type: 'image',
          variant: 'original',
          isCarousel: true,
          mediaIndex: index,
          mediaCount: slots.length,
          title: getPinTitle(pin)
        });
      }
    });

    return result;
  }

  const video = getBestVideo(pin);
  if (video?.url) {
    return [{
      id: pinId ? `${pinId}:video` : null,
      pinId,
      url: video.url,
      previewUrl: getOriginalImageUrl(pin) || video.thumbnail || null,
      type: 'video',
      variant: video.variant || 'mp4',
      isCarousel: false,
      mediaIndex: 0,
      mediaCount: 1,
      width: video.width || null,
      height: video.height || null,
      duration: video.duration || null,
      title: getPinTitle(pin)
    }];
  }

  const url = getOriginalImageUrl(pin);
  return url
    ? [{
        id: pinId,
        pinId,
        url,
        previewUrl: url,
        type: 'image',
        variant: 'original',
        isCarousel: false,
        mediaIndex: 0,
        mediaCount: 1,
        title: getPinTitle(pin)
      }]
    : [];
}

function getBestVideo(value) {
  const list = value?.videos?.video_list;
  if (!list || typeof list !== 'object') return null;

  const candidates = Object.entries(list)
    .map(([key, item]) => ({ key, ...(item || {}) }))
    .filter((item) => typeof item.url === 'string' && /^https?:\/\//i.test(item.url))
    .filter((item) => /\.mp4(?:$|[?#])/i.test(item.url) || /mp4/i.test(item.key));

  if (!candidates.length) return null;

  candidates.sort((a, b) => {
    const areaA = Number(a.width || 0) * Number(a.height || 0);
    const areaB = Number(b.width || 0) * Number(b.height || 0);
    if (areaB !== areaA) return areaB - areaA;
    return Number(b.duration || 0) - Number(a.duration || 0);
  });

  const best = candidates[0];
  return {
    url: best.url,
    thumbnail: best.thumbnail || null,
    width: Number(best.width || 0) || null,
    height: Number(best.height || 0) || null,
    duration: Number(best.duration || 0) || null,
    variant: 'mp4'
  };
}

function extractNextBookmark(response, resource) {
  // Current/older Pinterest variants:
  //   resource_response.bookmark
  //   resource.options.bookmarks[0]
  //   resource_response.bookmark is sometimes null while resource.options
  //   contains the actual cursor.
  const candidates = [
    resource && resource.bookmark,
    resource &&
      resource.options &&
      Array.isArray(resource.options.bookmarks)
      ? resource.options.bookmarks[0]
      : null,
    response &&
      response.resource &&
      response.resource.options &&
      Array.isArray(response.resource.options.bookmarks)
      ? response.resource.options.bookmarks[0]
      : null
  ];

  for (const candidate of candidates) {
    if (
      typeof candidate === 'string' &&
      candidate.length > 0
    ) {
      return candidate;
    }
  }

  return null;
}

async function requestPinterestResource(resourceName, sourceUrl, options) {
  if (scanCancelled) {
    const err = new Error('Анализ остановлен пользователем.');
    err.name = 'PBD_CANCELLED';
    throw err;
  }

  const payload = {
    options,
    context: {}
  };

  const params = new URLSearchParams();
  params.set('source_url', sourceUrl);
  params.set('data', JSON.stringify(payload));
  params.set('_', String(Date.now()));

  const url =
    `${location.origin}/resource/${resourceName}/get/?${params.toString()}`;

  const controller = new AbortController();
  activeRequestController = controller;

  let response;
  try {
    response = await fetch(url, {
      method: 'GET',
      credentials: 'include',
      headers: {
        'Accept': 'application/json, text/javascript, */*; q=0.01',
        'X-Requested-With': 'XMLHttpRequest',
        'X-Pinterest-PWS-Handler': (
          resourceName === 'UserResource' || resourceName === 'UserActivityPinsResource'
        ) ? 'www/[username]/_created.js' : 'www/index.js'
      },
      cache: 'no-store',
      signal: controller.signal
    });
  } catch (err) {
    if (scanCancelled || err?.name === 'AbortError') {
      const cancelError = new Error('Анализ остановлен пользователем.');
      cancelError.name = 'PBD_CANCELLED';
      throw cancelError;
    }
    throw err;
  } finally {
    if (activeRequestController === controller) activeRequestController = null;
  }

  if (scanCancelled) {
    const err = new Error('Анализ остановлен пользователем.');
    err.name = 'PBD_CANCELLED';
    throw err;
  }

  if (!response.ok) {
    throw new Error(
      `Pinterest ${resourceName}: HTTP ${response.status}`
    );
  }

  let json;

  try {
    json = await response.json();
  } catch {
    throw new Error(
      `Pinterest ${resourceName}: сервер вернул не JSON.`
    );
  }

  const resource = json && json.resource_response;

  if (!resource) {
    throw new Error(
      `Pinterest ${resourceName}: отсутствует resource_response.`
    );
  }

  if (resource.status && resource.status !== 'success') {
    throw new Error(
      `Pinterest ${resourceName}: ${resource.message || resource.status}`
    );
  }

  return json;
}

function parseBoardUrl() {
  const url = new URL(location.href);

  if (!/(^|\.)pinterest\.[^/]+$/i.test(url.hostname)) {
    return null;
  }

  const parts = url.pathname
    .split('/')
    .filter(Boolean);

  // Pinterest sometimes opens a board from the home feed as /?tabId=<board_id>.
  // In this route the board ID is the reliable identifier; BoardResource will
  // provide the canonical owner/name URL after resolving it.
  const tabBoardId = url.searchParams.get('tabId');
  if (tabBoardId && /^\d+$/.test(tabBoardId) && parts.length === 0) {
    return {
      id: tabBoardId,
      username: '',
      slug: `board-${tabBoardId}`,
      sourceUrl: '/'
    };
  }

  if (parts.length < 2) {
    return null;
  }

  if (parts[1].startsWith('_') || ['followers', 'following'].includes(parts[1].toLowerCase())) {
    return null;
  }

  const username = decodeURIComponent(parts[0]);
  const slug = decodeURIComponent(parts[1]);

  // /pin/... is not a board.
  if (username.toLowerCase() === 'pin') {
    return null;
  }

  // Pinterest can put extra path components after the board name
  // (sections, etc.). For this downloader we use the board itself.
  const sourceUrl = `/${encodeURIComponent(username)}/${encodeURIComponent(slug)}/`;

  return {
    username,
    slug,
    sourceUrl
  };
}

function getOriginalImageUrl(pin) {
  if (!pin || typeof pin !== 'object') {
    return null;
  }

  const images = pin.images;

  if (!images || typeof images !== 'object') {
    return null;
  }

  // Prefer Pinterest's original image.
  if (images.orig && images.orig.url) {
    return normalizePinterestImageUrl(images.orig.url);
  }

  // Fallback: select the largest available image.
  const candidates = Object.values(images)
    .filter((item) => item && item.url)
    .sort((a, b) => {
      const areaA = Number(a.width || 0) * Number(a.height || 0);
      const areaB = Number(b.width || 0) * Number(b.height || 0);
      return areaB - areaA;
    });

  return candidates.length
    ? normalizePinterestImageUrl(candidates[0].url)
    : null;
}

function normalizePinterestImageUrl(url) {
  if (typeof url !== 'string' || !/^https?:\/\//i.test(url)) {
    return null;
  }

  try {
    const parsed = new URL(url);

    if (!/pinimg\.com$/i.test(parsed.hostname)) {
      return null;
    }

    // Keep the original path if Pinterest supplied /originals/.
    // For old image URLs that contain a size directory, upgrade it.
    parsed.pathname = parsed.pathname.replace(
      /\/(?:\d+x\d*|\d+x|236x|474x|564x|736x|1200x)\//i,
      '/originals/'
    );

    return parsed.href;
  } catch {
    return null;
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
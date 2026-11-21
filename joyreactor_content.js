console.log('[Universal] JoyReactor adapter loaded v0.6.0 (GraphQL API)');

let scanCancelled = false;

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'cancelScan') {
    scanCancelled = true;
    sendResponse({ success: true });
    return;
  }
  if (message.action !== 'fetchBoardPins') return;

  scanCancelled = false;
  scanJoyReactorApi()
    .then(result => {
      const normalized = globalThis.UDMedia.normalizeResult(result);
      sendResponse({ success: true, data: normalized.media, stats: normalized.stats });
    })
    .catch(err => sendResponse({ success: false, error: err?.message || String(err) }));

  return true;
});

async function scanJoyReactorApi() {
  const settings = await chrome.storage.local.get({ booruLimit: '500' });
  const maxPosts = settings.booruLimit === 'unlimited' ? Infinity : Number(settings.booruLimit);
  
  const path = location.pathname.toLowerCase();
  let tagName = '';
  
  // JoyReactor превращает поисковые запросы в страницы тегов
  if (path.startsWith('/tag/')) {
    tagName = decodeURIComponent(path.split('/')[2]);
  } else if (path.startsWith('/search/-/tags/')) {
    tagName = decodeURIComponent(path.split('/')[4]);
  } else if (location.search.includes('q=')) {
    tagName = new URLSearchParams(location.search).get('q');
  }

  if (!tagName) {
    throw new Error('API-парсер сейчас работает только на страницах тегов и поиска (как на Booru). Откройте нужный тег.');
  }

  // Определяем состояние NSFW-переключателя на клиенте
  let isNsfwAllowed = true; 
  const nsfwSwitcher = document.querySelector('.nsfw_sswither');
  if (nsfwSwitcher && nsfwSwitcher.classList.contains('sfw')) {
      isNsfwAllowed = false; // Ползунок жестко стоит в SFW
  }

  const allMedia = [];
  const seenUrls = new Set();
  let page = 1;

  console.log(`[JoyReactor API] Начинаем сбор по тегу: ${tagName}`);

  while (allMedia.length < maxPosts) {
    if (scanCancelled) throw cancelledError();

    // Полностью повторяем GraphQL запрос из исходников JoySave
    const queryPayload = {
        query: `{
          tag(name:"${tagName}") { 
            postPager(type:ALL) { 
              posts(page:${page}) { 
                id 
                nsfw 
                unsafe 
                seoAttributes{title} 
                attributes{ 
                  ... on AttributePicture { 
                    id 
                    image { type width height hasVideo } 
                  } 
                } 
              } 
            } 
          } 
        }`
    };

    const response = await fetch('https://api.joyreactor.cc/graphql', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(queryPayload),
        credentials: 'include'
    });

    if (!response.ok) throw new Error(`API Error: ${response.status}`);
    
    const json = await response.json();
    const posts = json?.data?.tag?.postPager?.posts;
    
    if (!posts || posts.length === 0) {
        console.log('[JoyReactor API] Посты закончились.');
        break; 
    }

    console.log(`[JoyReactor API] Страница ${page}: получено ${posts.length} постов.`);

    for (const post of posts) {
        if (allMedia.length >= maxPosts) break;

        // Фильтр SFW/NSFW
        if (!isNsfwAllowed && (post.nsfw || post.unsafe)) {
            continue;
        }

        const postId = atob(post.id).replace('Post:', '');
        let title = post.seoAttributes?.title || `jr_post_${postId}`;
        title = title.split(' :: ')[0].substring(0, 80).replace(/[^a-zA-Z0-9_а-яА-ЯёЁ -]/g, '_');

        const attrs = post.attributes || [];
        
        for (let i = 0; i < attrs.length; i++) {
            const attr = attrs[i];
            if (!attr.image) continue;

            // В GraphQL ID картинки закодирован в Base64 (PostAttributePicture:XXXXX)
            const decodedAttrId = atob(attr.id);
            const picId = decodedAttrId.replace('PostAttributePicture:', '').replace('CommentAttributePicture:', '');

            const type = (attr.image.type || '').toUpperCase();
            const hasVideo = attr.image.hasVideo;
            
            let ext = 'jpeg';
            let mediaType = 'image';
            let folder = 'full';
            let url = '';
            
            if (type === 'GIF') {
                ext = 'gif';
                folder = ''; // гифки лежат в корне /post/
            } else if (type === 'WEBM' || hasVideo) {
                ext = 'webm';
                mediaType = 'video';
                folder = 'webm';
            } else if (type === 'MP4') {
                ext = 'mp4';
                mediaType = 'video';
                folder = 'mp4';
            }

            if (folder === '') {
                url = `https://img10.reactor.cc/pics/post/post-${picId}.${ext}`;
            } else {
                url = `https://img10.reactor.cc/pics/post/${folder}/post-${picId}.${ext}`;
            }

            const previewUrl = `https://img10.reactor.cc/pics/post/post-${picId}.jpeg`;

            if (!seenUrls.has(url)) {
                seenUrls.add(url);
                allMedia.push({
                    url: url,
                    previewUrl: type === 'GIF' ? url : previewUrl, 
                    type: mediaType,
                    pinId: postId,
                    id: `jr_${postId}_${i}`,
                    title: title,
                    pinUrl: `${location.origin}/post/${postId}`,
                    boardName: tagName,
                    mediaIndex: i,
                    mediaCount: attrs.length,
                    isCarousel: attrs.length > 1
                });
            }
        }
    }
    page++;
    await new Promise(r => setTimeout(r, 300)); // Задержка, чтобы не перегружать API
  }

  if (allMedia.length === 0) {
      throw new Error('По вашему запросу ничего не найдено, либо посты скрыты фильтром SFW.');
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
  const err = new Error('Операция остановлена.');
  err.name = 'PBD_CANCELLED';
  return err;
}

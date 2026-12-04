# X / Twitter adapter research — 0.36

**Status:** preliminary research only. The attempted in-project adapter was removed; implementation is paused until real X responses are collected with the separate research extension.  
**Target sites:** `x.com`, `twitter.com` (including `mobile.x.com` only if required by testing).

## 1. Findings

### Images

- Tweet media is represented as an array, not a single image field. The legacy response shape uses `extended_entities.media[]`; each photo has `type: "photo"` and `media_url_https`. A post may contain multiple photos (commonly up to four), so every media entry must be emitted separately.
- Photo URLs are served from `pbs.twimg.com`. For originals, X uses the `format=<source-format>&name=orig` form. The format must match the stored original format; blindly forcing JPG can fail for PNG uploads.
- Do not treat a video's `media_url_https` as the video file: it is the poster/thumbnail. Video files are described separately by `video_info.variants[]`.

### Video and animated GIF

- Video records expose `video_info.variants[]` with URL, content type and (for progressive renditions) bitrate. Prefer direct MP4 variants and select the best rendition according to the downloader's format/quality settings.
- Some posts expose HLS playlists without a progressive MP4. The current browser download pipeline cannot safely save an HLS playlist as a playable video by simply downloading the playlist URL. Such posts should report a clear unsupported-stream message rather than saving a misleading file.
- X animated GIF posts are delivered as short video-like media; classify them distinctly if metadata allows, but they can use the existing video/GIF processing path.

### Single-post lookup vs. feeds

There are two technically different use cases:

1. **A single post page** — the page already contains its tweet ID and often its media data. A public syndication endpoint (`cdn.syndication.twimg.com/tweet-result`) can serve as a fallback for publicly accessible posts. Its token is derived from the post ID. This is a useful fallback, not a guaranteed API contract; deleted, protected, age-restricted or otherwise unavailable posts can fail.
2. **Profile timelines / media feeds** — X's web app loads these through internal GraphQL/timeline requests. Query operation IDs and response shapes change over time. A current reverse-engineering reference reports that the older `UserTweets` operation has been replaced in the web client by `UserOriginalsTimeline`; hardcoding a query ID is therefore fragile.

An open-source MV3 extension currently demonstrates a lower-coupling approach: a small script in the page's MAIN world observes the page's own fetch/XHR responses, extracts media metadata from GraphQL responses, and passes normalized records to the isolated content script. A syndication lookup is used as a single-post fallback. This approach reuses data X has already delivered to the current browser session instead of inventing its own authenticated GraphQL requests.

## 2. Recommended architecture for this project

Keep the same adapter contract used by Pinterest, Pixiv, Booru and JoyReactor:

- Add an X adapter file and register it through `shared/adapter-runtime.js`.
- Add a MAIN-world capture script at `document_start` for X pages. It should observe only relevant timeline/tweet responses, parse a cloned response without consuming the page's response body, and send normalized records through a narrowly scoped `window.postMessage` bridge.
- Keep the isolated content script responsible for validating the message origin/source, deduplicating records, extracting post IDs and returning `shared/media.js` objects to the popup.
- Use the public syndication endpoint only as a fallback for a directly opened public post when the page's own response did not provide enough media metadata.
- Resolve image originals by changing only the size parameter to `name=orig`, preserving the source format. Do not rewrite unrelated query parameters.
- Parse all photos in a post and all progressive video variants. Preserve post ID, author, text/alt text and media index as metadata for naming and deduplication.
- Let the existing common downloader handle history, filename templates, folder/ZIP mode, queue and image/video processing. Do not create a second download queue or a separate settings system.

## 3. Proposed implementation slices

### 0.36a — single post + visible timeline capture

- Support `x.com/<user>/status/<id>` and equivalent `twitter.com` links.
- Support all photos in a post, including photo carousels.
- Support progressive MP4 video variants and X animated GIFs.
- Capture media from posts already loaded in a profile/home/search timeline, without automated scrolling.
- Deduplicate media across reposts/quotes and across timeline refreshes.
- Keep protected/deleted/unavailable posts unavailable unless the user's current X session itself can view them.

### 0.36b — profile/media pagination

Only after 0.36a is stable:
- Use the active page's own timeline response and cursor data where possible.
- Add bounded pagination only if the site response exposes a stable next cursor and the user explicitly starts a scan.
- Do not hardcode GraphQL query IDs or replay private requests with copied authorization tokens.
- No automatic scrolling. If the current page only exposes loaded posts, report that limitation instead of pretending the whole profile was scanned.

## 4. Permissions and privacy

Likely required host patterns:
- `https://x.com/*`, `https://*.x.com/*`
- `https://twitter.com/*`, `https://*.twitter.com/*`
- `https://pbs.twimg.com/*`
- `https://video.twimg.com/*`
- `https://cdn.syndication.twimg.com/*`

Before adding them, check the current manifest and request only the minimum patterns actually needed. If practical, media-CDN permissions should be optional and requested only when the user starts an X scan/download.

The adapter must use only content already visible to the user or returned by the current logged-in browser session. It must not bypass protected-account access, age gates, CAPTCHA, paid access or other access controls. Do not collect or persist X cookies, bearer tokens or CSRF tokens.

## 5. Risks and test matrix

- X can rename GraphQL operations, rotate query IDs, change response nesting or alter its DOM without notice.
- The MAIN-world bridge must validate `event.source === window`, exact origin and a private message tag; do not trust arbitrary page messages.
- Do not read full response bodies into memory when they do not contain media markers. Avoid retaining raw API responses.
- Test: one photo, 4-photo carousel, PNG original, very large original, video with several MP4 variants, HLS-only video, animated GIF, quote/repost with media, profile timeline, media tab, search timeline, logged-out public post, logged-in-only/protected post, deleted post, rate limit, Edge and Chrome.
- Confirm that repeated media URLs are deduplicated and that no page scrolling is triggered.

## 6. Sources reviewed

- `wangsen2020/x-media-downloader` — open-source MV3 reference for MAIN-world fetch/XHR capture, tweet media normalization and syndication fallback: https://github.com/wangsen2020/x-media-downloader
- `Kaloszer/x-video-downloader` — smaller reference for resolving a post ID from the visible player and using syndication to obtain progressive MP4 variants: https://github.com/Kaloszer/x-video-downloader
- `yt-dlp` Twitter extractor — actively maintained reference for X GraphQL/legacy/syndication behavior and the variability of guest/authenticated extraction: https://github.com/yt-dlp/yt-dlp/blob/master/yt_dlp/extractor/twitter.py
- X image URL research — `name=orig`, source-format preservation and the distinction between video poster and video variants: https://www.twitterapi.io/blog/twimg
- X GraphQL operation research — current profile timeline operation names and cursor-based pagination; this is reverse-engineered, not an official stable API: https://git.nite07.com/nite/x-mcp/src/commit/9657d6feb8ec29e9385c2141469ce87b2d1e1d74/docs/endpoints.md

**Decision:** do not implement the downloader adapter from assumptions alone. First capture representative real responses (single post, carousel, video, GIF, profile timeline) with `tools/x-response-collector/`, inspect the exported JSON, then design the adapter against the observed payloads.

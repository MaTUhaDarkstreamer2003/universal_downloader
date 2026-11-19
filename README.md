# Universal Downloader

**Current version:** `0.30.0`  
**Platform:** Chromium extensions (Manifest V3)  
**Primary UI:** browser side panel, with popup entry point  
**Project status:** working development build; site support varies by adapter.

Universal Downloader scans media on supported pages and sends the results to a shared gallery and download pipeline. The project keeps site-specific extraction logic in separate content scripts so that one site's API changes are less likely to affect another adapter.

## Supported sites and current status

| Site / adapter | Entry points and capabilities | Status |
|---|---|---|
| Pinterest (`content.js`) | Boards, board sections, profiles, images, videos and multi-media/carousel pins | Existing, mature adapter; preserve its behavior when changing shared code |
| Pixiv (`pixiv_content.js`) | Artwork pages, user illustrations, manga, bookmarks, multi-page works and Ugoira | Manually tested by the project owner |
| Booru family (`booru_content.js`) | Danbooru, Gelbooru-family sites, Moebooru-family sites, Rule34 HTML mode, e621 and e926; pagination and configurable result limit | Existing hosts reported manually tested; Rule34 HTML mode recently tested by the project owner; e621/e926 added in 0.30.0 and require manual testing |
| JoyReactor (`joyreactor_content.js`) | Tag/search pages, GraphQL-based post collection, multiple media items and SFW/NSFW filtering based on the site's visible switch | Manually tested by the project owner |

### Booru hosts configured in `manifest.json`

- e621 / e926: `e621.net`, `e926.net` — added in 0.30.0; uses the posts JSON endpoint and a browser-compatible `_client` identifier; not yet manually tested.
- Danbooru: `donmai.us`
- Gelbooru family: `gelbooru.com`, `safebooru.org`, `xbooru.com`, `realbooru.com`, `tbib.org`, `hypnohub.net`
- Rule34: `rule34.xxx` — HTML-based search/post extraction, with a global request pace and retries for temporary rate limits; manually tested by the project owner
- Moebooru family: `yande.re`, `konachan.com`, `konachan.net`

JoyReactor host patterns currently include `joyreactor.cc`, `safereactor.cc`, `reactor.cc` and `joyreactor.com`.

This list describes the hosts configured in the current manifest; it is not a guarantee that every page type or API variant on each host is supported.

## Shared downloader

The common UI and download flow are in `popup.js`; both `popup.html` and `sidepanel.html` load this file. Depending on the adapter, the shared flow includes scanning, a media gallery, selection, filename settings, download history and folder/ZIP output.

The UI includes a configurable Booru result limit. Current options are 200, 500, 1,000, 5,000 or unlimited results. Unlimited mode can use substantial memory on large searches.

Download history is stored locally in the browser. The extension does not implement cloud history synchronization.

## Pixiv Ugoira

Pixiv Ugoira is retrieved as a ZIP of image frames plus per-frame delays. The adapter downloads and parses that archive locally, decompresses supported entries with the browser's native `DecompressionStream`, draws frames to a canvas and records the animation with `MediaRecorder`.

- Output format: **WebM**, not MP4.
- The implementation does not load `fflate`, `unpkg` or another executable library from a CDN at runtime.
- The ZIP parser targets the usual Ugoira archive layout and supports stored (method 0) and DEFLATE (method 8) entries.
- Large animations are processed in memory; unusually large files may be memory-intensive.

See `PIXIV_ADAPTER_README.txt` and `UGOIRA_README.txt` for implementation notes.

## Project layout

| File / directory | Purpose |
|---|---|
| `manifest.json` | MV3 manifest, permissions, host patterns, content-script routing and DNR configuration |
| `background.js` | Service worker, downloads, side-panel handling, local history and network-related behavior |
| `popup.html` | Popup UI shell |
| `sidepanel.html` | Side-panel UI shell |
| `popup.js` | Shared UI, scan orchestration, gallery, settings and download pipeline |
| `content.js` | Pinterest adapter |
| `pixiv_content.js` | Pixiv adapter, including Ugoira handling |
| `booru_content.js` | Danbooru/Gelbooru/Moebooru-family, Rule34 HTML, e621 and e926 adapter |
| `joyreactor_content.js` | JoyReactor adapter |
| `rules/cdn_rules.json` | Active declarativeNetRequest rules, including Pixiv CDN Referer and Gelbooru Referer handling |
| `icons/` | Extension icons |
| `PIXIV_ADAPTER_README.txt` | Pixiv-specific notes |
| `UGOIRA_README.txt` | Ugoira conversion notes |

## Development notes

- Keep site-specific parsing in that site's adapter where practical.
- Avoid rewriting the established Pinterest/Pixiv paths while integrating a new site unless a concrete regression or shared architectural need is demonstrated.
- `manifest.json` is the source of truth for the release version and site routing.
- When changing supported host patterns, check both `host_permissions` and `content_scripts.matches`.
- Treat a JavaScript syntax check as a basic sanity check only: it does not prove that an adapter works against a live site's current API.

## Verification performed for this package

The source package was checked for:
- valid JSON in `manifest.json` and the active DNR rules file;
- JavaScript syntax with `node --check`;
- existence of manifest-referenced scripts, HTML entry points, icons and the active rules file.

These checks do **not** replace manual browser testing. The project owner reports that the existing adapters work during manual checks, including the new Rule34 HTML path. e621/e926 support is new in 0.30.0 and has not yet been manually tested in the owner’s Edge browser.

## Version notes

### 0.30.0
- Adds e621.net and e926.net support through their posts JSON endpoint.
- Improves Rule34 HTML scanning by overlapping two post-page fetch workers while globally spacing requests to about two per second; retries temporary 429/503 responses with backoff.
- Updates the Booru adapter documentation and supported host routing.
- New e621/e926 support still needs manual browser testing.

### 0.29.0
- Includes Pinterest and Pixiv adapters plus Booru-family and JoyReactor adapters.
- Adds a configurable Booru result limit and routes supported site pages to their respective adapters.

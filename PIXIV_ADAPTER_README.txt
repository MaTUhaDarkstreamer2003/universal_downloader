Universal Downloader 0.29.0 — Pixiv adapter notes

SUPPORTED PAGE TYPES
- Individual artwork pages: /artworks/<id>
- User illustrations: /users/<id>/artworks
- User manga: /users/<id>/manga
- User bookmarks: /users/<id>/bookmarks/artworks
- Single-image and multi-page works
- Ugoira animated illustrations
- Folder and ZIP output through the common downloader pipeline

IMPLEMENTATION NOTES
- Profile IDs are collected through Pixiv's internal AJAX endpoints.
- Illustration and manga IDs are requested separately.
- Bookmarks use a paginated endpoint.
- Individual work metadata and multi-page image URLs use artwork-specific endpoints.
- Ugoira metadata provides the original ZIP URL and per-frame delays.
- Pixiv's internal AJAX endpoints can change without notice.

CDN HANDLING
The active DNR rules are in rules/cdn_rules.json. That file currently adds
https://www.pixiv.net/ as the Referer for pximg.net requests.
rules/pixiv_cdn.json was an older, unused duplicate and is not part of the
cleaned package.

LIMITATIONS
- Collections and uncommon work types are not explicitly covered by these notes.
- Large Ugoira files are processed in memory.
- Ugoira output is WebM, not MP4.
- ZIP parsing targets the usual Ugoira ZIP layout and supports stored (method 0)
  and DEFLATE (method 8) entries.

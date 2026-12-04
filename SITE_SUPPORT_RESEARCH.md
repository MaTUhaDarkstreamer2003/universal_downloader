# Universal Downloader — Website Integration Research

**Research snapshot:** 2026-10-16  
**Baseline at the time:** Universal Downloader 0.30.0

This is a research and planning document, not a promise that every listed website is currently supported. Preference is given to sources with public search and accessible original media URLs. Every new adapter must be tested separately in Edge for search pages, pagination, images, video, and downloads.

## Existing integrations

| Website / family | Retrieval method | Status |
|---|---|---|
| Pinterest | Page adapter: boards, sections, profiles, video, and carousels | Existing adapter; change only when needed |
| Pixiv | Page and artwork data adapter; separate Ugoira processing | Existing adapter |
| Danbooru | JSON API | Integrated |
| Gelbooru, Safebooru.org, Xbooru, Realbooru, TBIB, Hypnohub | Gelbooru-like DAPI / JSON / XML | Integrated; behavior may vary by host |
| Yande.re, Konachan | Moebooru JSON | Integrated |
| JoyReactor / SafeReactor / Reactor | GraphQL | Integrated |

**Rule34.xxx is not part of the currently supported website list.** Earlier experiments were unreliable for large posts and do not meet the project's support expectations.

## Added in 0.30.0

### e621.net and e926.net — implemented; manual testing required

- **Approach:** read `posts.json` from the same domain as the open search page; use `file.url` for the original, `preview.url` / `sample.url` for previews, and the `tags` object for tags; paginate through the API.
- **Authentication:** public search and post reading are available without an account; personal features may require authentication.
- **Limitations:** the API asks clients to identify themselves through the User-Agent header. Browser extensions cannot freely set the `User-Agent` header, so the adapter passes an `_client` identifier in the URL, a technique used by browser API clients. Actual acceptance must be confirmed in Edge.
- **Request pacing:** an approximately 550 ms delay is used between API pages to avoid excessive requests.
- **References:** [e621 API schema](https://e621.wiki/), [browser JavaScript client and User-Agent requirements](https://github.com/re621/ZestyAPI), [example output limit](https://e621.net/forum_topics/54978?page=6).

## Candidates for future iterations

### 1. Sankaku Complex / chan.sankakucomplex.com — high priority; requires a dedicated adapter

- **Approach:** tag search through the keyset endpoint, then use `file_url`, `sample_url`, and `preview_url` from each post object. Pagination must follow the cursor rather than imitate ordinary `page=1,2,3` pagination.
- **Authentication:** third-party documentation indicates that ordinary post viewing is available anonymously; favorites and personal lists require authentication.
- **Risks:** the API host has changed. In 2025, tools moved from `capi-v2.sankakucomplex.com` to `sankakuapi.com/v2`. Verify the current endpoint, CORS behavior, and response structure in Edge before implementation.
- **References:** [post model](https://zerex290.github.io/sankaku/api/models/posts/), [anonymous access and authentication limits](https://zerex290.github.io/sankaku/authorization/), [2025 API URL change](https://github.com/mikf/gallery-dl/issues/7155).

### 2. Zerochan — medium priority; official JSON API with client identification requirements

- **Approach:** append `json` to a regular search/tag page, read the result entries, and paginate using `p` / `limit`. The API is read-only.
- **Authentication:** the documentation asks clients to provide a User-Agent containing the project name and the user's Zerochan username. Requests may work without it, but the site warns that anonymous clients may be blocked.
- **Decision required:** do not add unrestricted anonymous bulk collection. First decide whether to add an optional username field and a limit of no more than 60 requests per minute, or investigate an HTML-based approach.
- **Reference:** [official Zerochan API documentation](https://www.zerochan.net/api).

### 3. Anime-Pictures.net — medium priority; HTML parsing

- **Potential approach:** extract post links from search-page HTML, then obtain the original media URL from each individual post. Verify pagination, size variants, and authentication restrictions separately.
- **Uncertainty:** this research did not confirm a documented public API for general downloads. Do not present an HTML parser as a ready API adapter until the current markup and website rules have been checked.
- **Reference for further research:** [website FAQ](https://anime-pictures.net/faq?lang=en).

### 4. Fur Affinity — deferred

- **Potential approach:** gallery/scraps pages and individual submission pages.
- **Blocker:** some content requires a session; CAPTCHA and authentication make a reliable general-purpose adapter more difficult. Do not ask users to enter their passwords into the extension or bypass access checks.

### 5. DeviantArt — deferred

- **Potential approach:** official API or gallery and individual artwork pages.
- **Blocker:** full API access depends on OAuth, an application, and tokens; HTML markup may change. Proceed only after a separate decision about authentication and API terms.

### 6. Tumblr — low priority for a general-purpose downloader

- **Potential approach:** blog/archive pages and media embedded in posts.
- **Blockers:** some API workflows require OAuth; an accessible image is not always the original file, and some private content is unavailable without a session. Do not promise lossless originals for every post.

### 7. ArtStation — deferred pending separate research

- **Potential approach:** project pages and media assets.
- **Blocker:** a stable public method for retrieving original files and galleries must be confirmed without relying on unstable internal endpoints.

## Suggested order

1. Test e621/e926 in Edge using a multi-tag search, pagination, video, and a post with no accessible original.
2. If the results are good, build a dedicated Sankaku adapter with keyset pagination and conservative request pacing.
3. Decide how to handle Zerochan: a username in the User-Agent or a low-frequency HTML parser.
4. Research Anime-Pictures.net using a real search page and an individual post.

## General rules for new adapters

- Do not bypass login, paywalls, CAPTCHAs, or access restrictions.
- Do not send hundreds of parallel requests; respect `429`, `Retry-After`, and temporary `5xx` responses.
- Use the original media URL when available, not a thumbnail.
- Never write secrets or cookies to the console.
- Test pagination, images, video, network errors, and the Stop action separately for every adapter.
- A syntax check is not a substitute for manual testing in Edge.

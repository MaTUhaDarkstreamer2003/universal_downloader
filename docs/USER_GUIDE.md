# User Guide

This guide covers the basic workflow for scanning pages and downloading media with Universal Downloader. The exact results depend on the website, the page type, and the media available to your browser session.

## Basic workflow

1. Open a supported page in the browser.
2. Open Universal Downloader from the browser toolbar. This opens its side panel.
3. Press **Scan** and wait for the scan to finish.
4. Review the discovered media and select the items you want.
5. Choose the download action and save the files using the available output option.

You can open **Settings** in the side panel to adjust formats, image and video processing, file names, gallery layout, scan limits, language, and appearance. You do not need to change the settings for a normal download.

## Website-specific notes

### JoyReactor

Open a tag page or an individual post. Open the extension, press **Scan**, wait for the results, select the images, GIFs, or videos you want, and download them.

The adapter currently handles tag pages and individual posts. Search pages may work in some cases, but multi-tag search is not currently documented as a supported workflow.

### Pinterest

- **Board:** open the board, scan it, select the pins you want, and download them.
- **Profile:** open the user's profile and use the profile view to load the available boards. Select the boards you want to scan; their media will appear in the gallery for selection.
- **Created pins:** open the profile's Created section to scan the user's created pins.

Pinterest content availability can depend on the current browser session and the access granted by Pinterest.

### Pixiv

- **Artwork:** open an artwork page and scan it. Multi-page works are collected as separate images.
- **User profile:** open a profile to scan its illustrations or manga section.
- **Bookmarks:** open the user's artwork bookmarks to scan them.
- **Ugoira:** supported animated illustrations are collected through Pixiv's Ugoira workflow and processed by the extension.

### Booru sites

Open a tag/search results page or an individual post on a supported Booru site. Scan the page, select the images or videos found, and download them.

Supported sites include Danbooru, Gelbooru, Yande.re, Safebooru, Konachan, Xbooru, Realbooru, TBIB, Hypnohub, e621, and e926. API access and available media can vary between sites.

## Downloads and settings

- **Selection:** use the gallery to choose which discovered items to download.
- **Output:** depending on the download action, files can be saved individually, into a folder, or into a ZIP archive.
- **Queue:** use the download queue when you want to group multiple download tasks.
- **Image formats:** Original, JPEG, PNG, and WebP are available. Resizing and quality controls depend on the selected format.
- **Video formats:** Original, MP4, WebM, and GIF options are available where the browser supports the required codecs and processing APIs.

For format details, codec limitations, and information about locally stored history and settings, see [Data, Formats, and Storage](DATA_AND_FORMATS.md).

## Limitations

- Universal Downloader does not automatically scroll pages. It scans content exposed by the supported page or the website's available API.
- A supported website does not mean every page, post, or media type on that site is guaranteed to work.
- Private content, unavailable media, protected streams, CAPTCHA challenges, and site-side restrictions are not bypassed.
- Video conversion depends on the codecs and APIs available in the browser. Some source files may only be downloadable in Original format, or may not be processable.
- Scan limits apply to supported scanning workflows. You can adjust the limit in Settings; unlimited scanning may use substantial memory.

If a scan returns no results or a download fails, first check that the page is supported and that the content is visible to you in the browser. If the problem persists, report the website, page type, and the steps that reproduce it.

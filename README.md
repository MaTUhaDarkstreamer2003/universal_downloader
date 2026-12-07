# Universal Downloader

A Chromium browser extension for finding and downloading images, animated images, and videos from supported websites. **Microsoft Edge** is the primary development and testing browser.

Universal Downloader combines page scanning, media selection, batch downloads, folder or ZIP output, and media processing. Site adapters discover content; shared modules handle the download queue, file processing, and local history.

> **Project status:** actively developed. Support varies by website, page type, and media type. A website appearing in the list does not guarantee that every page or attachment type is supported.

## Features

- Find media on supported pages without automatic page scrolling.
- Preview and select discovered media before downloading.
- Save files directly, into a folder, or into a ZIP archive.
- Grouped download queue with overall and per-task progress.
- Batch downloads with bounded concurrency.
- Image processing: JPEG, PNG, and WebP output, resizing, and quality controls where supported.
- Video and GIF processing, subject to browser codec and API support.
- Local download history and extension settings.
- Light/dark/system appearance, accent colors, and compact mode.

The extension does not automatically scroll pages, bypass CAPTCHAs, paid access, or privacy restrictions. It works with content available to the user in their normal browser session.

## Supported websites

| Website / family | Supported scenarios |
|---|---|
| Pinterest | Boards, sections, profiles, and media exposed to the adapter |
| Pixiv | Artwork, manga, bookmarks, and supported Ugoira workflows |
| Booru sites | Danbooru, Gelbooru, Yande.re, Safebooru, Konachan, Xbooru, Realbooru, TBIB, Hypnohub, e621, and e926 |
| JoyReactor | Tag/search pages and individual posts |

Some websites restrict APIs, change their page structure, or require authentication. As a result, support may differ between sections of the same website. If scanning or downloading fails, the cause may be site-side behavior or an adapter limitation.

## Installation

Universal Downloader is not yet distributed through a browser extension store. You can install it manually in Microsoft Edge (recommended) or Google Chrome.

### 1. Download the extension files

1. Open this repository on GitHub.
2. Click **Code** and then **Download ZIP**.
3. When the download finishes, extract the ZIP archive to a folder on your computer.

   You can also use a Git clone if you are familiar with Git.

### 2. Open the browser's extensions page

- **Microsoft Edge:** enter `edge://extensions` in the address bar and press Enter.
- **Google Chrome:** enter `chrome://extensions` in the address bar and press Enter.

### 3. Turn on Developer mode

Find the **Developer mode** switch on the extensions page (usually in the upper-right corner) and turn it on.

### 4. Load Universal Downloader

1. Click **Load unpacked**.
2. In the folder selection window, find the folder where you extracted the repository.
3. Select the folder that contains **`manifest.json`** directly, then confirm with **Select Folder**.

   **Important:** select the extension's main project folder — do not select the ZIP file, the `docs` folder, or an outer folder that only contains another folder. You should be able to see `manifest.json` inside the folder you select.

### 5. Check that it is installed

Universal Downloader should now appear as a card on the extensions page. You can pin it to the browser toolbar using the Extensions menu (puzzle-piece icon in Edge).

To update the extension after downloading newer files, return to the extensions page and click **Reload** on the Universal Downloader card. If you extracted the new version into a different folder, load that folder instead.

## Privacy and local data

Download history, queue metadata, and settings are stored locally in the browser profile. Downloaded files are saved by the browser to the location selected by the user. The core extension does not upload download history or downloaded files to a project server.

Site adapters may make requests to websites using the current browser session when the website requires it. This does not mean that the extension stores the user's password or cookies.

See [Data, Formats, and Storage](docs/DATA_AND_FORMATS.md) for details about recognized media types, output formats, processing limitations, and local data.

## Documentation

- [Data, Formats, and Storage](docs/DATA_AND_FORMATS.md) — recognized media types, available output formats, processing limitations, and local storage.
- [Development Roadmap](docs/development/ROADMAP.md) — an internal working document, not a user guide.
- [Third-Party Notices](THIRD_PARTY_NOTICES.md) — license notice for the JoySave-derived JoyReactor query.

Additional architecture and implementation notes are kept in the other Markdown and text files in the repository.

## License

Universal Downloader is distributed under the [MIT License](LICENSE). Third-party components and adapted code remain subject to their respective notices; see [Third-Party Notices](THIRD_PARTY_NOTICES.md).

## Contact and support

For questions, bug reports, or other project-related inquiries, contact **[mkkuz020903@gmail.com](mailto:mkkuz020903@gmail.com)**.

If you find Universal Downloader useful and would like to support its development, you can make a voluntary donation through [DonationAlerts](https://www.donationalerts.com/r/hradhirira2003). Donations are optional and do not provide additional features or support guarantees.

## Contributing

Before submitting changes, check that existing scanning and download workflows are not broken. For behavior changes, include reproduction steps, the expected result, and the actual result.

# Data, Formats, and Storage

This document describes the media types Universal Downloader recognizes, the output formats it can create, and the data it stores locally. Support for a particular codec depends on the website, the source file, and the capabilities of Chromium / Edge.

## 1. Recognized source types

The shared media model determines a media type from the type explicitly supplied by an adapter or from the URL extension. This is **source classification**, not a guarantee that the browser can open, convert, or even download every file with that extension.

### Images and animated images

The model classifies URLs with these extensions as images:

- JPEG: `.jpg`, `.jpeg`
- PNG: `.png`
- WebP: `.webp`
- GIF: `.gif`
- AVIF: `.avif`
- BMP: `.bmp`
- TIFF: `.tif`, `.tiff`
- SVG: `.svg`

GIF is classified as an image. Some GIF processing workflows use the video pipeline.

### Video and streaming formats

The model classifies URLs with these extensions as video:

- MP4: `.mp4`
- WebM: `.webm`
- QuickTime: `.mov`
- M4V: `.m4v`
- Matroska: `.mkv`
- AVI: `.avi`
- HLS manifest: `.m3u8`
- MPEG-DASH manifest: `.mpd`

`.m3u8` and `.mpd` are streaming manifests, not ordinary video files. Their presence in the recognized-extension list does not mean the extension can assemble a stream into a file. Protected streams and formats/codecs the browser cannot decode are not automatically supported either.

## 2. Output and conversion formats

The available output choices are more limited: images and video each have four modes, including Original.

### Images — four modes

- **Original** — preserve the source bytes when no processing is required.
- **JPEG** — JPEG output, with a quality setting.
- **PNG** — PNG output; the JPEG/WebP quality setting does not affect it.
- **WebP** — WebP output, with a quality setting.

JPEG, PNG, and WebP are the three available conversion formats; Original keeps the source format. This does not mean every recognized source can be converted into all three formats: decoding depends on the browser. When resizing or re-encoding is active, the current implementation limits output MIME types to JPEG, PNG, and WebP. Recognizing a TIFF or SVG source, for example, does not guarantee that it can be processed.

GIF files are preserved as-is in the regular unprocessed workflow. Specific animation operations use the video pipeline.

### Video and animation — four modes

- **Original** — preserve the source file without transcoding when processing is not enabled.
- **MP4** — available only when the current browser reports a suitable MediaRecorder encoder.
- **WebM** — browser recording through MediaRecorder when the selected codec is supported.
- **GIF** — create an animated GIF from video or process a GIF through a browser-supported pipeline.

Video processing depends on the decoders and encoders built into Chromium / Edge. The extension does not bundle a universal FFmpeg build, so an `.mkv`, `.avi`, or `.mov` URL does not guarantee that the browser can decode the file. MP4 support is not guaranteed on every system either.

Additional limitations:

- Video-to-GIF conversion does not preserve the audio track.
- GIF-to-MP4/WebM conversion depends on ImageDecoder and MediaRecorder support for the required codecs.
- Pixiv Ugoira uses a separate workflow that builds an animation from frames; it is not general support for all video codecs.
- The video file-size limit is a bitrate target, not a hard guarantee. The processor may retry at a lower bitrate, but the final file can still exceed the target.

### “Disable limits” / do not modify media

When this option is enabled, quality, resolution, and file-size limits must not trigger processing. If the user selects a different output format, only the required conversion is performed, subject to browser support. Original preserves the source bytes.

## 3. Media representation inside the extension

The shared model is implemented in `shared/media.js`. Adapters may return additional fields, but media objects are normalized to a common structure at the shared boundary.

| Field | Meaning |
|---|---|
| `id` | Identifier compatible with the adapter's legacy implementation |
| `mediaId` | Identifier for a specific file / variant |
| `url` | Original media URL |
| `previewUrl` | Preview URL, when available |
| `type` | `image` or `video` |
| `variant` | Media variant / format |
| `pinId` | ID of the parent post, pin, or artwork |
| `pinUrl` | Link to the source page |
| `title` | Title / caption, when available |
| `boardName` | Board, tag, collection, or group name |
| `sourceSite` | Source website identifier |
| `mediaIndex`, `mediaCount` | Position and item count in a carousel / post |
| `width`, `height` | Dimensions, when known |

`mediaId` distinguishes an individual file from its parent post: one post may contain multiple attachments.

## 4. What is stored and where

The extension does not upload download history or downloaded files to a project server. Its primary data is stored locally in the browser profile.

### Download history — IndexedDB

- Database: `pbdHistory`
- Schema version: `1`
- Object store: `media`
- Record key: canonical key derived from media type, variant, and URL.

History records include:

- Media URL.
- Media type and variant.
- Parent post ID and URL.
- Source website and title, when known.
- Status: `pending`, `success`, or `failed`.
- Attempt count.
- Time of the last attempt and last update.
- Successful download time.
- Saved filename, when known.
- Last error message.

Query parameters and the hash are removed from the URL used to build the history key, so the same resource does not create duplicate records solely because link parameters changed. The record itself retains the URL used for the download.

History is used for local tracking and identifying previously processed media. It does not store the binary contents of downloaded images or videos.

### Download queue — chrome.storage.local

The queue uses the `udDownloadQueueV1` key in the extension's local storage.

Queue tasks store operational metadata: task ID, selected mode / contents, status, progress, timestamps, error details, and, when available, the browser download ID. The queue does not store the downloaded files themselves.

After an extension restart, saved tasks are reconciled with the browser's download state. Stale tasks without an active browser download may be marked as failed after a timeout; this does not mean every processing stage can automatically resume from the exact point where it stopped.

### Settings — extension local storage

Interface, scanning, filtering, and processing settings are stored under separate keys in the extension's local storage (`chrome.storage.local`). Some keys are retained for compatibility with older versions. The exact set of keys changes as features evolve; do not delete them manually from the browser profile unless necessary.

### Downloaded files — browser download location

Binary files are saved through the Chromium / Edge Downloads API to a folder selected by the user or into a ZIP archive. The extension does not copy every downloaded file into its own database.

The actual file location and availability depend on browser download settings and the user's choices.

## 5. Data that must not be stored

The extension must not write the following data to history or the queue:

- Cookies.
- Passwords.
- Authorization headers.
- Access tokens.
- Private message contents.
- Full network request bodies that are not required for downloading.

Site adapters may make requests through the current browser session when a website requires normal user authentication. This does not mean the extension stores cookies or passwords.

The X research collector is a standalone research utility, separate from the main extension package. Its source versions are kept under `tools/`; they are not loaded by the main extension and must not be included in the main extension release package. Each collector version has its own README and export format.

## 6. Deleting data

- Clearing history removes IndexedDB records but does not delete files already downloaded to disk.
- Removing or clearing queue entries removes queue-management records; it does not necessarily delete completed files from the download folder.
- Uninstalling the extension or clearing website / extension data through the browser may remove local settings, queue data, and history.
- Removing the extension's local data does not affect original files saved in the user's folders.

## 7. Accuracy and maintenance

This document describes the intended storage model and fields checked in the current history / queue code and shared media model. Update it alongside the code whenever new storage keys, databases, network integrations, or processing types are added.

Do not interpret “the extension stores nothing” literally: it stores local metadata for history, the queue, and settings, but not the binary media files themselves.

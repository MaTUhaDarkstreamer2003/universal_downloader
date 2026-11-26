# GIF and Video — 0.35

## Implemented slice: Pixiv Ugoira in the download queue

- The standalone queue now supports Pixiv Ugoira tasks that were previously rejected.
- Queue processing downloads the original Ugoira ZIP, extracts the listed frames locally, respects Pixiv frame delays, and records a WebM using the browser's native MediaRecorder API.
- The shared processor uses browser-native DEFLATE decompression and does not load executable code from a remote CDN.
- Queue progress advances during frame rendering. Pause/cancel/stop use the queue's existing cancellation path and stop the active conversion.
- The generated WebM is used in both folder and ZIP queue modes; the source URL and local download-history identity are retained.
- Existing direct-panel Ugoira conversion remains unchanged in this slice.

## Existing pass-through behavior retained

- Ordinary video tasks are not sent through image conversion.
- GIF tasks are not sent through the static-image canvas pipeline, so their animation is preserved.
- Original video/GIF downloads are not re-encoded.

## Current limitations

- Ugoira output remains WebM. MP4 output is not added here.
- GIF-to-WebM and generic video transcoding are not implemented yet.
- ZIP64 and encrypted Ugoira ZIP archives remain unsupported, matching the current direct-panel parser's limitations.
- WebM recording depends on MediaRecorder and a supported browser codec (VP9/VP8/WebM).
- Edge runtime testing is still required; the smoke test verifies module wiring and queue integration, not real media output.

## Validation

Run from the repository root:

```powershell
node --check manager.js
node --check shared/ugoira-processing.js
node tests/architecture-033-smoke.js
```

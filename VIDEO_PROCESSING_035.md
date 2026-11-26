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


## Next implementation target — unified media profiles

The next slice should make image and video processing settings parallel rather than treating Original as an unconditional pass-through.

- Output format is independent from constraints. Image output: Original/JPG/PNG/WebP. Planned video output: Original/MP4/WebM/GIF.
- Original means preserve the source container/format. If limits are enabled, the media may still be resized or re-encoded while retaining its original format.
- A per-media-type "Disable limits" checkbox overrides maximum width, maximum height and maximum output size. It must not disable an explicitly selected format conversion.
- Queue tasks must snapshot both image and video settings when they are enqueued.
- GIF animation and video audio must be preserved whenever the selected output format supports them. Converting video to GIF necessarily discards audio.
- MP4 output and GIF encoding require a real encoder/muxer pipeline. Do not expose controls that imply conversion works until the local, on-demand encoder assets are present and tested. Do not silently fall back to saving an incorrectly named file.

### Current implementation status

- Image settings now allow dimension/size constraints with Original selected. Original file bytes are retained when the source already satisfies the constraints.
- Disabling image limits zeroes only the constraints; selected output-format conversion remains active.
- When the target file size cannot be controlled through encoder quality (PNG and Original), the current browser-based image pipeline progressively reduces dimensions as a best-effort fallback.
- Animated GIFs remain untouched to preserve animation; their constraints are not yet processed by the image canvas pipeline.
- Ordinary video processing now has a browser-native MediaRecorder path for WebM and for MP4 only when the browser exposes an MP4 encoder. Video dimensions and best-effort file-size limits are applied in direct and queue workflows. GIF conversion and broad codec compatibility remain unimplemented.


## Unified video settings — initial browser-native slice

- Added separate video settings: Original / MP4 / WebM / GIF, quality, maximum width, maximum height, maximum file size, and a disable-limits checkbox.
- Settings are stored locally and copied into each newly created queue task. Changing settings later does not change an existing queue task.
- The direct folder and ZIP workflows and the standalone queue now share the same video processing module.
- Original with no active constraints is a byte-preserving pass-through. Original with constraints attempts to re-encode into the same container when the browser supports it.
- WebM encoding uses MediaRecorder and captures source audio tracks when available. The maximum file size is an estimated bitrate target, not a hard guarantee. The processor retries up to three encodes at lower bitrates when the first output exceeds the target.
- MP4 is selectable only when the current browser reports a supported MediaRecorder MP4 encoder.
- GIF output is currently disabled in the UI; original GIF downloads remain unchanged. A packaged encoder is still needed for reliable GIF output and broader MP4 compatibility.
- When a browser cannot encode the requested source/container, the task fails with a clear error rather than saving a differently encoded file under a misleading extension.

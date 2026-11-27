# GIF and Video Processing — 0.35

## Current implementation

### Pixiv Ugoira
- The download queue can process Pixiv Ugoira ZIPs, extract the listed frames, respect per-frame delays, and record WebM through the browser's native MediaRecorder API.
- ZIP64 and encrypted Ugoira archives remain unsupported.
- The existing direct-panel Ugoira path remains separate and unchanged.

### Ordinary video
- Video settings are independent from image settings: Original / MP4 / WebM / GIF, quality, maximum width, maximum height, maximum file size, and a per-video "Disable limits" checkbox.
- When "Disable limits" is enabled, it bypasses every processing control: Original is byte-preserving; a different selected format is converted at maximum quality and source dimensions, without applying bitrate/file-size or resize constraints.
- Settings are stored locally and copied into each new queue task. Changing settings later does not modify tasks already queued.
- Direct folder downloads, direct ZIP creation, and the standalone queue use the same video processor.
- Original with no active constraints is a byte-preserving pass-through. Original with constraints attempts to re-encode into the same container when the browser supports that encoder.
- WebM conversion uses MediaRecorder. It adds audio tracks captured from the source video when available.
- MP4 is selectable only when the current browser reports a supported MediaRecorder MP4 encoder. Support can still depend on available codecs and system resources.
- The file-size limit is a bitrate target, not a hard guarantee. The processor estimates bitrate and retries up to three encodes at lower bitrates when the result exceeds the target.
- If the browser cannot encode the requested source/container, the task fails with an explicit error instead of saving another format under a misleading extension.

### Images
- Original retains source bytes when the file already satisfies the active limits.
- When limits are active, Original can be resized/re-encoded while retaining the original image format, if the browser can encode it.
- Disabling image limits bypasses all image processing controls: Original remains byte-preserving; a different selected format is converted at maximum quality and original dimensions, without applying quality, resize, or file-size targets.
- PNG and Original use progressive dimension reduction when encoder quality controls cannot meet the requested size target.
- Animated GIF input is routed through the video settings when a non-Original format or active limits are selected. Without processing settings, the original GIF remains unchanged and bypasses the static-image canvas pipeline.

## Current limitations / next work
- Video-to-GIF conversion is available using a built-in 3-3-2 color palette. The GIF smoothness control changes frame rate; width, height, and best-effort file-size constraints apply. Audio is necessarily discarded in GIF output.
- GIF-to-MP4/WebM conversion uses the browser's ImageDecoder and MediaRecorder when both are available. Original GIFs remain byte-preserving when no limits are active; with limits, they are re-encoded as GIF while preserving animation timing approximately.
- Generic video conversion is browser-native and therefore limited to formats/codecs exposed by MediaRecorder. A packaged FFmpeg/WebAssembly build would broaden codec support, but the core is large and its licensing must be reviewed before bundling.
- Video size targets remain best-effort; an extremely small target may be impossible without reducing dimensions or quality beyond acceptable levels.
- Edge runtime testing is still required. Static smoke checks do not replace real media tests, especially audio preservation, cancellation, and large-file behavior.

## Validation

Run from the repository root:

```powershell
node --check manager.js
node --check shared/video-processing.js
node --check shared/ugoira-processing.js
node tests/architecture-033-smoke.js
```

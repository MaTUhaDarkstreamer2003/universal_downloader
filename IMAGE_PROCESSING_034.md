# Image Processing — 0.34

## Implemented slice: target file size for JPG/WebP

- Added an optional maximum output file size in MB. `0` disables the target; accepted values are normalized to 0.1 MB increments and capped at 1000 MB.
- The target applies only to JPG and WebP. PNG quality is not configurable through the browser canvas encoder, so the size target is disabled for PNG.
- When the first encoded result exceeds the target, the encoder performs a bounded quality search from the selected quality down to 10. It keeps the highest tested quality that fits.
- If the target cannot be reached at quality 10, the quality-10 result is returned. The UI and README describe the value as a target, not a hard guarantee.
- Resolution is not reduced automatically to satisfy the file-size target. Width/height limits remain independent and preserve aspect ratio.
- A matching source JPEG/WebP can keep its original bytes when it already satisfies the target and no resize/recompression is requested.
- Original mode remains a strict pass-through and does not consult the size target.
- The new setting is stored locally, captured in queue task settings snapshots, and included in download-history variants so different output profiles are not conflated.

## Validation

Run from the repository root:

```powershell
node --check popup.js
node --check manager.js
node --check background.js
node --check shared/media-processing.js
node tests/architecture-033-smoke.js
```

The smoke test covers settings normalization, adaptive quality selection, impossible targets, original-byte preservation, and queue history integration. Edge runtime behavior still requires a manual browser test.

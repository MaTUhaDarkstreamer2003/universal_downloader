Universal Downloader — Pixiv Ugoira implementation notes

Ugoira is Pixiv's animated-illustration format. Pixiv exposes it as a ZIP of
image frames together with per-frame delays.

Processing flow:
1. Request /ajax/illust/{id}/ugoira_meta.
2. Download the original Ugoira ZIP once.
3. Parse the ZIP locally.
4. Decompress DEFLATE entries with the browser's native DecompressionStream.
5. Decode each frame and draw it to an off-screen canvas.
6. Keep each frame visible for its Pixiv-provided delay.
7. Record the canvas stream with the native MediaRecorder API.
8. Send the resulting WebM through the common download pipeline.

No executable library is loaded from a remote CDN at runtime.

Current limitations:
- Output is WebM, not MP4.
- ZIP parsing targets the usual Pixiv Ugoira ZIP layout and supports stored
  (method 0) and DEFLATE (method 8) entries.
- ZIP64, encrypted ZIP entries and unusual archive layouts are not stated as
  supported.
- Large animations can consume substantial memory because frames are processed
  locally in memory.

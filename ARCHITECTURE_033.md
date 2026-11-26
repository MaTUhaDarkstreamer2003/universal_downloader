# Download Manager & Media Processing — 0.33

0.32 (Universal Scan) is intentionally deferred. Version 0.33 focuses on making downloads manageable and preparing a consistent media-processing pipeline.

## Product decisions

- The Download Manager is a standalone extension page (manager.html), not another view inside the popup/side panel.
- Queue metadata is owned by the background service worker and persisted in chrome.storage.local; the UI is a client of that storage API.
- The media pipeline is designed around typed media settings. Image settings are implemented first; video options (container, codec, quality and resolution) are represented as a future capability, not falsely exposed as working controls before an encoder exists.
- Original mode must remain byte-preserving: no conversion, resizing or recompression.
- The extension must not promise that arbitrary in-flight fetches or canvas conversions survive a browser restart. Completed downloads are retained; interrupted pre-download processing may need to restart.

## Planned slices

1. **0.33.1 — Durable queue foundation and manager page.** Persist task metadata, expose a background message API, add a standalone manager page, and provide queue counters and completed-item cleanup.
2. **0.33.2 — Connect existing download flows.** Register each browser-download stage with the manager, synchronize processing/completed/failed/cancelled states, and preserve existing Stop/Resume semantics. Use Chrome Downloads API IDs where available. The source fetch/conversion phase is not yet represented as a durable queue task.
3. **0.33.3 — Media processing settings.** Add explicit per-type settings and a shared processing contract. Images first: original/JPEG/PNG/WebP, quality where supported, optional maximum dimensions, aspect-ratio preservation. Keep original untouched. Prepare video configuration fields but do not offer nonfunctional transcoding.
4. **0.33.4 — Manager controls and recovery.** Add per-item retry/cancel/remove, batch actions, and startup reconciliation with chrome.downloads. Resume only where the browser API permits; restart interrupted source-fetch/conversion stages safely.
5. **0.33.5 — ZIP/folder integration and regression.** Integrate archives and folders with the same task model; test naming, duplicate history, stop/resume, large queues and browser restart behavior.

## 0.33.1 implementation status

- Added a persistent queue registry in the background process under udDownloadQueueV1.
- Added message actions to read, add, update, remove and clear finished queue records.
- Queue records intentionally contain serializable metadata only (URL, filename, media type, source, status, progress, download ID, attempts and timestamps); Blob objects and object URLs are not persisted.
- Added manager.html / manager.js as a standalone page with queue counters, task list, refresh and completed-item cleanup.
- Added an entry point to open the manager from both the popup and side panel.
- The manager page and background registry are in place. Existing folder downloads, ZIP archive hand-off and direct browser downloads now register records and update their status when the browser download completes, fails or is cancelled.
- The manager still does not own scheduling, per-item retry/cancel, startup reconciliation or recovery of a pre-download fetch. Those remain later 0.33 slices.

## 0.33.3 implementation status — image processing

- Added a shared `shared/media-processing.js` pipeline used by both popup and side panel download flows.
- Image formats: original, JPEG, PNG and WebP. Original remains byte-preserving and bypasses canvas processing.
- JPEG/WebP quality is configurable from 10% to 100% (default 92%). PNG ignores the quality control.
- Optional maximum width and height can be set independently; 0 means unlimited. Resizing never upscales and always preserves aspect ratio. The maximum accepted dimension is 16384 pixels.
- JPEG output uses a white background for transparent source images. PNG/WebP retain alpha where supported by the source and browser encoder.
- GIF files bypass canvas conversion and keep their original extension so conversion does not silently discard animation.
- When the source already matches the requested JPEG/PNG/WebP format and no resize is requested, the pipeline avoids needless re-encoding (JPEG/WebP at 100%, PNG at any quality setting). This preserves the original bytes and prevents file-size inflation from an unnecessary canvas round-trip.
- Image settings are captured when a download job starts, so one batch uses a consistent processing profile.
- Download history distinguishes non-default quality/resize profiles so an image converted with different settings is not incorrectly marked as already downloaded.
- Video and Pixiv Ugoira remain on their existing paths. The job contract records video as pass-through only; no video transcoding controls are exposed until an encoder is implemented.
- Settings are stored locally in `chrome.storage.local`; no remote processing or upload is introduced.

## Validation

- Run node tests/architecture-033-smoke.js from the repository root.
- A browser reload is still required to validate the standalone page and extension messaging in Edge.


## Regression fixes — cancellation and resume

- A cancelled ZIP batch remains available only through the explicit **Continue** action. A normal **Download** action always uses the current selection, current save mode and current folder name.
- Changing the selected media, save mode or starting a fresh analysis invalidates the old resumable batch.
- The shared worker queue receives the exact batch job token. It no longer consults a mutable page-global `currentJob` value, which could make cancellation decisions against the wrong operation.
- Streaming and fallback ZIP creation check the same cancellation token during media preparation and archive assembly; the manager record is marked cancelled when archive preparation is stopped.


## Queue stale-task cleanup

- Queue reconciliation now checks old records still marked `processing`.
- A task is only considered stale after two hours without an update. This deliberately generous timeout avoids prematurely failing long-running downloads or media processing.
- If no browser download ID was ever registered, or the recorded browser download can no longer be found, the task is marked failed with an explanatory message instead of remaining in the active queue forever.
- A browser download that still exists and is active is not failed solely because it is old.

## 0.33.4 implementation status — browser download controls

- The manager now exposes per-task pause, resume, cancel and remove actions for tasks that have a browser Downloads API ID.
- Interrupted browser downloads expose Retry only when Chrome reports `canResume`; this action calls the browser resume API and does not start a new source fetch.
- Controls are intentionally unavailable while a task is still in the extension's source-fetch/conversion stage. That work is still owned by the popup/side panel and cannot yet be safely cancelled from the standalone manager.
- Completed, failed and cancelled task records can be removed individually; the existing clear-finished action remains available.
- Pause/resume/cancel state is reconciled from browser download events, when the manager requests the queue, and on browser startup.
- This slice does not yet provide an independent scheduler, restart of non-resumable source fetches, or guaranteed continuation of in-flight conversion after browser restart.

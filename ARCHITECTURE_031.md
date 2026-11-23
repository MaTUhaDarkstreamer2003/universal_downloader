# Universal Downloader — Architecture 0.31

This document records the shared foundation introduced for the 0.31 architecture milestone.

## 0.31 split into substeps

1. **0.31.1 — Canonical media contract hardening.** Normalize all adapter results at the shared boundary, preserve legacy fields, and give each actual media file a stable unique `mediaId` separate from its parent `pinId`. This is the first implementation slice.
2. **0.31.2 — Adapter API consistency.** Align action names, cancellation, error reporting and optional progress reporting across all adapters without changing site-specific parsers.
3. **0.31.3 — Shared queue adoption.** Move remaining download workers onto the shared queue and verify stop/retry behavior; do not add persistent queue storage or cross-tab execution here.
4. **0.31.4 — Compatibility and regression pass (source-level complete).** Static compatibility checks and isolated smoke checks cover legacy settings/history contracts, Pixiv Ugoira metadata, Pinterest carousel/section paths, video media metadata, all adapter scripts, queue throttling and cancellation hand-off. Live site/API behavior and actual Edge downloads remain pending browser validation.

## Shared media model

`shared/media.js` exposes `globalThis.UDMedia`:
- `normalizeItem(item, defaults)` converts a legacy adapter item into the canonical media shape and assigns a stable per-file `mediaId`.
- `normalizeList(items, defaults)` normalizes a media array and filters invalid URLs.
- `normalizeResult(result, defaults)` accepts either the legacy Pinterest array-with-stats shape or the `{ media, stats }` shape used by other adapters.
- `makeStats(media, supplied)` fills common media/image/video counters while preserving adapter-specific statistics.

Canonical fields include `id` (legacy-compatible), `mediaId` (unique per actual media file), `url`, `previewUrl`, `type`, `variant`, `pinId` (parent post), `pinUrl`, `title`, `boardName`, `sourceSite`, `mediaIndex`, `mediaCount` and carousel/dimension metadata. Adapter-specific fields such as Pixiv Ugoira frame data are retained.

## Site adapter API

`shared/adapter-runtime.js` exposes `globalThis.UDAdapter.register()`. Each content script registers one adapter with a stable ID, named action handlers and an optional cancellation callback.

The existing UI message names are intentionally preserved for compatibility:
- `fetchBoardPins` returns `{ success, data, stats }`.
- `fetchProfileBoards` returns `{ success, profile, boards }`.
- `fetchSelectedBoards` returns `{ success, media, stats, ... }`.
- `cancelScan` invokes the active adapter's cancellation handler.

Pinterest, Pixiv, Booru and JoyReactor now use the same dispatch and response layer. Legacy media fields are normalized at the boundary rather than forcing a risky rewrite of every site parser.

## Queue foundation

`shared/queue.js` exposes `globalThis.UDQueue.run(items, concurrency, worker, options)`. It owns bounded worker scheduling, stop checks and adaptive reduction to one worker after rate-limit errors.

The folder, streaming ZIP and legacy ZIP download flows use this shared queue engine. The queue is still orchestrated by the open UI; durable background execution, cross-tab batching and a persistent queue are intentionally reserved for the Download Manager milestone.

## Compatibility and loading

- Existing storage keys and settings formats are unchanged.
- Existing adapter action names and UI response shapes are unchanged.
- `shared/media.js` is loaded by the service worker and all content scripts.
- The popup and side panel load the shared media model and queue before `popup.js`.
- The `main` branch is not modified; all work is on `develop`.

### 0.31.1 implementation note

The shared normalizer now keeps the legacy `id`/parent-post behavior intact while exposing `mediaId` derived from media type and URL (or an adapter-supplied `mediaId`). This prevents carousel entries that share a pin ID from being mistaken for the same media item by future queue/manager code. Profile pages also expose the same localized Refresh action as board pages in both popup and side panel.

### 0.31.2 implementation note

The adapter runtime now supplies every action handler with a shared third-argument context containing an abort signal, cancellation check, and optional progress reporter. Existing adapters remain compatible because their current handlers may ignore this argument; their existing cancellation callbacks are still invoked. Cancellation now aborts the shared signal and calls the adapter callback, while failures retain the legacy `error` string and also expose structured `errorInfo` with a stable code and cancellation flag. Successful responses include the adapter ID and action name without changing the existing action-specific payload fields.

The Rule34 credential settings panel is temporarily commented out in both popup and side panel HTML; the settings logic and stored credentials are retained. Gallery image and video previews now share a fixed-height, `object-fit: contain` rule so video elements cannot expand their grid cells to their intrinsic dimensions.

## Validation performed

- JavaScript syntax parsing for the shared modules, popup, background and all four site adapters.
- Manifest JSON parsing and verification of content-script load order.
- Isolated smoke checks for media normalization, adapter dispatch and queue execution.

A real Edge reload and scan/download pass is still required before calling the milestone runtime-tested.

### 0.31.3 implementation note

All three download paths continue to use the shared queue. The queue now stops dispatching immediately when the job is cancelled but does not resolve until every already-started worker has settled. It returns an execution summary (total, started, completed, failed, cancelled and stopped). Rate-limit errors are surfaced from download workers so the queue can reduce concurrency to one; concurrency is restored gradually after five successful tasks rather than randomly. Ordinary per-file failures remain recorded by the existing download/history logic.


### 0.31.4 implementation note

The regression pass found and fixed two cancellation hand-off races: an immediate stop could arrive before an adapter handler's microtask started, and a stopped queue summary was not always translated into the UI's resumable stop state. the shared queue correctly settled active workers, but the popup did not interpret the returned cancellation summary as a resumable stop. The adapter runtime now also checks its abort signal immediately before invoking a handler, preventing a late-starting adapter wrapper from resetting its local cancellation flag and beginning work after Stop. The queue now reports a stop even when all items had already been dispatched, and the UI converts stopped/cancelled summaries into its existing cancellation path. Folder and ZIP flows therefore retain the established resume/history behavior instead of treating cancelled queue items as ordinary failures. The resume decision also uses the save mode captured when the batch started.

The side panel's scan-limit wording is now synchronized with the popup: the existing `booruLimit` storage key remains unchanged for backward compatibility, but the setting is described as a global scan-media limit applying to Pinterest and Booru adapters.

A Node smoke-test script was added at `tests/architecture-031-smoke.js`. It exercises legacy/canonical media normalization, carousel file identity, Ugoira metadata preservation, adapter response compatibility, adapter cancellation, queue concurrency, stop handling and rate-limit throttling.

The regression pass is source- and smoke-test-based. Live Pinterest/Pixiv/Booru/JoyReactor network behavior and real Edge downloads still require a browser check.

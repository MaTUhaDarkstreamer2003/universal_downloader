# Universal Downloader — Architecture 0.31

This document records the shared foundation introduced for the 0.31 architecture milestone.

## Shared media model

`shared/media.js` exposes `globalThis.UDMedia`:
- `normalizeItem(item, defaults)` converts a legacy adapter item into the canonical media shape.
- `normalizeList(items, defaults)` normalizes a media array and filters invalid URLs.
- `normalizeResult(result, defaults)` accepts either the legacy Pinterest array-with-stats shape or the `{ media, stats }` shape used by other adapters.
- `makeStats(media, supplied)` fills common media/image/video counters while preserving adapter-specific statistics.

Canonical fields include `id`, `url`, `previewUrl`, `type`, `variant`, `pinId`, `pinUrl`, `title`, `boardName`, `sourceSite`, `mediaIndex`, `mediaCount` and carousel/dimension metadata. Adapter-specific fields such as Pixiv Ugoira frame data are retained.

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

The existing folder and ZIP download flows use this shared queue engine. The queue is still orchestrated by the open UI; durable background execution, cross-tab batching and a persistent queue are intentionally reserved for the Download Manager milestone.

## Compatibility and loading

- Existing storage keys and settings formats are unchanged.
- Existing adapter action names and UI response shapes are unchanged.
- `shared/media.js` is loaded by the service worker and all content scripts.
- The popup and side panel load the shared media model and queue before `popup.js`.
- The `main` branch is not modified; all work is on `develop`.

## Validation performed

- JavaScript syntax parsing for the shared modules, popup, background and all four site adapters.
- Manifest JSON parsing and verification of content-script load order.
- Isolated smoke checks for media normalization, adapter dispatch and queue execution.

A real Edge reload and scan/download pass is still required before calling the milestone runtime-tested.
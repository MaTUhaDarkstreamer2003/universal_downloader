'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');

const manifest = JSON.parse(fs.readFileSync(path.join(root, 'manifest.json'), 'utf8'));
const popupMarkup = fs.readFileSync(path.join(root, 'popup.html'), 'utf8');
assert.ok(popupMarkup.includes('booruLimitRange') && popupMarkup.includes('booruLimitUnlimitedToggle'), 'Scan limit must expose a slider and unlimited toggle');
const backgroundSource = fs.readFileSync(path.join(root, 'background.js'), 'utf8');
assert.ok(backgroundSource.includes('const countRequest = store.count();') && backgroundSource.includes('store.clear();'), 'Clearing all history must count records before clearing IndexedDB');
const themeSource = fs.readFileSync(path.join(root, 'shared/theme.js'), 'utf8');
assert.ok(themeSource.includes("yellow: '#eab308'") && themeSource.includes("indigo: '#4f46e5'") && themeSource.includes("brown: '#92400e'"), 'Accent palette must include yellow and additional basic colors');
assert.equal(manifest.manifest_version, 3);
assert.equal(manifest.background.service_worker, 'background.js');
assert.ok(manifest.permissions.includes('storage'));
assert.ok(!manifest.permissions.includes('tabs'), 'Manager tab reuse should not request broad tabs permission');
assert.ok(!manifest.permissions.includes('alarms'), 'No unused alarms permission should be requested');
assert.ok(fs.existsSync(path.join(root, 'manager.html')));
assert.ok(fs.existsSync(path.join(root, 'queue.html')), 'The dedicated queue page must exist');
assert.ok(fs.readFileSync(path.join(root, 'queue.html'), 'utf8').includes('shared/ugoira-processing.js'), 'Queue page must load the Ugoira processor');
assert.ok(fs.existsSync(path.join(root, 'manager.js')));
assert.ok(fs.existsSync(path.join(root, 'shared/media-processing.js')));
assert.ok(fs.existsSync(path.join(root, 'shared/video-processing.js')));
assert.ok(fs.readFileSync(path.join(root, 'queue.html'), 'utf8').includes('shared/video-processing.js'), 'Queue page must load the shared video processor');
for (const page of ['popup.html', 'sidepanel.html']) {
  const html = fs.readFileSync(path.join(root, page), 'utf8');
  assert.ok(html.includes('id=\"videoFormat\"') && html.includes('id=\"disableVideoLimits\"'), page + ' must expose video format and limits settings');
  assert.ok(html.includes('shared/video-processing.js'), page + ' must load the shared video processor');
  assert.ok(html.indexOf('data-i18n="imageDownload"') < html.indexOf('data-i18n="videoDownload"'), page + ' must show image settings before video settings');
  assert.match(html, /id="videoQuality" class="preview-range" type="range"/, page + ' video quality must use the same range styling as image quality');
  assert.ok(html.indexOf('id="videoFormat"') < html.indexOf('id="disableVideoLimits"') && html.indexOf('id="disableVideoLimits"') < html.indexOf('id="videoQuality"'), page + ' video bypass checkbox must be directly below format selection');
  assert.ok(html.includes('<div class="range-labels"><span>10%</span><span>100%</span></div>'), page + ' video quality slider must show its range labels');
}
assert.ok(fs.existsSync(path.join(root, 'shared/ugoira-processing.js')));
assert.ok(fs.readFileSync(path.join(root, 'popup.html'), 'utf8').includes('maxImageFileSize'));
assert.ok(fs.readFileSync(path.join(root, 'popup.js'), 'utf8').includes('maxFileSizeMB'));
assert.ok(fs.readFileSync(path.join(root, 'manager.js'), 'utf8').includes('maxFileSizeMB'));
assert.ok(fs.readFileSync(path.join(root, 'manager.js'), 'utf8').includes('UDVideoProcessing.convertVideoBlob'), 'Queue must process videos through the shared video processor');
assert.ok(fs.readFileSync(path.join(root, 'manager.js'), 'utf8').includes('shouldProcessGif'), 'Queue must apply video profiles to animated GIF inputs');
assert.ok(fs.readFileSync(path.join(root, 'popup.js'), 'utf8').includes('UDVideoProcessing.convertGifBlob'), 'Direct downloads must apply video profiles to animated GIF inputs');
assert.ok(fs.readFileSync(path.join(root, 'popup.js'), 'utf8').includes('settingsSnapshot: { image: imageSettings, video: getVideoProcessingSettings()'), 'Queue tasks must snapshot video settings');

const mediaProcessing = fs.readFileSync(path.join(root, 'shared/media-processing.js'), 'utf8');
const mediaContext = {};
vm.runInNewContext(mediaProcessing, mediaContext, { filename: 'shared/media-processing.js' });
const mediaApi = mediaContext.UDMediaProcessing;
const videoProcessing = fs.readFileSync(path.join(root, 'shared/video-processing.js'), 'utf8');
const videoContext = {};
vm.runInNewContext(videoProcessing, videoContext, { filename: 'shared/video-processing.js' });
const videoApi = videoContext.UDVideoProcessing;
assert.ok(videoApi, 'Shared video processing API must be exposed');
assert.equal(mediaApi.canKeepOriginalBlob({type:'image/jpeg',size:100},{format:'original',quality:92}), true, 'Original JPEG should stay byte-identical at its default quality');
assert.equal(mediaApi.canKeepOriginalBlob({type:'image/jpeg',size:100},{format:'original',quality:70}), false, 'Original JPEG must be re-encoded when custom quality is selected');
assert.equal(mediaApi.canKeepOriginalBlob({type:'image/webp',size:100},{format:'original',quality:70}), false, 'Original WebP must be re-encoded when custom quality is selected');
assert.equal(mediaApi.canKeepOriginalBlob({type:'image/png',size:100},{format:'original',quality:70}), true, 'Original PNG should remain byte-identical because PNG has no lossy quality setting');
assert.equal(videoApi.needsProcessing({size:100},{format:'original',quality:85},{width:640,height:480}), false, 'Original video should remain unchanged at default quality without limits');
assert.equal(videoApi.needsProcessing({size:100},{format:'original',quality:70},{width:640,height:480}), true, 'Original video must be re-encoded when custom quality is selected');
assert.equal(videoApi.needsProcessing({size:100},{format:'original',quality:70,disableLimits:true},{width:640,height:480}), false, 'Disable-limits must ignore custom quality when Original is selected');
assert.ok(fs.readFileSync(path.join(root, 'popup.js'), 'utf8').includes('[videoQualityInput,maxVideoWidthInput,maxVideoHeightInput,maxVideoFileSizeInput]'), 'Video bypass must disable quality and every limit control');
assert.ok(fs.readFileSync(path.join(root, 'popup.js'), 'utf8').includes('const qualityDisabled = limitsDisabled || settings.format === \'png\';'), 'Image bypass must disable quality as well as all limit controls');
assert.ok(mediaProcessing.includes("if (settings.disableLimits) {") && mediaProcessing.includes("if (settings.format === 'original') return blob;"), 'Image bypass must preserve original bytes or perform format-only conversion');
assert.ok(videoProcessing.includes("if (settings.disableLimits) {") && videoProcessing.includes("settings.quality = 100;"), 'Video bypass must use source dimensions and maximum quality for format-only conversion');
assert.equal(typeof videoApi.encodeVideoAsGif, 'function', 'Shared video processor must expose video-to-GIF conversion');
assert.equal(typeof videoApi.encodeDecodedGifAsGif, 'function', 'Shared video processor must resize/re-encode animated GIFs');
assert.equal(typeof videoApi.convertGifBlob, 'function', 'Shared video processor must expose GIF-to-video conversion');
assert.ok(videoProcessing.includes('video.muted = true') && videoProcessing.includes('sourceStream.getAudioTracks()'), 'Video conversion must avoid audible autoplay while capturing source audio');
assert.ok(videoProcessing.includes('maxAttempts = bitrates.targetBytes > 0 ? 3 : 1'), 'GIF-to-video should retry lower bitrates for size targets');
assert.ok(videoApi.encodeGifLzw(Uint8Array.from({length:4096}, (_, index) => (index * 73 + (index >> 3)) & 255)).length > 0, 'GIF LZW encoder must produce compressed frame data');
assert.deepEqual(JSON.parse(JSON.stringify(videoApi.normalizeVideoSettings({format:'original',maxWidth:1280,maxHeight:720,maxFileSizeMB:5,disableLimits:true}))), {format:'original',disableLimits:true,quality:85,maxWidth:0,maxHeight:0,maxFileSizeMB:0}, 'Video disable-limits must clear every video cap');
assert.deepEqual(JSON.parse(JSON.stringify(videoApi.dimensions(3840,2160,{maxWidth:1280,maxHeight:720}))), {width:1280,height:720}, 'Video resizing must preserve aspect ratio');
assert.equal(videoApi.needsProcessing({size:512*1024},{format:'original',maxFileSizeMB:1},{width:640,height:360}), false, 'Original video already within limits must remain byte-preserving');
assert.equal(videoApi.needsProcessing({size:2*1024*1024},{format:'original',maxFileSizeMB:1},{width:640,height:360}), true, 'Original video over the file-size limit must enter processing');
const ugoiraSource = fs.readFileSync(path.join(root, 'shared/ugoira-processing.js'), 'utf8');
const ugoiraContext = {};
vm.runInNewContext(ugoiraSource, ugoiraContext, { filename: 'shared/ugoira-processing.js' });
assert.equal(typeof ugoiraContext.UDUgoira?.renderToWebM, 'function', 'Shared Ugoira WebM processor must be exposed');

assert.ok(mediaApi, 'Shared media processing API must be exposed');
assert.deepEqual(JSON.parse(JSON.stringify(mediaApi.normalizeImageSettings({format:'original',maxWidth:1200,maxHeight:800,maxFileSizeMB:2,disableLimits:true}))), {format:'original',disableLimits:true,quality:92,maxWidth:0,maxHeight:0,maxFileSizeMB:0}, 'Disable limits must override every image constraint');
assert.equal(mediaApi.canKeepOriginalBlob({type:'image/jpeg',size:2*1024*1024},{format:'original',maxFileSizeMB:1}), false, 'Original format must still process an image that exceeds its size limit');
assert.equal(mediaApi.canKeepOriginalBlob({ type: 'image/jpeg' }, { format: 'jpg', quality: 100 }), true,
  'A JPEG at 100% with no resize should not be needlessly recompressed');
assert.equal(mediaApi.canKeepOriginalBlob({ type: 'image/jpeg' }, { format: 'jpg', quality: 100, maxWidth: 1200 }), false,
  'A requested resize must still run through the image pipeline');
assert.equal(mediaApi.canKeepOriginalBlob({ type: 'image/png' }, { format: 'png', quality: 92 }), true,
  'A PNG should not be needlessly re-encoded when no resize is requested');
assert.equal(mediaApi.canKeepOriginalBlob({ type: 'image/webp' }, { format: 'webp', quality: 90 }), false,
  'Lossy WebP quality changes must still be encoded');
assert.equal(mediaApi.canKeepOriginalBlob(
  { type: 'image/jpeg', size: 2 * 1024 * 1024 },
  { format: 'jpg', quality: 100, maxFileSizeMB: 1 }
), false, 'An oversized image must be re-encoded when a target size is set');
assert.equal(mediaApi.canKeepOriginalBlob(
  { type: 'image/jpeg', size: 512 * 1024 },
  { format: 'jpg', quality: 100, maxFileSizeMB: 1 }
), true, 'An image already under the target size should keep its original bytes');
assert.equal(mediaApi.canKeepOriginalBlob(
  { type: 'image/png', size: 2 * 1024 * 1024 },
  { format: 'png', quality: 100, maxFileSizeMB: 1 }
), false, 'PNG must be processed when it exceeds the requested target size');

assert.deepEqual(
  JSON.parse(JSON.stringify(mediaApi.normalizeImageSettings({ format: 'webp', quality: 120, maxWidth: -5, maxHeight: 20000 }))),
  { format: 'webp', disableLimits: false, quality: 100, maxWidth: 0, maxHeight: 16384, maxFileSizeMB: 0 }
);
assert.deepEqual(
  JSON.parse(JSON.stringify(mediaApi.calculateOutputDimensions(4000, 2000, { format: 'jpg', quality: 85, maxWidth: 1920, maxHeight: 1080 }))),
  { width: 1920, height: 960 },
  'Image resizing must preserve aspect ratio'
);
assert.deepEqual(
  JSON.parse(JSON.stringify(mediaApi.calculateOutputDimensions(400, 300, { format: 'png', maxWidth: 1000, maxHeight: 1000 }))),
  { width: 400, height: 300 },
  'Image resizing must not upscale'
);

assert.deepEqual(
  JSON.parse(JSON.stringify(mediaApi.normalizeImageSettings({ format: 'jpg', maxFileSizeMB: 2.35 }))),
  { format: 'jpg', disableLimits: false, quality: 92, maxWidth: 0, maxHeight: 0, maxFileSizeMB: 2.4 },
  'Target file size must be normalized to tenths of a megabyte'
);
assert.deepEqual(
  JSON.parse(JSON.stringify(mediaApi.normalizeImageSettings({ format: 'jpg', maxFileSizeMB: 5000 }))),
  { format: 'jpg', disableLimits: false, quality: 92, maxWidth: 0, maxHeight: 0, maxFileSizeMB: 1000 }
);
(async () => {
  const compressed = await mediaApi.encodeWithinTargetSize(
    async quality => ({ size: quality * 1000, quality }),
    90,
    50000
  );
  assert.equal(compressed.quality, 50, 'Adaptive compression should select the highest tested quality under the target');
  const bestEffort = await mediaApi.encodeWithinTargetSize(
    async quality => ({ size: quality * 1000, quality }),
    90,
    5000
  );
  assert.equal(bestEffort.quality, 10, 'When the target is impossible, compression should return the minimum supported quality');
})().catch(error => { console.error(error); process.exitCode = 1; });

const background = fs.readFileSync(path.join(root, 'background.js'), 'utf8');
new vm.Script(background, { filename: 'background.js' });
for (const action of ['getDownloadQueue', 'addDownloadQueueItems', 'updateDownloadQueueItem', 'removeDownloadQueueItem', 'removeDownloadQueueItems', 'clearFinishedDownloadQueue']) {
  assert.ok(background.includes("'" + action + "'"), 'Missing background queue action: ' + action);
}
assert.ok(background.includes("const DOWNLOAD_QUEUE_KEY = 'udDownloadQueueV1'"));
assert.ok(background.includes('settingsSnapshot: input.settingsSnapshot'), 'Queue tasks must persist their settings snapshot');
assert.ok(background.includes('media: input.media'), 'Queue tasks must persist serializable media metadata');
assert.ok(background.includes('const pendingUrls = new Set('), 'Active queue tasks must prevent duplicate media URLs');
assert.ok(background.includes('normalizeQueueUrl(input.url)'), 'Duplicate checks must normalize URLs and ignore fragments');
assert.ok(background.includes('duplicateCount++'), 'Queue additions must report skipped duplicates');
assert.ok(background.includes("['queued','completed','failed','cancelled'].includes(item.status)"), 'Batch removal must only remove non-active tasks');
assert.ok(background.includes('chrome.storage.local.get'));
assert.ok(background.includes('chrome.storage.local.set'));
assert.ok(background.includes('downloadQueueChanged'));
assert.ok(background.includes('chrome.downloads.onChanged.addListener'), 'Manager queue must track browser download completion events');
assert.ok(background.includes('async function reconcileDownloadQueue()'), 'Manager queue must reconcile persisted tasks against browser download state');
assert.ok(background.includes('reconcileDownloadQueue().catch(error => console.warn'), 'Persisted queue must be reconciled when the browser starts');
assert.ok(background.includes('async function controlDownloadQueueItem(id, action)'), 'Manager must expose safe per-download controls');
assert.ok(background.includes('async function cancelDownloadQueueItems(ids)'), 'Cancelling a grouped selection must update queue state in one batch');
assert.ok(background.includes('function mutateDownloadQueue(mutator)'), 'Queue state changes must serialize the complete read-modify-write transaction');
assert.ok(background.includes('return mutateDownloadQueue(current => {'), 'Progress/status updates must use the serialized queue mutation path');
assert.ok(background.includes('const cancelled = await mutateDownloadQueue(current => {'), 'Batch cancellation must re-read current states atomically before marking items cancelled');
assert.ok(background.includes("if (message.action === 'cancelDownloadQueueItems')"), 'Background must expose the atomic batch-cancel action');
assert.ok(!managerJs.includes("action:'cancelDownloadQueueItems'"), 'Manager UI must not expose individual cancel controls');
assert.ok(managerJs.includes('|| runnerStopRequested'), 'A stopped ZIP writer must allow its in-flight item to be cancelled');
assert.ok(background.includes("['completed', 'cancelled'].includes(current[index].status)"), 'Late popup updates must not overwrite completed or manager-cancelled tasks');
for (const action of ['pauseDownloadQueueItem', 'resumeDownloadQueueItem', 'retryDownloadQueueItem', 'cancelDownloadQueueItem']) {
  assert.ok(background.includes("'" + action + "'"), 'Missing manager control action: ' + action);
}
assert.ok(background.includes("runDownloadApi('pause'"), 'Pause must use the browser Downloads API');
assert.ok(background.includes("runDownloadApi('resume'"), 'Resume/retry must use the browser Downloads API');
assert.ok(background.includes("runDownloadApi('cancel'"), 'Cancel must use the browser Downloads API');
assert.ok(background.includes("download.state === 'interrupted' && download.canResume"), 'Retry must only be offered for resumable browser downloads');

assert.ok(background.includes("download.state === 'complete'"));
assert.ok(background.includes("download.state === 'interrupted'"));
assert.ok(background.includes('const DOWNLOAD_QUEUE_STALE_AFTER_MS = 2 * 60 * 60 * 1000'), 'Stale processing tasks must use a conservative two-hour timeout');
assert.ok(background.includes("if (!['processing', 'paused'].includes(task.status)) continue;"), 'Queue reconciliation must track paused downloads as well as active ones');
assert.ok(background.includes('Processing was left unfinished for over 2 hours'), 'Tasks abandoned before browser hand-off must not remain processing forever');
assert.ok(background.includes('No active browser download was found after 2 hours'), 'Missing browser downloads must eventually be marked failed');

const managerHtml = fs.readFileSync(path.join(root, 'manager.html'), 'utf8');
const queueHtml = fs.readFileSync(path.join(root, 'queue.html'), 'utf8');
const managerJs = fs.readFileSync(path.join(root, 'manager.js'), 'utf8');
new vm.Script(managerJs, { filename: 'manager.js' });
assert.ok(managerHtml.includes('<script src="manager.js"></script>'));
assert.ok(managerJs.includes("action:'getDownloadQueue'"));
assert.ok(managerJs.includes("action:'clearFinishedDownloadQueue'"));
assert.ok(managerJs.includes('function groupQueueItems(items)'), 'Queue UI must group media by selection batch');
assert.ok(managerJs.includes("overallProgressBar').style.width"), 'Queue UI must render an overall progress bar');
assert.ok(managerJs.includes("action:'removeDownloadQueueItems'"), 'Removing a batch must use one bulk background action');
assert.ok(!managerJs.includes('data-batch-action="pause"'), 'Grouped queue entries must not expose individual pause controls');
assert.ok(managerJs.includes('data-batch-action="remove"'), 'Grouped queue entries must expose only the remove action');
assert.ok(managerJs.includes('if (!runnerActive && removable.length === count'), 'Queue item controls must be hidden while the runner is active');
assert.ok(managerJs.includes('item-progress-track'), 'Each grouped queue entry must render its own progress bar');
assert.ok(queueHtml.includes('.queue-running .item-actions'), 'Queue item buttons must be hidden immediately on the actual queue page');
assert.ok(queueHtml.includes('.item-progress-track{display:block;width:100%;height:8px'), 'Per-task progress bars must be visible on the actual queue page');
assert.ok(managerJs.includes("historyAction('markHistoryCancelled'"), 'Queue cancellation must update local history');
assert.ok(managerJs.includes("const hasVideoProcessing=v.format!=='original'||(!v.disableLimits&&"), 'Queue history keys must match the sidebar video variant rules');
assert.ok(background.includes("if (message.action === 'markHistoryCancelled')"), 'Background must handle cancellation history updates');
assert.ok(background.includes("status: previous?.status === 'success' ? 'success' : 'pending'"), 'A retry attempt must not erase a previous successful download');
assert.ok(background.includes("status: success || previous?.status === 'success' ? 'success' : 'failed'"), 'A failed retry must preserve the previous successful download state');
assert.ok(managerJs.includes("async function processFolderTask(item)"), 'Queue runner must execute folder-mode tasks');
assert.ok(managerJs.includes("async function processZipTasks(tasks, pickerPromise)"), 'Queue runner must execute ZIP-mode tasks');
assert.ok(managerJs.includes('const prefetchLimit=3'), 'ZIP queue must prefetch several media items while writing the current entry');
assert.ok(managerJs.includes('pending.set(item.id,prepareZipItem(item))'), 'ZIP prefetch workers must prepare items before their ordered write turn');
assert.ok(managerJs.includes('await zipWriter.addFile(name,prepared.blob'), 'ZIP entries must still be written sequentially in queue order');
assert.ok(managerJs.includes('Math.min(4,folderItems.length)'), 'Folder queue must use bounded parallel downloads like the sidebar');
assert.ok(managerJs.includes('await Promise.all(Array.from({length:Math.min(4,folderItems.length)},()=>folderWorker()))'), 'Folder queue workers must finish before the runner releases the queue');
assert.ok(managerJs.includes("startQueueBtn').addEventListener('click', startQueueFromClick"), 'Queue page must expose a start-all action');
assert.ok(managerJs.includes("stopQueueBtn').addEventListener('click', stopQueueFromClick"), 'Queue page must expose a stop action');
assert.ok(managerJs.includes("markHistoryResult"), 'Queue runner must update download history');
assert.ok(background.includes("if (message.action === 'releaseQueueRunner')"), 'Closing the queue page must release pre-download tasks');
assert.ok(managerJs.includes('data-batch-id="'), 'Rendered queue cards must retain their batch identity');
assert.ok(!managerJs.includes('data-batch-action="retry"'), 'Manager must not expose individual retry controls');
assert.ok(!managerJs.includes('data-batch-action="cancel"'), 'Manager must not expose individual cancel controls');
assert.ok(managerJs.includes("removeDownloadQueueItem"), 'Manager must allow removing finished task records');

assert.ok(managerJs.includes('escapeHtml'));

for (const file of ['popup.html', 'sidepanel.html']) {
  const html = fs.readFileSync(path.join(root, file), 'utf8');
  assert.ok(html.includes('id="managerBtn"'), file + ' must expose the queue entry point');
  assert.ok(html.includes('id="queueSelectedBtn"'), file + ' must expose add-selected-to-queue action');
  assert.ok(html.includes('data-i18n-title="managerTooltip"'), file + ' must localize the manager tooltip');
  assert.ok(html.includes('id="imageQuality"'), file + ' must expose image quality settings');
  assert.ok(/id="imageQuality"[^>]*type="range"[^>]*min="10"[^>]*max="100"/.test(html), file + ' image quality slider must start at 10%');
  assert.ok(html.includes('<div class="range-labels"><span>10%</span><span>100%</span></div>'), file + ' image quality slider labels must show 10%–100%');
  assert.ok(html.includes('id="maxImageWidth"') && html.includes('id="maxImageHeight"'), file + ' must expose image dimension limits');
  assert.ok(html.includes('id="disableImageLimits"'), file + ' must expose disable-limits checkbox');
  assert.ok(html.includes('shared/media-processing.js'), file + ' must load the shared image processing pipeline');
}
const popupJs = fs.readFileSync(path.join(root, 'popup.js'), 'utf8');
new vm.Script(popupJs, { filename: 'popup.js' });
assert.ok(popupJs.includes("getElementById('managerBtn')"));
assert.ok(popupJs.includes("saveSetting('imageQuality', settings.quality)"));
assert.ok(popupJs.includes("saveSetting('maxImageWidth', settings.maxWidth)"));
assert.ok(popupJs.includes("saveSetting('maxImageHeight', settings.maxHeight)"));
assert.ok(popupJs.includes("saveSetting('disableImageLimits', disableImageLimitsInput.checked)"));
assert.ok(popupJs.includes('UDMediaProcessing.convertImageBlob'));
assert.ok(mediaProcessing.includes('Math.max(10, Math.round(qualityValue))'), 'JPEG/WebP quality must support values down to 10%');
assert.ok(popupJs.includes("t('retryWaiting', {delay})"), 'Retry wait text must use localization');
assert.ok(popupJs.includes("en: 'Waiting {delay} ms...'"), 'Retry wait text must have an English translation');
assert.ok(popupJs.includes("getExtension(pin?.url, pin?.type) === 'gif'") && popupJs.includes('UDVideoProcessing.convertGifBlob'), 'Animated GIFs must use the dedicated animated-media pipeline');
assert.ok(popupJs.includes('video: getVideoProcessingSettings()'), 'Direct jobs must snapshot the selected video settings');
assert.ok(popupJs.includes('UDVideoProcessing.convertVideoBlob'), 'Direct downloads must use the shared video processor');
assert.ok(popupJs.includes("chrome.runtime.getURL('queue.html')"));
assert.ok(popupJs.includes("action: 'addDownloadQueueItems'"));
assert.ok(popupJs.includes('settingsSnapshot: { image: imageSettings'), 'Enqueued tasks must capture image settings and save mode');
assert.ok(popupJs.includes('const batchId = `queue-'), 'Enqueued tasks must retain their selection batch');
assert.ok(popupJs.includes('await getStartingNumber(numberingPath)'), 'Queue filenames must continue existing per-folder numbering');
assert.ok(popupJs.indexOf('updateSelectionInfo();') > popupJs.indexOf('let analysisInProgress = false;'), 'Selection UI must not run before popup state initialization');
assert.ok(managerJs.includes("window.showSaveFilePicker"), 'ZIP queue execution must use a user-selected output file');
assert.ok(managerJs.includes('UDUgoira.renderToWebM'), 'Queue runner must convert Pixiv Ugoira into WebM');
assert.ok(managerJs.includes('fetchPixivOriginal'), 'Folder queue must fetch Pixiv originals as blobs instead of handing the remote URL to the browser');
assert.ok(managerJs.includes('validatePixivImageBlob'), 'Queue must reject Pixiv HTML/error responses instead of saving them as image files');
assert.ok(managerJs.includes('fetchQueueSourceBlob(media'), 'Queue ZIP and folder paths must share the safe media fetch helper');
assert.ok(managerJs.includes('async addFile(name,blob,signal=null,onProgress=null)'), 'ZIP entry writer must support live progress reporting');
assert.ok(managerJs.includes('activeZipWritingIds.add(item.id)'), 'ZIP writer must track the currently committed entry separately from cancellable fetches');
assert.ok(managerJs.includes('activeZipWritingIds.has(task.id)'), 'Cancelling a ZIP batch must not mark an already-writing entry as cancelled');
assert.ok(managerJs.includes('const ZIP_CRC32_TABLE = (() =>'), 'ZIP CRC must use a lookup table rather than eight bit-steps per byte');
assert.ok(managerJs.includes('const zipCrcCache = new WeakMap()'), 'ZIP downloads should reuse CRC computed during the response stream');
assert.ok(managerJs.includes('zipCrcCache.set(source,(crc^0xffffffff)>>>0)'), 'ZIP source fetching must compute CRC in the same pass as network streaming');
assert.ok(managerJs.includes('const cachedCrc=zipCrcCache.get(blob)'), 'ZIP writer must skip the redundant CRC pass when a streamed checksum exists');
assert.ok(managerJs.includes('ZIP_CRC32_TABLE[(crc^part.value[i])&0xff]^(crc>>>8)'), 'ZIP CRC streaming must use the optimized lookup table');
assert.ok(managerJs.includes('overallCount'), 'Overall progress must label completed media instead of an ambiguous count');
assert.ok(managerJs.includes('mixedErrors'), 'Mixed downloading and failed items must not be shown as an unqualified downloading state');
assert.ok(managerJs.includes('activeZipWritingIds.add(item.id)'), 'ZIP writing must track the single entry currently being appended');
assert.ok(!managerJs.includes('activeControllers.set(item.id,writeController)'), 'Pausing one ZIP entry must not abort the shared archive writer');
assert.ok(managerJs.includes('queueRefreshTimer=setInterval'), 'Queue UI must refresh progress while the runner is active');
assert.ok(managerJs.includes('download.bytesReceived / download.totalBytes'), 'Folder queue progress must follow browser download byte counts');
assert.ok(managerJs.includes('fetchQueueSourceBlob(media, signal, onProgress = null, calculateZipCrc = false)'), 'ZIP source fetching must report streamed byte progress and optionally calculate CRC in one pass');
assert.ok(managerJs.includes('Math.floor(25+fraction*70)'), 'ZIP writing progress must be reflected in the queue item progress');

assert.ok(managerJs.includes("media.mediaKind === 'ugoira' ||"), 'Ugoira conversion must run even though Ugoira is classified as video');
assert.ok(managerJs.includes("function buildQueueZipWriter"), 'ZIP queue execution must stream archive data to disk');
assert.ok(managerJs.includes("async function waitForBrowserDownload"), 'Folder queue execution must track browser download completion');
assert.ok(managerJs.includes("historyAction('markHistoryResult'"), 'Queue execution must record success and failure in local history');
assert.ok(background.includes("const tasks = items.filter(item => item.downloadId === delta.id"), 'A single ZIP download must update every associated queue item');
assert.ok(background.includes("if (action === 'retry')"), 'Retry must requeue tasks when browser resume is unavailable');

assert.ok(popupJs.includes("chrome.runtime.getContexts({ contextTypes: ['TAB'], documentUrls: [managerUrl] })"));
assert.ok(popupJs.includes("chrome.tabs.update(existingTab.tabId, { active: true })"));
assert.ok(popupJs.includes("chrome.windows.update(existingTab.windowId, { focused: true })"));
assert.ok(popupJs.includes("managerTooltip:"));
assert.ok(popupJs.includes("action: 'addDownloadQueueItems'"));
assert.ok(popupJs.includes("action: 'updateDownloadQueueItem'"));
assert.ok(popupJs.includes("status: 'completed'"));
assert.ok(popupJs.includes('async function registerManagerTask'));
assert.ok(popupJs.includes('queueItem: managerTask'));
assert.ok(popupJs.includes('const zipFilename = `${zipName}.zip`'));
assert.ok(popupJs.includes('let managerTask = null;'), 'Folder queue item must be visible to the failure handler');
assert.ok(popupJs.includes("sourceSite: 'archive'"));
assert.ok(popupJs.includes("await updateManagerTask(managerTask, { status: 'completed', progress: 100, error: null })"));
assert.ok(popupJs.includes("status: cancelled ? 'cancelled' : 'failed'"));
assert.ok(popupJs.includes('queueMetadata = null'));
assert.ok(popupJs.includes('let resumeDownloadRequested = false;'));
assert.ok(popupJs.includes('resumeDownloadRequested && resumeAction === \'download\' && resumeDownloadPins.length > 0'));
assert.ok(popupJs.includes('resumeDownloadRequested = true;'));
assert.ok(popupJs.includes('function invalidateDownloadResume()'));
assert.ok(popupJs.includes('if (mode !== currentSaveMode) invalidateDownloadResume();'));
assert.ok(/invalidateDownloadResume\(\);\s*updateSelectionInfo\(\);/.test(popupJs), 'Gallery selection changes must invalidate the saved download batch');
assert.ok(popupJs.includes('shouldStop: () => Boolean(job?.cancelled)'));
assert.ok(popupJs.includes('async function runWithConcurrency(items, maxLimit, worker, job)'));
assert.ok(/async addFile\(name, blob\)\s*\{\s*if \(job\.cancelled\) throw cancelledError\(\);\s*const nameBytes/.test(popupJs), 'Streaming ZIP file writes must observe cancellation');
assert.ok(/async finalize\(\)\s*\{\s*if \(job\.cancelled\) throw cancelledError\(\);/.test(popupJs));
assert.ok(popupJs.includes('async function buildStoreZip(files, job = null)'));
assert.ok(/if \(job\?\.cancelled\) throw cancelledError\(\);\s*const crc/.test(popupJs));
assert.ok(popupJs.includes('await updateManagerTask(managerTask, { status: job.cancelled ? \'cancelled\' : \'failed\''));

const zipStart = popupJs.indexOf('async function downloadAsZip(');
const zipEnd = popupJs.indexOf('async function downloadAsZipLegacy(', zipStart);
assert.ok(zipStart >= 0 && zipEnd > zipStart, 'Main ZIP download path must remain identifiable');
const zipCode = popupJs.slice(zipStart, zipEnd);
assert.ok(zipCode.includes('let writable = null;'), 'ZIP destination must not be opened before media is ready');
assert.ok(zipCode.includes('async ensureWritable()'), 'ZIP writer must open its destination lazily');
assert.ok(!zipCode.includes('const writable = await fileHandle.createWritable()'), 'ZIP writer must not eagerly create an empty destination');
assert.ok(zipCode.indexOf('const crc = await calculateCrc32Async(blob);') < zipCode.indexOf('await this.ensureWritable();'), 'ZIP CRC must finish before the destination file is created');
assert.ok(zipCode.indexOf("if (!successful.length) throw new Error('Не удалось загрузить ни одного медиа.')") < zipCode.indexOf('await zipWriter.finalize();'), 'An empty ZIP must never be finalized');
assert.ok(zipCode.includes('if (writable) try { await writable.abort(); } catch {}'), 'Cancellation must roll back only an opened ZIP destination');
assert.ok(zipCode.includes('stagingFile = await createZipStagingFile();'), 'Main ZIP must be staged in OPFS before destination creation');
assert.ok(zipCode.includes('if (stagingFile) await commitStagedZip(stagingFile.handle, fileHandle);'), 'Main ZIP destination must be written only after staging archive finalizes');
assert.ok(zipCode.includes('await removeZipStagingFile(stagingFile)'), 'Main ZIP staging file must be removed after success or cancellation');
assert.ok(popupJs.includes('async function commitStagedZip(stagingHandle, destinationHandle)'), 'Main ZIP must stream staged data into the selected file');
assert.ok(popupJs.includes('браузер не поддерживает временное хранилище OPFS'), 'Main ZIP must fail safely instead of writing directly when OPFS is unavailable');
assert.ok(zipCode.includes('successfulHistory.push({ media: outputMedia, filename: name })'), 'ZIP history must retain media until the archive is committed');
assert.ok(zipCode.indexOf('await zipWriter.finalize();') < zipCode.indexOf('await markHistoryResult(entry.media, true'), 'ZIP media must be marked downloaded only after the archive is committed');
assert.ok(zipCode.includes('await markHistoryCancelled(entry.media)'), 'Cancelling ZIP creation must not leave temporary entries marked as downloaded');

const queueZipStart = managerJs.indexOf('function buildQueueZipWriter(createWritable, job)');
const queueZipEnd = managerJs.indexOf('function buildZipUnicodeExtra', queueZipStart);
assert.ok(queueZipStart >= 0 && queueZipEnd > queueZipStart, 'Queue ZIP writer must remain identifiable');
const queueZipCode = managerJs.slice(queueZipStart, queueZipEnd);
assert.ok(queueZipCode.includes('async ensureWritable()'), 'Queue ZIP writer must open its destination lazily');
assert.ok(queueZipCode.indexOf('const crc=cachedCrc===undefined') < queueZipCode.indexOf('await this.ensureWritable();'), 'Queue ZIP CRC must finish before the destination file is created');
assert.ok(managerJs.includes('buildQueueZipWriter(()=>(stagingFile?.handle||handle).createWritable(),job)'), 'Queue runner must write to the staging file before the selected destination');
assert.ok(managerJs.includes('if(stagingFile)await commitQueueStagedZip(stagingFile.handle,handle);'), 'Queue ZIP destination must be committed only after archive finalization');
assert.ok(managerJs.includes('async function createQueueZipStagingFile()'), 'Queue ZIP must create an OPFS staging file');
assert.ok(managerJs.includes('Safe ZIP creation requires browser OPFS temporary storage.'), 'Queue ZIP must fail safely instead of writing directly when OPFS is unavailable');
assert.ok(managerJs.includes('async function commitQueueStagedZip(stagingHandle,destinationHandle)'), 'Queue ZIP must stream the staged archive into the selected file');
assert.ok(!managerJs.includes('writable=await handle.createWritable();'), 'Queue runner must not eagerly create an empty ZIP');
assert.ok(managerJs.includes('if(zipWriter?.writer)try{await zipWriter.writer.abort();}catch{}'), 'Queue cancellation must roll back only an opened ZIP destination');

console.log('0.33 smoke tests: PASS');

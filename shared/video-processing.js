(() => {
  'use strict';

  const FORMATS = ['original', 'mp4', 'webm', 'gif'];
  const DEFAULTS = Object.freeze({
    format: 'original',
    quality: 85,
    maxWidth: 0,
    maxHeight: 0,
    maxFileSizeMB: 0,
    disableLimits: false
  });

  function normalizeVideoSettings(input = {}) {
    const numberOrZero = value => Number.isFinite(Number(value)) ? Number(value) : 0;
    const disableLimits = input.disableLimits === true;

    return {
      format: FORMATS.includes(input.format) ? input.format : DEFAULTS.format,
      disableLimits,
      quality: Math.round(Math.min(100, Math.max(10, numberOrZero(input.quality) || DEFAULTS.quality))),
      maxWidth: disableLimits ? 0 : Math.min(16384, Math.max(0, Math.round(numberOrZero(input.maxWidth)))),
      maxHeight: disableLimits ? 0 : Math.min(16384, Math.max(0, Math.round(numberOrZero(input.maxHeight)))),
      maxFileSizeMB: disableLimits ? 0 : Math.min(1000, Math.max(0, Math.round(numberOrZero(input.maxFileSizeMB) * 10) / 10))
    };
  }

  function calculateOutputDimensions(width, height, inputSettings) {
    const settings = normalizeVideoSettings(inputSettings);
    const sourceWidth = Math.max(1, Math.round(Number(width) || 1));
    const sourceHeight = Math.max(1, Math.round(Number(height) || 1));
    const widthScale = settings.maxWidth > 0 ? settings.maxWidth / sourceWidth : 1;
    const heightScale = settings.maxHeight > 0 ? settings.maxHeight / sourceHeight : 1;
    const scale = Math.min(1, widthScale, heightScale);

    return {
      width: Math.max(1, Math.round(sourceWidth * scale)),
      height: Math.max(1, Math.round(sourceHeight * scale))
    };
  }

  function supportedMime(format, sourceType = '') {
    if (typeof MediaRecorder === 'undefined') return '';

    const candidates = format === 'mp4'
      ? ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4;codecs=avc1.42E01E', 'video/mp4']
      : format === 'webm'
        ? ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']
        : [sourceType];

    return candidates.find(type => type && MediaRecorder.isTypeSupported(type)) || '';
  }

  function needsProcessing(blob, inputSettings, metadata) {
    const settings = normalizeVideoSettings(inputSettings);
    return settings.format !== 'original'
      || (settings.maxFileSizeMB > 0 && blob.size > settings.maxFileSizeMB * 1024 * 1024)
      || (settings.maxWidth > 0 && metadata.width > settings.maxWidth)
      || (settings.maxHeight > 0 && metadata.height > settings.maxHeight);
  }

  function throwIfCancelled(options) {
    if (!options?.shouldCancel?.()) return;
    const error = new Error('Video processing was cancelled.');
    error.name = 'PBD_CANCELLED';
    throw error;
  }

  async function loadVideo(blob, options) {
    const url = URL.createObjectURL(blob);
    const video = document.createElement('video');

    video.preload = 'auto';
    video.muted = false;
    video.playsInline = true;
    video.src = url;

    try {
      await new Promise((resolve, reject) => {
        const timeout = setTimeout(() => reject(new Error('Timed out reading video metadata.')), 20000);
        video.onloadedmetadata = () => {
          clearTimeout(timeout);
          resolve();
        };
        video.onerror = () => {
          clearTimeout(timeout);
          reject(new Error('The browser cannot decode this video format.'));
        };
        video.load();
      });
      throwIfCancelled(options);
      return { video, url };
    } catch (error) {
      URL.revokeObjectURL(url);
      throw error;
    }
  }

  function estimateBitrates(settings, duration, width, height) {
    const quality = settings.quality / 100;
    const targetBytes = settings.maxFileSizeMB > 0 ? settings.maxFileSizeMB * 1024 * 1024 : 0;
    let audio = 128000;
    let video = Math.max(64000, Math.min(18000000, width * height * 5 * quality));

    if (targetBytes > 0) {
      const totalBudget = targetBytes * 8 / duration * 0.88;
      audio = Math.max(32000, Math.min(audio, totalBudget * 0.12));
      video = Math.max(64000, Math.min(video, totalBudget - audio));
    }

    return { audio, video, targetBytes };
  }

  async function rewindVideo(video) {
    video.pause();
    await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('Timed out rewinding video for size adjustment.')), 10000);
      video.onseeked = () => {
        clearTimeout(timeout);
        resolve();
      };
      video.onerror = () => {
        clearTimeout(timeout);
        reject(new Error('Could not rewind video for size adjustment.'));
      };
      video.currentTime = 0;
    });
  }

  async function recordAttempt(video, canvas, context, stream, mime, bitrates, options) {
    const chunks = [];
    const recorder = new MediaRecorder(stream, {
      mimeType: mime,
      videoBitsPerSecond: bitrates.video,
      audioBitsPerSecond: bitrates.audio
    });

    const recordingDone = new Promise((resolve, reject) => {
      recorder.ondataavailable = event => {
        if (event.data?.size) chunks.push(event.data);
      };
      recorder.onerror = event => reject(event.error || new Error('Video encoder failed.'));
      recorder.onstop = resolve;
    });

    let animationFrame = 0;
    let pollTimer = null;
    let lastProgress = 0;

    const playbackDone = new Promise((resolve, reject) => {
      video.onended = () => {
        clearTimeout(pollTimer);
        resolve();
      };
      video.onerror = () => {
        clearTimeout(pollTimer);
        reject(new Error('Video playback failed during conversion.'));
      };

      const pollCancellation = () => {
        if (options?.shouldCancel?.()) {
          clearTimeout(pollTimer);
          if (recorder.state !== 'inactive') recorder.stop();
          const error = new Error('Video processing was cancelled.');
          error.name = 'PBD_CANCELLED';
          reject(error);
          return;
        }
        if (!video.ended) pollTimer = setTimeout(pollCancellation, 150);
      };
      pollCancellation();
    });

    const drawFrame = () => {
      if (options?.shouldCancel?.()) {
        if (recorder.state !== 'inactive') recorder.stop();
        return;
      }
      if (video.readyState >= 2) context.drawImage(video, 0, 0, canvas.width, canvas.height);

      const progress = video.duration > 0 ? video.currentTime / video.duration : 0;
      if (options?.onProgress && progress - lastProgress >= 0.025) {
        lastProgress = progress;
        Promise.resolve(options.onProgress(progress)).catch(error => {
          console.warn('[Universal Video] Progress update failed:', error);
        });
      }
      if (!video.ended) animationFrame = requestAnimationFrame(drawFrame);
    };

    recorder.start(1000);
    try {
      await Promise.race([video.play(), playbackDone]);
      drawFrame();
      await playbackDone;
      if (recorder.state !== 'inactive') recorder.stop();
      await recordingDone;
      throwIfCancelled(options);
    } catch (error) {
      clearTimeout(pollTimer);
      if (recorder.state !== 'inactive') {
        try { recorder.stop(); } catch {}
      }
      throw error;
    } finally {
      clearTimeout(pollTimer);
      cancelAnimationFrame(animationFrame);
    }

    const result = new Blob(chunks, { type: mime.split(';')[0] });
    if (!result.size) throw new Error('Video encoder produced an empty file.');
    return result;
  }

  async function convertVideoBlob(blob, inputSettings, options = {}) {
    const settings = normalizeVideoSettings(inputSettings);
    throwIfCancelled(options);

    if (settings.disableLimits && settings.format === 'original') return blob;
    if (settings.format === 'gif') {
      throw new Error('GIF encoding is not available in this build yet. Original GIF files are kept unchanged.');
    }
    if (settings.format === 'original'
      && !settings.maxWidth && !settings.maxHeight && !settings.maxFileSizeMB) return blob;

    const loaded = await loadVideo(blob, options);
    const { video, url } = loaded;
    let canvasStream = null;
    let sourceStream = null;
    let activeRecorder = null;

    try {
      const metadata = { width: video.videoWidth, height: video.videoHeight };
      if (settings.format === 'original' && !needsProcessing(blob, settings, metadata)) return blob;

      const sourceType = blob.type || 'video/mp4';
      const outputFormat = settings.format === 'original'
        ? (sourceType.includes('mp4') ? 'mp4' : sourceType.includes('webm') ? 'webm' : 'original')
        : settings.format;
      const mime = supportedMime(outputFormat, sourceType);

      if (!mime) {
        throw new Error(outputFormat === 'mp4'
          ? 'MP4 encoding is not supported by this browser. Choose WebM or Original.'
          : 'The browser cannot encode this original video container.');
      }

      const outputSize = calculateOutputDimensions(metadata.width, metadata.height, settings);
      const canvas = document.createElement('canvas');
      canvas.width = outputSize.width;
      canvas.height = outputSize.height;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Could not create video processing canvas.');

      canvasStream = canvas.captureStream(30);
      try {
        sourceStream = video.captureStream?.() || video.mozCaptureStream?.() || null;
      } catch {}
      if (sourceStream) {
        for (const track of sourceStream.getAudioTracks()) canvasStream.addTrack(track);
      }

      const duration = Math.max(0.1, video.duration || 1);
      const bitrates = estimateBitrates(settings, duration, outputSize.width, outputSize.height);
      let videoBitrate = bitrates.video;
      let bestResult = null;
      const maxAttempts = bitrates.targetBytes > 0 ? 3 : 1;

      for (let attempt = 0; attempt < maxAttempts; attempt++) {
        throwIfCancelled(options);
        if (attempt > 0) await rewindVideo(video);

        activeRecorder = new MediaRecorder(canvasStream, {
          mimeType: mime,
          videoBitsPerSecond: videoBitrate,
          audioBitsPerSecond: bitrates.audio
        });

        const result = await recordAttempt(
          video,
          canvas,
          context,
          canvasStream,
          mime,
          { video: videoBitrate, audio: bitrates.audio },
          options
        );
        bestResult = result;

        if (!bitrates.targetBytes || result.size <= bitrates.targetBytes || attempt === maxAttempts - 1) break;

        const nextBitrate = Math.max(64000, Math.floor(videoBitrate * (bitrates.targetBytes / result.size) * 0.88));
        if (nextBitrate >= videoBitrate || videoBitrate === 64000) break;
        videoBitrate = nextBitrate;
      }

      if (bitrates.targetBytes > 0 && bestResult.size > bitrates.targetBytes) {
        console.warn('[Universal Video] Target size could not be met; returning the smallest recorded result.');
      }
      return bestResult;
    } finally {
      try { video.pause(); } catch {}
      if (sourceStream) {
        for (const track of sourceStream.getTracks()) {
          try { track.stop(); } catch {}
        }
      }
      if (activeRecorder && activeRecorder.state !== 'inactive') {
        try { activeRecorder.stop(); } catch {}
      }
      if (canvasStream) {
        for (const track of canvasStream.getTracks()) {
          try { track.stop(); } catch {}
        }
      }
      URL.revokeObjectURL(url);
    }
  }

  globalThis.UDVideoProcessing = Object.freeze({
    DEFAULTS,
    normalizeVideoSettings,
    dimensions: calculateOutputDimensions,
    needsProcessing,
    supportedMime,
    convertVideoBlob
  });
})();
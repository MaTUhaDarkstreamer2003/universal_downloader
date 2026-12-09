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
      ? ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4;codecs=vp9,opus', 'video/mp4;codecs=avc1.42E01E', 'video/mp4']
      : format === 'webm'
        ? ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']
        : [sourceType];

    return candidates.find(type => type && MediaRecorder.isTypeSupported(type)) || '';
  }

  function needsProcessing(blob, inputSettings, metadata) {
    const settings = normalizeVideoSettings(inputSettings);
    // Quality only affects re-encoded output. Original mode must preserve the
    // source bytes; only explicit size/dimension limits can require processing.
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
    // Muting the element allows autoplay; the captured MediaStream audio track remains audible in the recording per Media Capture from DOM Elements.
    video.muted = true;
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

  function encodeGifLzw(pixels) {
    const clearCode = 256;
    const endCode = 257;
    let codeSize = 9;
    let nextCode = 258;
    const dictionary = new Map();
    const output = [];
    let bitBuffer = 0;
    let bitCount = 0;

    const writeCode = code => {
      bitBuffer |= code << bitCount;
      bitCount += codeSize;
      while (bitCount >= 8) {
        output.push(bitBuffer & 255);
        bitBuffer >>>= 8;
        bitCount -= 8;
      }
    };

    writeCode(clearCode);
    if (!pixels.length) {
      writeCode(endCode);
      if (bitCount) output.push(bitBuffer & 255);
      return Uint8Array.from(output);
    }

    let prefix = pixels[0];
    for (let index = 1; index < pixels.length; index++) {
      const pixel = pixels[index];
      const key = prefix * 256 + pixel;
      if (dictionary.has(key)) {
        prefix = dictionary.get(key);
        continue;
      }

      writeCode(prefix);
      if (nextCode < 4096) {
        dictionary.set(key, nextCode++);
        // The decoder grows its code width one emitted code later.
        if (nextCode > (1 << codeSize) && codeSize < 12) codeSize++;
      } else {
        writeCode(clearCode);
        dictionary.clear();
        codeSize = 9;
        nextCode = 258;
      }
      prefix = pixel;
    }

    writeCode(prefix);
    writeCode(endCode);
    if (bitCount) output.push(bitBuffer & 255);
    return Uint8Array.from(output);
  }

  function makeGifPalette(preserveTransparency = false) {
    const palette = new Uint8Array(256 * 3);
    for (let index = preserveTransparency ? 1 : 0; index < 256; index++) {
      const colorIndex = preserveTransparency ? index - 1 : index;
      palette[index * 3] = Math.round(((colorIndex >> 5) & 7) * 255 / 7);
      palette[index * 3 + 1] = Math.round(((colorIndex >> 2) & 7) * 255 / 7);
      palette[index * 3 + 2] = Math.round((colorIndex & 3) * 255 / 3);
    }
    return palette;
  }

  function quantizeGifFrame(rgba, preserveTransparency = false) {
    const indexed = new Uint8Array(rgba.length / 4);
    for (let source = 0, target = 0; source < rgba.length; source += 4, target++) {
      if (preserveTransparency && rgba[source + 3] < 128) {
        indexed[target] = 0;
        continue;
      }
      const colorIndex = ((rgba[source] >> 5) << 5)
        | ((rgba[source + 1] >> 5) << 2)
        | (rgba[source + 2] >> 6);
      indexed[target] = preserveTransparency ? Math.min(254, colorIndex) + 1 : colorIndex;
    }
    return indexed;
  }

  function appendGifSubBlocks(output, bytes) {
    for (let offset = 0; offset < bytes.length; offset += 255) {
      const block = bytes.subarray(offset, Math.min(offset + 255, bytes.length));
      output.push(block.length);
      for (const byte of block) output.push(byte);
    }
    output.push(0);
  }

  function writeGifWord(output, value) {
    output.push(value & 255, (value >> 8) & 255);
  }

  async function seekVideo(video, time) {
    if (Math.abs(video.currentTime - time) < 0.001 && video.readyState >= 2) return;
    await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('Timed out seeking video frame for GIF conversion.')), 15000);
      video.onseeked = () => {
        clearTimeout(timeout);
        resolve();
      };
      video.onerror = () => {
        clearTimeout(timeout);
        reject(new Error('Could not decode a video frame for GIF conversion.'));
      };
      video.currentTime = time;
    });
  }

  async function encodeVideoAsGif(video, settings, options = {}) {
    const outputSize = calculateOutputDimensions(video.videoWidth, video.videoHeight, settings);
    const canvas = document.createElement('canvas');
    canvas.width = outputSize.width;
    canvas.height = outputSize.height;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Could not create GIF conversion canvas.');

    const duration = Math.max(0.05, video.duration || 0.05);
    const targetBytes = settings.maxFileSizeMB > 0 ? settings.maxFileSizeMB * 1024 * 1024 : 0;
    const preferredFps = 5 + settings.quality / 100 * 15;
    let fps = Math.min(preferredFps, 1200 / duration);
    if (targetBytes > 0) {
      const estimatedBytesPerFrame = Math.max(1, outputSize.width * outputSize.height * 0.5);
      fps = Math.min(fps, targetBytes / estimatedBytesPerFrame / duration);
    }
    fps = Math.max(0.2, fps);

    const palette = makeGifPalette();
    let bestResult = null;

    for (let attempt = 0; attempt < (targetBytes > 0 ? 3 : 1); attempt++) {
      throwIfCancelled(options);
      await seekVideo(video, 0);
      const frameCount = Math.max(1, Math.min(1200, Math.ceil(duration * fps)));
      const delay = Math.max(2, Math.min(65535, Math.round(100 / fps)));
      const output = [];
      const pushText = value => {
        for (let index = 0; index < value.length; index++) output.push(value.charCodeAt(index));
      };

      pushText('GIF89a');
      writeGifWord(output, outputSize.width);
      writeGifWord(output, outputSize.height);
      output.push(0xF7, 0, 0);
      for (const value of palette) output.push(value);

      // Infinite animation loop.
      output.push(0x21, 0xFF, 0x0B);
      pushText('NETSCAPE2.0');
      output.push(3, 1, 0, 0, 0);

      for (let frame = 0; frame < frameCount; frame++) {
        throwIfCancelled(options);
        const timestamp = Math.min(Math.max(0, duration - 0.001), frame / fps);
        await seekVideo(video, timestamp);
        context.drawImage(video, 0, 0, outputSize.width, outputSize.height);
        const rgba = context.getImageData(0, 0, outputSize.width, outputSize.height).data;
        const indexed = quantizeGifFrame(rgba);
        const compressed = encodeGifLzw(indexed);

        output.push(0x21, 0xF9, 4, 0);
        writeGifWord(output, delay);
        output.push(0, 0);
        output.push(0x2C);
        writeGifWord(output, 0);
        writeGifWord(output, 0);
        writeGifWord(output, outputSize.width);
        writeGifWord(output, outputSize.height);
        output.push(0, 8);
        appendGifSubBlocks(output, compressed);

        if (options.onProgress) {
          Promise.resolve(options.onProgress((frame + 1) / frameCount)).catch(error => {
            console.warn('[Universal Video] GIF progress update failed:', error);
          });
        }
      }

      output.push(0x3B);
      bestResult = new Blob([Uint8Array.from(output)], { type: 'image/gif' });
      if (!targetBytes || bestResult.size <= targetBytes || attempt === 2) break;

      const ratio = targetBytes / bestResult.size;
      const nextFps = Math.max(0.2, fps * ratio * 0.85);
      if (nextFps >= fps || fps <= 0.2) break;
      fps = nextFps;
    }

    if (targetBytes > 0 && bestResult.size > targetBytes) {
      console.warn('[Universal Video] GIF target size could not be met; returning the smallest encoded result.');
    }
    return bestResult;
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

    let rejectPlayback;
    const playbackDone = new Promise((resolve, reject) => {
      rejectPlayback = reject;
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

    recordingDone.catch(error => rejectPlayback(error));
    try {
      recorder.start(1000);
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

  async function encodeDecodedGifAsGif(blob, settings, options = {}) {
    if (typeof ImageDecoder !== 'function') {
      throw new Error('This browser does not support animated GIF decoding (ImageDecoder).');
    }

    const decoder = new ImageDecoder({ data: await blob.arrayBuffer(), type: 'image/gif' });
    try {
      await decoder.tracks.ready;
      if (decoder.completed) await decoder.completed;
      const track = decoder.tracks.selectedTrack;
      const frameCount = Math.max(1, Number(track?.frameCount) || 0);
      if (!frameCount) throw new Error('The GIF decoder did not report any animation frames.');

      const first = await decoder.decode({ frameIndex: 0 });
      const sourceWidth = first.image.displayWidth || first.image.codedWidth;
      const sourceHeight = first.image.displayHeight || first.image.codedHeight;
      first.image.close();

      const outputSize = calculateOutputDimensions(sourceWidth, sourceHeight, settings);
      const targetBytes = settings.maxFileSizeMB > 0 ? settings.maxFileSizeMB * 1024 * 1024 : 0;
      if (settings.format === 'original'
        && outputSize.width === sourceWidth
        && outputSize.height === sourceHeight
        && (!targetBytes || blob.size <= targetBytes)
        && settings.quality === DEFAULTS.quality) return blob;

      const delays = [];
      for (let index = 0; index < frameCount; index++) {
        throwIfCancelled(options);
        const decoded = await decoder.decode({ frameIndex: index });
        delays.push(Math.max(20, (Number(decoded.image.duration) || 100000) / 1000));
        decoded.image.close();
      }

      const canvas = document.createElement('canvas');
      canvas.width = outputSize.width;
      canvas.height = outputSize.height;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Could not create animated GIF processing canvas.');
      const palette = makeGifPalette(true);
      let stride = Math.max(1, Math.ceil(frameCount / 1200), Math.ceil((100 - settings.quality) / 15));
      let bestResult = null;

      for (let attempt = 0; attempt < (targetBytes > 0 ? 3 : 1); attempt++) {
        throwIfCancelled(options);
        const selectedFrames = Math.ceil(frameCount / stride);
        const output = [];
        const pushText = value => {
          for (let index = 0; index < value.length; index++) output.push(value.charCodeAt(index));
        };

        pushText('GIF89a');
        writeGifWord(output, outputSize.width);
        writeGifWord(output, outputSize.height);
        output.push(0xF7, 0, 0);
        for (const value of palette) output.push(value);
        output.push(0x21, 0xFF, 0x0B);
        pushText('NETSCAPE2.0');
        output.push(3, 1, 0, 0, 0);

        let outputFrame = 0;
        for (let index = 0; index < frameCount; index += stride) {
          throwIfCancelled(options);
          const decoded = await decoder.decode({ frameIndex: index });
          context.clearRect(0, 0, canvas.width, canvas.height);
          context.drawImage(decoded.image, 0, 0, canvas.width, canvas.height);
          decoded.image.close();
          const rgba = context.getImageData(0, 0, canvas.width, canvas.height).data;
          const compressed = encodeGifLzw(quantizeGifFrame(rgba, true));
          const delayMs = delays.slice(index, Math.min(frameCount, index + stride)).reduce((sum, value) => sum + value, 0);
          const delayCentiseconds = Math.max(2, Math.min(65535, Math.round(delayMs / 10)));

          output.push(0x21, 0xF9, 4, 0x09);
          writeGifWord(output, delayCentiseconds);
          output.push(0, 0);
          output.push(0x2C);
          writeGifWord(output, 0);
          writeGifWord(output, 0);
          writeGifWord(output, outputSize.width);
          writeGifWord(output, outputSize.height);
          output.push(0, 8);
          appendGifSubBlocks(output, compressed);

          outputFrame++;
          if (options.onProgress) {
            Promise.resolve(options.onProgress(outputFrame / selectedFrames)).catch(error => {
              console.warn('[Universal Video] Animated GIF progress update failed:', error);
            });
          }
        }

        output.push(0x3B);
        bestResult = new Blob([Uint8Array.from(output)], { type: 'image/gif' });
        if (!targetBytes || bestResult.size <= targetBytes || attempt === 2) break;

        const nextStride = Math.max(stride + 1, Math.ceil(stride * (bestResult.size / targetBytes) * 0.85));
        if (nextStride >= frameCount && stride >= frameCount) break;
        stride = Math.min(frameCount, nextStride);
      }

      if (targetBytes > 0 && bestResult.size > targetBytes) {
        console.warn('[Universal Video] Animated GIF target size could not be met; returning the smallest encoded result.');
      }
      return bestResult;
    } finally {
      try { decoder.close(); } catch {}
    }
  }

  async function convertGifBlob(blob, inputSettings, options = {}) {
    const settings = normalizeVideoSettings(inputSettings);
    throwIfCancelled(options);

    if (settings.disableLimits) {
      if (settings.format === 'original' || settings.format === 'gif') return blob;
      settings.quality = 100;
      settings.maxWidth = 0;
      settings.maxHeight = 0;
      settings.maxFileSizeMB = 0;
    }
    const hasLimits = settings.maxWidth > 0 || settings.maxHeight > 0 || settings.maxFileSizeMB > 0;
    const qualityChanged = settings.quality !== DEFAULTS.quality;
    if (settings.format === 'original' && !hasLimits && !qualityChanged) return blob;
    if (settings.format === 'gif' && !hasLimits && !qualityChanged) return blob;
    if (settings.format === 'original' || settings.format === 'gif') {
      return encodeDecodedGifAsGif(blob, settings, options);
    }
    if (typeof ImageDecoder !== 'function') {
      throw new Error('This browser does not support animated GIF decoding (ImageDecoder).');
    }

    const decoder = new ImageDecoder({ data: await blob.arrayBuffer(), type: 'image/gif' });
    let stream = null;
    let recorder = null;

    try {
      await decoder.tracks.ready;
      if (decoder.completed) await decoder.completed;
      const selectedTrack = decoder.tracks.selectedTrack;
      const frameCount = Math.max(1, Number(selectedTrack?.frameCount) || 0);
      if (!frameCount) throw new Error('The GIF decoder did not report any animation frames.');

      const delays = [];
      let totalDuration = 0;
      let sourceWidth = 0;
      let sourceHeight = 0;

      for (let index = 0; index < frameCount; index++) {
        throwIfCancelled(options);
        const decoded = await decoder.decode({ frameIndex: index });
        const frame = decoded.image;
        sourceWidth ||= frame.displayWidth || frame.codedWidth;
        sourceHeight ||= frame.displayHeight || frame.codedHeight;
        const delay = Math.max(20, (Number(frame.duration) || 100000) / 1000);
        delays.push(delay);
        totalDuration += delay;
        frame.close();
      }

      const outputSize = calculateOutputDimensions(sourceWidth, sourceHeight, settings);
      const canvas = document.createElement('canvas');
      canvas.width = outputSize.width;
      canvas.height = outputSize.height;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Could not create GIF-to-video conversion canvas.');

      const mime = supportedMime(settings.format);
      if (!mime) {
        throw new Error(settings.format === 'mp4'
          ? 'MP4 encoding is not supported by this browser. Choose WebM or Original.'
          : 'WebM encoding is not supported by this browser.');
      }

      const durationSeconds = Math.max(0.1, totalDuration / 1000);
      const bitrates = estimateBitrates(settings, durationSeconds, outputSize.width, outputSize.height);
      stream = canvas.captureStream(0);
      let videoTrack = stream.getVideoTracks()[0];
      let requestFrame = typeof videoTrack?.requestFrame === 'function'
        ? () => videoTrack.requestFrame()
        : null;
      if (!requestFrame) {
        for (const track of stream.getTracks()) track.stop();
        stream = canvas.captureStream(30);
        videoTrack = stream.getVideoTracks()[0];
      }

      let videoBitrate = bitrates.video;
      let bestResult = null;
      const maxAttempts = bitrates.targetBytes > 0 ? 3 : 1;

      for (let attempt = 0; attempt < maxAttempts; attempt++) {
        throwIfCancelled(options);
        recorder = new MediaRecorder(stream, {
          mimeType: mime,
          videoBitsPerSecond: videoBitrate
        });
        const chunks = [];
        let recordingError = null;
        const recordingDone = new Promise((resolve, reject) => {
          recorder.ondataavailable = event => {
            if (event.data?.size) chunks.push(event.data);
          };
          recorder.onerror = event => reject(event.error || new Error('GIF-to-video encoder failed.'));
          recorder.onstop = resolve;
        });
        recordingDone.catch(error => { recordingError = error; });

        try {
          recorder.start(1000);
          for (let index = 0; index < frameCount; index++) {
            throwIfCancelled(options);
            if (recordingError) throw recordingError;
            const decoded = await decoder.decode({ frameIndex: index });
            context.clearRect(0, 0, canvas.width, canvas.height);
            context.drawImage(decoded.image, 0, 0, canvas.width, canvas.height);
            decoded.image.close();
            requestFrame?.();
            if (options.onProgress) {
              Promise.resolve(options.onProgress((index + 1) / frameCount)).catch(error => {
                console.warn('[Universal Video] GIF-to-video progress update failed:', error);
              });
            }
            let remaining = delays[index];
            while (remaining > 0) {
              throwIfCancelled(options);
              if (recordingError) throw recordingError;
              const slice = Math.min(100, remaining);
              await new Promise(resolve => setTimeout(resolve, slice));
              remaining -= slice;
            }
          }
          if (recorder.state !== 'inactive') recorder.stop();
          await recordingDone;
          throwIfCancelled(options);
        } catch (error) {
          if (recorder.state !== 'inactive') {
            try { recorder.stop(); } catch {}
          }
          throw error;
        }

        const result = new Blob(chunks, { type: mime.split(';')[0] });
        if (!result.size) throw new Error('GIF-to-video encoder produced an empty file.');
        bestResult = result;
        if (!bitrates.targetBytes || result.size <= bitrates.targetBytes || attempt === maxAttempts - 1) break;

        const nextBitrate = Math.max(64000, Math.floor(videoBitrate * (bitrates.targetBytes / result.size) * 0.88));
        if (nextBitrate >= videoBitrate || videoBitrate === 64000) break;
        videoBitrate = nextBitrate;
      }

      if (bitrates.targetBytes > 0 && bestResult.size > bitrates.targetBytes) {
        console.warn('[Universal Video] GIF-to-video target size could not be met; returning the smallest encoded result.');
      }
      return bestResult;
    } finally {
      try { decoder.close(); } catch {}
      if (recorder && recorder.state !== 'inactive') {
        try { recorder.stop(); } catch {}
      }
      if (stream) {
        for (const track of stream.getTracks()) {
          try { track.stop(); } catch {}
        }
      }
    }
  }

  async function convertVideoBlob(blob, inputSettings, options = {}) {
    const settings = normalizeVideoSettings(inputSettings);
    throwIfCancelled(options);

    if (settings.disableLimits) {
      if (settings.format === 'original') return blob;
      settings.quality = 100;
      settings.maxWidth = 0;
      settings.maxHeight = 0;
      settings.maxFileSizeMB = 0;
    }
    if (settings.format === 'original'
      && settings.quality === DEFAULTS.quality
      && !settings.maxWidth && !settings.maxHeight && !settings.maxFileSizeMB) return blob;

    const loaded = await loadVideo(blob, options);
    const { video, url } = loaded;
    let canvasStream = null;
    let sourceStream = null;

    try {
      const metadata = { width: video.videoWidth, height: video.videoHeight };
      if (settings.format === 'original' && !needsProcessing(blob, settings, metadata)) return blob;
      if (settings.format === 'gif') return await encodeVideoAsGif(video, settings, options);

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
    encodeGifLzw,
    encodeVideoAsGif,
    encodeDecodedGifAsGif,
    convertGifBlob,
    convertVideoBlob
  });
})();
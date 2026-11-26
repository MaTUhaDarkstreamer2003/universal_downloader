/*
 * Universal Downloader — Pixiv Ugoira processing for the download queue.
 * Uses browser-native ZIP decompression and MediaRecorder; no remote libraries.
 */
(() => {
  'use strict';
  function throwIfCancelled(options) {
    if (options?.shouldCancel?.()) { const error = new Error('Ugoira processing was cancelled.'); error.name = 'PBD_CANCELLED'; throw error; }
  }
  async function inflateRawBlob(bytes, options) {
    throwIfCancelled(options);
    if (typeof DecompressionStream !== 'function') throw new Error('This browser does not support raw DEFLATE decompression.');
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    const result = await new Response(stream).blob();
    throwIfCancelled(options);
    return result;
  }
  async function parseUgoiraZip(blob, options = {}) {
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const minOffset = Math.max(0, bytes.length - 65_557);
    let eocd = -1;
    for (let i = bytes.length - 22; i >= minOffset; i--) if (view.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    if (eocd < 0) throw new Error('Ugoira ZIP: end-of-directory record was not found.');
    const entryCount = view.getUint16(eocd + 10, true);
    const centralSize = view.getUint32(eocd + 12, true);
    const centralOffset = view.getUint32(eocd + 16, true);
    if (centralOffset + centralSize > bytes.length) throw new Error('Ugoira ZIP: invalid central directory.');
    const decoder = new TextDecoder('utf-8');
    const entries = new Map();
    let pos = centralOffset;
    for (let i = 0; i < entryCount; i++) {
      throwIfCancelled(options);
      if (pos + 46 > bytes.length || view.getUint32(pos, true) !== 0x02014b50) throw new Error('Ugoira ZIP: invalid central directory entry.');
      const flags = view.getUint16(pos + 8, true);
      const method = view.getUint16(pos + 10, true);
      const compressedSize = view.getUint32(pos + 20, true);
      const nameLength = view.getUint16(pos + 28, true);
      const extraLength = view.getUint16(pos + 30, true);
      const commentLength = view.getUint16(pos + 32, true);
      const localOffset = view.getUint32(pos + 42, true);
      const nextPos = pos + 46 + nameLength + extraLength + commentLength;
      if (nextPos > bytes.length) throw new Error('Ugoira ZIP: truncated central directory entry.');
      if (flags & 0x1) throw new Error('Ugoira ZIP: encrypted entries are not supported.');
      const name = decoder.decode(bytes.slice(pos + 46, pos + 46 + nameLength));
      if (localOffset + 30 > bytes.length || view.getUint32(localOffset, true) !== 0x04034b50) throw new Error(`Ugoira ZIP: invalid local header for frame ${name}.`);
      const localNameLength = view.getUint16(localOffset + 26, true);
      const localExtraLength = view.getUint16(localOffset + 28, true);
      const dataStart = localOffset + 30 + localNameLength + localExtraLength;
      const dataEnd = dataStart + compressedSize;
      if (dataEnd > bytes.length || dataStart > dataEnd) throw new Error(`Ugoira ZIP: frame ${name} is truncated.`);
      const compressed = bytes.slice(dataStart, dataEnd);
      let frameBlob;
      if (method === 0) frameBlob = new Blob([compressed], { type: options.frameMimeType || 'image/jpeg' });
      else if (method === 8) frameBlob = await inflateRawBlob(compressed, options);
      else throw new Error(`Ugoira ZIP: compression method ${method} is not supported.`);
      entries.set(name, frameBlob);
      pos = nextPos;
    }
    return entries;
  }
  function pickWebmMimeType() {
    if (typeof MediaRecorder === 'undefined') return '';
    const candidates = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
    return candidates.find(type => MediaRecorder.isTypeSupported(type)) || '';
  }
  async function waitFrameDelay(ms, options) {
    let remaining = Math.max(1, Number(ms) || 1);
    while (remaining > 0) { throwIfCancelled(options); const step = Math.min(100, remaining); await new Promise(resolve => setTimeout(resolve, step)); remaining -= step; }
  }
  async function renderToWebM(media, zipBlob, options = {}) {
    if (!media || !Array.isArray(media.ugoiraFrames) || !media.ugoiraFrames.length) throw new Error('Ugoira metadata does not contain any frames.');
    if (typeof MediaRecorder === 'undefined') throw new Error('This browser does not support MediaRecorder.');
    throwIfCancelled(options);
    const entries = await parseUgoiraZip(zipBlob, { shouldCancel:options.shouldCancel, frameMimeType:media.ugoiraMimeType || 'image/jpeg' });
    const frames = media.ugoiraFrames.map(frame => {
      const file = String(frame?.file || ''), blob = entries.get(file);
      if (!blob) throw new Error(`Ugoira ZIP does not contain frame ${file}.`);
      return { blob, delay:Math.max(1, Number(frame?.delay) || 1) };
    });
    const firstBitmap = await createImageBitmap(frames[0].blob);
    const width = firstBitmap.width, height = firstBitmap.height;
    firstBitmap.close();
    if (!width || !height) throw new Error('Ugoira frame has invalid dimensions.');
    const canvas = document.createElement('canvas');
    canvas.width = width; canvas.height = height;
    const context = canvas.getContext('2d', { alpha:false });
    if (!context) throw new Error('Could not create a canvas for Ugoira.');
    const mime = pickWebmMimeType();
    if (!mime) throw new Error('This browser does not support WebM recording.');
    // Prefer explicit per-frame capture: a 60 FPS stream can miss very short
    // Pixiv frame delays when several frames are drawn between capture ticks.
    let stream = canvas.captureStream(0);
    let videoTrack = stream.getVideoTracks()[0];
    let manualFrameCapture = typeof videoTrack?.requestFrame === 'function';
    if (!manualFrameCapture) {
      stream.getTracks().forEach(track => track.stop());
      stream = canvas.captureStream(60);
      videoTrack = stream.getVideoTracks()[0];
    }
    let recorder;
    try { recorder = new MediaRecorder(stream, { mimeType:mime, videoBitsPerSecond:Math.min(16_000_000, Math.max(6_000_000, width * height * 4)) }); }
    catch (error) { stream.getTracks().forEach(track => track.stop()); throw error; }
    const chunks = [];
    const resultPromise = new Promise((resolve, reject) => {
      recorder.ondataavailable = event => { if (event.data?.size) chunks.push(event.data); };
      recorder.onerror = () => reject(recorder.error || new Error('MediaRecorder failed.'));
      recorder.onstop = () => chunks.length ? resolve(new Blob(chunks, { type:recorder.mimeType || mime })) : reject(new Error('MediaRecorder did not produce any frames.'));
    });
    let stopped = false;
    const stopRecorder = () => { if (stopped) return; stopped = true; try { if (recorder.state !== 'inactive') recorder.stop(); } catch {} };
    try {
      recorder.start(250);
      for (let i = 0; i < frames.length; i++) {
        throwIfCancelled(options);
        const bitmap = await createImageBitmap(frames[i].blob);
        try { context.drawImage(bitmap, 0, 0, width, height); } finally { bitmap.close(); }
        if (manualFrameCapture) videoTrack.requestFrame();
        await waitFrameDelay(frames[i].delay, options);
        if (typeof options.onProgress === 'function') await options.onProgress((i + 1) / frames.length);
      }
      stopRecorder();
      const result = await resultPromise;
      if (!result.size) throw new Error('The generated WebM is empty.');
      return result;
    } catch (error) {
      stopRecorder();
      try { await resultPromise; } catch {}
      throw error;
    } finally {
      try { stream.getTracks().forEach(track => track.stop()); } catch {}
      try { canvas.width = 1; canvas.height = 1; } catch {}
    }
  }
  globalThis.UDUgoira = Object.freeze({ parseUgoiraZip, renderToWebM });
})();

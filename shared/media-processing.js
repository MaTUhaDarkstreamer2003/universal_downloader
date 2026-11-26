(function (root) {
  'use strict';

  const DEFAULTS = Object.freeze({
    format: 'original',
    quality: 92,
    maxWidth: 0,
    maxHeight: 0,
    maxFileSizeMB: 0
  });

  function normalizeImageSettings(input = {}) {
    const format = ['original', 'jpg', 'png', 'webp'].includes(input.format)
      ? input.format
      : DEFAULTS.format;
    const qualityValue = Number(input.quality);
    const widthValue = Number(input.maxWidth);
    const heightValue = Number(input.maxHeight);
    const maxFileSizeValue = Number(input.maxFileSizeMB);
    return {
      format,
      quality: Number.isFinite(qualityValue) ? Math.min(100, Math.max(10, Math.round(qualityValue))) : DEFAULTS.quality,
      maxWidth: Number.isFinite(widthValue) ? Math.min(16384, Math.max(0, Math.round(widthValue))) : DEFAULTS.maxWidth,
      maxHeight: Number.isFinite(heightValue) ? Math.min(16384, Math.max(0, Math.round(heightValue))) : DEFAULTS.maxHeight,
      maxFileSizeMB: Number.isFinite(maxFileSizeValue) ? Math.min(1000, Math.max(0, Math.round(maxFileSizeValue * 10) / 10)) : DEFAULTS.maxFileSizeMB
    };
  }

  function calculateOutputDimensions(width, height, settings) {
    const normalized = normalizeImageSettings(settings);
    const sourceWidth = Math.max(1, Math.round(Number(width) || 1));
    const sourceHeight = Math.max(1, Math.round(Number(height) || 1));
    const widthScale = normalized.maxWidth > 0 ? normalized.maxWidth / sourceWidth : 1;
    const heightScale = normalized.maxHeight > 0 ? normalized.maxHeight / sourceHeight : 1;
    const scale = Math.min(1, widthScale, heightScale);
    return {
      width: Math.max(1, Math.round(sourceWidth * scale)),
      height: Math.max(1, Math.round(sourceHeight * scale))
    };
  }

  function canKeepOriginalBlob(blob, settings) {
    const normalized = normalizeImageSettings(settings);
    if (normalized.maxWidth > 0 || normalized.maxHeight > 0) return false;
    if (normalized.maxFileSizeMB > 0 && normalized.format !== 'png' && blob?.size > normalized.maxFileSizeMB * 1024 * 1024) return false;
    const mimeByFormat = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };
    if (blob?.type !== mimeByFormat[normalized.format]) return false;
    return normalized.format === 'png' || normalized.quality === 100;
  }

  async function encodeWithinTargetSize(encodeAtQuality, initialQuality, targetBytes) {
    const first = await encodeAtQuality(initialQuality);
    if (!targetBytes || first.size <= targetBytes || initialQuality <= 10) return first;

    let low = 10;
    let high = initialQuality - 1;
    let bestUnderLimit = null;
    for (let attempt = 0; low <= high && attempt < 8; attempt++) {
      const quality = Math.floor((low + high) / 2);
      const candidate = await encodeAtQuality(quality);
      if (candidate.size <= targetBytes) {
        bestUnderLimit = candidate;
        low = quality + 1;
      } else {
        high = quality - 1;
      }
    }

    if (bestUnderLimit) return bestUnderLimit;
    return await encodeAtQuality(10);
  }

  async function convertImageBlob(blob, inputSettings, options = {}) {
    const settings = normalizeImageSettings(inputSettings);
    if (settings.format === 'original' || canKeepOriginalBlob(blob, settings)) return blob;

    const checkCancelled = () => {
      if (options.shouldCancel?.()) {
        const error = new Error('Image processing was cancelled.');
        error.name = 'PBD_CANCELLED';
        throw error;
      }
    };

    checkCancelled();
    const bitmap = await createImageBitmap(blob);
    try {
      checkCancelled();
      const dimensions = calculateOutputDimensions(bitmap.width, bitmap.height, settings);
      const canvas = document.createElement('canvas');
      canvas.width = dimensions.width;
      canvas.height = dimensions.height;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Could not create a canvas for image conversion.');

      if (settings.format === 'jpg') {
        context.fillStyle = '#fff';
        context.fillRect(0, 0, canvas.width, canvas.height);
      }
      context.imageSmoothingEnabled = true;
      context.imageSmoothingQuality = 'high';
      context.drawImage(bitmap, 0, 0, dimensions.width, dimensions.height);

      const mime = settings.format === 'jpg' ? 'image/jpeg' : `image/${settings.format}`;
      const encodeAtQuality = (qualityValue) => new Promise((resolve, reject) => {
        try { checkCancelled(); } catch (error) { reject(error); return; }
        const quality = settings.format === 'png' ? undefined : qualityValue / 100;
        canvas.toBlob((result) => {
          if (!result || !result.size) {
            reject(new Error(`The browser could not create ${settings.format.toUpperCase()}.`));
          } else if (result.type !== mime) {
            reject(new Error(`The browser does not support ${settings.format.toUpperCase()} encoding.`));
          } else {
            resolve(result);
          }
        }, mime, quality);
      });
      const targetBytes = ['jpg', 'webp'].includes(settings.format) && settings.maxFileSizeMB > 0
        ? settings.maxFileSizeMB * 1024 * 1024
        : 0;
      const converted = targetBytes
        ? await encodeWithinTargetSize(encodeAtQuality, settings.quality, targetBytes)
        : await encodeAtQuality(settings.quality);
      checkCancelled();
      return converted;
    } finally {
      bitmap.close();
    }
  }

  root.UDMediaProcessing = Object.freeze({
    DEFAULTS,
    normalizeImageSettings,
    calculateOutputDimensions,
    canKeepOriginalBlob,
    encodeWithinTargetSize,
    convertImageBlob
  });
})(globalThis);

import type { SyntheticEvent } from 'react';

/**
 * Image compression (iOS-Safari-safe ObjectURL decoding + Canvas JPEG)
 * & Google Drive direct-display URL normalization helpers.
 */

function loadImageFromFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const canUseObjectUrl = typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function';

    const loadViaDataUrl = () => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('無法讀取圖片檔案'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('圖片格式無法解析'));
        img.onload = () => resolve(img);
        img.src = String(reader.result);
      };
      reader.readAsDataURL(file);
    };

    if (!canUseObjectUrl) {
      loadViaDataUrl();
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      // Fallback to FileReader in case of restricted blob handling
      loadViaDataUrl();
    };
    img.src = objectUrl;
  });
}

/**
 * Compress daily log photo before uploading to Google Apps Script / Drive:
 * - Proportional resize: max long side = 1080px
 * - JPEG output quality = 0.78 (adaptively stepped down to stay <= ~300KB / 400k Base64 chars)
 */
export async function compressImageToBase64(
  file: File,
  maxDimension = 1080,
  quality = 0.78
): Promise<string> {
  const img = await loadImageFromFile(file);

  let width = img.naturalWidth || img.width;
  let height = img.naturalHeight || img.height;

  if (width > maxDimension || height > maxDimension) {
    if (width >= height) {
      height = Math.max(1, Math.round((height * maxDimension) / width));
      width = maxDimension;
    } else {
      width = Math.max(1, Math.round((width * maxDimension) / height));
      height = maxDimension;
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('瀏覽器不支援圖片壓縮');
  }

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, width, height);

  // Target <= ~300KB binary (~400,000 Base64 chars) so GAS POST never hits payload limits or iPhone Load failed
  const MAX_BASE64_CHARS = 400_000;
  let dataUrl = canvas.toDataURL('image/jpeg', quality);

  if (dataUrl.length > MAX_BASE64_CHARS) {
    const fallbackQualities = [0.7, 0.62, 0.54];
    for (const q of fallbackQualities) {
      if (q >= quality) continue;
      dataUrl = canvas.toDataURL('image/jpeg', q);
      if (dataUrl.length <= MAX_BASE64_CHARS) break;
    }
  }

  if (dataUrl.length > MAX_BASE64_CHARS) {
    const scale = 0.8;
    const smallCanvas = document.createElement('canvas');
    smallCanvas.width = Math.max(1, Math.round(width * scale));
    smallCanvas.height = Math.max(1, Math.round(height * scale));
    const smallCtx = smallCanvas.getContext('2d');
    if (smallCtx) {
      smallCtx.fillStyle = '#FFFFFF';
      smallCtx.fillRect(0, 0, smallCanvas.width, smallCanvas.height);
      smallCtx.imageSmoothingEnabled = true;
      smallCtx.imageSmoothingQuality = 'high';
      smallCtx.drawImage(canvas, 0, 0, smallCanvas.width, smallCanvas.height);
      dataUrl = smallCanvas.toDataURL('image/jpeg', 0.6);
    }
  }

  return dataUrl;
}

/**
 * Center-crop & compress baby avatar to a compact 160x160 JPEG Base64 Data URL:
 * - Default quality = 0.75
 * - Strictly capped under 15,000 characters so it stores safely in Google Sheets NordicBabyState
 */
export async function compressAvatarToSquareBase64(
  file: File,
  size = 160,
  quality = 0.75
): Promise<string> {
  const img = await loadImageFromFile(file);

  const srcWidth = img.naturalWidth || img.width;
  const srcHeight = img.naturalHeight || img.height;
  const minSide = Math.min(srcWidth, srcHeight);
  const sx = Math.round((srcWidth - minSide) / 2);
  const sy = Math.round((srcHeight - minSide) / 2);

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('瀏覽器不支援圖片裁切');
  }

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, size, size);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);

  const MAX_AVATAR_CHARS = 14_800;
  let dataUrl = canvas.toDataURL('image/jpeg', quality);
  const stepDownQualities = [0.65, 0.55, 0.45, 0.38];
  for (const q of stepDownQualities) {
    if (dataUrl.length <= MAX_AVATAR_CHARS) break;
    if (q >= quality) continue;
    dataUrl = canvas.toDataURL('image/jpeg', q);
  }

  return dataUrl;
}

/**
 * Extract a Google Drive file ID from any common Drive URL format or a bare Drive file ID string.
 */
export function extractGoogleDriveFileId(raw?: string | null): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.startsWith('data:') || trimmed.startsWith('blob:')) {
    return null;
  }

  // https://drive.google.com/file/d/{FILE_ID}/view?...
  // https://lh3.googleusercontent.com/d/{FILE_ID}...
  const pathMatch = trimmed.match(
    /(?:drive\.google\.com\/(?:file\/)?d\/|lh3\.googleusercontent\.com\/d\/)([a-zA-Z0-9_-]{15,})/i
  );
  if (pathMatch?.[1]) {
    return pathMatch[1];
  }

  // https://drive.google.com/open?id={FILE_ID}
  // https://drive.google.com/uc?export=view&id={FILE_ID}
  // https://drive.google.com/thumbnail?id={FILE_ID}&sz=w1000
  if (/drive\.google\.com/i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      const idParam = parsed.searchParams.get('id');
      if (idParam && /^[a-zA-Z0-9_-]{15,}$/.test(idParam)) {
        return idParam;
      }
    } catch {
      const qsMatch = trimmed.match(/[?&]id=([a-zA-Z0-9_-]{15,})/);
      if (qsMatch?.[1]) return qsMatch[1];
    }
  }

  // Bare Google Drive file ID (e.g., "1AbCDefGhIjKlMnOpQrStUvWxYz012345")
  if (!trimmed.includes('/') && !trimmed.includes(':') && /^[a-zA-Z0-9_-]{20,64}$/.test(trimmed)) {
    return trimmed;
  }

  return null;
}

/**
 * Convert a raw photo/avatar string (Base64 Data URL, Google Drive share URL, or Drive file ID)
 * into a direct <img>-loadable URL that bypasses iOS Safari 3rd-party cookie blocking.
 */
export function resolveImageUrl(raw?: string | null): string | undefined {
  if (!raw || typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;

  if (trimmed.startsWith('data:image/') || trimmed.startsWith('blob:')) {
    return trimmed;
  }

  const driveId = extractGoogleDriveFileId(trimmed);
  if (driveId) {
    return `https://lh3.googleusercontent.com/d/${driveId}`;
  }

  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }

  return undefined;
}

/**
 * Alternate Google Drive thumbnail URL used as automatic <img> onError fallback
 * in case lh3.googleusercontent.com is temporarily throttled or unavailable.
 */
export function getDriveFallbackImageUrl(raw?: string | null, width = 1000): string | undefined {
  const driveId = extractGoogleDriveFileId(raw);
  if (!driveId) return undefined;
  return `https://drive.google.com/thumbnail?id=${driveId}&sz=w${width}`;
}

/**
 * Attach to <img onError={handleDriveImageError} /> for seamless cross-device Drive photo fallback.
 */
export function handleDriveImageError(e: SyntheticEvent<HTMLImageElement>): void {
  const img = e.currentTarget;
  if (img.dataset.driveFallbackTried === '1') return;
  const fallback = getDriveFallbackImageUrl(img.src, 1000);
  if (fallback && fallback !== img.src) {
    img.dataset.driveFallbackTried = '1';
    img.src = fallback;
  }
}

/**
 * Resolve the best displayable image URL for a DailyLogItem (local Base64 preview or Cloud Drive URL).
 */
export function resolveLogPhotoUrl(item?: {
  photoDataUrl?: string;
  photoDriveUrl?: string;
} | null): string | undefined {
  if (!item) return undefined;
  return resolveImageUrl(item.photoDataUrl) || resolveImageUrl(item.photoDriveUrl);
}

// Image fragments: read the photo's date and position, then shrink it on the
// phone before saving (ADR-0003: keep photos small).
import { readExif, NO_EXIF } from './exif.js';

/** Longest side of a saved image, in pixels. */
export const MAX_IMAGE_SIDE = 1600;
/** JPEG quality of a saved image (0 to 1). */
export const JPEG_QUALITY = 0.85;

/**
 * Reads what the photo knows about itself (see exif.js `readExif`). Never throws.
 * @returns {Promise<{time: string|null, clockTime: string|null, tzOffsetMinutes: number|null, lat: number|null, lng: number|null}>}
 */
export async function readPhotoInfo(file) {
  try {
    return readExif(await file.slice(0, 256 * 1024).arrayBuffer());
  } catch {
    return { ...NO_EXIF };
  }
}

/**
 * Shrinks an image so its long side is at most MAX_IMAGE_SIDE and saves it as
 * JPEG. The browser turns the photo the right way up when it draws it.
 * Throws if the image cannot be opened.
 * @returns {Promise<{blob: Blob, width: number, height: number}>}
 */
export async function shrinkImage(file) {
  const img = await loadImage(file);
  const scale = Math.min(1, MAX_IMAGE_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
  const width = Math.max(1, Math.round(img.naturalWidth * scale));
  const height = Math.max(1, Math.round(img.naturalHeight * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff'; // transparent PNGs get white, not black
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', JPEG_QUALITY));
  if (!blob) throw new Error('The image could not be shrunk.');
  // Copy into a plain Blob: older iOS Safari cannot store some Blobs in IndexedDB.
  return { blob: new Blob([await blob.arrayBuffer()], { type: 'image/jpeg' }), width, height };
}

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('The image could not be opened.')); };
    img.src = url;
  });
}

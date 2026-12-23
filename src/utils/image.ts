import { VALIDATION_LIMITS } from './validation';

export interface CompressedLogo {
  dataUrl: string;
  /** Encoded data URL length in characters (what Firestore stores). */
  chars: number;
  /** Decoded image bytes. */
  bytes: number;
  width: number;
  height: number;
  mimeType: string;
}

/**
 * Logo uploads are compressed in the browser and stored as a data URL on the
 * merchant's Firestore document. No object storage (and no paid Firebase plan)
 * is involved.
 *
 * Target: longest edge 512px, WebP quality 0.8. If the result would still be
 * too big for the document budget, the image is retried at smaller sizes.
 */
const MAX_EDGE = 512;
const QUALITY = 0.8;
const FALLBACK_STEPS: Array<{ edge: number; quality: number }> = [
  { edge: 512, quality: 0.8 },
  { edge: 384, quality: 0.78 },
  { edge: 256, quality: 0.72 },
  { edge: 192, quality: 0.65 },
];

/**
 * Cover images sit behind the whole public page, so they are kept much larger
 * than a logo: longest edge 1280px, then progressively smaller and lighter
 * until the encoded string fits its share of the document budget.
 */
const COVER_TARGET_EDGE = 1280;
const COVER_FALLBACK_STEPS: Array<{ edge: number; quality: number }> = [
  { edge: COVER_TARGET_EDGE, quality: 0.8 },
  { edge: COVER_TARGET_EDGE, quality: 0.7 },
  { edge: 1024, quality: 0.72 },
  { edge: 960, quality: 0.68 },
  { edge: 800, quality: 0.64 },
  { edge: 640, quality: 0.6 },
];

export function dataUrlByteLength(dataUrl: string): number {
  const comma = dataUrl.indexOf(',');
  if (comma === -1) return dataUrl.length;
  const base64 = dataUrl.slice(comma + 1);
  const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0;
  return Math.max(0, Math.floor((base64.length * 3) / 4) - padding);
}

function looksLikeHeic(file: File): boolean {
  const type = (file.type || '').toLowerCase();
  const name = (file.name || '').toLowerCase();
  return type.includes('heic') || type.includes('heif') || /\.(heic|heif)$/.test(name);
}

/**
 * Last resort for iPhone photos: no browser here can decode HEIC, so the file
 * is converted to JPEG first. The decoder is a dynamic import, so the landing
 * page and public profiles never download it.
 */
async function convertHeicToJpeg(file: File): Promise<File | null> {
  try {
    const mod = (await import('heic2any')) as unknown as { default?: unknown };
    const heic2any = (typeof mod.default === 'function' ? mod.default : mod) as (options: {
      blob: Blob;
      toType?: string;
      quality?: number;
    }) => Promise<Blob | Blob[]>;
    const converted = await heic2any({ blob: file, toType: 'image/jpeg', quality: 0.92 });
    const blob = Array.isArray(converted) ? converted[0] : converted;
    if (!blob || typeof blob.size !== 'number' || blob.size === 0) return null;
    const base = file.name.replace(/\.(heic|heif)$/i, '') || 'logo';
    return new File([blob], `${base}.jpg`, { type: 'image/jpeg' });
  } catch {
    return null;
  }
}

async function loadImage(file: File): Promise<{ source: CanvasImageSource; width: number; height: number }> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file);
      return { source: bitmap, width: bitmap.width, height: bitmap.height };
    } catch {
      // Fall through to the <img> path (older Safari, exotic formats).
    }
  }

  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error('INVALID_LOGO_FILE'));
      element.src = url;
    });
    return { source: img, width: img.naturalWidth, height: img.naturalHeight };
  } finally {
    URL.revokeObjectURL(url);
  }
}

function drawToDataUrl(
  source: CanvasImageSource,
  width: number,
  height: number,
  edge: number,
  quality: number,
  mimeType: string,
  matte: boolean
): { dataUrl: string; width: number; height: number } {
  const scale = Math.min(1, edge / Math.max(width, height));
  const targetWidth = Math.max(1, Math.round(width * scale));
  const targetHeight = Math.max(1, Math.round(height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('CANVAS_UNAVAILABLE');

  if (matte) {
    // JPEG has no alpha channel: paint white so transparent logos stay clean.
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, targetWidth, targetHeight);
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, 0, 0, targetWidth, targetHeight);

  return { dataUrl: canvas.toDataURL(mimeType, quality), width: targetWidth, height: targetHeight };
}

/**
 * Compress a picked image file into an inline data URL that fits `maxChars`.
 * Throws Error('INVALID_LOGO_TYPE' | 'INVALID_LOGO_SIZE' | 'INVALID_LOGO_FILE' | 'LOGO_TOO_LARGE').
 */
async function compressImageFile(
  file: File,
  steps: Array<{ edge: number; quality: number }>,
  maxChars: number
): Promise<CompressedLogo> {
  // No allow-list of formats: anything the browser can decode is fine, and the
  // decode step below is the real gate. iPhone photos arrive as HEIC/HEIF (often
  // with an empty or vendor type), which an allow-list rejected before we ever
  // tried to read them. Only a clearly non-image file is refused here.
  if (file.type && !file.type.startsWith('image/')) {
    throw new Error('INVALID_LOGO_TYPE');
  }
  if (file.size > VALIDATION_LIMITS.LOGO_UPLOAD_MAX_BYTES) {
    throw new Error('INVALID_LOGO_SIZE');
  }
  if (file.size === 0) {
    throw new Error('INVALID_LOGO_FILE');
  }

  let image: { source: CanvasImageSource; width: number; height: number };
  try {
    image = await loadImage(file);
  } catch (error) {
    // Only HEIC/HEIF (or a file with no type at all) gets the decoder; a plain
    // corrupt JPG should fail fast rather than pay for a 700 KB download.
    if (!looksLikeHeic(file) && file.type) throw error;
    const converted = await convertHeicToJpeg(file);
    if (!converted) throw error;
    image = await loadImage(converted);
  }
  if (!image.width || !image.height) {
    throw new Error('INVALID_LOGO_FILE');
  }

  let best: CompressedLogo | null = null;
  for (const step of steps) {
    // Prefer WebP (keeps transparency and compresses best); fall back to JPEG.
    let rendered = drawToDataUrl(image.source, image.width, image.height, step.edge, step.quality, 'image/webp', false);
    let mimeType = 'image/webp';
    if (!rendered.dataUrl.startsWith('data:image/webp')) {
      rendered = drawToDataUrl(image.source, image.width, image.height, step.edge, step.quality, 'image/jpeg', true);
      mimeType = 'image/jpeg';
    }

    const candidate: CompressedLogo = {
      dataUrl: rendered.dataUrl,
      chars: rendered.dataUrl.length,
      bytes: dataUrlByteLength(rendered.dataUrl),
      width: rendered.width,
      height: rendered.height,
      mimeType,
    };

    if (!best || candidate.chars < best.chars) best = candidate;
    if (candidate.chars <= maxChars) {
      return candidate;
    }
  }

  if (!best) throw new Error('INVALID_LOGO_FILE');
  throw new Error('LOGO_TOO_LARGE');
}

/** Compress a picked image into the inline logo stored on the profile. */
export async function compressLogoFile(file: File): Promise<CompressedLogo> {
  return compressImageFile(file, FALLBACK_STEPS, VALIDATION_LIMITS.LOGO_DATA_URL_MAX_CHARS);
}

/**
 * Compress a picked image into the page cover. `maxChars` is the room left on
 * the profile document after the logo, so both images always fit together.
 */
export async function compressCoverFile(file: File, maxChars: number): Promise<CompressedLogo> {
  const budget = Math.min(
    VALIDATION_LIMITS.COVER_DATA_URL_MAX_CHARS,
    Math.max(120_000, maxChars)
  );
  return compressImageFile(file, COVER_FALLBACK_STEPS, budget);
}

/**
 * Guard used before writing a profile document: Firestore rejects documents
 * over 1 MiB, so the client checks the total before it writes.
 */
export function assertProfileDocumentFits(payload: Record<string, unknown>): void {
  const bytes = new TextEncoder().encode(JSON.stringify(payload)).length;
  if (bytes > VALIDATION_LIMITS.FIRESTORE_DOC_MAX_BYTES) {
    throw new Error('PROFILE_DOC_TOO_LARGE');
  }
}

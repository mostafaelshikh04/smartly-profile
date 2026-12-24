import type { PlatformId } from '../types/models';

export const BOOTSTRAPPED_ADMIN_EMAIL = 'moustfamahmoud04@gmail.com';

export const VALIDATION_LIMITS = {
  ID_MAX: 128,
  EMAIL_MIN: 5,
  EMAIL_MAX: 254,
  SLUG_MIN: 3,
  SLUG_MAX: 32,
  BUSINESS_NAME_MIN: 1,
  BUSINESS_NAME_MAX: 80,
  DESCRIPTION_MAX: 500,
  /** Stored logo value: an https URL or a compressed data URL (see utils/image.ts). */
  LOGO_URL_MAX: 800_000,
  /** Legacy remote logo URLs stay short; anything longer must be a data URL. */
  LOGO_REMOTE_URL_MAX: 1000,
  /** Raw file picked in the browser, before compression. iPhone photos are often 5-15 MB. */
  LOGO_UPLOAD_MAX_BYTES: 25 * 1024 * 1024,
  /** Budget for the encoded data URL (~525 KB of image bytes). */
  LOGO_DATA_URL_MAX_CHARS: 700_000,
  /** Stored cover value: an inline compressed data URL (see utils/image.ts). */
  COVER_URL_MAX: 800_000,
  /** Budget for the cover data URL (~420 KB of image bytes). */
  COVER_DATA_URL_MAX_CHARS: 560_000,
  /**
   * Logo and cover live on the same profile document, and Firestore caps a
   * document at 1 MiB. This keeps both inline images comfortably inside it.
   */
  PROFILE_IMAGES_MAX_CHARS: 900_000,
  /** Firestore hard limit for one document. */
  FIRESTORE_DOC_MAX_BYTES: 1_048_576,
  LINK_TITLE_MIN: 1,
  LINK_TITLE_MAX: 80,
  LINK_URL_MIN: 1,
  LINK_URL_MAX: 1000,
  DISPLAY_ORDER_MAX: 500,
  MAX_LINKS_PER_PROFILE: 50,
} as const;

export const ALLOWED_LOGO_MIME_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const;

export const SLUG_REGEX = /^[a-z0-9][a-z0-9\-_]{1,30}[a-z0-9]$/;
export const EMAIL_REGEX = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
export const SAFE_LINK_URL_REGEX = /^(https?:\/\/|tel:|mailto:)\S+$/i;
/** First http(s) URL inside pasted text, e.g. InstaPay's whole share block. */
export const URL_IN_TEXT_REGEX = /https?:\/\/[^\s<>"']+/i;
/** Punctuation that clings to a URL copied out of a sentence. */
const TRAILING_URL_PUNCTUATION = /[)\],.;:!?'"»،]+$/;
export const SAFE_HTTPS_URL_REGEX = /^https:\/\/.+/i;
/** Inline, canvas-compressed logos stored on the profile document. */
export const DATA_IMAGE_REGEX = /^data:image\/(png|jpeg|jpg|webp);base64,[a-z0-9+/=]+$/i;

export const RESERVED_SLUGS = new Set([
  'login',
  'admin',
  'dashboard',
  'api',
  'settings',
  'reset',
  'logout',
  'signup',
  'register',
  'about',
  'contact',
  'support',
  'terms',
  'privacy',
  'assets',
  'src',
  'demo',
]);

export function normalizeSlug(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9\-_]/g, '')
    .slice(0, VALIDATION_LIMITS.SLUG_MAX);
}

export function isValidSlug(slug: string): boolean {
  if (!slug || slug.length < VALIDATION_LIMITS.SLUG_MIN || slug.length > VALIDATION_LIMITS.SLUG_MAX) {
    return false;
  }
  if (RESERVED_SLUGS.has(slug)) {
    return false;
  }
  return SLUG_REGEX.test(slug);
}

export function isValidEmail(email: string): boolean {
  const trimmed = email.trim();
  return (
    trimmed.length >= VALIDATION_LIMITS.EMAIL_MIN &&
    trimmed.length <= VALIDATION_LIMITS.EMAIL_MAX &&
    EMAIL_REGEX.test(trimmed)
  );
}

export function isSafeHref(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed || trimmed.length > VALIDATION_LIMITS.LINK_URL_MAX) {
    return false;
  }
  return SAFE_LINK_URL_REGEX.test(trimmed);
}

export function isDataImageUrl(url: string): boolean {
  const trimmed = url.trim();
  return trimmed !== '' && DATA_IMAGE_REGEX.test(trimmed);
}

/**
 * A logo may be empty, a remote https URL, or an inline data URL produced by
 * utils/image.ts. No other scheme is ever rendered.
 */
export function isSafeImageUrl(url: string): boolean {
  const trimmed = url.trim();
  if (trimmed === '') return true;
  if (trimmed.length > VALIDATION_LIMITS.LOGO_URL_MAX) return false;
  if (isDataImageUrl(trimmed)) {
    return trimmed.length <= VALIDATION_LIMITS.LOGO_DATA_URL_MAX_CHARS;
  }
  if (trimmed.length > VALIDATION_LIMITS.LOGO_REMOTE_URL_MAX) return false;
  return SAFE_HTTPS_URL_REGEX.test(trimmed);
}

/**
 * The cover is always an image the merchant uploaded, so only the inline
 * data URL form is accepted (no remote URLs).
 */
export function isSafeCoverUrl(url: string): boolean {
  const trimmed = url.trim();
  if (trimmed === '') return true;
  if (trimmed.length > VALIDATION_LIMITS.COVER_DATA_URL_MAX_CHARS) return false;
  return isDataImageUrl(trimmed);
}

/**
 * Pulls the usable link out of whatever was pasted. InstaPay and similar apps
 * copy a whole share block (URL plus "Click the link..." plus "Powered by"),
 * and only the first URL in it is the link.
 */
export function extractLinkValue(rawValue: string): string {
  const normalized = rawValue.replace(/[\u00A0\u200B-\u200D\uFEFF]/g, ' ').trim();
  if (!normalized) return '';
  const urlMatch = normalized.match(URL_IN_TEXT_REGEX);
  if (urlMatch) return urlMatch[0].replace(TRAILING_URL_PUNCTUATION, '');
  // Without a URL only a lone token can still be a handle, number or address.
  return /\s/.test(normalized) ? '' : normalized.replace(TRAILING_URL_PUNCTUATION, '');
}

export function formatPlatformUrl(platform: PlatformId, rawValue: string): string {
  const raw = rawValue.replace(/[\u00A0\u200B-\u200D\uFEFF]/g, ' ').trim();
  if (!raw) return '';

  // Block dangerous schemes immediately
  if (/^(javascript|data|vbscript|file):/i.test(raw)) {
    return '';
  }

  const value = extractLinkValue(raw);

  switch (platform) {
    case 'whatsapp': {
      if (/^https?:\/\//i.test(value)) return value;
      const digits = (value || raw).replace(/[^\d]/g, '');
      return digits ? `https://wa.me/${digits}` : '';
    }
    case 'phone': {
      if (/^tel:/i.test(raw)) return raw;
      const cleaned = (value || raw).replace(/[^\d+]/g, '');
      return cleaned ? `tel:${cleaned}` : '';
    }
    case 'email': {
      if (/^mailto:/i.test(raw)) return raw;
      const candidate = (value || raw).trim();
      return EMAIL_REGEX.test(candidate) ? `mailto:${candidate}` : '';
    }
    case 'instagram': {
      if (/^https?:\/\//i.test(value)) return value;
      const handle = value.replace(/^@/, '');
      return handle ? `https://instagram.com/${handle}` : '';
    }
    case 'tiktok': {
      if (/^https?:\/\//i.test(value)) return value;
      const handle = value.replace(/^@/, '');
      return handle ? `https://tiktok.com/@${handle}` : '';
    }
    case 'x': {
      if (/^https?:\/\//i.test(value)) return value;
      const handle = value.replace(/^@/, '');
      return handle ? `https://x.com/${handle}` : '';
    }
    case 'snapchat': {
      if (/^https?:\/\//i.test(value)) return value;
      const handle = value.replace(/^@/, '');
      return handle ? `https://snapchat.com/add/${handle}` : '';
    }
    case 'telegram': {
      if (/^https?:\/\//i.test(value)) return value;
      const handle = value.replace(/^@/, '');
      return handle ? `https://t.me/${handle}` : '';
    }
    case 'vodafone_cash': {
      if (/^https?:\/\//i.test(value)) return value;
      const digits = value.replace(/[^\d+]/g, '');
      return digits ? `tel:${digits}` : '';
    }
    case 'instapay': {
      if (/^https?:\/\//i.test(value)) return value;
      // A share block can carry the address even when its URL was not copied.
      const addressInText = raw.match(/[a-zA-Z0-9._-]+@instapay\b/i)?.[0] ?? '';
      const candidate = (addressInText || value).replace(/^@/, '');
      if (!candidate) return '';
      if (/^ipn\.eg\//i.test(candidate)) return `https://${candidate}`;
      if (/^[a-zA-Z0-9._-]+@instapay$/i.test(candidate) || /^[a-zA-Z0-9._-]+$/.test(candidate)) {
        return `https://ipn.eg/S/${candidate}/instapay`;
      }
      return '';
    }
    default: {
      if (/^https?:\/\//i.test(value)) return value;
      if (/^[a-zA-Z0-9-]+(\.[a-zA-Z0-9-]+)+/.test(value)) {
        return `https://${value}`;
      }
      return '';
    }
  }
}

export function validateProfileInput(input: {
  businessName: string;
  description: string;
  logoUrl: string;
  coverUrl?: string;
}): {
  valid: boolean;
  errors: Partial<Record<'businessName' | 'description' | 'logoUrl' | 'coverUrl', string>>;
} {
  const errors: Partial<Record<'businessName' | 'description' | 'logoUrl' | 'coverUrl', string>> = {};
  const name = input.businessName.trim();
  if (name.length < VALIDATION_LIMITS.BUSINESS_NAME_MIN || name.length > VALIDATION_LIMITS.BUSINESS_NAME_MAX) {
    errors.businessName = 'Business name must be between 1 and 80 characters.';
  }
  if (input.description.length > VALIDATION_LIMITS.DESCRIPTION_MAX) {
    errors.description = 'Description must be 500 characters or fewer.';
  }
  if (!isSafeImageUrl(input.logoUrl)) {
    errors.logoUrl = 'Logo must be a compressed image under 500 KB. Please upload it again.';
  }
  if (input.coverUrl !== undefined && !isSafeCoverUrl(input.coverUrl)) {
    errors.coverUrl = 'Cover must be a compressed image under 400 KB. Please upload it again.';
  }
  if (
    input.coverUrl !== undefined &&
    input.logoUrl.trim().length + input.coverUrl.trim().length >
      VALIDATION_LIMITS.PROFILE_IMAGES_MAX_CHARS
  ) {
    errors.coverUrl = 'Logo and cover together are too large. Try a simpler cover image.';
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

/** Why a link field was rejected: nothing usable, or a pasted block of text. */
export type LinkUrlErrorCode = 'invalid' | 'pastedBlock';

export function validateLinkInput(input: {
  platform: PlatformId;
  title: string;
  rawUrl: string;
}): {
  valid: boolean;
  formattedUrl: string;
  errors: Partial<Record<'title' | 'url', string>>;
  urlError?: LinkUrlErrorCode;
} {
  const errors: Partial<Record<'title' | 'url', string>> = {};
  const title = input.title.trim();
  const formattedUrl = formatPlatformUrl(input.platform, input.rawUrl);
  let urlError: LinkUrlErrorCode | undefined;

  if (title.length < VALIDATION_LIMITS.LINK_TITLE_MIN || title.length > VALIDATION_LIMITS.LINK_TITLE_MAX) {
    errors.title = 'Link title must be between 1 and 80 characters.';
  }
  if (!formattedUrl || !isSafeHref(formattedUrl)) {
    errors.url = 'Please enter a valid link, phone number, email, or handle.';
    urlError = /\s/.test(input.rawUrl.trim()) ? 'pastedBlock' : 'invalid';
  }

  return {
    valid: Object.keys(errors).length === 0,
    formattedUrl,
    errors,
    urlError,
  };
}

export function moveItem<T>(items: T[], fromIndex: number, toIndex: number): T[] {
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= items.length ||
    toIndex >= items.length ||
    fromIndex === toIndex
  ) {
    return items.slice();
  }
  const next = items.slice();
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}

export function assignDisplayOrders<T extends { displayOrder: number }>(items: T[]): T[] {
  return items.map((item, idx) => ({
    ...item,
    displayOrder: idx,
  }));
}

/**
 * The app is deployed on whatever domain the host gives it, so every public
 * URL (QR code, share sheet, dashboard labels) is derived at runtime instead of
 * being pinned to a hardcoded domain.
 */
/**
 * The path the app is served from, without a trailing slash: "" at a domain
 * root, "/smartly-profile" on a GitHub Pages project site. Vite sets
 * import.meta.env.BASE_URL at build time; plain Node (tests) has no env.
 */
export function getBasePath(): string {
  const env = (import.meta as { env?: { BASE_URL?: string } }).env;
  const base = typeof env?.BASE_URL === 'string' && env.BASE_URL ? env.BASE_URL : '/';
  return base.replace(/\/+$/, '');
}

export function getAppOrigin(): string {
  if (typeof window !== 'undefined' && window.location && window.location.origin) {
    return `${window.location.origin.replace(/\/+$/, '')}${getBasePath()}`;
  }
  return '';
}

export function getPublicHost(): string {
  if (typeof window !== 'undefined' && window.location && window.location.host) {
    return window.location.host;
  }
  return 'smartly.app';
}

export function buildPublicProfileUrl(username: string, origin?: string): string {
  const base = (origin ?? getAppOrigin()).replace(/\/+$/, '');
  const path = `/${username}`;
  return base ? `${base}${path}` : path;
}

export function getDisplayDomainUrl(username: string): string {
  return `${getPublicHost()}${getBasePath()}/${username}`;
}

export function getSafeLinkId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `lnk_${crypto.randomUUID().replace(/-/g, '').slice(0, 20)}`;
  }
  return `lnk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

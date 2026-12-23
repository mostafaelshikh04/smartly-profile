import type { LinkRecord, PlatformId } from '../types/models';
import { PLATFORM_MAP } from './platforms';

/**
 * Platforms whose value is short and useful enough to print under the name:
 * a phone number, an email address, a wallet number. Everything else (a long
 * URL) stays on one line as icon + name.
 */
const VALUE_PLATFORMS: PlatformId[] = ['phone', 'email', 'vodafone_cash'];

/**
 * Human-readable value for a link: the phone number, the email, or the URL
 * without the protocol and trailing slash.
 */
export function formatLinkValue(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) return '';

  if (/^tel:/i.test(trimmed)) {
    return trimmed.slice(4).replace(/^tel:/i, '');
  }
  if (/^mailto:/i.test(trimmed)) {
    return trimmed.slice(7).split('?')[0];
  }
  if (/^https?:\/\//i.test(trimmed)) {
    const withoutScheme = trimmed.replace(/^https?:\/\//i, '');
    const [hostAndPath] = withoutScheme.split(/[?#]/);
    const clean = hostAndPath.replace(/\/+$/, '');
    // wa.me/<number> reads better as the number itself.
    const wa = clean.match(/^wa\.me\/(\d+)$/i);
    if (wa) return `+${wa[1]}`;
    return clean.replace(/^www\./i, '');
  }
  return trimmed;
}

/**
 * Label for a link. Platform names are always English (product spec), so an
 * Arabic page still reads Instagram, YouTube, Google Reviews. Custom links keep
 * the merchant's own title.
 */
export function getLinkLabel(platform: PlatformId, storedTitle: string): string {
  const meta = PLATFORM_MAP[platform];
  if (meta && platform !== 'custom') {
    return meta.labelEn;
  }
  const title = storedTitle.trim();
  if (title) return title;
  return meta ? meta.labelEn : '';
}

export function shouldShowLinkValue(platform: PlatformId): boolean {
  return VALUE_PLATFORMS.includes(platform);
}

/**
 * One quick action per platform: two saved phone numbers collapse to a single
 * "Phone" pill instead of repeating the same action twice.
 */
export function dedupeByAction(links: LinkRecord[]): LinkRecord[] {
  const seen = new Set<PlatformId>();
  const unique: LinkRecord[] = [];
  for (const link of links) {
    if (seen.has(link.platform)) continue;
    seen.add(link.platform);
    unique.push(link);
  }
  return unique;
}

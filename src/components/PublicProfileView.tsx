import { useState } from 'react';
import { ArrowUpRight, Check, Share2 } from 'lucide-react';
import type { Language, LinkRecord, ProfileRecord } from '../types/models';
import { getTranslations } from '../utils/i18n';
import { PLATFORM_MAP } from '../utils/platforms';
import {
  dedupeByAction,
  formatLinkValue,
  getLinkLabel,
  shouldShowLinkValue,
} from '../utils/linkDisplay';
import {
  buildPublicProfileUrl,
  getDisplayDomainUrl,
  isSafeCoverUrl,
  isSafeHref,
  isSafeImageUrl,
} from '../utils/validation';
import { getPlatformTileColor } from './brandMarks';
import { PlatformIcon } from './PlatformIcon';
import { getBasePath } from '../utils/validation';

interface PublicProfileViewProps {
  profile: Pick<
    ProfileRecord,
    'username' | 'businessName' | 'description' | 'logoUrl' | 'coverUrl' | 'language'
  >;
  links: LinkRecord[];
  compactPreview?: boolean;
  displayLang?: Language;
  showShare?: boolean;
}

export function PublicProfileView({
  profile,
  links,
  compactPreview = false,
  displayLang,
  showShare = true,
}: PublicProfileViewProps) {
  const activeLang: Language = displayLang ?? profile.language ?? 'en';
  const dir = activeLang === 'ar' ? 'rtl' : 'ltr';
  const t = getTranslations(activeLang);
  const [copied, setCopied] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  const visibleLinks = links
    .filter((link) => link.isActive && isSafeHref(link.url))
    .slice()
    .sort((a, b) => a.displayOrder - b.displayOrder);

  // One pill per action type; any extra contact link still shows in the list.
  const allContactLinks = visibleLinks.filter(
    (l) => PLATFORM_MAP[l.platform]?.category === 'contact'
  );
  const contactLinks = dedupeByAction(allContactLinks);
  const pillIds = new Set(contactLinks.map((l) => l.id));
  const listLinks = visibleLinks.filter(
    (l) => PLATFORM_MAP[l.platform]?.category !== 'contact' || !pillIds.has(l.id)
  );

  const safeLogo = isSafeImageUrl(profile.logoUrl) && profile.logoUrl.trim() !== '' && !imgFailed;
  const coverValue = (profile.coverUrl ?? '').trim();
  const safeCover = isSafeCoverUrl(coverValue) && coverValue !== '';
  const trimmedName = (profile.businessName || profile.username || 'ST').trim();
  const hasArabic = /[\u0600-\u06FF]/.test(trimmedName);
  const initials = hasArabic
    ? trimmedName.charAt(0)
    : trimmedName
        .split(/\s+/)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase() ?? '')
        .join('');

  const handleShare = async () => {
    const shareUrl = buildPublicProfileUrl(profile.username, window.location.origin);
    try {
      if (navigator.share) {
        await navigator.share({
          title: profile.businessName,
          text: profile.description,
          url: shareUrl,
        });
        return;
      }
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // User dismissed the share sheet
    }
  };

  const card = (
    <div
      className={
        compactPreview
          ? 'w-full overflow-hidden bg-white'
          : 'w-full overflow-hidden rounded-[26px] bg-white shadow-[0_28px_70px_-28px_rgba(0,0,0,0.85)] ring-1 ring-white/10'
      }
    >
      {/* Brand banner */}
      <div className="relative overflow-hidden bg-[#0B0B0F] px-6 pt-5 pb-16">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 end-[-60px] h-48 w-48 rounded-full bg-[#00C2FF]/25 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-[#00C2FF]/70 to-transparent"
        />
        <div className="relative flex items-center justify-between gap-4">
          <span className="font-mono text-[11px] text-white/60 truncate" dir="ltr">
            {getDisplayDomainUrl(profile.username)}
          </span>
          {showShare && (
            <button
              type="button"
              onClick={handleShare}
              aria-label={t.publicProfile.shareBtn}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[34px] rounded-full border border-white/15 bg-white/5 hover:border-[#00C2FF]/60 hover:bg-white/10 text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copied ? (
                <Check className="w-3.5 h-3.5 text-[#00C2FF]" />
              ) : (
                <Share2 className="w-3.5 h-3.5" />
              )}
              <span>{copied ? t.publicProfile.copiedBtn : t.publicProfile.shareBtn}</span>
            </button>
          )}
        </div>
      </div>

      {/* Identity */}
      <div className="relative z-10 px-6 pb-6 -mt-11 text-center sm:px-8">
        <div className="mx-auto flex h-20 w-20 items-center justify-center overflow-hidden rounded-2xl bg-white p-1 shadow-[0_10px_30px_-12px_rgba(0,0,0,0.45)]">
          {safeLogo ? (
            <img
              src={profile.logoUrl}
              alt={profile.businessName}
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="h-full w-full rounded-xl object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center rounded-xl bg-[#0B0B0F] text-2xl font-bold tracking-tight text-[#00C2FF]">
              {initials || 'ST'}
            </div>
          )}
        </div>

        <h1 className="mt-4 text-xl font-bold tracking-tight text-[#0B0B0F] sm:text-2xl">
          {profile.businessName || profile.username}
        </h1>

        {profile.description.trim() !== '' && (
          <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-[#4A4A55] whitespace-pre-line">
            {profile.description}
          </p>
        )}

        {/* Quick contact actions */}
        {contactLinks.length > 0 && (
          <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
            {contactLinks.map((link) => {
              const meta = PLATFORM_MAP[link.platform];
              return (
                <a
                  key={link.id}
                  href={link.url}
                  target={link.url.startsWith('http') ? '_blank' : undefined}
                  rel={link.url.startsWith('http') ? 'noopener noreferrer' : undefined}
                  aria-label={getLinkLabel(link.platform, link.title)}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full border border-[#E3E5EA] bg-white px-4 py-2.5 text-sm font-medium text-[#0B0B0F] transition-all duration-150 hover:border-[#00C2FF] hover:bg-[#E6F8FF] active:scale-[0.98]"
                >
                  <PlatformIcon platform={link.platform} className="h-4 w-4" />
                  <span className="max-w-[150px] truncate">
                    {getLinkLabel(link.platform, link.title)}
                  </span>
                </a>
              );
            })}
          </div>
        )}

        {/* Social, business & custom links */}
        <div className="mt-6 space-y-2.5 text-start">
          {visibleLinks.length === 0 ? (
            <div className="rounded-2xl bg-[#F5F6F8] px-4 py-8 text-center">
              <p className="text-sm text-[#6B6B78]">{t.publicProfile.noLinks}</p>
            </div>
          ) : listLinks.length === 0 ? null : (
            listLinks.map((link) => {
              const platformLabel = getLinkLabel(link.platform, link.title);
              const formatted = formatLinkValue(link.url);
              // A second phone/email entry that lost the pill keeps its value as
              // the headline so the pill label is not repeated.
              const isExtraContact = !pillIds.has(link.id) && shouldShowLinkValue(link.platform);
              const showValue = shouldShowLinkValue(link.platform) && formatted !== '';
              const label = isExtraContact ? formatted : platformLabel;
              const value = isExtraContact ? platformLabel : showValue ? formatted : '';
              return (
                <a
                  key={link.id}
                  href={link.url}
                  target={link.url.startsWith('http') ? '_blank' : undefined}
                  rel={link.url.startsWith('http') ? 'noopener noreferrer' : undefined}
                  aria-label={value ? `${label} — ${value}` : label}
                  className="group flex w-full min-h-[60px] items-center gap-3.5 rounded-2xl border border-[#E3E5EA] bg-white px-4 py-3 transition-all duration-150 hover:border-[#00C2FF] hover:bg-[#F2FCFF] active:scale-[0.99]"
                >
                  <span
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                    style={{
                      backgroundColor: getPlatformTileColor(link.platform),
                      color: '#0B0B0F',
                    }}
                  >
                    <PlatformIcon platform={link.platform} className="h-[22px] w-[22px]" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-semibold text-[#0B0B0F]">
                      {label}
                    </span>
                    {value && (
                      <span
                        dir={/[\d.@]/.test(value) ? 'ltr' : dir}
                        style={{ textAlign: dir === 'rtl' ? 'right' : 'left' }}
                        className={`mt-0.5 block truncate text-[11.5px] leading-4 text-[#6B6B78] ${
                          /[\d.@]/.test(value) ? 'font-mono' : 'font-medium'
                        }`}
                      >
                        {value}
                      </span>
                    )}
                  </span>
                  <ArrowUpRight className="h-4 w-4 shrink-0 text-[#A0A4AD] transition-colors group-hover:text-[#007A9E] rtl:-scale-x-100" />
                </a>
              );
            })
          )}
        </div>

        {compactPreview && (
          <div className="mt-6 border-t border-[#EDEFF2] pt-4 text-center">
            <span className="text-xs font-medium text-[#9AA0AA]">{t.publicProfile.poweredBy}</span>
          </div>
        )}
      </div>
    </div>
  );

  if (compactPreview) {
    return (
      <div dir={dir} className={safeCover ? 'relative w-full overflow-hidden bg-[#0B0B0F] p-4' : 'w-full bg-white'}>
        {safeCover && (
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
            <div
              className="absolute inset-0 bg-cover bg-center"
              style={{
                backgroundImage: `url("${coverValue}")`,
                filter: 'blur(6px)',
                transform: 'scale(1.08)',
              }}
            />
            <div className="absolute inset-0 bg-[#0B0B0F]/65" />
          </div>
        )}
        <div className="relative">{card}</div>
      </div>
    );
  }

  return (
    <div dir={dir} className="brand-surface relative min-h-svh w-full text-white">
      {safeCover && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          {/* The merchant's own cover, softened and darkened so the white card
              and the white header/footer text keep their contrast. */}
          <div
            className="absolute inset-0 bg-cover bg-center"
            style={{
              backgroundImage: `url("${coverValue}")`,
              filter: 'blur(6px)',
              transform: 'scale(1.08)',
            }}
          />
          <div className="absolute inset-0 bg-[#0B0B0F]/65" />
        </div>
      )}
      {!safeCover && (
        <div aria-hidden="true" className="brand-grid pointer-events-none absolute inset-0" />
      )}
      <div className="relative mx-auto flex min-h-svh w-full max-w-[560px] flex-col px-4 py-5 sm:px-6 sm:py-6">
        <header className="flex items-center justify-between gap-4">
          <a href={`${getBasePath()}/`} dir="ltr" className="brand-dot text-sm font-bold tracking-tight text-white">
            Smartly
          </a>
          <span className="text-[11px] font-medium tracking-wide text-white/45">NFC · QR</span>
        </header>

        <main className="flex flex-1 items-center justify-center py-6">{card}</main>

        <footer className="flex flex-col items-center gap-2 text-center">
          <p className="text-[11px] leading-relaxed text-white/55">{t.publicProfile.scanHint}</p>
          <a href={`${getBasePath()}/`} className="text-[11px] font-semibold text-white/70 transition-colors hover:text-[#00C2FF]">
            {t.publicProfile.poweredBy}
          </a>
        </footer>
      </div>
    </div>
  );
}

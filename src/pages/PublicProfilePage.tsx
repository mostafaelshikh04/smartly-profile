import { useEffect, useState, type ReactNode } from 'react';
import { Link, useParams } from 'react-router-dom';
import { PublicProfileView } from '../components/PublicProfileView';
import { useLanguage } from '../contexts/LanguageContext';
import { getCachedPublicProfileByUsername, getPublicProfileByUsername } from '../firebase/services';
import type { LinkRecord, ProfileRecord } from '../types/models';
import { getDisplayDomainUrl } from '../utils/validation';

/**
 * Dark brand shell shared by the loading and empty states so a public profile
 * always fills the viewport instead of floating as a card in white space.
 */
function PublicShell({ children }: { children: ReactNode }) {
  return (
    <div className="brand-surface relative min-h-svh w-full text-white">
      <div aria-hidden="true" className="brand-grid pointer-events-none absolute inset-0" />
      <div className="relative mx-auto flex min-h-svh w-full max-w-[560px] flex-col px-4 py-6 sm:px-6 sm:py-10">
        <header className="flex items-center justify-between gap-4">
          <Link to="/" className="brand-dot text-sm font-bold tracking-tight text-white">
            Smartly
          </Link>
        </header>
        <main className="flex flex-1 items-center justify-center py-8 sm:py-10">{children}</main>
      </div>
    </div>
  );
}

/**
 * Last rendered copy of a public profile, kept per username so a repeat visit
 * paints before the Firebase SDK has even loaded. Refreshed from Firestore on
 * every visit.
 */
const PROFILE_CACHE_PREFIX = 'smartly_public_profile_v1:';

function readLocalProfile(username: string): { profile: ProfileRecord; links: LinkRecord[] } | null {
  try {
    const raw = window.localStorage.getItem(PROFILE_CACHE_PREFIX + username);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { profile?: ProfileRecord; links?: LinkRecord[] };
    if (!parsed?.profile?.businessName) return null;
    return { profile: parsed.profile, links: parsed.links ?? [] };
  } catch {
    return null;
  }
}

function writeLocalProfile(username: string, profile: ProfileRecord, links: LinkRecord[]): void {
  try {
    window.localStorage.setItem(PROFILE_CACHE_PREFIX + username, JSON.stringify({ profile, links }));
  } catch {
    // Storage full or blocked: the network copy still renders.
  }
}

export function PublicProfilePage() {
  const { username = '' } = useParams();
  const { t } = useLanguage();
  const initialCache = readLocalProfile(username);
  const [loading, setLoading] = useState(!initialCache);
  const [profile, setProfile] = useState<ProfileRecord | null>(initialCache?.profile ?? null);
  const [links, setLinks] = useState<LinkRecord[]>(initialCache?.links ?? []);
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      setError(false);

      // Start the network read straight away, and paint from the device cache
      // whenever it arrives first. A visitor never needs a session to read a
      // public profile.
      const network = getPublicProfileByUsername(username);
      void getCachedPublicProfileByUsername(username).then((cached) => {
        if (!active || !cached?.profile) return;
        setProfile(cached.profile);
        setLinks(cached.links);
        setLoading(false);
        document.title = `${cached.profile.businessName} — Smartly Tech`;
      });

      try {
        const result = await network;
        if (!active) return;
        setProfile(result.profile);
        setLinks(result.links);
        if (result.profile) {
          document.title = `${result.profile.businessName} — Smartly Tech`;
          writeLocalProfile(username, result.profile, result.links);
        }
      } catch {
        if (active) setError(true);
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [username]);

  if (loading) {
    return (
      <PublicShell>
        <div className="w-full animate-pulse overflow-hidden rounded-[26px] bg-white shadow-[0_28px_70px_-28px_rgba(0,0,0,0.85)]">
          <div className="h-32 bg-[#0B0B0F]" />
          <div className="flex flex-col items-center space-y-4 px-6 pb-6">
            <div className="-mt-11 h-20 w-20 rounded-2xl border-4 border-white bg-slate-200" />
            <div className="h-5 w-44 rounded bg-slate-200" />
            <div className="h-4 w-64 rounded bg-slate-100" />
            <div className="w-full space-y-2.5 pt-4">
              <div className="h-16 w-full rounded-2xl bg-slate-100" />
              <div className="h-16 w-full rounded-2xl bg-slate-100" />
              <div className="h-16 w-full rounded-2xl bg-slate-100" />
            </div>
          </div>
        </div>
      </PublicShell>
    );
  }

  if (error || !profile) {
    return (
      <PublicShell>
        <div className="w-full max-w-md rounded-3xl bg-white p-8 text-center shadow-[0_28px_70px_-28px_rgba(0,0,0,0.85)]">
          <p className="mb-3 font-mono text-xs text-[#9AA0AA]" dir="ltr">
            {getDisplayDomainUrl(username)}
          </p>
          <h1 className="text-xl font-bold text-[#0B0B0F]">{t.publicProfile.notFoundTitle}</h1>
          <p className="mt-2 text-sm leading-relaxed text-[#4A4A55]">{t.publicProfile.notFoundBody}</p>
          <Link
            to="/"
            className="mt-6 inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#0B0B0F] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#1C1C24]"
          >
            {t.publicProfile.backHome}
          </Link>
        </div>
      </PublicShell>
    );
  }

  if (profile.isPublished === false) {
    return (
      <PublicShell>
        <div className="w-full max-w-md rounded-3xl bg-white p-8 text-center shadow-[0_28px_70px_-28px_rgba(0,0,0,0.85)]">
          <p className="mb-3 font-mono text-xs text-[#9AA0AA]" dir="ltr">
            {getDisplayDomainUrl(profile.username)}
          </p>
          <h1 className="text-xl font-bold text-[#0B0B0F]">{t.publicProfile.unavailableTitle}</h1>
          <p className="mt-2 text-sm leading-relaxed text-[#4A4A55]">
            {t.publicProfile.unavailableBody}
          </p>
          <Link
            to="/"
            className="mt-6 inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#0B0B0F] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#1C1C24]"
          >
            {t.publicProfile.backHome}
          </Link>
        </div>
      </PublicShell>
    );
  }

  return <PublicProfileView profile={profile} links={links} displayLang={profile.language} />;
}

import { Link } from 'react-router-dom';
import { useLanguage } from '../contexts/LanguageContext';

/**
 * Catch-all route. Static hosts serve index.html for unknown paths, so an
 * unmatched deep link lands here instead of a blank screen.
 */
export function NotFoundPage() {
  const { t } = useLanguage();

  return (
    <div className="brand-surface relative flex min-h-svh flex-col items-center justify-center px-6 py-16 text-center text-white">
      <div aria-hidden="true" className="brand-grid pointer-events-none absolute inset-0" />
      <div className="relative flex flex-col items-center">
        <span className="font-mono text-xs tracking-[0.35em] text-[#00C2FF]">404</span>
        <h1 className="mt-4 text-2xl font-bold tracking-tight sm:text-3xl">
          {t.publicProfile.pageNotFoundTitle}
        </h1>
        <p className="mt-2 max-w-sm text-sm leading-relaxed text-white/60">
          {t.publicProfile.pageNotFoundBody}
        </p>
        <Link
          to="/"
          className="mt-8 inline-flex min-h-[46px] items-center justify-center rounded-xl bg-[#00C2FF] px-6 py-3 text-sm font-semibold text-[#0B0B0F] transition-colors hover:bg-[#00A9DB]"
        >
          {t.publicProfile.backHome}
        </Link>
      </div>
    </div>
  );
}

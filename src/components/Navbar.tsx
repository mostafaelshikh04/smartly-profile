import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';

export function Navbar() {
  const { t, toggleLanguage } = useLanguage();
  const { firebaseUser, isAdmin } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const primaryAction = firebaseUser
    ? isAdmin
      ? { label: t.nav.admin, to: '/admin' }
      : { label: t.nav.dashboard, to: '/dashboard' }
    : { label: t.nav.signIn, to: '/login' };

  return (
    <header className="sticky top-0 z-40 bg-white/92 backdrop-blur-md border-b border-slate-200">
      <div className="max-w-6xl mx-auto h-16 px-4 sm:px-6 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <Link
          to="/"
          className="text-lg font-bold tracking-tight text-[#0B0B0F] whitespace-nowrap shrink-0"
        >
          {t.brand}
        </Link>

        {/* Zone 2: Concise single-line nav links */}
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
          <a
            href="#how-it-works"
            className="hover:text-[#0B0B0F] transition-colors whitespace-nowrap shrink-0"
          >
            {t.nav.howItWorks}
          </a>
          <a
            href="#platforms"
            className="hover:text-[#0B0B0F] transition-colors whitespace-nowrap shrink-0"
          >
            {t.nav.platforms}
          </a>
          <a
            href="#example-profile"
            className="hover:text-[#0B0B0F] transition-colors whitespace-nowrap shrink-0"
          >
            {t.nav.example}
          </a>
          <button
            type="button"
            onClick={toggleLanguage}
            className="hover:text-[#007A9E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {t.langSwitch}
          </button>
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="hidden md:flex items-center shrink-0">
          <button
            type="button"
            onClick={() => navigate(primaryAction.to)}
            className="px-4 py-2 min-h-[40px] rounded-lg bg-[#0B0B0F] text-white text-sm font-semibold hover:bg-[#1C1C24] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {primaryAction.label}
          </button>
        </div>

        {/* Mobile menu button */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label="Toggle navigation menu"
          aria-expanded={mobileOpen}
          className="md:hidden w-11 h-11 rounded-lg flex items-center justify-center text-[#0B0B0F] hover:bg-slate-100 transition-colors cursor-pointer"
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="md:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-2">
          <a
            href="#how-it-works"
            onClick={() => setMobileOpen(false)}
            className="block py-2.5 text-sm font-medium text-slate-700 hover:text-[#0B0B0F]"
          >
            {t.nav.howItWorks}
          </a>
          <a
            href="#platforms"
            onClick={() => setMobileOpen(false)}
            className="block py-2.5 text-sm font-medium text-slate-700 hover:text-[#0B0B0F]"
          >
            {t.nav.platforms}
          </a>
          <a
            href="#example-profile"
            onClick={() => setMobileOpen(false)}
            className="block py-2.5 text-sm font-medium text-slate-700 hover:text-[#0B0B0F]"
          >
            {t.nav.example}
          </a>
          <button
            type="button"
            onClick={() => {
              toggleLanguage();
              setMobileOpen(false);
            }}
            className="block w-full text-start py-2.5 text-sm font-medium text-[#007A9E] cursor-pointer"
          >
            {t.langSwitch}
          </button>
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              navigate(primaryAction.to);
            }}
            className="mt-2 w-full py-3 rounded-lg bg-[#0B0B0F] text-white text-sm font-semibold hover:bg-[#1C1C24] transition-colors cursor-pointer"
          >
            {primaryAction.label}
          </button>
        </div>
      )}
    </header>
  );
}

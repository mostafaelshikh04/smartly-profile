import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { KeyRound, Lock } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { getUserFriendlyAuthError, getFirebaseErrorCode } from '../firebase/errors';
import { isValidEmail } from '../utils/validation';

export function LoginPage() {
  const { dir, t, toggleLanguage } = useLanguage();
  const { authReady, accountReady, firebaseUser, isAdmin, signInWithEmail, signInWithGoogle, resetPassword } =
    useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState<'login' | 'reset'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    // Wait for the admin/user records before choosing the landing page, otherwise an
    // admin is sent to the merchant dashboard before the admin check finishes.
    if (authReady && accountReady && firebaseUser) {
      navigate(isAdmin ? '/admin' : '/dashboard', { replace: true });
    }
  }, [authReady, accountReady, firebaseUser, isAdmin, navigate]);

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');

    if (!isValidEmail(email)) {
      setError(t.auth.invalidCredentials);
      return;
    }
    if (!password) {
      setError(t.auth.invalidCredentials);
      return;
    }

    setSubmitting(true);
    try {
      await signInWithEmail(email, password);
    } catch (err) {
      setError(
        getUserFriendlyAuthError(err, {
          invalidCredentials: t.auth.invalidCredentials,
          emailDisabledNote: t.auth.emailDisabledNote,
          generic: t.common.errorGeneric,
        })
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');

    if (!isValidEmail(email)) {
      setError(t.auth.resetFailed);
      return;
    }

    setSubmitting(true);
    try {
      await resetPassword(email);
      setNotice(t.auth.resetSuccess);
    } catch (err) {
      setError(
        getUserFriendlyAuthError(err, {
          invalidCredentials: t.auth.resetFailed,
          emailDisabledNote: t.auth.emailDisabledNote,
          generic: t.auth.resetFailed,
        })
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError('');
    setNotice('');
    setSubmitting(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      const code = getFirebaseErrorCode(err);
      if (code === 'auth/unauthorized-domain') {
        setError(t.auth.unauthorizedDomain);
      } else if (code === 'auth/popup-blocked') {
        setError(t.auth.popupBlocked);
      } else {
        setError(t.common.errorGeneric);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="brand-surface relative flex min-h-svh flex-col text-white">
      <div aria-hidden="true" className="brand-grid pointer-events-none absolute inset-0" />
      <header className="relative z-10 mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link
          to="/"
          dir="ltr"
          className="brand-dot inline-flex items-center whitespace-nowrap text-sm font-bold tracking-tight text-white transition-colors hover:text-[#00C2FF]"
        >
          Smartly
        </Link>
        <button
          type="button"
          onClick={toggleLanguage}
          className="text-sm font-medium text-white/70 transition-colors hover:text-[#00C2FF] cursor-pointer"
        >
          {t.langSwitch}
        </button>
      </header>

      <main className="relative z-10 flex flex-1 items-center justify-center px-4 py-10">
        <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-[0_30px_80px_-30px_rgba(0,0,0,0.9)] sm:p-8">
          <div className="mb-5 flex h-11 w-11 items-center justify-center rounded-xl bg-[#0B0B0F] text-[#00C2FF]">
            {mode === 'login' ? <Lock className="w-5 h-5" /> : <KeyRound className="w-5 h-5" />}
          </div>

          <h1 className="text-2xl font-bold text-[#0B0B0F] tracking-tight">
            {mode === 'login' ? t.auth.title : t.auth.resetTitle}
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
            {mode === 'login' ? t.auth.subtitle : t.auth.resetSubtitle}
          </p>

          {error && (
            <div
              role="alert"
              className="mt-5 px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700 leading-relaxed"
            >
              {error}
            </div>
          )}

          {notice && (
            <div
              role="status"
              className="mt-5 px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-800 leading-relaxed"
            >
              {notice}
            </div>
          )}

          {mode === 'login' ? (
            <form onSubmit={handleLogin} className="mt-6 space-y-4">
              <div>
                <label htmlFor="login-email" className="block text-sm font-semibold text-[#0B0B0F] mb-1.5">
                  {t.auth.emailLabel}
                </label>
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  dir="ltr"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={t.auth.emailPlaceholder}
                  className="w-full min-h-[46px] px-3.5 rounded-lg border border-slate-300 text-sm text-[#0B0B0F] placeholder:text-slate-400"
                />
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label htmlFor="login-password" className="block text-sm font-semibold text-[#0B0B0F]">
                    {t.auth.passwordLabel}
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('reset');
                      setError('');
                      setNotice('');
                    }}
                    className="text-xs font-semibold text-[#007A9E] hover:text-[#006E8E] cursor-pointer"
                  >
                    {t.auth.forgotPassword}
                  </button>
                </div>
                <input
                  id="login-password"
                  type="password"
                  autoComplete="current-password"
                  dir={password ? 'ltr' : dir}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={t.auth.passwordPlaceholder}
                  className="w-full min-h-[46px] px-3.5 rounded-lg border border-slate-300 text-sm text-[#0B0B0F] placeholder:text-slate-400"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[46px] rounded-lg bg-[#00C2FF] text-[#0B0B0F] text-sm font-semibold hover:bg-[#00A9DB] disabled:opacity-60 transition-colors cursor-pointer"
              >
                {submitting ? t.auth.signingIn : t.auth.signInBtn}
              </button>
            </form>
          ) : (
            <form onSubmit={handleReset} className="mt-6 space-y-4">
              <div>
                <label htmlFor="reset-email" className="block text-sm font-semibold text-[#0B0B0F] mb-1.5">
                  {t.auth.emailLabel}
                </label>
                <input
                  id="reset-email"
                  type="email"
                  autoComplete="email"
                  dir="ltr"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={t.auth.emailPlaceholder}
                  className="w-full min-h-[46px] px-3.5 rounded-lg border border-slate-300 text-sm text-[#0B0B0F] placeholder:text-slate-400"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[46px] rounded-lg bg-[#00C2FF] text-[#0B0B0F] text-sm font-semibold hover:bg-[#00A9DB] disabled:opacity-60 transition-colors cursor-pointer"
              >
                {submitting ? t.auth.sendingReset : t.auth.sendResetBtn}
              </button>

              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError('');
                  setNotice('');
                }}
                className="w-full py-2 text-sm font-semibold text-slate-600 hover:text-[#0B0B0F] cursor-pointer"
              >
                {t.auth.backToSignIn}
              </button>
            </form>
          )}

          {/* Admin Google Sign-In option for starter-tier Firebase projects */}
          <div className="mt-6 pt-5 border-t border-slate-200">
            <p className="text-xs text-slate-500 text-center mb-3">{t.auth.adminGoogleDivider}</p>
            <button
              type="button"
              disabled={submitting}
              onClick={handleGoogleSignIn}
              className="w-full min-h-[44px] px-4 rounded-lg border border-slate-300 bg-white text-[#0B0B0F] text-sm font-semibold hover:bg-slate-50 disabled:opacity-60 transition-colors cursor-pointer"
            >
              {t.auth.adminGoogleBtn}
            </button>
          </div>

          <p className="mt-5 text-center text-xs leading-relaxed text-[#6B6B78]">
            {t.auth.noSignupNote}
          </p>
        </div>
      </main>

      <footer className="relative z-10 pb-6 text-center">
        <Link
          to="/"
          className="text-[11px] font-semibold text-white/60 transition-colors hover:text-[#00C2FF]"
        >
          {t.publicProfile.poweredBy}
        </Link>
      </footer>
    </div>
  );
}

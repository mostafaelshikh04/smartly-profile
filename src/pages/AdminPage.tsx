import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Check,
  ExternalLink,
  KeyRound,
  LogOut,
  Plus,
  Search,
  Settings2,
  UserCheck,
  UserX,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { getUserFriendlyAuthError, getFirebaseErrorCode } from '../firebase/errors';
import {
  adminCreateCustomerAccount,
  adminSetAccountStatus,
  checkSlugAvailability,
  listAllCustomers,
} from '../firebase/services';
import type { CustomerOverview, Language } from '../types/models';
import {
  getBasePath,
  getDisplayDomainUrl,
  getPublicHost,
  isValidEmail,
  isValidSlug,
  normalizeSlug,
} from '../utils/validation';

export function AdminPage() {
  const { t, toggleLanguage } = useLanguage();
  const { authReady, accountReady, firebaseUser, isAdmin, resetPassword, signOut, signInWithGoogle } =
    useAuth();
  const navigate = useNavigate();

  const [customers, setCustomers] = useState<CustomerOverview[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');

  // Create customer modal
  const [createOpen, setCreateOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [username, setUsername] = useState('');
  const [usernameTouched, setUsernameTouched] = useState(false);
  const [profileLang, setProfileLang] = useState<Language>('en');
  const [slugState, setSlugState] = useState<'idle' | 'checking' | 'available' | 'taken'>('idle');
  const [creating, setCreating] = useState(false);
  const [formError, setFormError] = useState('');

  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [adminAuthError, setAdminAuthError] = useState('');

  const showToast = useCallback((type: 'success' | 'error', text: string) => {
    setToast({ type, text });
    window.setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 3500);
  }, []);

  useEffect(() => {
    if (authReady && !firebaseUser) {
      navigate('/login', { replace: true });
    }
  }, [authReady, firebaseUser, navigate]);

  const loadCustomers = useCallback(async () => {
    if (!isAdmin) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const list = await listAllCustomers();
      setCustomers(list);
    } catch {
      showToast('error', t.common.errorGeneric);
    } finally {
      setLoading(false);
    }
  }, [isAdmin, showToast, t.common.errorGeneric]);

  useEffect(() => {
    if (authReady && firebaseUser) {
      void loadCustomers();
    }
  }, [authReady, firebaseUser, loadCustomers]);

  // Debounced username uniqueness check
  useEffect(() => {
    if (!createOpen) return;
    const slug = normalizeSlug(username);
    if (!slug) {
      setSlugState('idle');
      return;
    }
    if (!isValidSlug(slug)) {
      setSlugState('taken');
      return;
    }
    setSlugState('checking');
    const timer = window.setTimeout(async () => {
      try {
        const available = await checkSlugAvailability(slug);
        setSlugState(available ? 'available' : 'taken');
      } catch {
        setSlugState('idle');
      }
    }, 350);
    return () => window.clearTimeout(timer);
  }, [username, createOpen]);

  const filteredCustomers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers.filter((row) => {
      if (statusFilter !== 'all' && row.user.accountStatus !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        row.user.email.toLowerCase().includes(q) ||
        (row.profile?.businessName ?? '').toLowerCase().includes(q) ||
        (row.profile?.username ?? '').toLowerCase().includes(q)
      );
    });
  }, [customers, search, statusFilter]);

  const handleToggleStatus = async (item: CustomerOverview) => {
    const nextStatus = item.user.accountStatus === 'active' ? 'inactive' : 'active';
    try {
      await adminSetAccountStatus(item.user.uid, nextStatus);
      setCustomers((prev) =>
        prev.map((row) =>
          row.user.uid === item.user.uid
            ? { ...row, user: { ...row.user, accountStatus: nextStatus } }
            : row
        )
      );
      showToast('success', t.admin.statusUpdatedToast);
    } catch {
      showToast('error', t.common.errorGeneric);
    }
  };

  const handleSendReset = async (targetEmail: string) => {
    try {
      await resetPassword(targetEmail);
      showToast('success', t.admin.resetSentToast);
    } catch {
      showToast('error', t.common.errorGeneric);
    }
  };

  const handleCreateSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError('');

    const cleanSlug = normalizeSlug(username);
    if (!isValidEmail(email)) {
      setFormError(t.auth.invalidCredentials);
      return;
    }
    if (password.length < 8) {
      setFormError(t.admin.createModal.weakPassword);
      return;
    }
    if (!businessName.trim()) {
      setFormError(t.dashboard.profile.businessNamePlaceholder);
      return;
    }
    if (!isValidSlug(cleanSlug) || slugState === 'taken') {
      setFormError(t.admin.createModal.usernameTaken);
      return;
    }

    setCreating(true);
    try {
      const created = await adminCreateCustomerAccount({
        email,
        password,
        businessName,
        username: cleanSlug,
        language: profileLang,
      });
      setCustomers((prev) => [...prev, created].sort((a, b) => a.user.email.localeCompare(b.user.email)));
      setCreateOpen(false);
      setEmail('');
      setPassword('');
      setBusinessName('');
      setUsername('');
      setUsernameTouched(false);
      setProfileLang('en');
      setSlugState('idle');
      showToast('success', t.admin.createModal.successToast);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg === 'USERNAME_TAKEN' || msg === 'INVALID_USERNAME') {
        setFormError(t.admin.createModal.usernameTaken);
      } else {
        setFormError(
          getUserFriendlyAuthError(err, {
            invalidCredentials: t.common.errorGeneric,
            emailDisabledNote: t.auth.emailDisabledNote,
            duplicateEmail: t.admin.createModal.duplicateEmail,
            weakPassword: t.admin.createModal.weakPassword,
            generic: t.common.errorGeneric,
          })
        );
      }
    } finally {
      setCreating(false);
    }
  };

  const handleSignOut = async () => {
    await signOut();
    navigate('/', { replace: true });
  };

  const handleSwitchAdminAccount = async () => {
    setAdminAuthError('');
    try {
      await signInWithGoogle();
    } catch (err) {
      const code = getFirebaseErrorCode(err);
      if (code === 'auth/unauthorized-domain') {
        setAdminAuthError(t.auth.unauthorizedDomain);
      } else if (code === 'auth/popup-blocked') {
        setAdminAuthError(t.auth.popupBlocked);
      } else {
        setAdminAuthError(t.common.errorGeneric);
      }
    }
  };

  const handleSignOutToLogin = async () => {
    await signOut();
    navigate('/login', { replace: true });
  };

  if (!authReady || !accountReady || loading) {
    return (
      <div className="min-h-screen bg-[#F5F6F8] flex items-center justify-center">
        <p className="text-sm font-medium text-slate-600">{t.common.loading}</p>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-[#F5F6F8] flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-8 text-center">
          <h1 className="text-xl font-bold text-[#0B0B0F]">{t.admin.notAuthorizedTitle}</h1>
          <p className="mt-2 text-sm text-slate-600">{t.admin.notAuthorizedBody}</p>
          {firebaseUser?.email && (
            <p className="mt-3 text-xs font-semibold text-slate-500 break-all" dir="ltr">
              {t.admin.signedInAs} {firebaseUser.email}
            </p>
          )}

          {adminAuthError && (
            <div
              role="alert"
              className="mt-4 px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700 leading-relaxed"
            >
              {adminAuthError}
            </div>
          )}

          <button
            type="button"
            onClick={handleSwitchAdminAccount}
            className="mt-5 w-full min-h-[46px] rounded-lg bg-[#0B0B0F] text-white text-sm font-semibold hover:bg-[#1C1C24] transition-colors cursor-pointer"
          >
            {t.auth.adminGoogleBtn}
          </button>

          <button
            type="button"
            onClick={handleSignOutToLogin}
            className="mt-2 w-full min-h-[46px] rounded-lg border border-slate-300 bg-white text-[#0B0B0F] text-sm font-semibold hover:bg-slate-50 transition-colors cursor-pointer"
          >
            {t.nav.signOut}
          </button>

          <Link
            to="/dashboard"
            className="mt-4 inline-flex items-center justify-center text-sm font-semibold text-slate-600 hover:text-[#0B0B0F] transition-colors"
          >
            {t.admin.returnDashboard}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F5F6F8] text-[#0B0B0F] flex flex-col">
      <header className="sticky top-0 z-30 h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <Link to="/" className="text-lg font-bold tracking-tight text-[#0B0B0F] whitespace-nowrap">
            {t.brand}
          </Link>
          <span className="text-slate-300" aria-hidden="true">/</span>
          <span className="text-sm font-semibold text-slate-600 truncate">{t.nav.admin}</span>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={toggleLanguage}
            className="px-2.5 py-2 text-xs font-semibold text-slate-600 hover:text-[#007A9E] transition-colors cursor-pointer whitespace-nowrap"
          >
            {t.langSwitch}
          </button>
          <button
            type="button"
            onClick={handleSignOut}
            aria-label={t.nav.signOut}
            className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-600 hover:bg-slate-100 hover:text-[#0B0B0F] transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {toast && (
        <div className="fixed bottom-5 end-5 z-50">
          <div
            role="status"
            className={`px-4 py-3 rounded-xl shadow-lg text-sm font-medium flex items-center gap-2 ${
              toast.type === 'success' ? 'bg-[#0B0B0F] text-white' : 'bg-red-600 text-white'
            }`}
          >
            {toast.type === 'success' && <Check className="w-4 h-4 text-[#00C2FF]" />}
            <span>{toast.text}</span>
          </div>
        </div>
      )}

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-[#0B0B0F] tracking-tight">{t.admin.title}</h1>
            <p className="mt-1 text-sm text-slate-600">{t.admin.subtitle}</p>
          </div>

          <button
            type="button"
            onClick={() => {
              setFormError('');
              setCreateOpen(true);
            }}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[44px] rounded-lg bg-[#00C2FF] text-[#0B0B0F] text-sm font-semibold hover:bg-[#00A9DB] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{t.admin.createCustomerBtn}</span>
          </button>
        </div>

        {/* Search & Filter Controls */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t.admin.searchPlaceholder}
              className="w-full min-h-[42px] ps-10 pe-3.5 rounded-lg border border-slate-300 bg-white text-sm text-[#0B0B0F]"
            />
          </div>

          <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-200/70 self-start sm:self-auto">
            {(['all', 'active', 'inactive'] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  statusFilter === status
                    ? 'bg-white text-[#0B0B0F] shadow-xs'
                    : 'text-slate-600 hover:text-[#0B0B0F]'
                }`}
              >
                {t.admin.filters[status]}
              </button>
            ))}
          </div>
        </div>

        {/* Customers Directory Table */}
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-start border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-500">
                  <th className="py-3 px-4 text-start whitespace-nowrap">{t.admin.table.business}</th>
                  <th className="py-3 px-4 text-start whitespace-nowrap">{t.admin.table.email}</th>
                  <th className="py-3 px-4 text-start whitespace-nowrap">{t.admin.table.username}</th>
                  <th className="py-3 px-4 text-start whitespace-nowrap">{t.admin.table.status}</th>
                  <th className="py-3 px-4 text-end whitespace-nowrap">{t.admin.table.actions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredCustomers.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-12 px-4 text-center text-sm text-slate-500">
                      {t.admin.table.empty}
                    </td>
                  </tr>
                ) : (
                  filteredCustomers.map((row) => {
                    const isActive = row.user.accountStatus === 'active';
                    return (
                      <tr key={row.user.uid} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-[#0B0B0F]">
                            {row.profile?.businessName || t.admin.table.noProfile}
                          </div>
                          <div className="text-xs text-slate-500 mt-0.5">
                            {row.user.role === 'admin' ? t.admin.roleAdmin : t.admin.roleCustomer}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 font-mono text-xs text-slate-700" dir="ltr">
                          {row.user.email}
                        </td>
                        <td className="py-3.5 px-4 font-mono text-xs text-slate-600" dir="ltr">
                          {row.profile ? (
                            <a
                              href={`${getBasePath()}/${row.profile.username}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[#007A9E] hover:underline"
                            >
                              <span>{getDisplayDomainUrl(row.profile.username)}</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap text-xs font-semibold">
                          <span className={isActive ? 'text-emerald-700' : 'text-red-600'}>
                            {isActive ? t.admin.statusActive : t.admin.statusInactive}
                          </span>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="flex items-center justify-end gap-1.5">
                            {row.profile && (
                              <Link
                                to={`/dashboard?manage=${row.user.uid}`}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-[#0B0B0F] hover:border-[#00C2FF] hover:text-[#007A9E] transition-colors whitespace-nowrap"
                              >
                                <Settings2 className="w-3.5 h-3.5" />
                                <span>{t.admin.actions.manageProfile}</span>
                              </Link>
                            )}
                            <button
                              type="button"
                              onClick={() => handleSendReset(row.user.email)}
                              aria-label={`${t.admin.actions.resetPassword} ${row.user.email}`}
                              title={t.admin.actions.resetPassword}
                              className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 hover:text-[#0B0B0F] transition-colors cursor-pointer"
                            >
                              <KeyRound className="w-4 h-4" />
                            </button>
                            {row.user.uid !== firebaseUser?.uid && (
                              <button
                                type="button"
                                onClick={() => handleToggleStatus(row)}
                                aria-label={`${isActive ? t.admin.actions.deactivate : t.admin.actions.activate} ${row.user.email}`}
                                title={isActive ? t.admin.actions.deactivate : t.admin.actions.activate}
                                className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                                  isActive
                                    ? 'text-slate-500 hover:bg-red-50 hover:text-red-600'
                                    : 'text-emerald-600 hover:bg-emerald-50'
                                }`}
                              >
                                {isActive ? (
                                  <UserX className="w-4 h-4" />
                                ) : (
                                  <UserCheck className="w-4 h-4" />
                                )}
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>

      {/* Create Customer Modal */}
      {createOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0B0B0F]/55 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-customer-title"
        >
          <div className="w-full max-w-lg bg-white border border-slate-200 rounded-2xl shadow-xl overflow-hidden max-h-[92vh] flex flex-col">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
              <div>
                <h2 id="create-customer-title" className="text-lg font-bold text-[#0B0B0F]">
                  {t.admin.createModal.title}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">{t.admin.createModal.subtitle}</p>
              </div>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                aria-label={t.common.close}
                className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="p-6 space-y-4 overflow-y-auto">
              {formError && (
                <div
                  role="alert"
                  className="px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700"
                >
                  {formError}
                </div>
              )}

              <div>
                <label htmlFor="cust-email" className="block text-sm font-semibold text-[#0B0B0F] mb-1.5">
                  {t.admin.createModal.emailLabel}
                </label>
                <input
                  id="cust-email"
                  type="email"
                  dir="ltr"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 rounded-lg border border-slate-300 text-sm text-[#0B0B0F]"
                />
              </div>

              <div>
                <label htmlFor="cust-password" className="block text-sm font-semibold text-[#0B0B0F] mb-1.5">
                  {t.admin.createModal.passwordLabel}
                </label>
                <input
                  id="cust-password"
                  type="password"
                  dir="ltr"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={t.admin.createModal.passwordPlaceholder}
                  className="w-full min-h-[44px] px-3.5 rounded-lg border border-slate-300 text-sm text-[#0B0B0F]"
                />
              </div>

              <div>
                <label htmlFor="cust-biz" className="block text-sm font-semibold text-[#0B0B0F] mb-1.5">
                  {t.admin.createModal.businessNameLabel}
                </label>
                <input
                  id="cust-biz"
                  type="text"
                  required
                  value={businessName}
                  onChange={(e) => {
                    setBusinessName(e.target.value);
                    if (!usernameTouched) {
                      setUsername(normalizeSlug(e.target.value));
                    }
                  }}
                  className="w-full min-h-[44px] px-3.5 rounded-lg border border-slate-300 text-sm text-[#0B0B0F]"
                />
              </div>

              <div>
                <label htmlFor="cust-username" className="block text-sm font-semibold text-[#0B0B0F] mb-1.5">
                  {t.admin.createModal.usernameLabel}
                </label>
                <div className="flex items-center rounded-lg border border-slate-300 overflow-hidden bg-white" dir="ltr">
                  <span className="px-3 py-2.5 bg-slate-50 border-e border-slate-200 font-mono text-xs text-slate-500 whitespace-nowrap">
                    {getPublicHost()}/
                  </span>
                  <input
                    id="cust-username"
                    type="text"
                    required
                    value={username}
                    onChange={(e) => {
                      setUsernameTouched(true);
                      setUsername(normalizeSlug(e.target.value));
                    }}
                    className="flex-1 min-h-[44px] px-3 font-mono text-sm text-[#0B0B0F] outline-none"
                  />
                </div>
                <p className="mt-1.5 text-xs text-slate-500">{t.admin.createModal.usernameHint}</p>
                {slugState === 'available' && (
                  <p className="mt-1 text-xs font-medium text-emerald-700">
                    {t.admin.createModal.usernameAvailable}
                  </p>
                )}
                {slugState === 'taken' && (
                  <p className="mt-1 text-xs font-medium text-red-600">
                    {t.admin.createModal.usernameTaken}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="cust-lang" className="block text-sm font-semibold text-[#0B0B0F] mb-1.5">
                  {t.admin.createModal.languageLabel}
                </label>
                <select
                  id="cust-lang"
                  value={profileLang}
                  onChange={(e) => setProfileLang(e.target.value as Language)}
                  className="w-full min-h-[44px] px-3.5 rounded-lg border border-slate-300 bg-white text-sm text-[#0B0B0F]"
                >
                  <option value="en">{t.dashboard.profile.langEn}</option>
                  <option value="ar">{t.dashboard.profile.langAr}</option>
                </select>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="px-4 py-2.5 min-h-[42px] rounded-lg border border-slate-300 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  {t.dashboard.links.cancel}
                </button>
                <button
                  type="submit"
                  disabled={creating || slugState === 'taken'}
                  className="px-5 py-2.5 min-h-[42px] rounded-lg bg-[#00C2FF] text-[#0B0B0F] text-sm font-semibold hover:bg-[#00A9DB] disabled:opacity-60 cursor-pointer"
                >
                  {creating ? t.admin.createModal.creatingBtn : t.admin.createModal.submitBtn}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type FormEvent,
} from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  ExternalLink,
  Eye,
  EyeOff,
  GripVertical,
  ImagePlus,
  Link2,
  LogOut,
  Pencil,
  Plus,
  QrCode,
  ShieldCheck,
  Store,
  Trash2,
} from 'lucide-react';
import { LinkModal } from '../components/LinkModal';
import { PlatformIcon } from '../components/PlatformIcon';
import { PublicProfileView } from '../components/PublicProfileView';
import { QrCodeCard } from '../components/QrCodeCard';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import {
  createLinkRecord,
  deleteLinkRecord,
  getLinksForOwner,
  getProfileByUid,
  persistLinkOrders,
  toggleLinkActive,
  updateLinkRecord,
  updateProfileDetails,
} from '../firebase/services';
import { compressCoverFile, compressLogoFile, dataUrlByteLength, type CompressedLogo } from '../utils/image';
import type { Language, LinkRecord, PlatformId, ProfileRecord } from '../types/models';
import { getPlatformLabel, PLATFORMS } from '../utils/platforms';
import { getPlatformTileColor } from '../components/brandMarks';
import {
  assignDisplayOrders,
  getBasePath,
  getDisplayDomainUrl,
  moveItem,
  validateProfileInput,
  VALIDATION_LIMITS,
} from '../utils/validation';

type TabId = 'profile' | 'links' | 'qr' | 'preview';

export function DashboardPage() {
  const { language, t, toggleLanguage } = useLanguage();
  const { authReady, firebaseUser, isAdmin, isActiveAccount, resendVerificationEmail, signOut } =
    useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const managedUidParam = searchParams.get('manage');
  const targetUid =
    isAdmin && managedUidParam ? managedUidParam : firebaseUser?.uid ?? null;
  const isManagingCustomer = Boolean(isAdmin && managedUidParam && managedUidParam !== firebaseUser?.uid);

  const [tab, setTab] = useState<TabId>('profile');
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<ProfileRecord | null>(null);
  const [links, setLinks] = useState<LinkRecord[]>([]);

  // Draft profile fields
  const [businessName, setBusinessName] = useState('');
  const [description, setDescription] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [coverUrl, setCoverUrl] = useState('');
  const [profileLang, setProfileLang] = useState<Language>('en');
  const [profileErrors, setProfileErrors] = useState<{
    businessName?: string;
    description?: string;
    logoUrl?: string;
    coverUrl?: string;
  }>({});
  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);

  // Links modal & actions
  const [linkModalOpen, setLinkModalOpen] = useState(false);
  const [modalInitialPlatform, setModalInitialPlatform] = useState<PlatformId>('whatsapp');
  const [editingLink, setEditingLink] = useState<LinkRecord | null>(null);
  const [savingLink, setSavingLink] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [dragIndex, setDragIndex] = useState<number | null>(null);

  // Feedback toast
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const coverInputRef = useRef<HTMLInputElement | null>(null);

  const canEdit = isAdmin || isActiveAccount;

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

  useEffect(() => {
    if (!authReady || !targetUid) return;
    let active = true;

    async function loadData() {
      setLoading(true);
      try {
        const [loadedProfile, loadedLinks] = await Promise.all([
          getProfileByUid(targetUid!),
          getLinksForOwner(targetUid!),
        ]);
        if (!active) return;
        setProfile(loadedProfile);
        setLinks(loadedLinks);
        if (loadedProfile) {
          setBusinessName(loadedProfile.businessName);
          setDescription(loadedProfile.description);
          setLogoUrl(loadedProfile.logoUrl);
          setCoverUrl(loadedProfile.coverUrl ?? '');
          setProfileLang(loadedProfile.language);
        }
      } catch {
        if (active) {
          showToast('error', t.common.errorGeneric);
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadData();
    return () => {
      active = false;
    };
  }, [authReady, targetUid, showToast, t.common.errorGeneric]);

  const draftProfile = useMemo(
    () => ({
      username: profile?.username ?? 'yourbusiness',
      businessName: businessName || profile?.businessName || 'Your Business',
      description,
      logoUrl,
      coverUrl,
      language: profileLang,
    }),
    [profile, businessName, description, logoUrl, coverUrl, profileLang]
  );

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    if (!targetUid || !profile || !canEdit) return;

    const validation = validateProfileInput({ businessName, description, logoUrl, coverUrl });
    if (!validation.valid) {
      setProfileErrors(validation.errors);
      return;
    }

    setProfileErrors({});
    setSavingProfile(true);
    try {
      await updateProfileDetails(targetUid, {
        businessName,
        description,
        logoUrl,
        coverUrl,
        language: profileLang,
      });
      setProfile((prev) =>
        prev
          ? {
              ...prev,
              businessName: businessName.trim(),
              description,
              logoUrl: logoUrl.trim(),
              coverUrl: coverUrl.trim(),
              language: profileLang,
            }
          : prev
      );
      showToast('success', t.dashboard.profile.savedToast);
    } catch {
      showToast('error', t.common.errorGeneric);
    } finally {
      setSavingProfile(false);
    }
  };

  const handleLogoFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !targetUid || !canEdit) return;

    setUploadingLogo(true);

    // Step 1: read and compress the image. Only this step can produce an
    // "could not read this image" message.
    let compressed: CompressedLogo;
    try {
      compressed = await compressLogoFile(file);
    } catch (err) {
      const message = err instanceof Error ? err.message : '';
      if (message === 'INVALID_LOGO_TYPE') {
        showToast('error', t.dashboard.profile.logoErrorType);
      } else if (message === 'INVALID_LOGO_SIZE') {
        showToast('error', t.dashboard.profile.logoErrorSize);
      } else if (message === 'LOGO_TOO_LARGE' || message === 'PROFILE_DOC_TOO_LARGE') {
        showToast('error', t.dashboard.profile.logoErrorTooLarge);
      } else {
        showToast('error', t.dashboard.profile.logoErrorGeneric);
      }
      setUploadingLogo(false);
      return;
    }

    setLogoUrl(compressed.dataUrl);
    setProfileErrors((prev) => ({ ...prev, logoUrl: undefined }));

    // Step 2: save. The image is already fine here, so a failure is a save
    // failure and must not be reported as an unreadable file.
    try {
      if (profile) {
        await updateProfileDetails(targetUid, {
          businessName: businessName.trim() || profile.businessName,
          description,
          logoUrl: compressed.dataUrl,
          coverUrl,
          language: profileLang,
        });
        setProfile((prev) => (prev ? { ...prev, logoUrl: compressed.dataUrl } : prev));
      }
      showToast(
        'success',
        `${t.dashboard.profile.savedToast} (${compressed.width}×${compressed.height}, ${Math.round(
          dataUrlByteLength(compressed.dataUrl) / 1024
        )} KB)`
      );
    } catch (err) {
      console.error('Logo save failed:', err);
      showToast('error', t.dashboard.profile.logoErrorSave);
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleCoverFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !targetUid || !canEdit) return;

    setUploadingCover(true);

    // The logo and the cover share one Firestore document, so the cover only
    // gets whatever room the logo leaves inside the combined budget.
    const logoChars = logoUrl.trim().length;
    const remaining = VALIDATION_LIMITS.PROFILE_IMAGES_MAX_CHARS - logoChars;

    let compressed: CompressedLogo;
    try {
      compressed = await compressCoverFile(file, remaining);
    } catch (err) {
      const message = err instanceof Error ? err.message : '';
      if (message === 'INVALID_LOGO_TYPE') {
        showToast('error', t.dashboard.profile.coverErrorType);
      } else if (message === 'INVALID_LOGO_SIZE') {
        showToast('error', t.dashboard.profile.coverErrorSize);
      } else if (message === 'LOGO_TOO_LARGE' || message === 'PROFILE_DOC_TOO_LARGE') {
        showToast('error', t.dashboard.profile.coverErrorTooLarge);
      } else {
        showToast('error', t.dashboard.profile.coverErrorGeneric);
      }
      setUploadingCover(false);
      return;
    }

    if (logoChars + compressed.chars > VALIDATION_LIMITS.PROFILE_IMAGES_MAX_CHARS) {
      showToast('error', t.dashboard.profile.coverErrorTooLarge);
      setUploadingCover(false);
      return;
    }

    setCoverUrl(compressed.dataUrl);
    setProfileErrors((prev) => ({ ...prev, coverUrl: undefined }));

    try {
      if (profile) {
        await updateProfileDetails(targetUid, {
          businessName: businessName.trim() || profile.businessName,
          description,
          logoUrl,
          coverUrl: compressed.dataUrl,
          language: profileLang,
        });
        setProfile((prev) => (prev ? { ...prev, coverUrl: compressed.dataUrl } : prev));
      }
      showToast(
        'success',
        `${t.dashboard.profile.savedToast} (${compressed.width}×${compressed.height}, ${Math.round(
          dataUrlByteLength(compressed.dataUrl) / 1024
        )} KB)`
      );
    } catch (err) {
      console.error('Cover save failed:', err);
      showToast('error', t.dashboard.profile.coverErrorSave);
    } finally {
      setUploadingCover(false);
    }
  };

  const openAddLinkModal = (platform: PlatformId = 'whatsapp') => {
    setEditingLink(null);
    setModalInitialPlatform(platform);
    setLinkModalOpen(true);
  };

  const openEditLinkModal = (link: LinkRecord) => {
    setEditingLink(link);
    setModalInitialPlatform(link.platform);
    setLinkModalOpen(true);
  };

  const handleSaveLink = async (payload: {
    platform: PlatformId;
    title: string;
    url: string;
    isActive: boolean;
  }) => {
    if (!targetUid || !canEdit) return;
    setSavingLink(true);
    try {
      if (editingLink) {
        await updateLinkRecord(editingLink.id, {
          ...payload,
          displayOrder: editingLink.displayOrder,
        });
        setLinks((prev) =>
          prev.map((item) =>
            item.id === editingLink.id
              ? { ...item, ...payload, icon: payload.platform }
              : item
          )
        );
      } else {
        const created = await createLinkRecord({
          uid: targetUid,
          ...payload,
          displayOrder: links.length,
        });
        setLinks((prev) => [...prev, created]);
      }
      setLinkModalOpen(false);
      showToast('success', t.dashboard.links.linkSaved);
    } catch (err) {
      const code = (err as { code?: string }).code;
      showToast(
        'error',
        code === 'permission-denied' ? t.dashboard.links.linkRejected : t.common.errorGeneric
      );
    } finally {
      setSavingLink(false);
    }
  };

  const handleToggleLink = async (link: LinkRecord) => {
    if (!canEdit) return;
    const nextState = !link.isActive;
    setLinks((prev) =>
      prev.map((item) => (item.id === link.id ? { ...item, isActive: nextState } : item))
    );
    try {
      await toggleLinkActive(link.id, nextState);
    } catch {
      setLinks((prev) =>
        prev.map((item) => (item.id === link.id ? { ...item, isActive: link.isActive } : item))
      );
      showToast('error', t.common.errorGeneric);
    }
  };

  const handleDeleteLink = async (id: string) => {
    if (!canEdit) return;
    try {
      await deleteLinkRecord(id);
      const remaining = assignDisplayOrders(links.filter((item) => item.id !== id));
      setLinks(remaining);
      setConfirmDeleteId(null);
      if (remaining.length > 0) {
        await persistLinkOrders(remaining);
      }
      showToast('success', t.dashboard.links.linkDeleted);
    } catch {
      showToast('error', t.common.errorGeneric);
    }
  };

  const applyReorder = async (fromIndex: number, toIndex: number) => {
    if (!canEdit || fromIndex === toIndex) return;
    const previous = links;
    const reordered = assignDisplayOrders(moveItem(links, fromIndex, toIndex));
    setLinks(reordered);
    try {
      await persistLinkOrders(reordered);
      showToast('success', t.dashboard.links.orderSaved);
    } catch {
      setLinks(previous);
      showToast('error', t.common.errorGeneric);
    }
  };

  const handleDragStart = (index: number) => {
    setDragIndex(index);
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
  };

  const handleDrop = async (targetIndex: number) => {
    if (dragIndex === null) return;
    const from = dragIndex;
    setDragIndex(null);
    await applyReorder(from, targetIndex);
  };

  const handleSignOut = async () => {
    await signOut();
    navigate('/', { replace: true });
  };

  const handleResendVerification = async () => {
    try {
      await resendVerificationEmail();
      showToast('success', t.dashboard.verificationSent);
    } catch {
      showToast('error', t.common.errorGeneric);
    }
  };

  if (!authReady || loading) {
    return (
      <div className="min-h-screen bg-[#F5F6F8] flex items-center justify-center">
        <p className="text-sm font-medium text-slate-600">{t.common.loading}</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F5F6F8] text-[#0B0B0F] flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <Link
            to="/"
            className="text-lg font-bold tracking-tight text-[#0B0B0F] whitespace-nowrap shrink-0"
          >
            {t.brand}
          </Link>
          {profile && (
            <span className="hidden sm:inline font-mono text-xs text-slate-500 truncate" dir="ltr">
              {getDisplayDomainUrl(profile.username)}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={toggleLanguage}
            className="px-2.5 py-2 text-xs font-semibold text-slate-600 hover:text-[#007A9E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {t.langSwitch}
          </button>

          {isAdmin && (
            <Link
              to="/admin"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold text-[#0B0B0F] hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0"
            >
              <ShieldCheck className="w-4 h-4 text-[#007A9E]" />
              <span>{t.nav.admin}</span>
            </Link>
          )}

          {profile && (
            <a
              href={`${getBasePath()}/${profile.username}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-lg bg-[#00C2FF] text-[#0B0B0F] text-xs font-semibold hover:bg-[#00A9DB] transition-colors whitespace-nowrap shrink-0"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t.dashboard.publicProfileBtn}</span>
            </a>
          )}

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

      {/* Admin Impersonation Context Bar */}
      {isManagingCustomer && profile && (
        <div className="bg-[#0B0B0F] text-white px-4 sm:px-6 py-2.5 flex items-center justify-between gap-4 text-xs sm:text-sm">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-slate-300">{t.dashboard.managingAsAdmin}</span>
            <span className="font-semibold truncate">{profile.businessName}</span>
            <span className="font-mono text-slate-400 hidden sm:inline" dir="ltr">
              /{profile.username}
            </span>
          </div>
          <Link
            to="/admin"
            className="inline-flex items-center gap-1.5 font-semibold text-[#00C2FF] hover:text-white whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5 rtl:-scale-x-100" />
            <span>{t.dashboard.backToAdmin}</span>
          </Link>
        </div>
      )}

      {/* Email Verification Reminder (customers only) */}
      {firebaseUser && !firebaseUser.emailVerified && !isManagingCustomer && (
        <div className="bg-[#E6F8FF] border-b border-[#00C2FF]/15 px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm text-[#0B0B0F]">
          <span>{t.dashboard.verifyEmailBanner}</span>
          <button
            type="button"
            onClick={handleResendVerification}
            className="font-semibold text-[#007A9E] hover:text-[#006E8E] cursor-pointer whitespace-nowrap"
          >
            {t.dashboard.resendVerification}
          </button>
        </div>
      )}

      {/* Toast Notice */}
      {toast && (
        <div className="fixed bottom-5 end-5 z-50">
          <div
            role="status"
            className={`px-4 py-3 rounded-xl shadow-lg text-sm font-medium flex items-center gap-2 ${
              toast.type === 'success'
                ? 'bg-[#0B0B0F] text-white'
                : 'bg-red-600 text-white'
            }`}
          >
            {toast.type === 'success' && <Check className="w-4 h-4 text-[#00C2FF]" />}
            <span>{toast.text}</span>
          </div>
        </div>
      )}

      <div className="flex-1 flex flex-col lg:flex-row max-w-[1440px] w-full mx-auto">
        {/* Sidebar Navigation (Desktop) */}
        <aside className="hidden lg:flex flex-col w-60 shrink-0 bg-white border-e border-slate-200 p-4 space-y-1">
          <button
            type="button"
            onClick={() => setTab('profile')}
            className={`flex items-center gap-3 px-3.5 py-2.5 min-h-[44px] rounded-lg text-sm font-semibold transition-colors text-start cursor-pointer ${
              tab === 'profile'
                ? 'bg-[#E6F8FF] text-[#007A9E]'
                : 'text-slate-600 hover:bg-slate-50 hover:text-[#0B0B0F]'
            }`}
          >
            <Store className="w-4 h-4 shrink-0" />
            <span>{t.dashboard.tabs.profile}</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('links')}
            className={`flex items-center gap-3 px-3.5 py-2.5 min-h-[44px] rounded-lg text-sm font-semibold transition-colors text-start cursor-pointer ${
              tab === 'links'
                ? 'bg-[#E6F8FF] text-[#007A9E]'
                : 'text-slate-600 hover:bg-slate-50 hover:text-[#0B0B0F]'
            }`}
          >
            <Link2 className="w-4 h-4 shrink-0" />
            <span>{t.dashboard.tabs.links}</span>
            <span className="ms-auto text-xs tabular-nums text-slate-400">{links.length}</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('qr')}
            className={`flex items-center gap-3 px-3.5 py-2.5 min-h-[44px] rounded-lg text-sm font-semibold transition-colors text-start cursor-pointer ${
              tab === 'qr'
                ? 'bg-[#E6F8FF] text-[#007A9E]'
                : 'text-slate-600 hover:bg-slate-50 hover:text-[#0B0B0F]'
            }`}
          >
            <QrCode className="w-4 h-4 shrink-0" />
            <span>{t.dashboard.tabs.qr}</span>
          </button>
        </aside>

        {/* Mobile / Tablet Segmented Tabs */}
        <div className="lg:hidden bg-white border-b border-slate-200 px-3 py-2 flex items-center gap-1 overflow-x-auto">
          {(['profile', 'links', 'qr', 'preview'] as TabId[]).map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`px-3.5 py-2 min-h-[40px] rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                tab === id
                  ? 'bg-[#0B0B0F] text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {t.dashboard.tabs[id]}
            </button>
          ))}
        </div>

        {/* Main Workspace */}
        <main className="flex-1 min-w-0 p-4 sm:p-8">
          {!canEdit && (
            <div className="mb-6 bg-amber-50 border border-amber-200 rounded-2xl p-5">
              <h2 className="text-base font-bold text-amber-900">{t.dashboard.inactiveTitle}</h2>
              <p className="mt-1 text-sm text-amber-800 leading-relaxed">{t.dashboard.inactiveBody}</p>
            </div>
          )}

          {!profile ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center">
              <h1 className="text-xl font-bold text-[#0B0B0F]">
                {isAdmin ? t.admin.title : t.dashboard.title}
              </h1>
              <p className="mt-2 text-sm text-slate-600 max-w-md mx-auto">
                {isAdmin
                  ? 'Create a customer account from the Admin Console to manage profiles.'
                  : 'Your business profile is being prepared by the Smartly Tech administrator.'}
              </p>
              {isAdmin && (
                <Link
                  to="/admin"
                  className="mt-5 inline-flex items-center justify-center px-5 py-2.5 rounded-lg bg-[#00C2FF] text-[#0B0B0F] text-sm font-semibold hover:bg-[#00A9DB] transition-colors"
                >
                  {t.nav.admin}
                </Link>
              )}
            </div>
          ) : (
            <>
              {/* PROFILE TAB */}
              {tab === 'profile' && (
                <div className="max-w-2xl space-y-6">
                  <div>
                    <h1 className="text-xl sm:text-2xl font-bold text-[#0B0B0F]">
                      {t.dashboard.profile.heading}
                    </h1>
                    <p className="mt-1 text-sm text-slate-600">{t.dashboard.profile.subtitle}</p>
                  </div>

                  <form
                    onSubmit={handleSaveProfile}
                    className="bg-white border border-slate-200 rounded-2xl p-6 space-y-6"
                  >
                    {/* Logo Upload */}
                    <div>
                      <label className="block text-sm font-semibold text-[#0B0B0F] mb-2">
                        {t.dashboard.profile.logoLabel}
                      </label>
                      <div className="flex items-center gap-4">
                        <div className="w-20 h-20 rounded-2xl border border-slate-200 bg-[#F5F6F8] overflow-hidden flex items-center justify-center shrink-0">
                          {logoUrl ? (
                            <img
                              src={logoUrl}
                              alt={businessName || profile.username}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <Store className="w-7 h-7 text-slate-400" />
                          )}
                        </div>
                        <div className="space-y-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <input
                              ref={fileInputRef}
                              type="file"
                              accept="image/*"
                              onChange={handleLogoFileChange}
                              className="hidden"
                            />
                            <button
                              type="button"
                              disabled={!canEdit || uploadingLogo}
                              onClick={() => fileInputRef.current?.click()}
                              className="inline-flex items-center gap-2 px-4 py-2 min-h-[40px] rounded-lg border border-slate-300 bg-white text-sm font-semibold text-[#0B0B0F] hover:bg-slate-50 disabled:opacity-50 transition-colors cursor-pointer"
                            >
                              <ImagePlus className="w-4 h-4" />
                              <span>
                                {uploadingLogo
                                  ? t.dashboard.profile.uploadingLogo
                                  : t.dashboard.profile.uploadLogo}
                              </span>
                            </button>
                            {logoUrl && (
                              <button
                                type="button"
                                disabled={!canEdit}
                                onClick={() => setLogoUrl('')}
                                className="px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                              >
                                {t.dashboard.profile.removeLogo}
                              </button>
                            )}
                          </div>
                          <p className="text-xs text-slate-500">{t.dashboard.profile.logoHint}</p>
                        </div>
                      </div>
                      {profileErrors.logoUrl && (
                        <p className="mt-1.5 text-xs text-red-600">{profileErrors.logoUrl}</p>
                      )}
                    </div>

                    {/* Cover Image */}
                    <div>
                      <label className="block text-sm font-semibold text-[#0B0B0F] mb-2">
                        {t.dashboard.profile.coverLabel}
                      </label>
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
                        <div className="relative h-24 w-full sm:w-56 shrink-0 overflow-hidden rounded-2xl border border-slate-200 bg-[#0B0B0F] flex items-center justify-center">
                          {coverUrl ? (
                            <>
                              <img
                                src={coverUrl}
                                alt={t.dashboard.profile.coverLabel}
                                className="absolute inset-0 h-full w-full object-cover opacity-80"
                              />
                              <div className="absolute inset-0 bg-[#0B0B0F]/50" />
                              <span className="relative text-[11px] font-medium text-white/80">
                                {t.dashboard.profile.coverPreviewNote}
                              </span>
                            </>
                          ) : (
                            <div className="flex flex-col items-center gap-1 text-white/50">
                              <ImagePlus className="w-5 h-5" />
                              <span className="text-[11px]">{t.dashboard.profile.coverEmpty}</span>
                            </div>
                          )}
                        </div>
                        <div className="space-y-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <input
                              ref={coverInputRef}
                              type="file"
                              accept="image/*"
                              onChange={handleCoverFileChange}
                              className="hidden"
                            />
                            <button
                              type="button"
                              disabled={!canEdit || uploadingCover}
                              onClick={() => coverInputRef.current?.click()}
                              className="inline-flex items-center gap-2 px-4 py-2 min-h-[40px] rounded-lg border border-slate-300 bg-white text-sm font-semibold text-[#0B0B0F] hover:bg-slate-50 disabled:opacity-50 transition-colors cursor-pointer"
                            >
                              <ImagePlus className="w-4 h-4" />
                              <span>
                                {uploadingCover
                                  ? t.dashboard.profile.uploadingCover
                                  : t.dashboard.profile.uploadCover}
                              </span>
                            </button>
                            {coverUrl && (
                              <button
                                type="button"
                                disabled={!canEdit}
                                onClick={() => {
                                  setCoverUrl('');
                                  setProfileErrors((prev) => ({ ...prev, coverUrl: undefined }));
                                }}
                                className="px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                              >
                                {t.dashboard.profile.removeCover}
                              </button>
                            )}
                          </div>
                          <p className="text-xs text-slate-500">{t.dashboard.profile.coverHint}</p>
                        </div>
                      </div>
                      {profileErrors.coverUrl && (
                        <p className="mt-1.5 text-xs text-red-600">{profileErrors.coverUrl}</p>
                      )}
                    </div>

                    {/* Business Name */}
                    <div>
                      <label htmlFor="prof-name" className="block text-sm font-semibold text-[#0B0B0F] mb-1.5">
                        {t.dashboard.profile.businessNameLabel}
                      </label>
                      <input
                        id="prof-name"
                        type="text"
                        disabled={!canEdit}
                        maxLength={VALIDATION_LIMITS.BUSINESS_NAME_MAX}
                        value={businessName}
                        onChange={(e) => {
                          setBusinessName(e.target.value);
                          setProfileErrors((prev) => ({ ...prev, businessName: undefined }));
                        }}
                        placeholder={t.dashboard.profile.businessNamePlaceholder}
                        className="w-full min-h-[44px] px-3.5 rounded-lg border border-slate-300 text-sm text-[#0B0B0F] disabled:bg-slate-50"
                      />
                      {profileErrors.businessName && (
                        <p className="mt-1.5 text-xs text-red-600">{profileErrors.businessName}</p>
                      )}
                    </div>

                    {/* Description */}
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label htmlFor="prof-desc" className="block text-sm font-semibold text-[#0B0B0F]">
                          {t.dashboard.profile.descriptionLabel}
                        </label>
                        <span className="text-xs text-slate-400 tabular-nums">
                          {description.length}/{VALIDATION_LIMITS.DESCRIPTION_MAX}
                        </span>
                      </div>
                      <textarea
                        id="prof-desc"
                        rows={4}
                        disabled={!canEdit}
                        maxLength={VALIDATION_LIMITS.DESCRIPTION_MAX}
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        placeholder={t.dashboard.profile.descriptionPlaceholder}
                        className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-[#0B0B0F] leading-relaxed disabled:bg-slate-50 resize-y"
                      />
                    </div>

                    {/* Default Public Profile Language */}
                    <div>
                      <label htmlFor="prof-lang" className="block text-sm font-semibold text-[#0B0B0F] mb-1.5">
                        {t.dashboard.profile.languageLabel}
                      </label>
                      <select
                        id="prof-lang"
                        disabled={!canEdit}
                        value={profileLang}
                        onChange={(e) => setProfileLang(e.target.value as Language)}
                        className="w-full min-h-[44px] px-3.5 rounded-lg border border-slate-300 bg-white text-sm text-[#0B0B0F] disabled:bg-slate-50"
                      >
                        <option value="en">{t.dashboard.profile.langEn}</option>
                        <option value="ar">{t.dashboard.profile.langAr}</option>
                      </select>
                    </div>

                    {/* Read-Only Permanent URL */}
                    <div className="pt-4 border-t border-slate-100">
                      <p className="text-xs font-semibold text-slate-500">
                        {t.dashboard.profile.permanentUrlLabel}
                      </p>
                      <p className="mt-1 font-mono text-sm font-medium text-[#0B0B0F]" dir="ltr">
                        {getDisplayDomainUrl(profile.username)}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        {t.dashboard.profile.permanentUrlHint}
                      </p>
                    </div>

                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={!canEdit || savingProfile}
                        className="px-6 py-2.5 min-h-[44px] rounded-lg bg-[#00C2FF] text-[#0B0B0F] text-sm font-semibold hover:bg-[#00A9DB] disabled:opacity-50 transition-colors cursor-pointer"
                      >
                        {savingProfile
                          ? t.dashboard.profile.savingBtn
                          : t.dashboard.profile.saveBtn}
                      </button>
                    </div>
                  </form>
                </div>
              )}

              {/* LINKS TAB */}
              {tab === 'links' && (
                <div className="max-w-2xl space-y-6">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <h1 className="text-xl sm:text-2xl font-bold text-[#0B0B0F]">
                        {t.dashboard.links.heading}
                      </h1>
                      <p className="mt-1 text-sm text-slate-600">{t.dashboard.links.subtitle}</p>
                    </div>
                    <button
                      type="button"
                      disabled={!canEdit}
                      onClick={() => openAddLinkModal('whatsapp')}
                      className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[42px] rounded-lg bg-[#00C2FF] text-[#0B0B0F] text-sm font-semibold hover:bg-[#00A9DB] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      <span>{t.dashboard.links.addBtn}</span>
                    </button>
                  </div>

                  {/* Quick Add Platform Grid */}
                  <div>
                    <p className="text-xs font-semibold text-slate-500 mb-2.5">
                      {t.dashboard.links.quickAddHeading}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {PLATFORMS.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          disabled={!canEdit}
                          onClick={() => openAddLinkModal(p.id)}
                          className="inline-flex items-center gap-2 px-3 py-2 min-h-[38px] rounded-lg bg-white border border-slate-200 hover:border-[#00C2FF] hover:bg-[#E6F8FF]/40 text-xs font-semibold text-[#0B0B0F] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <PlatformIcon platform={p.id} className="h-4 w-4" />
                          <span>{p.labelEn}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Sortable Links List */}
                  {links.length === 0 ? (
                    <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center">
                      <Link2 className="w-9 h-9 text-slate-300 mx-auto" />
                      <h2 className="mt-3 text-base font-bold text-[#0B0B0F]">
                        {t.dashboard.links.emptyTitle}
                      </h2>
                      <p className="mt-1 text-sm text-slate-600 max-w-sm mx-auto">
                        {t.dashboard.links.emptyBody}
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      <p className="text-xs text-slate-500">{t.dashboard.links.dragHint}</p>
                      {links.map((link, index) => {
                        return (
                          <div
                            key={link.id}
                            draggable={canEdit}
                            onDragStart={() => handleDragStart(index)}
                            onDragOver={handleDragOver}
                            onDrop={() => handleDrop(index)}
                            className={`bg-white border rounded-xl p-3.5 sm:p-4 transition-all ${
                              dragIndex === index
                                ? 'border-[#00C2FF] opacity-60'
                                : 'border-slate-200 hover:border-slate-300'
                            } ${!link.isActive ? 'opacity-70' : ''}`}
                          >
                            <div className="flex items-center gap-3">
                              <span
                                className="text-slate-400 cursor-grab active:cursor-grabbing shrink-0 hidden sm:flex"
                                aria-hidden="true"
                              >
                                <GripVertical className="w-4 h-4" />
                              </span>

                              <span
                                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                                style={{
                                  backgroundColor: getPlatformTileColor(link.platform),
                                  color: '#0B0B0F',
                                }}
                              >
                                <PlatformIcon platform={link.platform} className="h-[22px] w-[22px]" />
                              </span>

                              <div className="flex-1 min-w-0">
                                <p className="text-sm font-semibold text-[#0B0B0F] truncate">
                                  {link.title}
                                </p>
                                <div className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500">
                                  <span>{getPlatformLabel(link.platform)}</span>
                                  <span aria-hidden="true">·</span>
                                  <span>
                                    {link.isActive
                                      ? t.dashboard.links.active
                                      : t.dashboard.links.hidden}
                                  </span>
                                </div>
                              </div>

                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  disabled={!canEdit || index === 0}
                                  onClick={() => applyReorder(index, index - 1)}
                                  aria-label={`${t.dashboard.links.moveUp} ${link.title}`}
                                  className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
                                >
                                  <ArrowUp className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  disabled={!canEdit || index === links.length - 1}
                                  onClick={() => applyReorder(index, index + 1)}
                                  aria-label={`${t.dashboard.links.moveDown} ${link.title}`}
                                  className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
                                >
                                  <ArrowDown className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  disabled={!canEdit}
                                  onClick={() => handleToggleLink(link)}
                                  aria-label={`${link.isActive ? t.dashboard.links.hidden : t.dashboard.links.active} ${link.title}`}
                                  className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 cursor-pointer"
                                >
                                  {link.isActive ? (
                                    <Eye className="w-4 h-4 text-[#007A9E]" />
                                  ) : (
                                    <EyeOff className="w-4 h-4" />
                                  )}
                                </button>
                                <button
                                  type="button"
                                  disabled={!canEdit}
                                  onClick={() => openEditLinkModal(link)}
                                  aria-label={`${t.dashboard.links.edit} ${link.title}`}
                                  className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 hover:text-[#0B0B0F] cursor-pointer"
                                >
                                  <Pencil className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  disabled={!canEdit}
                                  onClick={() => setConfirmDeleteId(link.id)}
                                  aria-label={`${t.dashboard.links.delete} ${link.title}`}
                                  className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </div>

                            {confirmDeleteId === link.id && (
                              <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
                                <span className="text-xs font-medium text-red-700">
                                  {t.dashboard.links.confirmDelete}
                                </span>
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(null)}
                                    className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                                  >
                                    {t.dashboard.links.cancel}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteLink(link.id)}
                                    className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-red-600 text-white hover:bg-red-700 cursor-pointer"
                                  >
                                    {t.dashboard.links.delete}
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* QR & NFC TAB */}
              {tab === 'qr' && (
                <div className="max-w-2xl">
                  <QrCodeCard username={profile.username} businessName={businessName} />
                </div>
              )}

              {/* MOBILE PREVIEW TAB */}
              {tab === 'preview' && (
                <div className="flex justify-center">
                  <div className="w-full max-w-[390px] rounded-[2rem] border border-slate-200 bg-white shadow-sm overflow-hidden">
                    <PublicProfileView
                      profile={draftProfile}
                      links={links}
                      compactPreview
                      displayLang={profileLang}
                    />
                  </div>
                </div>
              )}
            </>
          )}
        </main>

        {/* Live Preview Side Panel (Desktop xl+) */}
        {profile && (
          <aside className="hidden xl:flex flex-col w-[410px] shrink-0 border-s border-slate-200 bg-slate-50/70 p-6">
            <div className="flex items-center justify-between mb-4">
              <span className="text-sm font-bold text-[#0B0B0F]">{t.dashboard.previewLabel}</span>
              <span className="text-xs text-slate-500">{t.dashboard.previewHint}</span>
            </div>
            <div className="sticky top-22 rounded-[2rem] border border-slate-200 bg-white shadow-md overflow-hidden max-h-[calc(100vh-120px)] overflow-y-auto">
              <PublicProfileView
                profile={draftProfile}
                links={links}
                compactPreview
                displayLang={profileLang}
              />
            </div>
          </aside>
        )}
      </div>

      <LinkModal
        open={linkModalOpen}
        initialPlatform={modalInitialPlatform}
        editingLink={editingLink}
        saving={savingLink}
        onClose={() => setLinkModalOpen(false)}
        onSave={handleSaveLink}
      />
    </div>
  );
}

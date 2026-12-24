import { useEffect, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import type { LinkRecord, PlatformId } from '../types/models';
import { getPlatformLabel, PLATFORM_CATEGORIES, PLATFORM_MAP, PLATFORMS } from '../utils/platforms';
import { getPlatformTileColor } from './brandMarks';
import { formatPlatformUrl, validateLinkInput, VALIDATION_LIMITS, type LinkUrlErrorCode } from '../utils/validation';
import { PlatformIcon } from './PlatformIcon';

interface LinkModalProps {
  open: boolean;
  initialPlatform?: PlatformId;
  editingLink?: LinkRecord | null;
  saving?: boolean;
  onClose: () => void;
  onSave: (payload: {
    platform: PlatformId;
    title: string;
    url: string;
    isActive: boolean;
  }) => Promise<void>;
}

export function LinkModal({
  open,
  initialPlatform = 'whatsapp',
  editingLink,
  saving = false,
  onClose,
  onSave,
}: LinkModalProps) {
  const { language, t } = useLanguage();
  const [platform, setPlatform] = useState<PlatformId>(initialPlatform);
  const [title, setTitle] = useState('');
  const [rawUrl, setRawUrl] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [errors, setErrors] = useState<{ title?: string; url?: string }>({});
  const [urlError, setUrlError] = useState<LinkUrlErrorCode | undefined>(undefined);

  useEffect(() => {
    if (!open) return;
    if (editingLink) {
      setPlatform(editingLink.platform);
      setTitle(editingLink.title);
      setRawUrl(editingLink.url);
      setIsActive(editingLink.isActive);
    } else {
      setPlatform(initialPlatform);
      setTitle(getPlatformLabel(initialPlatform, language));
      setRawUrl('');
      setIsActive(true);
    }
    setErrors({});
    setUrlError(undefined);
  }, [open, editingLink, initialPlatform, language]);

  if (!open) return null;

  const meta = PLATFORM_MAP[platform];
  const formattedPreview = formatPlatformUrl(platform, rawUrl);

  const handlePlatformChange = (nextPlatform: PlatformId) => {
    const prevDefault = getPlatformLabel(platform, language);
    setPlatform(nextPlatform);
    if (!editingLink && (title.trim() === '' || title === prevDefault)) {
      setTitle(getPlatformLabel(nextPlatform, language));
    }
    setErrors({});
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const result = validateLinkInput({ platform, title, rawUrl });
    if (!result.valid) {
      setErrors(result.errors);
      setUrlError(result.urlError);
      return;
    }
    await onSave({
      platform,
      title: title.trim(),
      url: result.formattedUrl,
      isActive,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0B0B0F]/55 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="link-modal-title"
    >
      <div className="w-full max-w-lg bg-white border border-slate-200 rounded-2xl shadow-xl overflow-hidden max-h-[92vh] flex flex-col">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <h2 id="link-modal-title" className="text-lg font-bold text-[#0B0B0F]">
            {editingLink ? t.dashboard.links.modalEditTitle : t.dashboard.links.modalAddTitle}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.common.close}
            className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 hover:text-[#0B0B0F] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5 overflow-y-auto">
          {/* Platform Selection */}
          <div>
            <label htmlFor="link-platform" className="block text-sm font-semibold text-[#0B0B0F] mb-1.5">
              {t.dashboard.links.platformLabel}
            </label>
            <div className="flex items-center gap-3">
              <span
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
                style={{ backgroundColor: getPlatformTileColor(platform), color: '#0B0B0F' }}
              >
                <PlatformIcon platform={platform} className="h-6 w-6" />
              </span>
              <select
                id="link-platform"
                value={platform}
                onChange={(e) => handlePlatformChange(e.target.value as PlatformId)}
                className="flex-1 min-h-[44px] px-3.5 rounded-lg border border-slate-300 bg-white text-sm text-[#0B0B0F] font-medium"
              >
                {PLATFORM_CATEGORIES.map((category) => (
                  <optgroup
                    key={category.id}
                    label={language === 'ar' ? category.labelAr : category.labelEn}
                  >
                    {PLATFORMS.filter((p) => p.category === category.id).map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.labelEn}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </div>
          </div>

          {/* Display Title */}
          <div>
            <label htmlFor="link-title" className="block text-sm font-semibold text-[#0B0B0F] mb-1.5">
              {t.dashboard.links.titleLabel}
            </label>
            <input
              id="link-title"
              type="text"
              maxLength={VALIDATION_LIMITS.LINK_TITLE_MAX}
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                setErrors((prev) => ({ ...prev, title: undefined }));
              }}
              placeholder={t.dashboard.links.titlePlaceholder}
              className="w-full min-h-[44px] px-3.5 rounded-lg border border-slate-300 text-sm text-[#0B0B0F] placeholder:text-slate-400"
            />
            {errors.title && <p className="mt-1.5 text-xs text-red-600">{errors.title}</p>}
          </div>

          {/* URL / Handle / Number */}
          <div>
            <label htmlFor="link-url" className="block text-sm font-semibold text-[#0B0B0F] mb-1.5">
              {t.dashboard.links.urlLabel}
            </label>
            <input
              id="link-url"
              type="text"
              dir="ltr"
              maxLength={VALIDATION_LIMITS.LINK_URL_MAX}
              value={rawUrl}
              onChange={(e) => {
                setRawUrl(e.target.value);
                setErrors((prev) => ({ ...prev, url: undefined }));
                setUrlError(undefined);
              }}
              onPaste={(e) => {
                // InstaPay and similar apps copy a whole share block; keep the link only.
                const pasted = e.clipboardData.getData('text');
                if (!pasted || !/\s/.test(pasted.trim())) return;
                const cleaned = formatPlatformUrl(platform, pasted);
                if (!cleaned) return;
                e.preventDefault();
                setRawUrl(cleaned);
                setErrors((prev) => ({ ...prev, url: undefined }));
                setUrlError(undefined);
              }}
              placeholder={language === 'ar' ? meta.placeholderAr : meta.placeholderEn}
              className="w-full min-h-[44px] px-3.5 rounded-lg border border-slate-300 text-sm font-mono text-[#0B0B0F] placeholder:text-slate-400"
            />
            {errors.url && (
              <p className="mt-1.5 text-xs text-red-600">
                {urlError === 'pastedBlock' ? t.dashboard.links.urlPastedBlock : t.dashboard.links.urlInvalid}
              </p>
            )}
            {formattedPreview && !errors.url && (
              <p className="mt-1.5 text-xs text-slate-500 break-all">
                <span>{t.dashboard.links.formattedPreview} </span>
                <span className="font-mono text-[#0B0B0F]" dir="ltr">
                  {formattedPreview}
                </span>
              </p>
            )}
          </div>

          {/* Active toggle */}
          <label className="flex items-center justify-between gap-4 py-2 cursor-pointer">
            <span className="text-sm font-medium text-[#0B0B0F]">
              {t.dashboard.links.activeToggleLabel}
            </span>
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="w-5 h-5 accent-[#00C2FF] rounded cursor-pointer"
            />
          </label>

          <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 min-h-[42px] rounded-lg border border-slate-300 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
            >
              {t.dashboard.links.cancel}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 min-h-[42px] rounded-lg bg-[#00C2FF] text-[#0B0B0F] text-sm font-semibold hover:bg-[#00A9DB] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {saving ? t.dashboard.links.savingLinkBtn : t.dashboard.links.saveLinkBtn}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

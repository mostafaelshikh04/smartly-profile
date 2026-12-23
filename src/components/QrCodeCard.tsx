import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, Download, ExternalLink, Smartphone } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { buildPublicProfileUrl, getDisplayDomainUrl } from '../utils/validation';
import { getBasePath } from '../utils/validation';

interface QrCodeCardProps {
  username: string;
  businessName: string;
}

export function QrCodeCard({ username, businessName }: QrCodeCardProps) {
  const { t } = useLanguage();
  const [pngDataUrl, setPngDataUrl] = useState('');
  const [copied, setCopied] = useState(false);

  // Always the domain the app is actually served on: deploy anywhere and the
  // QR code, the copy button and the share link follow.
  const publicUrl = buildPublicProfileUrl(username, window.location.origin);
  const displayUrl = getDisplayDomainUrl(username);

  useEffect(() => {
    let active = true;
    async function generate() {
      try {
        const png = await QRCode.toDataURL(publicUrl, {
          errorCorrectionLevel: 'M',
          margin: 4,
          width: 800,
          color: { dark: '#0B0B0F', light: '#FFFFFF' },
        });
        if (active) {
          setPngDataUrl(png);
        }
      } catch (err) {
        console.error('QR generation failed:', err);
      }
    }
    void generate();
    return () => {
      active = false;
    };
  }, [publicUrl]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(publicUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked in restricted frame
    }
  };

  const handleDownload = () => {
    if (!pngDataUrl) return;
    const link = document.createElement('a');
    link.href = pngDataUrl;
    link.download = `smartly-${username}-qr.png`;
    link.click();
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#0B0B0F]">{t.dashboard.qr.heading}</h2>
        <p className="mt-1 text-sm text-[#4A4A55]">{t.dashboard.qr.subtitle}</p>
      </div>

      <div className="flex flex-col items-center gap-8 rounded-2xl border border-[#E3E5EA] bg-white p-6 sm:p-8 md:flex-row md:items-start">
        <div className="flex h-56 w-56 shrink-0 items-center justify-center rounded-2xl border border-[#E3E5EA] bg-white p-3">
          {pngDataUrl ? (
            <img
              src={pngDataUrl}
              alt={`QR code for ${businessName || username}`}
              className="h-full w-full object-contain"
              referrerPolicy="no-referrer"
            />
          ) : (
            <div className="h-full w-full animate-pulse rounded-lg bg-slate-100" />
          )}
        </div>

        <div className="w-full flex-1 space-y-5 text-start">
          <div>
            <p className="text-xs font-semibold text-[#6B6B78]">{t.dashboard.profile.permanentUrlLabel}</p>
            <p
              className="mt-1.5 break-all font-mono text-base font-medium text-[#0B0B0F] tabular-nums"
              dir="ltr"
            >
              {displayUrl}
            </p>
            <p className="mt-1 break-all font-mono text-xs text-[#6B6B78]" dir="ltr">
              {publicUrl}
            </p>
            <p className="mt-2 text-xs text-[#6B6B78]">{t.dashboard.qr.previewLiveNote}</p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-[#00C2FF] px-4 py-2.5 text-sm font-semibold text-[#0B0B0F] transition-colors hover:bg-[#00A9DB] cursor-pointer"
            >
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              {copied ? t.dashboard.qr.copied : t.dashboard.qr.copyBtn}
            </button>

            <button
              type="button"
              onClick={handleDownload}
              disabled={!pngDataUrl}
              className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-[#D8DBE1] bg-white px-4 py-2.5 text-sm font-semibold text-[#0B0B0F] transition-colors hover:bg-[#F5F6F8] disabled:opacity-50 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              {t.dashboard.qr.downloadPng}
            </button>

            <a
              href={`${getBasePath()}/${username}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg px-4 py-2.5 text-sm font-semibold text-[#007A9E] transition-colors hover:bg-[#E6F8FF]"
            >
              <ExternalLink className="w-4 h-4" />
              {t.dashboard.publicProfileBtn}
            </a>
          </div>

          <div className="flex items-start gap-3 border-t border-[#EDEFF2] pt-4">
            <Smartphone className="mt-0.5 h-5 w-5 shrink-0 text-[#007A9E]" />
            <div>
              <h3 className="text-sm font-semibold text-[#0B0B0F]">{t.dashboard.qr.nfcNoteTitle}</h3>
              <p className="mt-1 text-sm leading-relaxed text-[#4A4A55]">{t.dashboard.qr.nfcNoteBody}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Smartphone } from 'lucide-react';
import { Navbar } from '../components/Navbar';
import { getPlatformTileColor } from '../components/brandMarks';
import { PlatformIcon } from '../components/PlatformIcon';
import { PublicProfileView } from '../components/PublicProfileView';
import { useLanguage } from '../contexts/LanguageContext';
import type { Language, LinkRecord } from '../types/models';
import { PLATFORM_CATEGORIES, PLATFORMS } from '../utils/platforms';
import { getBasePath } from '../utils/validation';

const HERO_IMAGE = `${getBasePath()}/src/assets/images/hero_nfc_stand_1798024915785.jpg`;

const EXAMPLE_LINKS_EN: LinkRecord[] = [
  { id: 'ex-wa', uid: 'example', platform: 'whatsapp', title: 'WhatsApp', url: 'https://wa.me/201001234567', icon: 'whatsapp', isActive: true, displayOrder: 0 },
  { id: 'ex-ph', uid: 'example', platform: 'phone', title: 'Call Us', url: 'tel:+201001234567', icon: 'phone', isActive: true, displayOrder: 1 },
  { id: 'ex-map', uid: 'example', platform: 'google_maps', title: 'Directions', url: 'https://maps.google.com', icon: 'google_maps', isActive: true, displayOrder: 2 },
  { id: 'ex-rev', uid: 'example', platform: 'google_reviews', title: 'Leave a Google Review', url: 'https://g.page/r/example/review', icon: 'google_reviews', isActive: true, displayOrder: 3 },
  { id: 'ex-ipn', uid: 'example', platform: 'instapay', title: 'Pay with InstaPay', url: 'https://ipn.eg', icon: 'instapay', isActive: true, displayOrder: 4 },
  { id: 'ex-ig', uid: 'example', platform: 'instagram', title: 'Instagram', url: 'https://instagram.com', icon: 'instagram', isActive: true, displayOrder: 5 },
];

const EXAMPLE_LINKS_AR: LinkRecord[] = [
  { id: 'ex-wa-ar', uid: 'example', platform: 'whatsapp', title: 'واتساب', url: 'https://wa.me/201001234567', icon: 'whatsapp', isActive: true, displayOrder: 0 },
  { id: 'ex-ph-ar', uid: 'example', platform: 'phone', title: 'اتصل بنا', url: 'tel:+201001234567', icon: 'phone', isActive: true, displayOrder: 1 },
  { id: 'ex-map-ar', uid: 'example', platform: 'google_maps', title: 'الموقع على الخريطة', url: 'https://maps.google.com', icon: 'google_maps', isActive: true, displayOrder: 2 },
  { id: 'ex-rev-ar', uid: 'example', platform: 'google_reviews', title: 'قيّمنا على جوجل', url: 'https://g.page/r/example/review', icon: 'google_reviews', isActive: true, displayOrder: 3 },
  { id: 'ex-ipn-ar', uid: 'example', platform: 'instapay', title: 'الدفع عبر إنستاباي', url: 'https://ipn.eg', icon: 'instapay', isActive: true, displayOrder: 4 },
  { id: 'ex-ig-ar', uid: 'example', platform: 'instagram', title: 'إنستجرام', url: 'https://instagram.com', icon: 'instagram', isActive: true, displayOrder: 5 },
];

export function LandingPage() {
  const { language, t } = useLanguage();
  const [heroImgError, setHeroImgError] = useState(false);
  const [previewLang, setPreviewLang] = useState<Language>(language);

  useEffect(() => {
    setPreviewLang(language);
  }, [language]);

  const exampleProfile =
    previewLang === 'ar'
      ? {
          username: 'nileroastery',
          businessName: 'محمصة النيل للقهوة',
          description: 'قهوة مختصة محمصة طازجة يومياً · المعادي، القاهرة',
          logoUrl: '',
          language: 'ar' as const,
        }
      : {
          username: 'nileroastery',
          businessName: 'Nile Roastery Coffee',
          description: 'Specialty coffee roasted fresh daily · Maadi, Cairo',
          logoUrl: '',
          language: 'en' as const,
        };

  return (
    <div className="min-h-screen bg-[#F5F6F8] text-[#0B0B0F] flex flex-col">
      <Navbar />

      <main className="flex-1">
        {/* Hero Split Section */}
        <section className="bg-white border-b border-slate-200">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-14 sm:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-sm font-semibold text-[#007A9E]">{t.hero.kicker}</p>
              <h1 className="mt-3 text-4xl sm:text-5xl font-bold text-[#0B0B0F] leading-[1.12] tracking-tight [text-wrap:balance]">
                {t.hero.title}
              </h1>
              <p className="mt-5 text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl">
                {t.hero.subtitle}
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <Link
                  to="/login"
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 min-h-[48px] rounded-xl bg-[#00C2FF] text-[#0B0B0F] text-sm font-semibold hover:bg-[#00A9DB] transition-colors whitespace-nowrap shrink-0"
                >
                  <span>{t.hero.primaryCta}</span>
                  <ArrowRight className="w-4 h-4 rtl:-scale-x-100" />
                </Link>
                <a
                  href="#how-it-works"
                  className="inline-flex items-center justify-center px-6 py-3 min-h-[48px] rounded-xl border border-slate-300 bg-white text-[#0B0B0F] text-sm font-semibold hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
                >
                  {t.hero.secondaryCta}
                </a>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="relative h-[340px] sm:h-[440px] lg:h-full lg:min-h-[420px] rounded-2xl overflow-hidden bg-gradient-to-br from-[#0B0B0F] to-[#1C1C24] border border-[#E3E5EA]">
                {!heroImgError ? (
                  <img
                    src={HERO_IMAGE}
                    alt={t.hero.imageAlt}
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgError(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center text-white">
                    <Smartphone className="w-12 h-12 text-[#4FD3FF]" />
                    <p className="mt-4 text-lg font-semibold">{t.brand}</p>
                    <p className="mt-1 text-sm text-white/75">{t.hero.kicker}</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section id="how-it-works" className="max-w-6xl mx-auto px-4 sm:px-6 py-16 sm:py-22">
          <div className="max-w-2xl">
            <h2 className="text-2xl sm:text-3xl font-bold text-[#0B0B0F] tracking-tight [text-wrap:balance]">
              {t.steps.heading}
            </h2>
            <p className="mt-2.5 text-base text-slate-600">{t.steps.subtitle}</p>
          </div>

          <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-6">
            {t.steps.items.map((step) => (
              <div
                key={step.title}
                className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-7"
              >
                <h3 className="text-base font-bold text-[#0B0B0F]">{step.title}</h3>
                <p className="mt-2.5 text-sm text-slate-600 leading-relaxed">{step.body}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Platforms Directory */}
        <section id="platforms" className="bg-white border-y border-slate-200">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-16 sm:py-22">
            <div className="max-w-2xl">
              <h2 className="text-2xl sm:text-3xl font-bold text-[#0B0B0F] tracking-tight [text-wrap:balance]">
                {t.platformsSection.heading}
              </h2>
              <p className="mt-2.5 text-base text-slate-600">{t.platformsSection.subtitle}</p>
            </div>

            <div className="mt-10 space-y-8">
              {PLATFORM_CATEGORIES.map((category) => (
                <div key={category.id}>
                  <h3 className="text-sm font-semibold text-slate-500 mb-4">
                    {language === 'ar' ? category.labelAr : category.labelEn}
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
                    {PLATFORMS.filter((p) => p.category === category.id).map((platform) => (
                      <div
                        key={platform.id}
                        className="flex items-center gap-3 px-4 py-3 rounded-xl border border-slate-200 bg-[#F5F6F8]"
                      >
                        <span
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                          style={{ backgroundColor: getPlatformTileColor(platform.id), color: '#0B0B0F' }}
                        >
                          <PlatformIcon platform={platform.id} className="h-[18px] w-[18px]" />
                        </span>
                        <span className="text-sm font-semibold text-[#0B0B0F] truncate">
                          {platform.labelEn}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Interactive Example Profile */}
        <section id="example-profile" className="max-w-6xl mx-auto px-4 sm:px-6 py-16 sm:py-22">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-5 space-y-5">
              <p className="text-sm font-semibold text-[#007A9E]">{t.hero.exampleBadge}</p>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#0B0B0F] tracking-tight [text-wrap:balance]">
                {language === 'ar'
                  ? 'هكذا تظهر صفحتك على هاتف عميلك'
                  : 'Designed for every phone screen'}
              </h2>
              <p className="text-base text-slate-600 leading-relaxed">
                {language === 'ar'
                  ? 'صفحة سريعة التحميل بواجهة عربية وإنجليزية كاملة، وأزرار واضحة للتواصل والتقييم والدفع.'
                  : 'Fast-loading public business pages supporting both English LTR and Arabic RTL with crisp rounded buttons.'}
              </p>

              {/* Interactive preview language segmented control */}
              <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-200/70">
                <button
                  type="button"
                  onClick={() => setPreviewLang('en')}
                  className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    previewLang === 'en'
                      ? 'bg-white text-[#0B0B0F] shadow-xs'
                      : 'text-slate-600 hover:text-[#0B0B0F]'
                  }`}
                >
                  English (LTR)
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewLang('ar')}
                  className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    previewLang === 'ar'
                      ? 'bg-white text-[#0B0B0F] shadow-xs'
                      : 'text-slate-600 hover:text-[#0B0B0F]'
                  }`}
                >
                  العربية (RTL)
                </button>
              </div>
            </div>

            <div className="lg:col-span-7 flex justify-center">
              <div className="w-full max-w-[390px] rounded-[2rem] border border-slate-200 bg-white shadow-lg overflow-hidden">
                <PublicProfileView
                  profile={exampleProfile}
                  links={previewLang === 'ar' ? EXAMPLE_LINKS_AR : EXAMPLE_LINKS_EN}
                  compactPreview
                  displayLang={previewLang}
                  showShare={false}
                />
              </div>
            </div>
          </div>
        </section>

        {/* Bottom Navy CTA Band */}
        <section className="bg-[#0B0B0F] text-white">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-14 sm:py-16 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div className="max-w-xl">
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">{t.ctaBand.title}</h2>
              <p className="mt-2.5 text-sm sm:text-base text-slate-300 leading-relaxed">
                {t.ctaBand.subtitle}
              </p>
            </div>
            <Link
              to="/login"
              className="inline-flex items-center justify-center gap-2 px-6 py-3 min-h-[48px] rounded-xl bg-[#00C2FF] text-[#0B0B0F] text-sm font-semibold hover:bg-[#4FD3FF] transition-colors whitespace-nowrap shrink-0"
            >
              <span>{t.ctaBand.button}</span>
              <ArrowRight className="w-4 h-4 rtl:-scale-x-100" />
            </Link>
          </div>
        </section>
      </main>

      <footer className="bg-white border-t border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <span>{t.footer.note}</span>
          <span>© {new Date().getFullYear()} {t.brand}</span>
        </div>
      </footer>
    </div>
  );
}

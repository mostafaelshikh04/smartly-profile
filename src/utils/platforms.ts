import type { PlatformCategory, PlatformId, PlatformMeta } from '../types/models';

export const PLATFORMS: PlatformMeta[] = [
  // Social Media
  {
    id: 'facebook',
    category: 'social',
    labelEn: 'Facebook',
    labelAr: 'فيسبوك',
    placeholderEn: 'https://facebook.com/yourpage',
    placeholderAr: 'https://facebook.com/yourpage',
    color: '#1877F2',
    bgTint: '#EDF4FF',
  },
  {
    id: 'instagram',
    category: 'social',
    labelEn: 'Instagram',
    labelAr: 'إنستجرام',
    placeholderEn: '@yourbusiness or profile URL',
    placeholderAr: '@yourbusiness أو رابط الحساب',
    color: '#E1306C',
    bgTint: '#FDF0F5',
  },
  {
    id: 'tiktok',
    category: 'social',
    labelEn: 'TikTok',
    labelAr: 'تيك توك',
    placeholderEn: '@yourbusiness or profile URL',
    placeholderAr: '@yourbusiness أو رابط الحساب',
    color: '#0B0B0F',
    bgTint: '#F2F3F5',
  },
  {
    id: 'youtube',
    category: 'social',
    labelEn: 'YouTube',
    labelAr: 'يوتيوب',
    placeholderEn: 'https://youtube.com/@yourchannel',
    placeholderAr: 'https://youtube.com/@yourchannel',
    color: '#FF0000',
    bgTint: '#FFF1F1',
  },
  {
    id: 'linkedin',
    category: 'social',
    labelEn: 'LinkedIn',
    labelAr: 'لينكدإن',
    placeholderEn: 'https://linkedin.com/company/yourcompany',
    placeholderAr: 'https://linkedin.com/company/yourcompany',
    color: '#0A66C2',
    bgTint: '#EDF4FC',
  },
  {
    id: 'snapchat',
    category: 'social',
    labelEn: 'Snapchat',
    labelAr: 'سناب شات',
    placeholderEn: '@yourusername or add URL',
    placeholderAr: '@yourusername أو رابط الإضافة',
    color: '#B45309',
    bgTint: '#FEFCE8',
  },
  {
    id: 'x',
    category: 'social',
    labelEn: 'X',
    labelAr: 'إكس',
    placeholderEn: '@yourhandle or profile URL',
    placeholderAr: '@yourhandle أو رابط الحساب',
    color: '#0B0B0F',
    bgTint: '#F2F3F5',
  },

  // Contact
  {
    id: 'telegram',
    category: 'social',
    labelEn: 'Telegram',
    labelAr: 'تليجرام',
    placeholderEn: '@yourchannel or t.me link',
    placeholderAr: '@yourchannel أو رابط t.me',
    color: '#26A5E4',
    bgTint: '#EAF7FE',
  },
  {
    id: 'whatsapp',
    category: 'contact',
    labelEn: 'WhatsApp',
    labelAr: 'واتساب',
    placeholderEn: '+201001234567 or wa.me link',
    placeholderAr: '+201001234567 أو رابط wa.me',
    color: '#16A34A',
    bgTint: '#F0FDF4',
  },
  {
    id: 'phone',
    category: 'contact',
    labelEn: 'Phone',
    labelAr: 'هاتف',
    placeholderEn: '+201001234567',
    placeholderAr: '+201001234567',
    color: '#007A9E',
    bgTint: '#E6F8FF',
  },
  {
    id: 'email',
    category: 'contact',
    labelEn: 'Email',
    labelAr: 'البريد الإلكتروني',
    placeholderEn: 'hello@yourbusiness.com',
    placeholderAr: 'hello@yourbusiness.com',
    color: '#0B0B0F',
    bgTint: '#F2F3F5',
  },
  {
    id: 'website',
    category: 'contact',
    labelEn: 'Website',
    labelAr: 'الموقع الإلكتروني',
    placeholderEn: 'https://yourbusiness.com',
    placeholderAr: 'https://yourbusiness.com',
    color: '#007A9E',
    bgTint: '#E6F8FF',
  },
  {
    id: 'google_maps',
    category: 'contact',
    labelEn: 'Google Maps',
    labelAr: 'خرائط جوجل',
    placeholderEn: 'https://maps.app.goo.gl/...',
    placeholderAr: 'https://maps.app.goo.gl/...',
    color: '#DC2626',
    bgTint: '#FEF2F2',
  },

  // Business
  {
    id: 'google_reviews',
    category: 'business',
    labelEn: 'Google Reviews',
    labelAr: 'تقييمات جوجل',
    placeholderEn: 'https://g.page/r/.../review',
    placeholderAr: 'https://g.page/r/.../review',
    color: '#D97706',
    bgTint: '#FFFBEB',
  },
  {
    id: 'instapay',
    category: 'business',
    labelEn: 'InstaPay',
    labelAr: 'إنستاباي',
    placeholderEn: 'https://ipn.eg/... or username@instapay',
    placeholderAr: 'https://ipn.eg/... أو username@instapay',
    color: '#6D28D9',
    bgTint: '#F5F3FF',
  },
  {
    id: 'vodafone_cash',
    category: 'business',
    labelEn: 'Vodafone Cash',
    labelAr: 'فودافون كاش',
    placeholderEn: '+201012345678',
    placeholderAr: '+201012345678',
    color: '#E60000',
    bgTint: '#FEF1F1',
  },
  {
    id: 'custom',
    category: 'business',
    labelEn: 'Custom Link',
    labelAr: 'رابط مخصص',
    placeholderEn: 'https://your-destination.com',
    placeholderAr: 'https://your-destination.com',
    color: '#0B0B0F',
    bgTint: '#F2F3F5',
  },
];

export const PLATFORM_MAP: Record<PlatformId, PlatformMeta> = PLATFORMS.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<PlatformId, PlatformMeta>
);

export const PLATFORM_CATEGORIES: { id: PlatformCategory; labelEn: string; labelAr: string }[] = [
  { id: 'social', labelEn: 'Social Media', labelAr: 'التواصل الاجتماعي' },
  { id: 'contact', labelEn: 'Contact', labelAr: 'التواصل المباشر' },
  { id: 'business', labelEn: 'Business & Payments', labelAr: 'الأعمال والروابط' },
];

/**
 * Link and app names are always English, whatever the page language: that is
 * the product spec for these profiles. Only the surrounding chrome follows the
 * language toggle.
 */
export function getPlatformLabel(id: PlatformId, _lang?: 'en' | 'ar'): string {
  const meta = PLATFORM_MAP[id];
  return meta ? meta.labelEn : id;
}

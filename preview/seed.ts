/**
 * Dev-only in-memory data for `vite.preview.config.ts`.
 *
 * The preview build swaps the Firebase SDK modules for the mocks in
 * ./mocks so the dashboard can be opened and screenshotted without a real
 * sign-in. Nothing here is part of the production build (vite.config.ts) and
 * this folder is excluded from tsc.
 */
export const DEMO_UID = 'demo-merchant-uid';
export const ADMIN_UID = 'demo-admin-uid';

type DocKey = string;

export const store = new Map<DocKey, Record<string, any>>();

const now = new Date();

store.set(`users/${DEMO_UID}`, {
  uid: DEMO_UID,
  email: 'owner@habayeb.coffee',
  role: 'customer',
  accountStatus: 'active',
  createdAt: now,
});

store.set(`admins/${ADMIN_UID}`, { email: 'admin@smartly.app', createdAt: now });

store.set(`users/${ADMIN_UID}`, {
  uid: ADMIN_UID,
  email: 'admin@smartly.app',
  role: 'admin',
  accountStatus: 'active',
  createdAt: now,
});

store.set(`slugs/mando200`, { username: 'mando200', uid: DEMO_UID, createdAt: now });

store.set(`profiles/${DEMO_UID}`, {
  uid: DEMO_UID,
  username: 'mando200',
  businessName: 'قهوة الحبايب',
  description: 'احلى قهو ف مصر',
  logoUrl: '',
  language: 'ar',
  isPublished: true,
  updatedAt: now,
});

const links = [
  { id: 'lnk_f99e59c6c3ac46cc8e18', platform: 'instagram', title: 'إنستجرام', url: 'https://www.instagram.com/momo_foot_wear/', displayOrder: 0 },
  { id: 'lnk_ee9e94744a7d438ba52c', platform: 'facebook', title: 'فيسبوك', url: 'https://www.facebook.com/share/r/1NEYRjgFbs/', displayOrder: 1 },
  { id: 'lnk_28030561f0a545759436', platform: 'website', title: 'الموقع الإلكتروني', url: 'https://www.momofootwear.com/', displayOrder: 2 },
  { id: 'lnk_9aa05c88e0544bf88acb', platform: 'google_reviews', title: 'تقييمات جوجل', url: 'https://search.google.com/local/writereview?placeid=ChIJ01O5_HsZWBQRDLNVPl4iVtA', displayOrder: 3 },
  { id: 'lnk_2a61b55481d646ddb72f', platform: 'phone', title: 'هاتف', url: 'tel:01021786430', displayOrder: 4 },
  { id: 'lnk_67d5faa2721641348430', platform: 'youtube', title: 'YouTube', url: 'https://www.youtube.com/@Darsh-o4g', displayOrder: 5 },
  { id: 'lnk_7c813827b93644f683fd', platform: 'phone', title: 'Phone', url: 'tel:01520203016', displayOrder: 6 },
];

for (const link of links) {
  store.set(`links/${link.id}`, {
    ...link,
    uid: DEMO_UID,
    icon: link.platform,
    isActive: true,
    updatedAt: now,
  });
}

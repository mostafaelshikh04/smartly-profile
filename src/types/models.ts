export type Language = 'en' | 'ar';
export type UserRole = 'customer' | 'admin';
export type AccountStatus = 'active' | 'inactive';

export type PlatformId =
  | 'facebook'
  | 'instagram'
  | 'tiktok'
  | 'youtube'
  | 'linkedin'
  | 'snapchat'
  | 'x'
  | 'telegram'
  | 'whatsapp'
  | 'phone'
  | 'email'
  | 'website'
  | 'google_maps'
  | 'google_reviews'
  | 'instapay'
  | 'vodafone_cash'
  | 'custom';

export type PlatformCategory = 'social' | 'contact' | 'business';

export interface UserRecord {
  uid: string;
  email: string;
  role: UserRole;
  accountStatus: AccountStatus;
  createdAt?: unknown;
}

export interface ProfileRecord {
  uid: string;
  username: string;
  businessName: string;
  description: string;
  logoUrl: string;
  /** Merchant-uploaded background image for the public page (inline data URL). */
  coverUrl?: string;
  language: Language;
  isPublished?: boolean;
  updatedAt?: unknown;
}

export interface SlugRecord {
  username: string;
  uid: string;
  createdAt?: unknown;
}

export interface LinkRecord {
  id: string;
  uid: string;
  platform: PlatformId;
  title: string;
  url: string;
  icon: string;
  isActive: boolean;
  displayOrder: number;
  updatedAt?: unknown;
}

export interface PlatformMeta {
  id: PlatformId;
  category: PlatformCategory;
  labelEn: string;
  labelAr: string;
  placeholderEn: string;
  placeholderAr: string;
  color: string;
  bgTint: string;
}

export interface CustomerOverview {
  user: UserRecord;
  profile: ProfileRecord | null;
}

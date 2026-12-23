import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromCache,
  getDocs,
  getDocsFromCache,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type {
  AccountStatus,
  CustomerOverview,
  Language,
  LinkRecord,
  PlatformId,
  ProfileRecord,
  SlugRecord,
  UserRecord,
  UserRole,
} from '../types/models';
import { assertProfileDocumentFits } from '../utils/image';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  getSafeLinkId,
  isValidSlug,
  isSafeCoverUrl,
  isSafeImageUrl,
  normalizeSlug,
  VALIDATION_LIMITS,
} from '../utils/validation';
import { createSecondaryAuthUser, db } from './config';
import { handleFirestoreError, OperationType } from './errors';

const ADMINS_COL = 'admins';
const USERS_COL = 'users';
const PROFILES_COL = 'profiles';
const SLUGS_COL = 'slugs';
const LINKS_COL = 'links';

export async function ensureBootstrappedAdmin(
  uid: string,
  email: string | null,
  emailVerified: boolean
): Promise<boolean> {
  if (!email || !emailVerified || email.toLowerCase() !== BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()) {
    return false;
  }

  try {
    const adminRef = doc(db, ADMINS_COL, uid);
    const adminSnap = await getDoc(adminRef);
    if (!adminSnap.exists()) {
      await setDoc(adminRef, {
        email: email.toLowerCase(),
        createdAt: serverTimestamp(),
      });
    }

    const userRef = doc(db, USERS_COL, uid);
    const userSnap = await getDoc(userRef);
    if (!userSnap.exists()) {
      await setDoc(userRef, {
        uid,
        email: email.toLowerCase(),
        role: 'admin' satisfies UserRole,
        accountStatus: 'active' satisfies AccountStatus,
        createdAt: serverTimestamp(),
      });
    }
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${ADMINS_COL}/${uid}`);
  }
}

export async function checkIsAdminDoc(uid: string): Promise<boolean> {
  try {
    const snap = await getDoc(doc(db, ADMINS_COL, uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function getUserRecord(uid: string): Promise<UserRecord | null> {
  const path = `${USERS_COL}/${uid}`;
  try {
    const snap = await getDoc(doc(db, USERS_COL, uid));
    return snap.exists() ? (snap.data() as UserRecord) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function getProfileByUid(uid: string): Promise<ProfileRecord | null> {
  const path = `${PROFILES_COL}/${uid}`;
  try {
    const snap = await getDoc(doc(db, PROFILES_COL, uid));
    return snap.exists() ? (snap.data() as ProfileRecord) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function checkSlugAvailability(rawSlug: string): Promise<boolean> {
  const slug = normalizeSlug(rawSlug);
  if (!isValidSlug(slug)) return false;
  const path = `${SLUGS_COL}/${slug}`;
  try {
    const snap = await getDoc(doc(db, SLUGS_COL, slug));
    return !snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function getPublicProfileByUsername(rawUsername: string): Promise<{
  profile: ProfileRecord | null;
  links: LinkRecord[];
}> {
  const slug = normalizeSlug(rawUsername);
  if (!isValidSlug(slug)) {
    return { profile: null, links: [] };
  }

  const slugPath = `${SLUGS_COL}/${slug}`;
  let slugData: SlugRecord | null = null;
  try {
    const slugSnap = await getDoc(doc(db, SLUGS_COL, slug));
    if (!slugSnap.exists()) {
      return { profile: null, links: [] };
    }
    slugData = slugSnap.data() as SlugRecord;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, slugPath);
  }

  const linksPath = LINKS_COL;
  const linksQuery = query(
    collection(db, LINKS_COL),
    where('uid', '==', slugData.uid),
    where('isActive', '==', true),
    limit(VALIDATION_LIMITS.MAX_LINKS_PER_PROFILE)
  );

  // Profile and links in one round trip instead of two sequential ones.
  const [profile, linksSnap] = await Promise.all([
    getProfileByUid(slugData.uid),
    getDocs(linksQuery).catch((error) => {
      handleFirestoreError(error, OperationType.LIST, linksPath);
    }),
  ]);

  if (!profile) {
    return { profile: null, links: [] };
  }

  // Hide links immediately when an admin has deactivated the account.
  if (profile.isPublished === false) {
    return { profile, links: [] };
  }

  const links = linksSnap.docs
    .map((d) => d.data() as LinkRecord)
    .sort((a, b) => a.displayOrder - b.displayOrder);
  return { profile, links };
}

/**
 * Device-cache read of a public profile. A visitor never needs a session, and a
 * repeat visit should not wait on the network: this returns whatever Firestore
 * already holds locally, or null when nothing is cached yet.
 */
export async function getCachedPublicProfileByUsername(rawUsername: string): Promise<{
  profile: ProfileRecord | null;
  links: LinkRecord[];
} | null> {
  const slug = normalizeSlug(rawUsername);
  if (!isValidSlug(slug)) return null;

  try {
    const slugSnap = await getDocFromCache(doc(db, SLUGS_COL, slug));
    if (!slugSnap.exists()) return null;
    const slugData = slugSnap.data() as SlugRecord;

    const [profileSnap, linksSnap] = await Promise.all([
      getDocFromCache(doc(db, PROFILES_COL, slugData.uid)),
      // A cached links query can miss on its own; the profile still paints and
      // the network refresh fills the links in.
      getDocsFromCache(
        query(
          collection(db, LINKS_COL),
          where('uid', '==', slugData.uid),
          where('isActive', '==', true),
          limit(VALIDATION_LIMITS.MAX_LINKS_PER_PROFILE)
        )
      ).catch(() => null),
    ]);

    if (!profileSnap.exists()) return null;
    const profile = profileSnap.data() as ProfileRecord;
    const links =
      profile.isPublished === false || !linksSnap
        ? []
        : linksSnap.docs
            .map((d) => d.data() as LinkRecord)
            .sort((a, b) => a.displayOrder - b.displayOrder);
    return { profile, links };
  } catch {
    // Nothing cached for this visitor yet.
    return null;
  }
}

export async function getLinksForOwner(uid: string): Promise<LinkRecord[]> {
  try {
    const q = query(
      collection(db, LINKS_COL),
      where('uid', '==', uid),
      orderBy('displayOrder', 'asc'),
      limit(VALIDATION_LIMITS.MAX_LINKS_PER_PROFILE)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as LinkRecord);
  } catch {
    // Fallback without orderBy index if composite index is still building
    try {
      const q = query(
        collection(db, LINKS_COL),
        where('uid', '==', uid),
        limit(VALIDATION_LIMITS.MAX_LINKS_PER_PROFILE)
      );
      const snap = await getDocs(q);
      return snap.docs
        .map((d) => d.data() as LinkRecord)
        .sort((a, b) => a.displayOrder - b.displayOrder);
    } catch (fallbackError) {
      handleFirestoreError(fallbackError, OperationType.LIST, LINKS_COL);
    }
  }
}

export async function updateProfileDetails(
  uid: string,
  updates: {
    businessName: string;
    description: string;
    logoUrl: string;
    coverUrl?: string;
    language: Language;
  }
): Promise<void> {
  const path = `${PROFILES_COL}/${uid}`;
  const logoUrl = updates.logoUrl.trim();
  if (!isSafeImageUrl(logoUrl)) {
    throw new Error('INVALID_LOGO');
  }
  const coverUrl = updates.coverUrl === undefined ? undefined : updates.coverUrl.trim();
  if (coverUrl !== undefined && !isSafeCoverUrl(coverUrl)) {
    throw new Error('INVALID_COVER');
  }
  if (
    coverUrl !== undefined &&
    logoUrl.length + coverUrl.length > VALIDATION_LIMITS.PROFILE_IMAGES_MAX_CHARS
  ) {
    throw new Error('PROFILE_DOC_TOO_LARGE');
  }
  const payload = {
    businessName: updates.businessName.trim().slice(0, VALIDATION_LIMITS.BUSINESS_NAME_MAX),
    description: updates.description.slice(0, VALIDATION_LIMITS.DESCRIPTION_MAX),
    logoUrl,
    ...(coverUrl === undefined ? {} : { coverUrl }),
    language: updates.language,
  };
  assertProfileDocumentFits(payload);
  try {
    await updateDoc(doc(db, PROFILES_COL, uid), {
      ...payload,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

/**
 * Logos live inline on the profile document as a compressed data URL
 * (see utils/image.ts). Nothing is uploaded to Firebase Storage, so the app
 * needs no paid plan and no storage bucket at all.
 */
export function validateStoredLogo(logoUrl: string): string {
  const value = logoUrl.trim();
  if (!isSafeImageUrl(value)) {
    throw new Error('INVALID_LOGO');
  }
  return value;
}

export async function createLinkRecord(params: {
  uid: string;
  platform: PlatformId;
  title: string;
  url: string;
  isActive: boolean;
  displayOrder: number;
}): Promise<LinkRecord> {
  const id = getSafeLinkId();
  const path = `${LINKS_COL}/${id}`;
  const payload = {
    id,
    uid: params.uid,
    platform: params.platform,
    title: params.title.trim().slice(0, VALIDATION_LIMITS.LINK_TITLE_MAX),
    url: params.url.trim().slice(0, VALIDATION_LIMITS.LINK_URL_MAX),
    icon: params.platform,
    isActive: params.isActive,
    displayOrder: Math.max(0, Math.min(VALIDATION_LIMITS.DISPLAY_ORDER_MAX, params.displayOrder)),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, LINKS_COL, id), payload);
    return { ...payload, updatedAt: new Date() };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateLinkRecord(
  id: string,
  updates: {
    platform: PlatformId;
    title: string;
    url: string;
    isActive: boolean;
    displayOrder: number;
  }
): Promise<void> {
  const path = `${LINKS_COL}/${id}`;
  try {
    await updateDoc(doc(db, LINKS_COL, id), {
      platform: updates.platform,
      title: updates.title.trim().slice(0, VALIDATION_LIMITS.LINK_TITLE_MAX),
      url: updates.url.trim().slice(0, VALIDATION_LIMITS.LINK_URL_MAX),
      icon: updates.platform,
      isActive: updates.isActive,
      displayOrder: Math.max(0, Math.min(VALIDATION_LIMITS.DISPLAY_ORDER_MAX, updates.displayOrder)),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleLinkActive(id: string, isActive: boolean): Promise<void> {
  const path = `${LINKS_COL}/${id}`;
  try {
    await updateDoc(doc(db, LINKS_COL, id), {
      isActive,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteLinkRecord(id: string): Promise<void> {
  const path = `${LINKS_COL}/${id}`;
  try {
    await deleteDoc(doc(db, LINKS_COL, id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function persistLinkOrders(orderedLinks: LinkRecord[]): Promise<void> {
  try {
    const batch = writeBatch(db);
    orderedLinks.forEach((link, idx) => {
      batch.update(doc(db, LINKS_COL, link.id), {
        displayOrder: idx,
        updatedAt: serverTimestamp(),
      });
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, LINKS_COL);
  }
}

// --- Admin Operations ---

export async function listAllCustomers(): Promise<CustomerOverview[]> {
  let users: UserRecord[] = [];
  let profiles: ProfileRecord[] = [];

  try {
    const userSnap = await getDocs(query(collection(db, USERS_COL), limit(200)));
    users = userSnap.docs.map((d) => d.data() as UserRecord);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, USERS_COL);
  }

  try {
    const profileSnap = await getDocs(query(collection(db, PROFILES_COL), limit(200)));
    profiles = profileSnap.docs.map((d) => d.data() as ProfileRecord);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, PROFILES_COL);
  }

  const profileByUid = new Map<string, ProfileRecord>();
  for (const p of profiles) {
    profileByUid.set(p.uid, p);
  }

  return users
    .map((user) => ({
      user,
      profile: profileByUid.get(user.uid) ?? null,
    }))
    .sort((a, b) => a.user.email.localeCompare(b.user.email));
}

export async function adminCreateCustomerAccount(params: {
  email: string;
  password: string;
  businessName: string;
  username: string;
  language: Language;
}): Promise<CustomerOverview> {
  const email = params.email.trim().toLowerCase();
  const slug = normalizeSlug(params.username);

  if (!isValidSlug(slug)) {
    throw new Error('INVALID_USERNAME');
  }

  const isAvailable = await checkSlugAvailability(slug);
  if (!isAvailable) {
    throw new Error('USERNAME_TAKEN');
  }

  // Create Firebase Auth account on secondary app so admin stays signed in
  const newUid = await createSecondaryAuthUser(email, params.password);

  const userData: UserRecord = {
    uid: newUid,
    email,
    role: 'customer',
    accountStatus: 'active',
  };

  const profileData: ProfileRecord = {
    uid: newUid,
    username: slug,
    businessName: params.businessName.trim().slice(0, VALIDATION_LIMITS.BUSINESS_NAME_MAX),
    description: '',
    logoUrl: '',
    language: params.language,
    isPublished: true,
  };

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, USERS_COL, newUid), {
      ...userData,
      createdAt: serverTimestamp(),
    });
    batch.set(doc(db, SLUGS_COL, slug), {
      username: slug,
      uid: newUid,
      createdAt: serverTimestamp(),
    });
    batch.set(doc(db, PROFILES_COL, newUid), {
      ...profileData,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${USERS_COL}/${newUid}`);
  }

  return {
    user: userData,
    profile: profileData,
  };
}

export async function adminSetAccountStatus(uid: string, accountStatus: AccountStatus): Promise<void> {
  const userPath = `${USERS_COL}/${uid}`;
  try {
    const profileRef = doc(db, PROFILES_COL, uid);
    const profileSnap = await getDoc(profileRef);
    const batch = writeBatch(db);
    batch.update(doc(db, USERS_COL, uid), {
      accountStatus,
    });
    if (profileSnap.exists()) {
      batch.update(profileRef, {
        isPublished: accountStatus === 'active',
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }
}

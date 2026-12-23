export interface User {
  uid: string;
  email: string | null;
  emailVerified: boolean;
  isAnonymous: boolean;
  tenantId: string | null;
  providerData: unknown[];
  getIdTokenResult: () => Promise<{ claims: Record<string, unknown> }>;
}

const MERCHANT_UID = 'demo-merchant-uid';
const ADMIN_UID = 'demo-admin-uid';
const listeners: Array<(user: User | null) => void> = [];

function mode(): 'off' | 'merchant' | 'admin' {
  try {
    const value = typeof localStorage !== 'undefined' ? localStorage.getItem('demo-auth') : null;
    if (value === '1') return 'merchant';
    if (value === 'admin') return 'admin';
    return 'off';
  } catch {
    return 'off';
  }
}

function makeUser(email = 'owner@habayeb.coffee'): User {
  return {
    uid: mode() === 'admin' ? ADMIN_UID : MERCHANT_UID,
    email,
    emailVerified: true,
    isAnonymous: false,
    tenantId: null,
    providerData: [],
    getIdTokenResult: async () => ({ claims: {} }),
  };
}

let currentUser: User | null = mode() === 'off' ? null : makeUser(mode() === 'admin' ? 'admin@smartly.app' : undefined);

export const auth: { currentUser: User | null } = {
  get currentUser() {
    return currentUser;
  },
};

export function getAuth(_app?: unknown) {
  return auth;
}

function emit() {
  for (const listener of listeners) listener(currentUser);
}

export function onAuthStateChanged(_auth: unknown, callback: (user: User | null) => void) {
  listeners.push(callback);
  setTimeout(() => callback(currentUser), 0);
  return () => {
    const index = listeners.indexOf(callback);
    if (index >= 0) listeners.splice(index, 1);
  };
}

export async function signInWithEmailAndPassword(_auth: unknown, email: string) {
  currentUser = makeUser(email);
  emit();
  return { user: currentUser };
}

export async function createUserWithEmailAndPassword(_auth: unknown, email: string) {
  return { user: makeUser(email) };
}

export async function signInWithPopup() {
  currentUser = makeUser();
  emit();
  return { user: currentUser };
}

export async function signOut() {
  currentUser = null;
  emit();
}

export async function sendPasswordResetEmail() {}
export async function sendEmailVerification() {}

export class GoogleAuthProvider {
  setCustomParameters(_params: Record<string, string>) {
    return this;
  }
}

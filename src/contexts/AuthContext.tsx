import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import {
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth';
import { auth, googleProvider } from '../firebase/config';
import {
  checkIsAdminDoc,
  ensureBootstrappedAdmin,
  getUserRecord,
} from '../firebase/services';
import type { UserRecord } from '../types/models';

interface AuthContextValue {
  authReady: boolean;
  /** True once the admin/user records for the current session have been read. */
  accountReady: boolean;
  firebaseUser: User | null;
  userRecord: UserRecord | null;
  isAdmin: boolean;
  isActiveAccount: boolean;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  signOut: () => Promise<void>;
  refreshAccount: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [accountReady, setAccountReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [userRecord, setUserRecord] = useState<UserRecord | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);

  const hydrateAccount = useCallback(async (user: User | null) => {
    setAccountReady(false);
    if (!user) {
      setUserRecord(null);
      setIsAdmin(false);
      setAccountReady(true);
      return;
    }

    try {
      const tokenResult = await user.getIdTokenResult();
      const hasAdminClaim = tokenResult.claims.admin === true;

      const bootstrapped = await ensureBootstrappedAdmin(
        user.uid,
        user.email,
        user.emailVerified
      );
      const hasAdminDoc = bootstrapped || (await checkIsAdminDoc(user.uid));
      const record = await getUserRecord(user.uid);

      setUserRecord(record);
      setIsAdmin(hasAdminClaim || hasAdminDoc);
    } catch {
      // Fail closed: never grant admin access if server-side verification fails.
      setUserRecord(null);
      setIsAdmin(false);
    } finally {
      setAccountReady(true);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      await hydrateAccount(user);
      setAuthReady(true);
    });
    return unsubscribe;
  }, [hydrateAccount]);

  const signInWithEmail = useCallback(async (email: string, password: string) => {
    await signInWithEmailAndPassword(auth, email.trim(), password);
  }, []);

  const signInWithGoogle = useCallback(async () => {
    await signInWithPopup(auth, googleProvider);
  }, []);

  const resetPassword = useCallback(async (email: string) => {
    await sendPasswordResetEmail(auth, email.trim());
  }, []);

  const resendVerificationEmail = useCallback(async () => {
    if (auth.currentUser) {
      await sendEmailVerification(auth.currentUser);
    }
  }, []);

  const signOut = useCallback(async () => {
    await firebaseSignOut(auth);
  }, []);

  const refreshAccount = useCallback(async () => {
    await hydrateAccount(auth.currentUser);
  }, [hydrateAccount]);

  const isActiveAccount = isAdmin || userRecord?.accountStatus === 'active';

  return (
    <AuthContext.Provider
      value={{
        authReady,
        accountReady,
        firebaseUser,
        userRecord,
        isAdmin,
        isActiveAccount,
        signInWithEmail,
        signInWithGoogle,
        resetPassword,
        resendVerificationEmail,
        signOut,
        refreshAccount,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}

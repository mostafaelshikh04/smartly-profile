import { getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  getAuth,
  GoogleAuthProvider,
  signOut as firebaseSignOut,
} from 'firebase/auth';
import { doc, getDocFromServer, initializeFirestore, persistentLocalCache, persistentMultipleTabManager } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

export const app = initializeApp(firebaseConfig);

/**
 * Firestore with a persistent (IndexedDB) cache, so a repeat visit can paint a
 * public profile from data already on the device instead of waiting for the
 * network. Falls back to the in-memory cache where IndexedDB is unavailable
 * (private mode, older browsers).
 */
function createDb() {
  try {
    return initializeFirestore(
      app,
      { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) },
      firebaseConfig.firestoreDatabaseId
    );
  } catch {
    return initializeFirestore(app, {}, firebaseConfig.firestoreDatabaseId);
  }
}

export const db = createDb();
export const auth = getAuth(app);

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const FIREBASE_PROJECT_ID = firebaseConfig.projectId;
export const FIRESTORE_DATABASE_ID = firebaseConfig.firestoreDatabaseId;

const SECONDARY_APP_NAME = 'smartly-admin-creator';

function getSecondaryApp(): FirebaseApp {
  const existing = getApps().find((a) => a.name === SECONDARY_APP_NAME);
  return existing ?? initializeApp(firebaseConfig, SECONDARY_APP_NAME);
}

/**
 * Creates a Firebase Auth account without disturbing the currently signed-in admin session.
 */
export async function createSecondaryAuthUser(email: string, password: string): Promise<string> {
  const secondaryApp = getSecondaryApp();
  const secondaryAuth = getAuth(secondaryApp);
  try {
    const credential = await createUserWithEmailAndPassword(secondaryAuth, email.trim(), password);
    const uid = credential.user.uid;
    await firebaseSignOut(secondaryAuth);
    return uid;
  } catch (error) {
    try {
      await firebaseSignOut(secondaryAuth);
    } catch {
      // Ignore sign-out errors when creation failed
    }
    throw error;
  }
}

async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.toLowerCase().includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

// Only worth a round trip while developing: on the live site it competes with
// the reads the page actually needs.
if (import.meta.env.DEV) {
  void testConnection();
}

import { initializeApp, getApps, getApp } from "firebase/app";
import {
  browserLocalPersistence,
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  onAuthStateChanged,
  setPersistence,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type Unsubscribe,
  type User,
} from "firebase/auth";
import { doc, getDocFromServer, getFirestore } from "firebase/firestore";
import firebaseConfig from "../../firebase-applet-config.json";

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

// Keep sessions persisted cleanly across reloads/tabs on GitHub Pages
void setPersistence(auth, browserLocalPersistence).catch(() => {
  // Fallback to default persistence in restricted private browsing modes
});

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });

function isEmbeddedIframe(): boolean {
  try {
    return typeof window !== "undefined" && window.self !== window.top;
  } catch {
    return true;
  }
}

export function formatGoogleAuthError(error: unknown): string | null {
  const code = (error as { code?: string })?.code ?? "";
  if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") {
    return null;
  }
  if (code === "auth/unauthorized-domain") {
    const host =
      typeof window !== "undefined" && window.location?.hostname
        ? window.location.hostname
        : "domain ini";
    return `Domain "${host}" belum terdaftar di Authorized Domains Firebase Console (Authentication → Settings → Authorized domains).`;
  }
  if (code === "auth/popup-blocked") {
    return "Popup login diblokir oleh browser. Izinkan popup untuk situs ini lalu coba lagi.";
  }
  if (code === "auth/network-request-failed") {
    return "Koneksi internet terganggu. Periksa jaringanmu lalu coba masuk kembali.";
  }
  if (code === "auth/account-exists-with-different-credential") {
    return "Akun ini sudah terdaftar dengan metode masuk berbeda.";
  }
  return "Gagal masuk dengan Google. Izinkan popup lalu coba lagi.";
}

let redirectChecked = false;

export async function resolvePendingRedirectAuth(): Promise<{
  user: User | null;
  errorMessage: string | null;
}> {
  if (redirectChecked) {
    return { user: auth.currentUser, errorMessage: null };
  }
  redirectChecked = true;
  try {
    const result = await getRedirectResult(auth);
    return { user: result?.user ?? auth.currentUser, errorMessage: null };
  } catch (error) {
    return { user: auth.currentUser, errorMessage: formatGoogleAuthError(error) };
  }
}

export async function signInWithGoogle(): Promise<User | null> {
  try {
    const result = await signInWithPopup(auth, googleProvider);
    return result.user;
  } catch (error) {
    const code = (error as { code?: string })?.code ?? "";
    // On standalone GitHub Pages / mobile browsers where popups are strictly blocked,
    // gracefully fall back to redirect flow (never inside iframes).
    if (
      (code === "auth/popup-blocked" ||
        code === "auth/operation-not-supported-in-this-environment") &&
      !isEmbeddedIframe()
    ) {
      await signInWithRedirect(auth, googleProvider);
      return null;
    }
    throw error;
  }
}

export async function signOutAccount(): Promise<void> {
  await signOut(auth);
}

export function subscribeAuthState(callback: (user: User | null) => void): Unsubscribe {
  return onAuthStateChanged(auth, callback);
}

export enum OperationType {
  CREATE = "create",
  UPDATE = "update",
  DELETE = "delete",
  LIST = "list",
  GET = "get",
  WRITE = "write",
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error("Firestore Error: ", JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

let connectionTested = false;
let onlineState = true;

export function isFirestoreReachable(): boolean {
  return onlineState;
}

export async function testFirestoreConnection(): Promise<boolean> {
  if (connectionTested) return onlineState;
  connectionTested = true;
  try {
    await getDocFromServer(doc(db, "test", "connection"));
    onlineState = true;
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes("the client is offline")) {
      console.error("Please check your Firebase configuration.");
      onlineState = false;
      return false;
    }
    onlineState = true;
    return true;
  }
}

void testFirestoreConnection();

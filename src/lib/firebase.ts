import { Capacitor } from '@capacitor/core'
import { FirebaseAuthentication } from '@capacitor-firebase/authentication'
import { initializeApp, getApps, getApp } from 'firebase/app'
import {
  GoogleAuthProvider,
  browserLocalPersistence,
  browserPopupRedirectResolver,
  createUserWithEmailAndPassword,
  getAuth,
  inMemoryPersistence,
  indexedDBLocalPersistence,
  initializeAuth,
  setPersistence,
  signInWithCredential,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type Auth,
  type User,
} from 'firebase/auth'
import { parseLoginIdentifier } from './staffCredentials'
import {
  enableNetwork,
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  waitForPendingWrites,
  type Firestore,
} from 'firebase/firestore'
import firebaseConfig from '../../firebase-applet-config.json'

export const OWNER_EMAIL = 'hanan4611100@gmail.com'
export const LIVE_WEB_APP_URL = 'https://hanan-pos-405037770064.asia-east1.run.app'

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig)

let firestoreInstance: Firestore
try {
  firestoreInstance = initializeFirestore(
    app,
    {
      ignoreUndefinedProperties: true,
      localCache: persistentLocalCache({
        tabManager: persistentMultipleTabManager(),
      }),
    },
    firebaseConfig.firestoreDatabaseId,
  )
} catch {
  firestoreInstance = getFirestore(app, firebaseConfig.firestoreDatabaseId)
}

export const db = firestoreInstance

let authInstance: Auth
try {
  authInstance = initializeAuth(app, {
    persistence: [browserLocalPersistence, indexedDBLocalPersistence],
    popupRedirectResolver: browserPopupRedirectResolver,
  })
} catch {
  authInstance = getAuth(app)
}

export const auth = authInstance

/**
 * Re-enables Firestore network after connectivity returns and waits (bounded)
 * for locally queued offline writes to flush to the server.
 */
export async function reconnectFirestoreNetwork(timeoutMs = 8000): Promise<boolean> {
  try {
    await enableNetwork(db)
  } catch {
    // ignore if already enabled
  }
  try {
    await Promise.race([
      waitForPendingWrites(db),
      new Promise<void>((resolve) => setTimeout(resolve, timeoutMs)),
    ])
    return true
  } catch {
    return false
  }
}

export const OperationType = {
  CREATE: 'create',
  UPDATE: 'update',
  DELETE: 'delete',
  LIST: 'list',
  GET: 'get',
  WRITE: 'write',
} as const

export type OperationType = (typeof OperationType)[keyof typeof OperationType]

export interface FirestoreErrorInfo {
  error: string
  operationType: OperationType
  path: string | null
  authInfo: {
    userId?: string | null
    email?: string | null
    emailVerified?: boolean | null
    isAnonymous?: boolean | null
    tenantId?: string | null
    providerInfo?: { providerId?: string | null; email?: string | null }[]
  }
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const u = auth.currentUser
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path,
    authInfo: {
      userId: u?.uid ?? null,
      email: u?.email ?? null,
      emailVerified: u?.emailVerified ?? null,
      isAnonymous: u?.isAnonymous ?? null,
      tenantId: u?.tenantId ?? null,
      providerInfo:
        u?.providerData?.map((p) => ({ providerId: p.providerId, email: p.email })) || [],
    },
  }
  console.error('Firestore Error: ', JSON.stringify(errInfo))
  throw new Error(JSON.stringify(errInfo))
}

export interface SignInResult {
  ok: boolean
  user?: User
  errorCode?: string
  errorMessage?: string
  needsExternalBrowser?: boolean
}

function isAndroidInAppWebView(): boolean {
  if (typeof navigator === 'undefined') return false
  const ua = navigator.userAgent || ''
  return /; wv\)|FBAN|FBAV|Instagram|Line\/|MicroMessenger/i.test(ua)
}

async function signInNativeAndroidGoogle(): Promise<SignInResult> {
  try {
    // Try Android Credential Manager first, falling back to classic Google Sign-In dialog
    // so both newest and older shop Android phones work seamlessly inside the APK.
    let nativeResult
    try {
      nativeResult = await FirebaseAuthentication.signInWithGoogle({
        useCredentialManager: true,
      })
    } catch (cmErr) {
      const msg = cmErr instanceof Error ? cmErr.message : String(cmErr)
      if (/cancel/i.test(msg)) {
        return { ok: false, errorCode: 'auth/cancelled', errorMessage: 'Sign-in cancelled.' }
      }
      nativeResult = await FirebaseAuthentication.signInWithGoogle({
        useCredentialManager: false,
      })
    }

    const idToken = nativeResult.credential?.idToken
    if (!idToken) {
      return {
        ok: false,
        errorCode: 'auth/no-id-token',
        errorMessage: 'Google login returned no ID token. Try updating Google Play Services.',
      }
    }

    const credential = GoogleAuthProvider.credential(idToken)
    const userCred = await signInWithCredential(auth, credential)
    return { ok: true, user: userCred.user }
  } catch (err: unknown) {
    const code =
      typeof err === 'object' && err && 'code' in err ? String((err as { code: unknown }).code) : ''
    const message = err instanceof Error ? err.message : String(err)
    return {
      ok: false,
      errorCode: code,
      errorMessage: /cancel/i.test(message) ? 'Sign-in cancelled.' : message,
    }
  }
}

export async function signInWithGooglePopup(): Promise<SignInResult> {
  // Inside the native Capacitor Android APK, use native Google Sign-In SDK directly!
  if (Capacitor.isNativePlatform()) {
    return signInNativeAndroidGoogle()
  }

  // Only block social app in-app browsers (WhatsApp/FB/Instagram WebViews)
  if (isAndroidInAppWebView()) {
    return {
      ok: false,
      errorCode: 'auth/webview-unsupported',
      errorMessage:
        'In-app browser mein Google popup block hota hai. Neeche "Open in Chrome to Sign In" button dabayein.',
      needsExternalBrowser: true,
    }
  }

  // Normalize 127.0.0.1 to localhost before sign-in
  if (typeof window !== 'undefined' && window.location.hostname === '127.0.0.1') {
    const url = new URL(window.location.href)
    url.hostname = 'localhost'
    window.location.replace(url.toString())
    return { ok: false, errorMessage: 'Redirecting to localhost for sign-in...' }
  }

  try {
    const provider = new GoogleAuthProvider()
    provider.setCustomParameters({ prompt: 'select_account' })
    const cred = await signInWithPopup(auth, provider, browserPopupRedirectResolver)
    return { ok: true, user: cred.user }
  } catch (err: unknown) {
    const code =
      typeof err === 'object' && err && 'code' in err ? String((err as { code: unknown }).code) : ''
    const message = err instanceof Error ? err.message : String(err)
    const needsExternalBrowser =
      code === 'auth/popup-blocked' ||
      code === 'auth/popup-closed-by-user' ||
      code === 'auth/cancelled-popup-request' ||
      code === 'auth/unauthorized-domain' ||
      code === 'auth/missing-initial-state' ||
      (typeof window !== 'undefined' && window.self !== window.top)
    return {
      ok: false,
      errorCode: code,
      errorMessage:
        code === 'auth/missing-initial-state'
          ? 'Browser storage block hua. Regular Chrome tab mein Live Web App khol kar sign in karein.'
          : message,
      needsExternalBrowser,
    }
  }
}

export async function signInWithStaffCredentials(
  identifier: string,
  password: string,
): Promise<SignInResult> {
  const parsed = parseLoginIdentifier(identifier)
  if (!parsed) {
    return {
      ok: false,
      errorCode: 'auth/invalid-identifier',
      errorMessage: 'Sahi Phone Number (e.g. 03001234567), Username, ya Email likhein.',
    }
  }
  const cleanPass = (password || '').trim()
  if (cleanPass.length < 6) {
    return {
      ok: false,
      errorCode: 'auth/weak-password',
      errorMessage: 'Password kam az kam 6 characters ka hona chahiye.',
    }
  }
  try {
    const cred = await signInWithEmailAndPassword(auth, parsed.authEmail, cleanPass)
    return { ok: true, user: cred.user }
  } catch (err: unknown) {
    const code =
      typeof err === 'object' && err && 'code' in err ? String((err as { code: unknown }).code) : ''
    const rawMsg = err instanceof Error ? err.message : String(err)
    let errorMessage = rawMsg
    if (code === 'auth/operation-not-allowed' || /PASSWORD_LOGIN_DISABLED/i.test(rawMsg)) {
      errorMessage =
        'Firebase Console mein "Email/Password" sign-in abhi OFF hai. Owner Firebase Console → Authentication → Sign-in method → Email/Password ko Enable karein.'
    } else if (
      code === 'auth/invalid-credential' ||
      code === 'auth/wrong-password' ||
      code === 'auth/user-not-found'
    ) {
      errorMessage = 'Phone/Username ya Password ghalat hai. Owner se apna login check karwayein.'
    } else if (code === 'auth/too-many-requests') {
      errorMessage = 'Zyada ghalat tries — thori der baad dobara koshish karein.'
    } else if (code === 'auth/network-request-failed') {
      errorMessage = 'Pehli dafa sign-in ke liye internet zaroori hai.'
    }
    return { ok: false, errorCode: code, errorMessage }
  }
}

export async function createStaffCredentialAccount(
  authEmail: string,
  password: string,
  displayName: string,
): Promise<{
  ok: boolean
  uid?: string
  restored?: boolean
  errorCode?: string
  errorMessage?: string
}> {
  const cleanPass = (password || '').trim()
  if (cleanPass.length < 6) {
    return {
      ok: false,
      errorCode: 'auth/weak-password',
      errorMessage: 'Password kam az kam 6 characters ka hona chahiye.',
    }
  }
  const secondaryName = 'hananStaffCreator'
  const secondaryApp =
    getApps().find((a) => a.name === secondaryName) ||
    initializeApp(firebaseConfig, secondaryName)
  const secondaryAuth = getAuth(secondaryApp)
  try {
    await setPersistence(secondaryAuth, inMemoryPersistence)
    const cred = await createUserWithEmailAndPassword(secondaryAuth, authEmail, cleanPass)
    if (displayName.trim()) {
      await updateProfile(cred.user, { displayName: displayName.trim().slice(0, 80) }).catch(() => {})
    }
    const uid = cred.user.uid
    await signOut(secondaryAuth).catch(() => {})
    return { ok: true, uid }
  } catch (err: unknown) {
    const code =
      typeof err === 'object' && err && 'code' in err ? String((err as { code: unknown }).code) : ''
    if (code === 'auth/email-already-in-use') {
      // Recover an accidentally deleted staff card if the Owner enters its existing password
      try {
        await setPersistence(secondaryAuth, inMemoryPersistence)
        const cred = await signInWithEmailAndPassword(secondaryAuth, authEmail, cleanPass)
        if (displayName.trim()) {
          await updateProfile(cred.user, { displayName: displayName.trim().slice(0, 80) }).catch(() => {})
        }
        const uid = cred.user.uid
        await signOut(secondaryAuth).catch(() => {})
        return { ok: true, uid, restored: true }
      } catch {
        await signOut(secondaryAuth).catch(() => {})
        return {
          ok: false,
          errorCode: code,
          errorMessage:
            'Ye Phone Number / Username pehle se bana hua hai. Agar galti se delete kiya tha to purana password daal kar wapas add karein — warna naya number/username use karein.',
        }
      }
    }
    const rawMsg = err instanceof Error ? err.message : String(err)
    let errorMessage = rawMsg
    if (code === 'auth/operation-not-allowed' || /PASSWORD_LOGIN_DISABLED|ADMIN_ONLY_OPERATION/i.test(rawMsg)) {
      errorMessage =
        'Firebase Console mein "Email/Password" sign-in abhi OFF hai. Authentication → Sign-in method → Email/Password ko Enable kar ke dobara save karein.'
    } else if (code === 'auth/weak-password') {
      errorMessage = 'Password kam az kam 6 characters ka rakhein.'
    }
    return { ok: false, errorCode: code, errorMessage }
  }
}

export async function signOutFirebase(): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    await FirebaseAuthentication.signOut().catch(() => {})
  }
  await signOut(auth)
}

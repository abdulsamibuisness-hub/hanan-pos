import { initializeApp, getApps, getApp } from 'firebase/app'
import {
  GoogleAuthProvider,
  getAuth,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth'
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from 'firebase/firestore'
import firebaseConfig from '../../firebase-applet-config.json'

export const OWNER_EMAIL = 'abdulsamibuisness@gmail.com'

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig)

let firestoreInstance: Firestore
try {
  firestoreInstance = initializeFirestore(
    app,
    {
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
export const auth = getAuth(app)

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

export async function signInWithGooglePopup(): Promise<SignInResult> {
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
    const cred = await signInWithPopup(auth, provider)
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
      (typeof window !== 'undefined' && window.self !== window.top)
    return {
      ok: false,
      errorCode: code,
      errorMessage: message,
      needsExternalBrowser,
    }
  }
}

export async function signOutFirebase(): Promise<void> {
  await signOut(auth)
}

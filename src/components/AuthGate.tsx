import { Capacitor } from '@capacitor/core'
import type { User } from 'firebase/auth'
import { ExternalLink, Lock, LogIn, LogOut, ShieldAlert } from 'lucide-react'
import hananLogo from '../assets/hanan-logo.png'
import { LIVE_WEB_APP_URL } from '../lib/firebase'
import type { CloudRole } from '../types'

interface AuthGateProps {
  authReady: boolean
  user: User | null
  cloudRole: CloudRole
  needsExternalBrowser: boolean
  onSignIn: () => void
  onSignOut: () => void
}

export function AuthGate({
  authReady,
  user,
  cloudRole,
  needsExternalBrowser,
  onSignIn,
  onSignOut,
}: AuthGateProps) {
  const isNativeApk = Capacitor.isNativePlatform()
  const standaloneUrl = isNativeApk
    ? LIVE_WEB_APP_URL
    : typeof window !== 'undefined' && window.location.hostname !== 'localhost'
      ? window.location.href
      : LIVE_WEB_APP_URL

  if (!authReady) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#F6F4EE] p-6 text-center">
        <img
          src={hananLogo}
          alt="Hanan Crockery Centre"
          className="mb-4 h-20 w-20 rounded-2xl border border-[#E5E2D9] bg-white object-contain p-1.5 shadow-sm"
        />
        <div className="text-sm font-bold text-[#1C211E]">Checking account access…</div>
      </div>
    )
  }

  // Signed-out gate — ZERO shop data fetched or shown
  if (!user) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#F6F4EE] p-5 text-[#1C211E]">
        <div className="w-full max-w-sm rounded-3xl border border-[#E5E2D9] bg-white p-7 text-center shadow-lg shadow-[#146356]/5">
          <img
            src={hananLogo}
            alt="Hanan Steel Electronics & Crockery Centre"
            className="mx-auto mb-4 h-24 w-24 rounded-2xl border border-[#E5E2D9] bg-white object-contain p-1.5 shadow-2xs"
          />
          <h1 className="text-lg font-extrabold tracking-tight text-[#1C211E]">
            Hanan Crockery Centre
          </h1>
          <p className="mt-1 text-xs font-medium text-[#5A625D]">
            Hanan Steel Electronics &amp; Crockery Centre POS
          </p>

          <div className="mt-5 rounded-2xl border border-[#E5E2D9] bg-[#F6F4EE]/70 p-3.5 text-[11.5px] leading-relaxed text-[#4C5550]">
            <div className="mb-1 flex items-center justify-center gap-1.5 font-bold text-[#146356]">
              <Lock className="h-3.5 w-3.5" />
              Protected Shop System
            </div>
            Security ke liye sign in zaroori hai. Sign in se pehle koi bhi shop data show nahi hota.
          </div>

          <button
            type="button"
            onClick={onSignIn}
            className="mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[#146356] text-sm font-extrabold text-white shadow-sm transition hover:bg-[#0F4E44] active:scale-[0.98]"
          >
            <LogIn className="h-4.5 w-4.5" />
            Sign in with Google
          </button>

          {needsExternalBrowser && !isNativeApk && (
            <a
              href={standaloneUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2.5 flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 text-xs font-bold text-teal-800 hover:bg-teal-100"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Open in Chrome to Sign In
            </a>
          )}
        </div>
      </div>
    )
  }

  // Pending or Deactivated gate — ZERO shop data fetched or shown
  const isDeactivated = cloudRole === 'deactivated'
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F6F4EE] p-5 text-[#1C211E]">
      <div className="w-full max-w-sm rounded-3xl border border-amber-300 bg-white p-7 text-center shadow-lg">
        <div
          className={`mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl ${
            isDeactivated ? 'bg-rose-100 text-rose-700' : 'bg-amber-100 text-amber-700'
          }`}
        >
          <ShieldAlert className="h-8 w-8" />
        </div>

        <h1 className="text-lg font-extrabold text-slate-900">
          {isDeactivated ? 'Account Deactivated' : 'Account Pending Approval'}
        </h1>
        <p className="mt-1.5 text-xs font-semibold text-slate-600">
          Account Pending Approval / Deactivated — Contact Owner
        </p>

        <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-left">
          <div className="truncate text-xs font-bold text-slate-900">
            {user.displayName || 'Staff User'}
          </div>
          <div className="truncate text-[11px] text-slate-500">{user.email}</div>
        </div>

        <p className="mt-3 text-[11.5px] leading-relaxed text-slate-500">
          {isDeactivated
            ? 'Owner ne is account ko deactivate kar diya hai. Jab tak Owner dobara Active nahi karta, koi bhi shop data show nahi hoga.'
            : 'Aapki login request Owner ko bhej di gayi hai. Jaise hi Owner approve aur Active karega, yeh screen khud khul jayegi.'}
        </p>

        <button
          type="button"
          onClick={onSignOut}
          className="mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-slate-900 text-sm font-bold text-white transition hover:bg-slate-800 active:scale-[0.98]"
        >
          <LogOut className="h-4 w-4" />
          Sign Out
        </button>
      </div>
    </div>
  )
}

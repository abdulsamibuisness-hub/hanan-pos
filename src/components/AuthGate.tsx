import { Capacitor } from '@capacitor/core'
import type { User } from 'firebase/auth'
import {
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  LogIn,
  LogOut,
  Phone,
  ShieldAlert,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import hananLogo from '../assets/hanan-logo.png'
import { LIVE_WEB_APP_URL } from '../lib/firebase'
import { formatUserLoginLabel } from '../lib/staffCredentials'
import type { CloudRole } from '../types'

interface AuthGateProps {
  authReady: boolean
  user: User | null
  cloudRole: CloudRole
  needsExternalBrowser: boolean
  onSignIn: () => void
  onSignInWithCredentials?: (identifier: string, password: string) => Promise<{ ok: boolean; errorMessage?: string }>
  onSignOut: () => void
}

export function AuthGate({
  authReady,
  user,
  cloudRole,
  needsExternalBrowser,
  onSignIn,
  onSignInWithCredentials,
  onSignOut,
}: AuthGateProps) {
  const [loginMode, setLoginMode] = useState<'google' | 'credentials'>('google')
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [showPass, setShowPass] = useState(false)
  const [credError, setCredError] = useState('')
  const [credBusy, setCredBusy] = useState(false)
  const [loadPct, setLoadPct] = useState(3)
  const [loadSeconds, setLoadSeconds] = useState(0)

  const isNativeApk = Capacitor.isNativePlatform()
  const standaloneUrl = isNativeApk
    ? LIVE_WEB_APP_URL
    : typeof window !== 'undefined' && window.location.hostname !== 'localhost'
      ? window.location.href
      : LIVE_WEB_APP_URL

  useEffect(() => {
    if (authReady) {
      setLoadPct(100)
      return
    }
    const started = Date.now()
    const timer = window.setInterval(() => {
      const elapsedSec = (Date.now() - started) / 1000
      setLoadSeconds(elapsedSec)
      const target =
        elapsedSec < 1
          ? Math.round(3 + elapsedSec * 40)
          : elapsedSec < 3.5
            ? Math.round(43 + ((elapsedSec - 1) / 2.5) * 35)
            : Math.min(95, Math.round(78 + (elapsedSec - 3.5) * 3))
      setLoadPct((prev) => Math.max(prev, Math.min(95, target)))
    }, 120)
    return () => window.clearInterval(timer)
  }, [authReady])

  const handleCredSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!onSignInWithCredentials) return
    setCredError('')
    setCredBusy(true)
    try {
      const res = await onSignInWithCredentials(identifier, password)
      if (!res.ok) {
        setCredError(res.errorMessage || 'Login failed.')
      }
    } finally {
      setCredBusy(false)
    }
  }

  if (!authReady) {
    const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false
    const stageText = isOffline
      ? 'Offline mode — local data ready ho raha hai'
      : loadPct < 38
        ? 'Bismillah — Account check ho raha hai'
        : loadPct < 75
          ? 'Dukan ka live data sync ho raha hai'
          : 'POS ready — bas ek pal'
    const tipIndex = Math.floor(loadSeconds / 1.6) % 3
    const shopTips = [
      'Steel • Electronics • Crockery',
      'Bills • Udhaar • Scrap • Haazri',
      'Sab hisaab aapki jeb mein',
    ]
    return (
      <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-gradient-to-b from-[#EEF6F2] via-[#F6F4EE] to-[#E6F2EE] p-6 text-center">
        {/* Soft animated ambient glow blobs */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -left-24 h-64 w-64 rounded-full bg-emerald-300/25 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -bottom-24 h-72 w-72 rounded-full bg-amber-300/20 blur-3xl"
        />

        {/* Floating Animated Brand Emblem */}
        <div className="relative mb-6 flex h-32 w-32 items-center justify-center">
          {/* Expanding pulse rings */}
          <span
            aria-hidden="true"
            className="animate-splash-pulse absolute inset-1 rounded-full border-2 border-[#146356]/35"
          />
          <span
            aria-hidden="true"
            className="animate-splash-pulse-delay absolute inset-1 rounded-full border-2 border-amber-400/40"
          />
          {/* Orbiting emerald arc */}
          <span
            aria-hidden="true"
            className="animate-splash-orbit absolute inset-0 rounded-full border-[3px] border-transparent border-t-[#146356] border-r-emerald-400"
          />
          {/* Outer subtle dashed orbit */}
          <span
            aria-hidden="true"
            className="animate-splash-orbit-slow absolute -inset-2.5 rounded-full border border-dashed border-[#146356]/25"
          />
          {/* Floating logo tile */}
          <div className="animate-splash-float relative flex h-24 w-24 items-center justify-center rounded-3xl border border-white/80 bg-white p-2 shadow-xl shadow-[#146356]/15">
            <img
              src={hananLogo}
              alt="Hanan Crockery Centre"
              className="h-full w-full rounded-2xl object-contain"
            />
          </div>
        </div>

        {/* Shop Title & Rotating Tagline */}
        <h1 className="animate-splash-fade text-lg font-black tracking-tight text-[#0F4E44]">
          Hanan Crockery Centre
        </h1>
        <p
          key={tipIndex}
          className="animate-splash-fade mt-1 min-h-[18px] text-[11.5px] font-bold tracking-wide text-[#5A625D]"
        >
          {shopTips[tipIndex]}
        </p>

        {/* Animated Shimmer Progress Bar */}
        <div className="mt-6 w-full max-w-[260px] rounded-2xl border border-white/80 bg-white/80 p-3.5 shadow-sm backdrop-blur-xs">
          <div className="mb-2 flex items-center justify-between gap-2 text-[11px] font-extrabold text-[#146356]">
            <span className="inline-flex min-w-0 items-center gap-1.5 truncate">
              <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-emerald-600" />
              <span className="truncate">{stageText}</span>
            </span>
            <span className="shrink-0 rounded-full bg-[#E2EFEA] px-2 py-0.5 tabular-nums text-[10.5px] font-black text-[#0F4E44]">
              {loadPct}%
            </span>
          </div>
          <div className="relative h-3 w-full overflow-hidden rounded-full bg-[#DCECE6]">
            <div
              style={{ width: `${loadPct}%` }}
              className="relative h-full overflow-hidden rounded-full bg-gradient-to-r from-[#0F4E44] via-[#146356] to-emerald-500 transition-[width] duration-150 ease-out"
            >
              <span
                aria-hidden="true"
                className="animate-splash-shimmer absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-white/55 to-transparent"
              />
            </div>
          </div>
          {/* Bouncing dots */}
          <div className="mt-2.5 flex items-center justify-center gap-1.5">
            {[0, 0.16, 0.32].map((delay) => (
              <span
                key={delay}
                style={{ animation: `splash-dot 1.2s ease-in-out ${delay}s infinite` }}
                className="h-1.5 w-1.5 rounded-full bg-[#146356]"
              />
            ))}
          </div>
        </div>

        {loadSeconds >= 5 && (
          <div className="animate-splash-fade mt-5 flex flex-col items-center gap-2">
            <p className="max-w-[260px] text-[11.5px] font-medium text-[#5A625D]">
              {isOffline
                ? 'Internet band hai — pehli dafa login ke liye net zaroori hai.'
                : 'Internet thora slow lag raha hai. Agar ruka rahe to Retry dabayein.'}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-xl border border-[#146356]/30 bg-white px-4 py-2 text-xs font-extrabold text-[#146356] shadow-2xs active:scale-95"
            >
              Dobara Koshish (Retry)
            </button>
          </div>
        )}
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

          <div className="mt-5 rounded-2xl border border-[#E5E2D9] bg-[#F6F4EE]/70 p-3 text-[11px] leading-relaxed text-[#4C5550]">
            <div className="mb-0.5 flex items-center justify-center gap-1.5 font-bold text-[#146356]">
              <Lock className="h-3.5 w-3.5" />
              Protected Shop System
            </div>
            Security ke liye sign in zaroori hai. Sign in se pehle koi shop data show nahi hota.
          </div>

          {/* Login Mode Switcher */}
          {onSignInWithCredentials && (
            <div className="mt-4 grid grid-cols-2 gap-1.5 rounded-2xl border border-[#E5E2D9] bg-[#F6F4EE] p-1">
              <button
                type="button"
                onClick={() => {
                  setLoginMode('google')
                  setCredError('')
                }}
                className={`flex h-9 items-center justify-center gap-1.5 rounded-xl text-xs font-extrabold transition ${
                  loginMode === 'google'
                    ? 'bg-white text-[#146356] shadow-2xs'
                    : 'text-[#5A625D]'
                }`}
              >
                <LogIn className="h-3.5 w-3.5" />
                Google
              </button>
              <button
                type="button"
                onClick={() => {
                  setLoginMode('credentials')
                  setCredError('')
                }}
                className={`flex h-9 items-center justify-center gap-1.5 rounded-xl text-xs font-extrabold transition ${
                  loginMode === 'credentials'
                    ? 'bg-white text-[#146356] shadow-2xs'
                    : 'text-[#5A625D]'
                }`}
              >
                <Phone className="h-3.5 w-3.5" />
                Phone / User
              </button>
            </div>
          )}

          {loginMode === 'google' ? (
            <>
              <button
                type="button"
                onClick={onSignIn}
                className="mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[#146356] text-sm font-extrabold text-white shadow-sm transition hover:bg-[#0F4E44] active:scale-[0.98]"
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
            </>
          ) : (
            <form onSubmit={handleCredSubmit} className="mt-4 space-y-2.5 text-left">
              <div>
                <label className="mb-1 block text-[11px] font-bold text-slate-600">
                  Phone Number ya Username
                </label>
                <input
                  type="text"
                  required
                  autoComplete="username"
                  autoCapitalize="none"
                  autoCorrect="off"
                  value={identifier}
                  onChange={(e) => {
                    setIdentifier(e.target.value)
                    setCredError('')
                  }}
                  placeholder="03001234567 ya abdul"
                  className="h-11 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm font-semibold text-slate-900 focus:border-[#146356] focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-bold text-slate-600">
                  Password
                </label>
                <div className="relative">
                  <input
                    type={showPass ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value)
                      setCredError('')
                    }}
                    placeholder="Password likhein"
                    className="h-11 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 pr-10 text-sm font-semibold text-slate-900 focus:border-[#146356] focus:bg-white focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((v) => !v)}
                    aria-label="Toggle password visibility"
                    className="absolute top-1/2 right-2.5 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                  >
                    {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {credError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-2.5 text-[11px] font-bold leading-snug text-rose-800">
                  {credError}
                </div>
              )}

              <button
                type="submit"
                disabled={credBusy}
                className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[#146356] text-sm font-extrabold text-white shadow-sm transition hover:bg-[#0F4E44] active:scale-[0.98] disabled:opacity-60"
              >
                <KeyRound className="h-4 w-4" />
                {credBusy ? 'Signing in...' : 'Sign In'}
              </button>
              <p className="text-center text-[10.5px] text-slate-500">
                Phone/Username login Owner Settings mein ja kar banate hain.
              </p>
            </form>
          )}
        </div>
      </div>
    )
  }

  // Pending or Deactivated gate — ZERO shop data fetched or shown
  const isDeactivated = cloudRole === 'deactivated'
  const displayLogin = formatUserLoginLabel(user.email)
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
          <div className="truncate text-[11px] text-slate-500">{displayLogin}</div>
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

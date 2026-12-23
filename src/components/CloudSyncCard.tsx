import { Capacitor } from '@capacitor/core'
import type { User } from 'firebase/auth'
import {
  CheckCircle2,
  Cloud,
  CloudOff,
  ExternalLink,
  LogIn,
  LogOut,
  Shield,
  Trash2,
  UploadCloud,
  UserPlus,
} from 'lucide-react'
import { useState } from 'react'
import { LIVE_WEB_APP_URL } from '../lib/firebase'
import type { CloudRole, StaffInvite } from '../types'

interface CloudSyncCardProps {
  user: User | null
  cloudRole: CloudRole
  assignedSalesman?: string
  salesmen: string[]
  staffInvites: StaffInvite[]
  needsExternalBrowser: boolean
  isSyncingSeed: boolean
  onSignIn: () => void
  onSignOut: () => void
  onSyncSeedToCloud: () => void
  onAddStaffInvite: (email: string, salesmanName: string) => void
  onToggleStaffInvite: (invite: StaffInvite, active: boolean) => void
  onDeleteStaffInvite: (email: string) => void
}

export function CloudSyncCard({
  user,
  cloudRole,
  assignedSalesman,
  salesmen,
  staffInvites,
  needsExternalBrowser,
  isSyncingSeed,
  onSignIn,
  onSignOut,
  onSyncSeedToCloud,
  onAddStaffInvite,
  onToggleStaffInvite,
  onDeleteStaffInvite,
}: CloudSyncCardProps) {
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviteSalesman, setInviteSalesman] = useState(salesmen[0] || 'Staff')

  const handleSubmitInvite = (e: React.FormEvent) => {
    e.preventDefault()
    const clean = inviteEmail.trim().toLowerCase()
    if (!clean || !clean.includes('@')) return
    onAddStaffInvite(clean, inviteSalesman || salesmen[0] || 'Staff')
    setInviteEmail('')
  }

  const isNativeApk = Capacitor.isNativePlatform()
  const standaloneUrl = isNativeApk
    ? LIVE_WEB_APP_URL
    : typeof window !== 'undefined' && window.location.hostname !== 'localhost'
      ? window.location.href
      : LIVE_WEB_APP_URL

  return (
    <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-2xs">
      <div className="mb-4 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div
            className={`flex h-9 w-9 items-center justify-center rounded-xl ${
              cloudRole === 'owner' || cloudRole === 'staff'
                ? 'bg-emerald-50 text-emerald-700'
                : cloudRole === 'pending'
                  ? 'bg-amber-50 text-amber-700'
                  : 'bg-slate-100 text-slate-600'
            }`}
          >
            {cloudRole === 'signed-out' ? (
              <CloudOff className="h-4.5 w-4.5" />
            ) : (
              <Cloud className="h-4.5 w-4.5" />
            )}
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Multi-Mobile Cloud Sync (Unlimited Staff)
            </h3>
            <p className="text-[11px] text-slate-500">
              Shared items catalog &amp; live staff sales sync via Firebase
            </p>
          </div>
        </div>

        {cloudRole === 'owner' && (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10.5px] font-bold text-emerald-800 ring-1 ring-emerald-200">
            <Shield className="h-3 w-3" />
            Owner
          </span>
        )}
        {cloudRole === 'staff' && (
          <span className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2.5 py-0.5 text-[10.5px] font-bold text-sky-800 ring-1 ring-sky-200">
            <CheckCircle2 className="h-3 w-3" />
            Staff
          </span>
        )}
        {cloudRole === 'pending' && (
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[10.5px] font-bold text-amber-800 ring-1 ring-amber-200">
            Pending
          </span>
        )}
      </div>

      {!user ? (
        <div className="space-y-3 rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 p-4">
          {isNativeApk ? (
            <>
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-[11.5px] leading-relaxed text-amber-900">
                <strong>Android APK Notice:</strong> Google popup sign-in WebView ke andar block
                hota hai (isi wajah se Chrome mein <em>&ldquo;missing initial state&rdquo;</em> error
                aata hai).
              </div>
              <p className="text-xs leading-relaxed text-slate-600">
                <strong>Multi-Mobile Sync &amp; Owner Approvals</strong> ke liye neeche button se
                live app Chrome mein kholein (aur <em>Add to Home Screen</em> kar lein).{' '}
                <strong>LAN Thermal Printer</strong> (bara logo + stylish Urdu receipt) direct is
                APK mein chalega!
              </p>
              <a
                href={standaloneUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[#146356] text-sm font-bold text-white shadow-xs transition hover:opacity-95 active:scale-[0.98]"
              >
                <ExternalLink className="h-4 w-4" />
                Open Live App in Chrome (Sign In)
              </a>
            </>
          ) : (
            <>
              <p className="text-xs leading-relaxed text-slate-600">
                Apne <strong>Owner Google Account</strong> se sign in karein taake Items catalog aur
                aapke saare staff mobiles (5, 10, ya jitne chahein!) real-time sync hon. Internet
                band hone par bhi local cache se billing chalti rehti hai.
              </p>
              <button
                type="button"
                onClick={onSignIn}
                className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-slate-900 text-sm font-bold text-white shadow-xs transition hover:bg-slate-800 active:scale-[0.98]"
              >
                <LogIn className="h-4 w-4" />
                Sign in with Google
              </button>
              {needsExternalBrowser && (
                <a
                  href={standaloneUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 text-xs font-bold text-teal-800 hover:bg-teal-100"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Open in Chrome to Sign In
                </a>
              )}
            </>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {/* Active user card */}
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50/80 p-3">
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-bold text-slate-900">
                {user.displayName || 'Shop Account'}
              </div>
              <div className="truncate text-[11px] text-slate-500">{user.email}</div>
              {cloudRole === 'staff' && assignedSalesman && (
                <div className="mt-0.5 text-[10.5px] font-semibold text-teal-700">
                  Assigned Salesman: {assignedSalesman}
                </div>
              )}
              {cloudRole === 'pending' && (
                <div className="mt-1 text-[11px] font-semibold text-amber-800">
                  Access pending — ask the Owner to add this Gmail below.
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={onSignOut}
              className="flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 transition hover:bg-slate-100"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign out
            </button>
          </div>

          {/* Owner Controls */}
          {cloudRole === 'owner' && (
            <>
              <button
                type="button"
                disabled={isSyncingSeed}
                onClick={onSyncSeedToCloud}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-teal-200 bg-teal-50 px-3 text-xs font-bold text-teal-800 transition hover:bg-teal-100 disabled:opacity-60"
              >
                <UploadCloud className="h-4 w-4" />
                {isSyncingSeed ? 'Syncing…' : 'Push Local Items & Shop Settings to Cloud'}
              </button>

              <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-3.5">
                <div className="mb-1 text-xs font-bold text-slate-900">
                  Approved Staff Mobiles ({staffInvites.length} added — no 5-staff limit)
                </div>
                <p className="mb-3 text-[11px] text-slate-500">
                  Jitne chahein staff members ka Gmail add karein — 5, 10, 20+ bande sab add ho
                  sakte hain. Purana naam select karein ya naya salesman naam seedha type kar dein.
                </p>

                <form onSubmit={handleSubmitInvite} className="space-y-2">
                  <input
                    type="email"
                    required
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                    placeholder="staff.name@gmail.com"
                    aria-label="Staff Gmail address"
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15"
                  />
                  <div className="flex gap-2">
                    <input
                      type="text"
                      list="cloud-salesmen-options"
                      required
                      value={inviteSalesman}
                      onChange={(e) => setInviteSalesman(e.target.value)}
                      placeholder="Salesman name (pick or type new)"
                      aria-label="Assign salesman name"
                      className="h-10 flex-1 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15"
                    />
                    <datalist id="cloud-salesmen-options">
                      {salesmen.map((s) => (
                        <option key={s} value={s} />
                      ))}
                    </datalist>
                    <button
                      type="submit"
                      className="flex h-10 shrink-0 items-center gap-1 rounded-xl bg-teal-700 px-3.5 text-xs font-bold text-white transition hover:bg-teal-800 active:scale-[0.98]"
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                      Approve
                    </button>
                  </div>
                </form>

                {staffInvites.length > 0 && (
                  <ul className="mt-3 divide-y divide-slate-200/70 rounded-xl border border-slate-200 bg-white">
                    {staffInvites.map((inv) => (
                      <li
                        key={inv.email}
                        className="flex items-center justify-between gap-2 px-3 py-2.5"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-xs font-bold text-slate-900">
                            {inv.salesmanName}
                          </div>
                          <div className="truncate text-[10.5px] text-slate-500">{inv.email}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onToggleStaffInvite(inv, !inv.active)}
                          className={`rounded-full px-2.5 py-1 text-[10px] font-bold transition ${
                            inv.active
                              ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                              : 'bg-slate-100 text-slate-500 ring-1 ring-slate-200'
                          }`}
                        >
                          {inv.active ? 'Active' : 'Disabled'}
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteStaffInvite(inv.email)}
                          aria-label={`Remove staff access for ${inv.email}`}
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </section>
  )
}

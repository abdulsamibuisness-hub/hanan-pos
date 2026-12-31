import { Capacitor } from '@capacitor/core'
import type { User } from 'firebase/auth'
import {
  CheckCircle2,
  Cloud,
  CloudOff,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  LogIn,
  LogOut,
  Phone,
  Shield,
  Trash2,
  UploadCloud,
  UserCheck,
  UserPlus,
} from 'lucide-react'
import { useState } from 'react'
import {
  DEFAULT_STAFF_PERMISSIONS,
  normalizeStaffPermissions,
} from '../lib/cloudSync'
import { LIVE_WEB_APP_URL } from '../lib/firebase'
import { formatUserLoginLabel, parseLoginIdentifier } from '../lib/staffCredentials'
import type { AccessRequest, CloudRole, StaffInvite, StaffPermissions } from '../types'

interface CloudSyncCardProps {
  user: User | null
  cloudRole: CloudRole
  assignedSalesman?: string
  salesmen: string[]
  staffInvites: StaffInvite[]
  accessRequests?: AccessRequest[]
  needsExternalBrowser: boolean
  isSyncingSeed: boolean
  onSignIn: () => void
  onSignOut: () => void
  onSyncSeedToCloud: () => void
  onOpenAccessRequests?: () => void
  onAddStaffInvite: (email: string, salesmanName: string, permissions: StaffPermissions) => void
  onCreateStaffCredentials?: (
    identifier: string,
    password: string,
    salesmanName: string,
    permissions: StaffPermissions,
  ) => Promise<{ ok: boolean; errorMessage?: string }>
  onToggleStaffInvite: (invite: StaffInvite, active: boolean) => void
  onUpdateStaffPermissions: (invite: StaffInvite, permissions: StaffPermissions) => void
  onDeleteStaffInvite: (email: string) => void
}

const PERMISSION_META: {
  key: keyof StaffPermissions
  label: string
  hint: string
}[] = [
  { key: 'canDirectPrint', label: 'Direct Print', hint: 'Bina approval ke print' },
  { key: 'canManageProducts', label: 'Manage Products', hint: 'Add / Edit / Delete / Bulk Import' },
  { key: 'canAccessComplaints', label: 'Breakage & Complaints', hint: 'Complaints module access' },
  { key: 'canPrintChaiSlip', label: 'Chai ki Parchi', hint: 'Print tea slip (shared tally)' },
  { key: 'canAccessTransfers', label: 'Stock Transfer', hint: 'Main / Godown / Branch 2' },
  { key: 'canAccessDadaAbu', label: 'Dada Abu Khata', hint: 'Weekly Khata access' },
  { key: 'canMarkAttendance', label: 'Mark Haazri (Only)', hint: 'Sirf Haazri screen — Bill, Items, Receipts, Print sab band!' },
  { key: 'canAddScrapExchange', label: 'Scrap Exchange', hint: 'Bill par purane bartan/scrap add kare' },
  { key: 'canShareReceipts', label: 'Share Bill', hint: 'WhatsApp share' },
  { key: 'canEditSettings', label: 'Edit Settings', hint: 'Shop name, logo, font (no printer)' },
]

export function CloudSyncCard({
  user,
  cloudRole,
  assignedSalesman,
  salesmen,
  staffInvites,
  accessRequests = [],
  needsExternalBrowser,
  isSyncingSeed,
  onSignIn,
  onSignOut,
  onSyncSeedToCloud,
  onOpenAccessRequests,
  onAddStaffInvite,
  onCreateStaffCredentials,
  onToggleStaffInvite,
  onUpdateStaffPermissions,
  onDeleteStaffInvite,
}: CloudSyncCardProps) {
  const [addMode, setAddMode] = useState<'phone' | 'gmail'>('phone')
  const [inviteEmail, setInviteEmail] = useState('')
  const [credIdentifier, setCredIdentifier] = useState('')
  const [credPassword, setCredPassword] = useState('')
  const [showCredPass, setShowCredPass] = useState(false)
  const [credBusy, setCredBusy] = useState(false)
  const [credErr, setCredErr] = useState('')
  const [inviteSalesman, setInviteSalesman] = useState(salesmen[0] || 'Staff')
  const [invitePerms, setInvitePerms] = useState<StaffPermissions>({
    ...DEFAULT_STAFF_PERMISSIONS,
  })
  const [confirmDeleteInvite, setConfirmDeleteInvite] = useState<StaffInvite | null>(null)

  const handleSubmitInvite = async (e: React.FormEvent) => {
    e.preventDefault()
    setCredErr('')
    if (addMode === 'gmail') {
      const clean = inviteEmail.trim().toLowerCase()
      if (!clean || !clean.includes('@')) return
      onAddStaffInvite(clean, inviteSalesman || salesmen[0] || 'Staff', invitePerms)
      setInviteEmail('')
      setInvitePerms({ ...DEFAULT_STAFF_PERMISSIONS })
      return
    }
    if (!onCreateStaffCredentials) return
    const parsed = parseLoginIdentifier(credIdentifier)
    if (!parsed || parsed.kind === 'email') {
      setCredErr('Sahi Phone Number (e.g. 03001234567) ya Username (e.g. ali_sales) likhein.')
      return
    }
    if (credPassword.trim().length < 6) {
      setCredErr('Password kam az kam 6 characters ka rakhein.')
      return
    }
    setCredBusy(true)
    try {
      const res = await onCreateStaffCredentials(
        credIdentifier,
        credPassword,
        inviteSalesman || salesmen[0] || 'Staff',
        invitePerms,
      )
      if (!res.ok) {
        setCredErr(res.errorMessage || 'Account nahi ban saka.')
        return
      }
      setCredIdentifier('')
      setCredPassword('')
      setInvitePerms({ ...DEFAULT_STAFF_PERMISSIONS })
    } finally {
      setCredBusy(false)
    }
  }

  const toggleInvitePerm = (key: keyof StaffPermissions) => {
    setInvitePerms((prev) => {
      const nextVal = !prev[key]
      if (key === 'canManageProducts') {
        return {
          ...prev,
          canManageProducts: nextVal,
          canAddItems: nextVal,
          canEditItems: nextVal,
          canDeleteItems: nextVal,
        }
      }
      return { ...prev, [key]: nextVal }
    })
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
          <p className="text-xs leading-relaxed text-slate-600">
            Apne <strong>Owner Google Account</strong> (<code>hanan4611100@gmail.com</code>) ya
            approved staff Gmail se {isNativeApk ? 'direct is app ke andar ' : ''}sign in karein
            taake Items catalog aur saare mobiles real-time sync hon. Internet band hone par bhi
            local cache se billing chalti rehti hai.
          </p>
          <button
            type="button"
            onClick={onSignIn}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[#146356] text-sm font-bold text-white shadow-xs transition hover:bg-[#0F4E44] active:scale-[0.98]"
          >
            <LogIn className="h-4 w-4" />
            Sign in with Google
          </button>
          {needsExternalBrowser && !isNativeApk && (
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
              {accessRequests.length > 0 && onOpenAccessRequests && (
                <button
                  type="button"
                  onClick={onOpenAccessRequests}
                  className="flex w-full items-center justify-between gap-2 rounded-2xl border border-amber-300 bg-amber-50 px-3.5 py-3 text-left transition hover:bg-amber-100 active:scale-[0.99]"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-white">
                      <UserCheck className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-xs font-extrabold text-amber-950">
                        {accessRequests.length} New Login Request
                        {accessRequests.length > 1 ? 's' : ''} Waiting!
                      </div>
                      <div className="truncate text-[10.5px] font-medium text-amber-800">
                        Tap to approve &amp; assign permissions
                      </div>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-full bg-amber-600 px-2.5 py-1 text-[10.5px] font-extrabold text-white">
                    Review
                  </span>
                </button>
              )}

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
                  Approved Staff Mobiles &amp; Permissions ({staffInvites.length} added)
                </div>
                <p className="mb-3 text-[11px] text-slate-500">
                  Har larke ke liye alag permission set karein — kaun direct print kare, kaun
                  nayi item add/edit/delete kare, aur kaun sirf Owner approval se bill nikale.
                </p>

                <form onSubmit={handleSubmitInvite} className="space-y-2.5">
                  {/* Add Mode Switcher */}
                  <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-slate-200 bg-white p-1">
                    <button
                      type="button"
                      onClick={() => {
                        setAddMode('phone')
                        setCredErr('')
                      }}
                      className={`flex h-8 items-center justify-center gap-1 rounded-lg text-[11px] font-extrabold transition ${
                        addMode === 'phone'
                          ? 'bg-[#146356] text-white'
                          : 'text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <Phone className="h-3 w-3" />
                      Phone / Username
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAddMode('gmail')
                        setCredErr('')
                      }}
                      className={`flex h-8 items-center justify-center gap-1 rounded-lg text-[11px] font-extrabold transition ${
                        addMode === 'gmail'
                          ? 'bg-[#146356] text-white'
                          : 'text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <LogIn className="h-3 w-3" />
                      Gmail
                    </button>
                  </div>

                  {addMode === 'phone' ? (
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <input
                        type="text"
                        required
                        autoComplete="off"
                        autoCapitalize="none"
                        value={credIdentifier}
                        onChange={(e) => {
                          setCredIdentifier(e.target.value)
                          setCredErr('')
                        }}
                        placeholder="03001234567 ya abdul"
                        aria-label="Staff phone number or username"
                        className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-900 focus:border-[#146356] focus:outline-none"
                      />
                      <div className="relative">
                        <input
                          type={showCredPass ? 'text' : 'password'}
                          required
                          autoComplete="new-password"
                          value={credPassword}
                          onChange={(e) => {
                            setCredPassword(e.target.value)
                            setCredErr('')
                          }}
                          placeholder="Password (min 6)"
                          aria-label="Staff login password"
                          className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 pr-9 text-xs font-semibold text-slate-900 focus:border-[#146356] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => setShowCredPass((v) => !v)}
                          aria-label="Toggle password"
                          className="absolute top-1/2 right-2.5 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                        >
                          {showCredPass ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <input
                      type="email"
                      required
                      value={inviteEmail}
                      onChange={(e) => setInviteEmail(e.target.value)}
                      placeholder="staff.name@gmail.com"
                      aria-label="Staff Gmail address"
                      className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-900 focus:border-[#146356] focus:outline-none"
                    />
                  )}

                  {credErr && (
                    <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] font-bold leading-snug text-rose-800">
                      {credErr}
                    </div>
                  )}

                  <div className="flex gap-2">
                    <input
                      type="text"
                      list="cloud-salesmen-options"
                      required
                      value={inviteSalesman}
                      onChange={(e) => setInviteSalesman(e.target.value)}
                      placeholder="Salesman name (pick or type new)"
                      aria-label="Assign salesman name"
                      className="h-10 flex-1 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-900 focus:border-[#146356] focus:outline-none"
                    />
                    <datalist id="cloud-salesmen-options">
                      {salesmen.map((s) => (
                        <option key={s} value={s} />
                      ))}
                    </datalist>
                    <button
                      type="submit"
                      disabled={credBusy}
                      className="flex h-10 shrink-0 items-center gap-1 rounded-xl bg-[#146356] px-3.5 text-xs font-bold text-white transition hover:bg-[#0F4E44] active:scale-[0.98] disabled:opacity-60"
                    >
                      {addMode === 'phone' ? <KeyRound className="h-3.5 w-3.5" /> : <UserPlus className="h-3.5 w-3.5" />}
                      {credBusy ? 'Saving...' : addMode === 'phone' ? 'Create' : 'Approve'}
                    </button>
                  </div>

                  {/* Quick permissions picker for new staff */}
                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {PERMISSION_META.map(({ key, label }) => {
                      const on = invitePerms[key]
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => toggleInvitePerm(key)}
                          className={`rounded-full px-2.5 py-1 text-[10.5px] font-bold transition ${
                            on
                              ? 'bg-[#146356] text-white'
                              : 'border border-slate-200 bg-white text-slate-500 hover:bg-slate-100'
                          }`}
                        >
                          {on ? '✓ ' : '+ '}
                          {label}
                        </button>
                      )
                    })}
                  </div>
                </form>

                {staffInvites.length > 0 && (
                  <ul className="mt-3.5 space-y-2.5">
                    {staffInvites.map((inv) => {
                      const perms = normalizeStaffPermissions(inv.permissions)
                      const prettyLogin = inv.loginLabel || formatUserLoginLabel(inv.email)
                      const isPhone = inv.loginType === 'phone' || inv.email.startsWith('p_') && inv.email.endsWith('@login.hananpos.app')
                      const isUser = inv.loginType === 'username' || inv.email.startsWith('u_') && inv.email.endsWith('@login.hananpos.app')
                      return (
                        <li
                          key={inv.email}
                          className="rounded-2xl border border-slate-200 bg-white p-3"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold text-slate-900">
                                <span className="truncate">{inv.salesmanName}</span>
                                {(isPhone || isUser) && (
                                  <span className="rounded-full bg-teal-50 px-1.5 py-0.5 text-[9.5px] font-extrabold text-teal-800 ring-1 ring-teal-200">
                                    {isPhone ? 'Phone' : 'User'}
                                  </span>
                                )}
                              </div>
                              <div className="truncate text-[10.5px] text-slate-500">
                                {prettyLogin}
                              </div>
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
                              onClick={() => setConfirmDeleteInvite(inv)}
                              aria-label={`Remove staff access for ${inv.email}`}
                              title="Delete staff access"
                              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>

                          {/* Live Per-Staff Permission Toggles */}
                          <div className="mt-2.5 border-t border-slate-100 pt-2">
                            <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                              Permissions (tap to allow / block)
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {PERMISSION_META.map(({ key, label, hint }) => {
                                const allowed = perms[key]
                                return (
                                  <button
                                    key={key}
                                    type="button"
                                    title={hint}
                                    onClick={() => {
                                      const nextVal = !allowed
                                      const nextPerms: StaffPermissions =
                                        key === 'canManageProducts'
                                          ? {
                                              ...perms,
                                              canManageProducts: nextVal,
                                              canAddItems: nextVal,
                                              canEditItems: nextVal,
                                              canDeleteItems: nextVal,
                                            }
                                          : { ...perms, [key]: nextVal }
                                      onUpdateStaffPermissions(inv, nextPerms)
                                    }}
                                    className={`rounded-full px-2.5 py-1 text-[10.5px] font-bold transition active:scale-95 ${
                                      allowed
                                        ? 'bg-[#E2EFEA] text-[#146356] ring-1 ring-[#146356]/30'
                                        : 'bg-slate-100 text-slate-500 ring-1 ring-slate-200/80 hover:bg-slate-200/70'
                                    }`}
                                  >
                                    {allowed ? '✓ ' : '✕ '}
                                    {label}
                                  </button>
                                )
                              })}
                            </div>
                          </div>
                        </li>
                      )
                    })}
                  </ul>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {confirmDeleteInvite && (
        <div
          className="fixed inset-0 z-[90] flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-[1px] sm:items-center sm:p-4"
          onClick={() => setConfirmDeleteInvite(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm space-y-3 rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl"
          >
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
                <Trash2 className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-base font-extrabold text-slate-900">
                  Staff Access Delete Karein?
                </h3>
                <p className="mt-0.5 text-xs text-slate-600">
                  <strong>{confirmDeleteInvite.salesmanName}</strong> (
                  {confirmDeleteInvite.loginLabel || formatUserLoginLabel(confirmDeleteInvite.email)}
                  )
                </p>
              </div>
            </div>
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-[11.5px] font-medium text-amber-950">
              Agar sirf login rokna ho to <strong>Disable</strong> karna behtar hai. Delete karne par
              dobara add karne ke liye purana password chahiye hoga.
            </div>
            <div className="flex flex-col gap-2">
              {confirmDeleteInvite.active && (
                <button
                  type="button"
                  onClick={() => {
                    onToggleStaffInvite(confirmDeleteInvite, false)
                    setConfirmDeleteInvite(null)
                  }}
                  className="h-11 w-full rounded-2xl bg-[#146356] text-xs font-extrabold text-white shadow-xs transition hover:bg-[#0F4E44]"
                >
                  Sirf Disable Karein (Safe)
                </button>
              )}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmDeleteInvite(null)}
                  className="h-11 rounded-2xl border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const targetEmail = confirmDeleteInvite.email
                    setConfirmDeleteInvite(null)
                    onDeleteStaffInvite(targetEmail)
                  }}
                  className="h-11 rounded-2xl bg-rose-600 text-xs font-extrabold text-white transition hover:bg-rose-700"
                >
                  Yes, Delete
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}

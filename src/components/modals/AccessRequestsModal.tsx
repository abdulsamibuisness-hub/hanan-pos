import { Check, Clock, ShieldAlert, Trash2, UserCheck, X } from 'lucide-react'
import { useState } from 'react'
import { DEFAULT_STAFF_PERMISSIONS } from '../../lib/cloudSync'
import { formatDateTime } from '../../lib/format'
import type { AccessRequest, StaffPermissions } from '../../types'

interface AccessRequestsModalProps {
  open: boolean
  requests: AccessRequest[]
  salesmen: string[]
  onClose: () => void
  onApprove: (req: AccessRequest, salesmanName: string, permissions: StaffPermissions) => void
  onReject: (req: AccessRequest) => void
}

const PERMISSION_OPTIONS: {
  key: keyof StaffPermissions
  label: string
  hint: string
}[] = [
  { key: 'canDirectPrint', label: 'Direct Print', hint: 'Print without approval' },
  { key: 'canManageProducts', label: 'Manage Products', hint: 'Add / Edit / Delete / Bulk Import' },
  { key: 'canAccessComplaints', label: 'Breakage & Complaints', hint: 'Complaints module access' },
  { key: 'canPrintChaiSlip', label: 'Chai ki Parchi', hint: 'Print tea slip' },
  { key: 'canAccessTransfers', label: 'Stock Transfer', hint: 'Main / Godown / Branch 2' },
  { key: 'canAccessDadaAbu', label: 'Dada Abu Khata', hint: 'Weekly Khata access' },
  { key: 'canMarkAttendance', label: 'Mark Haazri (Only)', hint: 'Sirf Haazri — Billing, Items, Receipts, Print sab band' },
  { key: 'canAddScrapExchange', label: 'Scrap Exchange', hint: 'Add scrap on bills' },
  { key: 'canShareReceipts', label: 'Share Bill', hint: 'WhatsApp share' },
  { key: 'canEditSettings', label: 'Edit Settings', hint: 'Shop name, logo, font' },
]

export function AccessRequestsModal({
  open,
  requests,
  salesmen,
  onClose,
  onApprove,
  onReject,
}: AccessRequestsModalProps) {
  const [draftNames, setDraftNames] = useState<Record<string, string>>({})
  const [draftPerms, setDraftPerms] = useState<Record<string, StaffPermissions>>({})

  if (!open) return null

  const getSalesmanName = (req: AccessRequest) =>
    draftNames[req.uid] !== undefined ? draftNames[req.uid] : req.displayName || 'Staff'

  const getPerms = (uid: string): StaffPermissions =>
    draftPerms[uid] ?? { ...DEFAULT_STAFF_PERMISSIONS }

  const togglePerm = (uid: string, key: keyof StaffPermissions) => {
    setDraftPerms((prev) => {
      const current = prev[uid] ?? { ...DEFAULT_STAFF_PERMISSIONS }
      const nextVal = !current[key]
      return {
        ...prev,
        [uid]:
          key === 'canManageProducts'
            ? {
                ...current,
                canManageProducts: nextVal,
                canAddItems: nextVal,
                canEditItems: nextVal,
                canDeleteItems: nextVal,
              }
            : {
                ...current,
                [key]: nextVal,
              },
      }
    })
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="access-requests-title"
        className="animate-slide-up flex max-h-[90vh] w-full max-w-2xl flex-col rounded-t-3xl bg-[#F6F4EE] shadow-2xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 rounded-t-3xl border-b border-[#E5E2D9] bg-white px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 text-amber-800">
              <UserCheck className="h-5 w-5" />
            </div>
            <div>
              <h2 id="access-requests-title" className="text-base font-extrabold text-slate-900">
                New Login Access Requests ({requests.length})
              </h2>
              <p className="text-xs text-slate-500">
                Approve staff Gmail, assign salesman name &amp; set permissions
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close access requests"
            className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4">
          {requests.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
                <Check className="h-6 w-6" />
              </div>
              <p className="text-sm font-bold text-slate-800">No pending login requests</p>
              <p className="mt-1 max-w-xs text-xs text-slate-500">
                Jab koi naya larka apne Gmail se app mein sign in karega, foran yahan alert aa
                jayega.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {requests.map((req) => {
                const dt = formatDateTime(req.requestedAt)
                const assignedName = getSalesmanName(req)
                const perms = getPerms(req.uid)
                return (
                  <div
                    key={req.uid}
                    className="overflow-hidden rounded-3xl border border-amber-200 bg-white shadow-sm"
                  >
                    <div className="flex items-center justify-between gap-2 bg-[#146356] px-4 py-2.5 text-white">
                      <div className="min-w-0">
                        <div className="truncate text-sm font-extrabold">
                          {req.displayName || 'New Staff'}
                        </div>
                        <div className="truncate text-[11px] text-emerald-100">{req.email}</div>
                      </div>
                      <div className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white/15 px-2.5 py-1 text-[10.5px] font-semibold">
                        <Clock className="h-3 w-3" />
                        {dt.time}
                      </div>
                    </div>

                    <div className="space-y-3 p-4">
                      <div>
                        <label
                          htmlFor={`req-salesman-${req.uid}`}
                          className="mb-1 block text-xs font-bold text-slate-700"
                        >
                          Assign Salesman Name (staff will only see this name)
                        </label>
                        <input
                          id={`req-salesman-${req.uid}`}
                          type="text"
                          list={`req-salesmen-list-${req.uid}`}
                          value={assignedName}
                          onChange={(e) =>
                            setDraftNames((prev) => ({ ...prev, [req.uid]: e.target.value }))
                          }
                          placeholder="e.g. Abid Bhatti"
                          className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-semibold text-slate-900 focus:border-[#146356] focus:bg-white focus:outline-none"
                        />
                        <datalist id={`req-salesmen-list-${req.uid}`}>
                          {salesmen.map((s) => (
                            <option key={s} value={s} />
                          ))}
                        </datalist>
                      </div>

                      <div>
                        <div className="mb-1.5 flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-wider text-slate-500">
                          <ShieldAlert className="h-3.5 w-3.5 text-amber-600" />
                          Permissions (default: Share Bill only)
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {PERMISSION_OPTIONS.map(({ key, label, hint }) => {
                            const on = perms[key]
                            return (
                              <button
                                key={key}
                                type="button"
                                title={hint}
                                onClick={() => togglePerm(req.uid, key)}
                                className={`rounded-full px-3 py-1.5 text-[11px] font-bold transition active:scale-95 ${
                                  on
                                    ? 'bg-[#146356] text-white'
                                    : 'border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                                }`}
                              >
                                {on ? '✓ ' : '+ '}
                                {label}
                              </button>
                            )
                          })}
                        </div>
                      </div>

                      <div className="grid grid-cols-[1.5fr_1fr] gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() =>
                            onApprove(req, assignedName.trim() || req.displayName || 'Staff', perms)
                          }
                          className="flex h-11 items-center justify-center gap-1.5 rounded-2xl bg-emerald-600 text-xs font-extrabold text-white shadow-xs transition hover:bg-emerald-700 active:scale-[0.98]"
                        >
                          <UserCheck className="h-4 w-4" />
                          Approve &amp; Activate
                        </button>
                        <button
                          type="button"
                          onClick={() => onReject(req)}
                          className="flex h-11 items-center justify-center gap-1.5 rounded-2xl border border-rose-200 bg-rose-50 text-xs font-bold text-rose-700 transition hover:bg-rose-100 active:scale-[0.98]"
                        >
                          <Trash2 className="h-4 w-4" />
                          Reject
                        </button>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

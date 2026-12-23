import { Ban, CheckCircle2, Clock, Printer, Save, Share2, ShieldCheck } from 'lucide-react'
import type { ReceiptStatus } from '../types'

interface StatusBadgeProps {
  status: ReceiptStatus
}

export function StatusBadge({ status }: StatusBadgeProps) {
  if (status === 'Pending Approval') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-900 ring-1 ring-amber-300">
        <Clock className="h-3 w-3" />
        Pending Approval
      </span>
    )
  }
  if (status === 'Approved') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2.5 py-0.5 text-[11px] font-bold text-teal-800 ring-1 ring-teal-200">
        <ShieldCheck className="h-3 w-3" />
        Approved
      </span>
    )
  }
  if (status === 'Rejected') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-bold text-rose-700 ring-1 ring-rose-200">
        <Ban className="h-3 w-3" />
        Rejected
      </span>
    )
  }
  if (status === 'Printed (LAN)') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200/80">
        <Printer className="h-3 w-3" />
        Printed (LAN)
      </span>
    )
  }
  if (status === 'Sent to Print') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 ring-1 ring-amber-200/80">
        <CheckCircle2 className="h-3 w-3" />
        Sent to Print
      </span>
    )
  }
  if (status === 'Shared') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2.5 py-0.5 text-[11px] font-semibold text-sky-700 ring-1 ring-sky-200/80">
        <Share2 className="h-3 w-3" />
        Shared
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700 ring-1 ring-slate-200/80">
      <Save className="h-3 w-3" />
      Saved
    </span>
  )
}

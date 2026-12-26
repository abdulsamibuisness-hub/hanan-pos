import { CheckCircle2, Store, User } from 'lucide-react'
import { useMemo, useState } from 'react'
import { formatDateTime, formatRs, sanitizeNumberInput } from '../lib/format'
import type { OutsideEntry } from '../types'

interface OutsideKhataTabProps {
  entries: OutsideEntry[]
  onToggleSettled: (id: string, settled: boolean) => void
  onUpdateCost: (id: string, purchaseCost: number | null) => void
}

export function OutsideKhataTab({
  entries,
  onToggleSettled,
  onUpdateCost,
}: OutsideKhataTabProps) {
  const [filter, setFilter] = useState<'all' | 'udhaar' | 'cash' | 'pending_cost'>('all')

  const stats = useMemo(() => {
    const unpaidUdhaar = entries
      .filter((e) => e.paymentMode === 'Udhaar' && !e.settled && e.purchaseCost !== null)
      .reduce((s, e) => s + (e.purchaseCost || 0) * e.qty, 0)
    const cashPaid = entries
      .filter((e) => e.paymentMode === 'Cash' && e.purchaseCost !== null)
      .reduce((s, e) => s + (e.purchaseCost || 0) * e.qty, 0)
    const totalProfit = entries
      .filter((e) => e.purchaseCost !== null)
      .reduce((s, e) => s + (e.salePrice - (e.purchaseCost || 0)) * e.qty, 0)
    const pendingCosts = entries.filter((e) => e.purchaseCost === null).length
    return { unpaidUdhaar, cashPaid, totalProfit, pendingCosts }
  }, [entries])

  const filtered = useMemo(
    () =>
      entries
        .filter((e) => {
          if (filter === 'udhaar') return e.paymentMode === 'Udhaar'
          if (filter === 'cash') return e.paymentMode === 'Cash'
          if (filter === 'pending_cost') return e.purchaseCost === null
          return true
        })
        .sort((a, b) => b.createdAt - a.createdAt),
    [entries, filter],
  )

  return (
    <div className="mx-auto w-full max-w-4xl space-y-4 px-4 pt-3 pb-24 lg:px-6 lg:py-5">
      <div>
        <h2 className="text-lg font-extrabold tracking-tight text-slate-900">
          Outside Market Item Khata
        </h2>
        <p className="text-xs text-slate-500">
          Fill or update deferred purchase cost anytime • Track Brought By, Reason &amp; Udhaar (Dena Hai)
        </p>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3">
          <div className="text-[10px] font-bold uppercase text-amber-800">Udhaar (Dena Hai)</div>
          <div className="tabular-nums mt-1 text-sm font-extrabold text-amber-950 sm:text-base">
            {formatRs(stats.unpaidUdhaar)}
          </div>
        </div>
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-3">
          <div className="text-[10px] font-bold uppercase text-rose-800">Cash Diya</div>
          <div className="tabular-nums mt-1 text-sm font-extrabold text-rose-950 sm:text-base">
            {formatRs(stats.cashPaid)}
          </div>
        </div>
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-3">
          <div className="text-[10px] font-bold uppercase text-emerald-800">Munafa</div>
          <div className="tabular-nums mt-1 text-sm font-extrabold text-emerald-950 sm:text-base">
            {formatRs(stats.totalProfit)}
          </div>
        </div>
      </div>

      <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
        {(
          [
            { id: 'all', label: `All (${entries.length})` },
            { id: 'pending_cost', label: `Cost Pending (${stats.pendingCosts})` },
            { id: 'udhaar', label: 'Udhaar (Dena Hai)' },
            { id: 'cash', label: 'Cash Paid' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setFilter(t.id)}
            className={`h-8 shrink-0 rounded-full px-3.5 text-xs font-bold ${
              filter === t.id ? 'bg-slate-900 text-white' : 'border border-slate-200 bg-white text-slate-600'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="space-y-2.5">
        {filtered.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center text-xs text-slate-500">
            <Store className="mx-auto mb-2 h-7 w-7 text-slate-300" />
            No outside market items in this filter.
          </div>
        ) : (
          filtered.map((e) => {
            const dt = formatDateTime(e.createdAt)
            const hasCost = e.purchaseCost !== null && e.purchaseCost !== undefined
            const costTotal = hasCost ? (e.purchaseCost || 0) * e.qty : null
            const profitTotal = hasCost ? (e.salePrice - (e.purchaseCost || 0)) * e.qty : null
            return (
              <div
                key={e.id}
                className="space-y-2.5 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-sm font-bold text-slate-900">
                        {e.itemName} (×{e.qty})
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          e.paymentMode === 'Udhaar'
                            ? e.settled
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-amber-100 text-amber-900'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {e.paymentMode === 'Udhaar'
                          ? e.settled
                            ? 'Udhaar Paid'
                            : 'Udhaar (Dena Hai)'
                          : 'Cash'}
                      </span>
                      {!hasCost && (
                        <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-800">
                          Cost Pending
                        </span>
                      )}
                    </div>
                    <div className="mt-1 text-[11px] text-slate-600">
                      Shopkeeper: <strong>{e.shopkeeper}</strong> • Sale: {formatRs(e.salePrice * e.qty)}
                      {costTotal !== null && (
                        <>
                          {' '}• Cost: {formatRs(costTotal)} • Profit:{' '}
                          <strong className={profitTotal! >= 0 ? 'text-emerald-700' : 'text-rose-700'}>
                            {formatRs(profitTotal!)}
                          </strong>
                        </>
                      )}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-[10.5px] text-slate-500">
                      {e.broughtBy && (
                        <span className="inline-flex items-center gap-1 rounded bg-[#E2EFEA] px-2 py-0.5 font-semibold text-[#146356]">
                          <User className="h-3 w-3" />
                          Brought by: {e.broughtBy}
                        </span>
                      )}
                      {e.reason && (
                        <span className="rounded bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
                          Reason: {e.reason}
                        </span>
                      )}
                      <span>
                        {dt.full} {e.invoiceNumber ? `• ${e.invoiceNumber}` : ''}
                      </span>
                    </div>
                  </div>
                  {e.paymentMode === 'Udhaar' && (
                    <button
                      type="button"
                      onClick={() => onToggleSettled(e.id, !e.settled)}
                      className={`flex h-9 shrink-0 items-center gap-1 rounded-xl px-3 text-xs font-bold ${
                        e.settled
                          ? 'border border-slate-200 bg-slate-50 text-slate-600'
                          : 'bg-emerald-600 text-white'
                      }`}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {e.settled ? 'Paid' : 'Mark Paid'}
                    </button>
                  )}
                </div>

                {/* Inline editable Purchase Cost (each) */}
                <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
                  <span className="shrink-0 font-semibold text-slate-600">Purchase Cost (each):</span>
                  <input
                    type="number"
                    inputMode="numeric"
                    min="0"
                    placeholder="Enter cost"
                    value={hasCost ? e.purchaseCost! : ''}
                    onChange={(ev) => {
                      const raw = ev.target.value.trim()
                      onUpdateCost(
                        e.id,
                        raw === '' ? null : Math.max(0, Math.round(sanitizeNumberInput(raw))),
                      )
                    }}
                    className="tabular-nums h-8 w-28 rounded-lg border border-slate-300 bg-white px-2 text-right font-bold text-slate-900 focus:border-[#146356] focus:outline-none"
                  />
                  {!hasCost && (
                    <span className="text-[10.5px] font-medium text-amber-800">
                      Fill to calculate profit
                    </span>
                  )}
                </div>
              </div>
            )
          })
        )}
      </div>
    </div>
  )
}

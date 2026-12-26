import { CheckCircle2, Store } from 'lucide-react'
import { useMemo, useState } from 'react'
import { formatDateTime, formatRs } from '../lib/format'
import type { OutsideEntry } from '../types'

interface OutsideKhataTabProps {
  entries: OutsideEntry[]
  onToggleSettled: (id: string, settled: boolean) => void
}

export function OutsideKhataTab({ entries, onToggleSettled }: OutsideKhataTabProps) {
  const [filter, setFilter] = useState<'all' | 'udhaar' | 'cash'>('all')

  const stats = useMemo(() => {
    const unpaidUdhaar = entries
      .filter((e) => e.paymentMode === 'Udhaar' && !e.settled)
      .reduce((s, e) => s + e.purchaseCost * e.qty, 0)
    const cashPaid = entries
      .filter((e) => e.paymentMode === 'Cash')
      .reduce((s, e) => s + e.purchaseCost * e.qty, 0)
    const totalProfit = entries.reduce((s, e) => s + (e.salePrice - e.purchaseCost) * e.qty, 0)
    return { unpaidUdhaar, cashPaid, totalProfit }
  }, [entries])

  const filtered = useMemo(
    () =>
      entries
        .filter((e) => {
          if (filter === 'udhaar') return e.paymentMode === 'Udhaar'
          if (filter === 'cash') return e.paymentMode === 'Cash'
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
          Items sourced from other shopkeepers • True Profit &amp; Payable Udhaar tracking
        </p>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3">
          <div className="text-[10px] font-bold uppercase text-amber-800">Unpaid Udhaar</div>
          <div className="tabular-nums mt-1 text-sm font-extrabold text-amber-950 sm:text-base">
            {formatRs(stats.unpaidUdhaar)}
          </div>
        </div>
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-3">
          <div className="text-[10px] font-bold uppercase text-rose-800">Cash Paid Out</div>
          <div className="tabular-nums mt-1 text-sm font-extrabold text-rose-950 sm:text-base">
            {formatRs(stats.cashPaid)}
          </div>
        </div>
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-3">
          <div className="text-[10px] font-bold uppercase text-emerald-800">True Profit</div>
          <div className="tabular-nums mt-1 text-sm font-extrabold text-emerald-950 sm:text-base">
            {formatRs(stats.totalProfit)}
          </div>
        </div>
      </div>

      <div className="flex gap-1.5">
        {(
          [
            { id: 'all', label: `All (${entries.length})` },
            { id: 'udhaar', label: 'Udhaar Payable' },
            { id: 'cash', label: 'Cash Paid' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setFilter(t.id)}
            className={`h-8 rounded-full px-3.5 text-xs font-bold ${
              filter === t.id ? 'bg-slate-900 text-white' : 'border border-slate-200 bg-white text-slate-600'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="space-y-2">
        {filtered.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center text-xs text-slate-500">
            <Store className="mx-auto mb-2 h-7 w-7 text-slate-300" />
            No outside market items logged yet. Use &quot;+ Outside Item&quot; on Register.
          </div>
        ) : (
          filtered.map((e) => {
            const dt = formatDateTime(e.createdAt)
            const costTotal = e.purchaseCost * e.qty
            const profitTotal = (e.salePrice - e.purchaseCost) * e.qty
            return (
              <div
                key={e.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5"
              >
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
                          : 'Udhaar Payable'
                        : 'Cash'}
                    </span>
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-500">
                    Shopkeeper: <strong>{e.shopkeeper}</strong> • Cost: {formatRs(costTotal)} •
                    Profit: <strong className="text-emerald-700">{formatRs(profitTotal)}</strong>
                  </div>
                  <div className="text-[10px] text-slate-400">
                    {dt.full} {e.invoiceNumber ? `• ${e.invoiceNumber}` : ''}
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
            )
          })
        )}
      </div>
    </div>
  )
}

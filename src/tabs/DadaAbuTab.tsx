import { ArrowDownLeft, ArrowUpRight, BookOpen, CalendarCheck, CheckCircle2, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { formatDateTime, formatRs, generateId, sanitizeNumberInput } from '../lib/format'
import type { DadaAbuDirection, DadaAbuEntry, DadaAbuWeekSettlement } from '../types'

interface DadaAbuTabProps {
  entries: DadaAbuEntry[]
  settlements: DadaAbuWeekSettlement[]
  onAddEntry: (entry: DadaAbuEntry) => void
  onUpdateRate: (id: string, rate: number | null) => void
  onDeleteEntry: (id: string) => void
  onSettleWeek: (settlement: DadaAbuWeekSettlement) => void
}

export function DadaAbuTab({
  entries,
  settlements,
  onAddEntry,
  onUpdateRate,
  onDeleteEntry,
  onSettleWeek,
}: DadaAbuTabProps) {
  const [view, setView] = useState<'ledger' | 'thursday' | 'archive'>('ledger')
  const [direction, setDirection] = useState<DadaAbuDirection>('in')
  const [itemName, setItemName] = useState('')
  const [qty, setQty] = useState('1')
  const [rate, setRate] = useState('')
  const [note, setNote] = useState('')

  const totals = useMemo(() => {
    let totalIn = 0
    let totalOut = 0
    let pendingRates = 0
    for (const e of entries) {
      if (e.rate === null || e.rate === undefined) {
        pendingRates++
        continue
      }
      const amt = Math.round(e.rate * e.qty)
      if (e.direction === 'in') totalIn += amt
      else totalOut += amt
    }
    return {
      totalIn,
      totalOut,
      net: totalIn - totalOut, // > 0 Payable to Dada Abu, < 0 Receivable from Dada Abu
      pendingRates,
    }
  }, [entries])

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!itemName.trim()) return
    const numQty = Math.max(1, Math.round(sanitizeNumberInput(qty)) || 1)
    const numRate = rate.trim() === '' ? null : Math.max(0, Math.round(sanitizeNumberInput(rate)))
    onAddEntry({
      id: generateId('da'),
      direction,
      itemName: itemName.trim(),
      qty: numQty,
      rate: numRate,
      note: note.trim() || undefined,
      createdAt: Date.now(),
    })
    setItemName('')
    setQty('1')
    setRate('')
    setNote('')
  }

  const handleSettle = () => {
    if (entries.length === 0) return
    onSettleWeek({
      id: generateId('daset'),
      settledAt: Date.now(),
      totalIn: totals.totalIn,
      totalOut: totals.totalOut,
      netBalance: totals.net,
      entryCount: entries.length,
      entriesSnapshot: entries,
    })
    setView('archive')
  }

  return (
    <div className="mx-auto w-full max-w-4xl space-y-4 px-4 pt-3 pb-24 lg:px-6 lg:py-5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-lg font-extrabold tracking-tight text-slate-900">
            Dada Abu Shop — Weekly Khata
          </h2>
          <p className="text-xs text-slate-500">
            Two-way exchange ledger • Rate can be left blank until Thursday Settlement
          </p>
        </div>
        <span className="shrink-0 rounded-full bg-amber-100 px-2.5 py-1 text-[10.5px] font-extrabold text-amber-900">
          Thu Settlement
        </span>
      </div>

      {/* Live Net Balance Card */}
      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-2xl border border-rose-200 bg-rose-50/70 p-3">
          <div className="text-[10px] font-bold uppercase text-rose-700">Received (Un se Aaya)</div>
          <div className="tabular-nums mt-1 text-sm font-extrabold text-rose-900 sm:text-base">
            {formatRs(totals.totalIn)}
          </div>
        </div>
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3">
          <div className="text-[10px] font-bold uppercase text-emerald-700">Sent (Un ko Gaya)</div>
          <div className="tabular-nums mt-1 text-sm font-extrabold text-emerald-900 sm:text-base">
            {formatRs(totals.totalOut)}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-3">
          <div className="text-[10px] font-bold uppercase text-slate-500">
            {totals.net > 0 ? 'Dena Hai' : totals.net < 0 ? 'Lena Hai' : 'Saaf'}
          </div>
          <div
            className={`tabular-nums mt-1 text-sm font-extrabold sm:text-base ${
              totals.net > 0 ? 'text-rose-700' : totals.net < 0 ? 'text-emerald-700' : 'text-slate-800'
            }`}
          >
            {formatRs(Math.abs(totals.net))}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={() => setView('ledger')}
          className={`flex h-10 items-center justify-center gap-1.5 rounded-2xl text-xs font-bold ${
            view === 'ledger' ? 'bg-[#146356] text-white' : 'border border-slate-200 bg-white text-slate-600'
          }`}
        >
          <BookOpen className="h-3.5 w-3.5" />
          Entries ({entries.length})
        </button>
        <button
          type="button"
          onClick={() => setView('thursday')}
          className={`flex h-10 items-center justify-center gap-1.5 rounded-2xl text-xs font-bold ${
            view === 'thursday' ? 'bg-amber-600 text-white' : 'border border-amber-200 bg-amber-50 text-amber-900'
          }`}
        >
          <CalendarCheck className="h-3.5 w-3.5" />
          Thursday ({totals.pendingRates})
        </button>
        <button
          type="button"
          onClick={() => setView('archive')}
          className={`flex h-10 items-center justify-center gap-1.5 rounded-2xl text-xs font-bold ${
            view === 'archive' ? 'bg-slate-900 text-white' : 'border border-slate-200 bg-white text-slate-600'
          }`}
        >
          <CheckCircle2 className="h-3.5 w-3.5" />
          Archived ({settlements.length})
        </button>
      </div>

      {view === 'ledger' && (
        <>
          {/* Quick Two-Way Entry Form */}
          <form
            onSubmit={handleSubmit}
            className="space-y-3 rounded-3xl border border-slate-200 bg-white p-4 shadow-2xs"
          >
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setDirection('in')}
                className={`flex h-11 items-center justify-center gap-1.5 rounded-2xl text-xs font-extrabold transition ${
                  direction === 'in'
                    ? 'bg-rose-600 text-white shadow-xs'
                    : 'border border-slate-200 bg-slate-50 text-slate-600'
                }`}
              >
                <ArrowDownLeft className="h-4 w-4" />
                In / Received (Un se Aaya)
              </button>
              <button
                type="button"
                onClick={() => setDirection('out')}
                className={`flex h-11 items-center justify-center gap-1.5 rounded-2xl text-xs font-extrabold transition ${
                  direction === 'out'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'border border-slate-200 bg-slate-50 text-slate-600'
                }`}
              >
                <ArrowUpRight className="h-4 w-4" />
                Out / Sent (Un ko Gaya)
              </button>
            </div>

            <input
              type="text"
              required
              value={itemName}
              onChange={(e) => setItemName(e.target.value)}
              placeholder="Item Name (e.g., Steel Degchi Set)"
              className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm font-medium focus:border-[#146356] focus:bg-white focus:outline-none"
            />
            <div className="grid grid-cols-3 gap-2">
              <input
                type="number"
                inputMode="numeric"
                min="1"
                required
                value={qty}
                onChange={(e) => setQty(e.target.value)}
                placeholder="Qty"
                className="tabular-nums h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-bold"
              />
              <input
                type="number"
                inputMode="numeric"
                min="0"
                value={rate}
                onChange={(e) => setRate(e.target.value)}
                placeholder="Rate (blank = pending)"
                className="tabular-nums col-span-2 h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-bold"
              />
            </div>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Note (optional)"
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs"
            />
            <button
              type="submit"
              className="h-11 w-full rounded-2xl bg-[#146356] text-xs font-extrabold text-white"
            >
              Add {direction === 'in' ? 'Received' : 'Sent'} Entry
            </button>
          </form>

          {/* Current Week Entries */}
          <div className="space-y-2">
            {entries.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center text-xs text-slate-500">
                Current week is clear. Add an In / Out entry above.
              </div>
            ) : (
              entries.map((entry) => {
                const dt = formatDateTime(entry.createdAt)
                const pending = entry.rate === null || entry.rate === undefined
                return (
                  <div
                    key={entry.id}
                    className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white p-3.5"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span
                          className={`shrink-0 rounded-md px-2 py-0.5 text-[10px] font-extrabold ${
                            entry.direction === 'in'
                              ? 'bg-rose-100 text-rose-800'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          {entry.direction === 'in' ? 'IN' : 'OUT'}
                        </span>
                        <span className="truncate text-sm font-bold text-slate-900">
                          {entry.itemName}
                        </span>
                        <span className="shrink-0 text-xs font-semibold text-slate-500">
                          ×{entry.qty}
                        </span>
                      </div>
                      <div className="mt-0.5 text-[10.5px] text-slate-400">
                        {dt.full} {entry.note ? `• ${entry.note}` : ''}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {pending ? (
                        <span className="rounded-full bg-amber-100 px-2.5 py-1 text-[10.5px] font-bold text-amber-800">
                          Rate Pending
                        </span>
                      ) : (
                        <span className="tabular-nums text-sm font-extrabold text-slate-900">
                          {formatRs((entry.rate || 0) * entry.qty)}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => onDeleteEntry(entry.id)}
                        aria-label="Delete entry"
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                )
              })
            )}
          </div>
        </>
      )}

      {view === 'thursday' && (
        <div className="space-y-3 rounded-3xl border border-amber-200 bg-white p-4 shadow-2xs">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900">Thursday Weekly Settlement</h3>
            <p className="text-xs text-slate-500">
              Pending rates yahan fill karein — Kul Hisab khud calculate ho jayega.
            </p>
          </div>

          {entries.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-500">No entries to settle this week.</p>
          ) : (
            <div className="space-y-2">
              {entries.map((entry) => (
                <div
                  key={entry.id}
                  className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`rounded px-1.5 py-0.5 text-[9.5px] font-extrabold ${
                          entry.direction === 'in'
                            ? 'bg-rose-100 text-rose-800'
                            : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        {entry.direction === 'in' ? 'IN' : 'OUT'}
                      </span>
                      <span className="truncate text-xs font-bold text-slate-900">
                        {entry.itemName} (×{entry.qty})
                      </span>
                    </div>
                  </div>
                  <input
                    type="number"
                    inputMode="numeric"
                    min="0"
                    placeholder="Rate"
                    value={entry.rate === null || entry.rate === undefined ? '' : entry.rate}
                    onChange={(e) => {
                      const raw = e.target.value.trim()
                      onUpdateRate(entry.id, raw === '' ? null : Math.max(0, Math.round(sanitizeNumberInput(raw))))
                    }}
                    className="tabular-nums h-9 w-24 rounded-lg border border-slate-300 bg-white px-2 text-right text-xs font-bold"
                  />
                  <div className="tabular-nums w-20 text-right text-xs font-extrabold text-slate-900">
                    {entry.rate !== null && entry.rate !== undefined
                      ? formatRs(entry.rate * entry.qty)
                      : 'Pending'}
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="rounded-2xl bg-[#E2EFEA] p-4 text-xs">
            <div className="flex justify-between font-semibold text-slate-700">
              <span>Total Received (Un se Aaya):</span>
              <span className="tabular-nums font-bold">{formatRs(totals.totalIn)}</span>
            </div>
            <div className="mt-1 flex justify-between font-semibold text-slate-700">
              <span>Total Sent (Un ko Gaya):</span>
              <span className="tabular-nums font-bold">{formatRs(totals.totalOut)}</span>
            </div>
            <div className="my-2 border-t border-[#C5DDD4]" />
            <div className="flex justify-between text-sm font-extrabold text-slate-900">
              <span>
                Kul Hisab ({totals.net > 0 ? 'Dada Abu ko Dena Hai' : totals.net < 0 ? 'Dada Abu se Lena Hai' : 'Saaf'}):
              </span>
              <span className="tabular-nums">{formatRs(Math.abs(totals.net))}</span>
            </div>
          </div>

          <button
            type="button"
            disabled={entries.length === 0 || totals.pendingRates > 0}
            onClick={handleSettle}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-amber-600 text-sm font-extrabold text-white transition hover:bg-amber-700 disabled:opacity-45"
          >
            <CheckCircle2 className="h-4 w-4" />
            {totals.pendingRates > 0
              ? `Fill ${totals.pendingRates} Pending Rate(s) First`
              : 'Settle Week & Reset Balance to Zero'}
          </button>
        </div>
      )}

      {view === 'archive' && (
        <div className="space-y-2.5">
          {settlements.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center text-xs text-slate-500">
              No archived Thursday settlements yet.
            </div>
          ) : (
            settlements.map((s) => {
              const dt = formatDateTime(s.settledAt)
              return (
                <div
                  key={s.id}
                  className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold text-slate-900">Settled: {dt.full}</span>
                    <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                      {s.entryCount} entries
                    </span>
                  </div>
                  <div className="mt-2 grid grid-cols-3 gap-2 text-xs">
                    <div>
                      <div className="text-[10px] text-slate-400">Received</div>
                      <div className="tabular-nums font-bold text-rose-700">{formatRs(s.totalIn)}</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-400">Sent</div>
                      <div className="tabular-nums font-bold text-emerald-700">{formatRs(s.totalOut)}</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-400">
                        {s.netBalance >= 0 ? 'Paid' : 'Received Net'}
                      </div>
                      <div className="tabular-nums font-extrabold text-slate-900">
                        {formatRs(Math.abs(s.netBalance))}
                      </div>
                    </div>
                  </div>
                </div>
              )
            })
          )}
        </div>
      )}
    </div>
  )
}

import {
  ArrowDownLeft,
  ArrowUpRight,
  Banknote,
  BookOpen,
  CalendarCheck,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  History,
  Trash2,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { formatDateTime, formatRs, generateId, sanitizeNumberInput } from '../lib/format'
import type { DadaAbuDirection, DadaAbuEntry, DadaAbuWeekSettlement } from '../types'

const PREV_BALANCE_WEEK_ID = 'prev_balance'

interface DadaAbuTabProps {
  entries: DadaAbuEntry[]
  settlements: DadaAbuWeekSettlement[]
  onAddEntry: (entry: DadaAbuEntry) => void
  onUpdateRate: (id: string, rate: number | null) => void
  onDeleteEntry: (id: string) => void
  onSettleWeek: (
    settlement: DadaAbuWeekSettlement,
    carryForwardEntry?: DadaAbuEntry | null,
  ) => void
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
  const [entryMode, setEntryMode] = useState<'item' | 'prev_balance'>('item')
  const [itemName, setItemName] = useState('')
  const [qty, setQty] = useState('1')
  const [rate, setRate] = useState('')
  const [note, setNote] = useState('')

  // Thursday partial settlement state (null paidInput = full amount by default)
  const [paidInput, setPaidInput] = useState<string | null>(null)
  const [settlementNote, setSettlementNote] = useState('')
  const [expandedArchiveId, setExpandedArchiveId] = useState<string | null>(null)

  const totals = useMemo(() => {
    let prevIn = 0
    let prevOut = 0
    let weekIn = 0
    let weekOut = 0
    let pendingRates = 0
    for (const e of entries) {
      if (e.rate === null || e.rate === undefined) {
        pendingRates++
        continue
      }
      const amt = Math.round(e.rate * e.qty)
      const isPrev = e.weekId === PREV_BALANCE_WEEK_ID
      if (e.direction === 'in') {
        if (isPrev) prevIn += amt
        else weekIn += amt
      } else {
        if (isPrev) prevOut += amt
        else weekOut += amt
      }
    }
    const totalIn = prevIn + weekIn
    const totalOut = prevOut + weekOut
    const previousBalance = prevIn - prevOut
    return {
      prevIn,
      prevOut,
      previousBalance, // > 0 Dena Tha, < 0 Lena Tha
      weekIn,
      weekOut,
      totalIn,
      totalOut,
      net: totalIn - totalOut, // > 0 Payable to Dada Abu, < 0 Receivable from Dada Abu
      pendingRates,
    }
  }, [entries])

  // Show Previous Balance entries first so opening balance is always obvious
  const sortedEntries = useMemo(() => {
    const prev = entries.filter((e) => e.weekId === PREV_BALANCE_WEEK_ID)
    const rest = entries.filter((e) => e.weekId !== PREV_BALANCE_WEEK_ID)
    return [...prev, ...rest]
  }, [entries])

  const absNet = Math.abs(totals.net)
  const paidAmount =
    totals.net === 0
      ? 0
      : paidInput === null
        ? absNet
        : paidInput.trim() === ''
          ? 0
          : Math.max(0, Math.round(sanitizeNumberInput(paidInput)))

  // Signed balance left after payment: > 0 Dena Hai, < 0 Lena Hai
  const remainingBalance =
    totals.net > 0
      ? totals.net - paidAmount
      : totals.net < 0
        ? totals.net + paidAmount
        : 0

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const isPrev = entryMode === 'prev_balance'
    const cleanName = isPrev
      ? itemName.trim() || 'Previous Balance (Pichla Baqaya)'
      : itemName.trim()
    if (!cleanName) return

    const numQty = isPrev ? 1 : Math.max(1, Math.round(sanitizeNumberInput(qty)) || 1)
    const numRate =
      rate.trim() === ''
        ? isPrev
          ? null
          : null
        : Math.max(0, Math.round(sanitizeNumberInput(rate)))
    if (isPrev && (numRate === null || numRate <= 0)) return

    const newEntry: DadaAbuEntry = {
      id: generateId('da'),
      direction,
      itemName: cleanName,
      qty: numQty,
      rate: numRate,
      createdAt: Date.now(),
      ...(note.trim() ? { note: note.trim() } : {}),
      ...(isPrev ? { weekId: PREV_BALANCE_WEEK_ID } : {}),
    }
    onAddEntry(newEntry)
    setItemName('')
    setQty('1')
    setRate('')
    setNote('')
    if (isPrev) setEntryMode('item')
  }

  const handleQuickPaymentPreset = (dir: DadaAbuDirection, label: string) => {
    setEntryMode('item')
    setDirection(dir)
    setItemName(label)
    setQty('1')
  }

  const handleSettle = () => {
    if (entries.length === 0 || totals.pendingRates > 0) return
    const settledAt = Date.now()
    const cleanNote = settlementNote.trim()

    const settlement: DadaAbuWeekSettlement = {
      id: generateId('daset'),
      settledAt,
      totalIn: totals.totalIn,
      totalOut: totals.totalOut,
      netBalance: totals.net,
      previousBalance: totals.previousBalance,
      paidAmount,
      remainingBalance,
      ...(cleanNote ? { settlementNote: cleanNote } : {}),
      entryCount: entries.length,
      entriesSnapshot: entries,
    }

    const carryForwardEntry: DadaAbuEntry | null =
      remainingBalance !== 0
        ? {
            id: generateId('da'),
            direction: remainingBalance > 0 ? 'in' : 'out',
            itemName: 'Previous Balance (Pichla Baqaya)',
            qty: 1,
            rate: Math.abs(remainingBalance),
            note: `Carry forward from ${formatDateTime(settledAt).date}${
              paidAmount > 0
                ? ` • ${totals.net > 0 ? 'Diye' : 'Liye'}: ${formatRs(paidAmount)}`
                : ''
            }${cleanNote ? ` • ${cleanNote}` : ''}`,
            createdAt: settledAt + 1,
            weekId: PREV_BALANCE_WEEK_ID,
          }
        : null

    onSettleWeek(settlement, carryForwardEntry)
    setPaidInput(null)
    setSettlementNote('')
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
            Two-way exchange ledger • Partial payment &amp; Previous Balance carry-forward
          </p>
        </div>
        <span className="shrink-0 rounded-full bg-amber-100 px-2.5 py-1 text-[10.5px] font-extrabold text-amber-900">
          Thu Settlement
        </span>
      </div>

      {/* Previous Balance Banner when active */}
      {totals.previousBalance !== 0 && (
        <div
          className={`flex items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 text-xs ${
            totals.previousBalance > 0
              ? 'border-amber-300 bg-amber-50 text-amber-950'
              : 'border-sky-300 bg-sky-50 text-sky-950'
          }`}
        >
          <div className="flex items-center gap-2 font-bold">
            <History className="h-4 w-4 shrink-0" />
            <span>
              Previous Balance (Pichla Baqaya) —{' '}
              {totals.previousBalance > 0 ? 'Dena Tha' : 'Lena Tha'}
            </span>
          </div>
          <span className="tabular-nums text-sm font-extrabold">
            {formatRs(Math.abs(totals.previousBalance))}
          </span>
        </div>
      )}

      {/* Live Net Balance Card */}
      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-2xl border border-rose-200 bg-rose-50/70 p-3">
          <div className="text-[10px] font-bold uppercase text-rose-700">
            {totals.previousBalance !== 0 ? 'Week In (Aaya)' : 'Received (Un se Aaya)'}
          </div>
          <div className="tabular-nums mt-1 text-sm font-extrabold text-rose-900 sm:text-base">
            {formatRs(totals.previousBalance !== 0 ? totals.weekIn : totals.totalIn)}
          </div>
        </div>
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3">
          <div className="text-[10px] font-bold uppercase text-emerald-700">
            {totals.previousBalance !== 0 ? 'Week Out (Gaya)' : 'Sent (Un ko Gaya)'}
          </div>
          <div className="tabular-nums mt-1 text-sm font-extrabold text-emerald-900 sm:text-base">
            {formatRs(totals.previousBalance !== 0 ? totals.weekOut : totals.totalOut)}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-3">
          <div className="text-[10px] font-bold uppercase text-slate-500">
            {totals.net > 0 ? 'Kul Dena Hai' : totals.net < 0 ? 'Kul Lena Hai' : 'Saaf'}
          </div>
          <div
            className={`tabular-nums mt-1 text-sm font-extrabold sm:text-base ${
              totals.net > 0
                ? 'text-rose-700'
                : totals.net < 0
                  ? 'text-emerald-700'
                  : 'text-slate-800'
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
            view === 'ledger'
              ? 'bg-[#146356] text-white'
              : 'border border-slate-200 bg-white text-slate-600'
          }`}
        >
          <BookOpen className="h-3.5 w-3.5" />
          Entries ({entries.length})
        </button>
        <button
          type="button"
          onClick={() => setView('thursday')}
          className={`flex h-10 items-center justify-center gap-1.5 rounded-2xl text-xs font-bold ${
            view === 'thursday'
              ? 'bg-amber-600 text-white'
              : 'border border-amber-200 bg-amber-50 text-amber-900'
          }`}
        >
          <CalendarCheck className="h-3.5 w-3.5" />
          Thursday ({totals.pendingRates})
        </button>
        <button
          type="button"
          onClick={() => setView('archive')}
          className={`flex h-10 items-center justify-center gap-1.5 rounded-2xl text-xs font-bold ${
            view === 'archive'
              ? 'bg-slate-900 text-white'
              : 'border border-slate-200 bg-white text-slate-600'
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
            {/* Quick shortcuts for Cash Paid / Received / Previous Balance */}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleQuickPaymentPreset('out', 'Cash Paid (Un ko Diye)')}
                className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[10.5px] font-bold text-emerald-800 hover:bg-emerald-100"
              >
                <Banknote className="h-3 w-3" />
                Cash Diye (Paid)
              </button>
              <button
                type="button"
                onClick={() => handleQuickPaymentPreset('in', 'Cash Received (Un se Liye)')}
                className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 text-[10.5px] font-bold text-rose-800 hover:bg-rose-100"
              >
                <Banknote className="h-3 w-3" />
                Cash Liye (Received)
              </button>
              <button
                type="button"
                onClick={() => {
                  setEntryMode((m) => (m === 'prev_balance' ? 'item' : 'prev_balance'))
                  setQty('1')
                }}
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10.5px] font-bold ${
                  entryMode === 'prev_balance'
                    ? 'border-amber-600 bg-amber-600 text-white'
                    : 'border-amber-200 bg-amber-50 text-amber-900 hover:bg-amber-100'
                }`}
              >
                <History className="h-3 w-3" />
                + Previous Balance
              </button>
            </div>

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
                {entryMode === 'prev_balance' ? 'Dena Hai (Payable)' : 'In / Received (Un se Aaya)'}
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
                {entryMode === 'prev_balance'
                  ? 'Lena Hai (Receivable)'
                  : 'Out / Sent (Un ko Gaya)'}
              </button>
            </div>

            {entryMode === 'prev_balance' ? (
              <>
                <input
                  type="number"
                  inputMode="numeric"
                  min="1"
                  required
                  value={rate}
                  onChange={(e) => setRate(e.target.value)}
                  placeholder="Previous Balance Amount (Rs.)"
                  className="tabular-nums h-11 w-full rounded-xl border border-amber-300 bg-amber-50/50 px-3.5 text-sm font-extrabold text-slate-900 focus:border-amber-500 focus:bg-white focus:outline-none"
                />
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Note (e.g., Pichlay haftay ka baqaya)"
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs"
                />
                <button
                  type="submit"
                  className="h-11 w-full rounded-2xl bg-amber-600 text-xs font-extrabold text-white hover:bg-amber-700"
                >
                  Add Previous Balance ({direction === 'in' ? 'Dena Hai' : 'Lena Hai'})
                </button>
              </>
            ) : (
              <>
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
                    placeholder="Rate / Amount (blank = pending)"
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
              </>
            )}
          </form>

          {/* Current Week Entries */}
          <div className="space-y-2">
            {sortedEntries.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center text-xs text-slate-500">
                Current week is clear. Add an In / Out entry above.
              </div>
            ) : (
              sortedEntries.map((entry) => {
                const dt = formatDateTime(entry.createdAt)
                const pending = entry.rate === null || entry.rate === undefined
                const isPrev = entry.weekId === PREV_BALANCE_WEEK_ID
                return (
                  <div
                    key={entry.id}
                    className={`flex items-center justify-between gap-2 rounded-2xl border p-3.5 ${
                      isPrev
                        ? 'border-amber-300 bg-amber-50/70'
                        : 'border-slate-200 bg-white'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        {isPrev ? (
                          <span className="shrink-0 rounded-md bg-amber-200 px-2 py-0.5 text-[10px] font-extrabold text-amber-950">
                            PREV BAL
                          </span>
                        ) : (
                          <span
                            className={`shrink-0 rounded-md px-2 py-0.5 text-[10px] font-extrabold ${
                              entry.direction === 'in'
                                ? 'bg-rose-100 text-rose-800'
                                : 'bg-emerald-100 text-emerald-800'
                            }`}
                          >
                            {entry.direction === 'in' ? 'IN' : 'OUT'}
                          </span>
                        )}
                        <span className="truncate text-sm font-bold text-slate-900">
                          {entry.itemName}
                        </span>
                        {!isPrev && (
                          <span className="shrink-0 text-xs font-semibold text-slate-500">
                            ×{entry.qty}
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 text-[10.5px] text-slate-500">
                        {isPrev
                          ? `${entry.direction === 'in' ? 'Dena Hai' : 'Lena Hai'} • `
                          : ''}
                        {dt.full} {entry.note ? `• ${entry.note}` : ''}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {pending ? (
                        <span className="rounded-full bg-amber-100 px-2.5 py-1 text-[10.5px] font-bold text-amber-800">
                          Rate Pending
                        </span>
                      ) : (
                        <span
                          className={`tabular-nums text-sm font-extrabold ${
                            isPrev
                              ? entry.direction === 'in'
                                ? 'text-rose-800'
                                : 'text-emerald-800'
                              : 'text-slate-900'
                          }`}
                        >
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
              Pending rates fill karein, phir batayein kitne paise diye / liye — baqaya khud
              Previous Balance mein chala jayega.
            </p>
          </div>

          {sortedEntries.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-500">No entries to settle this week.</p>
          ) : (
            <div className="space-y-2">
              {sortedEntries.map((entry) => {
                const isPrev = entry.weekId === PREV_BALANCE_WEEK_ID
                return (
                  <div
                    key={entry.id}
                    className={`flex items-center justify-between gap-2 rounded-2xl border p-3 ${
                      isPrev ? 'border-amber-300 bg-amber-50/70' : 'border-slate-200 bg-slate-50'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        {isPrev ? (
                          <span className="rounded bg-amber-200 px-1.5 py-0.5 text-[9.5px] font-extrabold text-amber-950">
                            PREV
                          </span>
                        ) : (
                          <span
                            className={`rounded px-1.5 py-0.5 text-[9.5px] font-extrabold ${
                              entry.direction === 'in'
                                ? 'bg-rose-100 text-rose-800'
                                : 'bg-emerald-100 text-emerald-800'
                            }`}
                          >
                            {entry.direction === 'in' ? 'IN' : 'OUT'}
                          </span>
                        )}
                        <span className="truncate text-xs font-bold text-slate-900">
                          {entry.itemName}
                          {!isPrev ? ` (×${entry.qty})` : ''}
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
                        onUpdateRate(
                          entry.id,
                          raw === '' ? null : Math.max(0, Math.round(sanitizeNumberInput(raw))),
                        )
                      }}
                      className="tabular-nums h-9 w-24 rounded-lg border border-slate-300 bg-white px-2 text-right text-xs font-bold"
                    />
                    <div className="tabular-nums w-20 text-right text-xs font-extrabold text-slate-900">
                      {entry.rate !== null && entry.rate !== undefined
                        ? formatRs(entry.rate * entry.qty)
                        : 'Pending'}
                    </div>
                  </div>
                )
              })}
            </div>
          )}

          {/* Breakdown Card */}
          <div className="rounded-2xl bg-[#E2EFEA] p-4 text-xs">
            {totals.previousBalance !== 0 && (
              <div className="mb-1 flex justify-between font-bold text-amber-900">
                <span>
                  Previous Balance ({totals.previousBalance > 0 ? 'Dena Tha' : 'Lena Tha'}):
                </span>
                <span className="tabular-nums">{formatRs(Math.abs(totals.previousBalance))}</span>
              </div>
            )}
            <div className="flex justify-between font-semibold text-slate-700">
              <span>
                {totals.previousBalance !== 0
                  ? 'This Week Received (Un se Aaya):'
                  : 'Total Received (Un se Aaya):'}
              </span>
              <span className="tabular-nums font-bold">
                {formatRs(totals.previousBalance !== 0 ? totals.weekIn : totals.totalIn)}
              </span>
            </div>
            <div className="mt-1 flex justify-between font-semibold text-slate-700">
              <span>
                {totals.previousBalance !== 0
                  ? 'This Week Sent (Un ko Gaya):'
                  : 'Total Sent (Un ko Gaya):'}
              </span>
              <span className="tabular-nums font-bold">
                {formatRs(totals.previousBalance !== 0 ? totals.weekOut : totals.totalOut)}
              </span>
            </div>
            <div className="my-2 border-t border-[#C5DDD4]" />
            <div className="flex justify-between text-sm font-extrabold text-slate-900">
              <span>
                Kul Hisab (
                {totals.net > 0
                  ? 'Dada Abu ko Dena Hai'
                  : totals.net < 0
                    ? 'Dada Abu se Lena Hai'
                    : 'Saaf'}
                ):
              </span>
              <span className="tabular-nums">{formatRs(Math.abs(totals.net))}</span>
            </div>
          </div>

          {/* Partial Payment / Carry-Forward Input */}
          {entries.length > 0 && totals.pendingRates === 0 && (
            <div className="space-y-2.5 rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
              {totals.net !== 0 && (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="text-xs font-extrabold text-slate-900">
                      {totals.net > 0
                        ? 'Kitne Paise Diye? (Paid to Dada Abu)'
                        : 'Kitne Paise Liye? (Received from Dada Abu)'}
                    </label>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setPaidInput(String(absNet))}
                        className={`rounded-lg px-2 py-1 text-[10.5px] font-bold ${
                          paidAmount === absNet
                            ? 'bg-emerald-600 text-white'
                            : 'border border-slate-300 bg-white text-slate-700'
                        }`}
                      >
                        Full
                      </button>
                      <button
                        type="button"
                        onClick={() => setPaidInput(String(Math.floor(absNet / 2)))}
                        className={`rounded-lg px-2 py-1 text-[10.5px] font-bold ${
                          paidAmount === Math.floor(absNet / 2) && absNet > 0
                            ? 'bg-amber-600 text-white'
                            : 'border border-slate-300 bg-white text-slate-700'
                        }`}
                      >
                        Half
                      </button>
                      <button
                        type="button"
                        onClick={() => setPaidInput('0')}
                        className={`rounded-lg px-2 py-1 text-[10.5px] font-bold ${
                          paidAmount === 0
                            ? 'bg-rose-600 text-white'
                            : 'border border-slate-300 bg-white text-slate-700'
                        }`}
                      >
                        0 (Baqaya)
                      </button>
                    </div>
                  </div>
                  <input
                    type="number"
                    inputMode="numeric"
                    min="0"
                    value={paidInput === null ? String(absNet) : paidInput}
                    onChange={(e) => setPaidInput(e.target.value)}
                    placeholder={`Enter amount (0 – ${absNet})`}
                    className="tabular-nums h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-base font-extrabold text-slate-900 focus:border-amber-500 focus:outline-none"
                  />

                  {/* Live Carry-Forward Result */}
                  <div
                    className={`flex items-center justify-between rounded-xl border px-3 py-2 text-xs font-extrabold ${
                      remainingBalance === 0
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                        : remainingBalance > 0
                          ? 'border-rose-200 bg-rose-50 text-rose-900'
                          : 'border-sky-200 bg-sky-50 text-sky-900'
                    }`}
                  >
                    <span>
                      {remainingBalance === 0
                        ? 'Baqaya Reh Gaya (Hisab Saaf):'
                        : remainingBalance > 0
                          ? 'Baqaya → Previous Balance (Dena Hai):'
                          : 'Baqaya → Previous Balance (Lena Hai):'}
                    </span>
                    <span className="tabular-nums text-sm">
                      {formatRs(Math.abs(remainingBalance))}
                    </span>
                  </div>
                </>
              )}

              <input
                type="text"
                value={settlementNote}
                onChange={(e) => setSettlementNote(e.target.value)}
                placeholder="Settlement note (optional, e.g., Cash diya, Baqaya aglay Thursday)"
                className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs"
              />
            </div>
          )}

          <button
            type="button"
            disabled={entries.length === 0 || totals.pendingRates > 0}
            onClick={handleSettle}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-amber-600 text-sm font-extrabold text-white transition hover:bg-amber-700 disabled:opacity-45"
          >
            <CheckCircle2 className="h-4 w-4" />
            {totals.pendingRates > 0
              ? `Fill ${totals.pendingRates} Pending Rate(s) First`
              : remainingBalance !== 0
                ? `Settle Week & Carry ${formatRs(Math.abs(remainingBalance))} (${
                    remainingBalance > 0 ? 'Dena' : 'Lena'
                  })`
                : 'Settle Week & Clear Balance to Zero'}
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
              const prevBal = s.previousBalance ?? 0
              const hasPaidField = typeof s.paidAmount === 'number'
              const paid = hasPaidField ? s.paidAmount! : Math.abs(s.netBalance)
              const rem = typeof s.remainingBalance === 'number' ? s.remainingBalance : 0
              const isExpanded = expandedArchiveId === s.id
              return (
                <div
                  key={s.id}
                  className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-slate-900">
                      Settled: {dt.full}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {rem !== 0 ? (
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            rem > 0
                              ? 'bg-rose-100 text-rose-800'
                              : 'bg-sky-100 text-sky-800'
                          }`}
                        >
                          Baqaya: {formatRs(Math.abs(rem))} ({rem > 0 ? 'Dena' : 'Lena'})
                        </span>
                      ) : (
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                          Saaf ✓
                        </span>
                      )}
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                        {s.entryCount} entries
                      </span>
                    </div>
                  </div>

                  {prevBal !== 0 && (
                    <div className="mt-1.5 text-[10.5px] font-bold text-amber-800">
                      Included Previous Balance: {formatRs(Math.abs(prevBal))} (
                      {prevBal > 0 ? 'Dena Tha' : 'Lena Tha'})
                    </div>
                  )}

                  <div className="mt-2.5 grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
                    <div className="rounded-xl bg-rose-50/70 p-2">
                      <div className="text-[10px] text-rose-700">Total In (Aaya)</div>
                      <div className="tabular-nums font-bold text-rose-900">
                        {formatRs(s.totalIn)}
                      </div>
                    </div>
                    <div className="rounded-xl bg-emerald-50/70 p-2">
                      <div className="text-[10px] text-emerald-700">Total Out (Gaya)</div>
                      <div className="tabular-nums font-bold text-emerald-900">
                        {formatRs(s.totalOut)}
                      </div>
                    </div>
                    <div className="rounded-xl bg-slate-50 p-2">
                      <div className="text-[10px] text-slate-500">
                        {s.netBalance > 0
                          ? 'Diye (Paid)'
                          : s.netBalance < 0
                            ? 'Liye (Received)'
                            : 'Paid / Recv'}
                      </div>
                      <div className="tabular-nums font-extrabold text-slate-900">
                        {formatRs(paid)}
                      </div>
                    </div>
                    <div className="rounded-xl bg-slate-50 p-2">
                      <div className="text-[10px] text-slate-500">
                        {rem > 0
                          ? 'Baqaya (Dena)'
                          : rem < 0
                            ? 'Baqaya (Lena)'
                            : 'Baqaya'}
                      </div>
                      <div
                        className={`tabular-nums font-extrabold ${
                          rem > 0
                            ? 'text-rose-700'
                            : rem < 0
                              ? 'text-sky-700'
                              : 'text-emerald-700'
                        }`}
                      >
                        {rem === 0 ? 'Rs. 0' : formatRs(Math.abs(rem))}
                      </div>
                    </div>
                  </div>

                  {s.settlementNote && (
                    <div className="mt-2 text-[11px] font-medium text-slate-600">
                      Note: {s.settlementNote}
                    </div>
                  )}

                  {s.entriesSnapshot && s.entriesSnapshot.length > 0 && (
                    <div className="mt-2 border-t border-slate-100 pt-2">
                      <button
                        type="button"
                        onClick={() => setExpandedArchiveId(isExpanded ? null : s.id)}
                        className="flex items-center gap-1 text-[11px] font-bold text-[#146356] hover:underline"
                      >
                        {isExpanded ? (
                          <ChevronUp className="h-3.5 w-3.5" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" />
                        )}
                        {isExpanded ? 'Hide items' : `View ${s.entriesSnapshot.length} item(s)`}
                      </button>
                      {isExpanded && (
                        <div className="mt-2 space-y-1">
                          {s.entriesSnapshot.map((it) => {
                            const isPrev = it.weekId === PREV_BALANCE_WEEK_ID
                            return (
                              <div
                                key={it.id}
                                className="flex items-center justify-between rounded-lg bg-slate-50 px-2.5 py-1.5 text-[11px]"
                              >
                                <span className="truncate font-semibold text-slate-800">
                                  <span
                                    className={`mr-1.5 rounded px-1 py-0.5 text-[9px] font-extrabold ${
                                      isPrev
                                        ? 'bg-amber-200 text-amber-950'
                                        : it.direction === 'in'
                                          ? 'bg-rose-100 text-rose-800'
                                          : 'bg-emerald-100 text-emerald-800'
                                    }`}
                                  >
                                    {isPrev ? 'PREV' : it.direction.toUpperCase()}
                                  </span>
                                  {it.itemName}
                                  {!isPrev ? ` ×${it.qty}` : ''}
                                </span>
                                <span className="tabular-nums font-bold text-slate-900">
                                  {formatRs((it.rate || 0) * it.qty)}
                                </span>
                              </div>
                            )
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )
            })
          )}
        </div>
      )}
    </div>
  )
}

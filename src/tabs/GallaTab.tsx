import { Banknote, CheckCircle2, Clock, History, Lock, Unlock } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { formatDateTime, formatRs, getPktDateKey, sanitizeNumberInput } from '../lib/format'
import type { DailyExpense, GallaRecord, NoteBreakdown, OutsideEntry, Receipt } from '../types'

interface GallaTabProps {
  records: GallaRecord[]
  receipts: Receipt[]
  outsideEntries: OutsideEntry[]
  expenses: DailyExpense[]
  peopleOptions: string[]
  defaultPerson: string
  onSaveRecord: (record: GallaRecord) => void
  onToast: (msg: string, tone?: 'success' | 'info' | 'error') => void
}

const DENOMS: (keyof NoteBreakdown)[] = ['5000', '1000', '500', '100', '50', '20', '10']

const EMPTY_NOTES: NoteBreakdown = {
  '5000': 0,
  '1000': 0,
  '500': 0,
  '100': 0,
  '50': 0,
  '20': 0,
  '10': 0,
}

function calcNotesTotal(notes: NoteBreakdown): number {
  return DENOMS.reduce((sum, d) => sum + Number(d) * (notes[d] || 0), 0)
}

export function GallaTab({
  records,
  receipts,
  outsideEntries,
  expenses,
  peopleOptions,
  defaultPerson,
  onSaveRecord,
  onToast,
}: GallaTabProps) {
  const todayKey = getPktDateKey(Date.now())
  const [selectedDate, setSelectedDate] = useState(todayKey)
  const [showHistory, setShowHistory] = useState(false)

  const existingRecord = useMemo(
    () => records.find((r) => r.dateKey === selectedDate) ?? null,
    [records, selectedDate],
  )

  // Auto Carry-Forward: yesterday's (or most recent prior closed day's) closingCash
  const carriedOpeningCash = useMemo(() => {
    const prior = records
      .filter((r) => r.dateKey < selectedDate && r.status === 'closed' && typeof r.closingCash === 'number')
      .sort((a, b) => b.dateKey.localeCompare(a.dateKey))[0]
    return prior ? prior.closingCash ?? 0 : 0
  }, [records, selectedDate])

  const allPeople = useMemo(
    () => Array.from(new Set(['Owner', defaultPerson, ...peopleOptions].filter(Boolean))),
    [defaultPerson, peopleOptions],
  )

  // Opening state
  const [openingInput, setOpeningInput] = useState(String(carriedOpeningCash))
  const [openingCountedBy, setOpeningCountedBy] = useState(defaultPerson || 'Owner')
  const [openingNotes, setOpeningNotes] = useState<NoteBreakdown>({ ...EMPTY_NOTES })
  const [showOpeningCounter, setShowOpeningCounter] = useState(false)

  // Closing state
  const [withdrawalInput, setWithdrawalInput] = useState('')
  const [closingCountedBy, setClosingCountedBy] = useState(defaultPerson || 'Owner')
  const [closingNotes, setClosingNotes] = useState<NoteBreakdown>({ ...EMPTY_NOTES })
  const [closingNoteText, setClosingNoteText] = useState('')

  useEffect(() => {
    if (existingRecord) {
      setOpeningInput(String(existingRecord.openingCash))
      setOpeningCountedBy(existingRecord.openingCountedBy || defaultPerson || 'Owner')
      setOpeningNotes(existingRecord.openingNotes ? { ...existingRecord.openingNotes } : { ...EMPTY_NOTES })
      setWithdrawalInput(
        existingRecord.cashWithdrawal !== undefined ? String(existingRecord.cashWithdrawal) : '',
      )
      setClosingCountedBy(existingRecord.closingCountedBy || defaultPerson || 'Owner')
      setClosingNotes(existingRecord.closingNotes ? { ...existingRecord.closingNotes } : { ...EMPTY_NOTES })
      setClosingNoteText(existingRecord.note || '')
    } else {
      setOpeningInput(String(carriedOpeningCash))
      setOpeningCountedBy(defaultPerson || 'Owner')
      setOpeningNotes({ ...EMPTY_NOTES })
      setWithdrawalInput('')
      setClosingCountedBy(defaultPerson || 'Owner')
      setClosingNotes({ ...EMPTY_NOTES })
      setClosingNoteText('')
    }
  }, [existingRecord, carriedOpeningCash, defaultPerson, selectedDate])

  // Live Day Totals (PKT)
  const dayTotals = useMemo(() => {
    const activeReceipts = receipts.filter((r) => !r.deletedAt && r.status !== 'Rejected')
    let cashSales = 0
    for (const r of activeReceipts) {
      const hasAdvance = typeof r.advancePaid === 'number' && r.advancePaid > 0 && r.advancePaid < r.total
      const originalPaid = hasAdvance ? r.advancePaid! : r.total
      const due = Math.max(0, r.remainingBalance ?? 0)

      // Portion paid at bill creation date
      if (getPktDateKey(r.createdAt) === selectedDate && r.paymentMethod === 'Cash') {
        if (r.balanceSettledAt) {
          cashSales += Math.max(0, originalPaid)
        } else {
          cashSales += Math.max(0, r.total - due)
        }
      }

      // Remaining Biyana balance settled in Cash on selectedDate (handles same-day & cross-day, Cash & Account bills)
      if (
        r.balanceSettledAt &&
        getPktDateKey(r.balanceSettledAt) === selectedDate &&
        r.balanceSettledMethod === 'Cash' &&
        hasAdvance
      ) {
        cashSales += Math.max(0, r.total - r.advancePaid!)
      }
    }

    const outsideCash = outsideEntries
      .filter(
        (e) =>
          e.paymentMode === 'Cash' &&
          e.purchaseCost !== null &&
          getPktDateKey(e.createdAt) === selectedDate,
      )
      .reduce((s, e) => s + (e.purchaseCost || 0) * e.qty, 0)

    const dailyExpenses = expenses
      .filter((e) => !e.deletedAt && e.dateKey === selectedDate)
      .reduce((s, e) => s + e.amount, 0)

    return { cashSales, outsideCash, dailyExpenses }
  }, [receipts, outsideEntries, expenses, selectedDate])

  const openingCash = existingRecord
    ? existingRecord.openingCash
    : Math.max(0, Math.round(sanitizeNumberInput(openingInput)))

  const expectedCash = Math.round(
    openingCash + dayTotals.cashSales - dayTotals.outsideCash - dayTotals.dailyExpenses,
  )
  const withdrawal = Math.max(0, Math.round(sanitizeNumberInput(withdrawalInput)))
  const closingCash = expectedCash - withdrawal
  const physicalTotal = calcNotesTotal(closingNotes)
  const hasNotesEntered = physicalTotal > 0
  const difference = hasNotesEntered ? physicalTotal - expectedCash : 0

  const handleOpenGalla = () => {
    if (!openingCountedBy.trim()) {
      onToast('Select who counted the Opening Cash.', 'error')
      return
    }
    const amt = Math.max(0, Math.round(sanitizeNumberInput(openingInput)))
    const rec: GallaRecord = {
      id: selectedDate,
      dateKey: selectedDate,
      status: 'open',
      openingCash: amt,
      openingCountedBy: openingCountedBy.trim(),
      openingAt: Date.now(),
      openingNotes: calcNotesTotal(openingNotes) > 0 ? openingNotes : undefined,
      updatedAt: Date.now(),
    }
    onSaveRecord(rec)
    onToast(`Galla opened (${formatRs(amt)}) — counted by ${rec.openingCountedBy}`, 'success')
  }

  const handleCloseGalla = () => {
    if (!closingCountedBy.trim()) {
      onToast('Select who counted the Closing Cash.', 'error')
      return
    }
    const now = Date.now()
    const baseOpen = existingRecord?.openingCash ?? Math.max(0, Math.round(sanitizeNumberInput(openingInput)))
    const rec: GallaRecord = {
      id: selectedDate,
      dateKey: selectedDate,
      status: 'closed',
      openingCash: baseOpen,
      openingCountedBy: existingRecord?.openingCountedBy || openingCountedBy.trim(),
      openingAt: existingRecord?.openingAt || now,
      openingNotes: existingRecord?.openingNotes,
      closingExpected: expectedCash,
      cashWithdrawal: withdrawal,
      closingCash,
      physicalCash: hasNotesEntered ? physicalTotal : undefined,
      difference: hasNotesEntered ? difference : undefined,
      closingCountedBy: closingCountedBy.trim(),
      closingAt: now,
      closingNotes: hasNotesEntered ? closingNotes : undefined,
      note: closingNoteText.trim() || undefined,
      updatedAt: now,
    }
    onSaveRecord(rec)
    onToast(
      `Galla closed! Closing ${formatRs(closingCash)} carries forward to tomorrow.`,
      'success',
    )
  }

  const sortedHistory = useMemo(
    () => [...records].sort((a, b) => b.dateKey.localeCompare(a.dateKey)),
    [records],
  )

  return (
    <div className="mx-auto w-full max-w-4xl space-y-4 px-4 pt-3 pb-24 lg:px-6 lg:py-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-extrabold tracking-tight text-slate-900">
            Cash Register (Open / Close Galla)
          </h2>
          <p className="text-xs text-slate-500">
            Auto carry-forward • Live formula • PKR note counter • Counted By log
          </p>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold"
          />
          <button
            type="button"
            onClick={() => setShowHistory((p) => !p)}
            className={`flex h-10 items-center gap-1.5 rounded-xl px-3 text-xs font-bold ${
              showHistory ? 'bg-slate-900 text-white' : 'border border-slate-200 bg-white text-slate-700'
            }`}
          >
            <History className="h-3.5 w-3.5" />
            History
          </button>
        </div>
      </div>

      {/* Live Formula Summary Card */}
      <div className="rounded-3xl border border-[#C5DDD4] bg-gradient-to-br from-[#E2EFEA] to-white p-4 shadow-sm">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-xs font-extrabold uppercase tracking-wider text-[#146356]">
            Live Galla Formula ({selectedDate})
          </span>
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10.5px] font-extrabold ${
              existingRecord?.status === 'closed'
                ? 'bg-slate-900 text-white'
                : existingRecord?.status === 'open'
                  ? 'bg-emerald-600 text-white'
                  : 'bg-amber-100 text-amber-900'
            }`}
          >
            {existingRecord?.status === 'closed' ? (
              <><Lock className="h-3 w-3" /> Closed</>
            ) : existingRecord?.status === 'open' ? (
              <><Unlock className="h-3 w-3" /> Open</>
            ) : (
              'Not Opened'
            )}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-5">
          <div className="rounded-xl bg-white/90 p-2.5 ring-1 ring-[#D7E6E0]">
            <div className="text-[10px] font-bold text-slate-500">+ Opening</div>
            <div className="tabular-nums mt-0.5 font-extrabold text-slate-900">{formatRs(openingCash)}</div>
          </div>
          <div className="rounded-xl bg-white/90 p-2.5 ring-1 ring-[#D7E6E0]">
            <div className="text-[10px] font-bold text-emerald-700">+ Cash Sales</div>
            <div className="tabular-nums mt-0.5 font-extrabold text-emerald-800">{formatRs(dayTotals.cashSales)}</div>
          </div>
          <div className="rounded-xl bg-white/90 p-2.5 ring-1 ring-[#D7E6E0]">
            <div className="text-[10px] font-bold text-rose-700">− Outside Cash</div>
            <div className="tabular-nums mt-0.5 font-extrabold text-rose-700">{formatRs(dayTotals.outsideCash)}</div>
          </div>
          <div className="rounded-xl bg-white/90 p-2.5 ring-1 ring-[#D7E6E0]">
            <div className="text-[10px] font-bold text-rose-700">− Expenses</div>
            <div className="tabular-nums mt-0.5 font-extrabold text-rose-700">{formatRs(dayTotals.dailyExpenses)}</div>
          </div>
          <div className="col-span-2 rounded-xl bg-[#146356] p-2.5 text-white sm:col-span-1">
            <div className="text-[10px] font-bold text-emerald-100">= Expected</div>
            <div className="tabular-nums mt-0.5 text-base font-extrabold">{formatRs(expectedCash)}</div>
          </div>
        </div>
      </div>

      {/* Section 1: Opening Cash */}
      <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-2xs space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900">1. Opening Cash (Subah)</h3>
            <p className="text-[11px] text-slate-500">
              Auto-filled from previous closing cash: <strong>{formatRs(carriedOpeningCash)}</strong>
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowOpeningCounter((p) => !p)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-bold text-[#146356]"
          >
            {showOpeningCounter ? 'Hide Notes' : 'Count Notes'}
          </button>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Opening Cash (Rs.)</label>
            <input
              type="number"
              inputMode="numeric"
              min="0"
              value={openingInput}
              onChange={(e) => setOpeningInput(e.target.value)}
              className="tabular-nums h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-extrabold text-slate-900"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              Counted By (Required) *
            </label>
            <select
              value={openingCountedBy}
              onChange={(e) => setOpeningCountedBy(e.target.value)}
              className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-900"
            >
              {allPeople.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>
        </div>

        {showOpeningCounter && (
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
            <div className="mb-2 text-[11px] font-bold text-slate-700">Opening Note Counter</div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {DENOMS.map((d) => (
                <label key={d} className="flex items-center justify-between gap-1 rounded-lg bg-white px-2.5 py-1.5 text-xs ring-1 ring-slate-200">
                  <span className="font-bold text-slate-700">Rs.{d}</span>
                  <input
                    type="number"
                    min="0"
                    inputMode="numeric"
                    value={openingNotes[d] || ''}
                    placeholder="0"
                    onChange={(e) => {
                      const next = {
                        ...openingNotes,
                        [d]: Math.max(0, Math.round(sanitizeNumberInput(e.target.value))),
                      }
                      setOpeningNotes(next)
                      setOpeningInput(String(calcNotesTotal(next)))
                    }}
                    className="tabular-nums w-12 bg-transparent text-right font-extrabold focus:outline-none"
                  />
                </label>
              ))}
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2">
          {existingRecord?.openingAt && (
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
              <Clock className="h-3.5 w-3.5" />
              Opened by {existingRecord.openingCountedBy} at {formatDateTime(existingRecord.openingAt).full}
            </span>
          )}
          <button
            type="button"
            onClick={handleOpenGalla}
            className="ml-auto flex h-10 items-center gap-1.5 rounded-xl bg-[#146356] px-4 text-xs font-extrabold text-white"
          >
            <CheckCircle2 className="h-4 w-4" />
            {existingRecord ? 'Update Opening' : 'Save Opening Galla'}
          </button>
        </div>
      </section>

      {/* Section 2: PKR Note Counter & Closing Cash */}
      <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-2xs space-y-3.5">
        <div>
          <h3 className="flex items-center gap-1.5 text-sm font-extrabold text-slate-900">
            <Banknote className="h-4 w-4 text-[#146356]" />
            2. Closing Note Counter &amp; Cash Out (Raat)
          </h3>
          <p className="text-[11px] text-slate-500">
            Count physical notes in drawer → check Short/Excess → enter Cash Out to calculate tomorrow&apos;s Opening Cash
          </p>
        </div>

        {/* PKR Denomination Grid */}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {DENOMS.map((d) => {
            const qty = closingNotes[d] || 0
            const lineVal = Number(d) * qty
            return (
              <div
                key={d}
                className="rounded-2xl border border-slate-200 bg-[#F6F4EE]/70 p-2.5"
              >
                <div className="flex items-center justify-between text-[11px] font-extrabold text-slate-800">
                  <span>Rs. {d}</span>
                  <span className="tabular-nums text-[10px] text-[#146356]">
                    {lineVal > 0 ? formatRs(lineVal) : '—'}
                  </span>
                </div>
                <input
                  type="number"
                  inputMode="numeric"
                  min="0"
                  placeholder="Qty"
                  value={qty || ''}
                  onChange={(e) =>
                    setClosingNotes({
                      ...closingNotes,
                      [d]: Math.max(0, Math.round(sanitizeNumberInput(e.target.value))),
                    })
                  }
                  className="tabular-nums mt-1.5 h-9 w-full rounded-xl border border-slate-300 bg-white px-2.5 text-right text-sm font-extrabold focus:border-[#146356] focus:outline-none"
                />
              </div>
            )
          })}
          <div className="flex flex-col justify-center rounded-2xl bg-[#146356] p-3 text-white">
            <div className="text-[10px] font-bold uppercase text-emerald-100">Physical Cash</div>
            <div className="tabular-nums text-lg font-extrabold">{formatRs(physicalTotal)}</div>
          </div>
        </div>

        {/* Short / Excess Highlight */}
        {hasNotesEntered && (
          <div
            className={`flex items-center justify-between rounded-2xl border px-4 py-2.5 text-xs font-extrabold ${
              difference === 0
                ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                : difference < 0
                  ? 'border-rose-300 bg-rose-50 text-rose-900'
                  : 'border-amber-300 bg-amber-50 text-amber-900'
            }`}
          >
            <span>
              {difference === 0
                ? 'EXACT MATCH (Galla Bilkul Theek!)'
                : difference < 0
                  ? 'SHORT CASH (Kami)'
                  : 'EXCESS CASH (Zyada)'}
            </span>
            <span className="tabular-nums text-sm">
              {difference > 0 ? '+' : ''}
              {formatRs(difference)}
            </span>
          </div>
        )}

        {/* Cash Out (Withdrawal) -> Closing Cash Carry-Forward */}
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              Cash Out / Taken Home (Rs.)
            </label>
            <input
              type="number"
              inputMode="numeric"
              min="0"
              value={withdrawalInput}
              onChange={(e) => setWithdrawalInput(e.target.value)}
              placeholder="e.g., 150"
              className="tabular-nums h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-extrabold"
            />
          </div>
          <div className="rounded-xl border border-[#C5DDD4] bg-[#E2EFEA] px-3.5 py-2">
            <div className="text-[10px] font-bold uppercase text-[#50665E]">
              Closing Cash (Tomorrow Opening)
            </div>
            <div className="tabular-nums text-lg font-extrabold text-[#146356]">
              {formatRs(closingCash)}
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              Counted By (Required) *
            </label>
            <select
              value={closingCountedBy}
              onChange={(e) => setClosingCountedBy(e.target.value)}
              className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold"
            >
              {allPeople.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>
        </div>

        <input
          type="text"
          value={closingNoteText}
          onChange={(e) => setClosingNoteText(e.target.value)}
          placeholder="Optional closing note (e.g., Rs. 150 home withdrawal)"
          className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs"
        />

        <div className="flex flex-wrap items-center justify-between gap-2">
          {existingRecord?.closingAt && (
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600">
              <Clock className="h-3.5 w-3.5" />
              Closed by {existingRecord.closingCountedBy} at {formatDateTime(existingRecord.closingAt).full}
            </span>
          )}
          <button
            type="button"
            onClick={handleCloseGalla}
            className="ml-auto flex h-11 items-center gap-1.5 rounded-2xl bg-slate-900 px-5 text-xs font-extrabold text-white"
          >
            <Lock className="h-4 w-4" />
            {existingRecord?.status === 'closed' ? 'Update Closing Galla' : 'Close Galla for Day'}
          </button>
        </div>
      </section>

      {/* Daily Galla History */}
      {showHistory && (
        <section className="rounded-3xl border border-slate-200 bg-white p-4 space-y-2.5">
          <h3 className="text-sm font-extrabold text-slate-900">Galla Daily History</h3>
          {sortedHistory.length === 0 ? (
            <p className="py-4 text-center text-xs text-slate-500">No Galla records saved yet.</p>
          ) : (
            <div className="space-y-2">
              {sortedHistory.map((rec) => (
                <div
                  key={rec.id}
                  onClick={() => setSelectedDate(rec.dateKey)}
                  className="cursor-pointer rounded-2xl border border-slate-200 bg-slate-50 p-3 text-xs hover:border-[#146356]"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="font-extrabold text-slate-900">
                      {rec.dateKey}{' '}
                      <span className="ml-1 rounded bg-white px-1.5 py-0.5 text-[10px] font-bold uppercase ring-1 ring-slate-200">
                        {rec.status}
                      </span>
                    </div>
                    <div className="tabular-nums font-extrabold text-[#146356]">
                      Open: {formatRs(rec.openingCash)}
                      {typeof rec.closingCash === 'number' && ` → Close: ${formatRs(rec.closingCash)}`}
                    </div>
                  </div>
                  <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[10.5px] text-slate-600">
                    <span>Open by: <strong>{rec.openingCountedBy}</strong></span>
                    {rec.closingCountedBy && (
                      <span>Close by: <strong>{rec.closingCountedBy}</strong></span>
                    )}
                    {typeof rec.cashWithdrawal === 'number' && rec.cashWithdrawal > 0 && (
                      <span>Cash Out: <strong>{formatRs(rec.cashWithdrawal)}</strong></span>
                    )}
                    {typeof rec.difference === 'number' && (
                      <span className={rec.difference === 0 ? 'text-emerald-700' : 'text-rose-700'}>
                        Diff: <strong>{rec.difference > 0 ? '+' : ''}{formatRs(rec.difference)}</strong>
                      </span>
                    )}
                  </div>
                  {rec.closingNotes && (
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {DENOMS.filter((d) => (rec.closingNotes?.[d] || 0) > 0).map((d) => (
                        <span
                          key={d}
                          className="rounded bg-white px-1.5 py-0.5 font-mono text-[9.5px] font-bold text-slate-700 ring-1 ring-slate-200"
                        >
                          {d}×{rec.closingNotes?.[d]}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  )
}

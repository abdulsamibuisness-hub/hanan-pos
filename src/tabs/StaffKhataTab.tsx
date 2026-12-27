import { ArrowDownLeft, ArrowUpRight, Plus, Sparkles, Wallet, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import {
  MONEY_SOURCES,
  MONEY_SOURCE_LABEL,
  getStaffKhataBalance,
} from '../lib/financeHelpers'
import { formatRs, generateId, getPktDateKey, sanitizeNumberInput } from '../lib/format'
import type {
  MoneySource,
  StaffKhataEntry,
  StaffKhataTxType,
  StaffMember,
} from '../types'

interface StaffKhataTabProps {
  roster: StaffMember[]
  entries: StaffKhataEntry[]
  isOwner: boolean
  lockedStaffName?: string // When staff views own khata
  initialStaffId?: string | null
  actorName: string
  onAddEntry: (entry: StaffKhataEntry) => void
}

const DEBIT_TYPES: { id: StaffKhataTxType; label: string }[] = [
  { id: 'daily_commission_taken', label: 'Daily Commission Taken' },
  { id: 'target_bonus_taken', label: 'Target Bonus Taken' },
  { id: 'advance', label: 'Advance / Peshgi' },
  { id: 'salary_payment', label: 'Salary Payment' },
  { id: 'other_debit', label: 'Other' },
]

const CREDIT_TYPES: { id: StaffKhataTxType; label: string }[] = [
  { id: 'commission', label: 'Profit Commission' },
  { id: 'target_bonus', label: '150k Target Bonus' },
  { id: 'salary_credit', label: 'Monthly Salary / Tankhwah' },
  { id: 'other_credit', label: 'Other Bonus / Credit' },
]

const TYPE_LABEL: Record<StaffKhataTxType, string> = {
  commission: 'Commission Earned',
  target_bonus: 'Target Bonus Earned',
  salary_credit: 'Salary Credited',
  other_credit: 'Credit',
  daily_commission_taken: 'Commission Taken',
  target_bonus_taken: 'Target Bonus Taken',
  advance: 'Advance / Peshgi',
  salary_payment: 'Salary Paid',
  other_debit: 'Paid / Debit',
}

export function StaffKhataTab({
  roster,
  entries,
  isOwner,
  lockedStaffName,
  initialStaffId,
  actorName,
  onAddEntry,
}: StaffKhataTabProps) {
  const todayKey = getPktDateKey(Date.now())
  const visibleRoster = useMemo(() => {
    if (isOwner) return roster
    const match = (lockedStaffName || '').trim().toLowerCase()
    return roster.filter((s) => s.name.trim().toLowerCase() === match)
  }, [roster, isOwner, lockedStaffName])

  const [selectedStaffId, setSelectedStaffId] = useState<string>(
    initialStaffId || visibleRoster[0]?.id || '',
  )
  useEffect(() => {
    if (initialStaffId) setSelectedStaffId(initialStaffId)
  }, [initialStaffId])
  const [modalOpen, setModalOpen] = useState<'debit' | 'credit' | null>(null)
  const [txType, setTxType] = useState<StaffKhataTxType>('advance')
  const [amount, setAmount] = useState('')
  const [source, setSource] = useState<MoneySource>('upar_galla')
  const [dateKey, setDateKey] = useState(todayKey)
  const [note, setNote] = useState('')

  const activeStaff =
    visibleRoster.find((s) => s.id === selectedStaffId) || visibleRoster[0] || null

  const ledger = useMemo(() => {
    if (!activeStaff) return []
    return entries
      .filter((e) => e.staffId === activeStaff.id)
      .sort((a, b) => b.createdAt - a.createdAt)
  }, [entries, activeStaff])

  const totals = useMemo(
    () => (activeStaff ? getStaffKhataBalance(entries, activeStaff.id) : { totalCredit: 0, totalDebit: 0, balance: 0 }),
    [entries, activeStaff],
  )

  const openModal = (dir: 'debit' | 'credit') => {
    setModalOpen(dir)
    setTxType(dir === 'debit' ? 'advance' : 'salary_credit')
    setAmount('')
    setSource('upar_galla')
    setDateKey(todayKey)
    setNote('')
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!activeStaff || !modalOpen) return
    const numAmt = Math.max(0, Math.round(sanitizeNumberInput(amount)))
    if (numAmt <= 0) return
    onAddEntry({
      id: generateId('skh'),
      staffId: activeStaff.id,
      staffName: activeStaff.name,
      dateKey: dateKey || todayKey,
      direction: modalOpen,
      type: txType,
      amount: numAmt,
      source: modalOpen === 'debit' ? source : undefined,
      note: note.trim() || undefined,
      handledBy: actorName || 'Owner',
      createdAt: Date.now(),
    })
    setModalOpen(null)
  }

  return (
    <div className="mx-auto w-full max-w-4xl space-y-4 px-4 pt-3 pb-24 lg:px-6 lg:py-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-extrabold tracking-tight text-slate-900">
            {isOwner ? 'Staff Running Khata' : 'My Running Khata'}
          </h2>
          <p className="text-xs text-slate-500">
            Credits (Commission, Bonus, Salary) vs Debits (Taken, Advance, Salary Paid)
          </p>
        </div>
        {isOwner && activeStaff && (
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => openModal('credit')}
              className="flex h-10 items-center gap-1 rounded-xl border border-emerald-300 bg-emerald-50 px-3 text-xs font-extrabold text-emerald-800"
            >
              <Plus className="h-3.5 w-3.5" />
              Credit (Jama)
            </button>
            <button
              type="button"
              onClick={() => openModal('debit')}
              className="flex h-10 items-center gap-1 rounded-xl bg-[#146356] px-3 text-xs font-extrabold text-white"
            >
              <Plus className="h-3.5 w-3.5" />
              Pay / Advance
            </button>
          </div>
        )}
      </div>

      {/* Staff Picker Chips */}
      {isOwner && (
        <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
          {visibleRoster.map((s) => {
            const bal = getStaffKhataBalance(entries, s.id).balance
            const selected = activeStaff?.id === s.id
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setSelectedStaffId(s.id)}
                className={`shrink-0 rounded-2xl border px-3.5 py-2 text-left transition ${
                  selected
                    ? 'border-[#146356] bg-[#146356] text-white shadow-sm'
                    : 'border-slate-200 bg-white text-slate-800'
                }`}
              >
                <div className="text-xs font-extrabold">
                  {s.name}
                  {!s.active && ' (Left)'}
                </div>
                <div className={`tabular-nums text-[10.5px] font-bold ${selected ? 'text-emerald-100' : bal >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                  {formatRs(Math.abs(bal))} {bal >= 0 ? 'Dena Hai' : 'Advance'}
                </div>
              </button>
            )
          })}
        </div>
      )}

      {!activeStaff ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center text-xs text-slate-500">
          No staff account matched.
        </div>
      ) : (
        <>
          {/* Balance KPI Row */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-3">
              <div className="text-[10px] font-bold uppercase text-emerald-800">Total Jama / Earned</div>
              <div className="tabular-nums mt-1 text-base font-extrabold text-emerald-950">
                {formatRs(totals.totalCredit)}
              </div>
            </div>
            <div className="rounded-2xl border border-rose-200 bg-rose-50 p-3">
              <div className="text-[10px] font-bold uppercase text-rose-800">Total Paid / Taken</div>
              <div className="tabular-nums mt-1 text-base font-extrabold text-rose-950">
                {formatRs(totals.totalDebit)}
              </div>
            </div>
            <div
              className={`rounded-2xl border p-3 ${
                totals.balance >= 0
                  ? 'border-[#146356]/30 bg-[#E6F4F1] text-[#0E4A40]'
                  : 'border-amber-300 bg-amber-50 text-amber-950'
              }`}
            >
              <div className="flex items-center gap-1 text-[10px] font-bold uppercase">
                <Wallet className="h-3 w-3" />
                {totals.balance >= 0 ? 'Staff ko Dena Hai' : 'Zyada Advance'}
              </div>
              <div className="tabular-nums mt-1 text-base font-extrabold">
                {formatRs(Math.abs(totals.balance))}
              </div>
            </div>
          </div>

          {/* Ledger List */}
          <div className="space-y-2">
            {ledger.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-xs text-slate-500">
                No transactions in {activeStaff.name}&apos;s khata yet.
              </div>
            ) : (
              ledger.map((tx) => {
                const isCredit = tx.direction === 'credit'
                return (
                  <div
                    key={tx.id}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                          isCredit ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'
                        }`}
                      >
                        {isCredit ? (
                          <ArrowDownLeft className="h-4 w-4" />
                        ) : (
                          <ArrowUpRight className="h-4 w-4" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5 text-xs font-extrabold text-slate-900">
                          <span>{TYPE_LABEL[tx.type] || tx.type}</span>
                          {tx.id.startsWith('sk_auto_') && (
                            <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-100 px-1.5 py-0.5 text-[9px] font-extrabold text-emerald-800">
                              <Sparkles className="h-2.5 w-2.5" />
                              Auto
                            </span>
                          )}
                        </div>
                        <div className="text-[10.5px] text-slate-500">
                          {tx.dateKey}
                          {tx.source ? ` • ${MONEY_SOURCE_LABEL[tx.source]}` : ''}
                          {tx.note ? ` • ${tx.note}` : ''}
                        </div>
                      </div>
                    </div>
                    <div
                      className={`tabular-nums shrink-0 text-sm font-extrabold ${
                        isCredit ? 'text-emerald-700' : 'text-rose-700'
                      }`}
                    >
                      {isCredit ? '+' : '-'}
                      {formatRs(tx.amount)}
                    </div>
                  </div>
                )
              })
            )}
            {ledger.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#C5DDD4] bg-[#E6F4F1] px-4 py-3 text-xs font-extrabold text-[#0E4A40]">
                <span className="tabular-nums">
                  Total Jama: {formatRs(totals.totalCredit)} − Diya: {formatRs(totals.totalDebit)}
                </span>
                <span className="tabular-nums text-sm font-black">
                  {totals.balance >= 0
                    ? `Baqi Dena Hai: ${formatRs(totals.balance)}`
                    : `Zyada Advance: ${formatRs(Math.abs(totals.balance))}`}
                </span>
              </div>
            )}
          </div>
        </>
      )}

      {/* Add Debit / Credit Modal */}
      {modalOpen && activeStaff && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/55 sm:items-center sm:p-4"
          onClick={() => setModalOpen(null)}
        >
          <form
            onSubmit={handleSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md space-y-3 rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-slate-900">
                {modalOpen === 'debit' ? 'Pay / Advance' : 'Credit (Jama)'} — {activeStaff.name}
              </h3>
              <button type="button" onClick={() => setModalOpen(null)} className="text-slate-400">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600">Type</label>
              <select
                value={txType}
                onChange={(e) => setTxType(e.target.value as StaffKhataTxType)}
                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-bold"
              >
                {(modalOpen === 'debit' ? DEBIT_TYPES : CREDIT_TYPES).map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">Amount (Rs.) *</label>
                <input
                  type="number"
                  required
                  min="1"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-extrabold"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">Date</label>
                <input
                  type="date"
                  value={dateKey}
                  onChange={(e) => setDateKey(e.target.value)}
                  className="h-11 w-full rounded-xl border border-slate-200 px-2.5 text-xs font-bold"
                />
              </div>
            </div>
            {modalOpen === 'debit' && (
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">Payment Source</label>
                <select
                  value={source}
                  onChange={(e) => setSource(e.target.value as MoneySource)}
                  className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-bold"
                >
                  {MONEY_SOURCES.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600">Note (optional)</label>
              <input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Optional note"
                className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm"
              />
            </div>
            <button
              type="submit"
              className="h-11 w-full rounded-2xl bg-[#146356] text-sm font-extrabold text-white"
            >
              Save Entry
            </button>
          </form>
        </div>
      )}
    </div>
  )
}

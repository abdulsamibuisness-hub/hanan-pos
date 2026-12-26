import { Plus, Trash2, Wallet, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { MONEY_SOURCES, MONEY_SOURCE_LABEL } from '../lib/financeHelpers'
import { formatDateTime, formatRs, generateId, getPktDateKey, sanitizeNumberInput } from '../lib/format'
import type { DailyExpense, ExpenseCategory, MoneySource } from '../types'

interface ExpensesTabProps {
  expenses: DailyExpense[]
  actorName: string
  onAddExpense: (expense: DailyExpense) => void
  onDeleteExpense: (id: string) => void
}

const CATEGORIES: ExpenseCategory[] = [
  'Chai',
  'Food',
  'Loader / Rickshaw',
  'Utility / Bills',
  'Misc',
]

export function ExpensesTab({
  expenses,
  actorName,
  onAddExpense,
  onDeleteExpense,
}: ExpensesTabProps) {
  const todayKey = getPktDateKey(Date.now())
  const [scope, setScope] = useState<'today' | 'month' | 'custom' | 'all'>('today')
  const [customDate, setCustomDate] = useState(todayKey)
  const [formOpen, setFormOpen] = useState(false)

  const [category, setCategory] = useState<ExpenseCategory>('Chai')
  const [amount, setAmount] = useState('')
  const [source, setSource] = useState<MoneySource>('upar_galla')
  const [trxId, setTrxId] = useState('')
  const [note, setNote] = useState('')
  const [dateKey, setDateKey] = useState(todayKey)

  const active = useMemo(() => expenses.filter((e) => !e.deletedAt), [expenses])

  const filtered = useMemo(() => {
    const monthPrefix = todayKey.slice(0, 7)
    return active
      .filter((e) => {
        if (scope === 'today') return e.dateKey === todayKey
        if (scope === 'month') return e.dateKey.startsWith(monthPrefix)
        if (scope === 'custom') return e.dateKey === customDate
        return true
      })
      .sort((a, b) => b.createdAt - a.createdAt)
  }, [active, scope, todayKey, customDate])

  const todayTotal = useMemo(
    () => active.filter((e) => e.dateKey === todayKey).reduce((s, e) => s + e.amount, 0),
    [active, todayKey],
  )
  const filteredTotal = useMemo(
    () => filtered.reduce((s, e) => s + e.amount, 0),
    [filtered],
  )

  const categoryTotals = useMemo(() => {
    const m = new Map<ExpenseCategory, number>()
    for (const e of filtered) {
      m.set(e.category, (m.get(e.category) || 0) + e.amount)
    }
    return Array.from(m.entries()).sort((a, b) => b[1] - a[1])
  }, [filtered])

  const handleSubmit = (ev: React.FormEvent) => {
    ev.preventDefault()
    const numAmt = Math.max(0, Math.round(sanitizeNumberInput(amount)))
    if (numAmt <= 0) return
    const now = Date.now()
    onAddExpense({
      id: generateId('exp'),
      dateKey: dateKey || todayKey,
      category,
      amount: numAmt,
      source,
      trxId: trxId.trim() || undefined,
      handledBy: actorName || 'Owner',
      note: note.trim() || undefined,
      addedBy: actorName || 'Owner',
      createdAt: now,
    })
    setAmount('')
    setSource('upar_galla')
    setTrxId('')
    setNote('')
    setDateKey(todayKey)
    setFormOpen(false)
  }

  return (
    <div className="mx-auto w-full max-w-4xl space-y-4 px-4 pt-3 pb-24 lg:px-6 lg:py-5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-extrabold tracking-tight text-slate-900">
            Daily Expenses (Kharchay)
          </h2>
          <p className="text-xs text-slate-500">
            Select source (Upar Galla / Neeche Daraz / Bank / JazzCash / EasyPaisa)
          </p>
        </div>
        <button
          type="button"
          onClick={() => setFormOpen(true)}
          className="flex h-11 shrink-0 items-center gap-1.5 rounded-2xl bg-[#146356] px-4 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#0F4E44]"
        >
          <Plus className="h-4 w-4" />
          Add Expense
        </button>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="rounded-2xl border border-rose-200 bg-rose-50/80 p-3.5">
          <div className="flex items-center gap-1 text-[10.5px] font-bold uppercase text-rose-800">
            <Wallet className="h-3.5 w-3.5" />
            Today&apos;s Expenses
          </div>
          <div className="tabular-nums mt-1 text-xl font-extrabold text-rose-950">
            {formatRs(todayTotal)}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-3.5">
          <div className="text-[10.5px] font-bold uppercase text-slate-500">
            Filtered Total ({filtered.length})
          </div>
          <div className="tabular-nums mt-1 text-xl font-extrabold text-slate-900">
            {formatRs(filteredTotal)}
          </div>
        </div>
      </div>

      {/* Filter Pills */}
      <div className="space-y-2">
        <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
          {(
            [
              { id: 'today', label: 'Today' },
              { id: 'month', label: 'This Month' },
              { id: 'custom', label: 'Custom Date' },
              { id: 'all', label: 'All' },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setScope(f.id)}
              className={`h-8 shrink-0 rounded-full px-3.5 text-xs font-bold ${
                scope === f.id ? 'bg-slate-900 text-white' : 'border border-slate-200 bg-white text-slate-600'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
        {scope === 'custom' && (
          <input
            type="date"
            value={customDate}
            onChange={(e) => setCustomDate(e.target.value)}
            className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold"
          />
        )}
      </div>

      {/* Category Breakdown Chips */}
      {categoryTotals.length > 0 && (
        <div className="no-scrollbar flex gap-2 overflow-x-auto pb-0.5">
          {categoryTotals.map(([cat, amt]) => (
            <div
              key={cat}
              className="shrink-0 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs"
            >
              <span className="font-semibold text-slate-600">{cat}: </span>
              <span className="tabular-nums font-extrabold text-rose-700">{formatRs(amt)}</span>
            </div>
          ))}
        </div>
      )}

      {/* List */}
      <div className="space-y-2">
        {filtered.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center text-xs text-slate-500">
            No expenses recorded for this period.
          </div>
        ) : (
          filtered.map((exp) => {
            const dt = formatDateTime(exp.createdAt)
            return (
              <div
                key={exp.id}
                className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-[#FBEAD6] px-2.5 py-0.5 text-[10.5px] font-bold text-[#8E5615]">
                      {exp.category}
                    </span>
                    <span className="text-[11px] font-semibold text-slate-500">
                      {exp.dateKey} • {dt.time}
                    </span>
                  </div>
                  {exp.note && (
                    <div className="mt-1 text-sm font-bold text-slate-900">{exp.note}</div>
                  )}
                  <div className="mt-0.5 text-[10.5px] text-slate-400">
                    Added by {exp.addedBy} •{' '}
                    <span className="font-bold text-slate-600">
                      {MONEY_SOURCE_LABEL[exp.source || 'upar_galla']}
                    </span>
                    {exp.trxId ? ` • Trx: ${exp.trxId}` : ''}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="tabular-nums text-sm font-extrabold text-rose-700">
                    -{formatRs(exp.amount)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onDeleteExpense(exp.id)}
                    aria-label="Delete expense"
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

      {/* Add Expense Modal */}
      {formOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/55 backdrop-blur-[2px] sm:items-center sm:p-4"
          onClick={() => setFormOpen(false)}
        >
          <form
            onSubmit={handleSubmit}
            className="animate-slide-up w-full max-w-md rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <h3 className="text-base font-extrabold text-slate-900">+ Add Daily Expense</h3>
              <button type="button" onClick={() => setFormOpen(false)} className="text-slate-400">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-3.5 p-5">
              <div>
                <div className="mb-1.5 text-xs font-semibold text-slate-600">Category</div>
                <div className="flex flex-wrap gap-1.5">
                  {CATEGORIES.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setCategory(c)}
                      className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                        category === c
                          ? 'bg-[#146356] text-white'
                          : 'border border-slate-200 bg-slate-50 text-slate-700'
                      }`}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Amount (Rs.) *
                  </label>
                  <input
                    type="number"
                    inputMode="numeric"
                    min="1"
                    required
                    autoFocus
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="e.g., 250"
                    className="tabular-nums h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-extrabold"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">Date</label>
                  <input
                    type="date"
                    value={dateKey}
                    onChange={(e) => setDateKey(e.target.value)}
                    className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Payment Source
                </label>
                <select
                  value={source}
                  onChange={(e) => setSource(e.target.value as MoneySource)}
                  className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold"
                >
                  {MONEY_SOURCES.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>
              {source !== 'upar_galla' && source !== 'neeche_daraz' && (
                <input
                  type="text"
                  value={trxId}
                  onChange={(e) => setTrxId(e.target.value)}
                  placeholder="Trx ID / Reference (optional)"
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs"
                />
              )}
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Note / Description
                </label>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="e.g., Staff chai & biscuits / rickshaw kiraya"
                  className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm"
                />
              </div>
            </div>
            <div className="flex gap-2 border-t border-slate-100 p-4 pb-safe">
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="h-11 flex-1 rounded-2xl border border-slate-200 text-xs font-bold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="h-11 flex-[1.5] rounded-2xl bg-[#146356] text-xs font-extrabold text-white"
              >
                Save Expense
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}

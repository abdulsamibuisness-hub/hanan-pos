import { Coffee, Package, Plus, Receipt, Truck, Utensils, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { CurrencyInput } from '../CurrencyInput'
import { MONEY_SOURCES } from '../../lib/financeHelpers'
import { generateId, getPktDateKey } from '../../lib/format'
import type { DailyExpense, ExpenseCategory, MoneySource } from '../../types'

interface QuickExpenseModalProps {
  open: boolean
  initialCategory?: ExpenseCategory
  actorName: string
  onClose: () => void
  onSave: (expense: DailyExpense) => void
  onToast?: (msg: string, tone?: 'success' | 'info' | 'error') => void
}

export const EXPENSE_CATEGORY_TILES: {
  id: ExpenseCategory
  label: string
  sub: string
  icon: typeof Coffee
  cls: string
  activeCls: string
}[] = [
  {
    id: 'Chai',
    label: 'Chai',
    sub: 'Tea / Cold Drink',
    icon: Coffee,
    cls: 'border-amber-200 bg-amber-50 text-amber-900',
    activeCls: 'border-amber-500 bg-amber-500 text-white shadow-sm',
  },
  {
    id: 'Food',
    label: 'Food / Khana',
    sub: 'Roti / Nashta',
    icon: Utensils,
    cls: 'border-orange-200 bg-orange-50 text-orange-900',
    activeCls: 'border-orange-500 bg-orange-500 text-white shadow-sm',
  },
  {
    id: 'Loader / Rickshaw',
    label: 'Loader / Rickshaw',
    sub: 'Kiraya / Mazdoori',
    icon: Truck,
    cls: 'border-sky-200 bg-sky-50 text-sky-900',
    activeCls: 'border-sky-600 bg-sky-600 text-white shadow-sm',
  },
  {
    id: 'Utility / Bills',
    label: 'Utility / Bills',
    sub: 'Bijli / Gas / Net',
    icon: Receipt,
    cls: 'border-violet-200 bg-violet-50 text-violet-900',
    activeCls: 'border-violet-600 bg-violet-600 text-white shadow-sm',
  },
  {
    id: 'Misc',
    label: 'Misc / Chhota',
    sub: 'Dukaan ka baqi',
    icon: Package,
    cls: 'border-rose-200 bg-rose-50 text-rose-900',
    activeCls: 'border-rose-600 bg-rose-600 text-white shadow-sm',
  },
]

export function QuickExpenseModal({
  open,
  initialCategory = 'Chai',
  actorName,
  onClose,
  onSave,
  onToast,
}: QuickExpenseModalProps) {
  const todayKey = getPktDateKey(Date.now())
  const [category, setCategory] = useState<ExpenseCategory>(initialCategory)
  const [amount, setAmount] = useState<number>(0)
  const [source, setSource] = useState<MoneySource>('upar_galla')
  const [note, setNote] = useState('')
  const [dateKey, setDateKey] = useState(todayKey)

  useEffect(() => {
    if (!open) return
    setCategory(initialCategory || 'Chai')
    setAmount(0)
    setSource('upar_galla')
    setNote('')
    setDateKey(getPktDateKey(Date.now()))
  }, [open, initialCategory])

  if (!open) return null

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const safeAmt = Math.max(0, Math.round(amount || 0))
    if (safeAmt <= 0) {
      onToast?.('Kharcha ki raqam (Rs.) likhein.', 'error')
      return
    }
    onSave({
      id: generateId('exp'),
      dateKey: dateKey || todayKey,
      category,
      amount: safeAmt,
      source,
      handledBy: actorName || 'Owner',
      note: note.trim() || undefined,
      addedBy: actorName || 'Owner',
      createdAt: Date.now(),
    })
    onToast?.(`Kharcha add ho gaya: ${category} Rs. ${safeAmt.toLocaleString('en-PK')}`, 'success')
    onClose()
  }

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-slate-950/60 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md space-y-4 rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl"
      >
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-black text-slate-900">+ Quick Expense (F2)</h3>
            <p className="text-[11px] text-slate-500">
              Category chunein aur raqam likh kar Save dabayein
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close quick expense"
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-500"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* 1-Tap Category Grid */}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {EXPENSE_CATEGORY_TILES.map((t) => {
            const Icon = t.icon
            const active = category === t.id
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setCategory(t.id)}
                className={`flex flex-col items-start gap-1 rounded-2xl border p-2.5 text-left transition active:scale-95 ${
                  active ? t.activeCls : t.cls
                }`}
              >
                <Icon className="h-4 w-4" />
                <span className="text-xs font-extrabold leading-tight">{t.label}</span>
                <span className={`text-[9.5px] font-semibold ${active ? 'text-white/85' : 'opacity-70'}`}>
                  {t.sub}
                </span>
              </button>
            )
          })}
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="mb-1 block text-[11px] font-bold text-slate-600">
              Amount (Rs.) *
            </label>
            <CurrencyInput
              value={amount || ''}
              onValueChange={(v) => setAmount(v)}
              className="min-h-[46px]"
              inputClassName="text-base"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold text-slate-600">Date</label>
            <input
              type="date"
              value={dateKey}
              onChange={(e) => setDateKey(e.target.value)}
              className="min-h-[46px] w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-bold text-slate-900"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="mb-1 block text-[11px] font-bold text-slate-600">
              Paise Kahan Se?
            </label>
            <select
              value={source}
              onChange={(e) => setSource(e.target.value as MoneySource)}
              className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-bold text-slate-900"
            >
              {MONEY_SOURCES.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.shortLabel}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-bold text-slate-600">
              Note (optional)
            </label>
            <input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g., 4 cup chai"
              className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold"
            />
          </div>
        </div>

        <button
          type="submit"
          className="flex h-12 w-full items-center justify-center gap-1.5 rounded-2xl bg-rose-600 text-sm font-extrabold text-white shadow-sm hover:bg-rose-700 active:scale-[0.98]"
        >
          <Plus className="h-4 w-4" />
          Expense Save Karein
        </button>
      </form>
    </div>
  )
}

import { Check, Plus, Scale, Trash2, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { CurrencyInput } from '../CurrencyInput'
import { MONEY_SOURCES } from '../../lib/financeHelpers'
import { formatRs, generateId } from '../../lib/format'
import type { MoneySource, ScrapCategory, ScrapLineItem } from '../../types'

interface ScrapBillModalProps {
  open: boolean
  mode: 'exchange' | 'buy'
  categories: ScrapCategory[]
  initialLines?: ScrapLineItem[]
  onClose: () => void
  onSaveExchange?: (lines: ScrapLineItem[]) => void
  onSaveDirectBuy?: (payload: {
    line: ScrapLineItem
    source: MoneySource
    customerName?: string
  }) => void
  onToast: (msg: string, tone?: 'success' | 'info' | 'error') => void
}

type DraftRow = {
  id: string
  categoryId: string
  weightKg: string
  ratePerKg: number
  amount: number
  priceMode: 'rate' | 'amount'
}

export function ScrapBillModal({
  open,
  mode,
  categories,
  initialLines = [],
  onClose,
  onSaveExchange,
  onSaveDirectBuy,
  onToast,
}: ScrapBillModalProps) {
  const [rows, setRows] = useState<DraftRow[]>([])
  const [buySource, setBuySource] = useState<MoneySource>('upar_galla')
  const [buyCustomer, setBuyCustomer] = useState('')

  useEffect(() => {
    if (!open) return
    const first = categories[0]
    if (mode === 'exchange' && initialLines.length > 0) {
      setRows(
        initialLines.map((l) => ({
          id: l.id,
          categoryId: l.categoryId,
          weightKg: String(l.weightKg),
          ratePerKg: l.ratePerKg,
          amount: l.amount,
          priceMode: 'rate',
        })),
      )
    } else if (first) {
      setRows([
        {
          id: generateId('sbr'),
          categoryId: first.id,
          weightKg: '',
          ratePerKg: first.currentRatePerKg || 0,
          amount: 0,
          priceMode: 'rate',
        },
      ])
    } else {
      setRows([])
    }
    setBuySource('upar_galla')
    setBuyCustomer('')
  }, [open, mode, categories]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!open) return null

  const updateRow = (id: string, patch: Partial<DraftRow>) => {
    setRows((prev) =>
      prev.map((r) => {
        if (r.id !== id) return r
        const next: DraftRow = { ...r, ...patch }
        const w = Math.max(0, Number(next.weightKg) || 0)
        if (next.priceMode === 'rate') {
          next.amount = Math.round(w * Math.max(0, next.ratePerKg || 0))
        } else if (patch.weightKg !== undefined && w > 0 && next.amount > 0) {
          next.ratePerKg = Math.round(next.amount / w)
        }
        return next
      }),
    )
  }

  const addRow = () => {
    const first = categories[0]
    if (!first) return
    setRows((prev) => [
      ...prev,
      {
        id: generateId('sbr'),
        categoryId: first.id,
        weightKg: '',
        ratePerKg: first.currentRatePerKg || 0,
        amount: 0,
        priceMode: 'rate',
      },
    ])
  }

  const totalAmount = rows.reduce((s, r) => s + Math.max(0, Math.round(r.amount || 0)), 0)
  const totalKg = Number(
    rows.reduce((s, r) => s + Math.max(0, Number(r.weightKg) || 0), 0).toFixed(3),
  )

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const validLines: ScrapLineItem[] = []
    for (const r of rows) {
      const cat = categories.find((c) => c.id === r.categoryId) || categories[0]
      const w = Math.max(0, Number(r.weightKg) || 0)
      if (!cat || w <= 0) continue
      const amt = r.priceMode === 'amount' ? Math.round(r.amount) : Math.round(w * r.ratePerKg)
      const rate = w > 0 && amt > 0 ? Math.round(amt / w) : r.ratePerKg
      validLines.push({
        id: r.id || generateId('sln'),
        categoryId: cat.id,
        categoryName: cat.name,
        weightKg: w,
        ratePerKg: rate,
        amount: amt,
      })
    }

    if (mode === 'exchange') {
      onSaveExchange?.(validLines)
      onClose()
      if (validLines.length > 0) {
        const sum = validLines.reduce((s, l) => s + l.amount, 0)
        onToast(`Bill mein Scrap kaat diya: -${formatRs(sum)}`, 'success')
      } else {
        onToast('Bill se Scrap hata diya gaya.', 'info')
      }
      return
    }

    if (validLines.length === 0) {
      onToast('Wazan (kg) likhein.', 'error')
      return
    }
    onSaveDirectBuy?.({
      line: validLines[0],
      source: buySource,
      customerName: buyCustomer.trim() || undefined,
    })
    onClose()
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/55 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90vh] w-full max-w-md flex-col rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-[#146356]">
              <Scale className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-slate-900">
                {mode === 'exchange' ? 'Scrap Kaato / Badlo' : 'Scrap Kharid (Cash Do)'}
              </h3>
              <p className="text-[11px] text-slate-500">
                {mode === 'exchange'
                  ? 'Purane bartan bill se kat jayenge aur hamare stock mein aa jayenge'
                  : 'Customer se scrap lekar foran cash ada karein'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close scrap modal"
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-500"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          {rows.map((r) => (
            <div
              key={r.id}
              className="space-y-2.5 rounded-2xl border border-slate-200 bg-slate-50/70 p-3"
            >
              <div className="flex items-center gap-2">
                <select
                  value={r.categoryId}
                  onChange={(e) => {
                    const cat = categories.find((c) => c.id === e.target.value)
                    updateRow(r.id, {
                      categoryId: e.target.value,
                      ratePerKg: cat ? cat.currentRatePerKg : r.ratePerKg,
                      priceMode: 'rate',
                    })
                  }}
                  className="min-h-[42px] flex-1 rounded-xl border border-slate-200 bg-white px-3 text-xs font-extrabold text-slate-900"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} (Rs. {(c.currentRatePerKg || 0).toLocaleString('en-PK')}/kg)
                    </option>
                  ))}
                </select>
                {mode === 'exchange' && rows.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setRows((prev) => prev.filter((x) => x.id !== r.id))}
                    aria-label="Remove scrap line"
                    className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-50 text-rose-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="mb-1 block text-[10.5px] font-bold text-slate-600">
                    Wazan (kg)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    inputMode="decimal"
                    placeholder="0"
                    value={r.weightKg}
                    onChange={(e) => updateRow(r.id, { weightKg: e.target.value })}
                    className="tabular-nums min-h-[42px] w-full rounded-xl border border-slate-200 bg-white px-2.5 text-sm font-extrabold text-slate-900 focus:border-[#146356] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10.5px] font-bold text-slate-600">
                    Rate (/kg)
                  </label>
                  <CurrencyInput
                    value={r.ratePerKg || ''}
                    onValueChange={(num) =>
                      updateRow(r.id, { ratePerKg: num, priceMode: 'rate' })
                    }
                    className="min-h-[42px]"
                    inputClassName="text-xs px-2"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10.5px] font-bold text-slate-600">
                    Total (Rs.)
                  </label>
                  <CurrencyInput
                    value={r.amount || ''}
                    onValueChange={(num) => {
                      const w = Math.max(0, Number(r.weightKg) || 0)
                      updateRow(r.id, {
                        amount: num,
                        ratePerKg: w > 0 ? Math.round(num / w) : r.ratePerKg,
                        priceMode: 'amount',
                      })
                    }}
                    className="min-h-[42px]"
                    inputClassName="text-xs px-2 text-[#146356]"
                  />
                </div>
              </div>
            </div>
          ))}

          {mode === 'exchange' && (
            <button
              type="button"
              onClick={addRow}
              className="flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-[#146356] bg-emerald-50/40 text-xs font-extrabold text-[#146356]"
            >
              <Plus className="h-4 w-4" />
              Aur Qism Add Karein
            </button>
          )}

          {mode === 'buy' && (
            <div className="space-y-2.5 rounded-2xl border border-slate-200 bg-white p-3">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Paise kahan se diye?
                </label>
                <select
                  value={buySource}
                  onChange={(e) => setBuySource(e.target.value as MoneySource)}
                  className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold"
                >
                  {MONEY_SOURCES.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>
              <input
                value={buyCustomer}
                onChange={(e) => setBuyCustomer(e.target.value)}
                placeholder="Customer ka naam (optional)"
                className="min-h-[42px] w-full rounded-xl border border-slate-200 px-3 text-xs"
              />
            </div>
          )}

          {/* Total Strip */}
          <div className="flex items-center justify-between rounded-2xl bg-emerald-50 px-4 py-3 text-emerald-950">
            <div>
              <div className="text-[10.5px] font-bold uppercase text-emerald-800">
                {mode === 'exchange' ? 'Bill se Kate Ga' : 'Customer ko Dene Hain'}
              </div>
              <div className="text-xs font-semibold text-emerald-700">{totalKg} kg</div>
            </div>
            <div className="tabular-nums text-xl font-extrabold">{formatRs(totalAmount)}</div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex gap-2 border-t border-slate-100 p-4">
          {mode === 'exchange' && initialLines.length > 0 && (
            <button
              type="button"
              onClick={() => {
                onSaveExchange?.([])
                onClose()
                onToast('Bill se Scrap hata diya gaya.', 'info')
              }}
              className="min-h-[48px] rounded-2xl border border-rose-200 bg-rose-50 px-4 text-xs font-extrabold text-rose-700"
            >
              Hatayein
            </button>
          )}
          <button
            type="submit"
            className="flex min-h-[48px] flex-1 items-center justify-center gap-1.5 rounded-2xl bg-[#146356] text-sm font-extrabold text-white shadow-sm"
          >
            <Check className="h-4 w-4" />
            {mode === 'exchange' ? 'Bill mein Lagayein' : 'Kharid Save Karein'}
          </button>
        </div>
      </form>
    </div>
  )
}

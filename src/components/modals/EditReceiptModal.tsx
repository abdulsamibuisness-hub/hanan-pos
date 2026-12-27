import { Check, Plus, Save, Scale, Search, Trash2, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { CurrencyInput } from '../CurrencyInput'
import { MONEY_SOURCES } from '../../lib/financeHelpers'
import { formatDateTime, formatRs, generateId } from '../../lib/format'
import type {
  CartItem,
  CatalogItem,
  MoneySource,
  PaymentMethod,
  Receipt,
  ScrapCategory,
  ScrapLineItem,
  ShopSettings,
} from '../../types'

interface EditReceiptModalProps {
  receipt: Receipt | null
  catalog: CatalogItem[]
  scrapCategories: ScrapCategory[]
  settings: ShopSettings
  onClose: () => void
  onSave: (updated: Receipt) => void
  onToast: (msg: string, tone?: 'success' | 'info' | 'error') => void
}

type ScrapDraft = {
  id: string
  categoryId: string
  weightKg: string
  ratePerKg: number
  amount: number
}

export function EditReceiptModal({
  receipt,
  catalog,
  scrapCategories,
  settings,
  onClose,
  onSave,
  onToast,
}: EditReceiptModalProps) {
  const [customerName, setCustomerName] = useState('')
  const [salesman, setSalesman] = useState('')
  const [payMode, setPayMode] = useState<'Cash' | 'Card' | 'Transfer' | 'Credit'>('Cash')
  const [items, setItems] = useState<CartItem[]>([])
  const [discount, setDiscount] = useState<number>(0)
  const [paidAmount, setPaidAmount] = useState<number>(0)
  const [note, setNote] = useState('')
  const [scrapRows, setScrapRows] = useState<ScrapDraft[]>([])
  const [cashRefundSource, setCashRefundSource] = useState<MoneySource>('upar_galla')
  const [catalogSearch, setCatalogSearch] = useState('')
  const [showCatalogPicker, setShowCatalogPicker] = useState(false)

  useEffect(() => {
    if (!receipt) return
    setCustomerName(receipt.customerName || '')
    setSalesman(receipt.salesman || settings.defaultSalesman || 'Owner')
    const isCredit =
      receipt.note === 'Udhaar' ||
      ((receipt.remainingBalance ?? 0) > 0 && (receipt.paidAmount ?? receipt.advancePaid ?? 0) === 0)
    setPayMode(isCredit ? 'Credit' : receipt.paymentMethod)
    setItems(receipt.items.map((it) => ({ ...it })))
    setDiscount(Math.max(0, Math.round(receipt.discount || 0)))
    const initialPaid =
      typeof receipt.paidAmount === 'number'
        ? receipt.paidAmount
        : typeof receipt.advancePaid === 'number'
          ? receipt.advancePaid
          : isCredit
            ? 0
            : Math.max(0, receipt.total - (receipt.remainingBalance ?? 0))
    setPaidAmount(Math.max(0, Math.round(initialPaid)))
    setNote(receipt.note === 'Udhaar' ? '' : receipt.note || '')
    setScrapRows(
      (receipt.scrapItems || []).map((sc) => ({
        id: sc.id || generateId('sbr'),
        categoryId: sc.categoryId || scrapCategories[0]?.id || '',
        weightKg: String(sc.weightKg || ''),
        ratePerKg: Math.max(0, Math.round(sc.ratePerKg || 0)),
        amount: Math.max(0, Math.round(sc.amount || 0)),
      })),
    )
    setCashRefundSource(receipt.cashRefundSource || 'upar_galla')
    setCatalogSearch('')
    setShowCatalogPicker(false)
  }, [receipt, settings.defaultSalesman, scrapCategories])

  const filteredCatalog = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase()
    const active = catalog.filter((c) => !c.deletedAt)
    if (!q) return active.slice(0, 12)
    return active
      .filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          (c.barcode || '').toLowerCase().includes(q) ||
          (c.sku || '').toLowerCase().includes(q),
      )
      .slice(0, 15)
  }, [catalog, catalogSearch])

  if (!receipt) return null

  const subtotal = items.reduce(
    (s, it) => s + Math.max(0, Math.round(it.price || 0)) * Math.max(1, Math.round(it.qty || 1)),
    0,
  )
  const safeDiscount = Math.min(subtotal, Math.max(0, Math.round(discount || 0)))
  const grandTotal = subtotal - safeDiscount

  const cleanScrapLines: ScrapLineItem[] = scrapRows
    .map((r) => {
      const cat = scrapCategories.find((c) => c.id === r.categoryId) || scrapCategories[0]
      const w = Math.max(0, Number(String(r.weightKg).replace(/,/g, '')) || 0)
      if (!cat || w <= 0) return null
      const rate = Math.max(0, Math.round(r.ratePerKg || 0))
      const amt = Math.max(0, Math.round(r.amount || Math.round(w * rate)))
      return {
        id: r.id || generateId('sln'),
        categoryId: cat.id,
        categoryName: cat.name,
        weightKg: w,
        ratePerKg: rate > 0 ? rate : w > 0 ? Math.round(amt / w) : 0,
        amount: amt,
      }
    })
    .filter((x): x is ScrapLineItem => x !== null)

  const scrapCredit = cleanScrapLines.reduce((s, l) => s + l.amount, 0)
  const cashRefund = Math.max(0, scrapCredit - grandTotal)
  const netPayable = Math.max(0, grandTotal - scrapCredit)
  const effectivePaid =
    payMode === 'Credit' ? Math.min(netPayable, Math.max(0, Math.round(paidAmount || 0))) : Math.min(netPayable, Math.max(0, Math.round(paidAmount || 0)))
  const remainingBalance = Math.max(0, netPayable - effectivePaid)

  const updateItem = (id: string, patch: Partial<CartItem>) => {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)))
  }

  const addCatalogItem = (cat: CatalogItem) => {
    setItems((prev) => [
      ...prev,
      {
        id: generateId('li'),
        itemId: cat.id,
        barcode: cat.barcode,
        name: cat.name,
        price: cat.price || 0,
        purchaseCost: cat.purchaseCost,
        qty: 1,
        warranty: cat.warranty,
        showWarranty: false,
        hasPhoto: cat.hasPhoto,
      },
    ])
    setShowCatalogPicker(false)
    setCatalogSearch('')
  }

  const addBlankItem = () => {
    setItems((prev) => [
      ...prev,
      {
        id: generateId('li'),
        name: '',
        price: 0,
        qty: 1,
      },
    ])
  }

  const addScrapRow = () => {
    const first = scrapCategories[0]
    if (!first) return
    setScrapRows((prev) => [
      ...prev,
      {
        id: generateId('sbr'),
        categoryId: first.id,
        weightKg: '',
        ratePerKg: first.currentRatePerKg || 0,
        amount: 0,
      },
    ])
  }

  const updateScrapRow = (id: string, patch: Partial<ScrapDraft>) => {
    setScrapRows((prev) =>
      prev.map((r) => {
        if (r.id !== id) return r
        const next: ScrapDraft = { ...r, ...patch }
        if (patch.amount !== undefined && patch.weightKg === undefined && patch.ratePerKg === undefined) {
          const w = Math.max(0, Number(String(next.weightKg).replace(/,/g, '')) || 0)
          if (w > 0) next.ratePerKg = Math.round(next.amount / w)
        } else {
          const w = Math.max(0, Number(String(next.weightKg).replace(/,/g, '')) || 0)
          next.amount = Math.round(w * Math.max(0, next.ratePerKg || 0))
        }
        return next
      }),
    )
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const validItems = items
      .map((it) => ({
        ...it,
        name: it.name.trim(),
        price: Math.max(0, Math.round(Number(it.price) || 0)),
        qty: Math.max(1, Math.round(Number(it.qty) || 1)),
      }))
      .filter((it) => it.name.length > 0)

    if (validItems.length === 0) {
      onToast('Kam se kam 1 item ka naam zaroor likhein.', 'error')
      return
    }

    const finalSub = validItems.reduce((s, it) => s + it.price * it.qty, 0)
    const finalDisc = Math.min(finalSub, Math.max(0, Math.round(discount || 0)))
    const finalTotal = finalSub - finalDisc
    const finalScrapCredit = cleanScrapLines.reduce((s, l) => s + l.amount, 0)
    const finalCashRefund = Math.max(0, finalScrapCredit - finalTotal)
    const finalNetPayable = Math.max(0, finalTotal - finalScrapCredit)
    const finalPaid = Math.min(finalNetPayable, Math.max(0, Math.round(paidAmount || 0)))
    const finalRem = Math.max(0, finalNetPayable - finalPaid)
    const paymentMethod: PaymentMethod = payMode === 'Credit' ? 'Cash' : payMode

    // Recompute profit cleanly for Owner dashboards (outside items with null cost = 0 cost assumed missing)
    const profit = validItems.reduce((sum, it) => {
      const cost =
        typeof it.purchaseCost === 'number' && Number.isFinite(it.purchaseCost) ? it.purchaseCost : null
      if (cost === null) return sum
      return sum + (it.price - cost) * it.qty
    }, 0) - finalDisc

    const now = Date.now()
    const isNowCleared = finalRem <= 0
    const updated: Receipt = {
      ...receipt,
      customerName: customerName.trim() || undefined,
      salesman: salesman.trim() || receipt.salesman || 'Owner',
      paymentMethod,
      items: validItems,
      subtotal: finalSub,
      discount: finalDisc,
      total: finalTotal,
      profit: Math.round(profit),
      scrapItems: cleanScrapLines.length > 0 ? cleanScrapLines : undefined,
      scrapCredit: finalScrapCredit > 0 ? finalScrapCredit : undefined,
      cashRefundToCustomer: finalCashRefund > 0 ? finalCashRefund : undefined,
      cashRefundSource: finalCashRefund > 0 ? cashRefundSource : undefined,
      paidAmount: finalPaid,
      advancePaid: finalRem > 0 ? finalPaid : undefined,
      remainingBalance: finalRem > 0 ? finalRem : 0,
      clearedAt: isNowCleared ? receipt.clearedAt || now : undefined,
      balanceSettledAt: isNowCleared ? receipt.balanceSettledAt || now : undefined,
      note: payMode === 'Credit' ? 'Udhaar' : note.trim() || undefined,
    }
    onSave(updated)
  }

  const dt = formatDateTime(receipt.createdAt)
  const salesmenList = Array.from(
    new Set([...(settings.salesmen || []), receipt.salesman].filter(Boolean)),
  )

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-slate-950/65 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[94vh] w-full max-w-2xl flex-col rounded-t-3xl bg-[#F6F4EE] shadow-2xl sm:rounded-3xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between rounded-t-3xl border-b border-slate-200 bg-white px-5 py-3.5">
          <div>
            <h2 className="text-base font-extrabold text-slate-900">
              Edit Sale — {receipt.invoiceNumber}
            </h2>
            <p className="text-[11px] text-slate-500">
              {dt.full} • Items, price, scrap &amp; payment update hote hi stock &amp; scrap sync honge
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close edit sale"
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-4">
          {/* Customer / Salesman / Payment */}
          <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-3.5">
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[10.5px] font-bold uppercase tracking-wide text-slate-500">
                  Customer Name
                </label>
                <input
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Walk-in Customer"
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-bold text-slate-900"
                />
              </div>
              <div>
                <label className="mb-1 block text-[10.5px] font-bold uppercase tracking-wide text-slate-500">
                  Salesman
                </label>
                <select
                  value={salesman}
                  onChange={(e) => setSalesman(e.target.value)}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-bold text-slate-900"
                >
                  {salesmenList.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[10.5px] font-bold uppercase tracking-wide text-slate-500">
                Payment Mode
              </label>
              <div className="grid grid-cols-4 gap-1.5">
                {(['Cash', 'Card', 'Transfer', 'Credit'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => {
                      setPayMode(m)
                      if (m !== 'Credit' && paidAmount === 0 && netPayable > 0) {
                        setPaidAmount(netPayable)
                      }
                    }}
                    className={`h-9 rounded-xl text-xs font-extrabold transition ${
                      payMode === m
                        ? m === 'Credit'
                          ? 'bg-amber-600 text-white'
                          : 'bg-[#146356] text-white'
                        : 'border border-slate-200 bg-slate-50 text-slate-700'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* Line Items */}
          <section className="space-y-2.5 rounded-2xl border border-slate-200 bg-white p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-extrabold uppercase tracking-wide text-slate-700">
                Items ({items.length})
              </h3>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setShowCatalogPicker((p) => !p)}
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-teal-200 bg-teal-50 px-2.5 text-[11px] font-extrabold text-teal-800"
                >
                  <Search className="h-3.5 w-3.5" />
                  Catalog
                </button>
                <button
                  type="button"
                  onClick={addBlankItem}
                  className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#146356] px-2.5 text-[11px] font-extrabold text-white"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Item
                </button>
              </div>
            </div>

            {showCatalogPicker && (
              <div className="space-y-2 rounded-xl border border-teal-200 bg-teal-50/50 p-2.5">
                <input
                  value={catalogSearch}
                  onChange={(e) => setCatalogSearch(e.target.value)}
                  placeholder="Search catalog by name / barcode..."
                  className="h-9 w-full rounded-lg border border-teal-200 bg-white px-3 text-xs font-semibold"
                />
                <div className="max-h-40 space-y-1 overflow-y-auto">
                  {filteredCatalog.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => addCatalogItem(c)}
                      className="flex w-full items-center justify-between rounded-lg bg-white px-2.5 py-2 text-left text-xs hover:bg-teal-50"
                    >
                      <span className="truncate font-bold text-slate-900">{c.name}</span>
                      <span className="tabular-nums shrink-0 font-extrabold text-[#146356]">
                        {formatRs(c.price)}
                      </span>
                    </button>
                  ))}
                  {filteredCatalog.length === 0 && (
                    <div className="py-2 text-center text-[11px] text-slate-500">Koi item nahi mila</div>
                  )}
                </div>
              </div>
            )}

            <div className="space-y-2">
              {items.map((it) => (
                <div
                  key={it.id}
                  className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-2.5"
                >
                  <div className="flex items-center gap-2">
                    <input
                      value={it.name}
                      onChange={(e) => updateItem(it.id, { name: e.target.value })}
                      placeholder="Item name"
                      className="h-9 min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-extrabold text-slate-900"
                    />
                    <button
                      type="button"
                      onClick={() => setItems((prev) => prev.filter((x) => x.id !== it.id))}
                      aria-label="Remove item"
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-rose-50 text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="mb-0.5 block text-[10px] font-bold text-slate-500">
                        Price (Rs.)
                      </label>
                      <CurrencyInput
                        value={it.price || 0}
                        onValueChange={(v) => updateItem(it.id, { price: v })}
                        className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs font-extrabold text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="mb-0.5 block text-[10px] font-bold text-slate-500">Qty</label>
                      <input
                        type="number"
                        min="1"
                        inputMode="numeric"
                        value={it.qty}
                        onChange={(e) =>
                          updateItem(it.id, { qty: Math.max(1, Math.round(Number(e.target.value) || 1)) })
                        }
                        className="tabular-nums h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs font-extrabold text-slate-900"
                      />
                    </div>
                    <div className="flex flex-col justify-end text-right">
                      <span className="text-[10px] font-bold text-slate-400">Line Total</span>
                      <span className="tabular-nums text-xs font-black text-slate-900">
                        {formatRs((it.price || 0) * (it.qty || 1))}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => updateItem(it.id, { showWarranty: !it.showWarranty })}
                      className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-bold ${
                        it.showWarranty
                          ? 'bg-teal-600 text-white'
                          : 'border border-slate-200 bg-white text-slate-600'
                      }`}
                    >
                      {it.showWarranty && <Check className="h-3 w-3" />}
                      Warranty
                    </button>
                    {it.showWarranty && (
                      <input
                        value={it.warranty || ''}
                        onChange={(e) => updateItem(it.id, { warranty: e.target.value })}
                        placeholder="e.g., 1 Year Motor"
                        className="h-7 flex-1 rounded-md border border-slate-200 bg-white px-2 text-[11px] font-semibold"
                      />
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Scrap Exchange / Purane Bartan */}
          <section className="space-y-2.5 rounded-2xl border border-emerald-200 bg-white p-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Scale className="h-4 w-4 text-[#146356]" />
                <h3 className="text-xs font-extrabold uppercase tracking-wide text-[#146356]">
                  Scrap / Purane Bartan (Bill Exchange)
                </h3>
              </div>
              <button
                type="button"
                onClick={addScrapRow}
                className="inline-flex h-8 items-center gap-1 rounded-lg bg-emerald-600 px-2.5 text-[11px] font-extrabold text-white"
              >
                <Plus className="h-3.5 w-3.5" />
                Scrap
              </button>
            </div>
            {scrapRows.length === 0 ? (
              <p className="text-[11px] text-slate-500">
                Is bill par koi scrap nahi hai. Silver, Steel, waghera add karne ke liye "+ Scrap" dabayein.
              </p>
            ) : (
              <div className="space-y-2">
                {scrapRows.map((r) => (
                  <div
                    key={r.id}
                    className="space-y-2 rounded-xl border border-emerald-100 bg-emerald-50/40 p-2.5"
                  >
                    <div className="flex items-center gap-2">
                      <select
                        value={r.categoryId}
                        onChange={(e) => {
                          const cat = scrapCategories.find((c) => c.id === e.target.value)
                          updateScrapRow(r.id, {
                            categoryId: e.target.value,
                            ratePerKg: cat ? cat.currentRatePerKg : r.ratePerKg,
                          })
                        }}
                        className="h-9 flex-1 rounded-lg border border-slate-200 bg-white px-2 text-xs font-extrabold text-slate-900"
                      >
                        {scrapCategories.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name} (Rs. {(c.currentRatePerKg || 0).toLocaleString('en-PK')}/kg)
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => setScrapRows((prev) => prev.filter((x) => x.id !== r.id))}
                        aria-label="Remove scrap line"
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-rose-50 text-rose-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className="mb-0.5 block text-[10px] font-bold text-slate-600">
                          Wazan (kg)
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          inputMode="decimal"
                          value={r.weightKg}
                          onChange={(e) => updateScrapRow(r.id, { weightKg: e.target.value })}
                          className="tabular-nums h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs font-extrabold"
                        />
                      </div>
                      <div>
                        <label className="mb-0.5 block text-[10px] font-bold text-slate-600">
                          Rate / kg
                        </label>
                        <CurrencyInput
                          value={r.ratePerKg}
                          onValueChange={(v) => updateScrapRow(r.id, { ratePerKg: v })}
                          className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs font-extrabold"
                        />
                      </div>
                      <div>
                        <label className="mb-0.5 block text-[10px] font-bold text-slate-600">
                          Total Rs.
                        </label>
                        <CurrencyInput
                          value={r.amount}
                          onValueChange={(v) => updateScrapRow(r.id, { amount: v })}
                          className="h-9 w-full rounded-lg border border-emerald-300 bg-white px-2 text-xs font-extrabold text-emerald-800"
                        />
                      </div>
                    </div>
                  </div>
                ))}
                {cashRefund > 0 && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-xs">
                    <span className="font-extrabold text-sky-900">
                      Cash Wapis to Customer: {formatRs(cashRefund)}
                    </span>
                    <select
                      value={cashRefundSource}
                      onChange={(e) => setCashRefundSource(e.target.value as MoneySource)}
                      className="h-8 rounded-lg border border-sky-200 bg-white px-2 text-[11px] font-bold"
                    >
                      {MONEY_SOURCES.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Totals & Payment */}
          <section className="space-y-2.5 rounded-2xl border border-slate-200 bg-white p-3.5">
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              <div>
                <label className="mb-0.5 block text-[10px] font-bold text-slate-500">
                  Discount (Rs.)
                </label>
                <CurrencyInput
                  value={safeDiscount}
                  onValueChange={(v) => setDiscount(Math.min(subtotal, v))}
                  className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-extrabold"
                />
              </div>
              <div>
                <label className="mb-0.5 block text-[10px] font-bold text-slate-500">
                  Custom Total (Rs.)
                </label>
                <CurrencyInput
                  value={grandTotal}
                  onValueChange={(v) => setDiscount(Math.max(0, subtotal - Math.min(subtotal, v)))}
                  className="h-9 w-full rounded-lg border border-teal-300 bg-teal-50/50 px-2.5 text-xs font-extrabold text-[#146356]"
                />
              </div>
              <div className="col-span-2 sm:col-span-1">
                <label className="mb-0.5 block text-[10px] font-bold text-slate-500">
                  Paid / Advance (Rs.)
                </label>
                <CurrencyInput
                  value={effectivePaid}
                  onValueChange={(v) => setPaidAmount(Math.min(netPayable, v))}
                  className="h-9 w-full rounded-lg border border-amber-300 bg-amber-50/50 px-2.5 text-xs font-extrabold text-amber-900"
                />
              </div>
            </div>

            <div className="space-y-1 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-2.5 text-xs font-bold">
              <div className="flex justify-between">
                <span className="text-slate-600">Subtotal</span>
                <span className="tabular-nums">{formatRs(subtotal)}</span>
              </div>
              <div className="flex justify-between text-slate-900">
                <span>Grand Total</span>
                <span className="tabular-nums font-black">{formatRs(grandTotal)}</span>
              </div>
              {scrapCredit > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Less: Scrap</span>
                  <span className="tabular-nums">-{formatRs(scrapCredit)}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-dashed border-slate-300 pt-1 text-sm font-black">
                <span>{remainingBalance > 0 ? 'Credit / Baqi Due' : 'Net Payable'}</span>
                <span className={`tabular-nums ${remainingBalance > 0 ? 'text-amber-700' : 'text-[#146356]'}`}>
                  {formatRs(remainingBalance > 0 ? remainingBalance : netPayable)}
                </span>
              </div>
            </div>

            <div>
              <label className="mb-0.5 block text-[10px] font-bold text-slate-500">
                Note (Optional)
              </label>
              <input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Any bill note..."
                className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-semibold"
              />
            </div>
          </section>
        </div>

        {/* Footer */}
        <div className="flex items-center gap-2 rounded-b-3xl border-t border-slate-200 bg-white p-4 pb-safe">
          <button
            type="button"
            onClick={onClose}
            className="h-11 flex-1 rounded-2xl border border-slate-200 bg-slate-50 text-xs font-extrabold text-slate-700"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="flex h-11 flex-[2] items-center justify-center gap-2 rounded-2xl bg-[#146356] text-sm font-extrabold text-white shadow-sm active:scale-[0.98]"
          >
            <Save className="h-4 w-4" />
            Save Changes
          </button>
        </div>
      </form>
    </div>
  )
}

import { Calculator, CheckCircle2, Plus, Scale, Trash2, Truck, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { MONEY_SOURCES, MONEY_SOURCE_LABEL } from '../lib/financeHelpers'
import { formatRs, generateId, getPktDateKey, sanitizeNumberInput } from '../lib/format'
import { computeScrapInventory } from '../lib/scrapHelpers'
import type {
  MaalTrip,
  MoneySource,
  ScrapCategory,
  ScrapDealerSale,
  ScrapDealerSaleLine,
  ScrapIntakeRecord,
  ScrapLineItem,
} from '../types'

interface ScrapTabProps {
  categories: ScrapCategory[]
  intakes: ScrapIntakeRecord[]
  sales: ScrapDealerSale[]
  openTrips: MaalTrip[]
  actorName: string
  initialLinkTripId?: string | null
  onClearInitialLinkTrip?: () => void
  onSaveCategories: (cats: ScrapCategory[]) => void
  onAddIntake: (rec: ScrapIntakeRecord) => void
  onAddDealerSale: (sale: ScrapDealerSale) => void
  onSettleDealerSale: (saleId: string, amount: number, source: MoneySource, trxId?: string) => void
  onOpenMaalTrips: () => void
  onToast: (msg: string, tone?: 'success' | 'info' | 'error') => void
}

export function ScrapTab({
  categories,
  intakes,
  sales,
  openTrips,
  actorName,
  initialLinkTripId,
  onClearInitialLinkTrip,
  onSaveCategories,
  onAddIntake,
  onAddDealerSale,
  onSettleDealerSale,
  onOpenMaalTrips,
  onToast,
}: ScrapTabProps) {
  const todayKey = getPktDateKey(Date.now())
  const [view, setView] = useState<'stock' | 'purchases' | 'sales'>(
    initialLinkTripId ? 'sales' : 'stock',
  )
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')

  // Non-saving Check Today's Rate preview
  const [checkRates, setCheckRates] = useState<Record<string, string>>({})
  const [newCatName, setNewCatName] = useState('')
  const [newCatRate, setNewCatRate] = useState('')

  // Direct Cash Purchase modal
  const [buyOpen, setBuyOpen] = useState(false)
  const [buyCatId, setBuyCatId] = useState(categories[0]?.id || '')
  const [buyWeight, setBuyWeight] = useState('')
  const [buyRate, setBuyRate] = useState('')
  const [buySource, setBuySource] = useState<MoneySource>('upar_galla')
  const [buyCustomer, setBuyCustomer] = useState('')
  const [buyNote, setBuyNote] = useState('')

  // Dealer / Kabaria Sale modal
  const [saleOpen, setSaleOpen] = useState(Boolean(initialLinkTripId))
  const [dealerName, setDealerName] = useState('Gujranwala Party')
  const [saleLines, setSaleLines] = useState<ScrapDealerSaleLine[]>([])
  const [lineCatId, setLineCatId] = useState(categories[0]?.id || '')
  const [lineGross, setLineGross] = useState('')
  const [lineKaat, setLineKaat] = useState('0')
  const [lineKaatReason, setLineKaatReason] = useState('')
  const [lineVariance, setLineVariance] = useState('0')
  const [lineRate, setLineRate] = useState('')
  const [lineLumpSum, setLineLumpSum] = useState('')
  const [linkedTripId, setLinkedTripId] = useState(initialLinkTripId || '')
  const [maalPurchaseAmt, setMaalPurchaseAmt] = useState('')
  const [maalPartyNote, setMaalPartyNote] = useState('')
  const [tripExpenseAmt, setTripExpenseAmt] = useState('')
  const [cashReceivedAmt, setCashReceivedAmt] = useState('')
  const [cashReceivedSource, setCashReceivedSource] = useState<MoneySource>('upar_galla')
  const [cashTrxId, setCashTrxId] = useState('')
  const [extraPaidAmt, setExtraPaidAmt] = useState('')
  const [extraPaidSource, setExtraPaidSource] = useState<MoneySource>('upar_galla')
  const [saleNote, setSaleNote] = useState('')

  // Settle dealer baqi modal
  const [settleTarget, setSettleTarget] = useState<ScrapDealerSale | null>(null)
  const [settleAmt, setSettleAmt] = useState('')
  const [settleSrc, setSettleSrc] = useState<MoneySource>('upar_galla')
  const [settleTrx, setSettleTrx] = useState('')

  const inventory = useMemo(
    () => computeScrapInventory(categories, intakes, sales),
    [categories, intakes, sales],
  )

  const totalScrapValue = inventory.reduce((s, r) => s + r.estCurrentValue, 0)
  const totalScrapCost = inventory.reduce((s, r) => s + r.costBasis, 0)
  const totalWeight = inventory.reduce((s, r) => s + r.currentWeightKg, 0)

  const dateFilterOk = (dk: string) => {
    if (fromDate && dk < fromDate) return false
    if (toDate && dk > toDate) return false
    return true
  }

  const filteredIntakes = useMemo(
    () => intakes.filter((i) => !i.deletedAt && dateFilterOk(i.dateKey)).sort((a, b) => b.createdAt - a.createdAt),
    [intakes, fromDate, toDate],
  )
  const filteredSales = useMemo(
    () => sales.filter((s) => !s.deletedAt && dateFilterOk(s.dateKey)).sort((a, b) => b.createdAt - a.createdAt),
    [sales, fromDate, toDate],
  )

  const salesSummary = useMemo(() => {
    return filteredSales.reduce(
      (acc, s) => ({
        kaat: acc.kaat + (s.totalKaatKg || 0) + (s.totalVarianceKg || 0),
        maal: acc.maal + (s.maalPurchaseAmount || 0),
        received: acc.received + (s.cashReceivedAmount || 0),
        due: acc.due + (s.dealerDueAmount || 0),
        profit: acc.profit + (s.netProfit || 0),
      }),
      { kaat: 0, maal: 0, received: 0, due: 0, profit: 0 },
    )
  }, [filteredSales])

  const handleRateUpdate = (id: string, val: number) => {
    onSaveCategories(
      categories.map((c) => (c.id === id ? { ...c, currentRatePerKg: Math.max(0, Math.round(val)) } : c)),
    )
  }

  const handleAddCategory = (e: React.FormEvent) => {
    e.preventDefault()
    if (!newCatName.trim()) return
    const rate = Math.max(0, Math.round(sanitizeNumberInput(newCatRate)))
    onSaveCategories([
      ...categories,
      { id: generateId('scr'), name: newCatName.trim(), defaultRatePerKg: rate, currentRatePerKg: rate },
    ])
    setNewCatName('')
    setNewCatRate('')
    onToast('Scrap category added!', 'success')
  }

  const handleSaveDirectBuy = (e: React.FormEvent) => {
    e.preventDefault()
    const cat = categories.find((c) => c.id === buyCatId) || categories[0]
    const w = Math.max(0, Number(buyWeight) || 0)
    const r = buyRate.trim() ? Math.max(0, Math.round(sanitizeNumberInput(buyRate))) : cat.currentRatePerKg
    if (!cat || w <= 0) return
    const amt = Math.round(w * r)
    const line: ScrapLineItem = {
      id: generateId('sln'),
      categoryId: cat.id,
      categoryName: cat.name,
      weightKg: w,
      ratePerKg: r,
      amount: amt,
    }
    onAddIntake({
      id: generateId('si'),
      dateKey: todayKey,
      kind: 'direct_purchase',
      lines: [line],
      totalWeightKg: w,
      totalAmount: amt,
      source: buySource,
      customerName: buyCustomer.trim() || undefined,
      handledBy: actorName || 'Owner',
      note: buyNote.trim() || undefined,
      createdAt: Date.now(),
    })
    setBuyOpen(false)
    setBuyWeight('')
    setBuyRate('')
    setBuyCustomer('')
    setBuyNote('')
    onToast(`Scrap bought: ${w}kg ${cat.name} (${formatRs(amt)})`, 'success')
  }

  const addSaleLine = () => {
    const row = inventory.find((r) => r.category.id === lineCatId)
    if (!row) return
    const gross = Math.max(0, Number(lineGross) || 0)
    if (gross <= 0) return
    const kaat = Math.max(0, Number(lineKaat) || 0)
    const variance = Math.max(0, Number(lineVariance) || 0)
    const netKg = Math.max(0, Number((gross - kaat - variance).toFixed(3)))
    const rate = lineRate.trim()
      ? Math.max(0, Number(lineRate) || 0)
      : row.category.currentRatePerKg
    const dealAmt = lineLumpSum.trim()
      ? Math.max(0, Math.round(sanitizeNumberInput(lineLumpSum)))
      : Math.round(netKg * rate)
    const costBasis = Math.round(gross * row.avgCostPerKg)
    setSaleLines((prev) => [
      ...prev,
      {
        id: generateId('sdl'),
        categoryId: row.category.id,
        categoryName: row.category.name,
        grossDispatchedKg: gross,
        kaatWeightKg: kaat,
        kaatReason: lineKaatReason.trim() || undefined,
        scaleVarianceKg: variance,
        netPaidWeightKg: netKg,
        ratePerKg: rate,
        dealAmount: dealAmt,
        costBasis,
      },
    ])
    setLineGross('')
    setLineKaat('0')
    setLineKaatReason('')
    setLineVariance('0')
    setLineRate('')
    setLineLumpSum('')
  }

  const totalDeal = saleLines.reduce((s, l) => s + l.dealAmount, 0)
  const maalAmt = Math.max(0, Math.round(sanitizeNumberInput(maalPurchaseAmt)))
  const tripExpAmt = linkedTripId ? 0 : Math.max(0, Math.round(sanitizeNumberInput(tripExpenseAmt)))
  const cashRecAmt = Math.max(0, Math.round(sanitizeNumberInput(cashReceivedAmt)))
  const dealerDue = Math.max(0, totalDeal - maalAmt - tripExpAmt - cashRecAmt)
  const extraAmt = linkedTripId ? 0 : Math.max(0, Math.round(sanitizeNumberInput(extraPaidAmt)))

  const handleSaveDealerSale = (e: React.FormEvent) => {
    e.preventDefault()
    if (saleLines.length === 0) {
      onToast('Add at least one scrap line.', 'error')
      return
    }
    const totalGrossKg = Number(saleLines.reduce((s, l) => s + l.grossDispatchedKg, 0).toFixed(3))
    const totalKaatKg = Number(saleLines.reduce((s, l) => s + l.kaatWeightKg, 0).toFixed(3))
    const totalVarianceKg = Number(saleLines.reduce((s, l) => s + l.scaleVarianceKg, 0).toFixed(3))
    const totalCostBasis = saleLines.reduce((s, l) => s + (l.costBasis || 0), 0)
    const sale: ScrapDealerSale = {
      id: generateId('ssl'),
      dateKey: todayKey,
      dealerName: dealerName.trim() || 'Dealer',
      lines: saleLines,
      totalGrossKg,
      totalKaatKg,
      totalVarianceKg,
      totalDealAmount: totalDeal,
      totalCostBasis,
      netProfit: totalDeal - totalCostBasis,
      linkedTripId: linkedTripId || null,
      maalPurchaseAmount: maalAmt,
      maalPartyNote: maalPartyNote.trim() || undefined,
      tripExpenseAmount: tripExpAmt,
      cashReceivedAmount: cashRecAmt,
      cashReceivedSource: cashRecAmt > 0 ? cashReceivedSource : undefined,
      cashReceivedTrxId: cashRecAmt > 0 && cashTrxId.trim() ? cashTrxId.trim() : undefined,
      dealerDueAmount: dealerDue,
      extraPaidAmount: extraAmt,
      extraPaidSource: extraAmt > 0 ? extraPaidSource : undefined,
      settlementLines: [],
      handledBy: actorName || 'Owner',
      note: saleNote.trim() || undefined,
      createdAt: Date.now(),
    }
    onAddDealerSale(sale)
    setSaleLines([])
    setMaalPurchaseAmt('')
    setMaalPartyNote('')
    setTripExpenseAmt('')
    setCashReceivedAmt('')
    setCashTrxId('')
    setExtraPaidAmt('')
    setSaleNote('')
    setLinkedTripId('')
    setSaleOpen(false)
    onClearInitialLinkTrip?.()
    onToast(`Dealer sale saved (${formatRs(totalDeal)})!`, 'success')
  }

  return (
    <div className="mx-auto w-full max-w-5xl space-y-4 px-4 pt-3 pb-24 lg:px-6 lg:py-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-extrabold tracking-tight text-slate-900">
            <Scale className="h-5 w-5 text-[#146356]" />
            Scrap / Purane Bartan (Owner Only)
          </h2>
          <p className="text-xs text-slate-500">
            9 Metal Categories • Live Valuation • Kaat/Waste Log • Gujranwala Trip Linking
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={onOpenMaalTrips}
            className="flex h-9 items-center gap-1 rounded-xl border border-sky-200 bg-sky-50 px-3 text-xs font-bold text-sky-800"
          >
            <Truck className="h-3.5 w-3.5" />
            Maal Trips
          </button>
          <button
            type="button"
            onClick={() => setBuyOpen(true)}
            className="flex h-9 items-center gap-1 rounded-xl border border-[#146356] bg-white px-3 text-xs font-extrabold text-[#146356]"
          >
            <Plus className="h-3.5 w-3.5" />
            Direct Buy
          </button>
          <button
            type="button"
            onClick={() => setSaleOpen(true)}
            className="flex h-9 items-center gap-1 rounded-xl bg-[#146356] px-3 text-xs font-extrabold text-white"
          >
            <Plus className="h-3.5 w-3.5" />
            Dealer Sale
          </button>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-3">
          <div className="text-[10px] font-bold uppercase text-slate-500">Total Live Weight</div>
          <div className="tabular-nums mt-0.5 text-lg font-extrabold text-slate-900">
            {totalWeight.toFixed(2)} kg
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-3">
          <div className="text-[10px] font-bold uppercase text-slate-500">Total Cost Basis</div>
          <div className="tabular-nums mt-0.5 text-lg font-extrabold text-slate-900">
            {formatRs(totalScrapCost)}
          </div>
        </div>
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-3">
          <div className="text-[10px] font-bold uppercase text-emerald-800">Est. Current Value</div>
          <div className="tabular-nums mt-0.5 text-lg font-extrabold text-emerald-950">
            {formatRs(totalScrapValue)}
          </div>
        </div>
        <div
          className={`rounded-2xl border p-3 ${
            totalScrapValue - totalScrapCost >= 0
              ? 'border-emerald-200 bg-[#E6F4F1] text-[#0E4A40]'
              : 'border-rose-200 bg-rose-50 text-rose-900'
          }`}
        >
          <div className="text-[10px] font-bold uppercase">Est. Gain / Loss</div>
          <div className="tabular-nums mt-0.5 text-lg font-extrabold">
            {totalScrapValue - totalScrapCost >= 0 ? '+' : ''}
            {formatRs(totalScrapValue - totalScrapCost)}
          </div>
        </div>
      </div>

      {/* Sub-Tabs */}
      <div className="grid grid-cols-3 gap-2">
        {[
          { id: 'stock', label: 'Live Stock & Rates' },
          { id: 'purchases', label: `Intakes (${filteredIntakes.length})` },
          { id: 'sales', label: `Dealer Sales (${filteredSales.length})` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setView(t.id as 'stock' | 'purchases' | 'sales')}
            className={`h-10 rounded-2xl text-xs font-bold ${
              view === t.id ? 'bg-[#146356] text-white' : 'border border-slate-200 bg-white text-slate-600'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {view !== 'stock' && (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white p-2.5 text-xs">
          <span className="font-bold text-slate-500">From:</span>
          <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="h-8 rounded-lg border border-slate-200 px-2 font-bold" />
          <span className="font-bold text-slate-500">To:</span>
          <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="h-8 rounded-lg border border-slate-200 px-2 font-bold" />
        </div>
      )}

      {/* LIVE STOCK & RATES + CHECK TODAY'S RATE */}
      {view === 'stock' && (
        <div className="space-y-3">
          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
            <table className="w-full min-w-[660px] text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[10px] uppercase text-slate-500">
                <tr>
                  <th className="px-3 py-2.5">Category</th>
                  <th className="px-2 py-2.5 text-right">Weight (kg)</th>
                  <th className="px-2 py-2.5 text-right">Cost Basis</th>
                  <th className="px-2 py-2.5 text-center">Saved Rate (Rs/kg)</th>
                  <th className="px-2 py-2.5 text-center">
                    <span className="inline-flex items-center gap-1 text-sky-700">
                      <Calculator className="h-3 w-3" /> Check Rate
                    </span>
                  </th>
                  <th className="px-3 py-2.5 text-right">Est. Value / P&amp;L</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {inventory.map((r) => {
                  const previewRate = checkRates[r.category.id]?.trim()
                    ? Number(checkRates[r.category.id]) || 0
                    : null
                  const displayVal =
                    previewRate !== null
                      ? Math.round(r.currentWeightKg * previewRate)
                      : r.estCurrentValue
                  const gain = displayVal - r.costBasis
                  return (
                    <tr key={r.category.id}>
                      <td className="px-3 py-2.5">
                        <div className="font-extrabold text-slate-900">{r.category.name}</div>
                        {(r.kaatKg > 0 || r.varianceKg > 0) && (
                          <div className="text-[10px] text-rose-600">
                            Kaat: {r.kaatKg}kg {r.varianceKg > 0 ? `/ Var: ${r.varianceKg}kg` : ''}
                          </div>
                        )}
                      </td>
                      <td className="tabular-nums px-2 py-2.5 text-right font-extrabold">
                        {r.currentWeightKg.toFixed(2)}
                      </td>
                      <td className="tabular-nums px-2 py-2.5 text-right text-slate-600">
                        {formatRs(r.costBasis)}
                      </td>
                      <td className="px-2 py-2.5 text-center">
                        <input
                          type="number"
                          value={r.category.currentRatePerKg}
                          onChange={(e) => handleRateUpdate(r.category.id, Number(e.target.value) || 0)}
                          className="tabular-nums h-8 w-20 rounded-lg border border-slate-200 bg-slate-50 px-2 text-center font-bold"
                        />
                      </td>
                      <td className="px-2 py-2.5 text-center">
                        <input
                          type="number"
                          placeholder="Preview"
                          value={checkRates[r.category.id] || ''}
                          onChange={(e) =>
                            setCheckRates((prev) => ({ ...prev, [r.category.id]: e.target.value }))
                          }
                          className="tabular-nums h-8 w-20 rounded-lg border border-sky-200 bg-sky-50 px-2 text-center font-bold text-sky-900"
                        />
                      </td>
                      <td className="tabular-nums px-3 py-2.5 text-right">
                        <div className="font-extrabold text-slate-900">{formatRs(displayVal)}</div>
                        <div className={`text-[10px] font-bold ${gain >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                          {gain >= 0 ? '+' : ''}
                          {formatRs(gain)}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          <form onSubmit={handleAddCategory} className="flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-white p-3">
            <input
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
              placeholder="Custom scrap type..."
              className="h-9 flex-1 rounded-xl border border-slate-200 px-3 text-xs"
            />
            <input
              type="number"
              value={newCatRate}
              onChange={(e) => setNewCatRate(e.target.value)}
              placeholder="Rate / kg"
              className="h-9 w-28 rounded-xl border border-slate-200 px-3 text-xs font-bold"
            />
            <button type="submit" className="h-9 rounded-xl bg-slate-900 px-4 text-xs font-bold text-white">
              + Add Type
            </button>
          </form>
        </div>
      )}

      {/* PURCHASES / EXCHANGES */}
      {view === 'purchases' && (
        <div className="space-y-2">
          {filteredIntakes.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-xs text-slate-500">
              No scrap purchases or bill exchanges yet.
            </div>
          ) : (
            filteredIntakes.map((rec) => (
              <div key={rec.id} className="rounded-2xl border border-slate-200 bg-white p-3.5 text-xs">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${rec.kind === 'exchange' ? 'bg-amber-100 text-amber-900' : 'bg-sky-100 text-sky-900'}`}>
                      {rec.kind === 'exchange' ? 'Bill Exchange' : 'Direct Cash Buy'}
                    </span>
                    <span className="font-bold text-slate-700">{rec.dateKey}</span>
                    {rec.invoiceNumber && <span className="font-mono text-slate-500">#{rec.invoiceNumber}</span>}
                  </div>
                  <span className="tabular-nums text-sm font-extrabold text-[#146356]">
                    {formatRs(rec.totalAmount)} ({rec.totalWeightKg} kg)
                  </span>
                </div>
                <div className="mt-1 flex flex-wrap gap-2 text-[10.5px] text-slate-600">
                  {rec.lines.map((l) => (
                    <span key={l.id}>{l.categoryName}: {l.weightKg}kg × {l.ratePerKg}</span>
                  ))}
                  {rec.source && <span>• Paid via {MONEY_SOURCE_LABEL[rec.source]}</span>}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* DEALER SALES */}
      {view === 'sales' && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5 text-xs">
            <div className="rounded-xl bg-rose-50 p-2.5">
              <div className="text-[9.5px] font-bold uppercase text-rose-700">Total Kaat/Waste</div>
              <div className="tabular-nums font-extrabold text-rose-950">{salesSummary.kaat.toFixed(2)} kg</div>
            </div>
            <div className="rounded-xl bg-indigo-50 p-2.5">
              <div className="text-[9.5px] font-bold uppercase text-indigo-700">Into Maal / Trips</div>
              <div className="tabular-nums font-extrabold text-indigo-950">{formatRs(salesSummary.maal)}</div>
            </div>
            <div className="rounded-xl bg-emerald-50 p-2.5">
              <div className="text-[9.5px] font-bold uppercase text-emerald-700">Cash/Bank Rec.</div>
              <div className="tabular-nums font-extrabold text-emerald-950">{formatRs(salesSummary.received)}</div>
            </div>
            <div className="rounded-xl bg-amber-50 p-2.5">
              <div className="text-[9.5px] font-bold uppercase text-amber-800">Dealer Baqi</div>
              <div className="tabular-nums font-extrabold text-amber-950">{formatRs(salesSummary.due)}</div>
            </div>
            <div className="rounded-xl bg-slate-900 p-2.5 text-white col-span-2 sm:col-span-1">
              <div className="text-[9.5px] font-bold uppercase text-slate-300">True Net P&amp;L</div>
              <div className="tabular-nums font-extrabold">{formatRs(salesSummary.profit)}</div>
            </div>
          </div>

          {filteredSales.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-xs text-slate-500">
              No dealer sales recorded yet.
            </div>
          ) : (
            filteredSales.map((s) => (
              <div key={s.id} className="space-y-1.5 rounded-2xl border border-slate-200 bg-white p-3.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-extrabold text-slate-900">{s.dealerName}</span>
                    <span className="ml-2 text-slate-500">{s.dateKey}</span>
                    {s.linkedTripId && (
                      <span className="ml-2 rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-bold text-sky-800">
                        Trip Linked
                      </span>
                    )}
                  </div>
                  <div className="tabular-nums text-sm font-extrabold text-[#146356]">
                    {formatRs(s.totalDealAmount)}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2 text-[10.5px] text-slate-600">
                  <span>Gross: {s.totalGrossKg}kg</span>
                  <span className="text-rose-700">Kaat: {s.totalKaatKg}kg</span>
                  {s.maalPurchaseAmount > 0 && <span>Maal/Trip: {formatRs(s.maalPurchaseAmount)}</span>}
                  {s.cashReceivedAmount > 0 && <span>Shop Cash: {formatRs(s.cashReceivedAmount)}</span>}
                  <span className={s.netProfit >= 0 ? 'font-bold text-emerald-700' : 'font-bold text-rose-700'}>
                    P&amp;L: {formatRs(s.netProfit)}
                  </span>
                </div>
                {s.dealerDueAmount > 0 && (
                  <div className="flex items-center justify-between rounded-xl bg-amber-50 px-3 py-1.5">
                    <span className="font-bold text-amber-900">Dealer Baqi: {formatRs(s.dealerDueAmount)}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setSettleTarget(s)
                        setSettleAmt(String(s.dealerDueAmount))
                      }}
                      className="flex items-center gap-1 rounded-lg bg-amber-600 px-2.5 py-1 text-[10.5px] font-bold text-white"
                    >
                      <CheckCircle2 className="h-3 w-3" /> Settle Balance
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* DIRECT BUY MODAL */}
      {buyOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/55 sm:items-center sm:p-4" onClick={() => setBuyOpen(false)}>
          <form onSubmit={handleSaveDirectBuy} onClick={(e) => e.stopPropagation()} className="w-full max-w-md space-y-3 rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-slate-900">Sirf Scrap Kharidari (Direct Buy)</h3>
              <button type="button" onClick={() => setBuyOpen(false)}><X className="h-5 w-5 text-slate-400" /></button>
            </div>
            <select value={buyCatId} onChange={(e) => setBuyCatId(e.target.value)} className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-bold">
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name} (Rs.{c.currentRatePerKg}/kg)</option>)}
            </select>
            <div className="grid grid-cols-2 gap-2">
              <input type="number" step="0.01" required placeholder="Weight (kg)" value={buyWeight} onChange={(e) => setBuyWeight(e.target.value)} className="h-11 rounded-xl border border-slate-200 px-3 text-sm font-bold" />
              <input type="number" placeholder="Rate / kg (opt.)" value={buyRate} onChange={(e) => setBuyRate(e.target.value)} className="h-11 rounded-xl border border-slate-200 px-3 text-sm font-bold" />
            </div>
            <select value={buySource} onChange={(e) => setBuySource(e.target.value as MoneySource)} className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold">
              {MONEY_SOURCES.map((m) => <option key={m.id} value={m.id}>Pay From: {m.label}</option>)}
            </select>
            <input value={buyCustomer} onChange={(e) => setBuyCustomer(e.target.value)} placeholder="Customer Name (optional)" className="h-10 w-full rounded-xl border border-slate-200 px-3 text-xs" />
            <input value={buyNote} onChange={(e) => setBuyNote(e.target.value)} placeholder="Note (optional)" className="h-10 w-full rounded-xl border border-slate-200 px-3 text-xs" />
            <button type="submit" className="h-11 w-full rounded-2xl bg-[#146356] text-sm font-extrabold text-white">Save Direct Purchase</button>
          </form>
        </div>
      )}

      {/* DEALER SALE MODAL */}
      {saleOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/55 sm:items-center sm:p-4" onClick={() => setSaleOpen(false)}>
          <form onSubmit={handleSaveDealerSale} onClick={(e) => e.stopPropagation()} className="flex max-h-[92vh] w-full max-w-lg flex-col rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
              <h3 className="text-base font-extrabold text-slate-900">Dealer / Gujranwala Scrap Sale</h3>
              <button type="button" onClick={() => setSaleOpen(false)}><X className="h-5 w-5 text-slate-400" /></button>
            </div>
            <div className="flex-1 space-y-3 overflow-y-auto p-4 text-xs">
              <input value={dealerName} onChange={(e) => setDealerName(e.target.value)} placeholder="Dealer / Kabaria Name" className="h-10 w-full rounded-xl border border-slate-200 px-3 font-bold" />

              {/* Link to Open Trip (Mode A vs Mode B) */}
              <div className="rounded-xl border border-sky-200 bg-sky-50 p-2.5">
                <label className="mb-1 block font-bold text-sky-900">Mode A: Link to Open Maal Trip (Recommended)</label>
                <select value={linkedTripId} onChange={(e) => setLinkedTripId(e.target.value)} className="h-9 w-full rounded-lg border border-sky-200 bg-white px-2 font-bold">
                  <option value="">Mode B — Standalone Dealer Sale (No Trip Open)</option>
                  {openTrips.map((t) => (
                    <option key={t.id} value={t.id}>{t.city} — {t.dateKey} ({t.whoWent})</option>
                  ))}
                </select>
              </div>

              {/* Add Line Builder */}
              <div className="space-y-2 rounded-2xl border border-slate-200 bg-slate-50 p-3">
                <div className="font-bold text-slate-700">Add Scrap Line (Full gross deducted from stock)</div>
                <select value={lineCatId} onChange={(e) => setLineCatId(e.target.value)} className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 font-bold">
                  {inventory.map((r) => (
                    <option key={r.category.id} value={r.category.id}>
                      {r.category.name} — Stock: {r.currentWeightKg}kg
                    </option>
                  ))}
                </select>
                <div className="grid grid-cols-3 gap-1.5">
                  <input type="number" step="0.01" placeholder="Gross kg" value={lineGross} onChange={(e) => setLineGross(e.target.value)} className="h-9 rounded-lg border border-slate-200 bg-white px-2 font-bold" />
                  <input type="number" step="0.01" placeholder="Kaat kg" value={lineKaat} onChange={(e) => setLineKaat(e.target.value)} className="h-9 rounded-lg border border-slate-200 bg-white px-2 font-bold" />
                  <input type="number" step="0.01" placeholder="Variance kg" value={lineVariance} onChange={(e) => setLineVariance(e.target.value)} className="h-9 rounded-lg border border-slate-200 bg-white px-2 font-bold" />
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  <input placeholder="Kaat reason" value={lineKaatReason} onChange={(e) => setLineKaatReason(e.target.value)} className="h-9 rounded-lg border border-slate-200 bg-white px-2" />
                  <input type="number" placeholder="Rate / kg" value={lineRate} onChange={(e) => setLineRate(e.target.value)} className="h-9 rounded-lg border border-slate-200 bg-white px-2 font-bold" />
                  <input type="number" placeholder="OR Lump Rs" value={lineLumpSum} onChange={(e) => setLineLumpSum(e.target.value)} className="h-9 rounded-lg border border-slate-200 bg-white px-2 font-bold" />
                </div>
                <button type="button" onClick={addSaleLine} className="h-8 w-full rounded-lg bg-slate-900 font-bold text-white">+ Add Line</button>
              </div>

              {saleLines.map((l) => (
                <div key={l.id} className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2">
                  <div>
                    <span className="font-bold">{l.categoryName}</span> — {l.grossDispatchedKg}kg (Kaat {l.kaatWeightKg}kg → Net {l.netPaidWeightKg}kg)
                  </div>
                  <div className="flex items-center gap-2 font-extrabold text-[#146356]">
                    {formatRs(l.dealAmount)}
                    <button type="button" onClick={() => setSaleLines((p) => p.filter((x) => x.id !== l.id))}><Trash2 className="h-3.5 w-3.5 text-rose-500" /></button>
                  </div>
                </div>
              ))}

              <div className="rounded-xl bg-[#E6F4F1] px-3 py-2 flex justify-between font-extrabold text-[#0E4A40]">
                <span>Total Deal Amount</span>
                <span>{formatRs(totalDeal)}</span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-0.5 block text-[10px] font-bold text-slate-600">
                    {linkedTripId ? 'Put Into Trip Budget (Rs.)' : 'Direct Maal Kharidari (Rs.)'}
                  </label>
                  <input type="number" value={maalPurchaseAmt} onChange={(e) => setMaalPurchaseAmt(e.target.value)} className="h-9 w-full rounded-lg border border-slate-200 px-2 font-bold" />
                </div>
                {!linkedTripId ? (
                  <div>
                    <label className="mb-0.5 block text-[10px] font-bold text-slate-600">Trip / Bilty Exp (no drawer)</label>
                    <input type="number" value={tripExpenseAmt} onChange={(e) => setTripExpenseAmt(e.target.value)} className="h-9 w-full rounded-lg border border-slate-200 px-2 font-bold" />
                  </div>
                ) : (
                  <div>
                    <label className="mb-0.5 block text-[10px] font-bold text-slate-600">Party / Note</label>
                    <input value={maalPartyNote} onChange={(e) => setMaalPartyNote(e.target.value)} className="h-9 w-full rounded-lg border border-slate-200 px-2" />
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <input type="number" placeholder="Cash Sent to Shop (Rs.)" value={cashReceivedAmt} onChange={(e) => setCashReceivedAmt(e.target.value)} className="h-9 rounded-lg border border-slate-200 px-2 font-bold" />
                <select value={cashReceivedSource} onChange={(e) => setCashReceivedSource(e.target.value as MoneySource)} className="h-9 rounded-lg border border-slate-200 bg-slate-50 px-2 font-bold">
                  {MONEY_SOURCES.map((m) => <option key={m.id} value={m.id}>{m.shortLabel}</option>)}
                </select>
              </div>
              {cashReceivedSource !== 'upar_galla' && cashReceivedSource !== 'neeche_daraz' && (
                <input placeholder="Trx ID (optional)" value={cashTrxId} onChange={(e) => setCashTrxId(e.target.value)} className="h-9 w-full rounded-lg border border-slate-200 px-2" />
              )}

              {!linkedTripId && (
                <div className="grid grid-cols-2 gap-2">
                  <input type="number" placeholder="Extra Top-Up Paid (Rs.)" value={extraPaidAmt} onChange={(e) => setExtraPaidAmt(e.target.value)} className="h-9 rounded-lg border border-slate-200 px-2 font-bold" />
                  <select value={extraPaidSource} onChange={(e) => setExtraPaidSource(e.target.value as MoneySource)} className="h-9 rounded-lg border border-slate-200 bg-slate-50 px-2 font-bold">
                    {MONEY_SOURCES.map((m) => <option key={m.id} value={m.id}>From: {m.shortLabel}</option>)}
                  </select>
                </div>
              )}

              <div className="flex justify-between rounded-xl bg-amber-50 px-3 py-2 font-extrabold text-amber-900">
                <span>Auto Dealer / Gujranwala Baqi</span>
                <span>{formatRs(dealerDue)}</span>
              </div>
              <input value={saleNote} onChange={(e) => setSaleNote(e.target.value)} placeholder="Deal note (optional)" className="h-9 w-full rounded-lg border border-slate-200 px-2" />
            </div>
            <div className="border-t border-slate-100 p-4">
              <button type="submit" className="h-11 w-full rounded-2xl bg-[#146356] text-sm font-extrabold text-white">Save Dealer Sale</button>
            </div>
          </form>
        </div>
      )}

      {/* SETTLE DEALER BALANCE MODAL */}
      {settleTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4" onClick={() => setSettleTarget(null)}>
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-xs space-y-3 rounded-3xl bg-white p-5 shadow-2xl">
            <h3 className="text-sm font-extrabold">Settle Baqi — {settleTarget.dealerName}</h3>
            <input type="number" value={settleAmt} onChange={(e) => setSettleAmt(e.target.value)} className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm font-extrabold" />
            <select value={settleSrc} onChange={(e) => setSettleSrc(e.target.value as MoneySource)} className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-2 text-xs font-bold">
              {MONEY_SOURCES.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
            </select>
            <input placeholder="Trx ID (optional)" value={settleTrx} onChange={(e) => setSettleTrx(e.target.value)} className="h-9 w-full rounded-xl border border-slate-200 px-3 text-xs" />
            <button
              type="button"
              onClick={() => {
                const a = Math.max(0, Math.round(sanitizeNumberInput(settleAmt)))
                if (a <= 0) return
                onSettleDealerSale(settleTarget.id, a, settleSrc, settleTrx.trim() || undefined)
                setSettleTarget(null)
              }}
              className="h-10 w-full rounded-xl bg-emerald-600 text-xs font-extrabold text-white"
            >
              Confirm Settlement
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Plus,
  Save,
  Scale,
  Trash2,
  Truck,
  X,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { CurrencyInput } from '../components/CurrencyInput'
import { MONEY_SOURCES, MONEY_SOURCE_LABEL } from '../lib/financeHelpers'
import { formatRs, generateId, getPktDateKey, startOfPktDay } from '../lib/format'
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

type ScrapMainTab = 'stock' | 'becho' | 'hisab'
type HisabFilter = 'becha' | 'kharida' | 'kata'
type DatePreset = 'aaj' | '7din' | 'mahina' | 'custom'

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
  const [tab, setTab] = useState<ScrapMainTab>(initialLinkTripId ? 'becho' : 'stock')

  // Inline editable persistent rates (single sticky Save Rates bar appears when dirty!)
  const [draftRates, setDraftRates] = useState<Record<string, number>>({})
  const [showAddType, setShowAddType] = useState(false)
  const [newCatName, setNewCatName] = useState('')
  const [newCatRate, setNewCatRate] = useState<number>(0)

  // + Scrap Kharida modal
  const [buyOpen, setBuyOpen] = useState(false)
  const [buyCatId, setBuyCatId] = useState(categories[0]?.id || '')
  const [buyWeight, setBuyWeight] = useState('')
  const [buyRate, setBuyRate] = useState<number>(0)
  const [buyTotal, setBuyTotal] = useState<number>(0)
  const [buySource, setBuySource] = useState<MoneySource>('upar_galla')
  const [buyCustomer, setBuyCustomer] = useState('')

  // Tab 2: Becho (Simple 4-Step One-Handed Market Sale Form)
  const [dealerName, setDealerName] = useState('Gujranwala Kabariya')
  const [saleLines, setSaleLines] = useState<ScrapDealerSaleLine[]>([])
  const [curCatId, setCurCatId] = useState(categories[0]?.id || '')
  const [curGross, setCurGross] = useState('')
  const [curKata, setCurKata] = useState('0')
  const [curKataNote, setCurKataNote] = useState('')
  const [showVariance, setShowVariance] = useState(false)
  const [curVariance, setCurVariance] = useState('0')
  const [curRate, setCurRate] = useState<number>(0)
  const [curTotal, setCurTotal] = useState<number>(0)
  const [curPriceMode, setCurPriceMode] = useState<'rate' | 'total'>('rate')

  const defaultOpenTrip = useMemo(
    () =>
      openTrips.find((t) => t.id === initialLinkTripId) ||
      openTrips.find((t) => t.city === 'Gujranwala ka Maal') ||
      null,
    [openTrips, initialLinkTripId],
  )
  const [linkedTripId, setLinkedTripId] = useState<string>(defaultOpenTrip?.id || '')
  const [maalAmt, setMaalAmt] = useState<number>(0)
  const [maalNote, setMaalNote] = useState('')
  const [shopCashAmt, setShopCashAmt] = useState<number>(0)
  const [shopCashSrc, setShopCashSrc] = useState<MoneySource>('upar_galla')
  const [shopCashTrx, setShopCashTrx] = useState('')
  const [showExtraCosts, setShowExtraCosts] = useState(false)
  const [biltyExpAmt, setBiltyExpAmt] = useState<number>(0)
  const [extraSentAmt, setExtraSentAmt] = useState<number>(0)
  const [extraSentSrc, setExtraSentSrc] = useState<MoneySource>('upar_galla')

  // Tab 3: Hisab (Simple Stacked Mobile Cards)
  const [hisabFilter, setHisabFilter] = useState<HisabFilter>('becha')
  const [datePreset, setDatePreset] = useState<DatePreset>('mahina')
  const [customFrom, setCustomFrom] = useState(todayKey)
  const [customTo, setCustomTo] = useState(todayKey)

  // Settle Baqi modal
  const [settleTarget, setSettleTarget] = useState<ScrapDealerSale | null>(null)
  const [settleAmt, setSettleAmt] = useState<number>(0)
  const [settleSrc, setSettleSrc] = useState<MoneySource>('upar_galla')
  const [settleTrx, setSettleTrx] = useState('')

  const inventory = useMemo(
    () => computeScrapInventory(categories, intakes, sales),
    [categories, intakes, sales],
  )

  const selectedRow = useMemo(
    () => inventory.find((r) => r.category.id === curCatId) || inventory[0] || null,
    [inventory, curCatId],
  )

  // Keep Step 2 & 3 defaults synced when selecting a scrap category
  useEffect(() => {
    if (!selectedRow) return
    setCurGross(selectedRow.currentWeightKg > 0 ? String(selectedRow.currentWeightKg) : '')
    const savedRate = draftRates[selectedRow.category.id] ?? selectedRow.category.currentRatePerKg
    setCurRate(savedRate)
    setCurTotal(Math.round(selectedRow.currentWeightKg * savedRate))
    setCurKata('0')
    setCurVariance('0')
    setCurPriceMode('rate')
  }, [curCatId]) // eslint-disable-line react-hooks/exhaustive-deps

  // Auto-link trip if opened from Maal Trips
  useEffect(() => {
    if (initialLinkTripId) {
      setLinkedTripId(initialLinkTripId)
      setTab('becho')
    }
  }, [initialLinkTripId])

  const getEffectiveRate = (cat: ScrapCategory) =>
    draftRates[cat.id] !== undefined ? draftRates[cat.id] : cat.currentRatePerKg

  const dirtyRateCount = useMemo(
    () =>
      categories.filter(
        (c) => draftRates[c.id] !== undefined && draftRates[c.id] !== c.currentRatePerKg,
      ).length,
    [categories, draftRates],
  )

  const totalWeightKg = useMemo(
    () => Number(inventory.reduce((s, r) => s + r.currentWeightKg, 0).toFixed(2)),
    [inventory],
  )
  const totalEstValue = useMemo(
    () =>
      inventory.reduce(
        (s, r) => s + Math.round(r.currentWeightKg * getEffectiveRate(r.category)),
        0,
      ),
    [inventory, draftRates], // eslint-disable-line react-hooks/exhaustive-deps
  )

  const handleSaveAllRates = () => {
    const next = categories.map((c) =>
      draftRates[c.id] !== undefined
        ? { ...c, currentRatePerKg: Math.max(0, Math.round(draftRates[c.id])) }
        : c,
    )
    onSaveCategories(next)
    setDraftRates({})
    onToast('Aaj ke Rates save ho gaye!', 'success')
  }

  const handleAddCustomType = (e: React.FormEvent) => {
    e.preventDefault()
    if (!newCatName.trim()) return
    const rate = Math.max(0, Math.round(newCatRate))
    onSaveCategories([
      ...categories,
      { id: generateId('scr'), name: newCatName.trim(), defaultRatePerKg: rate, currentRatePerKg: rate },
    ])
    setNewCatName('')
    setNewCatRate(0)
    setShowAddType(false)
    onToast('Nayi qism add ho gayi!', 'success')
  }

  // + Scrap Kharida helpers
  const buyCat = categories.find((c) => c.id === buyCatId) || categories[0]
  const openBuyModal = (prefillCatId?: string) => {
    const c = categories.find((x) => x.id === (prefillCatId || categories[0]?.id)) || categories[0]
    setBuyCatId(c?.id || '')
    setBuyWeight('')
    setBuyRate(c ? getEffectiveRate(c) : 0)
    setBuyTotal(0)
    setBuyCustomer('')
    setBuySource('upar_galla')
    setBuyOpen(true)
  }

  const handleSaveBuy = (e: React.FormEvent) => {
    e.preventDefault()
    if (!buyCat) return
    const w = Math.max(0, Number(buyWeight) || 0)
    if (w <= 0) {
      onToast('Wazan (kg) likhein.', 'error')
      return
    }
    const amt = buyTotal > 0 ? Math.round(buyTotal) : Math.round(w * buyRate)
    const rate = buyRate > 0 ? Math.round(buyRate) : Math.round(amt / w)
    const line: ScrapLineItem = {
      id: generateId('sln'),
      categoryId: buyCat.id,
      categoryName: buyCat.name,
      weightKg: w,
      ratePerKg: rate,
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
      createdAt: Date.now(),
    })
    setBuyOpen(false)
    onToast(`Scrap kharida: ${w} kg ${buyCat.name} (${formatRs(amt)})`, 'success')
  }

  // Current live line calculation in Tab 2 (Becho)
  const curGrossNum = Math.max(0, Number(curGross) || 0)
  const curKataNum = Math.max(0, Number(curKata) || 0)
  const curVarNum = showVariance ? Math.max(0, Number(curVariance) || 0) : 0
  const curPaidKg = Math.max(0, Number((curGrossNum - curKataNum - curVarNum).toFixed(3)))
  const curDealAmount =
    curPriceMode === 'total' ? Math.round(curTotal) : Math.round(curPaidKg * curRate)
  const curCostBasis = selectedRow ? Math.round(curGrossNum * selectedRow.avgCostPerKg) : 0

  const buildCurrentLine = (): ScrapDealerSaleLine | null => {
    if (!selectedRow || curGrossNum <= 0) return null
    return {
      id: generateId('sdl'),
      categoryId: selectedRow.category.id,
      categoryName: selectedRow.category.name,
      grossDispatchedKg: curGrossNum,
      kaatWeightKg: curKataNum,
      kaatReason: curKataNote.trim() || undefined,
      scaleVarianceKg: curVarNum,
      netPaidWeightKg: curPaidKg,
      ratePerKg: curPaidKg > 0 ? Math.round(curDealAmount / curPaidKg) : curRate,
      dealAmount: curDealAmount,
      costBasis: curCostBasis,
    }
  }

  const handleAddAnotherItem = () => {
    const line = buildCurrentLine()
    if (!line) {
      onToast('Pehle Wazan (kg) likhein.', 'error')
      return
    }
    setSaleLines((prev) => [...prev, line])
    setCurGross('')
    setCurKata('0')
    setCurKataNote('')
    setCurVariance('0')
    setCurTotal(0)
    onToast(`${line.categoryName} add ho gaya — ab agla item chunein!`, 'success')
  }

  // Combined preview for Step 3 & Step 4 (saved extra lines + currently typed line)
  const previewTotalDeal =
    saleLines.reduce((s, l) => s + l.dealAmount, 0) + (curGrossNum > 0 ? curDealAmount : 0)
  const previewTotalCost =
    saleLines.reduce((s, l) => s + (l.costBasis || 0), 0) + (curGrossNum > 0 ? curCostBasis : 0)
  const previewMunafa = previewTotalDeal - previewTotalCost

  const effectiveBilty = linkedTripId ? 0 : Math.max(0, biltyExpAmt)
  const effectiveExtra = linkedTripId ? 0 : Math.max(0, extraSentAmt)
  const dealerBaqi = Math.max(0, previewTotalDeal - maalAmt - effectiveBilty - shopCashAmt)

  const handleSaveSale = (e: React.FormEvent) => {
    e.preventDefault()
    const currentLine = buildCurrentLine()
    const finalLines = [...saleLines, ...(currentLine ? [currentLine] : [])]
    if (finalLines.length === 0) {
      onToast('Kam az kam ek cheez aur uska wazan likhein.', 'error')
      return
    }
    const totalGrossKg = Number(finalLines.reduce((s, l) => s + l.grossDispatchedKg, 0).toFixed(3))
    const totalKaatKg = Number(finalLines.reduce((s, l) => s + l.kaatWeightKg, 0).toFixed(3))
    const totalVarianceKg = Number(finalLines.reduce((s, l) => s + l.scaleVarianceKg, 0).toFixed(3))
    const totalDealAmount = finalLines.reduce((s, l) => s + l.dealAmount, 0)
    const totalCostBasis = finalLines.reduce((s, l) => s + (l.costBasis || 0), 0)
    const baqi = Math.max(0, totalDealAmount - maalAmt - effectiveBilty - shopCashAmt)

    const sale: ScrapDealerSale = {
      id: generateId('ssl'),
      dateKey: todayKey,
      dealerName: dealerName.trim() || 'Gujranwala Kabariya',
      lines: finalLines,
      totalGrossKg,
      totalKaatKg,
      totalVarianceKg,
      totalDealAmount,
      totalCostBasis,
      netProfit: totalDealAmount - totalCostBasis,
      linkedTripId: linkedTripId || null,
      maalPurchaseAmount: Math.round(maalAmt),
      maalPartyNote: maalNote.trim() || undefined,
      tripExpenseAmount: Math.round(effectiveBilty),
      cashReceivedAmount: Math.round(shopCashAmt),
      cashReceivedSource: shopCashAmt > 0 ? shopCashSrc : undefined,
      cashReceivedTrxId: shopCashAmt > 0 && shopCashTrx.trim() ? shopCashTrx.trim() : undefined,
      dealerDueAmount: baqi,
      extraPaidAmount: Math.round(effectiveExtra),
      extraPaidSource: effectiveExtra > 0 ? extraSentSrc : undefined,
      settlementLines: [],
      handledBy: actorName || 'Owner',
      createdAt: Date.now(),
    }
    onAddDealerSale(sale)
    setSaleLines([])
    setCurGross('')
    setCurKata('0')
    setCurKataNote('')
    setCurVariance('0')
    setCurTotal(0)
    setMaalAmt(0)
    setMaalNote('')
    setShopCashAmt(0)
    setShopCashTrx('')
    setBiltyExpAmt(0)
    setExtraSentAmt(0)
    onClearInitialLinkTrip?.()
    setTab('hisab')
    setHisabFilter('becha')
    onToast(`Sale save ho gayi! Total Mile: ${formatRs(totalDealAmount)}`, 'success')
  }

  // Date filter range for Hisab
  const isDateInHisab = (dk: string) => {
    if (datePreset === 'aaj') return dk === todayKey
    if (datePreset === '7din') {
      const start = getPktDateKey(startOfPktDay(Date.now()) - 6 * 86_400_000)
      return dk >= start && dk <= todayKey
    }
    if (datePreset === 'mahina') return dk.startsWith(todayKey.slice(0, 7))
    if (customFrom && dk < customFrom) return false
    if (customTo && dk > customTo) return false
    return true
  }

  const filteredSales = useMemo(
    () => sales.filter((s) => !s.deletedAt && isDateInHisab(s.dateKey)).sort((a, b) => b.createdAt - a.createdAt),
    [sales, datePreset, customFrom, customTo, todayKey], // eslint-disable-line react-hooks/exhaustive-deps
  )
  const filteredIntakes = useMemo(
    () => intakes.filter((i) => !i.deletedAt && isDateInHisab(i.dateKey)).sort((a, b) => b.createdAt - a.createdAt),
    [intakes, datePreset, customFrom, customTo, todayKey], // eslint-disable-line react-hooks/exhaustive-deps
  )
  const kataLogs = useMemo(() => {
    const out: { id: string; dateKey: string; categoryName: string; kaatKg: number; varianceKg: number; reason?: string; dealerName: string }[] = []
    for (const s of filteredSales) {
      for (const l of s.lines || []) {
        if ((l.kaatWeightKg || 0) > 0 || (l.scaleVarianceKg || 0) > 0) {
          out.push({
            id: `${s.id}_${l.id}`,
            dateKey: s.dateKey,
            categoryName: l.categoryName,
            kaatKg: l.kaatWeightKg || 0,
            varianceKg: l.scaleVarianceKg || 0,
            reason: l.kaatReason,
            dealerName: s.dealerName,
          })
        }
      }
    }
    return out
  }, [filteredSales])

  const totalSoldMile = filteredSales.reduce((s, x) => s + x.totalDealAmount, 0)
  const totalSoldMunafa = filteredSales.reduce((s, x) => s + x.netProfit, 0)
  const totalSoldBaqi = filteredSales.reduce((s, x) => s + (x.dealerDueAmount || 0), 0)
  const totalBuyRs = filteredIntakes.reduce((s, x) => s + x.totalAmount, 0)
  const totalBuyKg = filteredIntakes.reduce((s, x) => s + x.totalWeightKg, 0)
  const totalKataKg = kataLogs.reduce((s, x) => s + x.kaatKg + x.varianceKg, 0)

  return (
    <div className="mx-auto w-full max-w-6xl space-y-4 px-4 pt-3 pb-28 lg:px-6 lg:py-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-extrabold tracking-tight text-slate-900">
            <Scale className="h-5 w-5 text-[#146356]" />
            Scrap / Purane Bartan
          </h2>
          <p className="text-xs text-slate-500">
            Simple market screen — Stock, Rates, Becho &amp; Hisab
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenMaalTrips}
          className="flex h-10 items-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50 px-3 text-xs font-bold text-sky-800"
        >
          <Truck className="h-4 w-4" />
          Maal Trips
        </button>
      </div>

      {/* EXACTLY 3 Simple Top Tabs */}
      <div className="grid grid-cols-3 gap-2 rounded-2xl bg-[#EAE7DF] p-1">
        {(
          [
            { id: 'stock', label: 'Stock & Rate' },
            { id: 'becho', label: 'Becho' },
            { id: 'hisab', label: 'Hisab' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`min-h-[44px] rounded-xl text-xs font-extrabold transition sm:text-sm ${
              tab === t.id
                ? 'bg-[#146356] text-white shadow-sm'
                : 'text-slate-700 hover:bg-white/60'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* ================= TAB 1: STOCK & RATE ================= */}
      {tab === 'stock' && (
        <div className="space-y-4">
          {/* Top Bar: ONLY 2 Clean Boxes */}
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
              <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                Total Wazan
              </div>
              <div className="tabular-nums mt-1 text-2xl font-extrabold text-slate-900">
                {totalWeightKg} kg
              </div>
            </div>
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 shadow-2xs">
              <div className="text-[11px] font-bold uppercase tracking-wide text-emerald-800">
                Andaazan Keemat
              </div>
              <div className="tabular-nums mt-1 text-xl font-extrabold text-emerald-950 sm:text-2xl">
                {formatRs(totalEstValue)}
              </div>
            </div>
          </div>

          {/* 2 Big Thumb-Friendly Action Buttons */}
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => openBuyModal()}
              className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-2xl border-2 border-[#146356] bg-white px-3 text-xs font-extrabold text-[#146356] active:scale-[0.98] sm:text-sm"
            >
              <Plus className="h-4 w-4" />
              Scrap Kharida
            </button>
            <button
              type="button"
              onClick={() => setTab('becho')}
              className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-2xl bg-[#146356] px-3 text-xs font-extrabold text-white shadow-sm active:scale-[0.98] sm:text-sm"
            >
              Becho (Kabariya)
            </button>
          </div>

          {/* Clean 3-Line Metal Cards (NO red kaat badges, NO table overflow!) */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            {inventory.map((r) => {
              const rate = getEffectiveRate(r.category)
              const todaysValue = Math.round(r.currentWeightKg * rate)
              const diff = todaysValue - r.costBasis
              const hasStock = r.currentWeightKg > 0
              const isChanged =
                draftRates[r.category.id] !== undefined &&
                draftRates[r.category.id] !== r.category.currentRatePerKg

              return (
                <div
                  key={r.category.id}
                  className={`space-y-3 rounded-2xl border bg-white p-4 shadow-2xs transition ${
                    isChanged ? 'border-[#146356] ring-1 ring-[#146356]/25' : 'border-slate-200'
                  }`}
                >
                  {/* Line 1: Clear Name left | Big Weight right */}
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-base font-extrabold text-slate-900">{r.category.name}</h3>
                    <div className="text-right">
                      <div className="tabular-nums text-xl font-extrabold leading-none text-slate-900">
                        {r.currentWeightKg} kg
                      </div>
                      <div className="mt-0.5 text-[10px] font-bold uppercase text-slate-400">
                        Hamare Paas
                      </div>
                    </div>
                  </div>

                  {/* Line 2: 2 Simple Side-by-Side Boxes */}
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="mb-1 block text-[10.5px] font-bold text-slate-500">
                        Aaj ka Rate (/kg)
                      </label>
                      <CurrencyInput
                        ariaLabel={`${r.category.name} rate per kg`}
                        value={rate}
                        onValueChange={(num) =>
                          setDraftRates((prev) => ({ ...prev, [r.category.id]: num }))
                        }
                        className="min-h-[44px]"
                        inputClassName="text-sm"
                      />
                    </div>
                    <div>
                      <div className="mb-1 text-[10.5px] font-bold text-slate-500">
                        Aaj ki Keemat
                      </div>
                      <div className="tabular-nums flex min-h-[44px] items-center rounded-xl bg-emerald-50 px-3 text-sm font-extrabold text-emerald-950">
                        {formatRs(todaysValue)}
                      </div>
                    </div>
                  </div>

                  {/* Line 3: Muted summary ONLY if stock > 0 */}
                  {hasStock && (
                    <div className="flex flex-wrap items-center justify-between gap-1 border-t border-slate-100 pt-2 text-[11.5px] font-semibold text-slate-500">
                      <span>Hamne liya: {formatRs(r.costBasis)}</span>
                      <span
                        className={`font-extrabold ${
                          diff >= 0 ? 'text-emerald-700' : 'text-rose-700'
                        }`}
                      >
                        {diff >= 0
                          ? `Andaazan Munafa: ${formatRs(diff)}`
                          : `Andaazan Nuqsan: ${formatRs(Math.abs(diff))}`}
                      </span>
                    </div>
                  )}
                </div>
              )
            })}
          </div>

          {/* + Nayi Qism clean toggle */}
          {!showAddType ? (
            <button
              type="button"
              onClick={() => setShowAddType(true)}
              className="w-full rounded-2xl border border-dashed border-slate-300 bg-white py-3 text-xs font-bold text-slate-600 hover:border-[#146356] hover:text-[#146356]"
            >
              + Nayi Qism Add Karein
            </button>
          ) : (
            <form
              onSubmit={handleAddCustomType}
              className="flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-white p-3.5"
            >
              <input
                required
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                placeholder="Naam (e.g. Kansa)"
                className="min-h-[44px] flex-1 rounded-xl border border-slate-200 px-3 text-sm font-semibold"
              />
              <CurrencyInput
                value={newCatRate || ''}
                onValueChange={(num) => setNewCatRate(num)}
                placeholder="Rate / kg"
                className="min-h-[44px] w-36"
              />
              <button
                type="submit"
                className="min-h-[44px] rounded-xl bg-[#146356] px-4 text-xs font-extrabold text-white"
              >
                Add
              </button>
              <button
                type="button"
                onClick={() => setShowAddType(false)}
                className="min-h-[44px] rounded-xl border border-slate-200 px-3 text-xs font-bold text-slate-600"
              >
                Cancel
              </button>
            </form>
          )}

          {/* Sticky 1-Tap Save Rates Bar when edited */}
          {dirtyRateCount > 0 && (
            <div className="fixed inset-x-0 bottom-[72px] z-40 px-4 lg:bottom-4">
              <div className="mx-auto flex max-w-xl items-center justify-between gap-3 rounded-2xl bg-slate-900 p-3 text-white shadow-2xl">
                <span className="text-xs font-bold">
                  {dirtyRateCount} rate badle gaye hain
                </span>
                <button
                  type="button"
                  onClick={handleSaveAllRates}
                  className="flex min-h-[42px] items-center gap-1.5 rounded-xl bg-emerald-500 px-4 text-xs font-extrabold text-slate-950"
                >
                  <Save className="h-4 w-4" />
                  Save Rates
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ================= TAB 2: BECHO (4-STEP MARKET SALE FORM) ================= */}
      {tab === 'becho' && (
        <form onSubmit={handleSaveSale} className="mx-auto max-w-2xl space-y-4">
          {/* Step 1: Cheez Chunein */}
          <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
            <div className="text-xs font-extrabold uppercase tracking-wide text-[#146356]">
              1. Cheez Chunein
            </div>
            <div className="flex flex-wrap gap-2">
              {inventory.map((r) => {
                const active = selectedRow?.category.id === r.category.id
                return (
                  <button
                    key={r.category.id}
                    type="button"
                    onClick={() => setCurCatId(r.category.id)}
                    className={`min-h-[44px] rounded-xl border px-3 text-xs font-bold transition ${
                      active
                        ? 'border-[#146356] bg-[#146356] text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-800'
                    }`}
                  >
                    {r.category.name}{' '}
                    <span className={active ? 'text-emerald-100' : 'text-slate-500'}>
                      ({r.currentWeightKg} kg)
                    </span>
                  </button>
                )
              })}
            </div>
            {saleLines.length > 0 && (
              <div className="space-y-1.5 rounded-xl bg-slate-50 p-2.5">
                <div className="text-[10.5px] font-bold uppercase text-slate-500">
                  Is Deal Mein Shamil ({saleLines.length})
                </div>
                {saleLines.map((l) => (
                  <div key={l.id} className="flex items-center justify-between text-xs font-bold">
                    <span>
                      {l.categoryName}: Diya {l.grossDispatchedKg} kg • Paise Wale {l.netPaidWeightKg} kg
                    </span>
                    <div className="flex items-center gap-2 text-[#146356]">
                      <span>{formatRs(l.dealAmount)}</span>
                      <button
                        type="button"
                        onClick={() => setSaleLines((p) => p.filter((x) => x.id !== l.id))}
                        aria-label="Remove line"
                      >
                        <Trash2 className="h-4 w-4 text-rose-500" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Step 2: Wazan (kg) */}
          <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold uppercase tracking-wide text-[#146356]">
                2. Wazan (kg)
              </span>
              {selectedRow && (
                <span className="text-[11px] font-bold text-slate-500">
                  Hamare Paas: {selectedRow.currentWeightKg} kg
                </span>
              )}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Total Diya (kg)
                </label>
                <input
                  type="number"
                  step="0.01"
                  inputMode="decimal"
                  value={curGross}
                  onChange={(e) => {
                    const g = e.target.value
                    setCurGross(g)
                    const paid = Math.max(0, (Number(g) || 0) - curKataNum - curVarNum)
                    if (curPriceMode === 'rate') setCurTotal(Math.round(paid * curRate))
                  }}
                  placeholder="0"
                  className="tabular-nums min-h-[46px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-base font-extrabold focus:border-[#146356] focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Ganda / Handle Kata (kg)
                </label>
                <input
                  type="number"
                  step="0.01"
                  inputMode="decimal"
                  value={curKata}
                  onChange={(e) => {
                    const k = e.target.value
                    setCurKata(k)
                    const paid = Math.max(0, curGrossNum - (Number(k) || 0) - curVarNum)
                    if (curPriceMode === 'rate') setCurTotal(Math.round(paid * curRate))
                  }}
                  placeholder="0"
                  className="tabular-nums min-h-[46px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-base font-extrabold focus:border-[#146356] focus:bg-white focus:outline-none"
                />
              </div>
            </div>
            {curKataNum > 0 && (
              <input
                value={curKataNote}
                onChange={(e) => setCurKataNote(e.target.value)}
                placeholder="Kata ki wajah (optional, e.g., handle/plastic)"
                className="min-h-[40px] w-full rounded-xl border border-slate-200 px-3 text-xs"
              />
            )}

            <div className="flex items-center justify-between rounded-xl bg-emerald-50 px-4 py-3 text-emerald-950">
              <span className="text-xs font-extrabold">Paise Milenge</span>
              <span className="tabular-nums text-lg font-extrabold">{curPaidKg} kg</span>
            </div>

            <button
              type="button"
              onClick={() => setShowVariance((v) => !v)}
              className="flex items-center gap-1 text-[11px] font-bold text-slate-500 hover:text-slate-800"
            >
              {showVariance ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
              + Kante ka farq? (Optional)
            </button>
            {showVariance && (
              <input
                type="number"
                step="0.01"
                value={curVariance}
                onChange={(e) => setCurVariance(e.target.value)}
                placeholder="Kante ka farq (kg)"
                className="min-h-[42px] w-full rounded-xl border border-slate-200 px-3 text-sm font-bold"
              />
            )}
          </div>

          {/* Step 3: Kitne Paise Mile? */}
          <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
            <div className="text-xs font-extrabold uppercase tracking-wide text-[#146356]">
              3. Kitne Paise Mile?
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">Rate (Rs./kg)</label>
                <CurrencyInput
                  value={curRate}
                  onValueChange={(num) => {
                    setCurPriceMode('rate')
                    setCurRate(num)
                    setCurTotal(Math.round(curPaidKg * num))
                  }}
                  className="min-h-[46px]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Total Raqam Mile
                </label>
                <CurrencyInput
                  value={curTotal}
                  onValueChange={(num) => {
                    setCurPriceMode('total')
                    setCurTotal(num)
                    if (curPaidKg > 0) setCurRate(Math.round(num / curPaidKg))
                  }}
                  className="min-h-[46px]"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={handleAddAnotherItem}
              className="min-h-[42px] w-full rounded-xl border border-dashed border-[#146356] bg-emerald-50/40 text-xs font-extrabold text-[#146356]"
            >
              + Ek Aur Cheez Add Karein
            </button>

            <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 text-center text-xs">
              <div>
                <div className="text-[10px] font-bold text-slate-500">Hamne liya tha</div>
                <div className="tabular-nums font-extrabold text-slate-900">
                  {formatRs(previewTotalCost)}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-bold text-slate-500">Total Mile</div>
                <div className="tabular-nums font-extrabold text-slate-900">
                  {formatRs(previewTotalDeal)}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-bold text-slate-500">
                  {previewMunafa >= 0 ? 'Munafa' : 'Nuqsan'}
                </div>
                <div
                  className={`tabular-nums font-extrabold ${
                    previewMunafa >= 0 ? 'text-emerald-700' : 'text-rose-700'
                  }`}
                >
                  {formatRs(Math.abs(previewMunafa))}
                </div>
              </div>
            </div>
          </div>

          {/* Step 4: Paise Kahan Gaye? */}
          <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
            <div className="text-xs font-extrabold uppercase tracking-wide text-[#146356]">
              4. Paise Kahan Gaye?
            </div>

            <input
              value={dealerName}
              onChange={(e) => setDealerName(e.target.value)}
              placeholder="Kabariye ka naam"
              className="min-h-[44px] w-full rounded-xl border border-slate-200 px-3 text-sm font-bold"
            />

            {openTrips.length > 0 && (
              <div className="space-y-1.5 rounded-xl border border-emerald-300 bg-emerald-50 p-3">
                <label className="block text-xs font-extrabold text-emerald-950">
                  Isi Gujranwala Trip mein Daalein
                </label>
                <select
                  value={linkedTripId}
                  onChange={(e) => setLinkedTripId(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-emerald-200 bg-white px-3 text-xs font-bold"
                >
                  <option value="">Koi Trip Open Nahi / Alag Sale</option>
                  {openTrips.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.city} — {t.dateKey} ({t.whoWent})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="space-y-2.5">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Maal Kharidne / Trip mein Lage (Rs.)
                </label>
                <CurrencyInput value={maalAmt || ''} onValueChange={(num) => setMaalAmt(num)} className="min-h-[46px]" />
                <input
                  value={maalNote}
                  onChange={(e) => setMaalNote(e.target.value)}
                  placeholder="Party ya bill note (optional)"
                  className="mt-1.5 min-h-[38px] w-full rounded-xl border border-slate-200 px-3 text-xs"
                />
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Dukaan / Bank mein Wapis Aaye
                  </label>
                  <CurrencyInput
                    value={shopCashAmt || ''}
                    onValueChange={(num) => setShopCashAmt(num)}
                    className="min-h-[46px]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">Kahan Aaye?</label>
                  <select
                    value={shopCashSrc}
                    onChange={(e) => setShopCashSrc(e.target.value as MoneySource)}
                    className="min-h-[46px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold"
                  >
                    {MONEY_SOURCES.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.shortLabel}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              {shopCashAmt > 0 && shopCashSrc !== 'upar_galla' && shopCashSrc !== 'neeche_daraz' && (
                <input
                  value={shopCashTrx}
                  onChange={(e) => setShopCashTrx(e.target.value)}
                  placeholder="Trx ID (optional)"
                  className="min-h-[40px] w-full rounded-xl border border-slate-200 px-3 text-xs"
                />
              )}
            </div>

            {!linkedTripId && (
              <>
                <button
                  type="button"
                  onClick={() => setShowExtraCosts((v) => !v)}
                  className="flex items-center gap-1 text-[11px] font-bold text-slate-500 hover:text-slate-800"
                >
                  {showExtraCosts ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                  + Kiraya / Bilty mein lagaye? / Extra bheje?
                </button>
                {showExtraCosts && (
                  <div className="grid grid-cols-2 gap-2.5 rounded-xl bg-slate-50 p-3">
                    <div>
                      <label className="mb-1 block text-[10.5px] font-bold text-slate-600">
                        Kiraya / Bilty
                      </label>
                      <CurrencyInput value={biltyExpAmt || ''} onValueChange={(num) => setBiltyExpAmt(num)} className="min-h-[42px]" />
                    </div>
                    <div>
                      <label className="mb-1 block text-[10.5px] font-bold text-slate-600">
                        Extra Bheje (Maal ke liye)
                      </label>
                      <CurrencyInput value={extraSentAmt || ''} onValueChange={(num) => setExtraSentAmt(num)} className="min-h-[42px]" />
                      <select
                        value={extraSentSrc}
                        onChange={(e) => setExtraSentSrc(e.target.value as MoneySource)}
                        className="mt-1 min-h-[36px] w-full rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-bold"
                      >
                        {MONEY_SOURCES.map((m) => (
                          <option key={m.id} value={m.id}>{m.shortLabel}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}
              </>
            )}

            {dealerBaqi > 0 && (
              <div className="flex items-center justify-between rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs font-extrabold text-amber-950">
                <span>Abhi Kabariye ke Paas Baqi</span>
                <span className="tabular-nums text-sm">{formatRs(dealerBaqi)}</span>
              </div>
            )}
          </div>

          <button
            type="submit"
            className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-[#146356] text-sm font-extrabold text-white shadow-md active:scale-[0.98]"
          >
            <Check className="h-5 w-5" />
            Sale Save Karein
          </button>
        </form>
      )}

      {/* ================= TAB 3: HISAB (STACKED MOBILE CARDS — ZERO TABLES!) ================= */}
      {tab === 'hisab' && (
        <div className="space-y-3">
          {/* Simple Filter Pills */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex gap-1.5">
              {(
                [
                  { id: 'becha', label: 'Becha' },
                  { id: 'kharida', label: 'Kharida' },
                  { id: 'kata', label: 'Kata (Waste)' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setHisabFilter(f.id)}
                  className={`min-h-[38px] rounded-full px-4 text-xs font-extrabold ${
                    hisabFilter === f.id
                      ? 'bg-slate-900 text-white'
                      : 'border border-slate-200 bg-white text-slate-700'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <div className="flex gap-1">
              {(
                [
                  { id: 'aaj', label: 'Aaj' },
                  { id: '7din', label: '7 Din' },
                  { id: 'mahina', label: 'Mahina' },
                  { id: 'custom', label: 'Custom' },
                ] as const
              ).map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => setDatePreset(d.id)}
                  className={`min-h-[34px] rounded-lg px-2.5 text-[11px] font-bold ${
                    datePreset === d.id
                      ? 'bg-[#146356] text-white'
                      : 'border border-slate-200 bg-white text-slate-600'
                  }`}
                >
                  {d.label}
                </button>
              ))}
            </div>
          </div>

          {datePreset === 'custom' && (
            <div className="flex gap-2 rounded-2xl border border-slate-200 bg-white p-2.5 text-xs">
              <input type="date" value={customFrom} onChange={(e) => setCustomFrom(e.target.value)} className="h-9 flex-1 rounded-lg border border-slate-200 px-2 font-bold" />
              <input type="date" value={customTo} onChange={(e) => setCustomTo(e.target.value)} className="h-9 flex-1 rounded-lg border border-slate-200 px-2 font-bold" />
            </div>
          )}

          {/* 2 Tiny Matching Summary Boxes */}
          {hisabFilter === 'becha' && (
            <div className="space-y-2">
              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-2xl border border-slate-200 bg-white p-3.5">
                  <div className="text-[10.5px] font-bold uppercase text-slate-500">Total Mile</div>
                  <div className="tabular-nums text-lg font-extrabold text-slate-900">
                    {formatRs(totalSoldMile)}
                  </div>
                </div>
                <div
                  className={`rounded-2xl border p-3.5 ${
                    totalSoldMunafa >= 0
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-950'
                      : 'border-rose-200 bg-rose-50 text-rose-950'
                  }`}
                >
                  <div className="text-[10.5px] font-bold uppercase">
                    {totalSoldMunafa >= 0 ? 'Total Munafa' : 'Total Nuqsan'}
                  </div>
                  <div className="tabular-nums text-lg font-extrabold">
                    {formatRs(Math.abs(totalSoldMunafa))}
                  </div>
                </div>
              </div>
              {totalSoldBaqi > 0 && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-extrabold text-amber-900">
                  Kabariye ke Paas Baqi: {formatRs(totalSoldBaqi)}
                </div>
              )}
            </div>
          )}
          {hisabFilter === 'kharida' && (
            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-2xl border border-slate-200 bg-white p-3.5">
                <div className="text-[10.5px] font-bold uppercase text-slate-500">Kul Wazan Kharida</div>
                <div className="tabular-nums text-lg font-extrabold text-slate-900">{totalBuyKg.toFixed(2)} kg</div>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-3.5">
                <div className="text-[10.5px] font-bold uppercase text-slate-500">Total Diye (Rs.)</div>
                <div className="tabular-nums text-lg font-extrabold text-slate-900">{formatRs(totalBuyRs)}</div>
              </div>
            </div>
          )}
          {hisabFilter === 'kata' && (
            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-2xl border border-rose-200 bg-rose-50 p-3.5">
                <div className="text-[10.5px] font-bold uppercase text-rose-800">Total Ganda Kata</div>
                <div className="tabular-nums text-lg font-extrabold text-rose-950">{totalKataKg.toFixed(2)} kg</div>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-3.5">
                <div className="text-[10.5px] font-bold uppercase text-slate-500">Entries</div>
                <div className="tabular-nums text-lg font-extrabold text-slate-900">{kataLogs.length}</div>
              </div>
            </div>
          )}

          {/* Stacked Mobile Cards */}
          <div className="space-y-2.5">
            {hisabFilter === 'becha' &&
              (filteredSales.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-xs text-slate-500">
                  Is tareekh mein koi sale nahi hui.
                </div>
              ) : (
                filteredSales.map((s) => (
                  <div key={s.id} className="space-y-2 rounded-2xl border border-slate-200 bg-white p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-extrabold text-slate-900">
                          {s.lines.map((l) => l.categoryName).join(', ')}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {s.dealerName} • {s.dateKey}
                        </div>
                      </div>
                      <div className="tabular-nums text-base font-extrabold text-slate-900">
                        {formatRs(s.totalDealAmount)}
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs font-semibold text-slate-600">
                      <span>Diya: {s.totalGrossKg} kg</span>
                      <span>Kata: {s.totalKaatKg} kg</span>
                      <span>
                        Paise Wale: {Number((s.totalGrossKg - s.totalKaatKg - s.totalVarianceKg).toFixed(2))} kg
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2 text-xs">
                      <span className={`font-extrabold ${s.netProfit >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                        {s.netProfit >= 0 ? `Munafa: ${formatRs(s.netProfit)}` : `Nuqsan: ${formatRs(Math.abs(s.netProfit))}`}
                      </span>
                      {s.maalPurchaseAmount > 0 && (
                        <span className="rounded-full bg-sky-50 px-2.5 py-0.5 text-[11px] font-bold text-sky-800">
                          {s.linkedTripId ? 'Trip mein laga' : 'Maal mein laga'}: {formatRs(s.maalPurchaseAmount)}
                        </span>
                      )}
                    </div>
                    {s.dealerDueAmount > 0 && (
                      <div className="flex items-center justify-between rounded-xl bg-amber-50 px-3 py-2">
                        <span className="text-xs font-extrabold text-amber-950">
                          Kabariye ke Paas Baqi: {formatRs(s.dealerDueAmount)}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setSettleTarget(s)
                            setSettleAmt(s.dealerDueAmount)
                          }}
                          className="flex min-h-[36px] items-center gap-1 rounded-lg bg-amber-600 px-3 text-[11px] font-extrabold text-white"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" /> Baqi Vasool Karein
                        </button>
                      </div>
                    )}
                  </div>
                ))
              ))}

            {hisabFilter === 'kharida' &&
              (filteredIntakes.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-xs text-slate-500">
                  Is tareekh mein koi scrap kharida nahi gaya.
                </div>
              ) : (
                filteredIntakes.map((rec) => (
                  <div key={rec.id} className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white p-4 text-xs">
                    <div>
                      <div className="text-sm font-extrabold text-slate-900">
                        {rec.lines.map((l) => l.categoryName).join(', ')}
                      </div>
                      <div className="mt-0.5 text-slate-500">
                        {rec.dateKey} • {rec.totalWeightKg} kg •{' '}
                        {rec.kind === 'exchange'
                          ? `Bill #${rec.invoiceNumber || ''}`
                          : `Cash (${MONEY_SOURCE_LABEL[rec.source || 'upar_galla']})`}
                      </div>
                    </div>
                    <div className="tabular-nums text-sm font-extrabold text-slate-900">
                      {formatRs(rec.totalAmount)}
                    </div>
                  </div>
                ))
              ))}

            {hisabFilter === 'kata' &&
              (kataLogs.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-xs text-slate-500">
                  Koi Ganda Kata darj nahi hai.
                </div>
              ) : (
                kataLogs.map((k) => (
                  <div key={k.id} className="flex items-center justify-between gap-2 rounded-2xl border border-rose-200 bg-white p-4 text-xs">
                    <div>
                      <div className="text-sm font-extrabold text-slate-900">
                        {k.categoryName} • {k.dateKey}
                      </div>
                      <div className="mt-0.5 text-slate-500">
                        {k.dealerName}
                        {k.reason ? ` • ${k.reason}` : ''}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="tabular-nums font-extrabold text-rose-700">
                        Ganda Kata: {k.kaatKg} kg
                      </div>
                      {k.varianceKg > 0 && (
                        <div className="text-[10.5px] font-semibold text-slate-500">
                          Kante ka farq: {k.varianceKg} kg
                        </div>
                      )}
                    </div>
                  </div>
                ))
              ))}
          </div>
        </div>
      )}

      {/* + Scrap Kharida 1-Screen Modal */}
      {buyOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/55 sm:items-center sm:p-4"
          onClick={() => setBuyOpen(false)}
        >
          <form
            onSubmit={handleSaveBuy}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md space-y-3 rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-slate-900">+ Scrap Kharida</h3>
              <button type="button" onClick={() => setBuyOpen(false)}>
                <X className="h-5 w-5 text-slate-400" />
              </button>
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600">Cheez Chunein</label>
              <select
                value={buyCatId}
                onChange={(e) => {
                  const id = e.target.value
                  setBuyCatId(id)
                  const c = categories.find((x) => x.id === id)
                  if (c) {
                    const rt = getEffectiveRate(c)
                    setBuyRate(rt)
                    setBuyTotal(Math.round((Number(buyWeight) || 0) * rt))
                  }
                }}
                className="min-h-[46px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-bold"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} (Rs. {getEffectiveRate(c).toLocaleString('en-PK')}/kg)
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600">Wazan (kg)</label>
              <input
                type="number"
                step="0.01"
                required
                inputMode="decimal"
                placeholder="0"
                value={buyWeight}
                onChange={(e) => {
                  setBuyWeight(e.target.value)
                  setBuyTotal(Math.round((Number(e.target.value) || 0) * buyRate))
                }}
                className="tabular-nums min-h-[46px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-base font-extrabold"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">Rate (/kg)</label>
                <CurrencyInput
                  value={buyRate}
                  onValueChange={(num) => {
                    setBuyRate(num)
                    setBuyTotal(Math.round((Number(buyWeight) || 0) * num))
                  }}
                  className="min-h-[46px]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">Ya Total Rs.</label>
                <CurrencyInput
                  value={buyTotal || ''}
                  onValueChange={(num) => {
                    setBuyTotal(num)
                    const w = Number(buyWeight) || 0
                    if (w > 0) setBuyRate(Math.round(num / w))
                  }}
                  className="min-h-[46px]"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600">
                Paise kahan se diye?
              </label>
              <select
                value={buySource}
                onChange={(e) => setBuySource(e.target.value as MoneySource)}
                className="min-h-[46px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold"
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
            <button
              type="submit"
              className="min-h-[48px] w-full rounded-2xl bg-[#146356] text-sm font-extrabold text-white"
            >
              Save Karein
            </button>
          </form>
        </div>
      )}

      {/* Settle Baqi Modal */}
      {settleTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4"
          onClick={() => setSettleTarget(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xs space-y-3 rounded-3xl bg-white p-5 shadow-2xl"
          >
            <h3 className="text-sm font-extrabold">
              Baqi Vasool — {settleTarget.dealerName}
            </h3>
            <CurrencyInput value={settleAmt} onValueChange={(num) => setSettleAmt(num)} className="min-h-[46px]" />
            <select
              value={settleSrc}
              onChange={(e) => setSettleSrc(e.target.value as MoneySource)}
              className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-bold"
            >
              {MONEY_SOURCES.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
            <input
              placeholder="Trx ID (optional)"
              value={settleTrx}
              onChange={(e) => setSettleTrx(e.target.value)}
              className="min-h-[40px] w-full rounded-xl border border-slate-200 px-3 text-xs"
            />
            <button
              type="button"
              onClick={() => {
                if (settleAmt <= 0) return
                onSettleDealerSale(settleTarget.id, settleAmt, settleSrc, settleTrx.trim() || undefined)
                setSettleTarget(null)
              }}
              className="min-h-[44px] w-full rounded-xl bg-emerald-600 text-xs font-extrabold text-white"
            >
              Vasool Save Karein
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

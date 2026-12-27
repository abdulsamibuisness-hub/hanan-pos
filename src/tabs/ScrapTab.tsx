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
  onDeleteDealerSale?: (saleId: string) => void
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
  onDeleteDealerSale,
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

  // Tab 2: Becho — Multi-row left-to-right sheet (all metals + per-metal kata together)
  type BechoRowDraft = {
    rowId: string
    categoryId: string
    grossKg: string
    kataKg: string
    varianceKg: string
    ratePerKg: number
    totalAmount: number
    priceMode: 'rate' | 'total'
    kataNote: string
    isExtra?: boolean
  }
  type PayoutMode = 'trip' | 'shop' | 'baqi'

  const [dealerName, setDealerName] = useState('Gujranwala Kabariya')
  const [showAllRows, setShowAllRows] = useState(true)
  const [showVariance, setShowVariance] = useState(false)
  const [bechoRows, setBechoRows] = useState<BechoRowDraft[]>([])

  const defaultOpenTrip = useMemo(
    () =>
      openTrips.find((t) => t.id === initialLinkTripId) ||
      openTrips.find((t) => t.city === 'Gujranwala ka Maal') ||
      null,
    [openTrips, initialLinkTripId],
  )
  const [payoutMode, setPayoutMode] = useState<PayoutMode>(defaultOpenTrip ? 'trip' : 'baqi')
  const [linkedTripId, setLinkedTripId] = useState<string>(defaultOpenTrip?.id || '')
  const [shopCashSrc, setShopCashSrc] = useState<MoneySource>('upar_galla')
  const [shopCashTrx, setShopCashTrx] = useState('')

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

  const inventoryById = useMemo(() => {
    const m = new Map<string, (typeof inventory)[number]>()
    for (const r of inventory) m.set(r.category.id, r)
    return m
  }, [inventory])

  const buildFreshBechoRows = () =>
    categories.map((c) => {
      const rate = draftRates[c.id] !== undefined ? draftRates[c.id] : c.currentRatePerKg
      return {
        rowId: `base_${c.id}`,
        categoryId: c.id,
        grossKg: '',
        kataKg: '',
        varianceKg: '',
        ratePerKg: rate,
        totalAmount: 0,
        priceMode: 'rate' as const,
        kataNote: '',
        isExtra: false,
      }
    })

  // Initialize Becho multi-row sheet when categories change or first opened
  useEffect(() => {
    setBechoRows((prev) => {
      if (prev.length === 0) return buildFreshBechoRows()
      const existingBaseIds = new Set(prev.filter((r) => !r.isExtra).map((r) => r.categoryId))
      const missing = categories
        .filter((c) => !existingBaseIds.has(c.id))
        .map((c) => ({
          rowId: `base_${c.id}`,
          categoryId: c.id,
          grossKg: '',
          kataKg: '',
          varianceKg: '',
          ratePerKg: draftRates[c.id] !== undefined ? draftRates[c.id] : c.currentRatePerKg,
          totalAmount: 0,
          priceMode: 'rate' as const,
          kataNote: '',
          isExtra: false,
        }))
      const rateMap = new Map(categories.map((c) => [c.id, c.currentRatePerKg]))
      const updatedExisting = prev.map((row) => {
        if ((Number(row.grossKg) || 0) > 0) return row
        const latestRate = draftRates[row.categoryId] ?? rateMap.get(row.categoryId)
        if (latestRate === undefined || latestRate === row.ratePerKg) return row
        return { ...row, ratePerKg: latestRate }
      })
      return missing.length > 0 ? [...updatedExisting, ...missing] : updatedExisting
    })
  }, [categories]) // eslint-disable-line react-hooks/exhaustive-deps

  // Auto-link trip if opened from Maal Trips
  useEffect(() => {
    if (initialLinkTripId) {
      setLinkedTripId(initialLinkTripId)
      setPayoutMode('trip')
      setTab('becho')
    }
  }, [initialLinkTripId])

  // Keep payoutMode valid if openTrips changes
  useEffect(() => {
    if (payoutMode === 'trip' && openTrips.length === 0) {
      setPayoutMode('baqi')
      setLinkedTripId('')
    } else if (payoutMode === 'trip' && !linkedTripId && openTrips.length > 0) {
      setLinkedTripId((defaultOpenTrip || openTrips[0]).id)
    }
  }, [openTrips, payoutMode, linkedTripId, defaultOpenTrip])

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
    setBechoRows((prev) =>
      prev.map((row) => {
        if ((Number(row.grossKg) || 0) > 0) return row
        const updated = next.find((c) => c.id === row.categoryId)
        return updated ? { ...row, ratePerKg: updated.currentRatePerKg } : row
      }),
    )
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

  // Multi-row Becho row update helpers
  const updateBechoRow = (rowId: string, patch: Partial<BechoRowDraft>) => {
    setBechoRows((prev) =>
      prev.map((row) => {
        if (row.rowId !== rowId) return row
        const next: BechoRowDraft = { ...row, ...patch }
        const gross = Math.max(0, Number(next.grossKg) || 0)
        const kata = Math.max(0, Number(next.kataKg) || 0)
        const variance = showVariance ? Math.max(0, Number(next.varianceKg) || 0) : 0
        const paidKg = Math.max(0, Number((gross - kata - variance).toFixed(3)))
        if (next.priceMode === 'rate') {
          next.totalAmount = gross > 0 ? Math.round(paidKg * Math.max(0, next.ratePerKg || 0)) : 0
        } else if (patch.grossKg !== undefined || patch.kataKg !== undefined || patch.varianceKg !== undefined) {
          if (paidKg > 0 && next.totalAmount > 0) {
            next.ratePerKg = Math.round(next.totalAmount / paidKg)
          }
        }
        return next
      }),
    )
  }

  const handleAddExtraBechoRow = () => {
    const firstCat = categories[0]
    if (!firstCat) return
    setBechoRows((prev) => [
      ...prev,
      {
        rowId: generateId('brow'),
        categoryId: firstCat.id,
        grossKg: '',
        kataKg: '',
        varianceKg: '',
        ratePerKg: getEffectiveRate(firstCat),
        totalAmount: 0,
        priceMode: 'rate',
        kataNote: '',
        isExtra: true,
      },
    ])
  }

  const handleFillStockWeights = () => {
    setBechoRows((prev) =>
      prev.map((row) => {
        if (row.isExtra) return row
        const inv = inventoryById.get(row.categoryId)
        if (!inv || inv.currentWeightKg <= 0) return row
        const kata = Math.max(0, Number(row.kataKg) || 0)
        const variance = showVariance ? Math.max(0, Number(row.varianceKg) || 0) : 0
        const paidKg = Math.max(0, Number((inv.currentWeightKg - kata - variance).toFixed(3)))
        const rate = row.ratePerKg > 0 ? row.ratePerKg : getEffectiveRate(inv.category)
        return {
          ...row,
          grossKg: String(inv.currentWeightKg),
          ratePerKg: rate,
          priceMode: 'rate',
          totalAmount: Math.round(paidKg * rate),
        }
      }),
    )
    onToast('Stock ke wazan bhar diye gaye!', 'info')
  }

  const visibleBechoRows = useMemo(() => {
    if (showAllRows) return bechoRows
    return bechoRows.filter((row) => {
      if (row.isExtra) return true
      if ((Number(row.grossKg) || 0) > 0) return true
      const inv = inventoryById.get(row.categoryId)
      return (inv?.currentWeightKg || 0) > 0
    })
  }, [bechoRows, showAllRows, inventoryById])

  const computedBecho = useMemo(() => {
    let totalGrossKg = 0
    let totalKataKg = 0
    let totalVarianceKg = 0
    let totalPaidKg = 0
    let totalDealAmount = 0
    let totalCostBasis = 0
    const activeLines: ScrapDealerSaleLine[] = []

    for (const row of bechoRows) {
      const inv = inventoryById.get(row.categoryId)
      if (!inv) continue
      const gross = Math.max(0, Number(row.grossKg) || 0)
      if (gross <= 0) continue
      const kata = Math.max(0, Number(row.kataKg) || 0)
      const variance = showVariance ? Math.max(0, Number(row.varianceKg) || 0) : 0
      const paidKg = Math.max(0, Number((gross - kata - variance).toFixed(3)))
      const dealAmount =
        row.priceMode === 'total'
          ? Math.round(Math.max(0, row.totalAmount || 0))
          : Math.round(paidKg * Math.max(0, row.ratePerKg || 0))
      const costBasis = Math.round(gross * inv.avgCostPerKg)

      totalGrossKg += gross
      totalKataKg += kata
      totalVarianceKg += variance
      totalPaidKg += paidKg
      totalDealAmount += dealAmount
      totalCostBasis += costBasis

      activeLines.push({
        id: generateId('sdl'),
        categoryId: inv.category.id,
        categoryName: inv.category.name,
        grossDispatchedKg: gross,
        kaatWeightKg: kata,
        kaatReason: row.kataNote.trim() || undefined,
        scaleVarianceKg: variance,
        netPaidWeightKg: paidKg,
        ratePerKg: paidKg > 0 ? Math.round(dealAmount / paidKg) : row.ratePerKg,
        dealAmount,
        costBasis,
      })
    }

    return {
      activeLines,
      totalGrossKg: Number(totalGrossKg.toFixed(3)),
      totalKataKg: Number(totalKataKg.toFixed(3)),
      totalVarianceKg: Number(totalVarianceKg.toFixed(3)),
      totalPaidKg: Number(totalPaidKg.toFixed(3)),
      totalDealAmount,
      totalCostBasis,
      munafa: totalDealAmount - totalCostBasis,
    }
  }, [bechoRows, inventoryById, showVariance])

  const handleSaveSale = (e: React.FormEvent) => {
    e.preventDefault()
    if (computedBecho.activeLines.length === 0) {
      onToast('Kam az kam ek cheez ka Diya (kg) wazan likhein.', 'error')
      return
    }
    const {
      activeLines,
      totalGrossKg,
      totalKaatKg,
      totalVarianceKg,
      totalDealAmount,
      totalCostBasis,
    } = {
      activeLines: computedBecho.activeLines,
      totalGrossKg: computedBecho.totalGrossKg,
      totalKaatKg: computedBecho.totalKataKg,
      totalVarianceKg: computedBecho.totalVarianceKg,
      totalDealAmount: computedBecho.totalDealAmount,
      totalCostBasis: computedBecho.totalCostBasis,
    }

    const useTrip = payoutMode === 'trip' && Boolean(linkedTripId)
    const useShop = payoutMode === 'shop'

    const sale: ScrapDealerSale = {
      id: generateId('ssl'),
      dateKey: todayKey,
      dealerName: dealerName.trim() || 'Gujranwala Kabariya',
      lines: activeLines,
      totalGrossKg,
      totalKaatKg,
      totalVarianceKg,
      totalDealAmount,
      totalCostBasis,
      netProfit: totalDealAmount - totalCostBasis,
      linkedTripId: useTrip ? linkedTripId : null,
      maalPurchaseAmount: useTrip ? totalDealAmount : 0,
      tripExpenseAmount: 0,
      cashReceivedAmount: useShop ? totalDealAmount : 0,
      cashReceivedSource: useShop ? shopCashSrc : undefined,
      cashReceivedTrxId:
        useShop && shopCashTrx.trim() && shopCashSrc !== 'upar_galla' && shopCashSrc !== 'neeche_daraz'
          ? shopCashTrx.trim()
          : undefined,
      dealerDueAmount: !useTrip && !useShop ? totalDealAmount : 0,
      extraPaidAmount: 0,
      settlementLines: [],
      handledBy: actorName || 'Owner',
      createdAt: Date.now(),
    }
    onAddDealerSale(sale)
    setBechoRows(buildFreshBechoRows())
    setShopCashTrx('')
    onClearInitialLinkTrip?.()
    setTab('hisab')
    setHisabFilter('becha')
    onToast(
      `Sale save ho gayi! ${activeLines.length} cheezein • Kul Bika: ${formatRs(totalDealAmount)}`,
      'success',
    )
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
                  {r.outGrossKg > r.inWeightKg && (
                    <div className="rounded-xl border border-amber-300 bg-amber-50 px-2.5 py-2 text-[11px] font-bold text-amber-950">
                      Aaya: <strong>{r.inWeightKg} kg</strong> • Becha: <strong>{r.outGrossKg} kg</strong> — purani test sale zyada hai.{' '}
                      <button
                        type="button"
                        onClick={() => {
                          setHisabFilter('becha')
                          setTab('hisab')
                        }}
                        className="underline"
                      >
                        Hisab → Becha dekhein
                      </button>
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

      {/* ================= TAB 2: BECHO (MULTI-ROW LEFT-TO-RIGHT SHEET) ================= */}
      {tab === 'becho' && (
        <form onSubmit={handleSaveSale} className="space-y-4">
          {/* Top Bar: Dealer Name + Quick Controls */}
          <div className="flex flex-wrap items-end justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs">
            <div className="min-w-[200px] flex-1">
              <label className="mb-1 block text-[11px] font-bold text-slate-600">
                Kabariye ka Naam
              </label>
              <input
                value={dealerName}
                onChange={(e) => setDealerName(e.target.value)}
                placeholder="Gujranwala Kabariya"
                className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-bold focus:border-[#146356] focus:bg-white focus:outline-none"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowAllRows((v) => !v)}
                className={`min-h-[42px] rounded-xl border px-3 text-xs font-bold transition ${
                  showAllRows
                    ? 'border-slate-200 bg-slate-50 text-slate-700'
                    : 'border-[#146356] bg-emerald-50 text-[#146356]'
                }`}
              >
                {showAllRows ? 'Sirf Stock Wale Dikhao' : `Sab Qismein (${bechoRows.length})`}
              </button>
              <button
                type="button"
                onClick={handleFillStockWeights}
                className="min-h-[42px] rounded-xl border border-emerald-200 bg-emerald-50 px-3 text-xs font-extrabold text-[#146356] hover:bg-emerald-100"
              >
                Stock se Bhar Dein
              </button>
              <button
                type="button"
                onClick={() => setShowVariance((v) => !v)}
                className={`flex min-h-[42px] items-center gap-1 rounded-xl border px-3 text-xs font-bold transition ${
                  showVariance
                    ? 'border-amber-400 bg-amber-50 text-amber-900'
                    : 'border-slate-200 bg-white text-slate-600'
                }`}
              >
                {showVariance ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                Kante ka Farq?
              </button>
            </div>
          </div>

          {/* Left-to-Right Multi-Row Entry Sheet */}
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
            <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/70 px-3.5 py-2">
              <span className="text-[11px] font-extrabold text-[#146356]">
                Saari Cheezein Ek Sath Likhein (Har cheez ki apni Kata alag)
              </span>
              <span className="text-[10.5px] font-semibold text-slate-500">
                ← Left / Right scroll (phone) →
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[10.5px] font-extrabold uppercase tracking-wide text-slate-600">
                    <th className="sticky left-0 z-10 min-w-[148px] bg-slate-50 px-3 py-2.5 shadow-[1px_0_0_#e2e8f0]">
                      Cheez
                    </th>
                    <th className="w-[100px] px-2 py-2.5">Diya (kg)</th>
                    <th className="w-[100px] px-2 py-2.5 text-rose-700">Ganda Kata (kg)</th>
                    {showVariance && (
                      <th className="w-[90px] px-2 py-2.5 text-amber-700">Kanta (kg)</th>
                    )}
                    <th className="w-[90px] px-2 py-2.5 text-right text-emerald-800">Paise Wale</th>
                    <th className="w-[125px] px-2 py-2.5">Rate (/kg)</th>
                    <th className="w-[145px] px-2 py-2.5">Total (Rs.)</th>
                    <th className="min-w-[130px] px-2 py-2.5">Kata Wajah</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {visibleBechoRows.length === 0 ? (
                    <tr>
                      <td colSpan={showVariance ? 8 : 7} className="px-4 py-8 text-center text-xs text-slate-500">
                        Koi stock wala item nahi. &quot;Sab Qismein&quot; daba kar saari qismein dekhein.
                      </td>
                    </tr>
                  ) : (
                    visibleBechoRows.map((row) => {
                      const inv = inventoryById.get(row.categoryId)
                      if (!inv) return null
                      const gross = Math.max(0, Number(row.grossKg) || 0)
                      const kata = Math.max(0, Number(row.kataKg) || 0)
                      const variance = showVariance ? Math.max(0, Number(row.varianceKg) || 0) : 0
                      const paidKg = Math.max(0, Number((gross - kata - variance).toFixed(3)))
                      const dealAmt =
                        row.priceMode === 'total'
                          ? Math.round(Math.max(0, row.totalAmount || 0))
                          : Math.round(paidKg * Math.max(0, row.ratePerKg || 0))
                      const hasEntry = gross > 0

                      return (
                        <tr
                          key={row.rowId}
                          className={`transition ${hasEntry ? 'bg-emerald-50/40' : 'bg-white hover:bg-slate-50/60'}`}
                        >
                          {/* Sticky Cheez Column */}
                          <td
                            className={`sticky left-0 z-10 px-3 py-2 shadow-[1px_0_0_#e2e8f0] ${
                              hasEntry ? 'bg-emerald-50' : 'bg-white'
                            }`}
                          >
                            {row.isExtra ? (
                              <div className="flex items-center gap-1">
                                <select
                                  value={row.categoryId}
                                  onChange={(e) => {
                                    const cid = e.target.value
                                    const nextInv = inventoryById.get(cid)
                                    updateBechoRow(row.rowId, {
                                      categoryId: cid,
                                      ratePerKg: nextInv ? getEffectiveRate(nextInv.category) : row.ratePerKg,
                                      priceMode: 'rate',
                                    })
                                  }}
                                  className="h-9 min-w-[100px] flex-1 rounded-lg border border-slate-200 bg-white px-1.5 text-xs font-bold"
                                >
                                  {categories.map((c) => (
                                    <option key={c.id} value={c.id}>{c.name}</option>
                                  ))}
                                </select>
                                <button
                                  type="button"
                                  aria-label="Remove row"
                                  onClick={() => setBechoRows((prev) => prev.filter((r) => r.rowId !== row.rowId))}
                                  className="rounded-lg p-1 text-rose-500 hover:bg-rose-50"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            ) : (
                              <div>
                                <div className="text-xs font-extrabold text-slate-900">
                                  {inv.category.name}
                                </div>
                                <div className="mt-0.5 flex items-center gap-1.5">
                                  <span className="text-[10px] font-semibold text-slate-500">
                                    Paas: {inv.currentWeightKg} kg
                                  </span>
                                  {inv.currentWeightKg > 0 && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        updateBechoRow(row.rowId, {
                                          grossKg: String(inv.currentWeightKg),
                                          priceMode: 'rate',
                                        })
                                      }
                                      className="rounded bg-emerald-100 px-1.5 py-0.5 text-[9.5px] font-extrabold text-[#146356] hover:bg-emerald-200"
                                    >
                                      All
                                    </button>
                                  )}
                                </div>
                              </div>
                            )}
                          </td>

                          {/* Diya (kg) */}
                          <td className="px-2 py-2">
                            <input
                              type="number"
                              step="0.01"
                              inputMode="decimal"
                              placeholder="0"
                              value={row.grossKg}
                              onChange={(e) => updateBechoRow(row.rowId, { grossKg: e.target.value })}
                              aria-label={`${inv.category.name} Diya kg`}
                              className="tabular-nums h-10 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm font-extrabold text-slate-900 focus:border-[#146356] focus:outline-none"
                            />
                          </td>

                          {/* Ganda Kata (kg) */}
                          <td className="px-2 py-2">
                            <input
                              type="number"
                              step="0.01"
                              inputMode="decimal"
                              placeholder="0"
                              value={row.kataKg}
                              onChange={(e) => updateBechoRow(row.rowId, { kataKg: e.target.value })}
                              aria-label={`${inv.category.name} Kata kg`}
                              className={`tabular-nums h-10 w-full rounded-lg border px-2.5 text-sm font-extrabold focus:outline-none ${
                                kata > 0
                                  ? 'border-rose-300 bg-rose-50 text-rose-800 focus:border-rose-500'
                                  : 'border-slate-200 bg-white text-slate-800 focus:border-rose-400'
                              }`}
                            />
                          </td>

                          {/* Optional Kanta (kg) */}
                          {showVariance && (
                            <td className="px-2 py-2">
                              <input
                                type="number"
                                step="0.01"
                                inputMode="decimal"
                                placeholder="0"
                                value={row.varianceKg}
                                onChange={(e) => updateBechoRow(row.rowId, { varianceKg: e.target.value })}
                                aria-label={`${inv.category.name} Kanta kg`}
                                className="tabular-nums h-10 w-full rounded-lg border border-amber-200 bg-white px-2 text-sm font-bold text-amber-900 focus:border-amber-500 focus:outline-none"
                              />
                            </td>
                          )}

                          {/* Paise Wale (auto) */}
                          <td className="px-2 py-2 text-right">
                            <span
                              className={`tabular-nums inline-block rounded-lg px-2 py-1 text-xs font-extrabold ${
                                hasEntry ? 'bg-emerald-100 text-emerald-900' : 'text-slate-400'
                              }`}
                            >
                              {hasEntry ? `${paidKg} kg` : '—'}
                            </span>
                          </td>

                          {/* Rate (/kg) */}
                          <td className="px-2 py-2">
                            <CurrencyInput
                              ariaLabel={`${inv.category.name} Rate`}
                              value={row.ratePerKg || ''}
                              onValueChange={(num) =>
                                updateBechoRow(row.rowId, { ratePerKg: num, priceMode: 'rate' })
                              }
                              className="h-10"
                              inputClassName="text-xs px-2"
                            />
                          </td>

                          {/* Total (Rs.) */}
                          <td className="px-2 py-2">
                            <CurrencyInput
                              ariaLabel={`${inv.category.name} Total Rs`}
                              value={dealAmt || ''}
                              onValueChange={(num) => {
                                const nextRate = paidKg > 0 ? Math.round(num / paidKg) : row.ratePerKg
                                updateBechoRow(row.rowId, {
                                  totalAmount: num,
                                  ratePerKg: nextRate,
                                  priceMode: 'total',
                                })
                              }}
                              className="h-10"
                              inputClassName={`text-xs px-2 ${hasEntry ? 'text-[#146356]' : ''}`}
                            />
                          </td>

                          {/* Optional Kata Wajah */}
                          <td className="px-2 py-2">
                            <input
                              value={row.kataNote}
                              onChange={(e) => updateBechoRow(row.rowId, { kataNote: e.target.value })}
                              placeholder="handle / plastic"
                              className="h-10 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-700 focus:border-[#146356] focus:outline-none"
                            />
                          </td>
                        </tr>
                      )
                    })
                  )}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-slate-200 bg-slate-50 text-xs font-extrabold text-slate-900">
                    <td className="sticky left-0 z-10 bg-slate-50 px-3 py-3 shadow-[1px_0_0_#e2e8f0]">
                      Kul ({computedBecho.activeLines.length} cheezein)
                    </td>
                    <td className="tabular-nums px-2 py-3">{computedBecho.totalGrossKg} kg</td>
                    <td className="tabular-nums px-2 py-3 text-rose-700">
                      {computedBecho.totalKataKg} kg
                    </td>
                    {showVariance && (
                      <td className="tabular-nums px-2 py-3 text-amber-800">
                        {computedBecho.totalVarianceKg} kg
                      </td>
                    )}
                    <td className="tabular-nums px-2 py-3 text-right text-emerald-800">
                      {computedBecho.totalPaidKg} kg
                    </td>
                    <td className="px-2 py-3 text-[10.5px] font-semibold text-slate-400">
                      Total Bika →
                    </td>
                    <td className="tabular-nums px-2 py-3 text-sm text-[#146356]">
                      {formatRs(computedBecho.totalDealAmount)}
                    </td>
                    <td className="px-2 py-3" />
                  </tr>
                </tfoot>
              </table>
            </div>

            <div className="border-t border-slate-100 bg-white px-3.5 py-2.5">
              <button
                type="button"
                onClick={handleAddExtraBechoRow}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-dashed border-[#146356] bg-emerald-50/50 px-3.5 text-xs font-extrabold text-[#146356] hover:bg-emerald-50"
              >
                <Plus className="h-3.5 w-3.5" />
                Aur Line Add Karein
              </button>
            </div>
          </div>

          {/* Simple End Summary: ONLY Total Sold + Clean Destination (Maal/Return sirf Trips mein!) */}
          <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <div className="rounded-xl bg-[#146356] p-3 text-white">
                <div className="text-[10px] font-bold uppercase text-emerald-100">
                  Kul Kitne ka Bika
                </div>
                <div className="tabular-nums mt-0.5 text-lg font-extrabold">
                  {formatRs(computedBecho.totalDealAmount)}
                </div>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <div className="text-[10px] font-bold uppercase text-slate-500">
                  Diya / Paise Wale
                </div>
                <div className="tabular-nums mt-0.5 text-sm font-extrabold text-slate-900">
                  {computedBecho.totalGrossKg} / {computedBecho.totalPaidKg} kg
                </div>
              </div>
              <div className="rounded-xl bg-rose-50/70 p-3">
                <div className="text-[10px] font-bold uppercase text-rose-700">
                  Total Ganda Kata
                </div>
                <div className="tabular-nums mt-0.5 text-sm font-extrabold text-rose-800">
                  {computedBecho.totalKataKg} kg
                </div>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <div className="text-[10px] font-bold uppercase text-slate-500">
                  {computedBecho.munafa >= 0 ? 'Munafa' : 'Nuqsan'}
                </div>
                <div
                  className={`tabular-nums mt-0.5 text-sm font-extrabold ${
                    computedBecho.munafa >= 0 ? 'text-emerald-700' : 'text-rose-700'
                  }`}
                >
                  {formatRs(Math.abs(computedBecho.munafa))}
                </div>
                <div className="text-[9.5px] font-semibold text-slate-400">
                  Hamne liya: {formatRs(computedBecho.totalCostBasis)}
                </div>
              </div>
            </div>

            {/* Clean Single Choice — Maal kharidna/wapis sirf Maal Trips mein! */}
            <div className="space-y-2.5 border-t border-slate-100 pt-3">
              <div className="text-[11px] font-bold text-slate-600">
                Paisa Kahan Gaya? (Maal kharidari aur wapis cash sirf{' '}
                <button
                  type="button"
                  onClick={onOpenMaalTrips}
                  className="font-extrabold text-[#146356] underline"
                >
                  Maal Trips
                </button>{' '}
                mein darj hoga)
              </div>
              <div className={`grid gap-2 ${openTrips.length > 0 ? 'grid-cols-1 sm:grid-cols-3' : 'grid-cols-2'}`}>
                {openTrips.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setPayoutMode('trip')
                      if (!linkedTripId) setLinkedTripId((defaultOpenTrip || openTrips[0]).id)
                    }}
                    className={`min-h-[44px] rounded-xl border px-3 text-xs font-extrabold transition ${
                      payoutMode === 'trip'
                        ? 'border-[#146356] bg-[#146356] text-white'
                        : 'border-emerald-200 bg-emerald-50 text-[#146356]'
                    }`}
                  >
                    Isi Maal Trip mein Daalein
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setPayoutMode('shop')}
                  className={`min-h-[44px] rounded-xl border px-3 text-xs font-extrabold transition ${
                    payoutMode === 'shop'
                      ? 'border-[#146356] bg-[#146356] text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700'
                  }`}
                >
                  Dukaan / Bank mein Aaya
                </button>
                <button
                  type="button"
                  onClick={() => setPayoutMode('baqi')}
                  className={`min-h-[44px] rounded-xl border px-3 text-xs font-extrabold transition ${
                    payoutMode === 'baqi'
                      ? 'border-amber-500 bg-amber-500 text-white'
                      : 'border-amber-200 bg-amber-50 text-amber-900'
                  }`}
                >
                  Kabariye ke Paas Baqi
                </button>
              </div>

              {payoutMode === 'trip' && openTrips.length > 0 && (
                <select
                  value={linkedTripId}
                  onChange={(e) => setLinkedTripId(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-emerald-300 bg-emerald-50 px-3 text-xs font-bold text-emerald-950"
                >
                  {openTrips.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.city} — {t.dateKey} ({t.whoWent})
                    </option>
                  ))}
                </select>
              )}

              {payoutMode === 'shop' && (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <select
                    value={shopCashSrc}
                    onChange={(e) => setShopCashSrc(e.target.value as MoneySource)}
                    className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold"
                  >
                    {MONEY_SOURCES.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                  {shopCashSrc !== 'upar_galla' && shopCashSrc !== 'neeche_daraz' && (
                    <input
                      value={shopCashTrx}
                      onChange={(e) => setShopCashTrx(e.target.value)}
                      placeholder="Trx ID (optional)"
                      className="min-h-[44px] w-full rounded-xl border border-slate-200 px-3 text-xs"
                    />
                  )}
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={computedBecho.activeLines.length === 0}
              className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-[#146356] text-sm font-extrabold text-white shadow-md transition active:scale-[0.98] disabled:opacity-45"
            >
              <Check className="h-5 w-5" />
              {computedBecho.totalDealAmount > 0
                ? `Sale Save Karein — ${formatRs(computedBecho.totalDealAmount)}`
                : 'Sale Save Karein'}
            </button>
          </div>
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
                      <div className="flex items-center gap-2">
                        <div className="tabular-nums text-base font-extrabold text-slate-900">
                          {formatRs(s.totalDealAmount)}
                        </div>
                        {onDeleteDealerSale && (
                          <button
                            type="button"
                            onClick={() => {
                              if (window.confirm(`Delete sale "${s.dealerName}" (${s.totalGrossKg} kg)? Stock wapis aa jayega.`)) {
                                onDeleteDealerSale(s.id)
                              }
                            }}
                            aria-label="Delete dealer sale"
                            className="flex h-8 w-8 items-center justify-center rounded-lg border border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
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

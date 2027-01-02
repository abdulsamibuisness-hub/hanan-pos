import {
  AlertTriangle,
  Banknote,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Landmark,
  Lock,
  MessageCircle,
  Package,
  Plus,
  ReceiptText,
  Scale,
  Target,
  TrendingUp,
  Truck,
  Unlock,
  Users,
  Wallet,
  X,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { formatCompactRs, formatDateTime, formatRs, getPktDateKey, startOfPktDay } from '../lib/format'
import { computeCustomerKhataSummary, getSmartStockStatus } from '../lib/financeHelpers'
import {
  calcProfitCommission,
  calcTargetBonus,
} from '../lib/modulesStore'
import { computeScrapInventory } from '../lib/scrapHelpers'
import { EXPENSE_CATEGORY_TILES } from '../components/modals/QuickExpenseModal'
import type {
  CatalogItem,
  CommitteeEntry,
  Complaint,
  CustomerKhataEntry,
  DadaAbuEntry,
  DailyExpense,
  DarazEntry,
  DayLockRecord,
  ExpenseCategory,
  MaalTrip,
  OutsideEntry,
  Receipt,
  ScrapCategory,
  ScrapDealerSale,
  ScrapIntakeRecord,
  StaffKhataEntry,
  TabId,
} from '../types'

interface DashboardTabProps {
  receipts: Receipt[]
  catalog: CatalogItem[]
  outsideEntries: OutsideEntry[]
  dadaAbuEntries: DadaAbuEntry[]
  complaints: Complaint[]
  defaultLowThreshold: number
  accountBalances?: { bank: number; jazzcash: number; easypaisa: number; total: number }
  darazBalance?: number
  uparGallaLive?: number
  dailyExpenses?: DailyExpense[]
  committeeEntries?: CommitteeEntry[]
  staffKhataEntries?: StaffKhataEntry[]
  darazEntries?: DarazEntry[]
  customerKhata?: CustomerKhataEntry[]
  scrapCategories?: ScrapCategory[]
  scrapIntakes?: ScrapIntakeRecord[]
  scrapSales?: ScrapDealerSale[]
  maalTrips?: MaalTrip[]
  dayLocks?: DayLockRecord[]
  onNavigateTab: (tab: TabId) => void
  onOpenCloseDay?: () => void
  onOpenApprovals?: () => void
  onOpenChaiOrExpense?: () => void
  onOpenQuickExpense?: (presetCategory?: ExpenseCategory) => void
  onSendNightlyWhatsApp?: () => void
  onPreviewReceipt?: (receipt: Receipt) => void
  onLockDashboard: () => void
}

type DateFilter = 'today' | 'yesterday' | 'daybefore' | 'week' | 'custom'

function getReceiptProfit(r: Receipt): number {
  if (typeof r.profit === 'number' && Number.isFinite(r.profit)) return r.profit
  let gross = 0
  let hasCost = false
  for (const item of r.items || []) {
    if (typeof item.purchaseCost === 'number' && item.purchaseCost >= 0) {
      hasCost = true
      gross += (item.price - item.purchaseCost) * item.qty
    }
  }
  if (!hasCost) return 0
  return Math.round(gross - (r.discount || 0))
}

export function DashboardTab({
  receipts,
  catalog,
  defaultLowThreshold,
  accountBalances,
  darazBalance = 0,
  uparGallaLive = 0,
  dailyExpenses = [],
  committeeEntries = [],
  staffKhataEntries = [],
  customerKhata = [],
  scrapCategories = [],
  scrapIntakes = [],
  scrapSales = [],
  maalTrips = [],
  dayLocks = [],
  onNavigateTab,
  onOpenCloseDay,
  onOpenApprovals,
  onOpenChaiOrExpense,
  onOpenQuickExpense,
  onSendNightlyWhatsApp,
  onPreviewReceipt,
  onLockDashboard,
}: DashboardTabProps) {
  const todayKey = getPktDateKey(Date.now())
  const [dateFilter, setDateFilter] = useState<DateFilter>('today')
  const [customStart, setCustomStart] = useState(todayKey)
  const [customEnd, setCustomEnd] = useState(todayKey)
  const [chartFilter, setChartFilter] = useState<DateFilter>('week')
  const [chartCustomFrom, setChartCustomFrom] = useState(getPktDateKey(startOfPktDay(Date.now()) - 6 * 86_400_000))
  const [chartCustomTo, setChartCustomTo] = useState(todayKey)
  const [activeBarIdx, setActiveBarIdx] = useState<number | null>(null)
  const [selectedSalesman, setSelectedSalesman] = useState<string | null>(null)
  const [drillTab, setDrillTab] = useState<'bills' | 'items'>('bills')
  const [expandedBillId, setExpandedBillId] = useState<string | null>(null)
  const [showStockSheet, setShowStockSheet] = useState(false)

  const activeReceipts = useMemo(
    () =>
      receipts.filter(
        (r) => !r.deletedAt && r.status !== 'Rejected' && r.status !== 'Pending Approval',
      ),
    [receipts],
  )
  const activeCatalog = useMemo(() => catalog.filter((i) => !i.deletedAt), [catalog])

  const pendingBillsCount = useMemo(
    () => receipts.filter((r) => !r.deletedAt && r.status === 'Pending Approval').length,
    [receipts],
  )
  const openTripsCount = useMemo(
    () => maalTrips.filter((t) => !t.deletedAt && t.status === 'open').length,
    [maalTrips],
  )
  const isTodayLocked = useMemo(
    () => Boolean(dayLocks.find((d) => d.dateKey === todayKey)?.locked),
    [dayLocks, todayKey],
  )

  const rangeBounds = useMemo(() => {
    const todayStart = startOfPktDay(Date.now())
    const dayMs = 86_400_000
    if (dateFilter === 'today') return { from: todayStart, to: todayStart + dayMs - 1, fromKey: todayKey, toKey: todayKey }
    if (dateFilter === 'yesterday') {
      const yKey = getPktDateKey(todayStart - dayMs)
      return { from: todayStart - dayMs, to: todayStart - 1, fromKey: yKey, toKey: yKey }
    }
    if (dateFilter === 'daybefore') {
      const pKey = getPktDateKey(todayStart - 2 * dayMs)
      return { from: todayStart - 2 * dayMs, to: todayStart - dayMs - 1, fromKey: pKey, toKey: pKey }
    }
    if (dateFilter === 'week') {
      return { from: todayStart - 6 * dayMs, to: todayStart + dayMs - 1, fromKey: getPktDateKey(todayStart - 6 * dayMs), toKey: todayKey }
    }
    const f = new Date(`${customStart}T00:00:00+05:00`).getTime()
    const t = new Date(`${customEnd}T23:59:59+05:00`).getTime()
    return {
      from: Number.isFinite(f) ? f : todayStart,
      to: Number.isFinite(t) ? t : todayStart + dayMs - 1,
      fromKey: customStart,
      toKey: customEnd,
    }
  }, [dateFilter, customStart, customEnd, todayKey])

  const filteredReceipts = useMemo(
    () =>
      activeReceipts.filter(
        (r) => r.createdAt >= rangeBounds.from && r.createdAt <= rangeBounds.to,
      ),
    [activeReceipts, rangeBounds],
  )

  // Udhaar / Biyana Vasool (credit recovery payments received inside date range)
  const udhaarVasool = useMemo(() => {
    let sum = 0
    for (const r of activeReceipts) {
      const breakdown = r.paymentBreakdown || []
      const recoveryEntries = breakdown.filter(
        (p) =>
          (p.note === 'Settlement' || p.note === 'Khata Wasool') &&
          p.at >= rangeBounds.from &&
          p.at <= rangeBounds.to,
      )
      if (recoveryEntries.length > 0) {
        sum += recoveryEntries.reduce((s, p) => s + Math.max(0, Math.round(p.amount || 0)), 0)
      } else if (
        r.balanceSettledAt &&
        r.balanceSettledAt >= rangeBounds.from &&
        r.balanceSettledAt <= rangeBounds.to &&
        !breakdown.some((p) => p.note === 'Settlement' || p.note === 'Khata Wasool') &&
        typeof r.advancePaid === 'number' &&
        r.advancePaid < r.total
      ) {
        sum += Math.max(0, r.total - r.advancePaid)
      }
    }
    return sum
  }, [activeReceipts, rangeBounds])

  // Total Kharcha in range (Expenses + Committee + Staff Payouts)
  const kharchaInRange = useMemo(() => {
    const inKeyRange = (dk: string) => dk >= rangeBounds.fromKey && dk <= rangeBounds.toKey
    const exp = dailyExpenses
      .filter((e) => !e.deletedAt && inKeyRange(e.dateKey))
      .reduce((s, e) => s + e.amount, 0)
    const comm = committeeEntries
      .filter((c) => inKeyRange(c.dateKey))
      .reduce((s, c) => s + c.totalAmount, 0)
    const staff = staffKhataEntries
      .filter((t) => t.direction === 'debit' && inKeyRange(t.dateKey))
      .reduce((s, t) => s + t.amount, 0)
    return { exp, comm, staff, total: exp + comm + staff }
  }, [dailyExpenses, committeeEntries, staffKhataEntries, rangeBounds])

  const kpis = useMemo(() => {
    const totalSale = filteredReceipts.reduce((s, r) => s + r.total, 0)
    const munafa = filteredReceipts.reduce((s, r) => s + getReceiptProfit(r), 0)
    const saafMunafa = munafa - kharchaInRange.exp
    const totalBills = filteredReceipts.length
    const accTotal = accountBalances?.total ?? 0
    const kulCashBank = uparGallaLive + darazBalance + accTotal
    return { totalSale, munafa, saafMunafa, totalBills, kulCashBank }
  }, [filteredReceipts, kharchaInRange.exp, accountBalances, uparGallaLive, darazBalance])

  // Customer se Lene Hain (exact single source of truth — zero double-counting between Khata & Receipts!)
  const customerDueStats = useMemo(() => {
    const summary = computeCustomerKhataSummary(customerKhata, receipts)
    const custCount = summary.khataCustomersDueCount
    const billCount = summary.totalDueBillsCount
    let subLabel = 'Sab clear hai'
    if (custCount > 0 && billCount > 0) {
      subLabel = `${custCount} customer${custCount > 1 ? 's' : ''} • ${billCount} bill${billCount > 1 ? 's' : ''}`
    } else if (custCount > 0) {
      subLabel = `${custCount} customer${custCount > 1 ? 's' : ''}`
    } else if (billCount > 0) {
      subLabel = `${billCount} credit bill${billCount > 1 ? 's' : ''}`
    }
    return { total: summary.totalReceivable, count: billCount, subLabel }
  }, [customerKhata, receipts])

  // Simple 1-liner Scrap Stock (same calculation as ScrapTab, zero clutter!)
  const scrapOneLiner = useMemo(() => {
    const rows = computeScrapInventory(scrapCategories, scrapIntakes, scrapSales)
    const totalKg = rows.reduce((s, r) => s + r.currentWeightKg, 0)
    const totalValue = rows.reduce((s, r) => s + r.estCurrentValue, 0)
    return { totalKg: Number(totalKg.toFixed(1)), totalValue }
  }, [scrapCategories, scrapIntakes, scrapSales])

  // Maal Alert counts (Godown se mangwayein / True Low stock)
  const stockAlerts = useMemo(() => {
    let godownCount = 0
    let trueLowCount = 0
    const godownItems: { id: string; name: string; main: number; godown: number }[] = []
    const lowItems: { id: string; name: string; left: number }[] = []
    for (const item of activeCatalog) {
      const st = getSmartStockStatus(item, defaultLowThreshold)
      if (st.isGodownAlert) {
        godownCount += 1
        godownItems.push({ id: item.id, name: item.name, main: st.main, godown: st.godown })
      }
      if (st.isTrueLowStock) {
        trueLowCount += 1
        lowItems.push({ id: item.id, name: item.name, left: st.total })
      }
    }
    return { godownCount, trueLowCount, godownItems, lowItems }
  }, [activeCatalog, defaultLowThreshold])

  // Pichle 7 Din ki Sale Chart
  // Flexible Sale & Munafa Bar Chart (Aaj | Kal | Parson | 7 Din | Custom From–To)
  const chartData = useMemo(() => {
    const dayMs = 86_400_000
    const todayStart = startOfPktDay(Date.now())
    let fromStart = todayStart - 6 * dayMs
    let toStart = todayStart
    if (chartFilter === 'today') {
      fromStart = todayStart
      toStart = todayStart
    } else if (chartFilter === 'yesterday') {
      fromStart = todayStart - dayMs
      toStart = todayStart - dayMs
    } else if (chartFilter === 'daybefore') {
      fromStart = todayStart - 2 * dayMs
      toStart = todayStart - 2 * dayMs
    } else if (chartFilter === 'custom') {
      const f = new Date(`${chartCustomFrom}T00:00:00+05:00`).getTime()
      const t = new Date(`${chartCustomTo}T00:00:00+05:00`).getTime()
      if (Number.isFinite(f) && Number.isFinite(t)) {
        fromStart = Math.min(f, t)
        toStart = Math.max(f, t)
      }
    }
    const maxDays = 31
    const buckets: { key: string; label: string; fullDate: string; sale: number; munafa: number; bills: number }[] = []
    let cursor = fromStart
    while (cursor <= toStart && buckets.length < maxDays) {
      const end = cursor + dayMs - 1
      const dayBills = activeReceipts.filter((r) => r.createdAt >= cursor && r.createdAt <= end)
      const dt = new Date(cursor + 12 * 3600_000)
      buckets.push({
        key: getPktDateKey(cursor),
        label: dt.toLocaleDateString('en-GB', { timeZone: 'Asia/Karachi', day: 'numeric', month: 'short' }),
        fullDate: dt.toLocaleDateString('en-GB', { timeZone: 'Asia/Karachi', weekday: 'short', day: '2-digit', month: 'short' }),
        sale: dayBills.reduce((s, r) => s + r.total, 0),
        munafa: dayBills.reduce((s, r) => s + getReceiptProfit(r), 0),
        bills: dayBills.length,
      })
      cursor += dayMs
    }
    const maxSale = Math.max(1000, ...buckets.map((b) => b.sale))
    const totalSale = buckets.reduce((s, b) => s + b.sale, 0)
    const totalMunafa = buckets.reduce((s, b) => s + b.munafa, 0)
    return { buckets, maxSale, totalSale, totalMunafa }
  }, [activeReceipts, chartFilter, chartCustomFrom, chartCustomTo])

  // Salesman Performance Cards
  const salesmanStats = useMemo(() => {
    const map = new Map<string, { name: string; bills: number; sale: number; profit: number }>()
    for (const r of filteredReceipts) {
      const name = r.salesman || 'Staff'
      const cur = map.get(name) || { name, bills: 0, sale: 0, profit: 0 }
      cur.bills += 1
      cur.sale += r.total
      cur.profit += getReceiptProfit(r)
      map.set(name, cur)
    }
    return Array.from(map.values())
      .map((s) => ({
        ...s,
        commission: calcProfitCommission(s.profit),
        target: calcTargetBonus(s.sale),
      }))
      .sort((a, b) => b.sale - a.sale)
  }, [filteredReceipts])

  // Open Area Drill-Down for clicked salesman (Receipts-First + Per-Bill Commission + Full Target!)
  const salesmanDrilldown = useMemo(() => {
    if (!selectedSalesman) return null
    const bills = filteredReceipts
      .filter((r) => (r.salesman || 'Staff') === selectedSalesman)
      .sort((a, b) => b.createdAt - a.createdAt)
    const billDetails = bills.map((r) => {
      const profit = getReceiptProfit(r)
      return {
        receipt: r,
        profit,
        commission: calcProfitCommission(profit),
      }
    })
    const totalSale = bills.reduce((s, r) => s + r.total, 0)
    const totalProfit = billDetails.reduce((s, b) => s + b.profit, 0)
    const totalCommission = calcProfitCommission(totalProfit)
    const target = calcTargetBonus(totalSale)

    const itemMap = new Map<string, { name: string; qty: number; sale: number; profit: number; hasCost: boolean }>()
    for (const r of bills) {
      for (const it of r.items || []) {
        const key = `${it.itemId || it.name}__${it.price}`
        const cur = itemMap.get(key) || { name: it.name, qty: 0, sale: 0, profit: 0, hasCost: false }
        cur.qty += it.qty
        cur.sale += it.price * it.qty
        if (typeof it.purchaseCost === 'number') {
          cur.hasCost = true
          cur.profit += (it.price - it.purchaseCost) * it.qty
        }
        itemMap.set(key, cur)
      }
    }
    return {
      name: selectedSalesman,
      bills: billDetails,
      totalSale,
      totalProfit,
      totalCommission,
      target,
      rows: Array.from(itemMap.values()).sort((a, b) => b.sale - a.sale),
    }
  }, [selectedSalesman, filteredReceipts])

  // Aakhri 5 Bills (latest across non-deleted receipts)
  const last5Bills = useMemo(
    () =>
      [...receipts]
        .filter((r) => !r.deletedAt)
        .sort((a, b) => b.createdAt - a.createdAt)
        .slice(0, 5),
    [receipts],
  )

  const rangeTitle =
    dateFilter === 'today'
      ? 'Aaj'
      : dateFilter === 'yesterday'
        ? 'Kal'
        : dateFilter === 'daybefore'
          ? 'Parson'
          : dateFilter === 'week'
            ? '7 Din'
            : `${customStart} – ${customEnd}`

  const activeBar = activeBarIdx !== null ? chartData.buckets[activeBarIdx] ?? null : null

  return (
    <div className="mx-auto w-full max-w-7xl space-y-5 px-4 pt-3 pb-24 lg:px-6 lg:py-5">
      {/* ===== 1. TOP ACTION BAR (CLEAN & CALM) ===== */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-xl font-extrabold tracking-tight text-slate-900">
              Owner Dashboard
            </h2>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                isTodayLocked
                  ? 'bg-slate-200 text-slate-800'
                  : 'bg-emerald-100 text-emerald-800'
              }`}
            >
              {isTodayLocked ? <Lock className="h-3 w-3" /> : <Unlock className="h-3 w-3" />}
              {isTodayLocked ? 'Day Locked' : 'Day Open'}
            </span>
            {pendingBillsCount > 0 && (
              <button
                type="button"
                onClick={onOpenApprovals}
                className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-extrabold text-amber-900 hover:bg-amber-200"
              >
                Pending Bills ({pendingBillsCount})
              </button>
            )}
            {openTripsCount > 0 && (
              <button
                type="button"
                onClick={() => onNavigateTab('maal_trips')}
                className="inline-flex items-center gap-1 rounded-full bg-sky-100 px-2.5 py-0.5 text-[11px] font-extrabold text-sky-900 hover:bg-sky-200"
              >
                <Truck className="h-3 w-3" /> Open Maal Trip ({openTripsCount})
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'today', label: 'Aaj' },
                { id: 'yesterday', label: 'Kal' },
                { id: 'daybefore', label: 'Parson' },
                { id: 'week', label: '7 Din' },
                { id: 'custom', label: 'Custom' },
              ] as const
            ).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setDateFilter(p.id)}
                className={`h-8 rounded-full px-3.5 text-xs font-bold transition ${
                  dateFilter === p.id
                    ? 'bg-slate-900 text-white'
                    : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                {p.label}
              </button>
            ))}
            {dateFilter === 'custom' && (
              <div className="flex items-center gap-1.5">
                <input
                  type="date"
                  value={customStart}
                  onChange={(e) => setCustomStart(e.target.value)}
                  className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs font-bold"
                />
                <span className="text-xs text-slate-400">–</span>
                <input
                  type="date"
                  value={customEnd}
                  onChange={(e) => setCustomEnd(e.target.value)}
                  className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs font-bold"
                />
              </div>
            )}
          </div>
        </div>

        {/* 4 Clean Quick Action Buttons */}
        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
          {onOpenCloseDay && (
            <button
              type="button"
              onClick={onOpenCloseDay}
              className="flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[#146356] px-4 text-xs font-extrabold text-white shadow-sm hover:bg-[#0F4E44]"
            >
              <Lock className="h-3.5 w-3.5" />
              Close Day
            </button>
          )}
          <button
            type="button"
            onClick={onOpenChaiOrExpense || (() => onNavigateTab('expenses'))}
            className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-bold text-slate-800 hover:bg-slate-50"
          >
            <Plus className="h-3.5 w-3.5" />
            Kharcha / Chai
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab('maal_trips')}
            className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-bold text-slate-800 hover:bg-slate-50"
          >
            <Truck className="h-3.5 w-3.5" />
            Maal Trip
          </button>
          {onSendNightlyWhatsApp && (
            <button
              type="button"
              onClick={onSendNightlyWhatsApp}
              className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 text-xs font-bold text-emerald-900 hover:bg-emerald-100"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              WhatsApp Report
            </button>
          )}
        </div>
      </div>

      {/* ===== 2. ROW 1 — COLORFUL 8-TILE KPI COMMAND GRID (FULL NUMBERS, ZERO TRUNCATION) ===== */}
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => onNavigateTab('receipts')}
          className="flex flex-col justify-between gap-1.5 rounded-2xl bg-emerald-600 p-3 text-left text-white shadow-sm transition hover:bg-emerald-700 active:scale-[0.98] sm:p-3.5"
        >
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[11px] font-bold leading-tight text-emerald-100">
              {rangeTitle} ki Sale
            </span>
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white text-emerald-600 shadow-xs sm:h-9 sm:w-9">
              <ReceiptText className="h-3.5 w-3.5 sm:h-4.5 sm:w-4.5" />
            </span>
          </div>
          <div className="tabular-nums whitespace-nowrap text-[17px] font-black leading-tight tracking-tight sm:text-xl">
            {formatRs(kpis.totalSale)}
          </div>
          <div className="text-[10px] font-semibold leading-tight text-emerald-100/90">
            Udhaar Vasool: {formatRs(udhaarVasool)}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('receipts')}
          className="flex flex-col justify-between gap-1.5 rounded-2xl bg-blue-600 p-3 text-left text-white shadow-sm transition hover:bg-blue-700 active:scale-[0.98] sm:p-3.5"
        >
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[11px] font-bold leading-tight text-blue-100">Total Bills</span>
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white text-blue-600 shadow-xs sm:h-9 sm:w-9">
              <CheckCircle2 className="h-3.5 w-3.5 sm:h-4.5 sm:w-4.5" />
            </span>
          </div>
          <div className="tabular-nums text-[17px] font-black leading-tight tracking-tight sm:text-xl">
            {kpis.totalBills}
          </div>
          <div className="text-[10px] font-semibold leading-tight text-blue-100/90">
            {rangeTitle} ke orders
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('items')}
          className="flex flex-col justify-between gap-1.5 rounded-2xl bg-indigo-600 p-3 text-left text-white shadow-sm transition hover:bg-indigo-700 active:scale-[0.98] sm:p-3.5"
        >
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[11px] font-bold leading-tight text-indigo-100">
              Total Products
            </span>
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white text-indigo-600 shadow-xs sm:h-9 sm:w-9">
              <Package className="h-3.5 w-3.5 sm:h-4.5 sm:w-4.5" />
            </span>
          </div>
          <div className="tabular-nums text-[17px] font-black leading-tight tracking-tight sm:text-xl">
            {activeCatalog.length}
          </div>
          <div className="text-[10px] font-semibold leading-tight text-indigo-100/90">
            Catalog items
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('items')}
          className="flex flex-col justify-between gap-1.5 rounded-2xl bg-rose-500 p-3 text-left text-white shadow-sm transition hover:bg-rose-600 active:scale-[0.98] sm:p-3.5"
        >
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[11px] font-bold leading-tight text-rose-100">Low Stock</span>
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white text-rose-600 shadow-xs sm:h-9 sm:w-9">
              <AlertTriangle className="h-3.5 w-3.5 sm:h-4.5 sm:w-4.5" />
            </span>
          </div>
          <div className="tabular-nums text-[17px] font-black leading-tight tracking-tight sm:text-xl">
            {stockAlerts.trueLowCount}
          </div>
          <div className="text-[10px] font-semibold leading-tight text-rose-100/90">
            Godown alert: {stockAlerts.godownCount}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('dashboard')}
          className="flex flex-col justify-between gap-1.5 rounded-2xl bg-teal-600 p-3 text-left text-white shadow-sm transition hover:bg-teal-700 active:scale-[0.98] sm:p-3.5"
        >
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[11px] font-bold leading-tight text-teal-100">
              {rangeTitle} ka Munafa
            </span>
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white text-teal-600 shadow-xs sm:h-9 sm:w-9">
              <TrendingUp className="h-3.5 w-3.5 sm:h-4.5 sm:w-4.5" />
            </span>
          </div>
          <div className="tabular-nums whitespace-nowrap text-[17px] font-black leading-tight tracking-tight sm:text-xl">
            {formatRs(kpis.munafa)}
          </div>
          <div className="text-[10px] font-semibold leading-tight text-teal-100/90">
            Saaf: {formatRs(kpis.saafMunafa)}
          </div>
        </button>

        <button
          type="button"
          onClick={() => (onOpenQuickExpense ? onOpenQuickExpense() : onNavigateTab('expenses'))}
          className="flex flex-col justify-between gap-1.5 rounded-2xl bg-orange-500 p-3 text-left text-white shadow-sm transition hover:bg-orange-600 active:scale-[0.98] sm:p-3.5"
        >
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[11px] font-bold leading-tight text-orange-100">
              Total Expense <span className="hidden sm:inline">(F2)</span>
            </span>
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white text-orange-600 shadow-xs sm:h-9 sm:w-9">
              <Wallet className="h-3.5 w-3.5 sm:h-4.5 sm:w-4.5" />
            </span>
          </div>
          <div className="tabular-nums whitespace-nowrap text-[17px] font-black leading-tight tracking-tight sm:text-xl">
            {formatRs(kharchaInRange.total)}
          </div>
          <div className="text-[10px] font-semibold leading-tight text-orange-100/90">
            + Tap to add
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('customer_khata')}
          className="flex flex-col justify-between gap-1.5 rounded-2xl bg-sky-600 p-3 text-left text-white shadow-sm transition hover:bg-sky-700 active:scale-[0.98] sm:p-3.5"
        >
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[11px] font-bold leading-tight text-sky-100">
              Lene Hain (Credit)
            </span>
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white text-sky-600 shadow-xs sm:h-9 sm:w-9">
              <Users className="h-3.5 w-3.5 sm:h-4.5 sm:w-4.5" />
            </span>
          </div>
          <div className="tabular-nums whitespace-nowrap text-[17px] font-black leading-tight tracking-tight sm:text-xl">
            {formatRs(customerDueStats.total)}
          </div>
          <div className="text-[10px] font-semibold leading-tight text-sky-100/90">
            {customerDueStats.subLabel}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('galla')}
          className="flex flex-col justify-between gap-1.5 rounded-2xl bg-[#146356] p-3 text-left text-white shadow-sm transition hover:bg-[#0F4E44] active:scale-[0.98] sm:p-3.5"
        >
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[11px] font-bold leading-tight text-emerald-100">
              Kul Cash + Bank
            </span>
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white text-[#146356] shadow-xs sm:h-9 sm:w-9">
              <Landmark className="h-3.5 w-3.5 sm:h-4.5 sm:w-4.5" />
            </span>
          </div>
          <div className="tabular-nums whitespace-nowrap text-[17px] font-black leading-tight tracking-tight sm:text-xl">
            {formatRs(kpis.kulCashBank)}
          </div>
          <div className="text-[10px] font-semibold leading-tight text-emerald-100/90">
            Cash + Online sab
          </div>
        </button>
      </div>

      {/* ===== 2b. 1-TAP QUICK EXPENSE GRID (DIRECT KHARCHA DALEIN!) ===== */}
      {onOpenQuickExpense && (
        <section className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs sm:p-4">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-extrabold uppercase tracking-wide text-slate-800">
                + Foran Kharcha Dalein (1-Tap Expense Grid)
              </h3>
              <p className="text-[10.5px] text-slate-500">
                Kisi bhi button par tap karein ya PC par <strong>F2</strong> dabayein
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('expenses')}
              className="shrink-0 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-100"
            >
              All Expenses →
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            {EXPENSE_CATEGORY_TILES.map((t) => {
              const Icon = t.icon
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onOpenQuickExpense(t.id)}
                  className={`flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left transition hover:brightness-95 active:scale-95 ${t.cls}`}
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/80">
                    <Icon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="truncate text-xs font-extrabold leading-tight">{t.label}</div>
                    <div className="truncate text-[9.5px] font-semibold opacity-75">{t.sub}</div>
                  </div>
                </button>
              )
            })}
          </div>
        </section>
      )}

      {/* ===== 3. ROW 2 — CLEAN 2-COLUMN MAIN COMMAND AREA ===== */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* LEFT COLUMN (7 cols) */}
        <div className="space-y-5 lg:col-span-7">
          {/* Paise Kahan Pare Hain? */}
          <section className="space-y-3 rounded-3xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-900">Paise Kahan Pare Hain?</h3>
              <button
                type="button"
                onClick={onLockDashboard}
                className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-1 text-[10.5px] font-bold text-slate-600 hover:bg-slate-200"
              >
                <Lock className="h-3 w-3" /> Lock PIN
              </button>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {/* Box 1: Cash (Dukaan mein) */}
              <div className="flex flex-col justify-between space-y-3 rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1 text-xs font-extrabold text-emerald-900">
                      <Banknote className="h-4 w-4" /> Cash (Dukaan mein)
                    </span>
                  </div>
                  <div className="tabular-nums mt-1 text-xl font-extrabold text-emerald-950">
                    {formatRs(uparGallaLive + darazBalance)}
                  </div>
                  <div className="mt-2.5 space-y-1.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-600">Upar Galla (Counter)</span>
                      <span className="tabular-nums font-extrabold text-slate-900">{formatRs(uparGallaLive)}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-600">Neeche Daraz (Safe)</span>
                      <span className="tabular-nums font-extrabold text-slate-900">{formatRs(darazBalance)}</span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateTab('galla')}
                  className="h-9 w-full rounded-xl bg-white text-xs font-extrabold text-[#146356] ring-1 ring-emerald-200 hover:bg-emerald-50"
                >
                  Shift Cash
                </button>
              </div>

              {/* Box 2: Online / Account */}
              <div className="flex flex-col justify-between space-y-3 rounded-2xl border border-sky-200 bg-sky-50/50 p-4">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1 text-xs font-extrabold text-sky-900">
                      <Landmark className="h-4 w-4" /> Online / Account
                    </span>
                  </div>
                  <div className="tabular-nums mt-1 text-xl font-extrabold text-sky-950">
                    {formatRs(accountBalances?.total ?? 0)}
                  </div>
                  <div className="mt-2.5 space-y-1.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-600">Bank Account</span>
                      <span className="tabular-nums font-extrabold text-slate-900">{formatRs(accountBalances?.bank ?? 0)}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-600">JazzCash</span>
                      <span className="tabular-nums font-extrabold text-slate-900">{formatRs(accountBalances?.jazzcash ?? 0)}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-600">EasyPaisa</span>
                      <span className="tabular-nums font-extrabold text-slate-900">{formatRs(accountBalances?.easypaisa ?? 0)}</span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateTab('accounts')}
                  className="h-9 w-full rounded-xl bg-white text-xs font-extrabold text-sky-800 ring-1 ring-sky-200 hover:bg-sky-50"
                >
                  + Entry
                </button>
              </div>
            </div>
          </section>

          {/* Salesman Performance */}
          <section className="space-y-3 rounded-3xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-5">
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">Salesman Performance</h3>
              <p className="text-[11px] text-slate-500">
                Kisi bhi card par tap karein aur us salesman ke bills/items dekhein
              </p>
            </div>
            {salesmanStats.length === 0 ? (
              <p className="py-5 text-center text-xs text-slate-500">Is tareekh mein koi sale nahi hui.</p>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {salesmanStats.map((s) => (
                  <button
                    key={s.name}
                    type="button"
                    onClick={() => {
                      setSelectedSalesman(s.name)
                      setDrillTab('bills')
                      setExpandedBillId(null)
                    }}
                    className="block w-full rounded-2xl border border-slate-200 bg-[#F8F6F1] p-3.5 text-left transition hover:border-[#146356] hover:bg-emerald-50/40"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1 truncate text-sm font-extrabold text-slate-900">
                          {s.name}
                          <ChevronRight className="h-3.5 w-3.5 text-[#146356]" />
                        </div>
                        <div className="mt-0.5 text-[11px] font-medium text-slate-500">
                          {s.bills} Bills • Sale: <strong className="text-slate-800">{formatRs(s.sale)}</strong>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-[10px] font-bold uppercase text-slate-500">Commission</div>
                        <div className="tabular-nums text-sm font-extrabold text-[#146356]">
                          {formatRs(s.commission)}
                        </div>
                      </div>
                    </div>
                    <div className="mt-2 flex items-center justify-between gap-2 text-[11px] font-bold">
                      <span className={s.profit >= 0 ? 'text-emerald-700' : 'text-rose-700'}>
                        Munafa: {formatRs(s.profit)}
                      </span>
                      <span className="inline-flex items-center gap-1 text-slate-600">
                        <Target className="h-3 w-3 text-[#146356]" />
                        {formatCompactRs(s.sale)} / 150k ({s.target.progressPct}%)
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                      <div
                        style={{ width: `${s.target.progressPct}%` }}
                        className={`h-full rounded-full ${s.target.achieved ? 'bg-emerald-600' : 'bg-[#146356]'}`}
                      />
                    </div>
                    {s.target.achieved && (
                      <div className="mt-1 text-[10px] font-extrabold text-emerald-700">
                        ★ Target Poora! Bonus: {formatRs(s.target.bonus)}
                      </div>
                    )}
                  </button>
                ))}
              </div>
            )}
          </section>

          {/* Flexible Sale & Munafa Bar Chart (Aaj | Kal | Parson | 7 Din | Custom From–To) */}
          <section className="space-y-3 rounded-3xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">Sale &amp; Munafa Chart</h3>
                <div className="text-[11px] font-semibold text-slate-500">
                  Total Sale: <strong className="text-slate-800">{formatRs(chartData.totalSale)}</strong> • Munafa:{' '}
                  <strong className={chartData.totalMunafa >= 0 ? 'text-emerald-700' : 'text-rose-700'}>
                    {formatRs(chartData.totalMunafa)}
                  </strong>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-1">
                {(
                  [
                    { id: 'today', label: 'Aaj' },
                    { id: 'yesterday', label: 'Kal' },
                    { id: 'daybefore', label: 'Parson' },
                    { id: 'week', label: '7 Din' },
                    { id: 'custom', label: 'Custom' },
                  ] as const
                ).map((cf) => (
                  <button
                    key={cf.id}
                    type="button"
                    onClick={() => {
                      setChartFilter(cf.id)
                      setActiveBarIdx(null)
                    }}
                    className={`h-7 rounded-full px-2.5 text-[10.5px] font-bold transition ${
                      chartFilter === cf.id
                        ? 'bg-[#146356] text-white'
                        : 'border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {cf.label}
                  </button>
                ))}
              </div>
            </div>

            {chartFilter === 'custom' && (
              <div className="flex flex-wrap items-center gap-2 rounded-xl bg-slate-50 p-2">
                <span className="text-[10.5px] font-bold text-slate-500">From:</span>
                <input
                  type="date"
                  value={chartCustomFrom}
                  onChange={(e) => {
                    setChartCustomFrom(e.target.value)
                    setActiveBarIdx(null)
                  }}
                  className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs font-bold"
                />
                <span className="text-[10.5px] font-bold text-slate-500">To:</span>
                <input
                  type="date"
                  value={chartCustomTo}
                  onChange={(e) => {
                    setChartCustomTo(e.target.value)
                    setActiveBarIdx(null)
                  }}
                  className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs font-bold"
                />
              </div>
            )}

            {activeBar && (
              <div className="inline-flex flex-wrap items-center gap-2 rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-extrabold text-[#146356]">
                <span>{activeBar.fullDate}:</span>
                <span>Sale {formatRs(activeBar.sale)}</span>
                <span>• Munafa {formatRs(activeBar.munafa)}</span>
                <span>• {activeBar.bills} Bills</span>
              </div>
            )}

            <div className="overflow-x-auto">
              <div
                className="grid h-44 items-end gap-2 pt-5"
                style={{
                  gridTemplateColumns: `repeat(${Math.max(1, chartData.buckets.length)}, minmax(${chartData.buckets.length > 7 ? '42px' : '0px'}, 1fr))`,
                }}
              >
                {chartData.buckets.map((b, idx) => {
                  const pct = Math.max(b.sale > 0 ? 8 : 2, Math.round((b.sale / chartData.maxSale) * 100))
                  const selected = activeBarIdx === idx
                  return (
                    <button
                      key={b.key}
                      type="button"
                      onClick={() => setActiveBarIdx(selected ? null : idx)}
                      onMouseEnter={() => setActiveBarIdx(idx)}
                      className="group flex h-full flex-col items-center justify-end gap-1"
                    >
                      <span className="tabular-nums text-[9.5px] font-bold text-slate-600">
                        {b.sale > 0 ? formatCompactRs(b.sale) : '0'}
                      </span>
                      <div
                        style={{ height: `${pct}%` }}
                        className={`w-full max-w-[44px] rounded-t-xl transition ${
                          selected
                            ? 'bg-gradient-to-t from-[#0D4F43] to-[#27A691]'
                            : 'bg-gradient-to-t from-[#146356]/80 to-[#4AB6A2]/75 group-hover:from-[#0D4F43] group-hover:to-[#27A691]'
                        }`}
                      />
                      <span className="truncate text-[10px] font-semibold text-slate-500">
                        {b.label}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>
          </section>
        </div>

        {/* RIGHT COLUMN (5 cols) */}
        <div className="space-y-5 lg:col-span-5">
          {/* Abhi Dekhne Wali Cheezein — Plain Action Checklist */}
          <section className="space-y-3 rounded-3xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-5">
            <h3 className="text-sm font-extrabold text-slate-900">Abhi Dekhne Wali Cheezein</h3>
            <div className="divide-y divide-slate-100">
              {/* 1. Approve Pending Bills */}
              <div className="flex items-center justify-between gap-2 py-3 first:pt-0">
                <div className="min-w-0">
                  <div className="text-xs font-extrabold text-slate-900">Approve Pending Bills</div>
                  <div className="text-[11px] text-slate-500">
                    {pendingBillsCount > 0 ? `${pendingBillsCount} bill approval ke liye hain` : 'Koi pending bill nahi'}
                  </div>
                </div>
                {pendingBillsCount > 0 ? (
                  <button
                    type="button"
                    onClick={onOpenApprovals}
                    className="shrink-0 rounded-xl bg-amber-500 px-3 py-1.5 text-xs font-extrabold text-white"
                  >
                    Check ({pendingBillsCount})
                  </button>
                ) : (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-[11px] font-bold text-emerald-800">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Sab Clear
                  </span>
                )}
              </div>

              {/* 2. Customer se Lene Hain (Udhaar) */}
              <div className="flex items-center justify-between gap-2 py-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-1 text-xs font-extrabold text-slate-900">
                    <Users className="h-3.5 w-3.5 text-amber-700" />
                    Customer se Lene Hain (Udhaar)
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {formatRs(customerDueStats.total)} • {customerDueStats.count} accounts/bills
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateTab('customer_khata')}
                  className="shrink-0 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-800 hover:bg-slate-100"
                >
                  Dekhein
                </button>
              </div>

              {/* 3. Scrap ka Stock (Simple 1-Liner — NO Net P&L clutter!) */}
              <div className="flex items-center justify-between gap-2 py-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-1 text-xs font-extrabold text-slate-900">
                    <Scale className="h-3.5 w-3.5 text-[#146356]" />
                    Scrap ka Stock
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {scrapOneLiner.totalKg} kg para hai • Aaj ki Keemat: {formatRs(scrapOneLiner.totalValue)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateTab('scrap')}
                  className="shrink-0 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-[#146356] hover:bg-emerald-100"
                >
                  Kholen
                </button>
              </div>

              {/* 4. Maal Alert */}
              <div className="flex items-center justify-between gap-2 py-3 last:pb-0">
                <div className="min-w-0">
                  <div className="flex items-center gap-1 text-xs font-extrabold text-slate-900">
                    <Package className="h-3.5 w-3.5 text-rose-600" />
                    Maal Alert
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Godown se mangwayein: {stockAlerts.godownCount} • Low stock: {stockAlerts.trueLowCount}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowStockSheet(true)}
                  className="shrink-0 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-800 hover:bg-slate-100"
                >
                  Dekhein
                </button>
              </div>
            </div>
          </section>

          {/* Aakhri 5 Bills */}
          <section className="space-y-3 rounded-3xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-900">Aakhri 5 Bills</h3>
              <button
                type="button"
                onClick={() => onNavigateTab('receipts')}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-[#146356]"
              >
                <BookOpen className="h-3.5 w-3.5" /> Sab Dekhein
              </button>
            </div>
            {last5Bills.length === 0 ? (
              <p className="py-5 text-center text-xs text-slate-500">Abhi koi bill nahi bana.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {last5Bills.map((r) => {
                  const dt = formatDateTime(r.createdAt)
                  const isDue = (r.remainingBalance ?? 0) > 0
                  const statusText =
                    r.status === 'Pending Approval'
                      ? 'Pending'
                      : isDue
                        ? 'Udhaar'
                        : 'Approved'
                  const statusCls =
                    statusText === 'Pending'
                      ? 'bg-amber-100 text-amber-900'
                      : statusText === 'Udhaar'
                        ? 'bg-rose-100 text-rose-800'
                        : 'bg-emerald-100 text-emerald-800'
                  return (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => (onPreviewReceipt ? onPreviewReceipt(r) : onNavigateTab('receipts'))}
                      className="flex w-full items-center justify-between gap-2 py-2.5 text-left hover:bg-slate-50"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-xs font-extrabold text-slate-900">
                            {r.invoiceNumber}
                          </span>
                          <span className={`rounded-full px-2 py-0.5 text-[9.5px] font-bold ${statusCls}`}>
                            {statusText}
                          </span>
                        </div>
                        <div className="truncate text-[10.5px] text-slate-500">
                          {dt.time} • {r.salesman}
                        </div>
                      </div>
                      <span className="tabular-nums shrink-0 text-sm font-extrabold text-slate-900">
                        {formatRs(r.total)}
                      </span>
                    </button>
                  )
                })}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Stock Alert Modal */}
      {showStockSheet && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/55 sm:items-center sm:p-4"
          onClick={() => setShowStockSheet(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[85vh] w-full max-w-md flex-col rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <h3 className="flex items-center gap-2 text-base font-extrabold text-slate-900">
                <AlertTriangle className="h-4 w-4 text-amber-600" />
                Maal Alerts (Main + Godown)
              </h3>
              <button type="button" onClick={() => setShowStockSheet(false)}>
                <X className="h-5 w-5 text-slate-400" />
              </button>
            </div>
            <div className="flex-1 space-y-3 overflow-y-auto p-4 text-xs">
              <div>
                <div className="mb-1.5 font-extrabold text-amber-900">
                  Godown se Mangwa Lein ({stockAlerts.godownItems.length})
                </div>
                {stockAlerts.godownItems.length === 0 ? (
                  <p className="text-slate-400">Sab items Main Shop mein mojood hain.</p>
                ) : (
                  <div className="space-y-1.5">
                    {stockAlerts.godownItems.map((i) => (
                      <div key={i.id} className="flex justify-between rounded-xl bg-amber-50 px-3 py-2 font-bold">
                        <span>{i.name}</span>
                        <span className="text-amber-900">Main: {i.main} • Godown: {i.godown}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <div>
                <div className="mb-1.5 font-extrabold text-rose-800">
                  Low Stock / Reorder ({stockAlerts.lowItems.length})
                </div>
                {stockAlerts.lowItems.length === 0 ? (
                  <p className="text-slate-400">Koi low stock alert nahi.</p>
                ) : (
                  <div className="space-y-1.5">
                    {stockAlerts.lowItems.map((i) => (
                      <div key={i.id} className="flex justify-between rounded-xl bg-rose-50 px-3 py-2 font-bold">
                        <span>{i.name}</span>
                        <span className="text-rose-800">{i.left} left (M+G)</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
            <div className="border-t border-slate-100 p-3">
              <button
                type="button"
                onClick={() => {
                  setShowStockSheet(false)
                  onNavigateTab('transfers')
                }}
                className="h-10 w-full rounded-xl bg-[#146356] text-xs font-extrabold text-white"
              >
                Stock Transfer Kholen
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Salesman Open Area Modal (Full Target + Receipts-First History + Per-Bill Commission) */}
      {salesmanDrilldown && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/55 sm:items-center sm:p-4"
          onClick={() => {
            setSelectedSalesman(null)
            setExpandedBillId(null)
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[90vh] w-full max-w-xl flex-col rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  {salesmanDrilldown.name} — Hisab &amp; Target
                </h3>
                <p className="text-[11px] text-slate-500">
                  {salesmanDrilldown.bills.length} Bills ({rangeTitle})
                </p>
              </div>
              <button
                type="button"
                aria-label="Close salesman modal"
                onClick={() => {
                  setSelectedSalesman(null)
                  setExpandedBillId(null)
                }}
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-500"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Full Target & Earnings Summary */}
            <div className="space-y-3 border-b border-slate-100 bg-[#F6F4EE] px-5 py-3.5">
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl bg-white p-2.5">
                  <div className="text-[10px] font-bold uppercase text-slate-500">Kul Sale</div>
                  <div className="tabular-nums text-sm font-extrabold text-slate-900">
                    {formatRs(salesmanDrilldown.totalSale)}
                  </div>
                </div>
                <div className="rounded-xl bg-white p-2.5">
                  <div className="text-[10px] font-bold uppercase text-slate-500">Kul Munafa</div>
                  <div className={`tabular-nums text-sm font-extrabold ${salesmanDrilldown.totalProfit >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                    {formatRs(salesmanDrilldown.totalProfit)}
                  </div>
                </div>
                <div className="rounded-xl bg-emerald-600 p-2.5 text-white">
                  <div className="text-[10px] font-bold uppercase text-emerald-100">Commission</div>
                  <div className="tabular-nums text-sm font-extrabold">
                    {formatRs(salesmanDrilldown.totalCommission)}
                  </div>
                </div>
              </div>

              {/* Full 150k Target Progress */}
              <div className="rounded-xl border border-emerald-200 bg-white p-3">
                <div className="flex flex-wrap items-center justify-between gap-1 text-xs font-extrabold">
                  <span className="inline-flex items-center gap-1 text-[#146356]">
                    <Target className="h-3.5 w-3.5" />
                    Poora Target ({rangeTitle})
                  </span>
                  <span className="tabular-nums text-slate-900">
                    {formatRs(salesmanDrilldown.totalSale)} / Rs. 150,000 ({salesmanDrilldown.target.progressPct}%)
                  </span>
                </div>
                <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
                  <div
                    style={{ width: `${salesmanDrilldown.target.progressPct}%` }}
                    className={`h-full rounded-full ${salesmanDrilldown.target.achieved ? 'bg-emerald-600' : 'bg-[#146356]'}`}
                  />
                </div>
                <div className="mt-1.5 text-[11px] font-bold text-slate-600">
                  {salesmanDrilldown.target.achieved
                    ? `★ Target Poora! Bonus Unlocked: ${formatRs(salesmanDrilldown.target.bonus)}`
                    : `Target se Baqi: ${formatRs(Math.max(0, 150000 - salesmanDrilldown.totalSale))}`}
                </div>
              </div>

              {/* Tabs: Bills History | Items Summary */}
              <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-white p-1">
                <button
                  type="button"
                  onClick={() => setDrillTab('bills')}
                  className={`h-9 rounded-lg text-xs font-extrabold transition ${
                    drillTab === 'bills' ? 'bg-[#146356] text-white' : 'text-slate-600'
                  }`}
                >
                  Bills History ({salesmanDrilldown.bills.length})
                </button>
                <button
                  type="button"
                  onClick={() => setDrillTab('items')}
                  className={`h-9 rounded-lg text-xs font-extrabold transition ${
                    drillTab === 'items' ? 'bg-[#146356] text-white' : 'text-slate-600'
                  }`}
                >
                  Items Summary ({salesmanDrilldown.rows.length})
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto px-4 py-3 text-xs">
              {drillTab === 'bills' ? (
                salesmanDrilldown.bills.length === 0 ? (
                  <p className="py-8 text-center text-slate-500">Is tareekh mein koi bill nahi mila.</p>
                ) : (
                  <div className="space-y-2">
                    {salesmanDrilldown.bills.map(({ receipt: r, profit, commission }) => {
                      const expanded = expandedBillId === r.id
                      const dt = formatDateTime(r.createdAt)
                      return (
                        <div
                          key={r.id}
                          className={`overflow-hidden rounded-2xl border transition ${
                            expanded ? 'border-[#146356] bg-emerald-50/30' : 'border-slate-200 bg-white'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => setExpandedBillId(expanded ? null : r.id)}
                            className="flex w-full items-center justify-between gap-2 p-3 text-left"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="font-mono text-xs font-extrabold text-slate-900">
                                  {r.invoiceNumber}
                                </span>
                                {(r.remainingBalance ?? 0) > 0 && (
                                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[9.5px] font-bold text-amber-900">
                                    Udhaar
                                  </span>
                                )}
                              </div>
                              <div className="mt-0.5 truncate text-[10.5px] text-slate-500">
                                {dt.date} • {dt.time}
                                {r.customerName ? ` • ${r.customerName}` : ''}
                              </div>
                            </div>
                            <div className="shrink-0 text-right">
                              <div className="tabular-nums text-sm font-extrabold text-slate-900">
                                {formatRs(r.total)}
                              </div>
                              <div className="tabular-nums text-[10.5px] font-extrabold text-[#146356]">
                                Comm: {formatRs(commission)}
                              </div>
                            </div>
                          </button>

                          {expanded && (
                            <div className="space-y-2 border-t border-emerald-200 bg-white p-3">
                              <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-2 text-center">
                                <div>
                                  <div className="text-[9.5px] font-bold text-slate-500">Bill Sale</div>
                                  <div className="tabular-nums font-extrabold text-slate-900">{formatRs(r.total)}</div>
                                </div>
                                <div>
                                  <div className="text-[9.5px] font-bold text-slate-500">Bill Munafa</div>
                                  <div className={`tabular-nums font-extrabold ${profit >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                                    {formatRs(profit)}
                                  </div>
                                </div>
                                <div>
                                  <div className="text-[9.5px] font-bold text-slate-500">Is Bill ki Comm.</div>
                                  <div className="tabular-nums font-extrabold text-[#146356]">
                                    {formatRs(commission)}
                                  </div>
                                </div>
                              </div>

                              <div className="divide-y divide-slate-100">
                                {(r.items || []).map((it) => {
                                  const hasCost = typeof it.purchaseCost === 'number'
                                  const itemProfit = hasCost ? (it.price - (it.purchaseCost || 0)) * it.qty : 0
                                  return (
                                    <div key={it.id} className="flex items-center justify-between py-1.5">
                                      <div>
                                        <div className="font-bold text-slate-900">
                                          {it.name} <span className="text-slate-500">(×{it.qty})</span>
                                        </div>
                                        <div className="text-[10px] text-slate-500">
                                          Sale: {formatRs(it.price * it.qty)}
                                          {hasCost ? ` • Kharid: ${formatRs((it.purchaseCost || 0) * it.qty)}` : ''}
                                        </div>
                                      </div>
                                      <span className={`tabular-nums font-bold ${hasCost ? (itemProfit >= 0 ? 'text-emerald-700' : 'text-rose-700') : 'text-slate-400'}`}>
                                        {hasCost ? formatRs(itemProfit) : '—'}
                                      </span>
                                    </div>
                                  )
                                })}
                              </div>

                              {onPreviewReceipt && (
                                <button
                                  type="button"
                                  onClick={() => onPreviewReceipt(r)}
                                  className="h-9 w-full rounded-xl border border-[#146356]/30 bg-emerald-50 text-xs font-extrabold text-[#146356] hover:bg-emerald-100"
                                >
                                  Full Receipt Preview Kholen
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                )
              ) : (
                <div className="divide-y divide-slate-100">
                  {salesmanDrilldown.rows.map((row) => (
                    <div key={row.name} className="flex items-center justify-between py-2.5">
                      <div>
                        <div className="font-bold text-slate-900">{row.name}</div>
                        <div className="text-[10.5px] text-slate-500">
                          {row.qty} pcs • Sale {formatRs(row.sale)}
                        </div>
                      </div>
                      <div
                        className={`tabular-nums font-extrabold ${
                          row.hasCost ? (row.profit >= 0 ? 'text-emerald-700' : 'text-rose-700') : 'text-slate-400'
                        }`}
                      >
                        {row.hasCost ? `Munafa: ${formatRs(row.profit)}` : 'Rate set nahi'}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

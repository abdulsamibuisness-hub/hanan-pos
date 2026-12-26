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
import { getSmartStockStatus } from '../lib/financeHelpers'
import {
  calcProfitCommission,
  calcTargetBonus,
} from '../lib/modulesStore'
import type {
  CatalogItem,
  CommitteeEntry,
  Complaint,
  CustomerKhataEntry,
  DadaAbuEntry,
  DailyExpense,
  DarazEntry,
  DayLockRecord,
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
  onSendNightlyWhatsApp?: () => void
  onPreviewReceipt?: (receipt: Receipt) => void
  onLockDashboard: () => void
}

type DateFilter = 'today' | 'yesterday' | 'week' | 'custom'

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
  onSendNightlyWhatsApp,
  onPreviewReceipt,
  onLockDashboard,
}: DashboardTabProps) {
  const todayKey = getPktDateKey(Date.now())
  const [dateFilter, setDateFilter] = useState<DateFilter>('today')
  const [customStart, setCustomStart] = useState(todayKey)
  const [customEnd, setCustomEnd] = useState(todayKey)
  const [activeBarIdx, setActiveBarIdx] = useState<number | null>(null)
  const [selectedSalesman, setSelectedSalesman] = useState<string | null>(null)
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

  // Udhaar Vasool inside range
  const udhaarVasool = useMemo(() => {
    let sum = 0
    for (const r of activeReceipts) {
      if (
        r.balanceSettledAt &&
        r.balanceSettledAt >= rangeBounds.from &&
        r.balanceSettledAt <= rangeBounds.to &&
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

  // Customer se Lene Hain (Udhaar summary — customer khata + pending bill balances)
  const customerDueStats = useMemo(() => {
    const khataDue = customerKhata.reduce(
      (s, c) => s + Math.max(0, c.totalUdhaar - c.paymentsReceived),
      0,
    )
    const khataCustomers = customerKhata.filter((c) => c.totalUdhaar - c.paymentsReceived > 0).length
    const billDue = activeReceipts.reduce((s, r) => s + Math.max(0, r.remainingBalance ?? 0), 0)
    const billDueCount = activeReceipts.filter((r) => (r.remainingBalance ?? 0) > 0).length
    return { total: khataDue + billDue, count: khataCustomers + billDueCount }
  }, [customerKhata, activeReceipts])

  // Simple 1-liner Scrap Stock (NO Net P&L clutter on Dashboard!)
  const scrapOneLiner = useMemo(() => {
    const inByCat = new Map<string, number>()
    for (const i of scrapIntakes) {
      if (i.deletedAt) continue
      for (const l of i.lines || []) {
        inByCat.set(l.categoryId, (inByCat.get(l.categoryId) || 0) + (l.weightKg || 0))
      }
    }
    const outByCat = new Map<string, number>()
    for (const s of scrapSales) {
      if (s.deletedAt) continue
      for (const l of s.lines || []) {
        outByCat.set(l.categoryId, (outByCat.get(l.categoryId) || 0) + (l.grossDispatchedKg || 0))
      }
    }
    let totalKg = 0
    let totalValue = 0
    for (const c of scrapCategories) {
      const w = Math.max(0, (inByCat.get(c.id) || 0) - (outByCat.get(c.id) || 0))
      totalKg += w
      totalValue += Math.round(w * (c.currentRatePerKg || 0))
    }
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
  const chart7 = useMemo(() => {
    const dayMs = 86_400_000
    const todayStart = startOfPktDay(Date.now())
    const buckets: { key: string; label: string; fullDate: string; sale: number; munafa: number }[] = []
    for (let i = 6; i >= 0; i--) {
      const start = todayStart - i * dayMs
      const end = start + dayMs - 1
      const dayBills = activeReceipts.filter((r) => r.createdAt >= start && r.createdAt <= end)
      const dt = new Date(start + 12 * 3600_000)
      buckets.push({
        key: getPktDateKey(start),
        label: dt.toLocaleDateString('en-GB', { timeZone: 'Asia/Karachi', day: 'numeric', month: 'short' }),
        fullDate: dt.toLocaleDateString('en-GB', { timeZone: 'Asia/Karachi', weekday: 'short', day: '2-digit', month: 'short' }),
        sale: dayBills.reduce((s, r) => s + r.total, 0),
        munafa: dayBills.reduce((s, r) => s + getReceiptProfit(r), 0),
      })
    }
    const maxSale = Math.max(1000, ...buckets.map((b) => b.sale))
    return { buckets, maxSale }
  }, [activeReceipts])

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

  // Item-wise profit drill-down modal for clicked salesman
  const salesmanDrilldown = useMemo(() => {
    if (!selectedSalesman) return null
    const bills = filteredReceipts.filter((r) => (r.salesman || 'Staff') === selectedSalesman)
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
    return { name: selectedSalesman, bills, rows: Array.from(itemMap.values()).sort((a, b) => b.sale - a.sale) }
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
        : dateFilter === 'week'
          ? '7 Din'
          : 'Selected'

  const activeBar = activeBarIdx !== null ? chart7.buckets[activeBarIdx] ?? null : null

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
                { id: 'today', label: 'Today' },
                { id: 'yesterday', label: 'Yesterday' },
                { id: 'week', label: '7 Days' },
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

      {/* ===== 2. ROW 1 — 4 BIG HERO KPI CARDS (ONLY 3 ELEMENTS EACH!) ===== */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-500">
            <ReceiptText className="h-4 w-4 text-[#146356]" />
            {rangeTitle} ki Sale
          </div>
          <div className="tabular-nums mt-1.5 text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl">
            {formatRs(kpis.totalSale)}
          </div>
          <div className="mt-1 truncate text-[11px] font-medium text-slate-500">
            {kpis.totalBills} Bills • Udhaar Vasool: {formatRs(udhaarVasool)}
          </div>
        </div>

        <div className="rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50/90 to-white p-4 shadow-2xs">
          <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-800">
            <TrendingUp className="h-4 w-4" />
            {rangeTitle} ka Munafa
          </div>
          <div
            className={`tabular-nums mt-1.5 text-xl font-extrabold tracking-tight sm:text-2xl ${
              kpis.munafa >= 0 ? 'text-emerald-950' : 'text-rose-700'
            }`}
          >
            {formatRs(kpis.munafa)}
          </div>
          <div className="mt-1 truncate text-[11px] font-medium text-emerald-900/75">
            Kharcha nikal kar saaf: {formatRs(kpis.saafMunafa)}
          </div>
        </div>

        <div className="rounded-2xl border border-rose-200/80 bg-white p-4 shadow-2xs">
          <div className="flex items-center gap-1.5 text-xs font-bold text-rose-700">
            <Wallet className="h-4 w-4" />
            {rangeTitle} ka Kharcha
          </div>
          <div className="tabular-nums mt-1.5 text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl">
            {formatRs(kharchaInRange.total)}
          </div>
          <div className="mt-1 truncate text-[11px] font-medium text-slate-500">
            Dukaan + Chai + Committee + Staff
          </div>
        </div>

        <div className="rounded-2xl border border-[#146356]/30 bg-[#146356] p-4 text-white shadow-sm">
          <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-100">
            <Landmark className="h-4 w-4" />
            Kul Cash + Bank
          </div>
          <div className="tabular-nums mt-1.5 text-xl font-extrabold tracking-tight sm:text-2xl">
            {formatRs(kpis.kulCashBank)}
          </div>
          <div className="mt-1 truncate text-[11px] font-medium text-emerald-100/90">
            Upar + Neeche + Online sab mila kar
          </div>
        </div>
      </div>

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
                    onClick={() => setSelectedSalesman(s.name)}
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
                    <div className="mt-2 flex items-center justify-between text-[11px] font-bold">
                      <span className={s.profit >= 0 ? 'text-emerald-700' : 'text-rose-700'}>
                        Munafa: {formatRs(s.profit)}
                      </span>
                      <span className="inline-flex items-center gap-1 text-slate-500">
                        <Target className="h-3 w-3 text-[#146356]" />
                        Target {s.target.progressPct}%
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                      <div
                        style={{ width: `${s.target.progressPct}%` }}
                        className={`h-full rounded-full ${s.target.achieved ? 'bg-emerald-600' : 'bg-[#146356]'}`}
                      />
                    </div>
                  </button>
                ))}
              </div>
            )}
          </section>

          {/* Pichle 7 Din ki Sale — Simple Clean Bar Chart */}
          <section className="space-y-3 rounded-3xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-extrabold text-slate-900">Pichle 7 Din ki Sale</h3>
              {activeBar ? (
                <span className="rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-extrabold text-[#146356]">
                  {activeBar.fullDate}: Sale {formatRs(activeBar.sale)} • Munafa {formatRs(activeBar.munafa)}
                </span>
              ) : (
                <span className="text-[11px] font-medium text-slate-400">
                  Bar par tap/hover karein
                </span>
              )}
            </div>
            <div className="grid h-44 grid-cols-7 items-end gap-2 pt-5">
              {chart7.buckets.map((b, idx) => {
                const pct = Math.max(b.sale > 0 ? 8 : 2, Math.round((b.sale / chart7.maxSale) * 100))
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
                      className={`w-full max-w-[36px] rounded-t-xl transition ${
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

      {/* Salesman Item-Wise Detail Modal */}
      {salesmanDrilldown && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/55 sm:items-center sm:p-4"
          onClick={() => setSelectedSalesman(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[85vh] w-full max-w-lg flex-col rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  {salesmanDrilldown.name} — Items &amp; Munafa
                </h3>
                <p className="text-[11px] text-slate-500">
                  {salesmanDrilldown.bills.length} Bills ({rangeTitle})
                </p>
              </div>
              <button type="button" onClick={() => setSelectedSalesman(null)}>
                <X className="h-5 w-5 text-slate-400" />
              </button>
            </div>
            <div className="flex-1 divide-y divide-slate-100 overflow-y-auto px-5 py-2 text-xs">
              {salesmanDrilldown.rows.map((row) => (
                <div key={row.name} className="flex items-center justify-between py-2.5">
                  <div>
                    <div className="font-bold text-slate-900">{row.name}</div>
                    <div className="text-[10.5px] text-slate-500">{row.qty} pcs • Sale {formatRs(row.sale)}</div>
                  </div>
                  <div className={`tabular-nums font-extrabold ${row.hasCost ? (row.profit >= 0 ? 'text-emerald-700' : 'text-rose-700') : 'text-slate-400'}`}>
                    {row.hasCost ? `Munafa: ${formatRs(row.profit)}` : 'Rate set nahi'}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

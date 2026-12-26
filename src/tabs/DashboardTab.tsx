import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  ChevronRight,
  Lock,
  MessageCircle,
  Package,
  ReceiptText,
  Store,
  Target,
  TrendingUp,
  Wallet,
  Wrench,
  X,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { formatCompactRs, formatRs, getPktDateKey, startOfPktDay } from '../lib/format'
import {
  SALES_TARGET_AMOUNT,
  calcProfitCommission,
  calcTargetBonus,
  getTotalItemStock,
} from '../lib/modulesStore'
import { getSmartStockStatus } from '../lib/financeHelpers'
import type {
  CatalogItem,
  Complaint,
  DadaAbuEntry,
  OutsideEntry,
  Receipt,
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
  onNavigateTab: (tab: TabId) => void
  onOpenCloseDay?: () => void
  onSendNightlyWhatsApp?: () => void
  onLockDashboard: () => void
}

type DateFilter = 'today' | 'yesterday' | 'week' | 'month' | 'custom'
type ChartSpan = 1 | 2 | 3 | 4 | 7 | 'custom'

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
  outsideEntries,
  dadaAbuEntries,
  complaints,
  defaultLowThreshold,
  accountBalances,
  darazBalance = 0,
  onNavigateTab,
  onOpenCloseDay,
  onSendNightlyWhatsApp,
  onLockDashboard,
}: DashboardTabProps) {
  const [subTab, setSubTab] = useState<'main' | 'stock'>('main')
  const [dateFilter, setDateFilter] = useState<DateFilter>('today')
  const [selectedMonth, setSelectedMonth] = useState(() => getPktDateKey(Date.now()).slice(0, 7))
  const [customStart, setCustomStart] = useState(() => getPktDateKey(Date.now()))
  const [customEnd, setCustomEnd] = useState(() => getPktDateKey(Date.now()))

  // Flexible chart controls + interactive tooltip state
  const [chartSpan, setChartSpan] = useState<ChartSpan>(7)
  const [chartCustomDays, setChartCustomDays] = useState(10)
  const [activeBarIdx, setActiveBarIdx] = useState<number | null>(null)

  // Salesman item-wise profit drill-down modal
  const [selectedSalesman, setSelectedSalesman] = useState<string | null>(null)

  const activeReceipts = useMemo(
    () => receipts.filter((r) => !r.deletedAt && r.status !== 'Rejected'),
    [receipts],
  )
  const activeCatalog = useMemo(() => catalog.filter((i) => !i.deletedAt), [catalog])

  // Build Month Selector list (last 6 months + current + next month + any month in receipts)
  const availableMonths = useMemo(() => {
    const keys = new Set<string>()
    const now = new Date()
    for (let offset = -4; offset <= 1; offset++) {
      const d = new Date(now.getFullYear(), now.getMonth() + offset, 15)
      keys.add(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`)
    }
    for (const r of activeReceipts) {
      keys.add(getPktDateKey(r.createdAt).slice(0, 7))
    }
    return Array.from(keys)
      .sort((a, b) => b.localeCompare(a))
      .map((ym) => {
        const [y, m] = ym.split('-').map(Number)
        const label = new Date(y, m - 1, 15).toLocaleDateString('en-US', {
          month: 'short',
          year: 'numeric',
        })
        return { key: ym, label }
      })
  }, [activeReceipts])

  const rangeBounds = useMemo(() => {
    const todayStart = startOfPktDay(Date.now())
    const dayMs = 86_400_000
    if (dateFilter === 'today') return { from: todayStart, to: todayStart + dayMs - 1 }
    if (dateFilter === 'yesterday') return { from: todayStart - dayMs, to: todayStart - 1 }
    if (dateFilter === 'week') return { from: todayStart - 6 * dayMs, to: todayStart + dayMs - 1 }
    if (dateFilter === 'month') {
      const [y, m] = selectedMonth.split('-').map(Number)
      const firstOfMonth = `${selectedMonth}-01`
      const nextMonth = m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, '0')}-01`
      return {
        from: new Date(`${firstOfMonth}T00:00:00+05:00`).getTime(),
        to: new Date(`${nextMonth}T00:00:00+05:00`).getTime() - 1,
      }
    }
    const f = new Date(`${customStart}T00:00:00+05:00`).getTime()
    const t = new Date(`${customEnd}T23:59:59+05:00`).getTime()
    return {
      from: Number.isFinite(f) ? f : todayStart,
      to: Number.isFinite(t) ? t : todayStart + dayMs - 1,
    }
  }, [dateFilter, selectedMonth, customStart, customEnd])

  const filteredReceipts = useMemo(
    () =>
      activeReceipts.filter(
        (r) => r.createdAt >= rangeBounds.from && r.createdAt <= rangeBounds.to,
      ),
    [activeReceipts, rangeBounds],
  )

  const outsideCashInRange = useMemo(
    () =>
      outsideEntries
        .filter(
          (e) =>
            e.paymentMode === 'Cash' &&
            e.purchaseCost !== null &&
            e.createdAt >= rangeBounds.from &&
            e.createdAt <= rangeBounds.to,
        )
        .reduce((s, e) => s + (e.purchaseCost || 0) * e.qty, 0),
    [outsideEntries, rangeBounds],
  )

  const kpis = useMemo(() => {
    const totalSale = filteredReceipts.reduce((s, r) => s + r.total, 0)
    const netProfit = filteredReceipts.reduce((s, r) => s + getReceiptProfit(r), 0)
    const totalBills = filteredReceipts.length
    const avgBill = totalBills > 0 ? Math.round(totalSale / totalBills) : 0
    // Cash/Account accurately account for Biyana advance paid & later balance settlements
    let cashSales = 0
    let accountSales = 0
    for (const r of filteredReceipts) {
      const hasAdvance = typeof r.advancePaid === 'number' && r.advancePaid > 0 && r.advancePaid < r.total
      const due = Math.max(0, r.remainingBalance ?? 0)
      if (r.balanceSettledAt && hasAdvance) {
        const adv = r.advancePaid!
        const remPaid = Math.max(0, r.total - adv)
        if (r.paymentMethod === 'Cash') cashSales += adv
        else accountSales += adv
        if (r.balanceSettledMethod === 'Cash') cashSales += remPaid
        else accountSales += remPaid
      } else {
        const paidNow = Math.max(0, r.total - due)
        if (r.paymentMethod === 'Cash') cashSales += paidNow
        else accountSales += paidNow
      }
    }
    const cashInHand = Math.max(0, cashSales - outsideCashInRange)
    return { totalSale, netProfit, totalBills, avgBill, cashSales, accountSales, cashInHand }
  }, [filteredReceipts, outsideCashInRange])

  // Flexible Sales & Profit Bar Chart Data (PKT days)
  const chartData = useMemo(() => {
    const dayMs = 86_400_000
    const count =
      chartSpan === 'custom'
        ? Math.min(31, Math.max(1, Math.round(chartCustomDays) || 7))
        : chartSpan
    const endDayStart = startOfPktDay(Date.now())
    const buckets: { key: string; label: string; fullDate: string; sale: number; profit: number }[] = []
    for (let i = count - 1; i >= 0; i--) {
      const start = endDayStart - i * dayMs
      const end = start + dayMs - 1
      const dayBills = activeReceipts.filter((r) => r.createdAt >= start && r.createdAt <= end)
      const dt = new Date(start + 12 * 3600_000) // Midday UTC avoids boundary shifts
      buckets.push({
        key: getPktDateKey(start),
        label:
          count <= 7
            ? dt.toLocaleDateString('en-GB', { timeZone: 'Asia/Karachi', day: 'numeric', month: 'short' })
            : dt.toLocaleDateString('en-GB', { timeZone: 'Asia/Karachi', day: 'numeric', month: 'numeric' }),
        fullDate: dt.toLocaleDateString('en-GB', {
          timeZone: 'Asia/Karachi',
          weekday: 'short',
          day: '2-digit',
          month: 'short',
        }),
        sale: dayBills.reduce((s, r) => s + r.total, 0),
        profit: dayBills.reduce((s, r) => s + getReceiptProfit(r), 0),
      })
    }
    const rawMax = Math.max(0, ...buckets.map((b) => Math.max(b.sale, Math.max(0, b.profit))))
    // Round Y-axis ceiling to a clean nice number
    const ceilMax =
      rawMax === 0
        ? 1000
        : rawMax <= 5000
          ? Math.ceil(rawMax / 1000) * 1000
          : rawMax <= 25000
            ? Math.ceil(rawMax / 5000) * 5000
            : Math.ceil(rawMax / 10000) * 10000
    const yTicks = [ceilMax, Math.round(ceilMax * 0.75), Math.round(ceilMax * 0.5), Math.round(ceilMax * 0.25), 0]
    return { buckets, ceilMax, yTicks }
  }, [activeReceipts, chartSpan, chartCustomDays])

  // Per-Salesman Commission & 150k Target Breakdown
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
      .map((s) => {
        const profitCommission = calcProfitCommission(s.profit)
        const target = calcTargetBonus(s.sale)
        return {
          ...s,
          profitCommission,
          target,
          totalEarning: profitCommission + target.bonus,
        }
      })
      .sort((a, b) => b.sale - a.sale)
  }, [filteredReceipts])

  // Item-wise breakdown for clicked salesman in selected date range
  const salesmanDrilldown = useMemo(() => {
    if (!selectedSalesman) return null
    const bills = filteredReceipts.filter((r) => (r.salesman || 'Staff') === selectedSalesman)
    const itemMap = new Map<
      string,
      {
        name: string
        qty: number
        saleTotal: number
        costTotal: number
        hasCost: boolean
        profit: number
      }
    >()
    let totalDiscounts = 0
    for (const r of bills) {
      totalDiscounts += r.discount || 0
      for (const it of r.items || []) {
        const key = `${it.itemId || it.name}__${it.price}__${it.purchaseCost ?? 'na'}`
        const cur = itemMap.get(key) || {
          name: it.name,
          qty: 0,
          saleTotal: 0,
          costTotal: 0,
          hasCost: false,
          profit: 0,
        }
        cur.qty += it.qty
        cur.saleTotal += it.price * it.qty
        if (typeof it.purchaseCost === 'number' && Number.isFinite(it.purchaseCost)) {
          cur.hasCost = true
          cur.costTotal += it.purchaseCost * it.qty
          cur.profit += (it.price - it.purchaseCost) * it.qty
        }
        itemMap.set(key, cur)
      }
    }
    const rows = Array.from(itemMap.values()).sort((a, b) => b.profit - a.profit || b.saleTotal - a.saleTotal)
    const summary = salesmanStats.find((s) => s.name === selectedSalesman)
    return { name: selectedSalesman, rows, billCount: bills.length, totalDiscounts, summary }
  }, [selectedSalesman, filteredReceipts, salesmanStats])

  // Pending Quick Alerts
  const pendingAlerts = useMemo(() => {
    const openComplaints = complaints.filter((c) => !c.deletedAt && c.status !== 'delivered').length
    const dadaNet = dadaAbuEntries.reduce((sum, e) => {
      if (e.rate === null || e.rate === undefined) return sum
      return sum + (e.direction === 'in' ? e.rate * e.qty : -e.rate * e.qty)
    }, 0)
    const outsideUdhaar = outsideEntries
      .filter((e) => e.paymentMode === 'Udhaar' && !e.settled && e.purchaseCost !== null)
      .reduce((s, e) => s + (e.purchaseCost || 0) * e.qty, 0)
    return { openComplaints, dadaNet, outsideUdhaar }
  }, [complaints, dadaAbuEntries, outsideEntries])

  // Stock Dashboard Metrics — FIXED Dead Stock logic (must be >= 30 days old since createdAt!)
  const stockStats = useMemo(() => {
    const lowStock = activeCatalog.filter((item) => {
      if (!item.stockByLocation) return false
      const total = getTotalItemStock(item.stockByLocation)
      const threshold = item.lowStockThreshold ?? defaultLowThreshold
      return total <= threshold
    })

    const totalStockValue = activeCatalog.reduce((sum, item) => {
      const qty = getTotalItemStock(item.stockByLocation)
      const unitVal = item.purchaseCost && item.purchaseCost > 0 ? item.purchaseCost : item.price
      return sum + qty * unitVal
    }, 0)

    const now = Date.now()
    const thirtyDaysMs = 30 * 86_400_000
    const soldCounts = new Map<string, { name: string; qty: number; revenue: number; lastSold: number; soldLast30: number }>()
    for (const r of activeReceipts) {
      const within30 = now - r.createdAt < thirtyDaysMs
      for (const it of r.items || []) {
        const key = it.itemId || it.name
        const cur = soldCounts.get(key) || { name: it.name, qty: 0, revenue: 0, lastSold: 0, soldLast30: 0 }
        cur.qty += it.qty
        cur.revenue += it.price * it.qty
        cur.lastSold = Math.max(cur.lastSold, r.createdAt)
        if (within30) cur.soldLast30 += it.qty
        soldCounts.set(key, cur)
      }
    }

    const topSelling = Array.from(soldCounts.values())
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 10)

    const deadStock = activeCatalog.filter((item) => {
      const createdAt = item.createdAt || item.updatedAt || 0
      // Newly added products (< 30 days old) must NEVER appear as Dead Stock
      if (!createdAt || now - createdAt < thirtyDaysMs) return false
      if (getTotalItemStock(item.stockByLocation) <= 0) return false
      const soldById = soldCounts.get(item.id)?.soldLast30 || 0
      const soldByName = soldCounts.get(item.name)?.soldLast30 || 0
      return soldById === 0 && soldByName === 0
    })

    return { lowStock, totalStockValue, topSelling, deadStock }
  }, [activeCatalog, activeReceipts, defaultLowThreshold])

  const activeBar = activeBarIdx !== null ? chartData.buckets[activeBarIdx] ?? null : null

  return (
    <div className="mx-auto w-full max-w-5xl space-y-4 px-4 pt-3 pb-24 lg:px-6 lg:py-5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-extrabold tracking-tight text-slate-900">
            Owner Dashboard &amp; Analytics
          </h2>
          <p className="text-xs text-slate-500">
            PIN-protected • Strict 500-slab profit commission &amp; 150k bonus tracking
          </p>
        </div>
        <button
          type="button"
          onClick={onLockDashboard}
          className="flex h-9 items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 text-xs font-bold text-amber-800"
        >
          <Lock className="h-3.5 w-3.5" />
          Lock PIN
        </button>
      </div>

      {/* Main / Stock Sub-tabs */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => setSubTab('main')}
          className={`flex h-10 items-center justify-center gap-1.5 rounded-2xl text-xs font-bold ${
            subTab === 'main' ? 'bg-[#146356] text-white' : 'border border-slate-200 bg-white text-slate-600'
          }`}
        >
          <BarChart3 className="h-4 w-4" />
          Sales &amp; Profit
        </button>
        <button
          type="button"
          onClick={() => setSubTab('stock')}
          className={`flex h-10 items-center justify-center gap-1.5 rounded-2xl text-xs font-bold ${
            subTab === 'stock' ? 'bg-[#146356] text-white' : 'border border-slate-200 bg-white text-slate-600'
          }`}
        >
          <Package className="h-4 w-4" />
          Stock Dashboard ({stockStats.lowStock.length} Low)
        </button>
      </div>

      {subTab === 'main' ? (
        <>
          {/* Date Filters + Multi-Month Selector + Custom Range Calendar */}
          <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
            {(
              [
                { id: 'today', label: 'Today' },
                { id: 'yesterday', label: 'Yesterday' },
                { id: 'week', label: 'This Week' },
                { id: 'month', label: 'Month' },
                { id: 'custom', label: 'Custom Range' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setDateFilter(f.id)}
                className={`h-8 shrink-0 rounded-full px-3.5 text-xs font-bold transition ${
                  dateFilter === f.id
                    ? 'bg-slate-900 text-white shadow-2xs'
                    : 'border border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {dateFilter === 'month' && (
            <div className="rounded-2xl border border-slate-200 bg-white p-3">
              <div className="mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Select Month (Past &amp; Current History)
              </div>
              <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
                {availableMonths.map((m) => (
                  <button
                    key={m.key}
                    type="button"
                    onClick={() => setSelectedMonth(m.key)}
                    className={`h-8 shrink-0 rounded-xl px-3 text-xs font-bold transition ${
                      selectedMonth === m.key
                        ? 'bg-[#146356] text-white shadow-2xs'
                        : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {dateFilter === 'custom' && (
            <div className="grid grid-cols-2 gap-2.5 rounded-2xl border border-slate-200 bg-white p-3">
              <div>
                <label className="mb-1 block text-[10px] font-bold uppercase text-slate-500">
                  From Date
                </label>
                <input
                  type="date"
                  value={customStart}
                  onChange={(e) => setCustomStart(e.target.value)}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold"
                />
              </div>
              <div>
                <label className="mb-1 block text-[10px] font-bold uppercase text-slate-500">
                  To Date
                </label>
                <input
                  type="date"
                  value={customEnd}
                  onChange={(e) => setCustomEnd(e.target.value)}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold"
                />
              </div>
            </div>
          )}

          {/* KPI Cards — Simplified Cash vs Account */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
            <div className="rounded-2xl border border-slate-200 bg-gradient-to-br from-white to-[#F6F4EE] p-3.5 shadow-2xs">
              <div className="flex items-center gap-1 text-[10.5px] font-bold uppercase text-slate-500">
                <Wallet className="h-3.5 w-3.5 text-[#146356]" />
                Total Sale
              </div>
              <div className="tabular-nums mt-1.5 text-lg font-extrabold text-slate-900">
                {formatRs(kpis.totalSale)}
              </div>
            </div>
            <div className="rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50 to-teal-50/60 p-3.5 shadow-2xs">
              <div className="flex items-center gap-1 text-[10.5px] font-bold uppercase text-emerald-800">
                <TrendingUp className="h-3.5 w-3.5" />
                Net Profit
              </div>
              <div className="tabular-nums mt-1.5 text-lg font-extrabold text-emerald-950">
                {formatRs(kpis.netProfit)}
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs">
              <div className="flex items-center gap-1 text-[10.5px] font-bold uppercase text-slate-500">
                <ReceiptText className="h-3.5 w-3.5 text-sky-600" />
                Total Bills
              </div>
              <div className="tabular-nums mt-1.5 text-lg font-extrabold text-slate-900">
                {kpis.totalBills}
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs">
              <div className="text-[10.5px] font-bold uppercase text-slate-500">Avg Bill</div>
              <div className="tabular-nums mt-1.5 text-lg font-extrabold text-slate-900">
                {formatRs(kpis.avgBill)}
              </div>
            </div>
            <div className="col-span-2 grid grid-cols-2 gap-2.5 sm:col-span-3 lg:col-span-5">
              <div className="rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50 to-white p-3.5 shadow-2xs">
                <div className="text-[10px] font-bold uppercase text-emerald-800">Shop Cash (Galla)</div>
                <div className="tabular-nums mt-1 text-base font-extrabold text-emerald-950 sm:text-lg">
                  {formatRs(kpis.cashInHand)}
                </div>
                <div className="mt-1 flex flex-wrap gap-1 text-[10px] font-bold">
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-emerald-800">
                    Range: {formatRs(kpis.cashSales)}
                  </span>
                  {darazBalance > 0 && (
                    <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-indigo-800">
                      Daraz: {formatRs(darazBalance)}
                    </span>
                  )}
                </div>
              </div>
              <div className="rounded-2xl border border-sky-200 bg-gradient-to-br from-sky-50 to-white p-3.5 shadow-2xs">
                <div className="text-[10px] font-bold uppercase text-sky-800">Account / Digital</div>
                <div className="tabular-nums mt-1 text-base font-extrabold text-sky-950 sm:text-lg">
                  {formatRs(accountBalances ? accountBalances.total : kpis.accountSales)}
                </div>
                <div className="mt-1 flex flex-wrap gap-1 text-[9.5px] font-bold">
                  <span className="rounded-full bg-sky-100 px-1.5 py-0.5 text-sky-900">
                    Bank: {formatCompactRs(accountBalances?.bank ?? kpis.accountSales)}
                  </span>
                  <span className="rounded-full bg-rose-100 px-1.5 py-0.5 text-rose-800">
                    JC: {formatCompactRs(accountBalances?.jazzcash ?? 0)}
                  </span>
                  <span className="rounded-full bg-emerald-100 px-1.5 py-0.5 text-emerald-800">
                    EP: {formatCompactRs(accountBalances?.easypaisa ?? 0)}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Close Day & Standalone Nightly WhatsApp Summary Actions */}
          {(onOpenCloseDay || onSendNightlyWhatsApp) && (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {onOpenCloseDay && (
                <button
                  type="button"
                  onClick={onOpenCloseDay}
                  className="flex h-11 items-center justify-center gap-2 rounded-2xl bg-slate-900 text-xs font-extrabold text-white shadow-sm hover:bg-slate-800"
                >
                  <Lock className="h-4 w-4" />
                  Close Day (4-Step Wizard)
                </button>
              )}
              {onSendNightlyWhatsApp && (
                <button
                  type="button"
                  onClick={onSendNightlyWhatsApp}
                  className="flex h-11 items-center justify-center gap-2 rounded-2xl bg-emerald-600 text-xs font-extrabold text-white shadow-sm hover:bg-emerald-700"
                >
                  <MessageCircle className="h-4 w-4" />
                  Send Nightly Summary (WhatsApp)
                </button>
              )}
            </div>
          )}

          {/* Upgraded Modern Gradient Sales & Profit Bar Chart */}
          <div className="rounded-3xl border border-slate-200 bg-gradient-to-b from-white via-white to-[#F8FAF9] p-4 shadow-sm sm:p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">
                  Sales &amp; Profit Analytics
                </h3>
                <p className="text-[10.5px] text-slate-500">
                  Tap or hover any day for full exact Rs. breakdown
                </p>
              </div>
              <div className="flex items-center gap-3 rounded-full bg-slate-100/80 px-3 py-1 text-[10.5px] font-bold">
                <span className="inline-flex items-center gap-1.5 text-[#146356]">
                  <span className="h-2.5 w-2.5 rounded-sm bg-gradient-to-t from-[#0D4F43] to-[#28A08B]" /> Sale
                </span>
                <span className="inline-flex items-center gap-1.5 text-amber-700">
                  <span className="h-2.5 w-2.5 rounded-sm bg-gradient-to-t from-amber-600 to-amber-300" /> Profit
                </span>
              </div>
            </div>

            {/* Day Span Selector */}
            <div className="no-scrollbar mb-3 flex items-center gap-1.5 overflow-x-auto pb-0.5">
              {([1, 2, 3, 4, 7, 'custom'] as ChartSpan[]).map((sp) => (
                <button
                  key={String(sp)}
                  type="button"
                  onClick={() => {
                    setChartSpan(sp)
                    setActiveBarIdx(null)
                  }}
                  className={`h-7 shrink-0 rounded-full px-3 text-[11px] font-bold transition ${
                    chartSpan === sp
                      ? 'bg-[#146356] text-white shadow-xs'
                      : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {sp === 'custom' ? 'Custom' : `${sp}d`}
                </button>
              ))}
              {chartSpan === 'custom' && (
                <div className="ml-1 flex shrink-0 items-center gap-1 text-[11px] font-bold text-slate-600">
                  <input
                    type="number"
                    min={1}
                    max={31}
                    value={chartCustomDays}
                    onChange={(e) =>
                      setChartCustomDays(Math.min(31, Math.max(1, parseInt(e.target.value, 10) || 1)))
                    }
                    className="tabular-nums h-7 w-14 rounded-lg border border-slate-300 bg-white px-2 text-center text-xs font-bold"
                  />
                  <span>days</span>
                </div>
              )}
            </div>

            {/* Interactive Active Tooltip Banner */}
            {activeBar && (
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#B8D2C8] bg-[#E2EFEA] px-3.5 py-2.5 text-xs shadow-2xs">
                <span className="font-extrabold text-[#1C211E]">{activeBar.fullDate}</span>
                <div className="flex items-center gap-4">
                  <span className="tabular-nums font-extrabold text-[#146356]">
                    Sale: {formatRs(activeBar.sale)}
                  </span>
                  <span className="tabular-nums font-extrabold text-amber-800">
                    Profit: {formatRs(activeBar.profit)}
                  </span>
                </div>
              </div>
            )}

            {/* Chart Area with crisp Y-axis + gradient rounded bars + exact Rs. value pills */}
            <div className="flex gap-2">
              <div className="flex h-52 w-12 shrink-0 flex-col justify-between pb-7 text-right font-mono text-[10px] font-bold text-slate-500">
                {chartData.yTicks.map((tick, idx) => (
                  <span key={`${tick}-${idx}`} className="tabular-nums leading-none">
                    {formatCompactRs(tick)}
                  </span>
                ))}
              </div>

              <div className="relative flex-1 overflow-x-auto pb-1">
                <div
                  className="relative flex h-52 items-end gap-2 border-b-[1.5px] border-l-[1.5px] border-slate-300 px-2 pb-7"
                  style={{
                    minWidth: chartData.buckets.length > 7 ? `${chartData.buckets.length * 64}px` : '100%',
                  }}
                >
                  <div className="pointer-events-none absolute inset-x-0 top-0 bottom-7 flex flex-col justify-between">
                    {chartData.yTicks.slice(0, -1).map((_, idx) => (
                      <div key={idx} className="w-full border-t border-dashed border-slate-200/90" />
                    ))}
                  </div>

                  {chartData.buckets.map((b, idx) => {
                    const salePct = Math.round((b.sale / chartData.ceilMax) * 100)
                    const profitPct = Math.round((Math.max(0, b.profit) / chartData.ceilMax) * 100)
                    const isActive = activeBarIdx === idx
                    return (
                      <button
                        key={b.key}
                        type="button"
                        onClick={() => setActiveBarIdx(isActive ? null : idx)}
                        onMouseEnter={() => setActiveBarIdx(idx)}
                        className={`relative z-10 flex h-full flex-1 flex-col items-center justify-end rounded-xl px-1 transition ${
                          isActive ? 'bg-[#E2EFEA]/65 ring-1 ring-[#B8D2C8]' : 'hover:bg-slate-100/60'
                        }`}
                      >
                        <div className="flex h-full w-full items-end justify-center gap-1.5 pt-6">
                          {/* Sale Gradient Bar */}
                          <div className="flex h-full flex-col items-center justify-end">
                            {b.sale > 0 && (
                              <span className="tabular-nums mb-1 whitespace-nowrap rounded bg-[#E2EFEA] px-1 py-px text-[8.5px] font-extrabold text-[#146356]">
                                {formatCompactRs(b.sale)}
                              </span>
                            )}
                            <div
                              style={{ height: `${b.sale > 0 ? Math.max(5, salePct) : 0}%` }}
                              className="w-4 rounded-t-lg bg-gradient-to-t from-[#0D4F43] via-[#146356] to-[#2FA891] shadow-xs transition-all duration-300 sm:w-6"
                            />
                          </div>
                          {/* Profit Gradient Bar */}
                          <div className="flex h-full flex-col items-center justify-end">
                            {b.profit > 0 && (
                              <span className="tabular-nums mb-1 whitespace-nowrap rounded bg-amber-100 px-1 py-px text-[8.5px] font-extrabold text-amber-800">
                                {formatCompactRs(b.profit)}
                              </span>
                            )}
                            <div
                              style={{ height: `${b.profit > 0 ? Math.max(5, profitPct) : 0}%` }}
                              className="w-4 rounded-t-lg bg-gradient-to-t from-amber-600 via-amber-500 to-amber-300 shadow-xs transition-all duration-300 sm:w-6"
                            />
                          </div>
                        </div>
                        <span className="absolute -bottom-6 whitespace-nowrap text-[10px] font-bold text-slate-600">
                          {b.label}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Quick Pending Alerts */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <button
              type="button"
              onClick={() => onNavigateTab('complaints')}
              className="flex items-center justify-between rounded-2xl border border-rose-200 bg-rose-50/70 p-3.5 text-left"
            >
              <div>
                <div className="flex items-center gap-1 text-[10.5px] font-bold uppercase text-rose-800">
                  <Wrench className="h-3.5 w-3.5" /> Breakage / Complaints
                </div>
                <div className="tabular-nums mt-1 text-base font-extrabold text-rose-950">
                  {pendingAlerts.openComplaints} Open
                </div>
              </div>
              <span className="text-[11px] font-bold text-rose-700">Open →</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('dada_abu')}
              className="flex items-center justify-between rounded-2xl border border-amber-200 bg-amber-50/70 p-3.5 text-left"
            >
              <div>
                <div className="flex items-center gap-1 text-[10.5px] font-bold uppercase text-amber-900">
                  <BookOpen className="h-3.5 w-3.5" /> Dada Abu Khata
                </div>
                <div className="tabular-nums mt-1 text-base font-extrabold text-amber-950">
                  {pendingAlerts.dadaNet === 0
                    ? 'Rs. 0'
                    : `${formatRs(Math.abs(pendingAlerts.dadaNet))} ${pendingAlerts.dadaNet > 0 ? 'Pay' : 'Rec'}`}
                </div>
              </div>
              <span className="text-[11px] font-bold text-amber-800">Open →</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('outside_khata')}
              className="flex items-center justify-between rounded-2xl border border-sky-200 bg-sky-50/70 p-3.5 text-left"
            >
              <div>
                <div className="flex items-center gap-1 text-[10.5px] font-bold uppercase text-sky-900">
                  <Store className="h-3.5 w-3.5" /> Outside Udhaar
                </div>
                <div className="tabular-nums mt-1 text-base font-extrabold text-sky-950">
                  {formatRs(pendingAlerts.outsideUdhaar)}
                </div>
              </div>
              <span className="text-[11px] font-bold text-sky-800">Open →</span>
            </button>
          </div>

          {/* Clickable Per-Salesman Table with Item-Wise Profit Drill-Down */}
          <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-2xs">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">
                  Salesman Performance, Commission &amp; 150k Target
                </h3>
                <p className="text-[11px] text-slate-500">
                  Tap any salesman to inspect item-wise Qty, Sale, Cost &amp; exact Profit
                </p>
              </div>
            </div>

            {salesmanStats.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">No sales in selected date range.</p>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {salesmanStats.map((s) => (
                  <button
                    key={s.name}
                    type="button"
                    onClick={() => setSelectedSalesman(s.name)}
                    className="block w-full rounded-2xl border border-slate-200 bg-[#F6F4EE]/60 p-3.5 text-left transition hover:border-[#146356] hover:bg-[#E2EFEA]/40 active:scale-[0.99]"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-1.5 text-sm font-extrabold text-slate-900">
                          <span>{s.name}</span>
                          <ChevronRight className="h-4 w-4 text-[#146356]" />
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {s.bills} bills • Sale <strong>{formatRs(s.sale)}</strong> • Profit{' '}
                          <strong className="text-emerald-700">{formatRs(s.profit)}</strong>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-[10px] font-bold uppercase text-slate-500">Total Earning</div>
                        <div className="tabular-nums text-base font-extrabold text-[#146356]">
                          {formatRs(s.totalEarning)}
                        </div>
                        <div className="text-[10px] font-semibold text-slate-500">
                          Comm {formatRs(s.profitCommission)}
                          {s.target.achieved ? ` + Bonus ${formatRs(s.target.bonus)}` : ''}
                        </div>
                      </div>
                    </div>

                    {/* 150k Target Progress Bar */}
                    <div className="mt-2.5">
                      <div className="mb-1 flex items-center justify-between text-[10.5px] font-bold">
                        <span className="inline-flex items-center gap-1 text-slate-600">
                          <Target className="h-3 w-3 text-[#146356]" />
                          150k Target ({s.target.progressPct}%)
                        </span>
                        <span className={s.target.achieved ? 'text-emerald-700' : 'text-slate-500'}>
                          {s.target.achieved
                            ? `Achieved! +${formatRs(s.target.bonus)} (+Rs. 10/1k)`
                            : `${formatRs(s.target.remaining)} left of ${formatRs(SALES_TARGET_AMOUNT)}`}
                        </span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
                        <div
                          style={{ width: `${s.target.progressPct}%` }}
                          className={`h-full rounded-full transition-all ${
                            s.target.achieved ? 'bg-emerald-600' : 'bg-[#146356]'
                          }`}
                        />
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </>
      ) : (
        /* Stock Dashboard Sub-Tab */
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div className="rounded-2xl border border-rose-200 bg-rose-50 p-3.5">
              <div className="text-[10.5px] font-bold uppercase text-rose-800">Low Stock Alerts</div>
              <div className="tabular-nums mt-1 text-xl font-extrabold text-rose-950">
                {stockStats.lowStock.length}
              </div>
            </div>
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5">
              <div className="text-[10.5px] font-bold uppercase text-emerald-800">Total Stock Value</div>
              <div className="tabular-nums mt-1 text-lg font-extrabold text-emerald-950">
                {formatRs(stockStats.totalStockValue)}
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-3.5">
              <div className="text-[10.5px] font-bold uppercase text-slate-500">Active Products</div>
              <div className="tabular-nums mt-1 text-xl font-extrabold text-slate-900">
                {activeCatalog.length}
              </div>
            </div>
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3.5">
              <div className="text-[10.5px] font-bold uppercase text-amber-800">Dead Stock (30d+)</div>
              <div className="tabular-nums mt-1 text-xl font-extrabold text-amber-950">
                {stockStats.deadStock.length}
              </div>
            </div>
          </div>

          {/* Smart "Godown se Mangwa Lein" Alert */}
          <div className="rounded-3xl border border-amber-200 bg-amber-50/60 p-4">
            <h3 className="mb-2 flex items-center gap-1.5 text-sm font-extrabold text-amber-900">
              <AlertTriangle className="h-4 w-4" /> Godown se Mangwa Lein
            </h3>
            {catalog.filter((i) => !i.deletedAt && getSmartStockStatus(i, defaultLowThreshold).isGodownAlert).length === 0 ? (
              <p className="text-xs text-amber-800/80">All Main Shop items are well stocked vs Godown.</p>
            ) : (
              <div className="space-y-1.5">
                {catalog
                  .filter((i) => !i.deletedAt && getSmartStockStatus(i, defaultLowThreshold).isGodownAlert)
                  .map((i) => {
                    const st = getSmartStockStatus(i, defaultLowThreshold)
                    return (
                      <div key={i.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white px-3 py-2 text-xs">
                        <span className="font-bold text-slate-900">{i.name}</span>
                        <span className="font-extrabold text-amber-800">
                          Main: {st.main} • Godown: {st.godown} — mangwa lein!
                        </span>
                      </div>
                    )
                  })}
              </div>
            )}
          </div>

          {/* Low Stock Alerts */}
          <div className="rounded-3xl border border-slate-200 bg-white p-4">
            <h3 className="mb-2 flex items-center gap-1.5 text-sm font-extrabold text-rose-700">
              <AlertTriangle className="h-4 w-4" /> True Low Stock / Reorder (M+G)
            </h3>
            {stockStats.lowStock.length === 0 ? (
              <p className="text-xs text-slate-500">All tracked items have healthy stock.</p>
            ) : (
              <div className="space-y-1.5">
                {stockStats.lowStock.map((i) => (
                  <div
                    key={i.id}
                    className="flex items-center justify-between rounded-xl bg-rose-50 px-3 py-2 text-xs"
                  >
                    <span className="font-bold text-slate-900">{i.name}</span>
                    <span className="tabular-nums font-extrabold text-rose-700">
                      {getTotalItemStock(i.stockByLocation)} left
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Top Selling Products */}
          <div className="rounded-3xl border border-slate-200 bg-white p-4">
            <h3 className="mb-2 text-sm font-extrabold text-slate-900">Top Selling Products</h3>
            {stockStats.topSelling.length === 0 ? (
              <p className="text-xs text-slate-500">No sales recorded yet.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {stockStats.topSelling.map((p) => (
                  <div key={p.name} className="flex items-center justify-between py-2 text-xs">
                    <span className="font-bold text-slate-800">{p.name}</span>
                    <span className="tabular-nums font-semibold text-[#146356]">
                      {p.qty} pcs • {formatRs(p.revenue)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Slow / Dead Stock (STRICTLY >= 30 days old since createdAt AND 0 sales in last 30d) */}
          <div className="rounded-3xl border border-slate-200 bg-white p-4">
            <h3 className="mb-1 text-sm font-extrabold text-amber-800">
              Slow / Dead Stock (30+ Days Old, 0 Sales in Last 30 Days)
            </h3>
            <p className="mb-2 text-[10.5px] text-slate-500">
              Newly added items (&lt; 30 days old) are excluded automatically.
            </p>
            {stockStats.deadStock.length === 0 ? (
              <p className="text-xs text-slate-500">No dead stock detected.</p>
            ) : (
              <div className="space-y-1.5">
                {stockStats.deadStock.slice(0, 30).map((i) => (
                  <div
                    key={i.id}
                    className="flex items-center justify-between rounded-xl bg-amber-50 px-3 py-2 text-xs"
                  >
                    <span className="font-bold text-slate-900">{i.name}</span>
                    <span className="tabular-nums font-bold text-amber-900">
                      {getTotalItemStock(i.stockByLocation)} in stock
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Salesman Item-Wise Profit Drill-Down Modal */}
      {salesmanDrilldown && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/55 backdrop-blur-[2px] sm:items-center sm:p-4"
          onClick={() => setSelectedSalesman(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`${salesmanDrilldown.name} item-wise profit breakdown`}
            className="animate-slide-up flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  {salesmanDrilldown.name} — Item-Wise Profit
                </h3>
                <p className="text-xs text-slate-500">
                  {salesmanDrilldown.billCount} bill(s) in selected date range
                  {salesmanDrilldown.totalDiscounts > 0
                    ? ` • Total Discounts: ${formatRs(salesmanDrilldown.totalDiscounts)}`
                    : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedSalesman(null)}
                aria-label="Close drill-down"
                className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {salesmanDrilldown.summary && (
              <div className="grid grid-cols-3 gap-2 border-b border-slate-100 bg-[#F6F4EE] px-5 py-3 text-xs">
                <div>
                  <div className="text-[10px] font-bold uppercase text-slate-500">Sale</div>
                  <div className="tabular-nums font-extrabold text-slate-900">
                    {formatRs(salesmanDrilldown.summary.sale)}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase text-emerald-700">Net Profit</div>
                  <div className="tabular-nums font-extrabold text-emerald-800">
                    {formatRs(salesmanDrilldown.summary.profit)}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase text-[#146356]">Commission</div>
                  <div className="tabular-nums font-extrabold text-[#146356]">
                    {formatRs(salesmanDrilldown.summary.profitCommission)}
                  </div>
                </div>
              </div>
            )}

            <div className="flex-1 overflow-y-auto p-4">
              {salesmanDrilldown.rows.length === 0 ? (
                <p className="py-8 text-center text-xs text-slate-500">No items sold in this period.</p>
              ) : (
                <div className="overflow-x-auto rounded-2xl border border-slate-200">
                  <table className="w-full min-w-[460px] text-left text-xs">
                    <thead className="bg-slate-50 text-[10.5px] font-bold uppercase text-slate-500">
                      <tr>
                        <th className="px-3 py-2.5">Item</th>
                        <th className="px-2 py-2.5 text-center">Qty</th>
                        <th className="px-2 py-2.5 text-right">Sale</th>
                        <th className="px-2 py-2.5 text-right">Cost</th>
                        <th className="px-3 py-2.5 text-right">Profit</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {salesmanDrilldown.rows.map((row, i) => (
                        <tr key={`${row.name}-${i}`} className="hover:bg-slate-50/70">
                          <td className="px-3 py-2.5 font-bold text-slate-900">{row.name}</td>
                          <td className="tabular-nums px-2 py-2.5 text-center font-bold text-slate-700">
                            {row.qty}
                          </td>
                          <td className="tabular-nums px-2 py-2.5 text-right font-semibold text-slate-800">
                            {formatRs(row.saleTotal)}
                          </td>
                          <td className="tabular-nums px-2 py-2.5 text-right text-slate-500">
                            {row.hasCost ? formatRs(row.costTotal) : '—'}
                          </td>
                          <td
                            className={`tabular-nums px-3 py-2.5 text-right font-extrabold ${
                              !row.hasCost
                                ? 'text-slate-400'
                                : row.profit >= 0
                                  ? 'text-emerald-700'
                                  : 'text-rose-700'
                            }`}
                          >
                            {row.hasCost ? formatRs(row.profit) : 'No cost'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

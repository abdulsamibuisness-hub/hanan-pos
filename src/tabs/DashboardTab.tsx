import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  Lock,
  Package,
  ReceiptText,
  Store,
  Target,
  TrendingUp,
  Wallet,
  Wrench,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { formatRs } from '../lib/format'
import {
  SALES_TARGET_AMOUNT,
  calcProfitCommission,
  calcTargetBonus,
  getTotalItemStock,
} from '../lib/modulesStore'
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
  onNavigateTab: (tab: TabId) => void
  onLockDashboard: () => void
}

type DateFilter = 'today' | 'yesterday' | 'week' | 'month' | 'custom'

function startOfLocalDay(ts: number): number {
  const d = new Date(ts)
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}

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
  onNavigateTab,
  onLockDashboard,
}: DashboardTabProps) {
  const [subTab, setSubTab] = useState<'main' | 'stock'>('main')
  const [dateFilter, setDateFilter] = useState<DateFilter>('today')
  const [customStart, setCustomStart] = useState(() => new Date().toISOString().slice(0, 10))
  const [customEnd, setCustomEnd] = useState(() => new Date().toISOString().slice(0, 10))

  const activeReceipts = useMemo(() => receipts.filter((r) => !r.deletedAt), [receipts])
  const activeCatalog = useMemo(() => catalog.filter((i) => !i.deletedAt), [catalog])

  const rangeBounds = useMemo(() => {
    const todayStart = startOfLocalDay(Date.now())
    const dayMs = 86_400_000
    if (dateFilter === 'today') return { from: todayStart, to: todayStart + dayMs - 1 }
    if (dateFilter === 'yesterday') return { from: todayStart - dayMs, to: todayStart - 1 }
    if (dateFilter === 'week') return { from: todayStart - 6 * dayMs, to: todayStart + dayMs - 1 }
    if (dateFilter === 'month') {
      const d = new Date()
      d.setDate(1)
      d.setHours(0, 0, 0, 0)
      return { from: d.getTime(), to: todayStart + dayMs - 1 }
    }
    const f = new Date(customStart + 'T00:00:00').getTime()
    const t = new Date(customEnd + 'T23:59:59').getTime()
    return { from: Number.isFinite(f) ? f : todayStart, to: Number.isFinite(t) ? t : todayStart + dayMs - 1 }
  }, [dateFilter, customStart, customEnd])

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
            e.createdAt >= rangeBounds.from &&
            e.createdAt <= rangeBounds.to,
        )
        .reduce((s, e) => s + e.purchaseCost * e.qty, 0),
    [outsideEntries, rangeBounds],
  )

  const kpis = useMemo(() => {
    const totalSale = filteredReceipts.reduce((s, r) => s + r.total, 0)
    const netProfit = filteredReceipts.reduce((s, r) => s + getReceiptProfit(r), 0)
    const totalBills = filteredReceipts.length
    const avgBill = totalBills > 0 ? Math.round(totalSale / totalBills) : 0
    const cashSales = filteredReceipts
      .filter((r) => r.paymentMethod === 'Cash')
      .reduce((s, r) => s + r.total, 0)
    const digitalSales = filteredReceipts
      .filter((r) => r.paymentMethod !== 'Cash')
      .reduce((s, r) => s + r.total, 0)
    const cashInHand = Math.max(0, cashSales - outsideCashInRange)
    return { totalSale, netProfit, totalBills, avgBill, cashSales, digitalSales, cashInHand }
  }, [filteredReceipts, outsideCashInRange])

  // 7-Day Sales & Profit Chart Data
  const sevenDayData = useMemo(() => {
    const todayStart = startOfLocalDay(Date.now())
    const dayMs = 86_400_000
    const buckets: { label: string; sale: number; profit: number }[] = []
    for (let i = 6; i >= 0; i--) {
      const start = todayStart - i * dayMs
      const end = start + dayMs - 1
      const dayBills = activeReceipts.filter((r) => r.createdAt >= start && r.createdAt <= end)
      const dt = new Date(start)
      buckets.push({
        label: dt.toLocaleDateString('en-PK', { weekday: 'short' }),
        sale: dayBills.reduce((s, r) => s + r.total, 0),
        profit: dayBills.reduce((s, r) => s + getReceiptProfit(r), 0),
      })
    }
    const maxVal = Math.max(1, ...buckets.map((b) => Math.max(b.sale, b.profit)))
    return { buckets, maxVal }
  }, [activeReceipts])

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

  // Pending Quick Alerts
  const pendingAlerts = useMemo(() => {
    const openComplaints = complaints.filter((c) => !c.deletedAt && c.status !== 'delivered').length
    const dadaNet = dadaAbuEntries.reduce((sum, e) => {
      if (e.rate === null || e.rate === undefined) return sum
      return sum + (e.direction === 'in' ? e.rate * e.qty : -e.rate * e.qty)
    }, 0)
    const outsideUdhaar = outsideEntries
      .filter((e) => e.paymentMode === 'Udhaar' && !e.settled)
      .reduce((s, e) => s + e.purchaseCost * e.qty, 0)
    return { openComplaints, dadaNet, outsideUdhaar }
  }, [complaints, dadaAbuEntries, outsideEntries])

  // Stock Dashboard Metrics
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
    const soldCounts = new Map<string, { name: string; qty: number; revenue: number; lastSold: number }>()
    for (const r of activeReceipts) {
      for (const it of r.items || []) {
        const key = it.itemId || it.name
        const cur = soldCounts.get(key) || { name: it.name, qty: 0, revenue: 0, lastSold: 0 }
        cur.qty += it.qty
        cur.revenue += it.price * it.qty
        cur.lastSold = Math.max(cur.lastSold, r.createdAt)
        soldCounts.set(key, cur)
      }
    }

    const topSelling = Array.from(soldCounts.values())
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 10)

    const deadStock = activeCatalog.filter((item) => {
      const soldById = soldCounts.get(item.id)
      const soldByName = soldCounts.get(item.name)
      const last = Math.max(soldById?.lastSold || 0, soldByName?.lastSold || 0)
      return getTotalItemStock(item.stockByLocation) > 0 && now - last > thirtyDaysMs
    })

    return { lowStock, totalStockValue, topSelling, deadStock }
  }, [activeCatalog, activeReceipts, defaultLowThreshold])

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
          {/* Date Filters */}
          <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
            {(
              [
                { id: 'today', label: 'Today' },
                { id: 'yesterday', label: 'Yesterday' },
                { id: 'week', label: 'This Week' },
                { id: 'month', label: 'This Month' },
                { id: 'custom', label: 'Custom Date' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setDateFilter(f.id)}
                className={`h-8 shrink-0 rounded-full px-3.5 text-xs font-bold ${
                  dateFilter === f.id ? 'bg-slate-900 text-white' : 'border border-slate-200 bg-white text-slate-600'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {dateFilter === 'custom' && (
            <div className="grid grid-cols-2 gap-2 rounded-2xl border border-slate-200 bg-white p-3">
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="h-10 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold"
              />
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="h-10 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold"
              />
            </div>
          )}

          {/* KPI Cards */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
            <div className="rounded-2xl border border-slate-200 bg-white p-3.5">
              <div className="flex items-center gap-1 text-[10.5px] font-bold uppercase text-slate-500">
                <Wallet className="h-3.5 w-3.5 text-[#146356]" />
                Total Sale
              </div>
              <div className="tabular-nums mt-1.5 text-lg font-extrabold text-slate-900">
                {formatRs(kpis.totalSale)}
              </div>
            </div>
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3.5">
              <div className="flex items-center gap-1 text-[10.5px] font-bold uppercase text-emerald-800">
                <TrendingUp className="h-3.5 w-3.5" />
                Net Profit
              </div>
              <div className="tabular-nums mt-1.5 text-lg font-extrabold text-emerald-950">
                {formatRs(kpis.netProfit)}
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-3.5">
              <div className="flex items-center gap-1 text-[10.5px] font-bold uppercase text-slate-500">
                <ReceiptText className="h-3.5 w-3.5 text-sky-600" />
                Total Bills
              </div>
              <div className="tabular-nums mt-1.5 text-lg font-extrabold text-slate-900">
                {kpis.totalBills}
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-3.5">
              <div className="text-[10.5px] font-bold uppercase text-slate-500">Avg Bill</div>
              <div className="tabular-nums mt-1.5 text-lg font-extrabold text-slate-900">
                {formatRs(kpis.avgBill)}
              </div>
            </div>
            <div className="col-span-2 rounded-2xl border border-slate-200 bg-white p-3.5 sm:col-span-1">
              <div className="text-[10.5px] font-bold uppercase text-slate-500">Cash vs Card/Trf</div>
              <div className="tabular-nums mt-1 text-xs font-extrabold text-emerald-800">
                Cash: {formatRs(kpis.cashInHand)}
              </div>
              <div className="tabular-nums text-[10.5px] font-semibold text-slate-500">
                Card/Trf: {formatRs(kpis.digitalSales)}
              </div>
              {outsideCashInRange > 0 && (
                <div className="tabular-nums text-[10px] font-bold text-rose-600">
                  − Outside Cash: {formatRs(outsideCashInRange)}
                </div>
              )}
            </div>
          </div>

          {/* 7-Day Sales & Profit Bar Chart */}
          <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-2xs">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-900">7-Day Sales &amp; Profit</h3>
              <div className="flex items-center gap-3 text-[10.5px] font-bold">
                <span className="inline-flex items-center gap-1 text-[#146356]">
                  <span className="h-2.5 w-2.5 rounded-sm bg-[#146356]" /> Sale
                </span>
                <span className="inline-flex items-center gap-1 text-amber-600">
                  <span className="h-2.5 w-2.5 rounded-sm bg-amber-500" /> Profit
                </span>
              </div>
            </div>
            <div className="grid grid-cols-7 items-end gap-2 pt-2">
              {sevenDayData.buckets.map((b) => (
                <div key={b.label} className="flex flex-col items-center gap-1">
                  <div className="flex h-28 w-full items-end justify-center gap-1">
                    <div
                      title={`Sale: ${formatRs(b.sale)}`}
                      style={{ height: `${Math.max(4, Math.round((b.sale / sevenDayData.maxVal) * 100))}%` }}
                      className="w-3 rounded-t-md bg-[#146356] transition-all"
                    />
                    <div
                      title={`Profit: ${formatRs(b.profit)}`}
                      style={{ height: `${Math.max(2, Math.round((Math.max(0, b.profit) / sevenDayData.maxVal) * 100))}%` }}
                      className="w-3 rounded-t-md bg-amber-500 transition-all"
                    />
                  </div>
                  <span className="text-[10px] font-bold text-slate-500">{b.label}</span>
                </div>
              ))}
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

          {/* Per-Salesman Table with Strict 500-Slab Profit Commission & 150k Target */}
          <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-2xs">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">
                  Salesman Performance, Commission &amp; 150k Target
                </h3>
                <p className="text-[11px] text-slate-500">
                  Strict 500-slab profit commission: <code>floor(Profit / 500) × Rs. 25</code> • Target Rs. 150,000 = +Rs. 1,500 Bonus
                </p>
              </div>
            </div>

            {salesmanStats.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">No sales in selected date range.</p>
            ) : (
              <div className="space-y-3">
                {salesmanStats.map((s) => (
                  <div key={s.name} className="rounded-2xl border border-slate-200 bg-[#F6F4EE]/60 p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-sm font-extrabold text-slate-900">{s.name}</div>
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
                          {s.target.achieved ? ' + Bonus Rs. 1,500' : ''}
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
                            ? 'Achieved! +Rs. 1,500'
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
                  </div>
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
              <div className="text-[10.5px] font-bold uppercase text-amber-800">Dead Stock (30d)</div>
              <div className="tabular-nums mt-1 text-xl font-extrabold text-amber-950">
                {stockStats.deadStock.length}
              </div>
            </div>
          </div>

          {/* Low Stock Alerts */}
          <div className="rounded-3xl border border-slate-200 bg-white p-4">
            <h3 className="mb-2 flex items-center gap-1.5 text-sm font-extrabold text-rose-700">
              <AlertTriangle className="h-4 w-4" /> Low Stock Alerts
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

          {/* Slow / Dead Stock */}
          <div className="rounded-3xl border border-slate-200 bg-white p-4">
            <h3 className="mb-2 text-sm font-extrabold text-amber-800">
              Slow / Dead Stock (No Sale in 30 Days)
            </h3>
            {stockStats.deadStock.length === 0 ? (
              <p className="text-xs text-slate-500">No dead stock detected.</p>
            ) : (
              <div className="space-y-1.5">
                {stockStats.deadStock.slice(0, 20).map((i) => (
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
    </div>
  )
}

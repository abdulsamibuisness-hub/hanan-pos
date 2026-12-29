import {
  ChevronLeft,
  ChevronRight,
  Clock,
  ReceiptText,
  Search,
  Target,
  TrendingUp,
  User,
  Wallet,
  X,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { StatusBadge } from '../components/StatusBadge'
import { ReceiptPreviewModal } from '../components/modals/ReceiptPreviewModal'
import { formatDateTime, formatRs, getPktDateKey, matchesSearchQuery, startOfPktDay } from '../lib/format'
import type { PaymentMethod, Receipt, ShopSettings } from '../types'

interface StaffEarningsSummary {
  todaySales: number
  todayCommission: number
  monthSales: number
  targetPct: number
  targetAchieved: boolean
  targetBonus: number
  totalEarning: number
}

interface ReceiptsTabProps {
  receipts: Receipt[]
  settings: ShopSettings
  isOwner?: boolean
  isStaff?: boolean
  staffUid?: string
  staffSalesmanName?: string
  staffEarnings?: StaffEarningsSummary | null
  isCloudSynced?: boolean
  pendingApprovalCount?: number
  onOpenApprovals?: () => void
  onReprint: (receipt: Receipt) => void
  onApproveAndPrint?: (receipt: Receipt) => void
  onEditReceipt?: (receipt: Receipt) => void
  onCopyBill?: (receipt: Receipt) => void
  onSettleBalance?: (receipt: Receipt, method: PaymentMethod) => void
  onReshare: (receipt: Receipt, node: HTMLElement | null) => void
  onDeleteReceipt?: (id: string) => void
}

type DateScope = 'today' | 'yesterday' | 'day_before' | 'custom' | 'all'
type HistoryFilter = 'all' | 'pending' | 'balance_due' | 'printed' | 'shared'

export function ReceiptsTab({
  receipts,
  settings,
  isOwner = false,
  isStaff = false,
  staffUid,
  staffSalesmanName,
  staffEarnings = null,
  isCloudSynced = false,
  pendingApprovalCount = 0,
  onOpenApprovals,
  onReprint,
  onApproveAndPrint,
  onEditReceipt,
  onCopyBill,
  onSettleBalance,
  onReshare,
  onDeleteReceipt,
}: ReceiptsTabProps) {
  const [search, setSearch] = useState('')
  const [dateScope, setDateScope] = useState<DateScope>('today')
  const [customDate, setCustomDate] = useState(() => getPktDateKey(Date.now()))
  const [filter, setFilter] = useState<HistoryFilter>('all')
  const [selectedId, setSelectedId] = useState<string | null>(null)

  // Strict UI-level isolation: staff can ONLY see their own receipts!
  const activeReceipts = useMemo(() => {
    const nonDeleted = receipts.filter((r) => !r.deletedAt)
    if (!isStaff) return nonDeleted
    const myName = (staffSalesmanName || '').trim().toLowerCase()
    return nonDeleted.filter((r) => {
      if (staffUid && r.createdByUid) {
        return r.createdByUid === staffUid
      }
      if (myName) {
        return (r.salesman || '').trim().toLowerCase() === myName
      }
      return false
    })
  }, [receipts, isStaff, staffUid, staffSalesmanName])

  const selectedReceipt = useMemo(
    () => activeReceipts.find((r) => r.id === selectedId) ?? null,
    [activeReceipts, selectedId],
  )

  const dateKeys = useMemo(() => {
    const todayStart = startOfPktDay(Date.now())
    const dayMs = 86_400_000
    return {
      today: getPktDateKey(todayStart),
      yesterday: getPktDateKey(todayStart - dayMs),
      dayBefore: getPktDateKey(todayStart - 2 * dayMs),
    }
  }, [])

  const scopedReceipts = useMemo(() => {
    if (dateScope === 'all') return activeReceipts
    const targetKey =
      dateScope === 'today'
        ? dateKeys.today
        : dateScope === 'yesterday'
          ? dateKeys.yesterday
          : dateScope === 'day_before'
            ? dateKeys.dayBefore
            : customDate
    return activeReceipts.filter((r) => getPktDateKey(r.createdAt) === targetKey)
  }, [activeReceipts, dateScope, dateKeys, customDate])

  const pendingBalanceCount = useMemo(
    () => activeReceipts.filter((r) => (r.remainingBalance ?? 0) > 0).length,
    [activeReceipts],
  )

  const scopeStats = useMemo(() => {
    const bills = scopedReceipts.filter(
      (r) => !isStaff || (r.status !== 'Rejected' && r.status !== 'Pending Approval'),
    )
    const sales = bills.reduce((s, r) => s + r.total, 0)
    const count = bills.length
    const avg = count > 0 ? Math.round(sales / count) : 0
    const byMap = new Map<string, { name: string; sales: number; count: number }>()
    if (!isStaff) {
      for (const r of bills) {
        const key = r.salesman || 'Staff'
        const cur = byMap.get(key) || { name: key, sales: 0, count: 0 }
        cur.sales += r.total
        cur.count += 1
        byMap.set(key, cur)
      }
    }
    const bySalesman = Array.from(byMap.values()).sort((a, b) => b.sales - a.sales)
    return { sales, count, avg, bySalesman }
  }, [scopedReceipts, isStaff])

  const visiblePendingCount = useMemo(
    () => activeReceipts.filter((r) => r.status === 'Pending Approval').length,
    [activeReceipts],
  )

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    const baseList =
      filter === 'balance_due'
        ? activeReceipts.filter((r) => (r.remainingBalance ?? 0) > 0)
        : filter === 'pending'
          ? activeReceipts.filter((r) => r.status === 'Pending Approval')
          : scopedReceipts
    return [...baseList]
      .sort((a, b) => b.createdAt - a.createdAt)
      .filter((r) => {
        if (filter === 'printed' && r.status !== 'Printed (LAN)' && r.status !== 'Sent to Print')
          return false
        if (filter === 'shared' && r.status !== 'Shared') return false
        if (!q) return true
        return matchesSearchQuery(
          [
            r.invoiceNumber,
            r.customerName,
            r.salesman,
            r.paymentMethod,
            r.transferChannel,
            r.total,
            ...(Array.isArray(r.items) ? r.items.map((i) => i.name) : []),
          ],
          q,
        )
      })
  }, [activeReceipts, scopedReceipts, search, filter])

  const scopeLabel =
    dateScope === 'today'
      ? isStaff
        ? 'My Today'
        : 'Today'
      : dateScope === 'yesterday'
        ? 'Kal'
        : dateScope === 'day_before'
          ? 'Parson'
          : dateScope === 'custom'
            ? customDate
            : 'All Time'

  return (
    <div className="mx-auto w-full max-w-4xl px-4 pt-3 pb-24 lg:px-6 lg:py-5">
      <div>
        <h2 className="text-lg font-extrabold tracking-tight text-slate-900">
          {isStaff ? 'My Receipts & Daily Summary' : 'Receipts & Daily Summary'}
        </h2>
        <p className="text-xs text-slate-500">
          {isStaff
            ? `Showing ONLY ${staffSalesmanName || 'your'} receipts (Today default • Pakistan time)`
            : isCloudSynced
              ? 'Default: Today only • Switch to Kal, Parson, Custom Date, or Pending Balance'
              : 'Offline mode • Default: Today only'}
        </p>
      </div>

      {/* Quick Date Switcher: Today / Yesterday (Kal) / Day Before (Parson) / Custom Date / All */}
      <div className="mt-3 space-y-2">
        <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
          {(
            [
              { id: 'today', label: 'Today' },
              { id: 'yesterday', label: 'Yesterday (Kal)' },
              { id: 'day_before', label: 'Day Before (Parson)' },
              { id: 'custom', label: 'Custom Date' },
              { id: 'all', label: 'All' },
            ] as { id: DateScope; label: string }[]
          ).map((d) => (
            <button
              key={d.id}
              type="button"
              onClick={() => {
                setDateScope(d.id)
                if (filter === 'balance_due' || filter === 'pending') setFilter('all')
              }}
              className={`h-8 shrink-0 rounded-full px-3.5 text-xs font-bold transition ${
                dateScope === d.id
                  ? 'bg-[#146356] text-white shadow-2xs'
                  : 'border border-slate-200 bg-white text-slate-700 hover:border-teal-300'
              }`}
            >
              {d.label}
            </button>
          ))}
        </div>

        {dateScope === 'custom' && (
          <div className="flex items-center gap-1.5 rounded-2xl border border-slate-200 bg-white px-2.5 py-2">
            <button
              type="button"
              onClick={() => {
                const base = customDate || getPktDateKey(Date.now())
                const [y, m, d] = base.split('-').map(Number)
                const next = new Date(Date.UTC(y, m - 1, d - 1))
                setCustomDate(next.toISOString().slice(0, 10))
              }}
              aria-label="Previous day"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 transition hover:border-teal-400 hover:bg-teal-50 hover:text-teal-800 active:scale-95"
            >
              <ChevronLeft className="h-4.5 w-4.5" />
            </button>
            <input
              type="date"
              value={customDate}
              onChange={(e) => setCustomDate(e.target.value)}
              className="h-9 min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 text-center text-xs font-bold text-slate-900"
            />
            <button
              type="button"
              onClick={() => {
                const base = customDate || getPktDateKey(Date.now())
                const [y, m, d] = base.split('-').map(Number)
                const next = new Date(Date.UTC(y, m - 1, d + 1))
                setCustomDate(next.toISOString().slice(0, 10))
              }}
              aria-label="Next day"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 transition hover:border-teal-400 hover:bg-teal-50 hover:text-teal-800 active:scale-95"
            >
              <ChevronRight className="h-4.5 w-4.5" />
            </button>
          </div>
        )}
      </div>

      {isOwner && onOpenApprovals && pendingApprovalCount > 0 && (
        <button
          type="button"
          onClick={onOpenApprovals}
          className="mt-3 flex w-full items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-left text-amber-950 shadow-2xs transition hover:bg-amber-100 active:scale-[0.99]"
        >
          <div>
            <div className="text-sm font-extrabold">
              {pendingApprovalCount} Bill{pendingApprovalCount > 1 ? 's' : ''} Waiting for Approval
            </div>
            <div className="text-[11px] font-medium text-amber-800">
              Tap to review salesman bills and Approve &amp; Print
            </div>
          </div>
          <span className="shrink-0 rounded-xl bg-amber-600 px-3 py-1.5 text-xs font-extrabold text-white">
            Review
          </span>
        </button>
      )}

      {/* Top 3 KPI Summary Cards */}
      <div className="mt-4 grid grid-cols-3 gap-2 sm:gap-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-2xs sm:p-3.5">
          <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-slate-500 sm:text-[10.5px]">
            <Wallet className="h-3 w-3 shrink-0 text-teal-700 sm:h-3.5 sm:w-3.5" />
            <span className="truncate">{scopeLabel}</span>
          </div>
          <div className="tabular-nums mt-1.5 text-[13.5px] font-extrabold tracking-tight text-slate-900 sm:mt-2 sm:text-xl">
            {formatRs(scopeStats.sales)}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-2xs sm:p-3.5">
          <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-slate-500 sm:text-[10.5px]">
            <ReceiptText className="h-3 w-3 shrink-0 text-teal-700 sm:h-3.5 sm:w-3.5" />
            <span className="whitespace-nowrap">Receipts</span>
          </div>
          <div className="tabular-nums mt-1.5 text-[13.5px] font-extrabold tracking-tight text-slate-900 sm:mt-2 sm:text-xl">
            {scopeStats.count}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-2xs sm:p-3.5">
          <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-slate-500 sm:text-[10.5px]">
            <TrendingUp className="h-3 w-3 shrink-0 text-teal-700 sm:h-3.5 sm:w-3.5" />
            <span className="whitespace-nowrap">Avg Bill</span>
          </div>
          <div className="tabular-nums mt-1.5 text-[13.5px] font-extrabold tracking-tight text-slate-900 sm:mt-2 sm:text-xl">
            {formatRs(scopeStats.avg)}
          </div>
        </div>
      </div>

      {/* Staff Personal Commission & 150k Target inside Receipts Tab */}
      {isStaff && staffEarnings && (
        <div className="mt-3 rounded-2xl border border-[#C5DDD4] bg-[#E2EFEA]/85 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#50665E]">
                My Commission Today
              </div>
              <div className="tabular-nums text-sm font-extrabold text-[#146356]">
                {formatRs(staffEarnings.todayCommission)}
              </div>
            </div>
            <div className="text-right">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#50665E]">
                Total Earning Today
              </div>
              <div className="tabular-nums text-sm font-extrabold text-[#1C211E]">
                {formatRs(staffEarnings.totalEarning)}
              </div>
            </div>
          </div>
          <div className="mt-2.5">
            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-[10.5px] font-bold text-[#2C423B]">
              <span className="inline-flex items-center gap-1">
                <Target className="h-3.5 w-3.5 text-[#146356]" />
                Aaj ka Target: {formatRs(staffEarnings.todaySales)} / Rs. 150,000 ({staffEarnings.targetPct}%)
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/90 ring-1 ring-[#C5DDD4]">
              <div
                style={{ width: `${staffEarnings.targetPct}%` }}
                className={`h-full rounded-full transition-all ${
                  staffEarnings.targetAchieved ? 'bg-emerald-600' : 'bg-[#146356]'
                }`}
              />
            </div>
            <div
              className={`mt-2 flex items-center justify-between gap-2 rounded-xl border px-3 py-2 ${
                staffEarnings.targetAchieved
                  ? 'border-emerald-300 bg-emerald-600 text-white'
                  : 'border-amber-300 bg-amber-100 text-amber-950'
              }`}
            >
              <span className="text-[11px] font-extrabold uppercase tracking-wide">
                {staffEarnings.targetAchieved ? 'Target Complete!' : 'Baqi Target (150k)'}
              </span>
              <span className="tabular-nums text-lg font-black leading-none tracking-tight">
                {staffEarnings.targetAchieved
                  ? `+${formatRs(staffEarnings.targetBonus)} Bonus!`
                  : formatRs(Math.max(0, 150000 - staffEarnings.todaySales))}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Live Salesman-wise Breakdown — OWNER ONLY */}
      {!isStaff && scopeStats.bySalesman.length > 0 && (
        <div className="mt-3">
          <div className="mb-1.5 text-[10.5px] font-bold uppercase tracking-wider text-slate-500">
            {scopeLabel} by Salesman
          </div>
          <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
            {scopeStats.bySalesman.map((s) => (
              <button
                key={s.name}
                type="button"
                onClick={() => setSearch(search === s.name ? '' : s.name)}
                className={`shrink-0 rounded-2xl border px-3 py-2 text-left transition active:scale-[0.98] ${
                  search === s.name
                    ? 'border-teal-600 bg-teal-50 ring-1 ring-teal-600/20'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="text-[11px] font-bold text-slate-900">{s.name}</div>
                <div className="tabular-nums text-[10.5px] font-semibold text-teal-800">
                  {formatRs(s.sales)} <span className="text-slate-400">({s.count})</span>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Search & Status Filter Pills */}
      <div className="mt-4 space-y-2.5">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            inputMode="search"
            enterKeyHint="search"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') (e.currentTarget as HTMLInputElement).blur()
            }}
            placeholder={isStaff ? 'Search my invoice # or item...' : 'Search invoice #, salesman, or item...'}
            aria-label="Search receipts"
            className="h-11 w-full rounded-2xl border border-slate-200 bg-white pr-9 pl-10 text-sm font-medium text-slate-900 shadow-2xs placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Clear receipt search"
              className="absolute top-1/2 right-2.5 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1">
          {(
            [
              { id: 'all', label: `All (${scopedReceipts.length})` },
              { id: 'balance_due', label: `Biyana Due (${pendingBalanceCount})` },
              { id: 'pending', label: `Pending (${isStaff ? visiblePendingCount : pendingApprovalCount})` },
              { id: 'printed', label: 'Printed' },
              { id: 'shared', label: 'Shared' },
            ] as { id: HistoryFilter; label: string }[]
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`h-8 shrink-0 rounded-full px-3.5 text-xs font-semibold transition ${
                filter === tab.id
                  ? tab.id === 'balance_due'
                    ? 'bg-amber-600 text-white'
                    : 'bg-slate-900 text-white'
                  : 'border border-slate-200 bg-white text-slate-600 hover:border-slate-300'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Receipt History List */}
      <div className="mt-4 space-y-2.5">
        {filtered.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-300 bg-white/70 px-6 py-12 text-center">
            <p className="text-sm font-semibold text-slate-700">No receipts found</p>
            <p className="mt-1 text-xs text-slate-500">
              Saved, printed, and shared bills will appear here chronologically.
            </p>
          </div>
        ) : (
          filtered.map((receipt) => {
            const dt = formatDateTime(receipt.createdAt)
            return (
              <button
                key={receipt.id}
                type="button"
                onClick={() => setSelectedId(receipt.id)}
                className="flex w-full items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 text-left shadow-2xs transition hover:border-teal-300 hover:shadow-xs active:scale-[0.99]"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-sm font-bold text-slate-900">
                      {receipt.invoiceNumber}
                    </span>
                    <StatusBadge status={receipt.status} />
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500">
                    {receipt.customerName?.trim() && (
                      <span className="font-bold text-slate-800">
                        {receipt.customerName.trim()}
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {dt.time}
                      {getPktDateKey(receipt.createdAt) !== getPktDateKey(Date.now()) && ` (${dt.date})`}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <User className="h-3 w-3" />
                      {receipt.salesman}
                    </span>
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 font-semibold text-slate-600">
                      {receipt.note === 'Udhaar' ||
                      ((receipt.remainingBalance ?? 0) > 0 &&
                        (receipt.paidAmount ?? receipt.advancePaid ?? 0) === 0)
                        ? 'Udhaar'
                        : receipt.paymentMethod}
                    </span>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <div className="text-right">
                    <div className="tabular-nums text-sm font-extrabold text-slate-900 sm:text-base">
                      {formatRs(receipt.total)}
                    </div>
                    {(receipt.scrapCredit ?? 0) > 0 && (
                      <div className="tabular-nums inline-block rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-extrabold text-emerald-900">
                        Less Scrap: -{formatRs(receipt.scrapCredit ?? 0)}
                      </div>
                    )}
                    {(receipt.cashRefundToCustomer ?? 0) > 0 && (
                      <div className="tabular-nums inline-block rounded bg-sky-100 px-1.5 py-0.5 text-[10px] font-extrabold text-sky-900">
                        Cash Wapis: {formatRs(receipt.cashRefundToCustomer ?? 0)}
                      </div>
                    )}
                    {(receipt.remainingBalance ?? 0) > 0 && (
                      <div className="tabular-nums inline-block rounded-md border border-amber-300 bg-amber-100 px-2 py-0.5 text-[10.5px] font-extrabold text-amber-950">
                        Baqi: {formatRs(receipt.remainingBalance ?? 0)}
                        {isOwner && onSettleBalance ? ' • Clear' : ''}
                      </div>
                    )}
                    {receipt.discount > 0 && (
                      <div className="tabular-nums text-[10.5px] font-semibold text-amber-700">
                        Disc -{formatRs(receipt.discount)}
                      </div>
                    )}
                  </div>
                  <ChevronRight className="h-4 w-4 text-slate-400" />
                </div>
              </button>
            )
          })
        )}
      </div>

      <ReceiptPreviewModal
        receipt={selectedReceipt}
        settings={settings}
        isOwner={isOwner}
        onClose={() => setSelectedId(null)}
        onReprint={onReprint}
        onApproveAndPrint={onApproveAndPrint}
        onEdit={onEditReceipt}
        onCopyBill={onCopyBill}
        onSettleBalance={onSettleBalance}
        onReshare={onReshare}
        onDelete={onDeleteReceipt}
      />
    </div>
  )
}

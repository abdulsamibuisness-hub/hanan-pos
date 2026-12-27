import {
  AlertTriangle,
  Award,
  Calendar,
  Download,
  FileText,
  Package,
  Printer,
  ReceiptText,
  Search,
  Target,
  TrendingUp,
  Wallet,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  MONEY_SOURCE_LABEL,
  getClearedProfitOnRange,
  getCollectionSalesOnRange,
  getReceiptPaidInfo,
  getStaffKhataBalance,
  mergeLegacySalesmenIntoRoster,
} from '../lib/financeHelpers'
import { formatAmountPlain, formatRs, getPktDateKey } from '../lib/format'
import {
  SALES_TARGET_AMOUNT,
  calcProfitCommission,
  calcTargetBonus,
} from '../lib/modulesStore'
import {
  downloadReportCsv,
  printReportA4,
  printReportThermal,
  type ReportPrintPayload,
} from '../lib/reportPrinter'
import type {
  CatalogItem,
  DailyExpense,
  MoneySource,
  Receipt,
  ScrapDealerSale,
  ShopSettings,
  StaffKhataEntry,
  StaffMember,
} from '../types'

type ReportTabId = 'profit' | 'expense' | 'stock_cost' | 'commission' | 'target'
type DatePreset = 'today' | 'yesterday' | '7d' | 'this_month' | 'last_month' | 'custom'
type StockLocationFilter = 'both' | 'main' | 'godown'

interface ReportsTabProps {
  receipts: Receipt[]
  catalog: CatalogItem[]
  dailyExpenses: DailyExpense[]
  scrapSales: ScrapDealerSale[]
  staffRoster: StaffMember[]
  staffKhataEntries: StaffKhataEntry[]
  settings: ShopSettings
  onToast?: (msg: string, tone?: 'success' | 'info' | 'error') => void
}

function pktDayBounds(dateKey: string): { fromMs: number; toMs: number } {
  const start = new Date(`${dateKey}T00:00:00+05:00`).getTime()
  return { fromMs: start, toMs: start + 86_400_000 - 1 }
}

function shiftPktDateKey(dateKey: string, deltaDays: number): string {
  const mid = new Date(`${dateKey}T12:00:00+05:00`).getTime()
  return getPktDateKey(mid + deltaDays * 86_400_000)
}

function listDateKeysBetween(fromKey: string, toKey: string): string[] {
  const out: string[] = []
  let cur = fromKey
  let guard = 0
  while (cur <= toKey && guard < 400) {
    out.push(cur)
    cur = shiftPktDateKey(cur, 1)
    guard += 1
  }
  return out
}

function monthRange(dateKey: string, monthOffset = 0): { from: string; to: string } {
  const [yStr, mStr] = dateKey.split('-')
  const d = new Date(Date.UTC(Number(yStr), Number(mStr) - 1 + monthOffset, 1))
  const y = d.getUTCFullYear()
  const m = d.getUTCMonth() + 1
  const from = `${y}-${String(m).padStart(2, '0')}-01`
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate()
  const to = `${y}-${String(m).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`
  return { from, to }
}

function receiptMatchesStaff(r: Receipt, staff: StaffMember): boolean {
  if (r.salesmanId && r.salesmanId === staff.id) return true
  return (r.salesman || '').trim().toLowerCase() === staff.name.trim().toLowerCase()
}

export function ReportsTab({
  receipts,
  catalog,
  dailyExpenses,
  scrapSales,
  staffRoster,
  staffKhataEntries,
  settings,
  onToast,
}: ReportsTabProps) {
  const todayKey = getPktDateKey(Date.now())
  const [activeReport, setActiveReport] = useState<ReportTabId>('profit')
  const [preset, setPreset] = useState<DatePreset>('7d')
  const [customFrom, setCustomFrom] = useState(shiftPktDateKey(todayKey, -6))
  const [customTo, setCustomTo] = useState(todayKey)
  const [selectedStaffId, setSelectedStaffId] = useState<string>('all')

  // Stock Cost controls
  const [stockLoc, setStockLoc] = useState<StockLocationFilter>('both')
  const [stockSearch, setStockSearch] = useState('')
  const [stockCategory, setStockCategory] = useState('All')
  const [missingCostOnly, setMissingCostOnly] = useState(false)
  const [stockSort, setStockSort] = useState<'value' | 'qty' | 'name'>('value')

  const { fromKey, toKey, rangeLabel } = useMemo(() => {
    if (preset === 'today') return { fromKey: todayKey, toKey: todayKey, rangeLabel: `Aaj (${todayKey})` }
    if (preset === 'yesterday') {
      const y = shiftPktDateKey(todayKey, -1)
      return { fromKey: y, toKey: y, rangeLabel: `Kal (${y})` }
    }
    if (preset === '7d') {
      const f = shiftPktDateKey(todayKey, -6)
      return { fromKey: f, toKey: todayKey, rangeLabel: `${f} → ${todayKey}` }
    }
    if (preset === 'this_month') {
      const mr = monthRange(todayKey, 0)
      return { fromKey: mr.from, toKey: todayKey < mr.to ? todayKey : mr.to, rangeLabel: `Is Mahina (${mr.from.slice(0, 7)})` }
    }
    if (preset === 'last_month') {
      const mr = monthRange(todayKey, -1)
      return { fromKey: mr.from, toKey: mr.to, rangeLabel: `Pichla Mahina (${mr.from.slice(0, 7)})` }
    }
    const f = customFrom <= customTo ? customFrom : customTo
    const t = customFrom <= customTo ? customTo : customFrom
    return { fromKey: f, toKey: t, rangeLabel: `${f} → ${t}` }
  }, [preset, todayKey, customFrom, customTo])

  const dateKeys = useMemo(() => listDateKeysBetween(fromKey, toKey), [fromKey, toKey])
  const rangeMs = useMemo(
    () => ({ fromMs: pktDayBounds(fromKey).fromMs, toMs: pktDayBounds(toKey).toMs }),
    [fromKey, toKey],
  )

  const activeSalesmen = useMemo(() => {
    const merged = mergeLegacySalesmenIntoRoster(staffRoster, settings.salesmen)
    return merged.filter((m) => m.active !== false && m.role === 'Salesman')
  }, [staffRoster, settings.salesmen])

  const filteredSalesmen = useMemo(
    () =>
      selectedStaffId === 'all'
        ? activeSalesmen
        : activeSalesmen.filter((s) => s.id === selectedStaffId),
    [activeSalesmen, selectedStaffId],
  )

  const validReceipts = useMemo(
    () =>
      receipts.filter(
        (r) => !r.deletedAt && r.status !== 'Rejected' && r.status !== 'Pending Approval',
      ),
    [receipts],
  )

  const activeExpenses = useMemo(
    () => dailyExpenses.filter((e) => !e.deletedAt),
    [dailyExpenses],
  )

  const activeScrapSales = useMemo(
    () => scrapSales.filter((s) => !s.deletedAt),
    [scrapSales],
  )

  // ===== 1. PROFIT REPORT DATA =====
  const profitReport = useMemo(() => {
    const byDate = dateKeys.map((dk) => {
      const { fromMs, toMs } = pktDayBounds(dk)
      const sale = getCollectionSalesOnRange(validReceipts, fromMs, toMs)
      const grossProfit = getClearedProfitOnRange(validReceipts, fromMs, toMs)
      const billsCleared = validReceipts.filter((r) => {
        const info = getReceiptPaidInfo(r)
        return info.isCleared && info.clearedAt && info.clearedAt >= fromMs && info.clearedAt <= toMs
      }).length
      const expense = activeExpenses
        .filter((e) => e.dateKey === dk)
        .reduce((s, e) => s + Math.max(0, Math.round(e.amount || 0)), 0)
      const scrapProfit = activeScrapSales
        .filter((sc) => sc.dateKey === dk)
        .reduce((s, sc) => s + Math.round(sc.netProfit || 0), 0)
      return {
        dateKey: dk,
        bills: billsCleared,
        sale,
        grossProfit,
        expense,
        scrapProfit,
        netProfit: grossProfit - expense,
      }
    })

    const missingCostBills = validReceipts.filter((r) => {
      const info = getReceiptPaidInfo(r)
      const inRange =
        info.isCleared && info.clearedAt && info.clearedAt >= rangeMs.fromMs && info.clearedAt <= rangeMs.toMs
      if (!inRange) return false
      return r.items.some(
        (i) => i.price > 0 && (typeof i.purchaseCost !== 'number' || !Number.isFinite(i.purchaseCost) || i.purchaseCost <= 0),
      )
    }).length

    const totals = byDate.reduce(
      (acc, row) => ({
        bills: acc.bills + row.bills,
        sale: acc.sale + row.sale,
        grossProfit: acc.grossProfit + row.grossProfit,
        expense: acc.expense + row.expense,
        scrapProfit: acc.scrapProfit + row.scrapProfit,
        netProfit: acc.netProfit + row.netProfit,
      }),
      { bills: 0, sale: 0, grossProfit: 0, expense: 0, scrapProfit: 0, netProfit: 0 },
    )
    return { rows: byDate.slice().reverse(), totals, missingCostBills }
  }, [dateKeys, validReceipts, activeExpenses, activeScrapSales, rangeMs])

  // ===== 2. EXPENSE REPORT DATA =====
  const expenseReport = useMemo(() => {
    const entries = activeExpenses
      .filter((e) => e.dateKey >= fromKey && e.dateKey <= toKey)
      .sort((a, b) => (b.dateKey === a.dateKey ? b.createdAt - a.createdAt : b.dateKey.localeCompare(a.dateKey)))

    const byCat = new Map<string, number>()
    const bySource = new Map<MoneySource, number>()
    let total = 0
    for (const e of entries) {
      const amt = Math.max(0, Math.round(e.amount || 0))
      total += amt
      byCat.set(e.category, (byCat.get(e.category) ?? 0) + amt)
      const src: MoneySource = e.source || 'upar_galla'
      bySource.set(src, (bySource.get(src) ?? 0) + amt)
    }
    const catList = Array.from(byCat.entries()).sort((a, b) => b[1] - a[1])
    const sourceList = Array.from(bySource.entries()).sort((a, b) => b[1] - a[1])
    return { entries, total, catList, sourceList }
  }, [activeExpenses, fromKey, toKey])

  // ===== 3. STOCK COST REPORT DATA =====
  const activeCatalog = useMemo(() => catalog.filter((i) => !i.deletedAt), [catalog])
  const stockCategories = useMemo(
    () => ['All', ...Array.from(new Set(activeCatalog.map((i) => i.category)))],
    [activeCatalog],
  )

  const stockReport = useMemo(() => {
    const q = stockSearch.trim().toLowerCase()
    const mapped = activeCatalog
      .map((item) => {
        const mainQty = Math.max(0, item.stockByLocation?.main ?? 0)
        const godownQty = Math.max(0, item.stockByLocation?.godown ?? 0)
        const qty =
          stockLoc === 'main' ? mainQty : stockLoc === 'godown' ? godownQty : mainQty + godownQty
        const cost = typeof item.purchaseCost === 'number' && item.purchaseCost > 0 ? item.purchaseCost : 0
        const salePrice = Math.max(0, item.price || 0)
        const costValue = Math.round(qty * cost)
        const saleValue = Math.round(qty * salePrice)
        return {
          item,
          mainQty,
          godownQty,
          qty,
          cost,
          salePrice,
          costValue,
          saleValue,
          missingCost: qty > 0 && cost <= 0,
        }
      })
      .filter((row) => {
        if (stockCategory !== 'All' && row.item.category !== stockCategory) return false
        if (missingCostOnly && !row.missingCost) return false
        if (q) {
          const hit =
            row.item.name.toLowerCase().includes(q) ||
            row.item.category.toLowerCase().includes(q) ||
            row.item.sku.toLowerCase().includes(q) ||
            (row.item.barcode || '').toLowerCase().includes(q)
          if (!hit) return false
        }
        return true
      })

    mapped.sort((a, b) => {
      if (stockSort === 'qty') return a.qty - b.qty
      if (stockSort === 'name') return a.item.name.localeCompare(b.item.name)
      return b.costValue - a.costValue || b.qty - a.qty
    })

    const totals = mapped.reduce(
      (acc, r) => ({
        pcs: acc.pcs + r.qty,
        costValue: acc.costValue + r.costValue,
        saleValue: acc.saleValue + r.saleValue,
        missingCostCount: acc.missingCostCount + (r.missingCost ? 1 : 0),
        mainPcs: acc.mainPcs + r.mainQty,
        godownPcs: acc.godownPcs + r.godownQty,
      }),
      { pcs: 0, costValue: 0, saleValue: 0, missingCostCount: 0, mainPcs: 0, godownPcs: 0 },
    )
    return { rows: mapped, totals }
  }, [activeCatalog, stockLoc, stockSearch, stockCategory, missingCostOnly, stockSort])

  // ===== 4. COMMISSION & 5. TARGET REPORT DATA =====
  const staffMetrics = useMemo(() => {
    const summaries = filteredSalesmen.map((staff) => {
      let totalSale = 0
      let totalProfit = 0
      let totalCommission = 0
      let totalTargetBonus = 0
      let clearedBills = 0
      let targetDaysHit = 0
      let bestDaySale = 0

      const daily = dateKeys.map((dk) => {
        const { fromMs, toMs } = pktDayBounds(dk)
        const matcher = (r: Receipt) => receiptMatchesStaff(r, staff)
        const daySale = getCollectionSalesOnRange(validReceipts, fromMs, toMs, matcher)
        const dayProfit = getClearedProfitOnRange(validReceipts, fromMs, toMs, matcher)
        const dayBills = validReceipts.filter((r) => {
          if (!matcher(r)) return false
          const info = getReceiptPaidInfo(r)
          return info.isCleared && info.clearedAt && info.clearedAt >= fromMs && info.clearedAt <= toMs
        }).length
        const dayComm = calcProfitCommission(dayProfit)
        const target = calcTargetBonus(daySale)

        totalSale += daySale
        totalProfit += dayProfit
        totalCommission += dayComm
        totalTargetBonus += target.bonus
        clearedBills += dayBills
        if (target.achieved) targetDaysHit += 1
        if (daySale > bestDaySale) bestDaySale = daySale

        return {
          dateKey: dk,
          bills: dayBills,
          sale: daySale,
          profit: dayProfit,
          commission: dayComm,
          targetAchieved: target.achieved,
          targetBonus: target.bonus,
          targetPct: target.progressPct,
          targetRemaining: target.remaining,
          totalEarning: dayComm + target.bonus,
        }
      })

      const khata = getStaffKhataBalance(staffKhataEntries, staff.id)
      const avgDailySale = dateKeys.length > 0 ? Math.round(totalSale / dateKeys.length) : 0

      return {
        staff,
        clearedBills,
        totalSale,
        totalProfit,
        totalCommission,
        totalTargetBonus,
        totalEarning: totalCommission + totalTargetBonus,
        targetDaysHit,
        bestDaySale,
        avgDailySale,
        khataBalance: khata.balance,
        daily,
      }
    })

    const totals = summaries.reduce(
      (acc, s) => ({
        bills: acc.bills + s.clearedBills,
        sale: acc.sale + s.totalSale,
        profit: acc.profit + s.totalProfit,
        commission: acc.commission + s.totalCommission,
        targetBonus: acc.targetBonus + s.totalTargetBonus,
        earning: acc.earning + s.totalEarning,
        daysHit: acc.daysHit + s.targetDaysHit,
      }),
      { bills: 0, sale: 0, profit: 0, commission: 0, targetBonus: 0, earning: 0, daysHit: 0 },
    )
    return { summaries, totals }
  }, [filteredSalesmen, dateKeys, validReceipts, staffKhataEntries])

  // Build unified Print/CSV Payload for active tab
  const buildActivePayload = (): ReportPrintPayload => {
    if (activeReport === 'profit') {
      return {
        title: 'Total Profit Report (Munafa)',
        subtitle: `Scrap Munafa: ${formatRs(profitReport.totals.scrapProfit)}`,
        dateRangeLabel: rangeLabel,
        kpis: [
          { label: 'Total Sale', value: formatRs(profitReport.totals.sale), tone: 'emerald' },
          { label: 'Gross Munafa', value: formatRs(profitReport.totals.grossProfit), tone: 'teal' },
          { label: 'Total Expense', value: formatRs(profitReport.totals.expense), tone: 'rose' },
          { label: 'Saaf Munafa', value: formatRs(profitReport.totals.netProfit), tone: 'blue' },
        ],
        columns: [
          { label: 'Date', align: 'left' },
          { label: 'Bills', align: 'center' },
          { label: 'Sale (Rs.)', align: 'right' },
          { label: 'Gross Munafa', align: 'right' },
          { label: 'Expense', align: 'right' },
          { label: 'Scrap Munafa', align: 'right' },
          { label: 'Saaf Munafa', align: 'right' },
        ],
        rows: profitReport.rows.map((r) => [
          r.dateKey,
          r.bills,
          formatAmountPlain(r.sale),
          formatAmountPlain(r.grossProfit),
          formatAmountPlain(r.expense),
          formatAmountPlain(r.scrapProfit),
          formatAmountPlain(r.netProfit),
        ]),
        totalsRow: [
          'TOTAL',
          profitReport.totals.bills,
          formatAmountPlain(profitReport.totals.sale),
          formatAmountPlain(profitReport.totals.grossProfit),
          formatAmountPlain(profitReport.totals.expense),
          formatAmountPlain(profitReport.totals.scrapProfit),
          formatAmountPlain(profitReport.totals.netProfit),
        ],
        thermalLines: [
          ...profitReport.rows.slice(0, 31).map((r) => ({
            label: `${r.dateKey} (${r.bills}b)`,
            value: `Net ${formatAmountPlain(r.netProfit)}`,
          })),
          { label: 'Scrap Munafa', value: formatRs(profitReport.totals.scrapProfit), bold: true },
        ],
      }
    }

    if (activeReport === 'expense') {
      return {
        title: 'Expense Report (Kharcha)',
        subtitle: `${expenseReport.entries.length} entries`,
        dateRangeLabel: rangeLabel,
        kpis: [
          { label: 'Total Expense', value: formatRs(expenseReport.total), tone: 'rose' },
          ...expenseReport.catList.slice(0, 3).map(([cat, amt]) => ({
            label: cat,
            value: formatRs(amt),
            tone: 'amber' as const,
          })),
        ],
        columns: [
          { label: 'Date', align: 'left' },
          { label: 'Category', align: 'left' },
          { label: 'Source', align: 'left' },
          { label: 'By', align: 'left' },
          { label: 'Note', align: 'left' },
          { label: 'Amount (Rs.)', align: 'right' },
        ],
        rows: expenseReport.entries.map((e) => [
          e.dateKey,
          e.category,
          MONEY_SOURCE_LABEL[e.source || 'upar_galla'] || 'Upar Galla',
          e.handledBy || e.addedBy || 'Owner',
          e.note || '-',
          formatAmountPlain(e.amount),
        ]),
        totalsRow: ['TOTAL', '', '', '', '', formatAmountPlain(expenseReport.total)],
        thermalLines: [
          ...expenseReport.catList.map(([cat, amt]) => ({
            label: cat,
            value: formatRs(amt),
          })),
          { label: 'Total Expense', value: formatRs(expenseReport.total), bold: true },
        ],
      }
    }

    if (activeReport === 'stock_cost') {
      const locTitle =
        stockLoc === 'main'
          ? 'Main Shop Only'
          : stockLoc === 'godown'
            ? 'Godown Only'
            : 'Main Shop + Godown (Both)'
      return {
        title: 'Stock Cost Report',
        subtitle: locTitle,
        dateRangeLabel: `As of ${todayKey} (${stockReport.rows.length} items)`,
        kpis: [
          { label: 'Total Pcs', value: formatAmountPlain(stockReport.totals.pcs), tone: 'blue' },
          { label: 'Total Cost Value', value: formatRs(stockReport.totals.costValue), tone: 'emerald' },
          { label: 'Est. Sale Value', value: formatRs(stockReport.totals.saleValue), tone: 'teal' },
          { label: 'Missing Cost Items', value: String(stockReport.totals.missingCostCount), tone: 'amber' },
        ],
        columns: [
          { label: '#', align: 'center' },
          { label: 'Barcode', align: 'left' },
          { label: 'Name', align: 'left' },
          { label: 'Category', align: 'left' },
          { label: 'Main', align: 'center' },
          { label: 'Godown', align: 'center' },
          { label: 'Qty', align: 'center' },
          { label: 'Cost Rate', align: 'right' },
          { label: 'Cost Value', align: 'right' },
        ],
        rows: stockReport.rows.map((r, i) => [
          i + 1,
          r.item.barcode || r.item.sku,
          r.item.name,
          r.item.category,
          r.mainQty,
          r.godownQty,
          r.qty,
          r.cost > 0 ? formatAmountPlain(r.cost) : '0',
          formatAmountPlain(r.costValue),
        ]),
        totalsRow: [
          '',
          '',
          'TOTAL',
          '',
          stockReport.totals.mainPcs,
          stockReport.totals.godownPcs,
          stockReport.totals.pcs,
          '',
          formatAmountPlain(stockReport.totals.costValue),
        ],
        thermalLines: [
          { label: 'Main Shop Pcs', value: formatAmountPlain(stockReport.totals.mainPcs) },
          { label: 'Godown Pcs', value: formatAmountPlain(stockReport.totals.godownPcs) },
          { label: 'Missing Cost Items', value: String(stockReport.totals.missingCostCount) },
          { label: 'Total Cost Value', value: formatRs(stockReport.totals.costValue), bold: true },
        ],
      }
    }

    if (activeReport === 'commission') {
      const staffLabel =
        selectedStaffId === 'all'
          ? 'All Salesmen'
          : activeSalesmen.find((s) => s.id === selectedStaffId)?.name || 'Salesman'
      return {
        title: 'Salesman Commission Report',
        subtitle: `${staffLabel} • Strict Rs. 25 / Rs. 500 Profit Slab`,
        dateRangeLabel: rangeLabel,
        kpis: [
          { label: 'Cleared Bills', value: String(staffMetrics.totals.bills), tone: 'blue' },
          { label: 'Total Profit', value: formatRs(staffMetrics.totals.profit), tone: 'teal' },
          { label: 'Commission Earned', value: formatRs(staffMetrics.totals.commission), tone: 'emerald' },
          { label: 'Total (+ Bonus)', value: formatRs(staffMetrics.totals.earning), tone: 'amber' },
        ],
        columns: [
          { label: 'Salesman', align: 'left' },
          { label: 'Bills', align: 'center' },
          { label: 'Sale (Rs.)', align: 'right' },
          { label: 'Profit (Rs.)', align: 'right' },
          { label: 'Commission', align: 'right' },
          { label: 'Target Bonus', align: 'right' },
          { label: 'Total Earning', align: 'right' },
          { label: 'Khata Baqi', align: 'right' },
        ],
        rows: staffMetrics.summaries.map((s) => [
          s.staff.name,
          s.clearedBills,
          formatAmountPlain(s.totalSale),
          formatAmountPlain(s.totalProfit),
          formatAmountPlain(s.totalCommission),
          formatAmountPlain(s.totalTargetBonus),
          formatAmountPlain(s.totalEarning),
          formatAmountPlain(s.khataBalance),
        ]),
        totalsRow: [
          'TOTAL',
          staffMetrics.totals.bills,
          formatAmountPlain(staffMetrics.totals.sale),
          formatAmountPlain(staffMetrics.totals.profit),
          formatAmountPlain(staffMetrics.totals.commission),
          formatAmountPlain(staffMetrics.totals.targetBonus),
          formatAmountPlain(staffMetrics.totals.earning),
          '',
        ],
        thermalLines: staffMetrics.summaries.map((s) => ({
          label: `${s.staff.name} (${s.clearedBills}b)`,
          value: `Rs. ${formatAmountPlain(s.totalEarning)}`,
          bold: false,
        })),
      }
    }

    // Target Report
    const staffLabel =
      selectedStaffId === 'all'
        ? 'All Salesmen'
        : activeSalesmen.find((s) => s.id === selectedStaffId)?.name || 'Salesman'
    return {
      title: '150k Daily Target Report',
      subtitle: `${staffLabel} • Collection-Based (Rs. 150k+ = 1% Bonus)`,
      dateRangeLabel: rangeLabel,
      kpis: [
        { label: 'Total Collected Sale', value: formatRs(staffMetrics.totals.sale), tone: 'emerald' },
        { label: 'Target Days Hit', value: String(staffMetrics.totals.daysHit), tone: 'blue' },
        { label: 'Target Bonus Earned', value: formatRs(staffMetrics.totals.targetBonus), tone: 'amber' },
        { label: 'Daily Target', value: formatRs(SALES_TARGET_AMOUNT), tone: 'slate' },
      ],
      columns: [
        { label: 'Salesman', align: 'left' },
        { label: 'Total Sale', align: 'right' },
        { label: 'Best Day', align: 'right' },
        { label: 'Avg / Day', align: 'right' },
        { label: 'Days Hit', align: 'center' },
        { label: 'Target Bonus', align: 'right' },
      ],
      rows: staffMetrics.summaries.map((s) => [
        s.staff.name,
        formatAmountPlain(s.totalSale),
        formatAmountPlain(s.bestDaySale),
        formatAmountPlain(s.avgDailySale),
        `${s.targetDaysHit} / ${dateKeys.length}`,
        formatAmountPlain(s.totalTargetBonus),
      ]),
      totalsRow: [
        'TOTAL',
        formatAmountPlain(staffMetrics.totals.sale),
        '',
        '',
        String(staffMetrics.totals.daysHit),
        formatAmountPlain(staffMetrics.totals.targetBonus),
      ],
      thermalLines: staffMetrics.summaries.map((s) => ({
        label: `${s.staff.name} (${s.targetDaysHit}/${dateKeys.length} hit)`,
        value: formatRs(s.totalTargetBonus),
      })),
    }
  }

  const handlePrintA4 = () => {
    const ok = printReportA4(buildActivePayload(), settings)
    if (!ok) onToast?.('Popup blocked! Browser popup allow karein.', 'error')
  }

  const handlePrintThermal = () => {
    const ok = printReportThermal(buildActivePayload(), settings)
    if (!ok) onToast?.('Popup blocked! Browser popup allow karein.', 'error')
  }

  const handleDownloadCsv = () => {
    const p = buildActivePayload()
    downloadReportCsv(`hanan_${activeReport}_${fromKey}_to_${toKey}.csv`, p.columns, p.rows, p.totalsRow)
    onToast?.('Report CSV download ho gayi.', 'success')
  }

  const tabs: { id: ReportTabId; label: string; icon: typeof TrendingUp }[] = [
    { id: 'profit', label: 'Profit', icon: TrendingUp },
    { id: 'expense', label: 'Expense', icon: Wallet },
    { id: 'stock_cost', label: 'Stock Cost', icon: Package },
    { id: 'commission', label: 'Commission', icon: Award },
    { id: 'target', label: '150k Target', icon: Target },
  ]

  return (
    <div className="mx-auto w-full max-w-7xl space-y-4 px-4 pt-3 pb-24 lg:px-6 lg:py-5">
      {/* Header + Dual Print & CSV Buttons */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#146356] text-white shadow-sm">
            <FileText className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-extrabold tracking-tight text-slate-900">
              Reports &amp; Hisab
            </h2>
            <p className="text-xs text-slate-500">
              Owner-Only • Thermal ({settings.paper.widthMm}mm) &amp; A4 Printable
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={handlePrintThermal}
            className="flex h-10 items-center gap-1.5 rounded-xl border border-[#1C211E] bg-[#1C211E] px-3 text-xs font-extrabold text-white shadow-xs transition hover:bg-slate-800 active:scale-95"
          >
            <ReceiptText className="h-4 w-4" />
            Thermal Print
          </button>
          <button
            type="button"
            onClick={handlePrintA4}
            className="flex h-10 items-center gap-1.5 rounded-xl bg-[#146356] px-3 text-xs font-extrabold text-white shadow-xs transition hover:bg-[#0F4E44] active:scale-95"
          >
            <Printer className="h-4 w-4" />
            A4 Print
          </button>
          <button
            type="button"
            onClick={handleDownloadCsv}
            className="flex h-10 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-xs font-extrabold text-slate-800 transition hover:bg-slate-50 active:scale-95"
          >
            <Download className="h-4 w-4 text-[#146356]" />
            CSV
          </button>
        </div>
      </div>

      {/* 5 Clean Report Tabs */}
      <div className="no-scrollbar flex gap-2 overflow-x-auto pb-0.5">
        {tabs.map(({ id, label, icon: Icon }) => {
          const active = activeReport === id
          return (
            <button
              key={id}
              type="button"
              onClick={() => setActiveReport(id)}
              className={`flex h-10 shrink-0 items-center gap-1.5 rounded-2xl px-4 text-xs font-extrabold transition active:scale-95 ${
                active
                  ? 'bg-[#146356] text-white shadow-sm'
                  : 'border border-[#E5E2D9] bg-white text-slate-700 hover:bg-[#F6F4EE]'
              }`}
            >
              <Icon className="h-4 w-4" />
              {label}
            </button>
          )
        })}
      </div>

      {/* Date Filter Bar (hidden on Stock Cost since it shows live current stock) */}
      {activeReport !== 'stock_cost' && (
        <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-[#E5E2D9] bg-white p-3 shadow-2xs">
          <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto">
            {(
              [
                ['today', 'Aaj'],
                ['yesterday', 'Kal'],
                ['7d', '7 Din'],
                ['this_month', 'Is Mahina'],
                ['last_month', 'Pichla Mahina'],
                ['custom', 'Custom'],
              ] as [DatePreset, string][]
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setPreset(id)}
                className={`h-8 shrink-0 rounded-full px-3 text-xs font-bold transition ${
                  preset === id
                    ? 'bg-slate-900 text-white'
                    : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {preset === 'custom' && (
              <div className="flex items-center gap-1.5 text-xs">
                <Calendar className="h-3.5 w-3.5 text-slate-500" />
                <input
                  type="date"
                  value={customFrom}
                  onChange={(e) => setCustomFrom(e.target.value)}
                  className="h-8 rounded-lg border border-slate-300 bg-white px-2 text-xs font-semibold"
                />
                <span className="text-slate-400">→</span>
                <input
                  type="date"
                  value={customTo}
                  onChange={(e) => setCustomTo(e.target.value)}
                  className="h-8 rounded-lg border border-slate-300 bg-white px-2 text-xs font-semibold"
                />
              </div>
            )}

            {(activeReport === 'commission' || activeReport === 'target') && (
              <select
                value={selectedStaffId}
                onChange={(e) => setSelectedStaffId(e.target.value)}
                aria-label="Filter salesman"
                className="h-8 rounded-lg border border-[#C5DDD4] bg-[#E2EFEA]/70 px-2.5 text-xs font-bold text-[#146356] focus:outline-none"
              >
                <option value="all">All Salesmen ({activeSalesmen.length})</option>
                {activeSalesmen.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>
      )}

      {/* ===== TAB 1: PROFIT REPORT ===== */}
      {activeReport === 'profit' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
            <div className="rounded-2xl bg-emerald-600 p-3.5 text-white shadow-sm">
              <div className="text-[11px] font-bold text-emerald-100">Total Sale</div>
              <div className="tabular-nums mt-1 text-lg font-black">{formatRs(profitReport.totals.sale)}</div>
              <div className="text-[10px] font-semibold text-emerald-100">{profitReport.totals.bills} cleared bills</div>
            </div>
            <div className="rounded-2xl bg-teal-600 p-3.5 text-white shadow-sm">
              <div className="text-[11px] font-bold text-teal-100">Gross Munafa</div>
              <div className="tabular-nums mt-1 text-lg font-black">{formatRs(profitReport.totals.grossProfit)}</div>
              <div className="text-[10px] font-semibold text-teal-100">Sale − Kharid Keemat</div>
            </div>
            <div className="rounded-2xl bg-orange-500 p-3.5 text-white shadow-sm">
              <div className="text-[11px] font-bold text-orange-100">Total Expense</div>
              <div className="tabular-nums mt-1 text-lg font-black">{formatRs(profitReport.totals.expense)}</div>
              <div className="text-[10px] font-semibold text-orange-100">Dukaan ke kharche</div>
            </div>
            <div className="rounded-2xl bg-blue-600 p-3.5 text-white shadow-sm">
              <div className="text-[11px] font-bold text-blue-100">Saaf Munafa</div>
              <div className="tabular-nums mt-1 text-lg font-black">{formatRs(profitReport.totals.netProfit)}</div>
              <div className="text-[10px] font-semibold text-blue-100">
                Scrap alag: {formatRs(profitReport.totals.scrapProfit)}
              </div>
            </div>
          </div>

          {profitReport.missingCostBills > 0 && (
            <div className="flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-bold text-amber-900">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
              <span>
                {profitReport.missingCostBills} cleared bill(s) mein kuch items ki Kharid Keemat (Purchase Cost) 0 hai — sahi Munafa ke liye Items mein cost daal dein.
              </span>
            </div>
          )}

          <div className="overflow-hidden rounded-2xl border border-[#E5E2D9] bg-white shadow-2xs">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="bg-[#146356] text-[10.5px] font-extrabold uppercase text-white">
                  <tr>
                    <th className="px-3 py-2.5">Date</th>
                    <th className="px-3 py-2.5 text-center">Bills</th>
                    <th className="px-3 py-2.5 text-right">Sale</th>
                    <th className="px-3 py-2.5 text-right">Gross Munafa</th>
                    <th className="px-3 py-2.5 text-right">Expense</th>
                    <th className="px-3 py-2.5 text-right">Scrap Munafa</th>
                    <th className="px-3 py-2.5 text-right">Saaf Munafa</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0EDE5]">
                  {profitReport.rows.map((r) => (
                    <tr key={r.dateKey} className="hover:bg-[#FAF9F5]">
                      <td className="px-3 py-2 font-mono font-bold text-slate-900">{r.dateKey}</td>
                      <td className="tabular-nums px-3 py-2 text-center text-slate-600">{r.bills}</td>
                      <td className="tabular-nums px-3 py-2 text-right font-semibold text-slate-900">
                        {formatRs(r.sale)}
                      </td>
                      <td className="tabular-nums px-3 py-2 text-right font-bold text-teal-700">
                        {formatRs(r.grossProfit)}
                      </td>
                      <td className="tabular-nums px-3 py-2 text-right font-semibold text-rose-700">
                        {formatRs(r.expense)}
                      </td>
                      <td className="tabular-nums px-3 py-2 text-right font-semibold text-amber-800">
                        {formatRs(r.scrapProfit)}
                      </td>
                      <td
                        className={`tabular-nums px-3 py-2 text-right font-black ${
                          r.netProfit >= 0 ? 'text-emerald-700' : 'text-rose-700'
                        }`}
                      >
                        {formatRs(r.netProfit)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="bg-[#E2EFEA] font-black text-slate-900">
                  <tr>
                    <td className="px-3 py-2.5">TOTAL</td>
                    <td className="tabular-nums px-3 py-2.5 text-center">{profitReport.totals.bills}</td>
                    <td className="tabular-nums px-3 py-2.5 text-right">{formatRs(profitReport.totals.sale)}</td>
                    <td className="tabular-nums px-3 py-2.5 text-right">{formatRs(profitReport.totals.grossProfit)}</td>
                    <td className="tabular-nums px-3 py-2.5 text-right">{formatRs(profitReport.totals.expense)}</td>
                    <td className="tabular-nums px-3 py-2.5 text-right">{formatRs(profitReport.totals.scrapProfit)}</td>
                    <td className="tabular-nums px-3 py-2.5 text-right">{formatRs(profitReport.totals.netProfit)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ===== TAB 2: EXPENSE REPORT ===== */}
      {activeReport === 'expense' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            <div className="rounded-2xl border border-[#E5E2D9] bg-white p-4 shadow-2xs">
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-xs font-extrabold uppercase tracking-wide text-slate-700">
                  Category-Wise Total
                </h3>
                <span className="tabular-nums rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-black text-rose-800">
                  {formatRs(expenseReport.total)}
                </span>
              </div>
              {expenseReport.catList.length === 0 ? (
                <p className="py-4 text-center text-xs text-slate-400">Is date range mein koi kharcha nahi.</p>
              ) : (
                <div className="space-y-2">
                  {expenseReport.catList.map(([cat, amt]) => {
                    const pct = expenseReport.total > 0 ? Math.round((amt / expenseReport.total) * 100) : 0
                    return (
                      <div key={cat}>
                        <div className="flex justify-between text-xs font-bold text-slate-800">
                          <span>{cat}</span>
                          <span className="tabular-nums">
                            {formatRs(amt)} ({pct}%)
                          </span>
                        </div>
                        <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                          <div className="h-full rounded-full bg-orange-500" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-[#E5E2D9] bg-white p-4 shadow-2xs">
              <h3 className="mb-2 text-xs font-extrabold uppercase tracking-wide text-slate-700">
                Paise Kahan Se Nikle (Source-Wise)
              </h3>
              {expenseReport.sourceList.length === 0 ? (
                <p className="py-4 text-center text-xs text-slate-400">No expense entries.</p>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  {expenseReport.sourceList.map(([src, amt]) => (
                    <div key={src} className="rounded-xl border border-slate-200 bg-slate-50 p-2.5">
                      <div className="text-[10.5px] font-bold text-slate-500">
                        {MONEY_SOURCE_LABEL[src] || src}
                      </div>
                      <div className="tabular-nums mt-0.5 text-sm font-black text-slate-900">
                        {formatRs(amt)}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-[#E5E2D9] bg-white shadow-2xs">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="bg-[#146356] text-[10.5px] font-extrabold uppercase text-white">
                  <tr>
                    <th className="px-3 py-2.5">Date</th>
                    <th className="px-3 py-2.5">Category</th>
                    <th className="px-3 py-2.5">Source</th>
                    <th className="px-3 py-2.5">By</th>
                    <th className="px-3 py-2.5">Note</th>
                    <th className="px-3 py-2.5 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0EDE5]">
                  {expenseReport.entries.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-10 text-center text-slate-400">
                        Koi expense entry nahi mili.
                      </td>
                    </tr>
                  ) : (
                    expenseReport.entries.map((e) => (
                      <tr key={e.id} className="hover:bg-[#FAF9F5]">
                        <td className="px-3 py-2 font-mono font-bold text-slate-800">{e.dateKey}</td>
                        <td className="px-3 py-2 font-bold text-slate-900">{e.category}</td>
                        <td className="px-3 py-2 text-slate-600">
                          {MONEY_SOURCE_LABEL[e.source || 'upar_galla'] || 'Upar Galla'}
                        </td>
                        <td className="px-3 py-2 text-slate-600">{e.handledBy || e.addedBy || 'Owner'}</td>
                        <td className="px-3 py-2 text-slate-500">{e.note || '—'}</td>
                        <td className="tabular-nums px-3 py-2 text-right font-black text-rose-700">
                          {formatRs(e.amount)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
                <tfoot className="bg-[#E2EFEA] font-black text-slate-900">
                  <tr>
                    <td colSpan={5} className="px-3 py-2.5">
                      TOTAL EXPENSE ({expenseReport.entries.length} entries)
                    </td>
                    <td className="tabular-nums px-3 py-2.5 text-right">
                      {formatRs(expenseReport.total)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ===== TAB 3: STOCK COST REPORT (Main Shop / Godown / Both) ===== */}
      {activeReport === 'stock_cost' && (
        <div className="space-y-4">
          {/* Location Switcher + Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-[#E5E2D9] bg-white p-3 shadow-2xs">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  ['both', 'Both (Kul)'],
                  ['main', 'Main Shop Only'],
                  ['godown', 'Godown Only'],
                ] as [StockLocationFilter, string][]
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setStockLoc(id)}
                  className={`h-9 rounded-xl px-3.5 text-xs font-extrabold transition ${
                    stockLoc === id
                      ? 'bg-[#146356] text-white shadow-xs'
                      : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={stockSearch}
                  onChange={(e) => setStockSearch(e.target.value)}
                  placeholder="Search product..."
                  className="h-9 w-44 rounded-xl border border-slate-300 bg-white pr-2 pl-8 text-xs font-semibold focus:border-[#146356] focus:outline-none"
                />
              </div>
              <select
                value={stockCategory}
                onChange={(e) => setStockCategory(e.target.value)}
                className="h-9 rounded-xl border border-slate-300 bg-white px-2.5 text-xs font-semibold"
              >
                {stockCategories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <select
                value={stockSort}
                onChange={(e) => setStockSort(e.target.value as 'value' | 'qty' | 'name')}
                className="h-9 rounded-xl border border-slate-300 bg-white px-2.5 text-xs font-semibold"
              >
                <option value="value">Sort: Highest Value</option>
                <option value="qty">Sort: Lowest Qty</option>
                <option value="name">Sort: Name</option>
              </select>
              <button
                type="button"
                onClick={() => setMissingCostOnly((v) => !v)}
                className={`h-9 rounded-xl px-3 text-xs font-bold transition ${
                  missingCostOnly
                    ? 'bg-amber-500 text-white'
                    : 'border border-amber-300 bg-amber-50 text-amber-900'
                }`}
              >
                Missing Cost ({stockReport.totals.missingCostCount})
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
            <div className="rounded-2xl bg-blue-600 p-3.5 text-white shadow-sm">
              <div className="text-[11px] font-bold text-blue-100">Total Pcs ({stockLoc === 'both' ? 'M+G' : stockLoc === 'main' ? 'Main' : 'Godown'})</div>
              <div className="tabular-nums mt-1 text-lg font-black">{formatAmountPlain(stockReport.totals.pcs)}</div>
              <div className="text-[10px] font-semibold text-blue-100">
                M:{stockReport.totals.mainPcs} • G:{stockReport.totals.godownPcs}
              </div>
            </div>
            <div className="rounded-2xl bg-emerald-600 p-3.5 text-white shadow-sm">
              <div className="text-[11px] font-bold text-emerald-100">Total Cost Value (Kharid)</div>
              <div className="tabular-nums mt-1 text-lg font-black">{formatRs(stockReport.totals.costValue)}</div>
              <div className="text-[10px] font-semibold text-emerald-100">Qty × Purchase Cost</div>
            </div>
            <div className="rounded-2xl bg-teal-600 p-3.5 text-white shadow-sm">
              <div className="text-[11px] font-bold text-teal-100">Est. Sale Value</div>
              <div className="tabular-nums mt-1 text-lg font-black">{formatRs(stockReport.totals.saleValue)}</div>
              <div className="text-[10px] font-semibold text-teal-100">Qty × Sale Price</div>
            </div>
            <div className="rounded-2xl bg-amber-500 p-3.5 text-white shadow-sm">
              <div className="text-[11px] font-bold text-amber-100">Missing Cost Items</div>
              <div className="tabular-nums mt-1 text-lg font-black">{stockReport.totals.missingCostCount}</div>
              <div className="text-[10px] font-semibold text-amber-100">Stock &gt; 0 par Cost 0</div>
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-[#E5E2D9] bg-white shadow-2xs">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="bg-[#146356] text-[10.5px] font-extrabold uppercase text-white">
                  <tr>
                    <th className="w-10 px-3 py-2.5 text-center">#</th>
                    <th className="px-3 py-2.5">Barcode</th>
                    <th className="px-3 py-2.5">Name</th>
                    <th className="px-3 py-2.5">Category</th>
                    <th className="px-3 py-2.5 text-center">Main</th>
                    <th className="px-3 py-2.5 text-center">Godown</th>
                    <th className="px-3 py-2.5 text-center">Qty</th>
                    <th className="px-3 py-2.5 text-right">Cost Rate</th>
                    <th className="px-3 py-2.5 text-right">Cost Value</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0EDE5]">
                  {stockReport.rows.map((r, i) => (
                    <tr
                      key={r.item.id}
                      className={`hover:bg-[#FAF9F5] ${r.missingCost ? 'bg-amber-50/40' : ''}`}
                    >
                      <td className="tabular-nums px-3 py-2 text-center text-slate-500">{i + 1}</td>
                      <td className="px-3 py-2 font-mono text-slate-600">{r.item.barcode || r.item.sku}</td>
                      <td className="px-3 py-2 font-bold text-slate-900">{r.item.name}</td>
                      <td className="px-3 py-2 text-slate-600">{r.item.category}</td>
                      <td className="tabular-nums px-3 py-2 text-center text-slate-700">{r.mainQty}</td>
                      <td className="tabular-nums px-3 py-2 text-center text-slate-700">{r.godownQty}</td>
                      <td className="tabular-nums px-3 py-2 text-center font-extrabold text-[#146356]">{r.qty}</td>
                      <td className="tabular-nums px-3 py-2 text-right font-semibold text-amber-800">
                        {r.cost > 0 ? formatRs(r.cost) : <span className="text-rose-600">Missing</span>}
                      </td>
                      <td className="tabular-nums px-3 py-2 text-right font-black text-slate-900">
                        {formatRs(r.costValue)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="bg-[#E2EFEA] font-black text-slate-900">
                  <tr>
                    <td colSpan={4} className="px-3 py-2.5">
                      TOTAL ({stockReport.rows.length} items)
                    </td>
                    <td className="tabular-nums px-3 py-2.5 text-center">{stockReport.totals.mainPcs}</td>
                    <td className="tabular-nums px-3 py-2.5 text-center">{stockReport.totals.godownPcs}</td>
                    <td className="tabular-nums px-3 py-2.5 text-center">{stockReport.totals.pcs}</td>
                    <td className="px-3 py-2.5" />
                    <td className="tabular-nums px-3 py-2.5 text-right">{formatRs(stockReport.totals.costValue)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ===== TAB 4: COMMISSION REPORT ===== */}
      {activeReport === 'commission' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
            <div className="rounded-2xl bg-blue-600 p-3.5 text-white shadow-sm">
              <div className="text-[11px] font-bold text-blue-100">Cleared Bills</div>
              <div className="tabular-nums mt-1 text-lg font-black">{staffMetrics.totals.bills}</div>
              <div className="text-[10px] font-semibold text-blue-100">100% paid bills only</div>
            </div>
            <div className="rounded-2xl bg-teal-600 p-3.5 text-white shadow-sm">
              <div className="text-[11px] font-bold text-teal-100">Total Profit</div>
              <div className="tabular-nums mt-1 text-lg font-black">{formatRs(staffMetrics.totals.profit)}</div>
              <div className="text-[10px] font-semibold text-teal-100">Commission basis</div>
            </div>
            <div className="rounded-2xl bg-emerald-600 p-3.5 text-white shadow-sm">
              <div className="text-[11px] font-bold text-emerald-100">Profit Commission</div>
              <div className="tabular-nums mt-1 text-lg font-black">{formatRs(staffMetrics.totals.commission)}</div>
              <div className="text-[10px] font-semibold text-emerald-100">Rs. 25 per Rs. 500 profit</div>
            </div>
            <div className="rounded-2xl bg-amber-500 p-3.5 text-white shadow-sm">
              <div className="text-[11px] font-bold text-amber-100">Total Earning (+ Bonus)</div>
              <div className="tabular-nums mt-1 text-lg font-black">{formatRs(staffMetrics.totals.earning)}</div>
              <div className="text-[10px] font-semibold text-amber-100">
                Bonus: {formatRs(staffMetrics.totals.targetBonus)}
              </div>
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-[#E5E2D9] bg-white shadow-2xs">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="bg-[#146356] text-[10.5px] font-extrabold uppercase text-white">
                  <tr>
                    <th className="px-3 py-2.5">Salesman</th>
                    <th className="px-3 py-2.5 text-center">Bills</th>
                    <th className="px-3 py-2.5 text-right">Sale</th>
                    <th className="px-3 py-2.5 text-right">Profit</th>
                    <th className="px-3 py-2.5 text-right">Commission</th>
                    <th className="px-3 py-2.5 text-right">Target Bonus</th>
                    <th className="px-3 py-2.5 text-right">Total Earning</th>
                    <th className="px-3 py-2.5 text-right">Khata Baqi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0EDE5]">
                  {staffMetrics.summaries.map((s) => (
                    <tr key={s.staff.id} className="hover:bg-[#FAF9F5]">
                      <td className="px-3 py-2.5 font-extrabold text-slate-900">{s.staff.name}</td>
                      <td className="tabular-nums px-3 py-2.5 text-center text-slate-600">{s.clearedBills}</td>
                      <td className="tabular-nums px-3 py-2.5 text-right font-semibold text-slate-900">
                        {formatRs(s.totalSale)}
                      </td>
                      <td className="tabular-nums px-3 py-2.5 text-right font-bold text-teal-700">
                        {formatRs(s.totalProfit)}
                      </td>
                      <td className="tabular-nums px-3 py-2.5 text-right font-extrabold text-emerald-700">
                        {formatRs(s.totalCommission)}
                      </td>
                      <td className="tabular-nums px-3 py-2.5 text-right font-bold text-amber-800">
                        {formatRs(s.totalTargetBonus)}
                      </td>
                      <td className="tabular-nums px-3 py-2.5 text-right font-black text-slate-900">
                        {formatRs(s.totalEarning)}
                      </td>
                      <td className="tabular-nums px-3 py-2.5 text-right font-bold text-indigo-700">
                        {formatRs(s.khataBalance)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="bg-[#E2EFEA] font-black text-slate-900">
                  <tr>
                    <td className="px-3 py-2.5">TOTAL</td>
                    <td className="tabular-nums px-3 py-2.5 text-center">{staffMetrics.totals.bills}</td>
                    <td className="tabular-nums px-3 py-2.5 text-right">{formatRs(staffMetrics.totals.sale)}</td>
                    <td className="tabular-nums px-3 py-2.5 text-right">{formatRs(staffMetrics.totals.profit)}</td>
                    <td className="tabular-nums px-3 py-2.5 text-right">{formatRs(staffMetrics.totals.commission)}</td>
                    <td className="tabular-nums px-3 py-2.5 text-right">{formatRs(staffMetrics.totals.targetBonus)}</td>
                    <td className="tabular-nums px-3 py-2.5 text-right">{formatRs(staffMetrics.totals.earning)}</td>
                    <td className="px-3 py-2.5" />
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          {selectedStaffId !== 'all' && staffMetrics.summaries[0] && (
            <div className="overflow-hidden rounded-2xl border border-[#E5E2D9] bg-white shadow-2xs">
              <div className="border-b border-[#E5E2D9] bg-[#FAF9F5] px-4 py-2.5 text-xs font-extrabold text-slate-800">
                {staffMetrics.summaries[0].staff.name} — Day-by-Day Commission Detail
              </div>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead className="bg-slate-100 text-[10px] font-extrabold uppercase text-slate-600">
                    <tr>
                      <th className="px-3 py-2">Date</th>
                      <th className="px-3 py-2 text-center">Bills</th>
                      <th className="px-3 py-2 text-right">Sale</th>
                      <th className="px-3 py-2 text-right">Profit</th>
                      <th className="px-3 py-2 text-right">Comm.</th>
                      <th className="px-3 py-2 text-right">Bonus</th>
                      <th className="px-3 py-2 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {staffMetrics.summaries[0].daily
                      .slice()
                      .reverse()
                      .map((d) => (
                        <tr key={d.dateKey}>
                          <td className="px-3 py-2 font-mono font-bold text-slate-800">{d.dateKey}</td>
                          <td className="tabular-nums px-3 py-2 text-center text-slate-600">{d.bills}</td>
                          <td className="tabular-nums px-3 py-2 text-right">{formatRs(d.sale)}</td>
                          <td className="tabular-nums px-3 py-2 text-right text-teal-700">{formatRs(d.profit)}</td>
                          <td className="tabular-nums px-3 py-2 text-right font-bold text-emerald-700">
                            {formatRs(d.commission)}
                          </td>
                          <td className="tabular-nums px-3 py-2 text-right font-bold text-amber-700">
                            {formatRs(d.targetBonus)}
                          </td>
                          <td className="tabular-nums px-3 py-2 text-right font-black text-slate-900">
                            {formatRs(d.totalEarning)}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ===== TAB 5: 150K TARGET REPORT ===== */}
      {activeReport === 'target' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
            <div className="rounded-2xl bg-emerald-600 p-3.5 text-white shadow-sm">
              <div className="text-[11px] font-bold text-emerald-100">Total Collected Sale</div>
              <div className="tabular-nums mt-1 text-lg font-black">{formatRs(staffMetrics.totals.sale)}</div>
              <div className="text-[10px] font-semibold text-emerald-100">{dateKeys.length} day(s) range</div>
            </div>
            <div className="rounded-2xl bg-blue-600 p-3.5 text-white shadow-sm">
              <div className="text-[11px] font-bold text-blue-100">Total Days Target Hit</div>
              <div className="tabular-nums mt-1 text-lg font-black">{staffMetrics.totals.daysHit}</div>
              <div className="text-[10px] font-semibold text-blue-100">Rs. 150,000+ daily</div>
            </div>
            <div className="rounded-2xl bg-amber-500 p-3.5 text-white shadow-sm">
              <div className="text-[11px] font-bold text-amber-100">Target Bonus Earned</div>
              <div className="tabular-nums mt-1 text-lg font-black">{formatRs(staffMetrics.totals.targetBonus)}</div>
              <div className="text-[10px] font-semibold text-amber-100">150k+ par Rs. 10 / 1k</div>
            </div>
            <div className="rounded-2xl bg-slate-800 p-3.5 text-white shadow-sm">
              <div className="text-[11px] font-bold text-slate-300">Daily Target</div>
              <div className="tabular-nums mt-1 text-lg font-black">{formatRs(SALES_TARGET_AMOUNT)}</div>
              <div className="text-[10px] font-semibold text-slate-300">Collection-based PKT</div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {staffMetrics.summaries.map((s) => {
              const latestDay = s.daily[s.daily.length - 1]
              return (
                <div
                  key={s.staff.id}
                  className="rounded-2xl border border-[#E5E2D9] bg-white p-4 shadow-2xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-black text-slate-900">{s.staff.name}</h3>
                      <p className="text-[11px] font-semibold text-slate-500">
                        Best Day: {formatRs(s.bestDaySale)} • Avg/Day: {formatRs(s.avgDailySale)}
                      </p>
                    </div>
                    <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-extrabold text-emerald-800">
                      Hit: {s.targetDaysHit} / {dateKeys.length}
                    </span>
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                    <div className="rounded-xl bg-slate-50 p-2">
                      <div className="text-[10px] font-bold text-slate-500">Total Sale</div>
                      <div className="tabular-nums font-black text-slate-900">{formatRs(s.totalSale)}</div>
                    </div>
                    <div className="rounded-xl bg-amber-50 p-2">
                      <div className="text-[10px] font-bold text-amber-700">Bonus Earned</div>
                      <div className="tabular-nums font-black text-amber-900">{formatRs(s.totalTargetBonus)}</div>
                    </div>
                  </div>

                  {latestDay && (
                    <div className="mt-2.5">
                      <div className="mb-1 flex justify-between text-[10.5px] font-bold text-slate-600">
                        <span>{latestDay.dateKey} Progress</span>
                        <span className={latestDay.targetAchieved ? 'text-emerald-700' : 'text-amber-700'}>
                          {latestDay.targetAchieved
                            ? `HIT ✓ (+${formatRs(latestDay.targetBonus)})`
                            : `Baqi: ${formatRs(latestDay.targetRemaining)}`}
                        </span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={`h-full rounded-full ${
                            latestDay.targetAchieved ? 'bg-emerald-600' : 'bg-amber-500'
                          }`}
                          style={{ width: `${latestDay.targetPct}%` }}
                        />
                      </div>
                    </div>
                  )}

                  {/* Compact Day-by-Day Status Chips */}
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {s.daily.slice(-14).map((d) => (
                      <div
                        key={d.dateKey}
                        title={`${d.dateKey}: ${formatRs(d.sale)}${d.targetAchieved ? ` • Bonus ${formatRs(d.targetBonus)}` : ` • Baqi ${formatRs(d.targetRemaining)}`}`}
                        className={`rounded-lg px-2 py-1 text-[10px] font-bold ${
                          d.targetAchieved
                            ? 'bg-emerald-600 text-white'
                            : d.sale > 0
                              ? 'bg-amber-100 text-amber-900'
                              : 'bg-slate-100 text-slate-400'
                        }`}
                      >
                        {d.dateKey.slice(5)} {d.targetAchieved ? '✓' : `${d.targetPct}%`}
                      </div>
                    ))}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}

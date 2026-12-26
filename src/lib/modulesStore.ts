import type {
  Complaint,
  CustomerKhataEntry,
  DadaAbuEntry,
  DadaAbuWeekSettlement,
  DailyExpense,
  GallaRecord,
  OutsideEntry,
  StockMovement,
  StockTransfer,
} from '../types'
import { idbGet, idbSet } from './storage'

export interface ModulesState {
  stockMovements: StockMovement[]
  stockTransfers: StockTransfer[]
  outsideEntries: OutsideEntry[]
  dadaAbuEntries: DadaAbuEntry[]
  dadaAbuSettlements: DadaAbuWeekSettlement[]
  complaints: Complaint[]
  dailyExpenses: DailyExpense[]
  gallaRecords: GallaRecord[]
  customerKhata: CustomerKhataEntry[]
}

const KEYS = {
  stockMovements: 'mod_stock_movements',
  stockTransfers: 'mod_stock_transfers',
  outsideEntries: 'mod_outside_entries',
  dadaAbuEntries: 'mod_dada_abu_entries',
  dadaAbuSettlements: 'mod_dada_abu_settlements',
  complaints: 'mod_complaints',
  dailyExpenses: 'mod_daily_expenses',
  gallaRecords: 'mod_galla_records',
  customerKhata: 'mod_customer_khata',
}

export async function loadAllModulesData(): Promise<ModulesState> {
  const [
    stockMovements,
    stockTransfers,
    outsideEntries,
    dadaAbuEntries,
    dadaAbuSettlements,
    complaints,
    dailyExpenses,
    gallaRecords,
    customerKhata,
  ] = await Promise.all([
    idbGet<StockMovement[]>(KEYS.stockMovements),
    idbGet<StockTransfer[]>(KEYS.stockTransfers),
    idbGet<OutsideEntry[]>(KEYS.outsideEntries),
    idbGet<DadaAbuEntry[]>(KEYS.dadaAbuEntries),
    idbGet<DadaAbuWeekSettlement[]>(KEYS.dadaAbuSettlements),
    idbGet<Complaint[]>(KEYS.complaints),
    idbGet<DailyExpense[]>(KEYS.dailyExpenses),
    idbGet<GallaRecord[]>(KEYS.gallaRecords),
    idbGet<CustomerKhataEntry[]>(KEYS.customerKhata),
  ])
  return {
    stockMovements: Array.isArray(stockMovements) ? stockMovements : [],
    stockTransfers: Array.isArray(stockTransfers) ? stockTransfers : [],
    outsideEntries: Array.isArray(outsideEntries) ? outsideEntries : [],
    dadaAbuEntries: Array.isArray(dadaAbuEntries) ? dadaAbuEntries : [],
    dadaAbuSettlements: Array.isArray(dadaAbuSettlements) ? dadaAbuSettlements : [],
    complaints: Array.isArray(complaints) ? complaints : [],
    dailyExpenses: Array.isArray(dailyExpenses) ? dailyExpenses : [],
    gallaRecords: Array.isArray(gallaRecords) ? gallaRecords : [],
    customerKhata: Array.isArray(customerKhata) ? customerKhata : [],
  }
}

export const saveStockMovements = (v: StockMovement[]) => idbSet(KEYS.stockMovements, v)
export const saveStockTransfers = (v: StockTransfer[]) => idbSet(KEYS.stockTransfers, v)
export const saveOutsideEntries = (v: OutsideEntry[]) => idbSet(KEYS.outsideEntries, v)
export const saveDadaAbuEntries = (v: DadaAbuEntry[]) => idbSet(KEYS.dadaAbuEntries, v)
export const saveDadaAbuSettlements = (v: DadaAbuWeekSettlement[]) =>
  idbSet(KEYS.dadaAbuSettlements, v)
export const saveComplaints = (v: Complaint[]) => idbSet(KEYS.complaints, v)
export const saveDailyExpenses = (v: DailyExpense[]) => idbSet(KEYS.dailyExpenses, v)
export const saveGallaRecords = (v: GallaRecord[]) => idbSet(KEYS.gallaRecords, v)
export const saveCustomerKhata = (v: CustomerKhataEntry[]) => idbSet(KEYS.customerKhata, v)

// Strict Staff Commission & 150k Target Formula
export function calcProfitCommission(totalProfit: number): number {
  if (!Number.isFinite(totalProfit) || totalProfit <= 0) return 0
  return Math.floor(totalProfit / 500) * 25
}

export const SALES_TARGET_AMOUNT = 150_000
export const SALES_TARGET_BONUS = 1_500

export function calcTargetBonus(totalSales: number): {
  achieved: boolean
  bonus: number
  progressPct: number
  remaining: number
} {
  const safeSales = Math.max(0, Number.isFinite(totalSales) ? totalSales : 0)
  const achieved = safeSales >= SALES_TARGET_AMOUNT
  // Once sales reach 150,000, award 1% in Rs. 1,000 slabs (Rs. 10 per Rs. 1,000):
  // 150k = Rs. 1,500 | 151k = Rs. 1,510 | 160k = Rs. 1,600 | 200k = Rs. 2,000
  const bonus = achieved ? Math.floor(safeSales / 1_000) * 10 : 0
  return {
    achieved,
    bonus,
    progressPct: Math.min(100, Math.round((safeSales / SALES_TARGET_AMOUNT) * 100)),
    remaining: Math.max(0, SALES_TARGET_AMOUNT - safeSales),
  }
}

export function getTotalItemStock(stock?: { main?: number; godown?: number; branch2?: number }): number {
  if (!stock) return 0
  return (stock.main || 0) + (stock.godown || 0) + (stock.branch2 || 0)
}

export function triggerFileDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1500)
}

export function exportCsvExcel(filename: string, headers: string[], rows: (string | number | null | undefined)[][]) {
  const esc = (cell: string | number | null | undefined) => {
    const str = cell === null || cell === undefined ? '' : String(cell)
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`
    }
    return str
  }
  // UTF-8 BOM so Microsoft Excel renders Urdu/symbols properly
  const csv = '\uFEFF' + [headers.map(esc).join(','), ...rows.map((r) => r.map(esc).join(','))].join('\r\n')
  triggerFileDownload(filename, csv, 'text/csv;charset=utf-8;')
}

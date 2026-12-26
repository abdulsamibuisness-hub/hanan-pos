import type {
  AccountEntry,
  AttendanceRecord,
  CommitteeEntry,
  Complaint,
  CustomerKhataEntry,
  DadaAbuEntry,
  DadaAbuWeekSettlement,
  DailyExpense,
  DarazEntry,
  DayLockRecord,
  GallaRecord,
  MaalTrip,
  OutsideEntry,
  OwnerAccount,
  ScrapCategory,
  ScrapDealerSale,
  ScrapIntakeRecord,
  StaffKhataEntry,
  StaffMember,
  StockMovement,
  StockTransfer,
  ActivityLogEntry,
} from '../types'
import { DEFAULT_SCRAP_CATEGORIES } from './scrapHelpers'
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
  staffRoster: StaffMember[]
  attendanceRecords: AttendanceRecord[]
  staffKhataEntries: StaffKhataEntry[]
  darazEntries: DarazEntry[]
  accountEntries: AccountEntry[]
  committeeEntries: CommitteeEntry[]
  // Phase 2
  ownersConfig: OwnerAccount[]
  dayLocks: DayLockRecord[]
  activityLogs: ActivityLogEntry[]
  // Phase 3
  scrapCategories: ScrapCategory[]
  scrapIntakes: ScrapIntakeRecord[]
  scrapSales: ScrapDealerSale[]
  maalTrips: MaalTrip[]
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
  staffRoster: 'mod_staff_roster',
  attendanceRecords: 'mod_attendance_records',
  staffKhataEntries: 'mod_staff_khata_entries',
  darazEntries: 'mod_daraz_entries',
  accountEntries: 'mod_account_entries',
  committeeEntries: 'mod_committee_entries',
  ownersConfig: 'mod_owners_config',
  dayLocks: 'mod_day_locks',
  activityLogs: 'mod_activity_logs',
  scrapCategories: 'mod_scrap_categories',
  scrapIntakes: 'mod_scrap_intakes',
  scrapSales: 'mod_scrap_sales',
  maalTrips: 'mod_maal_trips',
}

export async function loadAllModulesData(): Promise<ModulesState> {
  const results = await Promise.all([
    idbGet<StockMovement[]>(KEYS.stockMovements),
    idbGet<StockTransfer[]>(KEYS.stockTransfers),
    idbGet<OutsideEntry[]>(KEYS.outsideEntries),
    idbGet<DadaAbuEntry[]>(KEYS.dadaAbuEntries),
    idbGet<DadaAbuWeekSettlement[]>(KEYS.dadaAbuSettlements),
    idbGet<Complaint[]>(KEYS.complaints),
    idbGet<DailyExpense[]>(KEYS.dailyExpenses),
    idbGet<GallaRecord[]>(KEYS.gallaRecords),
    idbGet<CustomerKhataEntry[]>(KEYS.customerKhata),
    idbGet<StaffMember[]>(KEYS.staffRoster),
    idbGet<AttendanceRecord[]>(KEYS.attendanceRecords),
    idbGet<StaffKhataEntry[]>(KEYS.staffKhataEntries),
    idbGet<DarazEntry[]>(KEYS.darazEntries),
    idbGet<AccountEntry[]>(KEYS.accountEntries),
    idbGet<CommitteeEntry[]>(KEYS.committeeEntries),
    idbGet<OwnerAccount[]>(KEYS.ownersConfig),
    idbGet<DayLockRecord[]>(KEYS.dayLocks),
    idbGet<ActivityLogEntry[]>(KEYS.activityLogs),
    idbGet<ScrapCategory[]>(KEYS.scrapCategories),
    idbGet<ScrapIntakeRecord[]>(KEYS.scrapIntakes),
    idbGet<ScrapDealerSale[]>(KEYS.scrapSales),
    idbGet<MaalTrip[]>(KEYS.maalTrips),
  ])
  const arr = <T,>(v: T[] | undefined | null): T[] => (Array.isArray(v) ? v : [])
  return {
    stockMovements: arr(results[0]),
    stockTransfers: arr(results[1]),
    outsideEntries: arr(results[2]),
    dadaAbuEntries: arr(results[3]),
    dadaAbuSettlements: arr(results[4]),
    complaints: arr(results[5]),
    dailyExpenses: arr(results[6]),
    gallaRecords: arr(results[7]),
    customerKhata: arr(results[8]),
    staffRoster: arr(results[9]),
    attendanceRecords: arr(results[10]),
    staffKhataEntries: arr(results[11]),
    darazEntries: arr(results[12]),
    accountEntries: arr(results[13]),
    committeeEntries: arr(results[14]),
    ownersConfig: arr(results[15]),
    dayLocks: arr(results[16]),
    activityLogs: arr(results[17]),
    scrapCategories: arr(results[18]).length > 0 ? arr(results[18]) : DEFAULT_SCRAP_CATEGORIES,
    scrapIntakes: arr(results[19]),
    scrapSales: arr(results[20]),
    maalTrips: arr(results[21]),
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
export const saveStaffRoster = (v: StaffMember[]) => idbSet(KEYS.staffRoster, v)
export const saveAttendanceRecords = (v: AttendanceRecord[]) => idbSet(KEYS.attendanceRecords, v)
export const saveStaffKhataEntries = (v: StaffKhataEntry[]) => idbSet(KEYS.staffKhataEntries, v)
export const saveDarazEntries = (v: DarazEntry[]) => idbSet(KEYS.darazEntries, v)
export const saveAccountEntries = (v: AccountEntry[]) => idbSet(KEYS.accountEntries, v)
export const saveCommitteeEntries = (v: CommitteeEntry[]) => idbSet(KEYS.committeeEntries, v)
export const saveOwnersConfig = (v: OwnerAccount[]) => idbSet(KEYS.ownersConfig, v)
export const saveDayLocks = (v: DayLockRecord[]) => idbSet(KEYS.dayLocks, v)
export const saveActivityLogs = (v: ActivityLogEntry[]) => idbSet(KEYS.activityLogs, v)
export const saveScrapCategories = (v: ScrapCategory[]) => idbSet(KEYS.scrapCategories, v)
export const saveScrapIntakes = (v: ScrapIntakeRecord[]) => idbSet(KEYS.scrapIntakes, v)
export const saveScrapSales = (v: ScrapDealerSale[]) => idbSet(KEYS.scrapSales, v)
export const saveMaalTrips = (v: MaalTrip[]) => idbSet(KEYS.maalTrips, v)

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
  const bonus = achieved ? Math.floor(safeSales / 1_000) * 10 : 0
  return {
    achieved,
    bonus,
    progressPct: Math.min(100, Math.round((safeSales / SALES_TARGET_AMOUNT) * 100)),
    remaining: Math.max(0, SALES_TARGET_AMOUNT - safeSales),
  }
}

// Live Total Stock = Main Shop (M) + Godown (G) ONLY (Second Branch excluded!)
export function getTotalItemStock(stock?: { main?: number; godown?: number; branch2?: number }): number {
  if (!stock) return 0
  return (stock.main || 0) + (stock.godown || 0)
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
    if (/[",\n\r]/.test(str)) return `"${str.replace(/"/g, '""')}"`
    return str
  }
  const csv = '\uFEFF' + [headers.map(esc).join(','), ...rows.map((r) => r.map(esc).join(','))].join('\r\n')
  triggerFileDownload(filename, csv, 'text/csv;charset=utf-8;')
}

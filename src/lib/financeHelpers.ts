import { getPktDateKey } from './format'
import type {
  AccountChannel,
  AccountEntry,
  CatalogItem,
  CommitteeEntry,
  CustomerKhataEntry,
  DailyExpense,
  DarazEntry,
  MoneySource,
  OutsideEntry,
  PaymentEntry,
  Receipt,
  StaffKhataEntry,
  StaffMember,
  StaffRole,
} from '../types'

export const MONEY_SOURCES: { id: MoneySource; label: string; shortLabel: string; isCash: boolean }[] = [
  { id: 'upar_galla', label: 'Upar Galla (Main Counter)', shortLabel: 'Upar Galla', isCash: true },
  { id: 'neeche_daraz', label: 'Neeche Daraz / Safe', shortLabel: 'Neeche Daraz', isCash: true },
  { id: 'bank', label: 'Meezan Bank', shortLabel: 'Meezan', isCash: false },
  { id: 'jazzcash', label: 'JazzCash', shortLabel: 'JazzCash', isCash: false },
  { id: 'easypaisa', label: 'EasyPaisa', shortLabel: 'EasyPaisa', isCash: false },
]

export const ACCOUNT_CHANNELS: { id: AccountChannel; label: string; color: string }[] = [
  { id: 'bank', label: 'Meezan Bank', color: 'sky' },
  { id: 'jazzcash', label: 'JazzCash', color: 'rose' },
  { id: 'easypaisa', label: 'EasyPaisa', color: 'emerald' },
]

export const MONEY_SOURCE_LABEL: Record<MoneySource, string> = {
  upar_galla: 'Upar Galla',
  neeche_daraz: 'Neeche Daraz',
  bank: 'Meezan Bank',
  jazzcash: 'JazzCash',
  easypaisa: 'EasyPaisa',
}

export const ACCOUNT_CHANNEL_LABEL: Record<AccountChannel, string> = {
  bank: 'Meezan Bank',
  jazzcash: 'JazzCash',
  easypaisa: 'EasyPaisa',
}

export const STAFF_ROLES: StaffRole[] = ['Helper / Chhota Larka', 'Salesman', 'Godown', 'Other']

// Backward-compatible live stock helper: ONLY Main Shop (M) + Godown (G) count as live stock!
export function getSmartStockStatus(
  item: Pick<CatalogItem, 'stockByLocation' | 'lowStockThreshold'>,
  defaultThreshold = 3,
): {
  hasStockTracking: boolean
  main: number
  godown: number
  total: number
  threshold: number
  isGodownAlert: boolean
  isTrueLowStock: boolean
  isOutOfStock: boolean
} {
  const hasStockTracking = Boolean(item.stockByLocation)
  const main = Math.max(0, Number(item.stockByLocation?.main ?? 0))
  const godown = Math.max(0, Number(item.stockByLocation?.godown ?? 0))
  const total = main + godown
  const threshold = item.lowStockThreshold ?? defaultThreshold
  const isGodownAlert = hasStockTracking && main <= threshold && godown > 0
  const isTrueLowStock = hasStockTracking && total <= threshold
  const isOutOfStock = hasStockTracking && total <= 0
  return {
    hasStockTracking,
    main,
    godown,
    total,
    threshold,
    isGodownAlert,
    isTrueLowStock,
    isOutOfStock,
  }
}

// Normalize legacy settings.salesmen strings into StaffMember records safely (zero data loss)
export function mergeLegacySalesmenIntoRoster(
  roster: StaffMember[],
  salesmenNames: string[],
): StaffMember[] {
  const norm = (v: string) => v.trim().toLowerCase().replace(/\s+/g, ' ')
  const seen = new Set(roster.map((m) => norm(m.name)))
  const merged = [...roster]
  const now = Date.now()
  for (const raw of salesmenNames) {
    const clean = raw.trim().replace(/\s+/g, ' ')
    if (!clean) continue
    const key = norm(clean)
    if (key === 'counter' || key === 'walk in customer') continue
    if (!seen.has(key)) {
      seen.add(key)
      merged.push({
        id: `stf_${key.replace(/[^a-z0-9]+/g, '_')}`,
        name: clean,
        role: 'Salesman',
        active: true,
        createdAt: now,
      })
    }
  }
  return merged
}

// Derive backward-compatible payment breakdown for any old or new Receipt
export function getNormalizedPaymentBreakdown(r: Receipt): PaymentEntry[] {
  if (Array.isArray(r.paymentBreakdown) && r.paymentBreakdown.length > 0) {
    return r.paymentBreakdown
  }
  const defaultSource: 'cash' | AccountChannel = r.paymentMethod === 'Cash' ? 'cash' : 'bank'
  const entries: PaymentEntry[] = []
  const due = Math.max(0, r.remainingBalance ?? 0)
  const scrapCred = Math.max(0, Math.round(r.scrapCredit ?? 0))
  const hasAdv = typeof r.advancePaid === 'number' && r.advancePaid > 0 && r.advancePaid < r.total

  if (r.balanceSettledAt && hasAdv) {
    entries.push({
      id: `${r.id}_adv`,
      source: defaultSource,
      amount: Math.max(0, Math.round(r.advancePaid!)),
      at: r.createdAt,
      note: 'Advance (Biyana)',
    })
    const settledAmt = Math.max(0, Math.round(r.total - scrapCred - r.advancePaid!))
    if (settledAmt > 0) {
      entries.push({
        id: `${r.id}_set`,
        source: r.balanceSettledMethod === 'Cash' ? 'cash' : 'bank',
        amount: settledAmt,
        at: r.balanceSettledAt,
        note: 'Balance Settlement',
      })
    }
    return entries
  }

  const paidNow = Math.max(0, Math.round(r.total - scrapCred - due))
  if (paidNow > 0 || (r.total === 0 && scrapCred === 0)) {
    entries.push({
      id: `${r.id}_p1`,
      source: defaultSource,
      amount: paidNow,
      at: r.createdAt,
    })
  }
  return entries
}

export function getReceiptPaidInfo(r: Receipt): {
  totalPaid: number
  scrapCredit: number
  remaining: number
  isCleared: boolean
  clearedAt: number | null
  breakdown: PaymentEntry[]
} {
  const breakdown = getNormalizedPaymentBreakdown(r)
  const scrapCredit = Math.max(0, Math.round(r.scrapCredit ?? 0))
  const paidFromEntries = breakdown.reduce((s, p) => s + Math.max(0, Math.round(p.amount || 0)), 0)
  const totalPaid =
    typeof r.paidAmount === 'number' && Number.isFinite(r.paidAmount) && !r.paymentBreakdown?.length
      ? Math.max(0, Math.round(r.paidAmount))
      : paidFromEntries
  const remaining = Math.max(0, Math.round(r.total) - totalPaid - scrapCredit)
  const isCleared = remaining <= 0
  let clearedAt: number | null = null
  if (isCleared) {
    if (r.clearedAt) clearedAt = r.clearedAt
    else if (r.balanceSettledAt) clearedAt = r.balanceSettledAt
    else if (breakdown.length > 0) clearedAt = Math.max(...breakdown.map((p) => p.at))
    else clearedAt = r.createdAt
  }
  return { totalPaid, scrapCredit, remaining, isCleared, clearedAt, breakdown }
}

// Compute receipt profit safely (never expose to staff!)
export function computeReceiptProfit(r: Receipt): number {
  if (typeof r.profit === 'number' && Number.isFinite(r.profit)) return Math.round(r.profit)
  let gross = 0
  let hasCost = false
  for (const it of r.items || []) {
    if (typeof it.purchaseCost === 'number' && Number.isFinite(it.purchaseCost)) {
      hasCost = true
      gross += (it.price - it.purchaseCost) * it.qty
    }
  }
  return hasCost ? Math.round(gross - (r.discount || 0)) : 0
}

// Collection-based cash inflow into Upar Galla for a given PKT date
export function getCashSalesCollectedOnDate(receipts: Receipt[], dateKey: string): number {
  let sum = 0
  for (const r of receipts) {
    if (r.deletedAt || r.status === 'Rejected' || r.status === 'Pending Approval') continue
    const { breakdown } = getReceiptPaidInfo(r)
    for (const p of breakdown) {
      if (p.source === 'cash' && getPktDateKey(p.at) === dateKey) {
        sum += Math.max(0, Math.round(p.amount || 0))
      }
    }
  }
  return sum
}

// Collection-based digital inflow for a given PKT date (optionally filtered by channel)
export function getAccountSalesCollectedOnDate(
  receipts: Receipt[],
  dateKey: string,
  channel?: AccountChannel,
): number {
  let sum = 0
  for (const r of receipts) {
    if (r.deletedAt || r.status === 'Rejected' || r.status === 'Pending Approval') continue
    const { breakdown } = getReceiptPaidInfo(r)
    for (const p of breakdown) {
      if (p.source === 'cash') continue
      if (channel && p.source !== channel) continue
      if (getPktDateKey(p.at) === dateKey) {
        sum += Math.max(0, Math.round(p.amount || 0))
      }
    }
  }
  return sum
}

// Collection-based 150k Target amount received on a specific PKT date for a salesman
export function getCollectionSalesOnRange(
  receipts: Receipt[],
  fromMs: number,
  toMs: number,
  matcher?: (r: Receipt) => boolean,
): number {
  let sum = 0
  for (const r of receipts) {
    if (r.deletedAt || r.status === 'Rejected' || r.status === 'Pending Approval') continue
    if (matcher && !matcher(r)) continue
    const { breakdown } = getReceiptPaidInfo(r)
    for (const p of breakdown) {
      if (p.at >= fromMs && p.at <= toMs) {
        sum += Math.max(0, Math.round(p.amount || 0))
      }
    }
  }
  return sum
}

// Profit awarded ONLY on the date the bill reaches 100% Paid / Cleared!
export function getClearedProfitOnRange(
  receipts: Receipt[],
  fromMs: number,
  toMs: number,
  matcher?: (r: Receipt) => boolean,
): number {
  let sum = 0
  for (const r of receipts) {
    if (r.deletedAt || r.status === 'Rejected' || r.status === 'Pending Approval') continue
    if (matcher && !matcher(r)) continue
    const info = getReceiptPaidInfo(r)
    if (info.isCleared && info.clearedAt && info.clearedAt >= fromMs && info.clearedAt <= toMs) {
      sum += computeReceiptProfit(r)
    }
  }
  return sum
}

// Modular Upar Galla Expected Cash formula (Phase 1 + Phase 3 integrated, zero double-counting!)
export interface UparGallaFormulaResult {
  openingCash: number
  cashSalesCollected: number
  shiftsIn: number
  outsideCashOut: number
  expensesFromUpar: number
  staffPayoutsFromUpar: number
  committeeFromUpar: number
  shiftsOut: number
  scrapCashOut: number
  scrapRefundOut: number
  scrapDealerCashIn: number
  scrapExtraPaidOut: number
  maalTripCashOut: number
  maalTripCashIn: number
  expectedCash: number
}

export function calculateUparGallaExpected(params: {
  openingCash: number
  dateKey: string
  receipts: Receipt[]
  outsideEntries: OutsideEntry[]
  expenses: DailyExpense[]
  darazEntries: DarazEntry[]
  accountEntries: AccountEntry[]
  staffKhataEntries: StaffKhataEntry[]
  committeeEntries: CommitteeEntry[]
  scrapCashOut?: number
  scrapRefundOut?: number
  scrapDealerCashIn?: number
  scrapExtraPaidOut?: number
  maalTripCashOut?: number
  maalTripCashIn?: number
}): UparGallaFormulaResult {
  const {
    openingCash,
    dateKey,
    receipts,
    outsideEntries,
    expenses,
    darazEntries,
    accountEntries,
    staffKhataEntries,
    committeeEntries,
    scrapCashOut = 0,
    scrapRefundOut = 0,
    scrapDealerCashIn = 0,
    scrapExtraPaidOut = 0,
    maalTripCashOut = 0,
    maalTripCashIn = 0,
  } = params

  const cashSalesCollected = getCashSalesCollectedOnDate(receipts, dateKey)

  const shiftsInFromDaraz = darazEntries
    .filter((d) => d.dateKey === dateKey && d.direction === 'out' && d.category === 'Shift to Upar Galla')
    .reduce((s, d) => s + d.amount, 0)

  const shiftsInFromAccounts = accountEntries
    .filter(
      (a) =>
        a.dateKey === dateKey &&
        a.direction === 'out' &&
        a.category === 'Account <-> Cash Drawer' &&
        a.linkedSource === 'upar_galla',
    )
    .reduce((s, a) => s + a.amount, 0)

  const shiftsOutToDaraz = darazEntries
    .filter((d) => d.dateKey === dateKey && d.direction === 'in' && d.category === 'Shift from Upar Galla')
    .reduce((s, d) => s + d.amount, 0)

  const shiftsOutToAccounts = accountEntries
    .filter(
      (a) =>
        a.dateKey === dateKey &&
        a.direction === 'in' &&
        a.category === 'Account <-> Cash Drawer' &&
        a.linkedSource === 'upar_galla',
    )
    .reduce((s, a) => s + a.amount, 0)

  const outsideCashOut = outsideEntries
    .filter(
      (e) =>
        e.paymentMode === 'Cash' &&
        e.purchaseCost !== null &&
        getPktDateKey(e.createdAt) === dateKey,
    )
    .reduce((s, e) => s + (e.purchaseCost || 0) * e.qty, 0)

  const expensesFromUpar = expenses
    .filter(
      (e) => !e.deletedAt && e.dateKey === dateKey && (e.source || 'upar_galla') === 'upar_galla',
    )
    .reduce((s, e) => s + e.amount, 0)

  const staffPayoutsFromUpar = staffKhataEntries
    .filter((t) => t.dateKey === dateKey && t.direction === 'debit' && t.source === 'upar_galla')
    .reduce((s, t) => s + t.amount, 0)

  const committeeFromUpar = committeeEntries
    .filter((c) => c.dateKey === dateKey)
    .reduce((s, c) => s + (c.uparGallaAmount || 0), 0)

  const shiftsIn = shiftsInFromDaraz + shiftsInFromAccounts
  const shiftsOut = shiftsOutToDaraz + shiftsOutToAccounts
  const expectedCash = Math.round(
    openingCash +
      cashSalesCollected +
      shiftsIn +
      scrapDealerCashIn +
      maalTripCashIn -
      outsideCashOut -
      expensesFromUpar -
      staffPayoutsFromUpar -
      committeeFromUpar -
      shiftsOut -
      scrapCashOut -
      scrapRefundOut -
      scrapExtraPaidOut -
      maalTripCashOut,
  )

  return {
    openingCash,
    cashSalesCollected,
    shiftsIn,
    outsideCashOut,
    expensesFromUpar,
    staffPayoutsFromUpar,
    committeeFromUpar,
    shiftsOut,
    scrapCashOut,
    scrapRefundOut,
    scrapDealerCashIn,
    scrapExtraPaidOut,
    maalTripCashOut,
    maalTripCashIn,
    expectedCash,
  }
}

export function getDarazRunningBalance(entries: DarazEntry[]): number {
  return entries.reduce((sum, e) => sum + (e.direction === 'in' ? e.amount : -e.amount), 0)
}

export function getAccountBalances(
  receipts: Receipt[],
  accountEntries: AccountEntry[],
): Record<AccountChannel, number> & { total: number } {
  const balances: Record<AccountChannel, number> = { bank: 0, jazzcash: 0, easypaisa: 0 }

  for (const r of receipts) {
    if (r.deletedAt || r.status === 'Rejected' || r.status === 'Pending Approval') continue
    const { breakdown } = getReceiptPaidInfo(r)
    for (const p of breakdown) {
      if (p.source === 'cash') continue
      balances[p.source] += Math.max(0, Math.round(p.amount || 0))
    }
  }

  for (const e of accountEntries) {
    balances[e.channel] += e.direction === 'in' ? e.amount : -e.amount
  }

  return { ...balances, total: balances.bank + balances.jazzcash + balances.easypaisa }
}

export function getStaffKhataBalance(entries: StaffKhataEntry[], staffId: string): {
  totalCredit: number
  totalDebit: number
  balance: number // > 0 means Balance Payable to Staff, < 0 excess advance taken
} {
  let totalCredit = 0
  let totalDebit = 0
  for (const e of entries) {
    if (e.staffId !== staffId) continue
    if (e.direction === 'credit') totalCredit += e.amount
    else totalDebit += e.amount
  }
  return { totalCredit, totalDebit, balance: totalCredit - totalDebit }
}

export interface CustomerKhataReconciledStats {
  totalUdhaar: number
  paid: number
  balance: number
  unpaidBills: number
}

/**
 * Single source of truth for Customer Udhaar Khata & Dashboard "Lene Hain (Credit)".
 * - Reconciles each linked bill against the live Receipt's remainingBalance (so older settled bills never inflate balance).
 * - Excludes soft-deleted/cancelled receipts from active balance.
 * - Counts unlinked unpaid receipts (Biyana bills without a Khata card) ONCE, never double-counting Khata bills.
 */
export function computeCustomerKhataSummary(
  entries: CustomerKhataEntry[],
  receipts: Receipt[],
): {
  statsByCustomerId: Map<string, CustomerKhataReconciledStats>
  khataDueTotal: number
  khataPaidTotal: number
  khataCustomersDueCount: number
  unlinkedBillDueTotal: number
  unlinkedBillDueCount: number
  unlinkedDueReceipts: Receipt[]
  totalReceivable: number
  totalDueBillsCount: number
} {
  const activeById = new Map<string, Receipt>()
  const activeByInv = new Map<string, Receipt>()
  const allById = new Map<string, Receipt>()
  for (const r of receipts) {
    allById.set(r.id, r)
    if (!r.deletedAt && r.status !== 'Rejected' && r.status !== 'Pending Approval') {
      activeById.set(r.id, r)
      if (r.invoiceNumber) {
        activeByInv.set(r.invoiceNumber.trim().toLowerCase(), r)
      }
    }
  }

  const linkedReceiptIds = new Set<string>()
  const linkedInvoices = new Set<string>()
  const statsByCustomerId = new Map<string, CustomerKhataReconciledStats>()

  let khataDueTotal = 0
  let khataPaidTotal = 0
  let khataCustomersDueCount = 0
  let khataUnpaidBillsCount = 0

  for (const c of entries) {
    const hasTxList = Array.isArray(c.transactions) && c.transactions.length > 0
    if (!hasTxList) {
      const total = Math.max(0, Math.round(c.totalUdhaar || 0))
      const paid = Math.max(0, Math.round(c.paymentsReceived || 0))
      const balance = Math.max(0, total - paid)
      statsByCustomerId.set(c.id, { totalUdhaar: total, paid, balance, unpaidBills: 0 })
      khataDueTotal += balance
      khataPaidTotal += paid
      if (balance > 0) khataCustomersDueCount += 1
      continue
    }

    let linkedUdhaar = 0
    let linkedDue = 0
    let manualUdhaar = 0
    let manualPaid = 0
    let unpaidBills = 0

    for (const tx of c.transactions) {
      const amt = Math.max(0, Math.round(tx.amount || 0))
      if (tx.type === 'udhaar') {
        const ctxReceiptId = tx.id.startsWith('ctx_') ? tx.id.slice(4) : ''
        if (ctxReceiptId && allById.get(ctxReceiptId)?.deletedAt) {
          linkedReceiptIds.add(ctxReceiptId)
          continue
        }
        let linked = ctxReceiptId ? activeById.get(ctxReceiptId) : undefined
        if (!linked && tx.note) {
          const m = tx.note.match(/Bill\s*#\s*([^\s•—]+)/i)
          if (m?.[1]) {
            linked = activeByInv.get(m[1].trim().toLowerCase())
          }
        }
        if (linked) {
          linkedReceiptIds.add(linked.id)
          if (linked.invoiceNumber) linkedInvoices.add(linked.invoiceNumber.trim().toLowerCase())
          const billDue = Math.min(amt, Math.max(0, Math.round(linked.remainingBalance ?? 0)))
          linkedUdhaar += amt
          linkedDue += billDue
          if (billDue > 0) unpaidBills += 1
        } else {
          manualUdhaar += amt
        }
      } else {
        const isLinkedBillPayment =
          tx.id.startsWith('ckp_') || /^Payment\s*[—-]\s*Bill\s*#/i.test(tx.note || '')
        if (!isLinkedBillPayment) {
          manualPaid += amt
        }
      }
    }

    const totalUdhaar = linkedUdhaar + manualUdhaar
    const balance = Math.max(0, linkedDue + manualUdhaar - manualPaid)
    const paid = Math.max(0, totalUdhaar - balance)
    statsByCustomerId.set(c.id, { totalUdhaar, paid, balance, unpaidBills })
    khataDueTotal += balance
    khataPaidTotal += paid
    khataUnpaidBillsCount += unpaidBills
    if (balance > 0) khataCustomersDueCount += 1
  }

  let unlinkedBillDueTotal = 0
  let unlinkedBillDueCount = 0
  const unlinkedDueReceipts: Receipt[] = []
  for (const r of activeById.values()) {
    const due = Math.max(0, Math.round(r.remainingBalance ?? 0))
    if (due <= 0) continue
    const invKey = (r.invoiceNumber || '').trim().toLowerCase()
    if (linkedReceiptIds.has(r.id) || (invKey && linkedInvoices.has(invKey))) continue
    unlinkedBillDueTotal += due
    unlinkedBillDueCount += 1
    unlinkedDueReceipts.push(r)
  }
  unlinkedDueReceipts.sort((a, b) => b.createdAt - a.createdAt)

  return {
    statsByCustomerId,
    khataDueTotal,
    khataPaidTotal,
    khataCustomersDueCount,
    unlinkedBillDueTotal,
    unlinkedBillDueCount,
    unlinkedDueReceipts,
    totalReceivable: khataDueTotal + unlinkedBillDueTotal,
    totalDueBillsCount: khataUnpaidBillsCount + unlinkedBillDueCount,
  }
}

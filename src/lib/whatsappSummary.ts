import { formatRs } from './format'
import { computeReceiptProfit, getAccountBalances, getDarazRunningBalance, getReceiptPaidInfo } from './financeHelpers'
import type {
  AccountEntry,
  CommitteeEntry,
  DailyExpense,
  DarazEntry,
  MaalTrip,
  Receipt,
  ScrapDealerSale,
  ScrapIntakeRecord,
  StaffKhataEntry,
} from '../types'

export interface NightlySummaryParams {
  dateKey: string
  shopShortName: string
  closedByName: string
  receipts: Receipt[]
  expenses: DailyExpense[]
  committeeEntries: CommitteeEntry[]
  darazEntries: DarazEntry[]
  accountEntries: AccountEntry[]
  staffKhataEntries: StaffKhataEntry[]
  scrapIntakes: ScrapIntakeRecord[]
  scrapSales: ScrapDealerSale[]
  maalTrips: MaalTrip[]
  uparClosingCash: number
}

export function buildNightlyWhatsAppText(p: NightlySummaryParams): string {
  const dayBills = p.receipts.filter(
    (r) => !r.deletedAt && r.status !== 'Rejected' && r.status !== 'Pending Approval',
  )
  const daySales = dayBills
    .filter((r) => new Date(r.createdAt + 5 * 3600_000).toISOString().slice(0, 10) === p.dateKey)
  const totalSales = daySales.reduce((s, r) => s + r.total, 0)
  const netProfit = daySales.reduce((s, r) => s + computeReceiptProfit(r), 0)

  let cashCollected = 0
  let bankCollected = 0
  let jazzCollected = 0
  let easyCollected = 0
  let pendingUdhaarToday = 0

  for (const r of dayBills) {
    const info = getReceiptPaidInfo(r)
    for (const pay of info.breakdown) {
      const pKey = new Date(pay.at + 5 * 3600_000).toISOString().slice(0, 10)
      if (pKey !== p.dateKey) continue
      if (pay.source === 'cash') cashCollected += pay.amount
      else if (pay.source === 'bank') bankCollected += pay.amount
      else if (pay.source === 'jazzcash') jazzCollected += pay.amount
      else if (pay.source === 'easypaisa') easyCollected += pay.amount
    }
    if (new Date(r.createdAt + 5 * 3600_000).toISOString().slice(0, 10) === p.dateKey && info.remaining > 0) {
      pendingUdhaarToday += info.remaining
    }
  }

  const dayExpenses = p.expenses
    .filter((e) => !e.deletedAt && e.dateKey === p.dateKey)
    .reduce((s, e) => s + e.amount, 0)
  const dayCommittee = p.committeeEntries
    .filter((c) => c.dateKey === p.dateKey)
    .reduce((s, c) => s + c.totalAmount, 0)
  const dayStaffPayouts = p.staffKhataEntries
    .filter((t) => t.dateKey === p.dateKey && t.direction === 'debit')
    .reduce((s, t) => s + t.amount, 0)

  const homeMap = new Map<string, number>()
  for (const d of p.darazEntries) {
    if (d.dateKey === p.dateKey && d.direction === 'out' && d.category === 'Home / Personal Withdrawal') {
      const who = d.ownerTag || d.handledBy || 'Owner'
      homeMap.set(who, (homeMap.get(who) || 0) + d.amount)
    }
  }
  for (const a of p.accountEntries) {
    if (a.dateKey === p.dateKey && a.direction === 'out' && a.category === 'Owner Home Withdrawal') {
      const who = a.ownerTag || a.handledBy || 'Owner'
      homeMap.set(who, (homeMap.get(who) || 0) + a.amount)
    }
  }
  const homeLines = Array.from(homeMap.entries())
    .map(([k, v]) => `  • ${k}: ${formatRs(v)}`)
    .join('\n')

  const scrapInToday = p.scrapIntakes
    .filter((s) => !s.deletedAt && s.dateKey === p.dateKey)
    .reduce((sum, x) => sum + x.totalAmount, 0)
  const scrapSalesToday = p.scrapSales
    .filter((s) => !s.deletedAt && s.dateKey === p.dateKey)
    .reduce((sum, x) => sum + x.totalDealAmount, 0)
  const openTripsCount = p.maalTrips.filter((t) => !t.deletedAt && t.status === 'open').length
  const tripsToday = p.maalTrips.filter((t) => !t.deletedAt && t.dateKey === p.dateKey)
  const maalToday = tripsToday.reduce(
    (s, t) => s + (t.vendorPayments || []).reduce((vs, vp) => vs + vp.amount, 0),
    0,
  )

  const darazBal = getDarazRunningBalance(p.darazEntries)
  const accBal = getAccountBalances(p.receipts, p.accountEntries)

  return [
    `*${p.shopShortName} — Nightly Summary*`,
    `Date: ${p.dateKey} | Closed By: ${p.closedByName}`,
    `────────────────────`,
    `📊 *Sales:* ${formatRs(totalSales)} (${daySales.length} bills)`,
    `💹 *Munafa:* ${formatRs(netProfit)}`,
    `🕒 *New Pending Udhaar:* ${formatRs(pendingUdhaarToday)}`,
    ``,
    `💵 *Collections Today:*`,
    `  • Cash: ${formatRs(cashCollected)}`,
    `  • Bank: ${formatRs(bankCollected)}`,
    `  • JazzCash: ${formatRs(jazzCollected)}`,
    `  • EasyPaisa: ${formatRs(easyCollected)}`,
    ``,
    `📉 *Aaj ka Kharcha:*`,
    `  • Expenses: ${formatRs(dayExpenses)}`,
    `  • Committee: ${formatRs(dayCommittee)}`,
    `  • Staff Payouts: ${formatRs(dayStaffPayouts)}`,
    homeLines ? `  • Home Withdrawals:\n${homeLines}` : `  • Home Withdrawals: Rs. 0`,
    ``,
    `♻️ *Scrap Today:* In ${formatRs(scrapInToday)} | Sold ${formatRs(scrapSalesToday)}`,
    `🚚 *Maal Trips Today:* ${formatRs(maalToday)}${openTripsCount > 0 ? ` (${openTripsCount} open)` : ''}`,
    `────────────────────`,
    `💰 *Closing Balances:*`,
    `  • Upar Galla: ${formatRs(p.uparClosingCash)}`,
    `  • Neeche Daraz: ${formatRs(darazBal)}`,
    `  • Bank: ${formatRs(accBal.bank)} | JC: ${formatRs(accBal.jazzcash)} | EP: ${formatRs(accBal.easypaisa)}`,
    `  • Total Accounts: ${formatRs(accBal.total)}`,
  ].join('\n')
}

export function openNightlyWhatsApp(text: string, ownerPhone?: string) {
  const clean = (ownerPhone || '').replace(/[^\d]/g, '')
  const intl = clean.startsWith('0') ? `92${clean.slice(1)}` : clean
  const url = intl
    ? `https://wa.me/${intl}?text=${encodeURIComponent(text)}`
    : `https://wa.me/?text=${encodeURIComponent(text)}`
  window.open(url, '_blank')
}

export function printTallySlipHtml(receipt: Receipt, shopShortName: string, talliedBy: string) {
  const win = window.open('', '_blank', 'width=360,height=600')
  if (!win) return
  const rows = receipt.items
    .map(
      (it) => `
      <div style="display:flex;justify-content:space-between;align-items:flex-start;padding:6px 0;border-bottom:1px dashed #999;font-size:13px;font-weight:700;">
        <span style="flex:1;">[ &nbsp; ] ${it.name}</span>
        <span style="margin-left:8px;white-space:nowrap;">× ${it.qty}</span>
      </div>`,
    )
    .join('')
  win.document.write(`<!doctype html><html><head><title>Tally Slip</title><style>body{font-family:monospace;width:72mm;margin:0 auto;padding:8px;color:#000;}@media print{@page{margin:0;}}</style></head><body>
    <div style="text-align:center;border:2px dashed #000;padding:6px;margin-bottom:8px;">
      <div style="font-size:14px;font-weight:900;">${shopShortName}</div>
      <div style="font-size:12px;font-weight:900;letter-spacing:1px;">*** TALLY SLIP — NOT FINAL BILL ***</div>
    </div>
    <div style="font-size:11px;margin-bottom:8px;">
      <div><strong>Salesman:</strong> ${receipt.salesman}</div>
      <div><strong>Customer:</strong> ${receipt.customerName || 'Walk-in'}</div>
      <div><strong>Tallied By:</strong> ${talliedBy}</div>
      <div><strong>Time:</strong> ${new Date().toLocaleString()}</div>
    </div>
    ${rows}
    <div style="margin-top:12px;text-align:center;font-size:11px;font-weight:700;">Verify every item before Owner Approval</div>
    <script>window.onload=()=>{window.print();setTimeout(()=>window.close(),400);}</script>
  </body></html>`)
  win.document.close()
}

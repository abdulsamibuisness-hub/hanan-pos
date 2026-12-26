import {
  ArrowLeftRight,
  CheckCircle2,
  ChevronRight,
  Lock,
  MessageCircle,
  Truck,
  X,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { formatRs, sanitizeNumberInput } from '../../lib/format'
import { verifyPinAgainstOwners } from '../../lib/ownerAuth'
import { buildNightlyWhatsAppText, openNightlyWhatsApp } from '../../lib/whatsappSummary'
import type {
  AccountEntry,
  CommitteeEntry,
  DailyExpense,
  DarazEntry,
  MaalTrip,
  NoteBreakdown,
  OwnerAccount,
  Receipt,
  ScrapDealerSale,
  ScrapIntakeRecord,
  StaffKhataEntry,
} from '../../types'

interface CloseDayModalProps {
  open: boolean
  dateKey: string
  shopShortName: string
  ownerWhatsApp?: string
  owners: OwnerAccount[]
  legacyOwnerPin: string
  expectedUparCash: number
  openingCash: number
  receipts: Receipt[]
  expenses: DailyExpense[]
  committeeEntries: CommitteeEntry[]
  darazEntries: DarazEntry[]
  accountEntries: AccountEntry[]
  staffKhataEntries: StaffKhataEntry[]
  scrapIntakes: ScrapIntakeRecord[]
  scrapSales: ScrapDealerSale[]
  maalTrips: MaalTrip[]
  peopleOptions: string[]
  defaultPerson: string
  onClose: () => void
  onShiftToDaraz: (amount: number, handledBy: string, note?: string) => void
  onFinalizeCloseDay: (params: {
    dateKey: string
    closingExpected: number
    cashWithdrawal: number
    closingCash: number
    physicalCash?: number
    difference?: number
    closingNotes?: NoteBreakdown
    closingCountedBy: string
    ownerId: string
    ownerName: string
  }) => void
}

const DENOMS: (keyof NoteBreakdown)[] = ['5000', '1000', '500', '100', '50', '20', '10']
const EMPTY_NOTES: NoteBreakdown = { '5000': 0, '1000': 0, '500': 0, '100': 0, '50': 0, '20': 0, '10': 0 }

export function CloseDayModal({
  open,
  dateKey,
  shopShortName,
  ownerWhatsApp,
  owners,
  legacyOwnerPin,
  expectedUparCash,
  openingCash,
  receipts,
  expenses,
  committeeEntries,
  darazEntries,
  accountEntries,
  staffKhataEntries,
  scrapIntakes,
  scrapSales,
  maalTrips,
  peopleOptions,
  defaultPerson,
  onClose,
  onShiftToDaraz,
  onFinalizeCloseDay,
}: CloseDayModalProps) {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1)
  const [shiftAmt, setShiftAmt] = useState('')
  const [shiftedTotal, setShiftedTotal] = useState(0)
  const [notes, setNotes] = useState<NoteBreakdown>({ ...EMPTY_NOTES })
  const [countedBy, setCountedBy] = useState(defaultPerson || 'Owner')
  const [pin, setPin] = useState('')
  const [pinError, setPinError] = useState('')
  const [closedByName, setClosedByName] = useState('')

  const dayStats = useMemo(() => {
    const exp = expenses.filter((e) => !e.deletedAt && e.dateKey === dateKey).reduce((s, e) => s + e.amount, 0)
    const comm = committeeEntries.filter((c) => c.dateKey === dateKey).reduce((s, c) => s + c.totalAmount, 0)
    const homeDaraz = darazEntries
      .filter((d) => d.dateKey === dateKey && d.direction === 'out' && d.category === 'Home / Personal Withdrawal')
      .reduce((s, d) => s + d.amount, 0)
    const homeAcc = accountEntries
      .filter((a) => a.dateKey === dateKey && a.direction === 'out' && a.category === 'Owner Home Withdrawal')
      .reduce((s, a) => s + a.amount, 0)
    const staffPay = staffKhataEntries
      .filter((t) => t.dateKey === dateKey && t.direction === 'debit')
      .reduce((s, t) => s + t.amount, 0)
    const scrapIn = scrapIntakes.filter((s) => !s.deletedAt && s.dateKey === dateKey).reduce((s, x) => s + x.totalAmount, 0)
    const scrapSold = scrapSales.filter((s) => !s.deletedAt && s.dateKey === dateKey).reduce((s, x) => s + x.totalDealAmount, 0)
    const openTrips = maalTrips.filter((t) => !t.deletedAt && t.status === 'open').length
    return { exp, comm, home: homeDaraz + homeAcc, staffPay, scrapIn, scrapSold, openTrips }
  }, [dateKey, expenses, committeeEntries, darazEntries, accountEntries, staffKhataEntries, scrapIntakes, scrapSales, maalTrips])

  const allPeople = useMemo(
    () => Array.from(new Set(['Owner', defaultPerson, ...peopleOptions].filter(Boolean))),
    [defaultPerson, peopleOptions],
  )

  if (!open) return null

  const liveExpected = expectedUparCash - shiftedTotal
  const physicalTotal = DENOMS.reduce((s, d) => s + Number(d) * (notes[d] || 0), 0)
  const diff = physicalTotal > 0 ? physicalTotal - liveExpected : 0
  const closingCashAfterShift = liveExpected

  const handleDoShift = () => {
    const amt = Math.max(0, Math.round(sanitizeNumberInput(shiftAmt)))
    if (amt <= 0) return
    onShiftToDaraz(amt, countedBy, 'Close Day big notes shift')
    setShiftedTotal((prev) => prev + amt)
    setShiftAmt('')
  }

  const handleConfirmLock = async () => {
    setPinError('')
    const matched = await verifyPinAgainstOwners(pin, owners, legacyOwnerPin)
    if (!matched) {
      setPinError('Invalid 4-digit Owner PIN.')
      return
    }
    onFinalizeCloseDay({
      dateKey,
      closingExpected: expectedUparCash,
      cashWithdrawal: shiftedTotal,
      closingCash: closingCashAfterShift,
      physicalCash: physicalTotal > 0 ? physicalTotal : undefined,
      difference: physicalTotal > 0 ? diff : undefined,
      closingNotes: physicalTotal > 0 ? notes : undefined,
      closingCountedBy: countedBy,
      ownerId: matched.ownerId,
      ownerName: matched.ownerName,
    })
    setClosedByName(matched.ownerName)
    setStep(4)
  }

  const handleSendWhatsApp = () => {
    const txt = buildNightlyWhatsAppText({
      dateKey,
      shopShortName,
      closedByName: closedByName || countedBy,
      receipts,
      expenses,
      committeeEntries,
      darazEntries,
      accountEntries,
      staffKhataEntries,
      scrapIntakes,
      scrapSales,
      maalTrips,
      uparClosingCash: closingCashAfterShift,
    })
    openNightlyWhatsApp(txt, ownerWhatsApp)
  }

  return (
    <div
      className="fixed inset-0 z-[65] flex items-end justify-center bg-slate-950/65 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92vh] w-full max-w-lg flex-col rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div>
            <h2 className="text-base font-extrabold text-slate-900">Close Day Wizard — {dateKey}</h2>
            <p className="text-[11px] text-slate-500">Step {step} of 4 • Opening: {formatRs(openingCash)}</p>
          </div>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-700">
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Step Progress */}
        <div className="grid grid-cols-4 gap-1 bg-slate-50 px-5 py-2">
          {[1, 2, 3, 4].map((s) => (
            <div key={s} className={`h-1.5 rounded-full ${s <= step ? 'bg-[#146356]' : 'bg-slate-200'}`} />
          ))}
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {step === 1 && (
            <div className="space-y-3">
              <h3 className="text-sm font-extrabold text-slate-900">Step 1 — Aaj ka Kharcha Check Karein</h3>
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="rounded-xl bg-rose-50 p-3">
                  <div className="text-[10px] font-bold uppercase text-rose-700">Daily Expenses</div>
                  <div className="tabular-nums mt-0.5 text-base font-extrabold text-rose-950">{formatRs(dayStats.exp)}</div>
                </div>
                <div className="rounded-xl bg-amber-50 p-3">
                  <div className="text-[10px] font-bold uppercase text-amber-800">Committee</div>
                  <div className="tabular-nums mt-0.5 text-base font-extrabold text-amber-950">{formatRs(dayStats.comm)}</div>
                </div>
                <div className="rounded-xl bg-indigo-50 p-3">
                  <div className="text-[10px] font-bold uppercase text-indigo-800">Home Withdrawals</div>
                  <div className="tabular-nums mt-0.5 text-base font-extrabold text-indigo-950">{formatRs(dayStats.home)}</div>
                </div>
                <div className="rounded-xl bg-sky-50 p-3">
                  <div className="text-[10px] font-bold uppercase text-sky-800">Staff Payouts</div>
                  <div className="tabular-nums mt-0.5 text-base font-extrabold text-sky-950">{formatRs(dayStats.staffPay)}</div>
                </div>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-[#F6F4EE] p-3 text-xs space-y-1">
                <div className="flex justify-between">
                  <span className="font-semibold text-slate-600">Scrap Today (In / Sold):</span>
                  <span className="font-extrabold">{formatRs(dayStats.scrapIn)} / {formatRs(dayStats.scrapSold)}</span>
                </div>
                {dayStats.openTrips > 0 && (
                  <div className="flex items-center gap-1.5 font-bold text-amber-800">
                    <Truck className="h-3.5 w-3.5" />
                    {dayStats.openTrips} Maal Trip(s) still open — close after return!
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={() => setStep(2)}
                className="flex h-11 w-full items-center justify-center gap-1 rounded-2xl bg-[#146356] text-xs font-extrabold text-white"
              >
                Next: Shift Big Notes <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-3">
              <h3 className="text-sm font-extrabold text-slate-900">Step 2 — Shift Big Notes (Optional)</h3>
              <p className="text-xs text-slate-500">
                Current Upar Galla Expected: <strong className="text-[#146356]">{formatRs(liveExpected)}</strong>
              </p>
              <div className="flex gap-2">
                <input
                  type="number"
                  min="0"
                  placeholder="Amount to shift → Neeche Daraz"
                  value={shiftAmt}
                  onChange={(e) => setShiftAmt(e.target.value)}
                  className="h-11 flex-1 rounded-xl border border-slate-200 px-3 text-sm font-bold"
                />
                <button
                  type="button"
                  onClick={handleDoShift}
                  className="flex h-11 items-center gap-1 rounded-xl bg-slate-900 px-3.5 text-xs font-bold text-white"
                >
                  <ArrowLeftRight className="h-3.5 w-3.5" />
                  Shift
                </button>
              </div>
              {shiftedTotal > 0 && (
                <div className="rounded-xl bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800">
                  Shifted to Neeche Daraz: {formatRs(shiftedTotal)}
                </div>
              )}
              <div className="flex gap-2">
                <button type="button" onClick={() => setStep(1)} className="h-11 flex-1 rounded-xl border border-slate-200 text-xs font-bold">
                  Back
                </button>
                <button type="button" onClick={() => setStep(3)} className="h-11 flex-[1.6] rounded-xl bg-[#146356] text-xs font-extrabold text-white">
                  Next: Count Notes &amp; PIN
                </button>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-3">
              <h3 className="text-sm font-extrabold text-slate-900">Step 3 — Count Remaining Notes &amp; Owner PIN</h3>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {DENOMS.map((d) => (
                  <div key={d} className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-2 py-1.5">
                    <span className="text-[11px] font-extrabold">{d}</span>
                    <input
                      type="number"
                      min="0"
                      value={notes[d] || ''}
                      onChange={(e) =>
                        setNotes((p) => ({ ...p, [d]: Math.max(0, Math.round(Number(e.target.value) || 0)) }))
                      }
                      className="w-12 rounded border border-slate-200 bg-white px-1 py-0.5 text-right text-xs font-bold"
                    />
                  </div>
                ))}
              </div>
              <div className="flex flex-wrap justify-between gap-2 rounded-2xl bg-[#F6F4EE] px-3.5 py-2.5 text-xs font-extrabold">
                <span>Expected: {formatRs(liveExpected)}</span>
                <span>Physical: {formatRs(physicalTotal)}</span>
                <span className={diff === 0 ? 'text-emerald-700' : diff < 0 ? 'text-rose-700' : 'text-sky-700'}>
                  {physicalTotal === 0 ? '—' : diff === 0 ? 'EXACT' : diff < 0 ? `SHORT ${formatRs(Math.abs(diff))}` : `EXCESS +${formatRs(diff)}`}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={countedBy}
                  onChange={(e) => setCountedBy(e.target.value)}
                  className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-bold"
                >
                  {allPeople.map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  placeholder="Owner 4-digit PIN"
                  value={pin}
                  onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  className="h-11 rounded-xl border-2 border-slate-200 px-3 text-center font-mono text-base font-extrabold tracking-widest focus:border-[#146356] focus:outline-none"
                />
              </div>
              {pinError && <p className="text-xs font-bold text-rose-600">{pinError}</p>}
              <div className="flex gap-2">
                <button type="button" onClick={() => setStep(2)} className="h-11 flex-1 rounded-xl border border-slate-200 text-xs font-bold">
                  Back
                </button>
                <button
                  type="button"
                  disabled={pin.length !== 4}
                  onClick={() => void handleConfirmLock()}
                  className="flex h-11 flex-[1.6] items-center justify-center gap-1.5 rounded-xl bg-slate-900 text-xs font-extrabold text-white disabled:opacity-40"
                >
                  <Lock className="h-4 w-4" />
                  Lock Day &amp; Close
                </button>
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-4 py-4 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
                <CheckCircle2 className="h-8 w-8" />
              </div>
              <div>
                <h3 className="text-lg font-extrabold text-slate-900">Day Locked &amp; Closed!</h3>
                <p className="mt-1 text-xs text-slate-500">
                  Locked by <strong>{closedByName}</strong> • Next Day Opening: <strong>{formatRs(closingCashAfterShift)}</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={handleSendWhatsApp}
                className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 text-sm font-extrabold text-white shadow-sm hover:bg-emerald-700"
              >
                <MessageCircle className="h-5 w-5" />
                Send Nightly Summary (WhatsApp)
              </button>
              <button type="button" onClick={onClose} className="h-10 w-full rounded-xl border border-slate-200 text-xs font-bold text-slate-700">
                Done
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

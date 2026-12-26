import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Banknote,
  CheckCircle2,
  Clock,
  History,
  Lock,
  Plus,
  Unlock,
  Users,
  Vault,
  X,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import {
  ACCOUNT_CHANNELS,
  ACCOUNT_CHANNEL_LABEL,
  calculateUparGallaExpected,
  getDarazRunningBalance,
} from '../lib/financeHelpers'
import { formatDateTime, formatRs, generateId, getPktDateKey, sanitizeNumberInput } from '../lib/format'
import type {
  AccountChannel,
  AccountEntry,
  CommitteeEntry,
  DailyExpense,
  DarazCategory,
  DarazEntry,
  GallaRecord,
  NoteBreakdown,
  OutsideEntry,
  Receipt,
  StaffKhataEntry,
} from '../types'

interface GallaTabProps {
  records: GallaRecord[]
  receipts: Receipt[]
  outsideEntries: OutsideEntry[]
  expenses: DailyExpense[]
  darazEntries: DarazEntry[]
  accountEntries: AccountEntry[]
  staffKhataEntries: StaffKhataEntry[]
  committeeEntries: CommitteeEntry[]
  peopleOptions: string[]
  defaultPerson: string
  onSaveRecord: (record: GallaRecord) => void
  onAddDarazEntry: (entry: DarazEntry) => void
  onAddAccountEntry: (entry: AccountEntry) => void
  onAddCommitteeEntry: (entry: CommitteeEntry) => void
  onToast: (msg: string, tone?: 'success' | 'info' | 'error') => void
}

const DENOMS: (keyof NoteBreakdown)[] = ['5000', '1000', '500', '100', '50', '20', '10']
const EMPTY_NOTES: NoteBreakdown = {
  '5000': 0,
  '1000': 0,
  '500': 0,
  '100': 0,
  '50': 0,
  '20': 0,
  '10': 0,
}

const DARAZ_CATEGORIES: DarazCategory[] = [
  'Shift from Upar Galla',
  'Shift to Upar Galla',
  'Daily Committee',
  'Home / Personal Withdrawal',
  'Supplier / Maal Payment',
  'Shop Expense',
  'Staff Payment / Advance',
  'Account Cash-In / Cash-Out',
  'Other',
]

function calcNotesTotal(notes: NoteBreakdown): number {
  return DENOMS.reduce((sum, d) => sum + Number(d) * (notes[d] || 0), 0)
}

export function GallaTab({
  records,
  receipts,
  outsideEntries,
  expenses,
  darazEntries,
  accountEntries,
  staffKhataEntries,
  committeeEntries,
  peopleOptions,
  defaultPerson,
  onSaveRecord,
  onAddDarazEntry,
  onAddAccountEntry,
  onAddCommitteeEntry,
  onToast,
}: GallaTabProps) {
  const todayKey = getPktDateKey(Date.now())
  const [selectedDate, setSelectedDate] = useState(todayKey)
  const [subTab, setSubTab] = useState<'upar' | 'daraz' | 'committee'>('upar')
  const [showHistory, setShowHistory] = useState(false)

  // Quick Shift Modal
  const [shiftDir, setShiftDir] = useState<'to_daraz' | 'to_upar' | null>(null)
  const [shiftAmt, setShiftAmt] = useState('')
  const [shiftBy, setShiftBy] = useState(defaultPerson || 'Owner')
  const [shiftNote, setShiftNote] = useState('')

  // Manual Neeche Daraz Entry Modal
  const [darazModal, setDarazModal] = useState(false)
  const [darazDir, setDarazDir] = useState<'in' | 'out'>('out')
  const [darazCat, setDarazCat] = useState<DarazCategory>('Home / Personal Withdrawal')
  const [darazAmt, setDarazAmt] = useState('')
  const [darazBy, setDarazBy] = useState(defaultPerson || 'Owner')
  const [darazNote, setDarazNote] = useState('')
  const [darazFilterMonth, setDarazFilterMonth] = useState(todayKey.slice(0, 7))

  // Committee Split-Source Form
  const [commUpar, setCommUpar] = useState('')
  const [commDaraz, setCommDaraz] = useState('')
  const [commAccChannel, setCommAccChannel] = useState<AccountChannel>('jazzcash')
  const [commAccAmt, setCommAccAmt] = useState('')
  const [commTrxId, setCommTrxId] = useState('')
  const [commBy, setCommBy] = useState(defaultPerson || 'Owner')
  const [commNote, setCommNote] = useState('')

  const existingRecord = useMemo(
    () => records.find((r) => r.dateKey === selectedDate) ?? null,
    [records, selectedDate],
  )

  const carriedOpeningCash = useMemo(() => {
    const prior = records
      .filter((r) => r.dateKey < selectedDate && r.status === 'closed' && typeof r.closingCash === 'number')
      .sort((a, b) => b.dateKey.localeCompare(a.dateKey))[0]
    return prior ? prior.closingCash ?? 0 : 0
  }, [records, selectedDate])

  const allPeople = useMemo(
    () => Array.from(new Set(['Owner', defaultPerson, ...peopleOptions].filter(Boolean))),
    [defaultPerson, peopleOptions],
  )

  // Opening / Closing State for Upar Galla
  const [openingInput, setOpeningInput] = useState(String(carriedOpeningCash))
  const [openingCountedBy, setOpeningCountedBy] = useState(defaultPerson || 'Owner')
  const [openingNotes, setOpeningNotes] = useState<NoteBreakdown>({ ...EMPTY_NOTES })
  const [showOpeningCounter, setShowOpeningCounter] = useState(false)

  const [withdrawalInput, setWithdrawalInput] = useState('')
  const [closingCountedBy, setClosingCountedBy] = useState(defaultPerson || 'Owner')
  const [closingNotes, setClosingNotes] = useState<NoteBreakdown>({ ...EMPTY_NOTES })
  const [closingNoteText, setClosingNoteText] = useState('')

  useEffect(() => {
    if (existingRecord) {
      setOpeningInput(String(existingRecord.openingCash))
      setOpeningCountedBy(existingRecord.openingCountedBy || defaultPerson || 'Owner')
      setOpeningNotes(existingRecord.openingNotes ? { ...existingRecord.openingNotes } : { ...EMPTY_NOTES })
      setWithdrawalInput(
        existingRecord.cashWithdrawal !== undefined ? String(existingRecord.cashWithdrawal) : '',
      )
      setClosingCountedBy(existingRecord.closingCountedBy || defaultPerson || 'Owner')
      setClosingNotes(existingRecord.closingNotes ? { ...existingRecord.closingNotes } : { ...EMPTY_NOTES })
      setClosingNoteText(existingRecord.note || '')
    } else {
      setOpeningInput(String(carriedOpeningCash))
      setOpeningCountedBy(defaultPerson || 'Owner')
      setOpeningNotes({ ...EMPTY_NOTES })
      setWithdrawalInput('')
      setClosingCountedBy(defaultPerson || 'Owner')
      setClosingNotes({ ...EMPTY_NOTES })
      setClosingNoteText('')
    }
  }, [existingRecord, carriedOpeningCash, defaultPerson, selectedDate])

  const openingCash = existingRecord
    ? existingRecord.openingCash
    : Math.max(0, Math.round(sanitizeNumberInput(openingInput)))

  // Modular Upar Galla Expected Cash Formula (Phase 3 ready!)
  const formula = useMemo(
    () =>
      calculateUparGallaExpected({
        openingCash,
        dateKey: selectedDate,
        receipts,
        outsideEntries,
        expenses,
        darazEntries,
        accountEntries,
        staffKhataEntries,
        committeeEntries,
      }),
    [
      openingCash,
      selectedDate,
      receipts,
      outsideEntries,
      expenses,
      darazEntries,
      accountEntries,
      staffKhataEntries,
      committeeEntries,
    ],
  )

  const expectedCash = formula.expectedCash
  const withdrawal = Math.max(0, Math.round(sanitizeNumberInput(withdrawalInput)))
  const closingCash = expectedCash - withdrawal
  const physicalTotal = calcNotesTotal(closingNotes)
  const hasNotesEntered = physicalTotal > 0
  const difference = hasNotesEntered ? physicalTotal - expectedCash : 0

  // Neeche Daraz Balance & Monthly Totals
  const darazBalance = useMemo(() => getDarazRunningBalance(darazEntries), [darazEntries])
  const filteredDaraz = useMemo(
    () =>
      darazEntries
        .filter((d) => !darazFilterMonth || d.dateKey.startsWith(darazFilterMonth))
        .sort((a, b) => b.createdAt - a.createdAt),
    [darazEntries, darazFilterMonth],
  )
  const darazCatTotals = useMemo(() => {
    const m = new Map<string, number>()
    for (const d of filteredDaraz) {
      if (d.direction === 'out') m.set(d.category, (m.get(d.category) || 0) + d.amount)
    }
    return Array.from(m.entries()).sort((a, b) => b[1] - a[1])
  }, [filteredDaraz])

  // Per-owner Home Withdrawal totals (Daraz + Accounts combined!)
  const homeByOwner = useMemo(() => {
    const m = new Map<string, number>()
    for (const d of darazEntries) {
      if (d.direction === 'out' && d.category === 'Home / Personal Withdrawal' && (!darazFilterMonth || d.dateKey.startsWith(darazFilterMonth))) {
        const k = d.ownerTag || d.handledBy || 'Owner'
        m.set(k, (m.get(k) || 0) + d.amount)
      }
    }
    for (const a of accountEntries) {
      if (a.direction === 'out' && a.category === 'Owner Home Withdrawal' && (!darazFilterMonth || a.dateKey.startsWith(darazFilterMonth))) {
        const k = a.ownerTag || a.handledBy || 'Owner'
        m.set(k, (m.get(k) || 0) + a.amount)
      }
    }
    return Array.from(m.entries()).sort((a, b) => b[1] - a[1])
  }, [darazEntries, accountEntries, darazFilterMonth])

  const commTotal =
    Math.max(0, Math.round(sanitizeNumberInput(commUpar))) +
    Math.max(0, Math.round(sanitizeNumberInput(commDaraz))) +
    Math.max(0, Math.round(sanitizeNumberInput(commAccAmt)))

  const handleOpenGalla = () => {
    if (!openingCountedBy.trim()) {
      onToast('Select who counted the Opening Cash.', 'error')
      return
    }
    const amt = Math.max(0, Math.round(sanitizeNumberInput(openingInput)))
    const rec: GallaRecord = {
      id: selectedDate,
      dateKey: selectedDate,
      status: 'open',
      openingCash: amt,
      openingCountedBy: openingCountedBy.trim(),
      openingAt: Date.now(),
      openingNotes: calcNotesTotal(openingNotes) > 0 ? openingNotes : undefined,
      updatedAt: Date.now(),
    }
    onSaveRecord(rec)
    onToast(`Upar Galla opened (${formatRs(amt)}) — by ${rec.openingCountedBy}`, 'success')
  }

  const handleCloseGalla = () => {
    if (!closingCountedBy.trim()) {
      onToast('Select who counted the Closing Cash.', 'error')
      return
    }
    const now = Date.now()
    const rec: GallaRecord = {
      id: selectedDate,
      dateKey: selectedDate,
      status: 'closed',
      openingCash,
      openingCountedBy: existingRecord?.openingCountedBy || openingCountedBy.trim(),
      openingAt: existingRecord?.openingAt || now,
      openingNotes: existingRecord?.openingNotes,
      closingExpected: expectedCash,
      cashWithdrawal: withdrawal,
      closingCash,
      physicalCash: hasNotesEntered ? physicalTotal : undefined,
      difference: hasNotesEntered ? difference : undefined,
      closingCountedBy: closingCountedBy.trim(),
      closingAt: now,
      closingNotes: hasNotesEntered ? closingNotes : undefined,
      note: closingNoteText.trim() || undefined,
      updatedAt: now,
    }
    onSaveRecord(rec)
    onToast(`Galla closed! Closing ${formatRs(closingCash)} carries forward to tomorrow.`, 'success')
  }

  const handleQuickShift = (e: React.FormEvent) => {
    e.preventDefault()
    if (!shiftDir) return
    const amt = Math.max(0, Math.round(sanitizeNumberInput(shiftAmt)))
    if (amt <= 0) return
    onAddDarazEntry({
      id: generateId('drz'),
      dateKey: selectedDate,
      direction: shiftDir === 'to_daraz' ? 'in' : 'out',
      category: shiftDir === 'to_daraz' ? 'Shift from Upar Galla' : 'Shift to Upar Galla',
      amount: amt,
      handledBy: shiftBy || 'Owner',
      note: shiftNote.trim() || undefined,
      createdAt: Date.now(),
    })
    setShiftDir(null)
    setShiftAmt('')
    setShiftNote('')
    onToast(
      shiftDir === 'to_daraz'
        ? `Shifted ${formatRs(amt)} Upar Galla → Neeche Daraz`
        : `Shifted ${formatRs(amt)} Neeche Daraz → Upar Galla`,
      'success',
    )
  }

  const handleManualDaraz = (e: React.FormEvent) => {
    e.preventDefault()
    const amt = Math.max(0, Math.round(sanitizeNumberInput(darazAmt)))
    if (amt <= 0) return
    onAddDarazEntry({
      id: generateId('drz'),
      dateKey: selectedDate,
      direction: darazDir,
      category: darazCat,
      amount: amt,
      handledBy: darazBy || 'Owner',
      ownerTag: darazCat === 'Home / Personal Withdrawal' ? darazBy || 'Owner' : undefined,
      note: darazNote.trim() || undefined,
      createdAt: Date.now(),
    })
    setDarazModal(false)
    setDarazAmt('')
    setDarazNote('')
    onToast('Neeche Daraz entry saved!', 'success')
  }

  const handleSaveCommittee = (e: React.FormEvent) => {
    e.preventDefault()
    const upar = Math.max(0, Math.round(sanitizeNumberInput(commUpar)))
    const daraz = Math.max(0, Math.round(sanitizeNumberInput(commDaraz)))
    const acc = Math.max(0, Math.round(sanitizeNumberInput(commAccAmt)))
    const total = upar + daraz + acc
    if (total <= 0) return
    const now = Date.now()
    const cid = generateId('com')
    const entry: CommitteeEntry = {
      id: cid,
      dateKey: selectedDate,
      totalAmount: total,
      uparGallaAmount: upar,
      neecheDarazAmount: daraz,
      accountChannel: acc > 0 ? commAccChannel : undefined,
      accountAmount: acc > 0 ? acc : undefined,
      trxId: acc > 0 && commTrxId.trim() ? commTrxId.trim() : undefined,
      handledBy: commBy || 'Owner',
      note: commNote.trim() || undefined,
      createdAt: now,
    }
    onAddCommitteeEntry(entry)
    if (daraz > 0) {
      onAddDarazEntry({
        id: generateId('drz'),
        dateKey: selectedDate,
        direction: 'out',
        category: 'Daily Committee',
        amount: daraz,
        handledBy: commBy || 'Owner',
        refId: cid,
        note: commNote.trim() || 'Daily Committee (split portion)',
        createdAt: now,
      })
    }
    if (acc > 0) {
      onAddAccountEntry({
        id: generateId('acc'),
        dateKey: selectedDate,
        channel: commAccChannel,
        direction: 'out',
        category: 'Daily Committee',
        amount: acc,
        trxId: commTrxId.trim() || undefined,
        handledBy: commBy || 'Owner',
        refId: cid,
        note: commNote.trim() || 'Daily Committee (split portion)',
        createdAt: now,
      })
    }
    setCommUpar('')
    setCommDaraz('')
    setCommAccAmt('')
    setCommTrxId('')
    setCommNote('')
    onToast(`Daily Committee ${formatRs(total)} logged across selected sources!`, 'success')
  }

  const sortedHistory = useMemo(
    () => [...records].sort((a, b) => b.dateKey.localeCompare(a.dateKey)),
    [records],
  )

  return (
    <div className="mx-auto w-full max-w-4xl space-y-4 px-4 pt-3 pb-24 lg:px-6 lg:py-5">
      {/* Header + Date + Quick Shift Buttons */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-extrabold tracking-tight text-slate-900">
            2-Galla Cash Register &amp; Committee
          </h2>
          <p className="text-xs text-slate-500">
            Upar Galla (Main Counter) • Neeche Daraz (Safe) • Daily Committee
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="h-9 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-bold"
          />
          <button
            type="button"
            onClick={() => setShiftDir('to_daraz')}
            className="flex h-9 items-center gap-1 rounded-xl bg-slate-900 px-2.5 text-[11px] font-bold text-white"
          >
            <ArrowLeftRight className="h-3.5 w-3.5" />
            Upar → Neeche
          </button>
          <button
            type="button"
            onClick={() => setShiftDir('to_upar')}
            className="flex h-9 items-center gap-1 rounded-xl border border-slate-300 bg-white px-2.5 text-[11px] font-bold text-slate-800"
          >
            <ArrowLeftRight className="h-3.5 w-3.5" />
            Neeche → Upar
          </button>
        </div>
      </div>

      {/* Top Live Cash Snapshot */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        <div className="rounded-2xl border border-emerald-200 bg-[#E6F4F1] p-3">
          <div className="flex items-center gap-1 text-[10px] font-bold uppercase text-[#146356]">
            <Banknote className="h-3.5 w-3.5" />
            Upar Galla Expected
          </div>
          <div className="tabular-nums mt-0.5 text-lg font-extrabold text-[#0E4A40]">
            {formatRs(expectedCash)}
          </div>
        </div>
        <div className="rounded-2xl border border-indigo-200 bg-indigo-50 p-3">
          <div className="flex items-center gap-1 text-[10px] font-bold uppercase text-indigo-800">
            <Vault className="h-3.5 w-3.5" />
            Neeche Daraz Balance
          </div>
          <div className="tabular-nums mt-0.5 text-lg font-extrabold text-indigo-950">
            {formatRs(darazBalance)}
          </div>
        </div>
        <div className="col-span-2 rounded-2xl border border-slate-200 bg-slate-900 p-3 text-white sm:col-span-1">
          <div className="text-[10px] font-bold uppercase text-slate-300">Combined Shop Cash</div>
          <div className="tabular-nums mt-0.5 text-lg font-extrabold">
            {formatRs(expectedCash + darazBalance)}
          </div>
        </div>
      </div>

      {/* Sub-navigation */}
      <div className="grid grid-cols-3 gap-2">
        {[
          { id: 'upar', label: 'Upar Galla', icon: Banknote },
          { id: 'daraz', label: 'Neeche Daraz', icon: Vault },
          { id: 'committee', label: 'Daily Committee', icon: Users },
        ].map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setSubTab(id as 'upar' | 'daraz' | 'committee')}
            className={`flex h-10 items-center justify-center gap-1.5 rounded-2xl text-xs font-bold transition ${
              subTab === id
                ? 'bg-[#146356] text-white'
                : 'border border-slate-200 bg-white text-slate-600'
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            {label}
          </button>
        ))}
      </div>

      {/* UPAR GALLA TAB */}
      {subTab === 'upar' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setShowHistory((p) => !p)}
              className="flex h-8 items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700"
            >
              <History className="h-3.5 w-3.5" />
              {showHistory ? 'Back to Drawer' : `Galla History (${records.length})`}
            </button>
          </div>

          {showHistory ? (
            <div className="space-y-2.5">
              {sortedHistory.length === 0 ? (
                <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center text-xs text-slate-500">
                  No Galla logs saved yet.
                </div>
              ) : (
                sortedHistory.map((r) => (
                  <div key={r.id} className="space-y-2 rounded-2xl border border-slate-200 bg-white p-4">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-extrabold text-slate-900">{r.dateKey}</span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                          r.status === 'closed'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {r.status}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
                      <div>
                        <span className="text-[10px] text-slate-500">Opening</span>
                        <div className="tabular-nums font-extrabold">{formatRs(r.openingCash)}</div>
                        <div className="text-[10px] text-slate-400">By {r.openingCountedBy}</div>
                      </div>
                      {r.status === 'closed' && (
                        <>
                          <div>
                            <span className="text-[10px] text-slate-500">Expected</span>
                            <div className="tabular-nums font-extrabold">{formatRs(r.closingExpected ?? 0)}</div>
                          </div>
                          <div>
                            <span className="text-[10px] text-slate-500">Cash Out</span>
                            <div className="tabular-nums font-extrabold text-rose-700">
                              -{formatRs(r.cashWithdrawal ?? 0)}
                            </div>
                          </div>
                          <div>
                            <span className="text-[10px] text-slate-500">Closing</span>
                            <div className="tabular-nums font-extrabold text-[#146356]">
                              {formatRs(r.closingCash ?? 0)}
                            </div>
                            <div className="text-[10px] text-slate-400">By {r.closingCountedBy}</div>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          ) : (
            <>
              {/* Live Modular Formula Card */}
              <div className="space-y-1.5 rounded-3xl border border-emerald-200 bg-white p-4 shadow-2xs">
                <div className="text-[11px] font-extrabold uppercase text-[#146356]">
                  Live Formula — {selectedDate}
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
                  <div className="rounded-xl bg-slate-50 p-2">
                    <div className="text-[10px] text-slate-500">Opening</div>
                    <div className="tabular-nums font-extrabold">{formatRs(formula.openingCash)}</div>
                  </div>
                  <div className="rounded-xl bg-emerald-50 p-2">
                    <div className="text-[10px] text-emerald-700">+ Cash Sales &amp; Coll.</div>
                    <div className="tabular-nums font-extrabold text-emerald-900">
                      +{formatRs(formula.cashSalesCollected)}
                    </div>
                  </div>
                  <div className="rounded-xl bg-sky-50 p-2">
                    <div className="text-[10px] text-sky-700">+ Shifts In</div>
                    <div className="tabular-nums font-extrabold text-sky-900">
                      +{formatRs(formula.shiftsIn)}
                    </div>
                  </div>
                  <div className="rounded-xl bg-rose-50 p-2">
                    <div className="text-[10px] text-rose-700">− Outside Cash</div>
                    <div className="tabular-nums font-extrabold text-rose-900">
                      -{formatRs(formula.outsideCashOut)}
                    </div>
                  </div>
                  <div className="rounded-xl bg-rose-50 p-2">
                    <div className="text-[10px] text-rose-700">− Expenses (Upar)</div>
                    <div className="tabular-nums font-extrabold text-rose-900">
                      -{formatRs(formula.expensesFromUpar)}
                    </div>
                  </div>
                  <div className="rounded-xl bg-rose-50 p-2">
                    <div className="text-[10px] text-rose-700">− Staff Payouts</div>
                    <div className="tabular-nums font-extrabold text-rose-900">
                      -{formatRs(formula.staffPayoutsFromUpar)}
                    </div>
                  </div>
                  <div className="rounded-xl bg-rose-50 p-2">
                    <div className="text-[10px] text-rose-700">− Committee</div>
                    <div className="tabular-nums font-extrabold text-rose-900">
                      -{formatRs(formula.committeeFromUpar)}
                    </div>
                  </div>
                  <div className="rounded-xl bg-amber-50 p-2">
                    <div className="text-[10px] text-amber-800">− Shifts Out</div>
                    <div className="tabular-nums font-extrabold text-amber-950">
                      -{formatRs(formula.shiftsOut)}
                    </div>
                  </div>
                </div>
              </div>

              {/* Opening Section */}
              <div className="space-y-3 rounded-3xl border border-slate-200 bg-white p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-sm font-extrabold text-slate-900">
                    <Unlock className="h-4 w-4 text-emerald-600" />
                    Opening Cash
                  </div>
                  {carriedOpeningCash > 0 && !existingRecord && (
                    <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-800">
                      Carried Forward: {formatRs(carriedOpeningCash)}
                    </span>
                  )}
                </div>
                {existingRecord ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-emerald-50 px-3.5 py-2.5 text-xs">
                    <span className="font-extrabold text-emerald-950">
                      Opened: {formatRs(existingRecord.openingCash)}
                    </span>
                    <span className="flex items-center gap-1 text-emerald-800">
                      <Clock className="h-3.5 w-3.5" />
                      Counted by <strong>{existingRecord.openingCountedBy}</strong> •{' '}
                      {formatDateTime(existingRecord.openingAt).time}
                    </span>
                  </div>
                ) : (
                  <>
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-xs font-bold text-slate-600">Opening Amount (Rs.)</label>
                        <input
                          type="number"
                          value={openingInput}
                          onChange={(e) => setOpeningInput(e.target.value)}
                          className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-extrabold"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-bold text-slate-600">Counted By *</label>
                        <select
                          value={openingCountedBy}
                          onChange={(e) => setOpeningCountedBy(e.target.value)}
                          className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-bold"
                        >
                          {allPeople.map((p) => (
                            <option key={p} value={p}>
                              {p}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowOpeningCounter((p) => !p)}
                      className="text-xs font-bold text-[#146356] underline"
                    >
                      {showOpeningCounter ? 'Hide' : 'Use'} PKR Note Counter
                    </button>
                    {showOpeningCounter && (
                      <div className="grid grid-cols-2 gap-2 rounded-2xl bg-slate-50 p-3 sm:grid-cols-4">
                        {DENOMS.map((d) => (
                          <div key={d} className="flex items-center justify-between gap-1 rounded-xl bg-white px-2 py-1.5 border border-slate-200">
                            <span className="text-[11px] font-extrabold text-slate-700">{d}</span>
                            <input
                              type="number"
                              min="0"
                              value={openingNotes[d] || ''}
                              onChange={(e) => {
                                const val = Math.max(0, Math.round(Number(e.target.value) || 0))
                                const next = { ...openingNotes, [d]: val }
                                setOpeningNotes(next)
                                setOpeningInput(String(calcNotesTotal(next)))
                              }}
                              className="w-14 rounded border border-slate-200 px-1.5 py-0.5 text-right text-xs font-bold"
                            />
                          </div>
                        ))}
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={handleOpenGalla}
                      className="flex h-11 w-full items-center justify-center gap-1.5 rounded-2xl bg-emerald-600 text-xs font-extrabold text-white"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      Confirm &amp; Open Upar Galla
                    </button>
                  </>
                )}
              </div>

              {/* PKR Note Counter & Closing Section */}
              <div className="space-y-3 rounded-3xl border border-slate-200 bg-white p-4">
                <div className="flex items-center gap-1.5 text-sm font-extrabold text-slate-900">
                  <Lock className="h-4 w-4 text-rose-600" />
                  Close Galla &amp; PKR Note Counter
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {DENOMS.map((d) => (
                    <div
                      key={d}
                      className="flex items-center justify-between gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2"
                    >
                      <span className="text-xs font-extrabold text-slate-800">Rs.{d}</span>
                      <input
                        type="number"
                        min="0"
                        value={closingNotes[d] || ''}
                        onChange={(e) =>
                          setClosingNotes((prev) => ({
                            ...prev,
                            [d]: Math.max(0, Math.round(Number(e.target.value) || 0)),
                          }))
                        }
                        placeholder="0"
                        className="w-14 rounded-lg border border-slate-200 bg-white px-2 py-1 text-right text-xs font-bold"
                      />
                    </div>
                  ))}
                </div>
                {hasNotesEntered && (
                  <div
                    className={`flex flex-wrap items-center justify-between rounded-2xl px-3.5 py-2.5 text-xs font-extrabold ${
                      difference === 0
                        ? 'bg-emerald-50 text-emerald-900'
                        : difference < 0
                          ? 'bg-rose-50 text-rose-900'
                          : 'bg-sky-50 text-sky-900'
                    }`}
                  >
                    <span>Physical Cash: {formatRs(physicalTotal)}</span>
                    <span>
                      {difference === 0
                        ? 'EXACT MATCH ✓'
                        : difference < 0
                          ? `SHORT: ${formatRs(Math.abs(difference))}`
                          : `EXCESS: +${formatRs(difference)}`}
                    </span>
                  </div>
                )}

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-600">Cash Out / Withdrawal</label>
                    <input
                      type="number"
                      value={withdrawalInput}
                      onChange={(e) => setWithdrawalInput(e.target.value)}
                      placeholder="0"
                      className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-extrabold"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-600">Next Day Opening (Closing)</label>
                    <div className="tabular-nums flex h-11 items-center rounded-xl bg-[#E6F4F1] px-3 text-sm font-extrabold text-[#146356]">
                      {formatRs(closingCash)}
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-600">Counted By *</label>
                    <select
                      value={closingCountedBy}
                      onChange={(e) => setClosingCountedBy(e.target.value)}
                      className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-bold"
                    >
                      {allPeople.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <input
                  value={closingNoteText}
                  onChange={(e) => setClosingNoteText(e.target.value)}
                  placeholder="Optional closing note"
                  className="h-10 w-full rounded-xl border border-slate-200 px-3 text-xs"
                />
                <button
                  type="button"
                  onClick={handleCloseGalla}
                  className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-slate-900 text-sm font-extrabold text-white"
                >
                  <Lock className="h-4 w-4" />
                  Save &amp; Close Day Galla
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {/* NEECHE DARAZ / SAFE TAB */}
      {subTab === 'daraz' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <input
              type="month"
              value={darazFilterMonth}
              onChange={(e) => setDarazFilterMonth(e.target.value)}
              className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold"
            />
            <button
              type="button"
              onClick={() => setDarazModal(true)}
              className="flex h-9 items-center gap-1 rounded-xl bg-indigo-600 px-3 text-xs font-extrabold text-white"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Daraz Entry
            </button>
          </div>

          {darazCatTotals.length > 0 && (
            <div className="no-scrollbar flex gap-2 overflow-x-auto pb-0.5">
              {darazCatTotals.map(([cat, amt]) => (
                <div key={cat} className="shrink-0 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs">
                  <span className="font-semibold text-slate-600">{cat}: </span>
                  <span className="tabular-nums font-extrabold text-rose-700">{formatRs(amt)}</span>
                </div>
              ))}
            </div>
          )}

          {homeByOwner.length > 0 && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3">
              <div className="text-[10.5px] font-extrabold uppercase text-amber-900">
                Home / Personal Withdrawals (Daraz + Accounts)
              </div>
              <div className="mt-1 flex flex-wrap gap-2">
                {homeByOwner.map(([who, amt]) => (
                  <span key={who} className="rounded-lg bg-white px-2.5 py-1 text-xs font-bold text-amber-950">
                    {who}: <strong className="text-rose-700">{formatRs(amt)}</strong>
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-2">
            {filteredDaraz.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-8 text-center text-xs text-slate-500">
                No Neeche Daraz transactions for this month yet.
              </div>
            ) : (
              filteredDaraz.map((d) => (
                <div
                  key={d.id}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                        d.direction === 'in'
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-rose-100 text-rose-700'
                      }`}
                    >
                      {d.direction === 'in' ? (
                        <ArrowDownLeft className="h-4 w-4" />
                      ) : (
                        <ArrowUpRight className="h-4 w-4" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-slate-900">{d.category}</div>
                      <div className="truncate text-[10.5px] text-slate-500">
                        {d.dateKey} • By {d.handledBy}
                        {d.note ? ` • ${d.note}` : ''}
                      </div>
                    </div>
                  </div>
                  <div
                    className={`tabular-nums shrink-0 text-sm font-extrabold ${
                      d.direction === 'in' ? 'text-emerald-700' : 'text-rose-700'
                    }`}
                  >
                    {d.direction === 'in' ? '+' : '-'}
                    {formatRs(d.amount)}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* DAILY COMMITTEE TAB (SPLIT-SOURCE) */}
      {subTab === 'committee' && (
        <div className="space-y-4">
          <form onSubmit={handleSaveCommittee} className="space-y-3 rounded-3xl border border-slate-200 bg-white p-4">
            <h3 className="text-sm font-extrabold text-slate-900">
              Log Daily Committee (Split-Source) — {selectedDate}
            </h3>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">From Upar Galla (Rs.)</label>
                <input
                  type="number"
                  min="0"
                  value={commUpar}
                  onChange={(e) => setCommUpar(e.target.value)}
                  placeholder="0"
                  className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm font-bold"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">From Neeche Daraz (Rs.)</label>
                <input
                  type="number"
                  min="0"
                  value={commDaraz}
                  onChange={(e) => setCommDaraz(e.target.value)}
                  placeholder="0"
                  className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm font-bold"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">
                  From {ACCOUNT_CHANNEL_LABEL[commAccChannel]} (Rs.)
                </label>
                <input
                  type="number"
                  min="0"
                  value={commAccAmt}
                  onChange={(e) => setCommAccAmt(e.target.value)}
                  placeholder="0"
                  className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm font-bold"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <select
                value={commAccChannel}
                onChange={(e) => setCommAccChannel(e.target.value as AccountChannel)}
                className="h-10 rounded-xl border border-slate-200 bg-slate-50 px-2 text-xs font-bold"
              >
                {ACCOUNT_CHANNELS.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
              <input
                value={commTrxId}
                onChange={(e) => setCommTrxId(e.target.value)}
                placeholder="Trx ID (optional)"
                className="h-10 rounded-xl border border-slate-200 px-3 text-xs"
              />
              <select
                value={commBy}
                onChange={(e) => setCommBy(e.target.value)}
                className="h-10 rounded-xl border border-slate-200 bg-slate-50 px-2 text-xs font-bold"
              >
                {allPeople.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
              <input
                value={commNote}
                onChange={(e) => setCommNote(e.target.value)}
                placeholder="Note"
                className="h-10 rounded-xl border border-slate-200 px-3 text-xs"
              />
            </div>
            <div className="flex items-center justify-between rounded-2xl bg-[#F6F4EE] px-4 py-2.5">
              <span className="text-xs font-bold text-slate-600">Auto-Total Committee</span>
              <span className="tabular-nums text-base font-extrabold text-[#146356]">
                {formatRs(commTotal)}
              </span>
            </div>
            <button
              type="submit"
              disabled={commTotal <= 0}
              className="h-11 w-full rounded-2xl bg-[#146356] text-sm font-extrabold text-white disabled:opacity-40"
            >
              Save Split Committee Entry
            </button>
          </form>

          <div className="space-y-2">
            {committeeEntries.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-xs text-slate-500">
                No committee entries recorded yet.
              </div>
            ) : (
              [...committeeEntries]
                .sort((a, b) => b.createdAt - a.createdAt)
                .map((c) => (
                  <div
                    key={c.id}
                    className="rounded-2xl border border-slate-200 bg-white p-3.5 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-extrabold text-slate-900">{c.dateKey}</span>
                      <span className="tabular-nums text-sm font-extrabold text-[#146356]">
                        {formatRs(c.totalAmount)}
                      </span>
                    </div>
                    <div className="mt-1 flex flex-wrap gap-2 text-[10.5px] font-semibold text-slate-600">
                      {c.uparGallaAmount > 0 && <span>Upar: {formatRs(c.uparGallaAmount)}</span>}
                      {c.neecheDarazAmount > 0 && <span>Daraz: {formatRs(c.neecheDarazAmount)}</span>}
                      {c.accountAmount && c.accountAmount > 0 && c.accountChannel && (
                        <span>
                          {ACCOUNT_CHANNEL_LABEL[c.accountChannel]}: {formatRs(c.accountAmount)}
                          {c.trxId ? ` (${c.trxId})` : ''}
                        </span>
                      )}
                      <span className="text-slate-400">• By {c.handledBy}</span>
                    </div>
                  </div>
                ))
            )}
          </div>
        </div>
      )}

      {/* Quick Cash Shift Modal */}
      {shiftDir && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4"
          onClick={() => setShiftDir(null)}
        >
          <form
            onSubmit={handleQuickShift}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm space-y-3 rounded-3xl bg-white p-5 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-slate-900">
                {shiftDir === 'to_daraz'
                  ? 'Shift: Upar Galla → Neeche Daraz'
                  : 'Shift: Neeche Daraz → Upar Galla'}
              </h3>
              <button type="button" onClick={() => setShiftDir(null)} className="text-slate-400">
                <X className="h-5 w-5" />
              </button>
            </div>
            <input
              type="number"
              required
              min="1"
              placeholder="Amount (Rs.)"
              value={shiftAmt}
              onChange={(e) => setShiftAmt(e.target.value)}
              className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-extrabold"
            />
            <select
              value={shiftBy}
              onChange={(e) => setShiftBy(e.target.value)}
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold"
            >
              {allPeople.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
            <input
              placeholder="Note (optional)"
              value={shiftNote}
              onChange={(e) => setShiftNote(e.target.value)}
              className="h-10 w-full rounded-xl border border-slate-200 px-3 text-xs"
            />
            <button
              type="submit"
              className="h-11 w-full rounded-2xl bg-[#146356] text-sm font-extrabold text-white"
            >
              Confirm Cash Shift
            </button>
          </form>
        </div>
      )}

      {/* Manual Neeche Daraz Entry Modal */}
      {darazModal && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/55 sm:items-center sm:p-4"
          onClick={() => setDarazModal(false)}
        >
          <form
            onSubmit={handleManualDaraz}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md space-y-3 rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-slate-900">Neeche Daraz Entry</h3>
              <button type="button" onClick={() => setDarazModal(false)} className="text-slate-400">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {(['in', 'out'] as const).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDarazDir(d)}
                  className={`h-10 rounded-xl text-xs font-extrabold ${
                    darazDir === d
                      ? d === 'in'
                        ? 'bg-emerald-600 text-white'
                        : 'bg-rose-600 text-white'
                      : 'border border-slate-200 bg-slate-50 text-slate-600'
                  }`}
                >
                  {d === 'in' ? 'Cash IN (Jama)' : 'Cash OUT (Kharcha / Withdrawal)'}
                </button>
              ))}
            </div>
            <select
              value={darazCat}
              onChange={(e) => setDarazCat(e.target.value as DarazCategory)}
              className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-bold"
            >
              {DARAZ_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="number"
                required
                min="1"
                placeholder="Amount (Rs.)"
                value={darazAmt}
                onChange={(e) => setDarazAmt(e.target.value)}
                className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-extrabold"
              />
              <select
                value={darazBy}
                onChange={(e) => setDarazBy(e.target.value)}
                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold"
              >
                {allPeople.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
            <input
              placeholder="Note / detail"
              value={darazNote}
              onChange={(e) => setDarazNote(e.target.value)}
              className="h-10 w-full rounded-xl border border-slate-200 px-3 text-xs"
            />
            <button
              type="submit"
              className="h-11 w-full rounded-2xl bg-indigo-600 text-sm font-extrabold text-white"
            >
              Save Daraz Entry
            </button>
          </form>
        </div>
      )}
    </div>
  )
}

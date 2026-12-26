import {
  Camera,
  CheckCircle2,
  Lock,
  MessageCircle,
  Plus,
  Scale,
  Truck,
  X,
} from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { ACCOUNT_CHANNELS, MONEY_SOURCES, MONEY_SOURCE_LABEL } from '../lib/financeHelpers'
import { formatRs, generateId, getPktDateKey, sanitizeNumberInput } from '../lib/format'
import { compressTripPhoto, computeMaalTripSummary } from '../lib/scrapHelpers'
import type {
  AccountChannel,
  MaalTrip,
  MaalTripCashFlow,
  MaalTripCity,
  MaalTripExpenseCategory,
  MoneySource,
  ScrapDealerSale,
} from '../types'

interface MaalTripsTabProps {
  trips: MaalTrip[]
  scrapSales: ScrapDealerSale[]
  peopleOptions: string[]
  defaultPerson: string
  onCreateTrip: (trip: MaalTrip) => void
  onUpdateTrip: (trip: MaalTrip) => void
  onRequestCloseTrip: (trip: MaalTrip, expectedPocket: number, returnFlows: MaalTripCashFlow[], closeNote: string) => void
  onOpenScrapForTrip: (tripId: string) => void
  onToast: (msg: string, tone?: 'success' | 'info' | 'error') => void
}

const EXP_CATS: MaalTripExpenseCategory[] = [
  'Bilty / Kiraya',
  'Loader / Rickshaw',
  'Petrol / Fuel',
  'Chai / Food',
  'Parking / Misc',
  'Other',
]

export function MaalTripsTab({
  trips,
  scrapSales,
  peopleOptions,
  defaultPerson,
  onCreateTrip,
  onUpdateTrip,
  onRequestCloseTrip,
  onOpenScrapForTrip,
  onToast,
}: MaalTripsTabProps) {
  const todayKey = getPktDateKey(Date.now())
  const [cityFilter, setCityFilter] = useState<'all' | MaalTripCity>('all')
  const [selectedTripId, setSelectedTripId] = useState<string | null>(
    () => trips.find((t) => !t.deletedAt && t.status === 'open')?.id || null,
  )
  const [zoomPhoto, setZoomPhoto] = useState<string | null>(null)

  // Open Trip Modal
  const [openModal, setOpenModal] = useState(false)
  const [newCity, setNewCity] = useState<MaalTripCity>('Gujranwala ka Maal')
  const [newDate, setNewDate] = useState(todayKey)
  const [newWho, setNewWho] = useState(defaultPerson || 'Owner')
  const [newCompanion, setNewCompanion] = useState('')
  const [newOpenAmt, setNewOpenAmt] = useState('')
  const [newOpenSrc, setNewOpenSrc] = useState<MoneySource>('upar_galla')
  const [newNote, setNewNote] = useState('')

  // Vendor Payment / Expense / Top-Up Modal
  const [entryModal, setEntryModal] = useState<'vendor' | 'expense' | 'topup' | 'close' | null>(null)
  const [vParty, setVParty] = useState('')
  const [vAmt, setVAmt] = useState('')
  const [vBillNo, setVBillNo] = useState('')
  const [vFullTotal, setVFullTotal] = useState('')
  const [vPaidVia, setVPaidVia] = useState<'pocket' | AccountChannel>('pocket')
  const [vTrx, setVTrx] = useState('')
  const [vNote, setVNote] = useState('')
  const [vPhoto, setVPhoto] = useState<string | null>(null)

  const [exCat, setExCat] = useState<MaalTripExpenseCategory>('Bilty / Kiraya')
  const [topSrc, setTopSrc] = useState<MoneySource>('upar_galla')
  const [retAmt, setRetAmt] = useState('')
  const [retSrc, setRetSrc] = useState<MoneySource>('upar_galla')
  const [closeNote, setCloseNote] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)

  const activeTrips = useMemo(() => trips.filter((t) => !t.deletedAt), [trips])
  const selectedTrip = activeTrips.find((t) => t.id === selectedTripId) || null
  const summary = useMemo(
    () => (selectedTrip ? computeMaalTripSummary(selectedTrip, scrapSales) : null),
    [selectedTrip, scrapSales],
  )

  const knownParties = useMemo(() => {
    const s = new Set<string>()
    for (const t of activeTrips) {
      for (const vp of t.vendorPayments || []) if (vp.partyName) s.add(vp.partyName)
    }
    return Array.from(s)
  }, [activeTrips])

  const filteredTrips = useMemo(
    () =>
      activeTrips
        .filter((t) => cityFilter === 'all' || t.city === cityFilter)
        .sort((a, b) => b.createdAt - a.createdAt),
    [activeTrips, cityFilter],
  )

  const periodStats = useMemo(() => {
    let lahore = 0, guj = 0, exp = 0, scrap = 0
    for (const t of filteredTrips) {
      const s = computeMaalTripSummary(t, scrapSales)
      if (t.city === 'Lahore ka Maal') lahore += s.totalMaalPaidAll
      else guj += s.totalMaalPaidAll
      exp += s.totalTripExpenses
      scrap += s.linkedScrapIntoTrip
    }
    return { lahore, guj, exp, scrap }
  }, [filteredTrips, scrapSales])

  const handlePhotoPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]
    if (!f) return
    try {
      const url = await compressTripPhoto(f)
      setVPhoto(url)
      onToast('Parchi photo compressed & attached!', 'success')
    } catch {
      onToast('Could not process photo.', 'error')
    }
    e.target.value = ''
  }

  const handleOpenTrip = (e: React.FormEvent) => {
    e.preventDefault()
    const openAmt = Math.max(0, Math.round(sanitizeNumberInput(newOpenAmt)))
    const trip: MaalTrip = {
      id: generateId('trp'),
      dateKey: newDate || todayKey,
      city: newCity,
      whoWent: newWho || 'Owner',
      companion: newCompanion.trim() || undefined,
      note: newNote.trim() || undefined,
      status: 'open',
      scrapEnabled: newCity === 'Gujranwala ka Maal',
      openingCashFlows:
        openAmt > 0
          ? [{ id: generateId('cf'), source: newOpenSrc, amount: openAmt, at: Date.now() }]
          : [],
      topUpCashFlows: [],
      vendorPayments: [],
      expenses: [],
      createdAt: Date.now(),
    }
    onCreateTrip(trip)
    setSelectedTripId(trip.id)
    setOpenModal(false)
    setNewOpenAmt('')
    setNewCompanion('')
    setNewNote('')
  }

  const handleSaveEntry = (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedTrip) return
    const amt = Math.max(0, Math.round(sanitizeNumberInput(vAmt)))
    if (amt <= 0) return

    if (entryModal === 'vendor') {
      const fullTotal = vFullTotal.trim() ? Math.max(0, Math.round(sanitizeNumberInput(vFullTotal))) : undefined
      onUpdateTrip({
        ...selectedTrip,
        vendorPayments: [
          {
            id: generateId('vp'),
            partyName: vParty.trim() || 'Dukandar',
            amount: amt,
            billNumber: vBillNo.trim() || undefined,
            fullBillTotal: fullTotal,
            paidVia: vPaidVia,
            trxId: vPaidVia !== 'pocket' && vTrx.trim() ? vTrx.trim() : undefined,
            note: vNote.trim() || undefined,
            photoDataUrl: vPhoto || undefined,
            at: Date.now(),
          },
          ...selectedTrip.vendorPayments,
        ],
      })
      onToast('Vendor payment logged!', 'success')
    } else if (entryModal === 'expense') {
      onUpdateTrip({
        ...selectedTrip,
        expenses: [
          {
            id: generateId('tex'),
            category: exCat,
            amount: amt,
            paidVia: vPaidVia,
            trxId: vPaidVia !== 'pocket' && vTrx.trim() ? vTrx.trim() : undefined,
            note: vNote.trim() || undefined,
            photoDataUrl: vPhoto || undefined,
            at: Date.now(),
          },
          ...selectedTrip.expenses,
        ],
      })
      onToast('Trip expense logged!', 'success')
    } else if (entryModal === 'topup') {
      onUpdateTrip({
        ...selectedTrip,
        topUpCashFlows: [
          { id: generateId('cf'), source: topSrc, amount: amt, trxId: vTrx.trim() || undefined, at: Date.now(), note: vNote.trim() || undefined },
          ...selectedTrip.topUpCashFlows,
        ],
      })
      onToast(`Mid-trip Top-Up added (${formatRs(amt)})!`, 'success')
    }

    setEntryModal(null)
    setVParty('')
    setVAmt('')
    setVBillNo('')
    setVFullTotal('')
    setVTrx('')
    setVNote('')
    setVPhoto(null)
  }

  const shareTripWhatsApp = (t: MaalTrip) => {
    const s = computeMaalTripSummary(t, scrapSales)
    const msg = [
      `*Hanan POS — ${t.city}*`,
      `Date: ${t.dateKey} | Went: ${t.whoWent}`,
      `Cash Pool: ${formatRs(s.totalTripCashPool)} (Scrap: ${formatRs(s.linkedScrapIntoTrip)})`,
      `Maal Paid: ${formatRs(s.totalMaalPaidAll)} | Exp: ${formatRs(s.totalTripExpenses)}`,
      `Expected Pocket: ${formatRs(s.expectedCashInPocket)}`,
      t.status === 'closed' ? `Returned: ${formatRs(t.actualReturnedTotal ?? 0)}` : `Status: OPEN`,
    ].join('\n')
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank')
  }

  return (
    <div className="mx-auto w-full max-w-4xl space-y-4 px-4 pt-3 pb-24 lg:px-6 lg:py-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-extrabold tracking-tight text-slate-900">
            <Truck className="h-5 w-5 text-[#146356]" />
            Maal Kharidari Trips (Owner Only)
          </h2>
          <p className="text-xs text-slate-500">
            Lahore &amp; Gujranwala • Invoice/Amount/Photo tracking (no item entry)
          </p>
        </div>
        <button
          type="button"
          onClick={() => setOpenModal(true)}
          className="flex h-10 items-center gap-1.5 rounded-2xl bg-[#146356] px-4 text-xs font-extrabold text-white shadow-sm"
        >
          <Plus className="h-4 w-4" />
          Open Trip
        </button>
      </div>

      {/* Period Summary Cards */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-3">
          <div className="text-[10px] font-bold uppercase text-slate-500">Lahore Maal</div>
          <div className="tabular-nums mt-0.5 text-base font-extrabold">{formatRs(periodStats.lahore)}</div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-3">
          <div className="text-[10px] font-bold uppercase text-slate-500">Gujranwala Maal</div>
          <div className="tabular-nums mt-0.5 text-base font-extrabold">{formatRs(periodStats.guj)}</div>
        </div>
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-3">
          <div className="text-[10px] font-bold uppercase text-rose-700">Trip Expenses</div>
          <div className="tabular-nums mt-0.5 text-base font-extrabold text-rose-950">{formatRs(periodStats.exp)}</div>
        </div>
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-3">
          <div className="text-[10px] font-bold uppercase text-emerald-800">Scrap Used</div>
          <div className="tabular-nums mt-0.5 text-base font-extrabold text-emerald-950">{formatRs(periodStats.scrap)}</div>
        </div>
      </div>

      {/* Active Selected Trip View */}
      {selectedTrip && summary && (
        <div className="space-y-3 rounded-3xl border border-[#146356]/30 bg-white p-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-base font-extrabold text-slate-900">{selectedTrip.city}</span>
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${selectedTrip.status === 'open' ? 'bg-sky-100 text-sky-800' : 'bg-emerald-100 text-emerald-800'}`}>
                  {selectedTrip.status}
                </span>
              </div>
              <p className="text-[11px] text-slate-500">
                {selectedTrip.dateKey} • {selectedTrip.whoWent}
                {selectedTrip.companion ? ` + ${selectedTrip.companion}` : ''}
              </p>
            </div>
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => shareTripWhatsApp(selectedTrip)}
                className="flex h-8 items-center gap-1 rounded-xl border border-emerald-300 bg-emerald-50 px-2.5 text-[11px] font-bold text-emerald-800"
              >
                <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
              </button>
              <button
                type="button"
                onClick={() => setSelectedTripId(null)}
                className="h-8 rounded-xl border border-slate-200 px-2.5 text-[11px] font-bold text-slate-600"
              >
                All Trips
              </button>
            </div>
          </div>

          {/* Sticky Live Pocket Summary Banner */}
          <div className="space-y-2 rounded-2xl bg-slate-900 p-3.5 text-white">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase text-amber-300">
                Waapsi par Jeb mein Hone Chahiye
              </span>
              <span className="tabular-nums text-xl font-extrabold text-emerald-300">
                {formatRs(summary.expectedCashInPocket)}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2 text-[10.5px]">
              <div>
                <div className="text-slate-400">Cash Pool</div>
                <div className="tabular-nums font-bold">{formatRs(summary.totalTripCashPool)}</div>
              </div>
              <div>
                <div className="text-slate-400">Maal Paid</div>
                <div className="tabular-nums font-bold">{formatRs(summary.totalMaalPaidAll)}</div>
              </div>
              <div>
                <div className="text-slate-400">Expenses</div>
                <div className="tabular-nums font-bold">{formatRs(summary.totalTripExpenses)}</div>
              </div>
            </div>
            {(summary.vendorUnpaidBaqi > 0 || summary.linkedScrapDealerBaqi > 0) && (
              <div className="flex flex-wrap gap-2 pt-1 text-[10px]">
                {summary.vendorUnpaidBaqi > 0 && (
                  <span className="rounded bg-amber-500/20 px-2 py-0.5 font-bold text-amber-200">
                    Parchi Baqi: {formatRs(summary.vendorUnpaidBaqi)}
                  </span>
                )}
                {summary.linkedScrapDealerBaqi > 0 && (
                  <span className="rounded bg-sky-500/20 px-2 py-0.5 font-bold text-sky-200">
                    Scrap Dealer Baqi: {formatRs(summary.linkedScrapDealerBaqi)}
                  </span>
                )}
              </div>
            )}
          </div>

          {selectedTrip.status === 'open' ? (
            <>
              {(selectedTrip.city === 'Gujranwala ka Maal' || selectedTrip.scrapEnabled) && (
                <button
                  type="button"
                  onClick={() => onOpenScrapForTrip(selectedTrip.id)}
                  className="flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 text-xs font-extrabold text-amber-950"
                >
                  <Scale className="h-4 w-4" />
                  + Add / Link Scrap Sale (Current Linked: {formatRs(summary.linkedScrapIntoTrip)})
                </button>
              )}
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <button type="button" onClick={() => setEntryModal('vendor')} className="h-10 rounded-xl bg-[#146356] text-[11px] font-extrabold text-white">
                  + Vendor Payment
                </button>
                <button type="button" onClick={() => setEntryModal('expense')} className="h-10 rounded-xl bg-rose-600 text-[11px] font-extrabold text-white">
                  + Trip Expense
                </button>
                <button type="button" onClick={() => setEntryModal('topup')} className="h-10 rounded-xl bg-sky-600 text-[11px] font-extrabold text-white">
                  + Extra Cash Top-Up
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRetAmt(String(Math.max(0, summary.expectedCashInPocket)))
                    setEntryModal('close')
                  }}
                  className="flex h-10 items-center justify-center gap-1 rounded-xl bg-slate-900 text-[11px] font-extrabold text-white"
                >
                  <Lock className="h-3.5 w-3.5" /> Close Trip (PIN)
                </button>
              </div>
            </>
          ) : (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
              <div className="flex items-center gap-1.5 font-extrabold">
                <CheckCircle2 className="h-4 w-4" /> Trip Closed by {selectedTrip.closedBy}
              </div>
              <p className="mt-1 text-[11px]">
                Maal dukaan par aane ke baad <strong>Items / Stock</strong> mein quantities aur kharid rate add kar lein.
              </p>
            </div>
          )}

          {/* Logged Vendor Payments & Expenses */}
          <div className="space-y-1.5">
            {selectedTrip.vendorPayments.map((vp) => (
              <div key={vp.id} className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 text-xs">
                <div className="min-w-0">
                  <div className="font-extrabold text-slate-900">{vp.partyName} {vp.billNumber ? `(#${vp.billNumber})` : ''}</div>
                  <div className="text-[10px] text-slate-500">{vp.paidVia === 'pocket' ? 'Trip Pocket Cash' : vp.paidVia} {vp.note ? `• ${vp.note}` : ''}</div>
                </div>
                <div className="flex items-center gap-2">
                  {vp.photoDataUrl && (
                    <button type="button" onClick={() => setZoomPhoto(vp.photoDataUrl!)} className="rounded bg-sky-100 px-1.5 py-0.5 text-[10px] font-bold text-sky-800">
                      Parchi
                    </button>
                  )}
                  <span className="tabular-nums font-extrabold text-[#146356]">{formatRs(vp.amount)}</span>
                </div>
              </div>
            ))}
            {selectedTrip.expenses.map((ex) => (
              <div key={ex.id} className="flex items-center justify-between gap-2 rounded-xl border border-rose-100 bg-rose-50/60 px-3 py-2 text-xs">
                <div>
                  <div className="font-bold text-rose-900">{ex.category}</div>
                  <div className="text-[10px] text-rose-700">{ex.paidVia === 'pocket' ? 'Trip Pocket Cash' : ex.paidVia} {ex.note ? `• ${ex.note}` : ''}</div>
                </div>
                <span className="tabular-nums font-extrabold text-rose-700">-{formatRs(ex.amount)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Trip List */}
      <div className="flex gap-1.5">
        {(['all', 'Lahore ka Maal', 'Gujranwala ka Maal'] as const).map((c) => (
          <button key={c} type="button" onClick={() => setCityFilter(c)} className={`h-8 rounded-full px-3 text-xs font-bold ${cityFilter === c ? 'bg-slate-900 text-white' : 'border border-slate-200 bg-white text-slate-600'}`}>
            {c === 'all' ? 'All Trips' : c}
          </button>
        ))}
      </div>
      <div className="space-y-2">
        {filteredTrips.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center text-xs text-slate-500">
            No Maal Trips yet. Click &ldquo;Open Trip&rdquo; before heading to Lahore or Gujranwala.
          </div>
        ) : (
          filteredTrips.map((t) => {
            const s = computeMaalTripSummary(t, scrapSales)
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSelectedTripId(t.id)}
                className="flex w-full items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 text-left hover:border-[#146356]"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-extrabold text-slate-900">{t.city}</span>
                    <span className={`rounded-full px-2 py-0.5 text-[9.5px] font-bold uppercase ${t.status === 'open' ? 'bg-sky-100 text-sky-800' : 'bg-emerald-100 text-emerald-800'}`}>{t.status}</span>
                  </div>
                  <div className="text-[11px] text-slate-500">{t.dateKey} • {t.whoWent}</div>
                </div>
                <div className="text-right text-xs">
                  <div className="tabular-nums font-extrabold text-[#146356]">{formatRs(s.totalMaalPaidAll)} Maal</div>
                  <div className="tabular-nums text-[10.5px] text-slate-500">Pool: {formatRs(s.totalTripCashPool)}</div>
                </div>
              </button>
            )
          })
        )}
      </div>

      {/* Open Trip Modal */}
      {openModal && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/55 sm:items-center sm:p-4" onClick={() => setOpenModal(false)}>
          <form onSubmit={handleOpenTrip} onClick={(e) => e.stopPropagation()} className="w-full max-w-md space-y-3 rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold">Open Maal Kharidari Trip</h3>
              <button type="button" onClick={() => setOpenModal(false)}><X className="h-5 w-5 text-slate-400" /></button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {(['Gujranwala ka Maal', 'Lahore ka Maal'] as MaalTripCity[]).map((c) => (
                <button key={c} type="button" onClick={() => setNewCity(c)} className={`h-10 rounded-xl text-xs font-extrabold ${newCity === c ? 'bg-[#146356] text-white' : 'border border-slate-200 bg-slate-50 text-slate-700'}`}>{c}</button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input type="date" value={newDate} onChange={(e) => setNewDate(e.target.value)} className="h-10 rounded-xl border border-slate-200 px-2.5 text-xs font-bold" />
              <select value={newWho} onChange={(e) => setNewWho(e.target.value)} className="h-10 rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-bold">
                {Array.from(new Set(['Owner', defaultPerson, ...peopleOptions].filter(Boolean))).map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
            </div>
            <input value={newCompanion} onChange={(e) => setNewCompanion(e.target.value)} placeholder="Companion / Staff (optional)" className="h-10 w-full rounded-xl border border-slate-200 px-3 text-xs" />
            <div className="grid grid-cols-2 gap-2">
              <input type="number" min="0" placeholder="Opening Cash (0 OK)" value={newOpenAmt} onChange={(e) => setNewOpenAmt(e.target.value)} className="h-10 rounded-xl border border-slate-200 px-3 text-sm font-bold" />
              <select value={newOpenSrc} onChange={(e) => setNewOpenSrc(e.target.value as MoneySource)} className="h-10 rounded-xl border border-slate-200 bg-slate-50 px-2 text-xs font-bold">
                {MONEY_SOURCES.map((m) => <option key={m.id} value={m.id}>{m.shortLabel}</option>)}
              </select>
            </div>
            <input value={newNote} onChange={(e) => setNewNote(e.target.value)} placeholder="Trip note (optional)" className="h-10 w-full rounded-xl border border-slate-200 px-3 text-xs" />
            <button type="submit" className="h-11 w-full rounded-2xl bg-[#146356] text-sm font-extrabold text-white">Start Trip</button>
          </form>
        </div>
      )}

      {/* Entry Modal (Vendor / Expense / Top-Up / Close) */}
      {entryModal && selectedTrip && summary && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/55 sm:items-center sm:p-4" onClick={() => setEntryModal(null)}>
          {entryModal === 'close' ? (
            <div onClick={(e) => e.stopPropagation()} className="w-full max-w-md space-y-3 rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl">
              <h3 className="text-base font-extrabold">Close Trip — {selectedTrip.city}</h3>
              <div className="rounded-xl bg-slate-900 px-3.5 py-2.5 text-xs text-white flex justify-between font-extrabold">
                <span>Expected Cash in Pocket</span>
                <span className="text-emerald-300">{formatRs(summary.expectedCashInPocket)}</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input type="number" placeholder="Actual Returned" value={retAmt} onChange={(e) => setRetAmt(e.target.value)} className="h-10 rounded-xl border border-slate-200 px-3 text-sm font-bold" />
                <select value={retSrc} onChange={(e) => setRetSrc(e.target.value as MoneySource)} className="h-10 rounded-xl border border-slate-200 bg-slate-50 px-2 text-xs font-bold">
                  {MONEY_SOURCES.map((m) => <option key={m.id} value={m.id}>Return to: {m.shortLabel}</option>)}
                </select>
              </div>
              <input value={closeNote} onChange={(e) => setCloseNote(e.target.value)} placeholder="Close note (optional)" className="h-10 w-full rounded-xl border border-slate-200 px-3 text-xs" />
              <button
                type="button"
                onClick={() => {
                  const a = Math.max(0, Math.round(sanitizeNumberInput(retAmt)))
                  onRequestCloseTrip(
                    selectedTrip,
                    summary.expectedCashInPocket,
                    a > 0 ? [{ id: generateId('cf'), source: retSrc, amount: a, at: Date.now() }] : [],
                    closeNote.trim(),
                  )
                  setEntryModal(null)
                }}
                className="flex h-11 w-full items-center justify-center gap-1.5 rounded-2xl bg-slate-900 text-xs font-extrabold text-white"
              >
                <Lock className="h-4 w-4" /> Confirm Owner PIN &amp; Close Trip
              </button>
            </div>
          ) : (
            <form onSubmit={handleSaveEntry} onClick={(e) => e.stopPropagation()} className="w-full max-w-md space-y-3 rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-extrabold">
                  {entryModal === 'vendor' ? 'Vendor / Dukandar Payment' : entryModal === 'expense' ? 'Trip Expense' : 'Add Extra Cash Top-Up'}
                </h3>
                <button type="button" onClick={() => setEntryModal(null)}><X className="h-5 w-5 text-slate-400" /></button>
              </div>
              {entryModal === 'vendor' && (
                <>
                  <input list="party-list" required value={vParty} onChange={(e) => setVParty(e.target.value)} placeholder="Dukandar / Party Name" className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm font-bold" />
                  <datalist id="party-list">{knownParties.map((p) => <option key={p} value={p} />)}</datalist>
                  <div className="grid grid-cols-2 gap-2">
                    <input value={vBillNo} onChange={(e) => setVBillNo(e.target.value)} placeholder="Bill / Parchi # (opt.)" className="h-9 rounded-xl border border-slate-200 px-3 text-xs" />
                    <input type="number" value={vFullTotal} onChange={(e) => setVFullTotal(e.target.value)} placeholder="Full Bill Total (opt.)" className="h-9 rounded-xl border border-slate-200 px-3 text-xs" />
                  </div>
                </>
              )}
              {entryModal === 'expense' && (
                <select value={exCat} onChange={(e) => setExCat(e.target.value as MaalTripExpenseCategory)} className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold">
                  {EXP_CATS.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              )}
              <input type="number" required min="1" placeholder="Amount (Rs.) *" value={vAmt} onChange={(e) => setVAmt(e.target.value)} className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-extrabold" />
              {entryModal === 'topup' ? (
                <select value={topSrc} onChange={(e) => setTopSrc(e.target.value as MoneySource)} className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold">
                  {MONEY_SOURCES.map((m) => <option key={m.id} value={m.id}>From: {MONEY_SOURCE_LABEL[m.id]}</option>)}
                </select>
              ) : (
                <select value={vPaidVia} onChange={(e) => setVPaidVia(e.target.value as 'pocket' | AccountChannel)} className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold">
                  <option value="pocket">Paid Via: Trip Pocket Cash</option>
                  {ACCOUNT_CHANNELS.map((c) => <option key={c.id} value={c.id}>Direct {c.label}</option>)}
                </select>
              )}
              {((entryModal !== 'topup' && vPaidVia !== 'pocket') || (entryModal === 'topup' && topSrc !== 'upar_galla' && topSrc !== 'neeche_daraz')) && (
                <input value={vTrx} onChange={(e) => setVTrx(e.target.value)} placeholder="Trx ID (optional)" className="h-9 w-full rounded-xl border border-slate-200 px-3 text-xs" />
              )}
              {entryModal !== 'topup' && (
                <div className="flex items-center gap-2">
                  <input ref={fileRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => void handlePhotoPick(e)} />
                  <button type="button" onClick={() => fileRef.current?.click()} className="flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-300 bg-slate-50 text-xs font-bold text-slate-700">
                    <Camera className="h-4 w-4" />
                    {vPhoto ? 'Photo Attached ✓' : 'Attach Parchi / Bilty Photo'}
                  </button>
                </div>
              )}
              <input value={vNote} onChange={(e) => setVNote(e.target.value)} placeholder="Note (optional)" className="h-9 w-full rounded-xl border border-slate-200 px-3 text-xs" />
              <button type="submit" className="h-11 w-full rounded-2xl bg-[#146356] text-sm font-extrabold text-white">Save</button>
            </form>
          )}
        </div>
      )}

      {/* Full-Screen Zoom Photo Preview */}
      {zoomPhoto && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/90 p-4" onClick={() => setZoomPhoto(null)}>
          <img src={zoomPhoto} alt="Parchi photo" className="max-h-[90vh] max-w-full rounded-xl object-contain" />
        </div>
      )}
    </div>
  )
}

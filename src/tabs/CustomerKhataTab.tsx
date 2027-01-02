import { ChevronDown, ChevronUp, MessageCircle, Phone, Plus, ReceiptText, Search, UserPlus, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { CurrencyInput } from '../components/CurrencyInput'
import { ACCOUNT_CHANNELS, computeCustomerKhataSummary } from '../lib/financeHelpers'
import { formatDateTime, formatRs, generateId, matchesSearchQuery, sanitizeNumberInput, validateUdhaarCustomer } from '../lib/format'
import type { AccountChannel, CustomerKhataEntry, CustomerKhataTx, Receipt } from '../types'

interface CustomerKhataTabProps {
  entries: CustomerKhataEntry[]
  receipts?: Receipt[]
  shopShortName: string
  onSaveCustomer: (entry: CustomerKhataEntry) => void
  onAddTransaction: (customerId: string, type: 'udhaar' | 'payment', amount: number, note: string) => void
  onPreviewReceipt?: (receipt: Receipt) => void
  onReceiveForReceipt?: (
    receipt: Receipt,
    amount: number,
    method: 'Cash' | 'Transfer',
    channel?: AccountChannel,
    trxId?: string,
  ) => void
}

export function CustomerKhataTab({
  entries,
  receipts = [],
  shopShortName,
  onSaveCustomer,
  onAddTransaction,
  onPreviewReceipt,
  onReceiveForReceipt,
}: CustomerKhataTabProps) {
  const [search, setSearch] = useState('')
  const [addOpen, setAddOpen] = useState(false)
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null)
  const [txModal, setTxModal] = useState<{
    customer: CustomerKhataEntry
    type: 'udhaar' | 'payment'
    receipt?: Receipt
  } | null>(null)

  const [newName, setNewName] = useState('')
  const [newPhone, setNewPhone] = useState('')
  const [addError, setAddError] = useState<string | null>(null)
  const [initialUdhaar, setInitialUdhaar] = useState('')
  const [initialNote, setInitialNote] = useState('')

  const [txAmount, setTxAmount] = useState('')
  const [txNote, setTxNote] = useState('')
  const [payMethod, setPayMethod] = useState<'Cash' | 'Transfer'>('Cash')
  const [payChannel, setPayChannel] = useState<AccountChannel>('jazzcash')
  const [payTrxId, setPayTrxId] = useState('')

  const { receiptById, receiptByInvoice } = useMemo(() => {
    const byId = new Map<string, Receipt>()
    const byInv = new Map<string, Receipt>()
    for (const r of receipts) {
      if (!r.deletedAt) {
        byId.set(r.id, r)
        if (r.invoiceNumber) {
          byInv.set(r.invoiceNumber.trim().toLowerCase(), r)
        }
      }
    }
    return { receiptById: byId, receiptByInvoice: byInv }
  }, [receipts])

  const findLinkedReceipt = (tx: CustomerKhataTx): Receipt | undefined => {
    if (tx.id.startsWith('ctx_')) {
      const hit = receiptById.get(tx.id.slice(4))
      if (hit) return hit
    }
    if (tx.note) {
      const m = tx.note.match(/Bill\s*#\s*([^\s•—]+)/i)
      if (m?.[1]) {
        const hit = receiptByInvoice.get(m[1].trim().toLowerCase())
        if (hit) return hit
      }
    }
    return undefined
  }

  const khataSummary = useMemo(
    () => computeCustomerKhataSummary(entries, receipts),
    [entries, receipts],
  )
  const customerStatsMap = khataSummary.statsByCustomerId

  const selectedCustomer = useMemo(
    () => (selectedCustomerId ? entries.find((c) => c.id === selectedCustomerId) || null : null),
    [entries, selectedCustomerId],
  )

  const stats = useMemo(
    () => ({
      totalReceivable: khataSummary.totalReceivable,
      totalRecovered: khataSummary.khataPaidTotal,
      activeCount: khataSummary.khataCustomersDueCount,
      unlinkedCount: khataSummary.unlinkedBillDueCount,
    }),
    [khataSummary],
  )

  const filteredUnlinkedDue = useMemo(() => {
    const q = search.trim().toLowerCase()
    return khataSummary.unlinkedDueReceipts.filter((r) => {
      if (!q) return true
      return matchesSearchQuery([r.invoiceNumber, r.salesman, r.customerName], q)
    })
  }, [khataSummary.unlinkedDueReceipts, search])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return [...entries]
      .sort((a, b) => {
        const ba = customerStatsMap.get(a.id)?.balance ?? Math.max(0, a.totalUdhaar - a.paymentsReceived)
        const bb = customerStatsMap.get(b.id)?.balance ?? Math.max(0, b.totalUdhaar - b.paymentsReceived)
        return bb - ba
      })
      .filter((c) => {
        if (!q) return true
        return matchesSearchQuery([c.name, c.phone], q)
      })
  }, [entries, search, customerStatsMap])

  const handleAddCustomer = (e: React.FormEvent) => {
    e.preventDefault()
    const check = validateUdhaarCustomer(newName, newPhone)
    if (!check.ok) {
      setAddError(check.message)
      return
    }
    const now = Date.now()
    const amt = Math.max(0, Math.round(sanitizeNumberInput(initialUdhaar)))
    const entry: CustomerKhataEntry = {
      id: generateId('cust'),
      name: newName.trim(),
      phone: newPhone.trim(),
      totalUdhaar: amt,
      paymentsReceived: 0,
      transactions:
        amt > 0
          ? [{ id: generateId('ktx'), type: 'udhaar', amount: amt, note: initialNote.trim() || 'Opening Udhaar', at: now }]
          : [],
      createdAt: now,
      updatedAt: now,
    }
    onSaveCustomer(entry)
    setNewName('')
    setNewPhone('')
    setAddError(null)
    setInitialUdhaar('')
    setInitialNote('')
    setAddOpen(false)
  }

  const openTxModal = (
    customer: CustomerKhataEntry,
    type: 'udhaar' | 'payment',
    receipt?: Receipt,
  ) => {
    setTxModal({ customer, type, receipt })
    setPayMethod('Cash')
    setPayChannel('jazzcash')
    setPayTrxId('')
    if (receipt) {
      const due = Math.max(0, receipt.remainingBalance ?? 0)
      setTxAmount(due > 0 ? String(due) : '')
      setTxNote(`Bill #${receipt.invoiceNumber}`)
    } else {
      setTxAmount('')
      setTxNote('')
    }
  }

  const handleSaveTx = (e: React.FormEvent) => {
    e.preventDefault()
    if (!txModal) return
    const amt = Math.max(0, Math.round(sanitizeNumberInput(txAmount)))
    if (amt <= 0) return
    if (txModal.type === 'payment' && txModal.receipt && onReceiveForReceipt) {
      const due = Math.max(0, txModal.receipt.remainingBalance ?? amt)
      const applied = Math.min(amt, due > 0 ? due : amt)
      onReceiveForReceipt(
        txModal.receipt,
        applied,
        payMethod,
        payMethod === 'Transfer' ? payChannel : undefined,
        payMethod === 'Transfer' ? payTrxId.trim() || undefined : undefined,
      )
    } else {
      onAddTransaction(txModal.customer.id, txModal.type, amt, txNote.trim())
    }
    setTxAmount('')
    setTxNote('')
    setPayTrxId('')
    setTxModal(null)
  }

  const sendWhatsAppReminder = (c: CustomerKhataEntry) => {
    const bal =
      customerStatsMap.get(c.id)?.balance ?? Math.max(0, c.totalUdhaar - c.paymentsReceived)
    const cleanPhone = c.phone.replace(/[^\d]/g, '')
    const intl = cleanPhone.startsWith('0') ? `92${cleanPhone.slice(1)}` : cleanPhone
    const msg = encodeURIComponent(
      `Assalam-o-Alaikum ${c.name} Sahib,\n\nUmeed hai aap khairiyat se honge. Yeh ek mukhtasir yaad-dihani hai ke ${shopShortName || 'Hanan Crockery Centre'} par aapka baaqi udhaar balance ${formatRs(bal)} hai.\n\nBarae mehrbani apni sahoolat ke mutabiq payment clear kar dein. Shukriya!\n— ${shopShortName || 'Hanan Crockery Centre'}`,
    )
    window.open(intl ? `https://wa.me/${intl}?text=${msg}` : `https://wa.me/?text=${msg}`, '_blank')
  }

  return (
    <div className="mx-auto w-full max-w-4xl space-y-4 px-4 pt-3 pb-24 lg:px-6 lg:py-5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-extrabold tracking-tight text-slate-900">
            Customer Udhaar Khata
          </h2>
          <p className="text-xs text-slate-500">
            Track customer credit balances &amp; send 1-click WhatsApp reminders
          </p>
        </div>
        <button
          type="button"
          onClick={() => setAddOpen(true)}
          className="flex h-11 shrink-0 items-center gap-1.5 rounded-2xl bg-[#146356] px-4 text-xs font-extrabold text-white shadow-sm"
        >
          <UserPlus className="h-4 w-4" />
          Add Customer
        </button>
      </div>

      {/* KPI Summary (All Customers OR Selected Single Customer) */}
      {(() => {
        const selStats = selectedCustomer ? customerStatsMap.get(selectedCustomer.id) : null
        const kpiDue = selectedCustomer && selStats ? selStats.balance : stats.totalReceivable
        const kpiPaid = selectedCustomer && selStats ? selStats.paid : stats.totalRecovered
        const kpiCount = selectedCustomer && selStats ? selStats.unpaidBills : stats.activeCount
        const shortName = selectedCustomer ? selectedCustomer.name.trim().split(/\s+/)[0] : ''
        return (
          <div className="space-y-1.5">
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => {
                  if (selectedCustomer) setSelectedCustomerId(null)
                }}
                className={`rounded-2xl border p-3 text-left transition ${
                  selectedCustomer
                    ? 'border-amber-400 bg-amber-100/90 ring-2 ring-amber-400/50 active:scale-[0.99]'
                    : 'border-amber-200 bg-amber-50'
                }`}
              >
                <div className="truncate text-[10px] font-bold uppercase text-amber-800">
                  {selectedCustomer ? `${shortName} se Lene` : 'Customer se Lene Hain'}
                </div>
                <div className="tabular-nums mt-1 text-sm font-extrabold text-amber-950 sm:text-base">
                  {formatRs(kpiDue)}
                </div>
              </button>
              <button
                type="button"
                onClick={() => {
                  if (selectedCustomer) setSelectedCustomerId(null)
                }}
                className={`rounded-2xl border p-3 text-left transition ${
                  selectedCustomer
                    ? 'border-emerald-400 bg-emerald-100/80 ring-2 ring-emerald-400/40 active:scale-[0.99]'
                    : 'border-emerald-200 bg-emerald-50'
                }`}
              >
                <div className="truncate text-[10px] font-bold uppercase text-emerald-800">
                  {selectedCustomer ? `${shortName} Mila` : 'Recovered'}
                </div>
                <div className="tabular-nums mt-1 text-sm font-extrabold text-emerald-950 sm:text-base">
                  {formatRs(kpiPaid)}
                </div>
              </button>
              <button
                type="button"
                onClick={() => {
                  if (selectedCustomer) setSelectedCustomerId(null)
                }}
                className={`rounded-2xl border p-3 text-left transition ${
                  selectedCustomer
                    ? 'border-slate-300 bg-slate-50 ring-1 ring-slate-300 active:scale-[0.99]'
                    : 'border-slate-200 bg-white'
                }`}
              >
                <div className="truncate text-[10px] font-bold uppercase text-slate-500">
                  {selectedCustomer ? 'Bills Due' : 'Customers Due'}
                </div>
                <div className="tabular-nums mt-1 text-sm font-extrabold text-slate-900 sm:text-base">
                  {kpiCount}
                </div>
                {!selectedCustomer && stats.unlinkedCount > 0 && (
                  <div className="truncate text-[9.5px] font-bold text-amber-800">
                    +{stats.unlinkedCount} alag bill
                  </div>
                )}
              </button>
            </div>
            {selectedCustomer && (
              <div className="flex items-center justify-between px-1 text-[11px] font-bold text-slate-600">
                <span className="truncate">
                  Showing: <strong className="text-[#146356]">{selectedCustomer.name}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedCustomerId(null)}
                  className="shrink-0 rounded-full bg-slate-200 px-2.5 py-0.5 text-[10px] font-extrabold text-slate-800 hover:bg-slate-300"
                >
                  Show All
                </button>
              </div>
            )}
          </div>
        )
      })()}

      {/* Search */}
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
          placeholder="Search customer name or phone..."
          className="h-11 w-full rounded-2xl border border-slate-200 bg-white pr-9 pl-10 text-sm font-medium focus:border-[#146356] focus:outline-none"
        />
        {search && (
          <button
            type="button"
            onClick={() => setSearch('')}
            aria-label="Clear customer search"
            className="absolute top-1/2 right-2.5 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Customer Cards */}
      <div className="space-y-2.5">
        {filtered.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center text-xs text-slate-500">
            No customers in Udhaar Khata yet. Tap &quot;Add Customer&quot; to start.
          </div>
        ) : (
          filtered.map((c) => {
            const eff = customerStatsMap.get(c.id) || {
              totalUdhaar: c.totalUdhaar,
              paid: c.paymentsReceived,
              balance: Math.max(0, c.totalUdhaar - c.paymentsReceived),
              unpaidBills: 0,
            }
            const balance = eff.balance
            const isOpen = expandedId === c.id
            const isSelected = selectedCustomerId === c.id
            return (
              <div
                key={c.id}
                className={`overflow-hidden rounded-2xl border bg-white shadow-2xs transition ${
                  isSelected
                    ? 'border-[#146356] ring-2 ring-[#146356]/25'
                    : 'border-slate-200'
                }`}
              >
                <div className="p-4">
                  <button
                    type="button"
                    onClick={() => setSelectedCustomerId(isSelected ? null : c.id)}
                    className="flex w-full flex-wrap items-start justify-between gap-2 text-left"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-sm font-extrabold text-slate-900">
                          {c.name}
                        </span>
                        {balance === 0 && (
                          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                            Cleared
                          </span>
                        )}
                      </div>
                      {c.phone && (
                        <div className="mt-0.5 inline-flex items-center gap-1 font-mono text-[11px] text-slate-500">
                          <Phone className="h-3 w-3" />
                          {c.phone}
                        </div>
                      )}
                      <div className="mt-1 text-[11px] text-slate-600">
                        Total Udhaar: <strong>{formatRs(eff.totalUdhaar)}</strong> • Paid:{' '}
                        <strong className="text-emerald-700">{formatRs(eff.paid)}</strong>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-[10px] font-bold uppercase text-slate-500">Balance</div>
                      <div
                        className={`tabular-nums text-base font-extrabold ${
                          balance > 0 ? 'text-amber-800' : 'text-emerald-700'
                        }`}
                      >
                        {formatRs(balance)}
                      </div>
                    </div>
                  </button>

                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => openTxModal(c, 'udhaar')}
                      className="flex h-9 items-center gap-1 rounded-xl border border-amber-300 bg-amber-50 px-3 text-xs font-bold text-amber-900"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add Udhaar
                    </button>
                    <button
                      type="button"
                      onClick={() => openTxModal(c, 'payment')}
                      className="flex h-9 items-center gap-1 rounded-xl bg-[#146356] px-3 text-xs font-bold text-white"
                    >
                      + Payment
                    </button>
                    {balance > 0 && (
                      <button
                        type="button"
                        onClick={() => sendWhatsAppReminder(c)}
                        className="flex h-9 items-center gap-1 rounded-xl bg-emerald-600 px-3 text-xs font-bold text-white"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        WhatsApp Reminder
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setExpandedId(isOpen ? null : c.id)}
                      className="ml-auto flex h-9 items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-[11px] font-bold text-slate-600"
                    >
                      Ledger
                      {isOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                </div>

                {isOpen && (
                  <div className="border-t border-slate-100 bg-slate-50/70 px-4 py-3">
                    {c.transactions.length === 0 ? (
                      <p className="text-[11px] text-slate-500">No transactions yet.</p>
                    ) : (
                      <div className="space-y-1.5">
                        {[...c.transactions]
                          .sort((a, b) => b.at - a.at)
                          .map((tx) => {
                            const linkedReceipt = tx.type === 'udhaar' ? findLinkedReceipt(tx) : undefined
                            const billDue = linkedReceipt
                              ? Math.max(0, linkedReceipt.remainingBalance ?? 0)
                              : 0
                            const billReceived = linkedReceipt
                              ? Math.max(0, tx.amount - billDue)
                              : 0
                            return (
                              <div
                                key={tx.id}
                                className="rounded-xl bg-white px-3 py-2.5 text-xs ring-1 ring-slate-200/70"
                              >
                                <div className="flex items-start justify-between gap-2">
                                  {linkedReceipt && onPreviewReceipt ? (
                                    <button
                                      type="button"
                                      onClick={() => onPreviewReceipt(linkedReceipt)}
                                      className="group min-w-0 flex-1 text-left transition active:scale-[0.99]"
                                    >
                                      <div className="flex flex-wrap items-center gap-1.5 font-bold text-slate-900 group-hover:text-[#146356]">
                                        <ReceiptText className="h-3.5 w-3.5 shrink-0 text-[#146356]" />
                                        <span className="underline decoration-emerald-300 underline-offset-2">
                                          {tx.note || `Bill #${linkedReceipt.invoiceNumber}`}
                                        </span>
                                        <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[9.5px] font-extrabold text-[#146356]">
                                          Preview
                                        </span>
                                      </div>
                                      <div className="mt-0.5 text-[10px] text-slate-400">
                                        {formatDateTime(tx.at).full}
                                      </div>
                                    </button>
                                  ) : (
                                    <div className="min-w-0 flex-1">
                                      <div className="font-bold text-slate-800">
                                        {tx.note || (tx.type === 'udhaar' ? 'Udhaar Added' : 'Payment Received')}
                                      </div>
                                      <div className="text-[10px] text-slate-400">
                                        {formatDateTime(tx.at).full}
                                      </div>
                                    </div>
                                  )}
                                  <span
                                    className={`shrink-0 tabular-nums font-extrabold ${
                                      tx.type === 'udhaar' ? 'text-amber-800' : 'text-emerald-700'
                                    }`}
                                  >
                                    {tx.type === 'udhaar' ? '+' : '-'}
                                    {formatRs(tx.amount)}
                                  </span>
                                </div>

                                {linkedReceipt && (
                                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2">
                                    <div className="flex flex-wrap items-center gap-2 text-[10.5px] font-bold">
                                      <span className="text-emerald-700">
                                        Mila: {formatRs(billReceived)}
                                      </span>
                                      <span className="text-slate-300">•</span>
                                      {billDue > 0 ? (
                                        <span className="text-amber-800">
                                          Baqi: {formatRs(billDue)}
                                        </span>
                                      ) : (
                                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[9.5px] font-extrabold text-emerald-800">
                                          Cleared ✓
                                        </span>
                                      )}
                                    </div>
                                    {billDue > 0 && onReceiveForReceipt && (
                                      <button
                                        type="button"
                                        onClick={() => openTxModal(c, 'payment', linkedReceipt)}
                                        className="h-7 rounded-lg bg-[#146356] px-2.5 text-[10.5px] font-extrabold text-white shadow-2xs active:scale-95"
                                      >
                                        Baqi Wasool
                                      </button>
                                    )}
                                  </div>
                                )}
                              </div>
                            )
                          })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )
          })
        )}
      </div>

      {/* Bina Naam / Khata se Alag Baqi Bills (so unpaid bills without a Khata card are never hidden) */}
      {filteredUnlinkedDue.length > 0 && (
        <div className="space-y-2 rounded-2xl border border-amber-300 bg-amber-50/70 p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-extrabold uppercase tracking-wide text-amber-950">
                Bina Naam wale Baqi Bills ({filteredUnlinkedDue.length})
              </h3>
              <p className="text-[10.5px] font-medium text-amber-900/80">
                Ye unpaid bills kisi Customer Khata card se linked nahi hain — tap karke preview ya Wasool karein
              </p>
            </div>
            <span className="tabular-nums rounded-xl bg-white px-2.5 py-1 text-xs font-extrabold text-amber-950 ring-1 ring-amber-300">
              {formatRs(khataSummary.unlinkedBillDueTotal)}
            </span>
          </div>

          <div className="space-y-1.5">
            {filteredUnlinkedDue.map((r) => {
              const billDue = Math.max(0, Math.round(r.remainingBalance ?? 0))
              const billPaid = Math.max(0, Math.round(r.total - billDue))
              const placeholderCustomer: CustomerKhataEntry = {
                id: '__unlinked__',
                name: (r.customerName || '').trim() || 'Bina Naam Bill',
                phone: '',
                totalUdhaar: billDue,
                paymentsReceived: 0,
                transactions: [],
                createdAt: r.createdAt,
                updatedAt: r.createdAt,
              }
              return (
                <div
                  key={r.id}
                  className="rounded-xl border border-amber-200 bg-white px-3 py-2.5 text-xs shadow-2xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    {onPreviewReceipt ? (
                      <button
                        type="button"
                        onClick={() => onPreviewReceipt(r)}
                        className="group min-w-0 flex-1 text-left transition active:scale-[0.99]"
                      >
                        <div className="flex flex-wrap items-center gap-1.5 font-extrabold text-slate-900 group-hover:text-[#146356]">
                          <ReceiptText className="h-3.5 w-3.5 shrink-0 text-[#146356]" />
                          <span className="underline decoration-emerald-300 underline-offset-2">
                            Bill #{r.invoiceNumber}
                          </span>
                          <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[9.5px] font-extrabold text-[#146356]">
                            Preview
                          </span>
                        </div>
                        <div className="mt-0.5 text-[10px] text-slate-500">
                          {formatDateTime(r.createdAt).full} • {r.salesman}
                          {r.customerName?.trim() ? ` • ${r.customerName.trim()}` : ' • Bina Naam'}
                        </div>
                      </button>
                    ) : (
                      <div className="min-w-0 flex-1">
                        <div className="font-extrabold text-slate-900">
                          Bill #{r.invoiceNumber}
                        </div>
                        <div className="mt-0.5 text-[10px] text-slate-500">
                          {formatDateTime(r.createdAt).full} • {r.salesman}
                        </div>
                      </div>
                    )}
                    <span className="shrink-0 tabular-nums font-extrabold text-amber-900">
                      {formatRs(billDue)}
                    </span>
                  </div>

                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2">
                    <div className="flex flex-wrap items-center gap-2 text-[10.5px] font-bold">
                      <span className="text-slate-600">Total: {formatRs(r.total)}</span>
                      <span className="text-slate-300">•</span>
                      <span className="text-emerald-700">Mila: {formatRs(billPaid)}</span>
                      <span className="text-slate-300">•</span>
                      <span className="text-amber-800">Baqi: {formatRs(billDue)}</span>
                    </div>
                    {onReceiveForReceipt && (
                      <button
                        type="button"
                        onClick={() => openTxModal(placeholderCustomer, 'payment', r)}
                        className="h-7 rounded-lg bg-[#146356] px-2.5 text-[10.5px] font-extrabold text-white shadow-2xs active:scale-95"
                      >
                        Baqi Wasool
                      </button>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Add Customer Modal */}
      {addOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/55 backdrop-blur-[2px] sm:items-center sm:p-4"
          onClick={() => setAddOpen(false)}
        >
          <form
            onSubmit={handleAddCustomer}
            className="animate-slide-up w-full max-w-md rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <h3 className="text-base font-extrabold text-slate-900">+ Add Customer Khata</h3>
              <button type="button" onClick={() => setAddOpen(false)} className="text-slate-400">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-3 p-5">
              {addError && (
                <div className="rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-800">
                  {addError}
                </div>
              )}
              <input
                type="text"
                required
                autoFocus
                value={newName}
                onChange={(e) => {
                  setNewName(e.target.value)
                  if (addError) setAddError(null)
                }}
                placeholder="Customer Name *"
                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-medium"
              />
              <input
                type="tel"
                inputMode="tel"
                required
                value={newPhone}
                onChange={(e) => {
                  setNewPhone(e.target.value)
                  if (addError) setAddError(null)
                }}
                placeholder="Phone Number * (03xx...)"
                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-medium"
              />
              <input
                type="number"
                inputMode="numeric"
                min="0"
                value={initialUdhaar}
                onChange={(e) => setInitialUdhaar(e.target.value)}
                placeholder="Opening Udhaar Amount (optional)"
                className="tabular-nums h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-bold"
              />
              <input
                type="text"
                value={initialNote}
                onChange={(e) => setInitialNote(e.target.value)}
                placeholder="Note (optional, e.g., Dinner Set bill)"
                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs"
              />
            </div>
            <div className="flex gap-2 border-t border-slate-100 p-4 pb-safe">
              <button
                type="button"
                onClick={() => setAddOpen(false)}
                className="h-11 flex-1 rounded-2xl border border-slate-200 text-xs font-bold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="h-11 flex-[1.5] rounded-2xl bg-[#146356] text-xs font-extrabold text-white"
              >
                Save Customer
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Add Udhaar / Receive Payment Modal */}
      {txModal && (() => {
        const linked = txModal.receipt
        const billDue = linked ? Math.max(0, linked.remainingBalance ?? 0) : 0
        const enteredAmt = Math.max(0, Math.round(sanitizeNumberInput(txAmount)))
        const nextRemaining = linked ? Math.max(0, billDue - enteredAmt) : 0
        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4"
            onClick={() => setTxModal(null)}
          >
            <form
              onSubmit={handleSaveTx}
              className="w-full max-w-sm space-y-3 rounded-3xl bg-white p-5 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900">
                    {txModal.type === 'udhaar'
                      ? 'Add Udhaar'
                      : linked
                        ? `Baqi Wasool — #${linked.invoiceNumber}`
                        : 'Receive Payment'}
                  </h3>
                  <p className="text-[11px] font-medium text-slate-500">
                    {txModal.customer.name}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setTxModal(null)}
                  className="text-slate-400"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {linked && (
                <div className="flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs">
                  <span className="font-bold text-amber-900">Abhi Baqi hai:</span>
                  <span className="tabular-nums font-extrabold text-amber-950">
                    {formatRs(billDue)}
                  </span>
                </div>
              )}

              <div>
                <label className="mb-1 block text-[11px] font-bold text-slate-600">
                  {txModal.type === 'udhaar' ? 'Udhaar Amount (Rs.)' : 'Kitne Receive Kiye? (Rs.)'}
                </label>
                <CurrencyInput
                  value={txAmount}
                  required
                  placeholder="0"
                  ariaLabel="Transaction amount in PKR"
                  onValueChange={(num) => setTxAmount(num > 0 ? String(num) : '')}
                  className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3"
                  inputClassName="text-sm font-extrabold text-slate-900"
                />
              </div>

              {linked && txModal.type === 'payment' && (
                <>
                  {enteredAmt > 0 && (
                    <div
                      className={`rounded-xl border px-3 py-1.5 text-[11.5px] font-extrabold ${
                        nextRemaining === 0
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                          : 'border-amber-200 bg-amber-50 text-amber-900'
                      }`}
                    >
                      {nextRemaining === 0
                        ? 'Bill poora Clear ho jayega ✓'
                        : `Naya Baqi: ${formatRs(nextRemaining)}`}
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-1.5">
                    {(['Cash', 'Transfer'] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setPayMethod(m)}
                        className={`h-9 rounded-xl text-xs font-extrabold transition ${
                          payMethod === m
                            ? 'bg-[#146356] text-white'
                            : 'border border-slate-200 bg-slate-50 text-slate-700'
                        }`}
                      >
                        {m === 'Cash' ? 'Cash (Upar Galla)' : 'Transfer / Account'}
                      </button>
                    ))}
                  </div>

                  {payMethod === 'Transfer' && (
                    <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-2.5">
                      <div className="grid grid-cols-3 gap-1">
                        {ACCOUNT_CHANNELS.map((ch) => (
                          <button
                            key={ch.id}
                            type="button"
                            onClick={() => setPayChannel(ch.id)}
                            className={`h-8 rounded-lg text-[10.5px] font-extrabold ${
                              payChannel === ch.id
                                ? 'bg-slate-900 text-white'
                                : 'border border-slate-200 bg-white text-slate-600'
                            }`}
                          >
                            {ch.label}
                          </button>
                        ))}
                      </div>
                      <input
                        type="text"
                        value={payTrxId}
                        onChange={(e) => setPayTrxId(e.target.value)}
                        placeholder="Trx ID (optional)"
                        className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
                      />
                    </div>
                  )}
                </>
              )}

              {!linked && (
                <input
                  type="text"
                  value={txNote}
                  onChange={(e) => setTxNote(e.target.value)}
                  placeholder="Optional note (e.g., Cash received / INV-012)"
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs"
                />
              )}

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setTxModal(null)}
                  className="h-10 flex-1 rounded-xl border border-slate-200 text-xs font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className={`h-10 flex-1 rounded-xl text-xs font-extrabold text-white ${
                    txModal.type === 'udhaar' ? 'bg-amber-600' : 'bg-[#146356]'
                  }`}
                >
                  {linked ? 'Receive Save Karein' : 'Save'}
                </button>
              </div>
            </form>
          </div>
        )
      })()}
    </div>
  )
}

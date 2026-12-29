import { ChevronDown, ChevronUp, MessageCircle, Phone, Plus, Search, UserPlus, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { formatDateTime, formatRs, generateId, matchesSearchQuery, sanitizeNumberInput } from '../lib/format'
import type { CustomerKhataEntry } from '../types'

interface CustomerKhataTabProps {
  entries: CustomerKhataEntry[]
  shopShortName: string
  onSaveCustomer: (entry: CustomerKhataEntry) => void
  onAddTransaction: (customerId: string, type: 'udhaar' | 'payment', amount: number, note: string) => void
}

export function CustomerKhataTab({
  entries,
  shopShortName,
  onSaveCustomer,
  onAddTransaction,
}: CustomerKhataTabProps) {
  const [search, setSearch] = useState('')
  const [addOpen, setAddOpen] = useState(false)
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [txModal, setTxModal] = useState<{ customer: CustomerKhataEntry; type: 'udhaar' | 'payment' } | null>(null)

  const [newName, setNewName] = useState('')
  const [newPhone, setNewPhone] = useState('')
  const [initialUdhaar, setInitialUdhaar] = useState('')
  const [initialNote, setInitialNote] = useState('')

  const [txAmount, setTxAmount] = useState('')
  const [txNote, setTxNote] = useState('')

  const stats = useMemo(() => {
    let totalReceivable = 0
    let totalRecovered = 0
    let activeCount = 0
    for (const c of entries) {
      const bal = Math.max(0, c.totalUdhaar - c.paymentsReceived)
      totalReceivable += bal
      totalRecovered += c.paymentsReceived
      if (bal > 0) activeCount += 1
    }
    return { totalReceivable, totalRecovered, activeCount }
  }, [entries])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return [...entries]
      .sort((a, b) => (b.totalUdhaar - b.paymentsReceived) - (a.totalUdhaar - a.paymentsReceived))
      .filter((c) => {
        if (!q) return true
        return matchesSearchQuery([c.name, c.phone], q)
      })
  }, [entries, search])

  const handleAddCustomer = (e: React.FormEvent) => {
    e.preventDefault()
    if (!newName.trim()) return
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
    setInitialUdhaar('')
    setInitialNote('')
    setAddOpen(false)
  }

  const handleSaveTx = (e: React.FormEvent) => {
    e.preventDefault()
    if (!txModal) return
    const amt = Math.max(0, Math.round(sanitizeNumberInput(txAmount)))
    if (amt <= 0) return
    onAddTransaction(txModal.customer.id, txModal.type, amt, txNote.trim())
    setTxAmount('')
    setTxNote('')
    setTxModal(null)
  }

  const sendWhatsAppReminder = (c: CustomerKhataEntry) => {
    const bal = Math.max(0, c.totalUdhaar - c.paymentsReceived)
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

      {/* KPI Summary */}
      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3">
          <div className="text-[10px] font-bold uppercase text-amber-800">Customer se Lene Hain</div>
          <div className="tabular-nums mt-1 text-sm font-extrabold text-amber-950 sm:text-base">
            {formatRs(stats.totalReceivable)}
          </div>
        </div>
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-3">
          <div className="text-[10px] font-bold uppercase text-emerald-800">Recovered</div>
          <div className="tabular-nums mt-1 text-sm font-extrabold text-emerald-950 sm:text-base">
            {formatRs(stats.totalRecovered)}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-3">
          <div className="text-[10px] font-bold uppercase text-slate-500">Customers Due</div>
          <div className="tabular-nums mt-1 text-sm font-extrabold text-slate-900 sm:text-base">
            {stats.activeCount}
          </div>
        </div>
      </div>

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
            const balance = Math.max(0, c.totalUdhaar - c.paymentsReceived)
            const isOpen = expandedId === c.id
            return (
              <div
                key={c.id}
                className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs"
              >
                <div className="p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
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
                        Total Udhaar: <strong>{formatRs(c.totalUdhaar)}</strong> • Paid:{' '}
                        <strong className="text-emerald-700">{formatRs(c.paymentsReceived)}</strong>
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
                  </div>

                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setTxModal({ customer: c, type: 'udhaar' })}
                      className="flex h-9 items-center gap-1 rounded-xl border border-amber-300 bg-amber-50 px-3 text-xs font-bold text-amber-900"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add Udhaar
                    </button>
                    <button
                      type="button"
                      onClick={() => setTxModal({ customer: c, type: 'payment' })}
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
                          .map((tx) => (
                            <div
                              key={tx.id}
                              className="flex items-center justify-between rounded-xl bg-white px-3 py-2 text-xs ring-1 ring-slate-200/70"
                            >
                              <div>
                                <div className="font-bold text-slate-800">
                                  {tx.note || (tx.type === 'udhaar' ? 'Udhaar Added' : 'Payment Received')}
                                </div>
                                <div className="text-[10px] text-slate-400">
                                  {formatDateTime(tx.at).full}
                                </div>
                              </div>
                              <span
                                className={`tabular-nums font-extrabold ${
                                  tx.type === 'udhaar' ? 'text-amber-800' : 'text-emerald-700'
                                }`}
                              >
                                {tx.type === 'udhaar' ? '+' : '-'}
                                {formatRs(tx.amount)}
                              </span>
                            </div>
                          ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )
          })
        )}
      </div>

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
              <input
                type="text"
                required
                autoFocus
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Customer Name *"
                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-medium"
              />
              <input
                type="tel"
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
                placeholder="Phone Number (03xx...)"
                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm"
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
      {txModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4"
          onClick={() => setTxModal(null)}
        >
          <form
            onSubmit={handleSaveTx}
            className="w-full max-w-sm rounded-3xl bg-white p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-sm font-extrabold text-slate-900">
              {txModal.type === 'udhaar' ? 'Add Udhaar' : 'Receive Payment'} — {txModal.customer.name}
            </h3>
            <input
              type="number"
              inputMode="numeric"
              min="1"
              required
              autoFocus
              value={txAmount}
              onChange={(e) => setTxAmount(e.target.value)}
              placeholder="Amount (Rs.)"
              className="tabular-nums mt-3 h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-extrabold"
            />
            <input
              type="text"
              value={txNote}
              onChange={(e) => setTxNote(e.target.value)}
              placeholder="Optional note (e.g., Cash received / INV-012)"
              className="mt-2.5 h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs"
            />
            <div className="mt-4 flex gap-2">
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
                Save
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}

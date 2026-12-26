import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, Landmark, Plus, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  ACCOUNT_CHANNELS,
  ACCOUNT_CHANNEL_LABEL,
  getAccountBalances,
  getReceiptPaidInfo,
} from '../lib/financeHelpers'
import { formatRs, generateId, getPktDateKey, sanitizeNumberInput } from '../lib/format'
import type {
  AccountChannel,
  AccountEntry,
  AccountTxCategory,
  DarazEntry,
  MoneySource,
  Receipt,
} from '../types'

interface AccountsTabProps {
  receipts: Receipt[]
  entries: AccountEntry[]
  darazEntries: DarazEntry[]
  peopleOptions: string[]
  defaultPerson: string
  onAddAccountEntry: (entry: AccountEntry) => void
  onAddDarazEntry: (entry: DarazEntry) => void
}

const MANUAL_CATEGORIES: AccountTxCategory[] = [
  'Account Opening Balance',
  'Expense / Maal Payment',
  'Staff Payment',
  'Owner Home Withdrawal',
  'Account <-> Cash Drawer',
  'Account Transfer',
  'Other',
]

export function AccountsTab({
  receipts,
  entries,
  darazEntries,
  peopleOptions,
  defaultPerson,
  onAddAccountEntry,
  onAddDarazEntry,
}: AccountsTabProps) {
  const todayKey = getPktDateKey(Date.now())
  const [channelFilter, setChannelFilter] = useState<'all' | AccountChannel>('all')
  const [modalOpen, setModalOpen] = useState(false)

  const [direction, setDirection] = useState<'in' | 'out'>('out')
  const [channel, setChannel] = useState<AccountChannel>('bank')
  const [toChannel, setToChannel] = useState<AccountChannel>('jazzcash')
  const [linkedDrawer, setLinkedDrawer] = useState<'upar_galla' | 'neeche_daraz'>('upar_galla')
  const [category, setCategory] = useState<AccountTxCategory>('Expense / Maal Payment')
  const [amount, setAmount] = useState('')
  const [trxId, setTrxId] = useState('')
  const [dateKey, setDateKey] = useState(todayKey)
  const [handledBy, setHandledBy] = useState(defaultPerson || 'Owner')
  const [note, setNote] = useState('')

  const balances = useMemo(() => getAccountBalances(receipts, entries), [receipts, entries])

  // Combined ledger (auto bill/split digital payments + manual account entries)
  const combinedFeed = useMemo(() => {
    const items: {
      id: string
      dateKey: string
      channel: AccountChannel
      direction: 'in' | 'out'
      title: string
      subtitle: string
      amount: number
      at: number
    }[] = []

    for (const r of receipts) {
      if (r.deletedAt || r.status === 'Rejected' || r.status === 'Pending Approval') continue
      const { breakdown } = getReceiptPaidInfo(r)
      for (const p of breakdown) {
        if (p.source === 'cash') continue
        items.push({
          id: `rcp_${r.id}_${p.id}`,
          dateKey: getPktDateKey(p.at),
          channel: p.source,
          direction: 'in',
          title: `${r.invoiceNumber} — ${r.customerName || 'Walk-in'}`,
          subtitle: `${p.note || 'Bill Payment'}${p.trxId ? ` • Trx: ${p.trxId}` : ''} • ${r.salesman}`,
          amount: p.amount,
          at: p.at,
        })
      }
    }

    for (const e of entries) {
      items.push({
        id: e.id,
        dateKey: e.dateKey,
        channel: e.channel,
        direction: e.direction,
        title: e.category,
        subtitle: `${e.handledBy}${e.trxId ? ` • Trx: ${e.trxId}` : ''}${e.note ? ` • ${e.note}` : ''}`,
        amount: e.amount,
        at: e.createdAt,
      })
    }

    return items
      .filter((i) => channelFilter === 'all' || i.channel === channelFilter)
      .sort((a, b) => b.at - a.at)
  }, [receipts, entries, channelFilter])

  // Per-owner Home / Personal Withdrawal summary (combining Neeche Daraz + Accounts!)
  const homeByOwner = useMemo(() => {
    const map = new Map<string, number>()
    for (const e of entries) {
      if (e.direction === 'out' && e.category === 'Owner Home Withdrawal') {
        const who = e.ownerTag || e.handledBy || 'Owner'
        map.set(who, (map.get(who) || 0) + e.amount)
      }
    }
    for (const d of darazEntries) {
      if (d.direction === 'out' && d.category === 'Home / Personal Withdrawal') {
        const who = d.ownerTag || d.handledBy || 'Owner'
        map.set(who, (map.get(who) || 0) + d.amount)
      }
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1])
  }, [entries, darazEntries])

  const allPeople = useMemo(
    () => Array.from(new Set(['Owner', defaultPerson, ...peopleOptions].filter(Boolean))),
    [defaultPerson, peopleOptions],
  )

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const numAmt = Math.max(0, Math.round(sanitizeNumberInput(amount)))
    if (numAmt <= 0) return
    const now = Date.now()
    const dKey = dateKey || todayKey

    if (category === 'Account Transfer') {
      if (channel === toChannel) return
      onAddAccountEntry({
        id: generateId('acc'),
        dateKey: dKey,
        channel,
        direction: 'out',
        category: 'Account Transfer',
        amount: numAmt,
        trxId: trxId.trim() || undefined,
        handledBy,
        note: `Transfer → ${ACCOUNT_CHANNEL_LABEL[toChannel]}${note.trim() ? ` • ${note.trim()}` : ''}`,
        createdAt: now,
      })
      onAddAccountEntry({
        id: generateId('acc'),
        dateKey: dKey,
        channel: toChannel,
        direction: 'in',
        category: 'Account Transfer',
        amount: numAmt,
        trxId: trxId.trim() || undefined,
        handledBy,
        note: `Transfer ← ${ACCOUNT_CHANNEL_LABEL[channel]}${note.trim() ? ` • ${note.trim()}` : ''}`,
        createdAt: now + 1,
      })
    } else {
      const linkedSource: MoneySource | undefined =
        category === 'Account <-> Cash Drawer' ? linkedDrawer : undefined
      onAddAccountEntry({
        id: generateId('acc'),
        dateKey: dKey,
        channel,
        direction,
        category,
        amount: numAmt,
        trxId: trxId.trim() || undefined,
        handledBy,
        ownerTag: category === 'Owner Home Withdrawal' ? handledBy : undefined,
        note: note.trim() || undefined,
        linkedSource,
        createdAt: now,
      })
      // Keep Neeche Daraz synced automatically if Cash <-> Account links to Neeche Daraz
      if (category === 'Account <-> Cash Drawer' && linkedDrawer === 'neeche_daraz') {
        onAddDarazEntry({
          id: generateId('drz'),
          dateKey: dKey,
          direction: direction === 'out' ? 'in' : 'out',
          category: 'Account Cash-In / Cash-Out',
          amount: numAmt,
          handledBy,
          note: `${direction === 'out' ? 'From' : 'To'} ${ACCOUNT_CHANNEL_LABEL[channel]}${trxId.trim() ? ` (${trxId.trim()})` : ''}`,
          createdAt: now,
        })
      }
    }

    setAmount('')
    setTrxId('')
    setNote('')
    setModalOpen(false)
  }

  return (
    <div className="mx-auto w-full max-w-4xl space-y-4 px-4 pt-3 pb-24 lg:px-6 lg:py-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-extrabold tracking-tight text-slate-900">
            Accounts Ledger (Owner Only)
          </h2>
          <p className="text-xs text-slate-500">
            Bank • JazzCash • EasyPaisa live balances, Trx IDs, transfers &amp; drawer links
          </p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="flex h-10 items-center gap-1.5 rounded-2xl bg-[#146356] px-4 text-xs font-extrabold text-white shadow-sm"
        >
          <Plus className="h-4 w-4" />
          New Entry
        </button>
      </div>

      {/* Live Balances */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-2xl border border-[#146356]/30 bg-[#146356] p-3.5 text-white">
          <div className="flex items-center gap-1 text-[10px] font-bold uppercase text-emerald-100">
            <Landmark className="h-3.5 w-3.5" />
            Combined Total
          </div>
          <div className="tabular-nums mt-1 text-lg font-extrabold">{formatRs(balances.total)}</div>
        </div>
        {ACCOUNT_CHANNELS.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setChannelFilter(channelFilter === c.id ? 'all' : c.id)}
            className={`rounded-2xl border p-3.5 text-left transition ${
              channelFilter === c.id
                ? 'border-slate-900 bg-slate-900 text-white'
                : 'border-slate-200 bg-white text-slate-900'
            }`}
          >
            <div className="text-[10px] font-bold uppercase opacity-75">{c.label}</div>
            <div className="tabular-nums mt-1 text-lg font-extrabold">{formatRs(balances[c.id])}</div>
          </button>
        ))}
      </div>

      {/* Per-Owner Home Withdrawal Summary */}
      {homeByOwner.length > 0 && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3">
          <div className="text-[10.5px] font-extrabold uppercase text-amber-900">
            Home / Personal Withdrawals (Accounts + Neeche Daraz)
          </div>
          <div className="mt-1.5 flex flex-wrap gap-2">
            {homeByOwner.map(([who, amt]) => (
              <div key={who} className="rounded-xl bg-white px-3 py-1.5 text-xs font-bold text-amber-950 shadow-2xs">
                {who}: <span className="tabular-nums font-extrabold text-rose-700">{formatRs(amt)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Feed */}
      <div className="space-y-2">
        {combinedFeed.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center text-xs text-slate-500">
            No account transactions yet.
          </div>
        ) : (
          combinedFeed.slice(0, 120).map((item) => (
            <div
              key={item.id}
              className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                    item.direction === 'in'
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-rose-100 text-rose-700'
                  }`}
                >
                  {item.direction === 'in' ? (
                    <ArrowDownLeft className="h-4 w-4" />
                  ) : (
                    <ArrowUpRight className="h-4 w-4" />
                  )}
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="truncate text-xs font-extrabold text-slate-900">
                      {item.title}
                    </span>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[9.5px] font-bold text-slate-700">
                      {ACCOUNT_CHANNEL_LABEL[item.channel]}
                    </span>
                  </div>
                  <div className="truncate text-[10.5px] text-slate-500">
                    {item.dateKey} • {item.subtitle}
                  </div>
                </div>
              </div>
              <div
                className={`tabular-nums shrink-0 text-sm font-extrabold ${
                  item.direction === 'in' ? 'text-emerald-700' : 'text-rose-700'
                }`}
              >
                {item.direction === 'in' ? '+' : '-'}
                {formatRs(item.amount)}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Add Manual Account Entry Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/55 sm:items-center sm:p-4"
          onClick={() => setModalOpen(false)}
        >
          <form
            onSubmit={handleSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md space-y-3 rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-slate-900">Add Account Entry</h3>
              <button type="button" onClick={() => setModalOpen(false)} className="text-slate-400">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600">Category</label>
              <select
                value={category}
                onChange={(e) => {
                  const next = e.target.value as AccountTxCategory
                  setCategory(next)
                  if (next === 'Account Opening Balance') setDirection('in')
                  if (next === 'Owner Home Withdrawal' || next === 'Expense / Maal Payment' || next === 'Staff Payment') {
                    setDirection('out')
                  }
                }}
                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-bold"
              >
                {MANUAL_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            {category === 'Account Transfer' ? (
              <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-600">From</label>
                  <select
                    value={channel}
                    onChange={(e) => setChannel(e.target.value as AccountChannel)}
                    className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-2 text-xs font-bold"
                  >
                    {ACCOUNT_CHANNELS.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
                <ArrowLeftRight className="mb-2.5 h-4 w-4 text-[#146356]" />
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-600">To</label>
                  <select
                    value={toChannel}
                    onChange={(e) => setToChannel(e.target.value as AccountChannel)}
                    className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-2 text-xs font-bold"
                  >
                    {ACCOUNT_CHANNELS.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-600">Channel</label>
                  <select
                    value={channel}
                    onChange={(e) => setChannel(e.target.value as AccountChannel)}
                    className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-bold"
                  >
                    {ACCOUNT_CHANNELS.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-600">Direction</label>
                  <div className="grid grid-cols-2 gap-1">
                    {(['in', 'out'] as const).map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setDirection(d)}
                        className={`h-10 rounded-xl text-xs font-extrabold ${
                          direction === d
                            ? d === 'in'
                              ? 'bg-emerald-600 text-white'
                              : 'bg-rose-600 text-white'
                            : 'border border-slate-200 bg-slate-50 text-slate-600'
                        }`}
                      >
                        {d === 'in' ? 'IN' : 'OUT'}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {category === 'Account <-> Cash Drawer' && (
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">
                  Linked Cash Drawer ({direction === 'out' ? 'Cash goes INTO' : 'Cash comes FROM'})
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { id: 'upar_galla', label: 'Upar Galla' },
                      { id: 'neeche_daraz', label: 'Neeche Daraz' },
                    ] as const
                  ).map((dr) => (
                    <button
                      key={dr.id}
                      type="button"
                      onClick={() => setLinkedDrawer(dr.id)}
                      className={`h-9 rounded-xl text-xs font-bold ${
                        linkedDrawer === dr.id
                          ? 'bg-slate-900 text-white'
                          : 'border border-slate-200 bg-slate-50 text-slate-700'
                      }`}
                    >
                      {dr.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">Amount (Rs.) *</label>
                <input
                  type="number"
                  required
                  min="1"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm font-extrabold"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">Date</label>
                <input
                  type="date"
                  value={dateKey}
                  onChange={(e) => setDateKey(e.target.value)}
                  className="h-11 w-full rounded-xl border border-slate-200 px-2.5 text-xs font-bold"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">Trx ID / Ref</label>
                <input
                  value={trxId}
                  onChange={(e) => setTrxId(e.target.value)}
                  placeholder="Optional"
                  className="h-10 w-full rounded-xl border border-slate-200 px-3 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">Handled / Taken By</label>
                <select
                  value={handledBy}
                  onChange={(e) => setHandledBy(e.target.value)}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-bold"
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
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Note / detail (optional)"
              className="h-10 w-full rounded-xl border border-slate-200 px-3 text-xs"
            />
            <button
              type="submit"
              className="h-11 w-full rounded-2xl bg-[#146356] text-sm font-extrabold text-white"
            >
              Save Account Entry
            </button>
          </form>
        </div>
      )}
    </div>
  )
}

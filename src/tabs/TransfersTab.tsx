import { ArrowLeftRight, ArrowRight, History, MapPin, Package } from 'lucide-react'
import { useMemo, useState } from 'react'
import { formatDateTime, generateId, sanitizeNumberInput } from '../lib/format'
import {
  STOCK_LOCATIONS,
  type CatalogItem,
  type StockLocationId,
  type StockTransfer,
} from '../types'

interface TransfersTabProps {
  catalog: CatalogItem[]
  transfers: StockTransfer[]
  actorName: string
  onExecuteTransfer: (transfer: StockTransfer) => void
}

const LOC_LABEL: Record<StockLocationId, string> = {
  main: 'Main Shop',
  godown: 'Godown',
  branch2: 'Second Branch',
}

export function TransfersTab({
  catalog,
  transfers,
  actorName,
  onExecuteTransfer,
}: TransfersTabProps) {
  const activeCatalog = useMemo(() => catalog.filter((i) => !i.deletedAt), [catalog])
  const [from, setFrom] = useState<StockLocationId>('godown')
  const [to, setTo] = useState<StockLocationId>('main')
  const [selectedItemId, setSelectedItemId] = useState('')
  const [qty, setQty] = useState('1')
  const [note, setNote] = useState('')
  const [view, setView] = useState<'transfer' | 'stock' | 'history'>('transfer')
  const [stockFilterLoc, setStockFilterLoc] = useState<StockLocationId | 'all'>('all')

  const selectedItem = useMemo(
    () => activeCatalog.find((i) => i.id === selectedItemId) ?? null,
    [activeCatalog, selectedItemId],
  )

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedItem || from === to) return
    const numQty = Math.max(1, Math.round(sanitizeNumberInput(qty)) || 1)
    onExecuteTransfer({
      id: generateId('trf'),
      itemId: selectedItem.id,
      itemName: selectedItem.name,
      from,
      to,
      qty: numQty,
      note: note.trim() || undefined,
      actorName: actorName || 'Owner',
      createdAt: Date.now(),
    })
    setQty('1')
    setNote('')
  }

  return (
    <div className="mx-auto w-full max-w-4xl space-y-4 px-4 pt-3 pb-24 lg:px-6 lg:py-5">
      <div>
        <h2 className="text-lg font-extrabold tracking-tight text-slate-900">
          Multi-Location Stock Transfer
        </h2>
        <p className="text-xs text-slate-500">
          Main Shop • Godown • Second Branch (Qty-only transfer, zero impact on daily sales/cash)
        </p>
      </div>

      {/* Mode Pills */}
      <div className="grid grid-cols-3 gap-2">
        {(
          [
            { id: 'transfer', label: 'New Transfer', icon: ArrowLeftRight },
            { id: 'stock', label: 'Location Stock', icon: MapPin },
            { id: 'history', label: `History (${transfers.length})`, icon: History },
          ] as const
        ).map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setView(id)}
            className={`flex h-10 items-center justify-center gap-1.5 rounded-2xl text-xs font-bold transition ${
              view === id
                ? 'bg-[#146356] text-white'
                : 'border border-slate-200 bg-white text-slate-600'
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            {label}
          </button>
        ))}
      </div>

      {view === 'transfer' && (
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-2xs"
        >
          <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-2">
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600">From Location</label>
              <select
                value={from}
                onChange={(e) => setFrom(e.target.value as StockLocationId)}
                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-bold text-slate-900"
              >
                {STOCK_LOCATIONS.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex h-11 items-center justify-center text-[#146356]">
              <ArrowRight className="h-5 w-5" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600">To Location</label>
              <select
                value={to}
                onChange={(e) => setTo(e.target.value as StockLocationId)}
                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-bold text-slate-900"
              >
                {STOCK_LOCATIONS.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {from === to && (
            <div className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700">
              From aur To alag alag locations select karein.
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-600">Select Item *</label>
            <select
              required
              value={selectedItemId}
              onChange={(e) => setSelectedItemId(e.target.value)}
              className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-semibold text-slate-900"
            >
              <option value="">Choose product…</option>
              {activeCatalog.map((item) => {
                const st = item.stockByLocation || { main: 0, godown: 0, branch2: 0 }
                return (
                  <option key={item.id} value={item.id}>
                    {item.name} ({item.barcode || item.sku}) — [M:{st.main} G:{st.godown} B2:{st.branch2}]
                  </option>
                )
              })}
            </select>
          </div>

          {selectedItem && (
            <div className="grid grid-cols-3 gap-2 rounded-2xl bg-[#F6F4EE] p-3 text-center text-xs">
              {STOCK_LOCATIONS.map((l) => (
                <div key={l.id}>
                  <div className="text-[10px] font-bold uppercase text-slate-500">{l.label}</div>
                  <div className="tabular-nums text-base font-extrabold text-[#146356]">
                    {selectedItem.stockByLocation?.[l.id] ?? 0}
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="grid grid-cols-[120px_1fr] gap-3">
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-600">Qty *</label>
              <input
                type="number"
                inputMode="numeric"
                min="1"
                required
                value={qty}
                onChange={(e) => setQty(e.target.value)}
                className="tabular-nums h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-bold"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Note (optional)</label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g., Shifted via loader"
                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={!selectedItem || from === to}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[#146356] text-sm font-extrabold text-white transition hover:bg-[#0F4E44] disabled:opacity-40"
          >
            <ArrowLeftRight className="h-4 w-4" />
            Transfer Stock ({LOC_LABEL[from]} → {LOC_LABEL[to]})
          </button>
        </form>
      )}

      {view === 'stock' && (
        <div className="space-y-3">
          <div className="flex gap-1.5 overflow-x-auto">
            {[{ id: 'all', label: 'All Locations' }, ...STOCK_LOCATIONS].map((loc) => (
              <button
                key={loc.id}
                type="button"
                onClick={() => setStockFilterLoc(loc.id as StockLocationId | 'all')}
                className={`h-8 shrink-0 rounded-full px-3.5 text-xs font-bold ${
                  stockFilterLoc === loc.id
                    ? 'bg-slate-900 text-white'
                    : 'border border-slate-200 bg-white text-slate-600'
                }`}
              >
                {loc.label}
              </button>
            ))}
          </div>

          <div className="space-y-2">
            {activeCatalog.map((item) => {
              const st = item.stockByLocation || { main: 0, godown: 0, branch2: 0 }
              const total = (st.main || 0) + (st.godown || 0) + (st.branch2 || 0)
              return (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-bold text-slate-900">{item.name}</div>
                    <div className="font-mono text-[10.5px] text-slate-500">
                      {item.barcode || item.sku}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5 text-[11px] font-bold">
                    {(stockFilterLoc === 'all' || stockFilterLoc === 'main') && (
                      <span className="rounded-lg bg-emerald-50 px-2 py-1 text-emerald-800">
                        M: {st.main}
                      </span>
                    )}
                    {(stockFilterLoc === 'all' || stockFilterLoc === 'godown') && (
                      <span className="rounded-lg bg-sky-50 px-2 py-1 text-sky-800">
                        G: {st.godown}
                      </span>
                    )}
                    {(stockFilterLoc === 'all' || stockFilterLoc === 'branch2') && (
                      <span className="rounded-lg bg-amber-50 px-2 py-1 text-amber-800">
                        B2: {st.branch2}
                      </span>
                    )}
                    {stockFilterLoc === 'all' && (
                      <span className="rounded-lg bg-slate-900 px-2 py-1 text-white">
                        Σ {total}
                      </span>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {view === 'history' && (
        <div className="space-y-2">
          {transfers.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center text-xs text-slate-500">
              <Package className="mx-auto mb-2 h-7 w-7 text-slate-300" />
              No stock transfers yet.
            </div>
          ) : (
            transfers.map((t) => {
              const dt = formatDateTime(t.createdAt)
              return (
                <div
                  key={t.id}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-bold text-slate-900">{t.itemName}</div>
                    <div className="mt-0.5 text-[11px] font-semibold text-[#146356]">
                      {LOC_LABEL[t.from]} → {LOC_LABEL[t.to]}
                    </div>
                    <div className="mt-0.5 text-[10.5px] text-slate-400">
                      {dt.full} • {t.actorName} {t.note ? `• ${t.note}` : ''}
                    </div>
                  </div>
                  <span className="tabular-nums shrink-0 rounded-xl bg-[#E2EFEA] px-3 py-1.5 text-sm font-extrabold text-[#146356]">
                    {t.qty} pcs
                  </span>
                </div>
              )
            })
          )}
        </div>
      )}
    </div>
  )
}

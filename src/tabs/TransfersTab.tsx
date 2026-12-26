import { ArrowLeftRight, ArrowRight, History, MapPin, Package, RotateCcw, Truck } from 'lucide-react'
import { useMemo, useState } from 'react'
import { formatDateTime, generateId, sanitizeNumberInput } from '../lib/format'
import {
  LIVE_STOCK_LOCATIONS,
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
  branch2: 'Second Branch (Dispatch)',
}

export function TransfersTab({
  catalog,
  transfers,
  actorName,
  onExecuteTransfer,
}: TransfersTabProps) {
  const activeCatalog = useMemo(() => catalog.filter((i) => !i.deletedAt), [catalog])
  const [mode, setMode] = useState<'transfer' | 'return_b2'>('transfer')
  const [from, setFrom] = useState<StockLocationId>('godown')
  const [to, setTo] = useState<StockLocationId>('main')
  const [returnTo, setReturnTo] = useState<'main' | 'godown'>('main')
  const [selectedItemId, setSelectedItemId] = useState('')
  const [qty, setQty] = useState('1')
  const [note, setNote] = useState('')
  const [view, setView] = useState<'transfer' | 'stock' | 'history'>('transfer')
  const [stockFilterLoc, setStockFilterLoc] = useState<'all' | 'main' | 'godown'>('all')

  const selectedItem = useMemo(
    () => activeCatalog.find((i) => i.id === selectedItemId) ?? null,
    [activeCatalog, selectedItemId],
  )

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedItem) return
    const numQty = Math.max(1, Math.round(sanitizeNumberInput(qty)) || 1)
    if (mode === 'return_b2') {
      onExecuteTransfer({
        id: generateId('trf'),
        itemId: selectedItem.id,
        itemName: selectedItem.name,
        from: 'branch2',
        to: returnTo,
        qty: numQty,
        kind: 'return_branch2',
        note: note.trim() || 'Returned from Second Branch',
        actorName: actorName || 'Owner',
        createdAt: Date.now(),
      })
    } else {
      if (from === to) return
      onExecuteTransfer({
        id: generateId('trf'),
        itemId: selectedItem.id,
        itemName: selectedItem.name,
        from,
        to,
        qty: numQty,
        kind: to === 'branch2' ? 'dispatch_branch2' : 'transfer',
        note: note.trim() || undefined,
        actorName: actorName || 'Owner',
        createdAt: Date.now(),
      })
    }
    setQty('1')
    setNote('')
  }

  return (
    <div className="mx-auto w-full max-w-4xl space-y-4 px-4 pt-3 pb-24 lg:px-6 lg:py-5">
      <div>
        <h2 className="text-lg font-extrabold tracking-tight text-slate-900">
          Stock Transfer &amp; Branch Dispatch
        </h2>
        <p className="text-xs text-slate-500">
          Live Stock = Main Shop (M) + Godown (G) only • Second Branch = Dispatch / Return History only
        </p>
      </div>

      {/* Mode Pills */}
      <div className="grid grid-cols-3 gap-2">
        {(
          [
            { id: 'transfer', label: 'Transfer / Dispatch', icon: ArrowLeftRight },
            { id: 'stock', label: 'Live Stock (M+G)', icon: MapPin },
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
          {/* Toggle between Transfer/Dispatch vs Return from Second Branch */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setMode('transfer')}
              className={`flex h-10 items-center justify-center gap-1.5 rounded-xl text-xs font-extrabold ${
                mode === 'transfer'
                  ? 'bg-slate-900 text-white'
                  : 'border border-slate-200 bg-slate-50 text-slate-600'
              }`}
            >
              <Truck className="h-3.5 w-3.5" />
              Transfer / Send to Branch 2
            </button>
            <button
              type="button"
              onClick={() => setMode('return_b2')}
              className={`flex h-10 items-center justify-center gap-1.5 rounded-xl text-xs font-extrabold ${
                mode === 'return_b2'
                  ? 'bg-amber-600 text-white'
                  : 'border border-slate-200 bg-slate-50 text-slate-600'
              }`}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Return from Second Branch
            </button>
          </div>

          {mode === 'transfer' ? (
            <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-2">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-600">From Location</label>
                <select
                  value={from}
                  onChange={(e) => setFrom(e.target.value as StockLocationId)}
                  className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-bold text-slate-900"
                >
                  {LIVE_STOCK_LOCATIONS.map((l) => (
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
                      {l.id === 'branch2' ? 'Second Branch (Dispatch Only)' : l.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3">
              <label className="mb-1.5 block text-xs font-bold text-amber-950">
                Return items from Second Branch into:
              </label>
              <div className="grid grid-cols-2 gap-2">
                {LIVE_STOCK_LOCATIONS.map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => setReturnTo(l.id)}
                    className={`h-10 rounded-xl text-xs font-extrabold ${
                      returnTo === l.id
                        ? 'bg-amber-600 text-white'
                        : 'border border-amber-200 bg-white text-amber-900'
                    }`}
                  >
                    {l.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {mode === 'transfer' && from === to && (
            <div className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700">
              From aur To alag alag locations select karein.
            </div>
          )}

          {mode === 'transfer' && to === 'branch2' && (
            <div className="rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-xs font-semibold text-sky-900">
              Second Branch live stock total mein count nahi hoga — sirf {LOC_LABEL[from]} se deduct karke Dispatch History mein log hoga.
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
                const m = item.stockByLocation?.main ?? 0
                const g = item.stockByLocation?.godown ?? 0
                return (
                  <option key={item.id} value={item.id}>
                    {item.name} ({item.barcode || item.sku}) — [M:{m} | G:{g}]
                  </option>
                )
              })}
            </select>
          </div>

          {selectedItem && (
            <div className="grid grid-cols-3 gap-2 rounded-2xl bg-[#F6F4EE] p-3 text-center text-xs">
              <div>
                <div className="text-[10px] font-bold uppercase text-slate-500">Main Shop (M)</div>
                <div className="tabular-nums text-base font-extrabold text-emerald-700">
                  {selectedItem.stockByLocation?.main ?? 0}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase text-slate-500">Godown (G)</div>
                <div className="tabular-nums text-base font-extrabold text-sky-700">
                  {selectedItem.stockByLocation?.godown ?? 0}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase text-slate-500">Live Total</div>
                <div className="tabular-nums text-base font-extrabold text-[#146356]">
                  {(selectedItem.stockByLocation?.main ?? 0) + (selectedItem.stockByLocation?.godown ?? 0)}
                </div>
              </div>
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
                placeholder={mode === 'return_b2' ? 'e.g., Unsold stock returned' : 'e.g., Sent via loader'}
                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={!selectedItem || (mode === 'transfer' && from === to)}
            className={`flex h-12 w-full items-center justify-center gap-2 rounded-2xl text-sm font-extrabold text-white transition disabled:opacity-40 ${
              mode === 'return_b2'
                ? 'bg-amber-600 hover:bg-amber-700'
                : 'bg-[#146356] hover:bg-[#0F4E44]'
            }`}
          >
            {mode === 'return_b2' ? (
              <>
                <RotateCcw className="h-4 w-4" />
                Return to {LOC_LABEL[returnTo]}
              </>
            ) : (
              <>
                <ArrowLeftRight className="h-4 w-4" />
                {to === 'branch2'
                  ? `Dispatch to Second Branch (from ${LOC_LABEL[from]})`
                  : `Transfer Stock (${LOC_LABEL[from]} → ${LOC_LABEL[to]})`}
              </>
            )}
          </button>
        </form>
      )}

      {view === 'stock' && (
        <div className="space-y-3">
          <div className="flex gap-1.5 overflow-x-auto">
            {[{ id: 'all', label: 'All Live (M+G)' }, ...LIVE_STOCK_LOCATIONS].map((loc) => (
              <button
                key={loc.id}
                type="button"
                onClick={() => setStockFilterLoc(loc.id as 'all' | 'main' | 'godown')}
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
              const m = item.stockByLocation?.main ?? 0
              const g = item.stockByLocation?.godown ?? 0
              const total = m + g
              const threshold = item.lowStockThreshold ?? 3
              const godownAlert = m <= threshold && g > 0
              return (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white p-3.5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-bold text-slate-900">{item.name}</div>
                    <div className="font-mono text-[10.5px] text-slate-500">
                      {item.barcode || item.sku}
                    </div>
                    {godownAlert && (
                      <div className="mt-1 inline-block rounded-lg bg-amber-50 px-2 py-0.5 text-[10.5px] font-bold text-amber-800">
                        Main Shop mein kam/0 hai, Godown mein {g} pare hain — mangwa lein.
                      </div>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5 text-[11px] font-bold">
                    {(stockFilterLoc === 'all' || stockFilterLoc === 'main') && (
                      <span className="rounded-lg bg-emerald-50 px-2 py-1 text-emerald-800">
                        M: {m}
                      </span>
                    )}
                    {(stockFilterLoc === 'all' || stockFilterLoc === 'godown') && (
                      <span className="rounded-lg bg-sky-50 px-2 py-1 text-sky-800">
                        G: {g}
                      </span>
                    )}
                    <span className="rounded-lg bg-slate-100 px-2 py-1 text-slate-800">
                      Σ {total}
                    </span>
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
              <Package className="mx-auto mb-2 h-8 w-8 text-slate-300" />
              No stock transfers or Second Branch dispatches recorded yet.
            </div>
          ) : (
            transfers.map((tr) => {
              const dt = formatDateTime(tr.createdAt)
              const isDispatch = tr.to === 'branch2' || tr.kind === 'dispatch_branch2'
              const isReturn = tr.from === 'branch2' || tr.kind === 'return_branch2'
              return (
                <div
                  key={tr.id}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="truncate text-sm font-bold text-slate-900">{tr.itemName}</span>
                      {isDispatch && (
                        <span className="rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-bold text-sky-800">
                          B2 Dispatch
                        </span>
                      )}
                      {isReturn && (
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                          B2 Return
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 text-xs font-semibold text-[#146356]">
                      {LOC_LABEL[tr.from]} → {LOC_LABEL[tr.to]}
                    </div>
                    <div className="mt-0.5 text-[10.5px] text-slate-500">
                      {dt.full} • By {tr.actorName}
                      {tr.note ? ` • ${tr.note}` : ''}
                    </div>
                  </div>
                  <div className="tabular-nums shrink-0 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-extrabold text-white">
                    {tr.qty} pcs
                  </div>
                </div>
              )
            })
          )}
        </div>
      )}
    </div>
  )
}

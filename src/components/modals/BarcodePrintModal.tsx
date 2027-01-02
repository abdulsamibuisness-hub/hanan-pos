import { Download, Eye, EyeOff, Minus, Plus, Printer, Tag, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import {
  ZEBRA_LABEL_HEIGHT_MM,
  ZEBRA_LABEL_WIDTH_MM,
  buildZplLabels,
  downloadZplFile,
  getStickerPriceText,
  printBarcodeLabels,
  renderCode128Svg,
  sanitizeBarcodeText,
  type BarcodeLabelItem,
  type BarcodeLayoutMode,
} from '../../lib/zebraBarcode'

interface BarcodePrintModalProps {
  open: boolean
  title?: string
  grnNumber?: string
  items: BarcodeLabelItem[]
  shopShortName: string
  onClose: () => void
  onToast?: (msg: string, tone?: 'success' | 'info' | 'error') => void
}

export function BarcodePrintModal({
  open,
  title,
  grnNumber,
  items,
  shopShortName,
  onClose,
  onToast,
}: BarcodePrintModalProps) {
  const [rows, setRows] = useState<(BarcodeLabelItem & { enabled: boolean; hidePrice: boolean })[]>([])
  const [layoutMode, setLayoutMode] = useState<BarcodeLayoutMode>(() => {
    try {
      return localStorage.getItem('hanan_zebra_layout_mode') === 'single' ? 'single' : 'double'
    } catch {
      return 'double'
    }
  })
  const [gapMm, setGapMm] = useState<string>(() => {
    try {
      return localStorage.getItem('hanan_zebra_gap_mm') ?? '0'
    } catch {
      return '0'
    }
  })
  const [showShopName, setShowShopName] = useState(true)
  const [showProductName, setShowProductName] = useState(true)
  const [showPrice, setShowPrice] = useState(true)

  useEffect(() => {
    if (!open) return
    setRows(
      items.map((it) => ({
        ...it,
        qty: Math.max(0, Math.round(it.qty || 1)),
        enabled: (it.qty || 0) > 0,
        hidePrice: Boolean(it.hidePrice),
      })),
    )
  }, [open, items])

  const updateLayoutMode = (mode: BarcodeLayoutMode) => {
    setLayoutMode(mode)
    try {
      localStorage.setItem('hanan_zebra_layout_mode', mode)
    } catch {
      // ignore storage errors
    }
  }

  const updateGapMm = (val: string) => {
    const clean = val.replace(/[^\d.]/g, '')
    setGapMm(clean)
    try {
      localStorage.setItem('hanan_zebra_gap_mm', clean || '0')
    } catch {
      // ignore storage errors
    }
  }

  const selectedItems = useMemo(
    () => rows.filter((r) => r.enabled && r.qty > 0),
    [rows],
  )
  const totalLabels = useMemo(
    () => selectedItems.reduce((s, r) => s + r.qty, 0),
    [selectedItems],
  )
  const previewItem = selectedItems[0] || rows[0] || null
  const previewSvg = useMemo(
    () => (previewItem ? renderCode128Svg(sanitizeBarcodeText(previewItem.barcode), 44, 4) : ''),
    [previewItem],
  )
  const previewPriceText = previewItem ? getStickerPriceText(previewItem, showPrice) : ''

  if (!open) return null

  const displayShop = (shopShortName || 'Hanan Crockery Centre').trim()
  const numGap = Math.max(0, Math.min(6, Number(gapMm) || 0))
  const pageWidthMm =
    layoutMode === 'double' ? ZEBRA_LABEL_WIDTH_MM * 2 + numGap : ZEBRA_LABEL_WIDTH_MM
  const opts = {
    shopShortName: displayShop,
    layoutMode,
    showShopName,
    showProductName,
    showPrice,
    gapMm: numGap,
  }

  const handlePrint = () => {
    if (selectedItems.length === 0) {
      onToast?.('Kam az kam 1 sticker select karein.', 'error')
      return
    }
    const ok = printBarcodeLabels(selectedItems, opts)
    if (!ok) {
      onToast?.('Print popup block ho gaya — browser popups allow karein ya .ZPL download karein.', 'error')
      return
    }
    onToast?.(`${totalLabels} Zebra barcode labels (${layoutMode === 'double' ? 'Double 76×28mm' : 'Single 38×28mm'}) bhej diye!`, 'success')
  }

  const handleDownloadZpl = () => {
    if (selectedItems.length === 0) {
      onToast?.('Kam az kam 1 sticker select karein.', 'error')
      return
    }
    const zpl = buildZplLabels(selectedItems, opts)
    if (!zpl) return
    const fname = `${grnNumber || 'barcodes'}-${layoutMode}-${pageWidthMm}x${ZEBRA_LABEL_HEIGHT_MM}mm.zpl`
    downloadZplFile(zpl, fname)
    onToast?.(`Downloaded ${fname} (${totalLabels} labels)`, 'success')
  }

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-slate-950/60 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="animate-slide-up flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E2EFEA] text-[#146356]">
              <Tag className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-900">
                {title || 'Zebra Barcode Print'}
              </h2>
              <p className="text-xs font-medium text-slate-500">
                {grnNumber ? `${grnNumber} • ` : ''}
                {ZEBRA_LABEL_WIDTH_MM} × {ZEBRA_LABEL_HEIGHT_MM} mm Code 128 • Total {totalLabels} labels
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close barcode modal"
            className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {/* Single / Double Toggle (38×28mm default) */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Roll Layout (38 × 28 mm)
              </div>
              <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => updateLayoutMode('single')}
                  className={`h-10 rounded-xl text-xs font-extrabold transition ${
                    layoutMode === 'single'
                      ? 'bg-[#146356] text-white shadow-xs'
                      : 'text-slate-600 hover:bg-white'
                  }`}
                >
                  Single (1-Up)
                </button>
                <button
                  type="button"
                  onClick={() => updateLayoutMode('double')}
                  className={`h-10 rounded-xl text-xs font-extrabold transition ${
                    layoutMode === 'double'
                      ? 'bg-[#146356] text-white shadow-xs'
                      : 'text-slate-600 hover:bg-white'
                  }`}
                >
                  Double (2-Up)
                </button>
              </div>
              <div className="mt-1 flex items-center justify-between text-[10.5px] font-semibold text-slate-500">
                <span>Page size: {pageWidthMm} × {ZEBRA_LABEL_HEIGHT_MM} mm</span>
                {layoutMode === 'double' && (
                  <label className="flex items-center gap-1">
                    Gap (mm):
                    <input
                      type="text"
                      inputMode="decimal"
                      value={gapMm}
                      onChange={(e) => updateGapMm(e.target.value)}
                      className="w-10 rounded border border-slate-300 bg-white px-1 py-0.5 text-center text-[10.5px] font-bold"
                    />
                  </label>
                )}
              </div>
            </div>

            {/* Clean Field Toggles */}
            <div>
              <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Sticker par kya print ho
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { label: displayShop, checked: showShopName, set: setShowShopName },
                  { label: 'Product Name', checked: showProductName, set: setShowProductName },
                  { label: 'Price (Rs.)', checked: showPrice, set: setShowPrice },
                ].map((f) => (
                  <button
                    key={f.label}
                    type="button"
                    onClick={() => f.set((v) => !v)}
                    className={`h-9 max-w-full truncate rounded-xl border px-3 text-xs font-bold transition ${
                      f.checked
                        ? 'border-[#146356] bg-[#E2EFEA] text-[#0F4E44]'
                        : 'border-slate-200 bg-white text-slate-500'
                    }`}
                  >
                    {f.checked ? '✓ ' : ''}{f.label}
                  </button>
                ))}
              </div>
              <p className="mt-1 text-[10px] font-medium text-slate-500">
                Jin items ki price <strong>0 / khali</strong> hai un par price blank rahegi (Rs. 0 nahi likha jayega).
              </p>
            </div>
          </div>

          {/* Live Sticker Preview (Single or Double side-by-side) */}
          {previewItem && (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-3">
              <div className="mb-2 text-center text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Live Preview — {layoutMode === 'double' ? `Double (${pageWidthMm}×${ZEBRA_LABEL_HEIGHT_MM} mm)` : `Single (38×${ZEBRA_LABEL_HEIGHT_MM} mm)`}
              </div>
              <div className="flex items-center justify-center gap-2">
                {(layoutMode === 'double' ? [0, 1] : [0]).map((slot) => (
                  <div
                    key={slot}
                    className="flex h-[106px] w-[144px] flex-col items-center justify-center overflow-hidden rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-center shadow-xs"
                  >
                    {showShopName && (
                      <div className="w-full truncate text-[9px] font-black leading-tight text-slate-900">
                        {displayShop}
                      </div>
                    )}
                    <div
                      className="mt-1 h-[36px] w-[94%]"
                      dangerouslySetInnerHTML={{ __html: previewSvg }}
                    />
                    <div className="font-mono text-[8.5px] font-bold leading-tight text-slate-800">
                      {sanitizeBarcodeText(previewItem.barcode)}
                    </div>
                    {showProductName && (
                      <div className="mt-0.5 w-full truncate text-[9px] font-bold leading-tight text-slate-800">
                        {previewItem.name}
                      </div>
                    )}
                    {previewPriceText && (
                      <div className="text-[12px] font-black leading-tight text-slate-950">
                        {previewPriceText}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Items & Label Counts (+ per-item Hide Price eye button!) */}
          <div>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-slate-700">
                Items &amp; Sticker Qty ({rows.length})
              </span>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setRows((prev) => prev.map((r) => ({ ...r, enabled: true, qty: 1 })))}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:bg-slate-100"
                >
                  Sab = 1
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setRows(
                      items.map((it) => ({
                        ...it,
                        qty: Math.max(0, Math.round(it.qty || 1)),
                        enabled: (it.qty || 0) > 0,
                        hidePrice: Boolean(it.hidePrice),
                      })),
                    )
                  }
                  className="rounded-lg border border-[#B8D2C8] bg-[#E2EFEA] px-2.5 py-1 text-[11px] font-bold text-[#146356] hover:bg-[#cfe5dc]"
                >
                  GRN Qty Reset
                </button>
              </div>
            </div>
            <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200">
              {rows.map((r, idx) => {
                const hasPrice = Math.round(r.salePrice || 0) > 0
                const priceVisible = showPrice && !r.hidePrice && hasPrice
                return (
                  <div
                    key={`${r.id}_${idx}`}
                    className={`flex items-center justify-between gap-2 px-3 py-2.5 text-xs ${
                      r.enabled ? 'bg-white' : 'bg-slate-50 opacity-60'
                    }`}
                  >
                    <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5">
                      <input
                        type="checkbox"
                        checked={r.enabled}
                        onChange={(e) =>
                          setRows((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, enabled: e.target.checked } : x)),
                          )
                        }
                        className="h-4 w-4 shrink-0 accent-[#146356]"
                      />
                      <div className="min-w-0">
                        <div className="truncate font-bold text-slate-900">{r.name}</div>
                        <div className="font-mono text-[10.5px] text-slate-500">
                          {sanitizeBarcodeText(r.barcode)} •{' '}
                          {!hasPrice ? (
                            <span className="font-sans font-semibold text-slate-400">No price (blank)</span>
                          ) : priceVisible ? (
                            <span className="font-sans font-bold text-[#146356]">
                              Rs. {Math.round(r.salePrice).toLocaleString('en-US')}
                            </span>
                          ) : (
                            <span className="font-sans font-semibold text-amber-700">Price hidden</span>
                          )}
                        </div>
                      </div>
                    </label>
                    <div className="flex shrink-0 items-center gap-1.5">
                      {hasPrice && showPrice && (
                        <button
                          type="button"
                          onClick={() =>
                            setRows((prev) =>
                              prev.map((x, i) => (i === idx ? { ...x, hidePrice: !x.hidePrice } : x)),
                            )
                          }
                          title={r.hidePrice ? 'Price show karein' : 'Is item ki price hide karein'}
                          className={`flex h-8 w-8 items-center justify-center rounded-lg border transition ${
                            r.hidePrice
                              ? 'border-amber-300 bg-amber-50 text-amber-700'
                              : 'border-slate-200 bg-white text-slate-500 hover:bg-slate-100'
                          }`}
                        >
                          {r.hidePrice ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                        </button>
                      )}
                      <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-0.5">
                        <button
                          type="button"
                          onClick={() =>
                            setRows((prev) =>
                              prev.map((x, i) =>
                                i === idx ? { ...x, qty: Math.max(0, x.qty - 1), enabled: x.qty - 1 > 0 } : x,
                              ),
                            )
                          }
                          className="flex h-7 w-7 items-center justify-center rounded-lg bg-white text-slate-700 hover:bg-slate-200"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <input
                          type="number"
                          min="0"
                          max="500"
                          value={r.qty}
                          onChange={(e) => {
                            const v = Math.max(0, Math.min(500, Math.round(Number(e.target.value) || 0)))
                            setRows((prev) =>
                              prev.map((x, i) => (i === idx ? { ...x, qty: v, enabled: v > 0 } : x)),
                            )
                          }}
                          className="tabular-nums w-11 bg-transparent text-center text-xs font-extrabold text-slate-900 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setRows((prev) =>
                              prev.map((x, i) => (i === idx ? { ...x, qty: Math.min(500, x.qty + 1), enabled: true } : x)),
                            )
                          }
                          className="flex h-7 w-7 items-center justify-center rounded-lg bg-white text-slate-700 hover:bg-slate-200"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 bg-slate-50/70 p-4 pb-safe">
          <button
            type="button"
            onClick={handleDownloadZpl}
            disabled={totalLabels === 0}
            className="flex h-11 flex-1 items-center justify-center gap-1.5 rounded-2xl border border-[#146356] bg-white px-3 text-xs font-extrabold text-[#146356] transition hover:bg-[#E2EFEA] disabled:opacity-45"
          >
            <Download className="h-4 w-4" />
            Download .ZPL
          </button>
          <button
            type="button"
            onClick={handlePrint}
            disabled={totalLabels === 0}
            className="flex h-11 flex-[1.6] items-center justify-center gap-1.5 rounded-2xl bg-[#146356] px-4 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#0F4E44] active:scale-[0.98] disabled:opacity-45"
          >
            <Printer className="h-4 w-4" />
            Print {totalLabels} Labels ({layoutMode === 'double' ? 'Double' : 'Single'})
          </button>
        </div>
      </div>
    </div>
  )
}

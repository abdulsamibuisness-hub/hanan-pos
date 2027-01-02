import { Download, FileSpreadsheet, Upload, X } from 'lucide-react'
import { useRef, useState } from 'react'
import { generateId } from '../../lib/format'
import { exportCsvExcel } from '../../lib/modulesStore'
import type { CatalogItem, StockLocationId } from '../../types'

interface ParsedRow {
  barcode: string
  name: string
  openingStock: number
  price: number
  purchaseCost?: number
}

interface CsvImportModalProps {
  open: boolean
  isOwner?: boolean
  onClose: () => void
  onImportItems: (items: CatalogItem[], location: StockLocationId) => void
}

function parseCsvText(text: string): ParsedRow[] {
  const lines = text
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
  if (lines.length === 0) return []

  const splitLine = (line: string): string[] => {
    const out: string[] = []
    let cur = ''
    let inQuotes = false
    for (let i = 0; i < line.length; i++) {
      const ch = line[i]
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          cur += '"'
          i++
        } else {
          inQuotes = !inQuotes
        }
      } else if ((ch === ',' || ch === '\t') && !inQuotes) {
        out.push(cur.trim())
        cur = ''
      } else {
        cur += ch
      }
    }
    out.push(cur.trim())
    return out
  }

  const first = splitLine(lines[0]).map((h) => h.toLowerCase())
  const hasHeader =
    first.some((h) => h.includes('barcode')) || first.some((h) => h.includes('name'))
  const startIdx = hasHeader ? 1 : 0

  const rows: ParsedRow[] = []
  for (let i = startIdx; i < lines.length; i++) {
    const cols = splitLine(lines[i])
    const barcode = (cols[0] || '').trim()
    const name = (cols[1] || '').trim()
    const openingStock = Math.max(0, Math.round(Number(cols[2]) || 0))
    const price = Math.max(0, Math.round(Number(cols[3]) || 0))
    const purchaseCost =
      cols[4] !== undefined && cols[4].trim() !== ''
        ? Math.max(0, Math.round(Number(cols[4]) || 0))
        : undefined
    if (!barcode || !name) continue
    rows.push({ barcode, name, openingStock, price, purchaseCost })
  }
  return rows
}

export function CsvImportModal({ open, isOwner = false, onClose, onImportItems }: CsvImportModalProps) {
  const [rows, setRows] = useState<ParsedRow[]>([])
  const [pasteText, setPasteText] = useState('')
  const [location, setLocation] = useState<'main' | 'godown'>('main')
  const fileRef = useRef<HTMLInputElement>(null)

  if (!open) return null

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const text = await file.text()
    setRows(parseCsvText(text))
    e.target.value = ''
  }

  const handleDownloadSample = () => {
    exportCsvExcel(
      'hanan-opening-stock-template.csv',
      isOwner
        ? ['Barcode', 'Name', 'Opening Stock', 'Price', 'Purchase Cost']
        : ['Barcode', 'Name', 'Opening Stock', 'Price'],
      isOwner
        ? [
            ['8901001', 'Dinner Set 72 Pcs', 10, 18500, 14500],
            ['8901002', 'Steel Tea Set 21 Pcs', 15, 4200, 3100],
          ]
        : [
            ['8901001', 'Dinner Set 72 Pcs', 10, 18500],
            ['8901002', 'Steel Tea Set 21 Pcs', 15, 4200],
          ],
    )
  }

  const handleImport = () => {
    if (rows.length === 0) return
    const now = Date.now()
    const newItems: CatalogItem[] = rows.map((r, idx) => ({
      id: generateId('itm'),
      barcode: r.barcode,
      sku: r.barcode,
      name: r.name,
      category: 'General',
      price: r.price,
      purchaseCost: isOwner ? r.purchaseCost : undefined,
      stockByLocation: {
        main: location === 'main' ? r.openingStock : 0,
        godown: location === 'godown' ? r.openingStock : 0,
        branch2: 0,
      },
      lowStockThreshold: 3,
      createdAt: now,
      updatedAt: now + idx,
    }))
    onImportItems(newItems, location)
    setRows([])
    setPasteText('')
    onClose()
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/55 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="animate-slide-up flex max-h-[90vh] w-full max-w-lg flex-col rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-[#146356]">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">Excel / CSV Opening Stock</h2>
              <p className="text-xs text-slate-500">
                {isOwner
                  ? 'Columns: Barcode, Name, Opening Stock, Price, Purchase Cost (opt.)'
                  : 'Columns: Barcode, Name, Opening Stock, Price'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close CSV import"
            className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-3.5 overflow-y-auto p-5">
          <div className="grid grid-cols-2 gap-1.5">
            {(
              [
                { id: 'main', label: 'Plaza (P)' },
                { id: 'godown', label: 'Godown (G)' },
              ] as const
            ).map((loc) => (
              <button
                key={loc.id}
                type="button"
                onClick={() => setLocation(loc.id)}
                className={`h-9 rounded-xl text-xs font-bold ${
                  location === loc.id
                    ? 'bg-[#146356] text-white'
                    : 'border border-slate-200 bg-slate-50 text-slate-600'
                }`}
              >
                {loc.label}
              </button>
            ))}
          </div>

          <div className="flex gap-2">
            <input
              ref={fileRef}
              type="file"
              accept=".csv,.tsv,.txt"
              onChange={(e) => void handleFile(e)}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-slate-900 text-xs font-bold text-white"
            >
              <Upload className="h-4 w-4" />
              Upload CSV File
            </button>
            <button
              type="button"
              onClick={handleDownloadSample}
              className="flex h-11 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-700"
            >
              <Download className="h-4 w-4" />
              Template
            </button>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              Or paste rows directly from Excel:
            </label>
            <textarea
              rows={4}
              value={pasteText}
              onChange={(e) => {
                setPasteText(e.target.value)
                setRows(parseCsvText(e.target.value))
              }}
              placeholder="8901001, Dinner Set 72 Pcs, 10, 18500"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-xs focus:border-[#146356] focus:bg-white focus:outline-none"
            />
          </div>

          {rows.length > 0 && (
            <div className="max-h-44 overflow-auto rounded-2xl border border-slate-200">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-[10.5px] font-bold uppercase text-slate-500">
                  <tr>
                    <th className="px-2.5 py-2">Barcode</th>
                    <th className="px-2.5 py-2">Name</th>
                    <th className="px-2.5 py-2 text-right">Stock</th>
                    <th className="px-2.5 py-2 text-right">Price</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.slice(0, 50).map((r, i) => (
                    <tr key={i}>
                      <td className="px-2.5 py-1.5 font-mono">{r.barcode}</td>
                      <td className="px-2.5 py-1.5 font-semibold">{r.name}</td>
                      <td className="px-2.5 py-1.5 text-right">{r.openingStock}</td>
                      <td className="px-2.5 py-1.5 text-right">{r.price}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="flex gap-2 border-t border-slate-100 p-4 pb-safe">
          <button
            type="button"
            onClick={onClose}
            className="h-11 flex-1 rounded-2xl border border-slate-200 text-xs font-bold text-slate-700"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={rows.length === 0}
            onClick={handleImport}
            className="h-11 flex-[1.5] rounded-2xl bg-[#146356] text-xs font-extrabold text-white disabled:opacity-40"
          >
            Import {rows.length} Item{rows.length === 1 ? '' : 's'}
          </button>
        </div>
      </div>
    </div>
  )
}

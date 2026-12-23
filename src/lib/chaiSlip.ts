import type { PaperWidthMm, ShopSettings } from '../types'

export interface ChaiSlipRecord {
  id: string
  slipNumber: number
  dateKey: string
  cups: number
  note?: string
  createdAt: number
}

const STORAGE_KEY = 'hanan_pos_chai_slips_v1'
const ESC = 0x1b
const GS = 0x1d

export function getTodayDateKey(ts = Date.now()): string {
  const d = new Date(ts)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function loadAllChaiSlips(): ChaiSlipRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? (parsed as ChaiSlipRecord[]) : []
  } catch {
    return []
  }
}

export function saveAllChaiSlips(slips: ChaiSlipRecord[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(slips.slice(0, 500)))
  } catch {
    // Ignore storage quota errors
  }
}

function escHtml(str: string): string {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function formatTime(ts: number): string {
  return new Date(ts)
    .toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    })
    .toLowerCase()
}

function formatDate(ts: number): string {
  const d = new Date(ts)
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`
}

function concatBytes(chunks: Uint8Array[]): Uint8Array {
  const total = chunks.reduce((sum, c) => sum + c.length, 0)
  const out = new Uint8Array(total)
  let offset = 0
  for (const c of chunks) {
    out.set(c, offset)
    offset += c.length
  }
  return out
}

function getColsForPaper(widthMm: PaperWidthMm): number {
  if (widthMm === 58) return 32
  if (widthMm === 72) return 42
  return 48
}

/**
 * Compact raw ESC/POS fallback for Chai Slip (used if raster capture is unavailable).
 */
export function buildEscPosChaiSlip(slip: ChaiSlipRecord, settings: ShopSettings): Uint8Array {
  const enc = new TextEncoder()
  const cols = getColsForPaper(settings.paper.widthMm)
  const rule = '-'.repeat(cols) + '\n'
  const chunks: Uint8Array[] = []

  chunks.push(new Uint8Array([ESC, 0x40]))
  chunks.push(new Uint8Array([ESC, 0x61, 0x01]))
  chunks.push(new Uint8Array([ESC, 0x45, 0x01]))
  chunks.push(enc.encode(`${settings.shortName}\n`))
  chunks.push(new Uint8Array([ESC, 0x45, 0x00]))
  chunks.push(enc.encode(`CHAI SLIP #${slip.slipNumber}\n`))
  chunks.push(enc.encode(rule))
  chunks.push(new Uint8Array([ESC, 0x45, 0x01, GS, 0x21, 0x11]))
  chunks.push(enc.encode(`${slip.cups} CUP${slip.cups > 1 ? 'S' : ''} CHAI\n`))
  chunks.push(new Uint8Array([GS, 0x21, 0x00, ESC, 0x45, 0x00]))
  if (slip.note?.trim()) {
    chunks.push(enc.encode(`${slip.note.trim()}\n`))
  }
  chunks.push(enc.encode(rule))
  chunks.push(enc.encode(`${formatDate(slip.createdAt)}  ${formatTime(slip.createdAt)}\n\n\n`))
  if (settings.printer.autoCut) {
    chunks.push(new Uint8Array([GS, 0x56, 0x42, 0x00]))
  }
  return concatBytes(chunks)
}

/**
 * Prints the compact Chai Slip directly from the Computer browser via hidden iframe.
 */
export function printChaiSlipFromComputer(slip: ChaiSlipRecord, settings: ShopSettings): void {
  const widthMm = settings.paper.widthMm || 72
  const html = `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<title>Chai Slip #${slip.slipNumber}</title>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@700;800&family=Noto+Nastaliq+Urdu:wght@700&display=swap" rel="stylesheet" />
<style>
  @page { size: ${widthMm}mm auto; margin: 0; }
  * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  body {
    margin: 0;
    padding: 3mm 3mm 5mm;
    width: ${widthMm}mm;
    font-family: "Inter", system-ui, sans-serif;
    color: #000;
    background: #fff;
    text-align: center;
  }
  .urdu { font-family: "Noto Nastaliq Urdu", Tahoma, sans-serif; direction: rtl; }
  .box { border: 2px solid #000; border-radius: 10px; padding: 8px 10px; }
  .cups {
    background: #000;
    color: #fff;
    border-radius: 8px;
    padding: 8px 10px;
    margin: 6px 0;
  }
</style>
</head>
<body>
  <div class="box">
    <div style="font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:0.08em;">${escHtml(settings.shortName)}</div>
    <div class="urdu" style="font-size:15px;font-weight:700;line-height:1.9;margin-top:2px;">چائے کی پرچی</div>
    <div class="cups">
      <div style="font-size:32px;font-weight:800;line-height:1;">${slip.cups}</div>
      <div class="urdu" style="font-size:15px;font-weight:700;line-height:1.8;">کپ چائے</div>
    </div>
    ${slip.note?.trim() ? `<div style="font-size:12px;font-weight:800;border-top:1px dashed #000;padding-top:4px;margin-top:4px;">${escHtml(slip.note.trim())}</div>` : ''}
    <div style="display:flex;justify-content:space-between;font-size:10px;font-weight:700;border-top:1px dashed #000;padding-top:4px;margin-top:6px;">
      <span>Slip #${slip.slipNumber}</span>
      <span>${escHtml(formatDate(slip.createdAt))} • ${escHtml(formatTime(slip.createdAt))}</span>
    </div>
  </div>
</body>
</html>`

  const iframe = document.createElement('iframe')
  iframe.style.position = 'fixed'
  iframe.style.right = '0'
  iframe.style.bottom = '0'
  iframe.style.width = '0'
  iframe.style.height = '0'
  iframe.style.border = '0'
  document.body.appendChild(iframe)

  const doc = iframe.contentDocument || iframe.contentWindow?.document
  if (!doc || !iframe.contentWindow) {
    iframe.remove()
    return
  }

  doc.open()
  doc.write(html)
  doc.close()

  window.setTimeout(async () => {
    if ('fonts' in doc) {
      await Promise.race([
        doc.fonts.ready.catch(() => {}),
        new Promise<void>((res) => window.setTimeout(res, 1000)),
      ])
    }
    try {
      iframe.contentWindow?.focus()
      iframe.contentWindow?.print()
    } finally {
      window.setTimeout(() => iframe.remove(), 15000)
    }
  }, 150)
}

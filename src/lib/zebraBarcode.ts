/**
 * Zero-dependency CODE128B Barcode encoder + Zebra Thermal Label Printer helper.
 * Default size matches Hanan's Zebra roll: 38 × 28 mm (Single = 38×28 mm, Double = 76×28 mm).
 * Layout order:
 *   1. Shop Name ("Hanan Crockery Centre" — bold)
 *   2. Code 128 Barcode + Readable Code
 *   3. Product Name (optional)
 *   4. Sale Price (bold) — NEVER prints "Rs. 0" (blank when price <= 0 or hidden!)
 */

// Standard ISO/IEC 15417 Code 128 bar/space module width patterns (indices 0..106)
const CODE128_PATTERNS: readonly string[] = [
  '212222', '222122', '222221', '121223', '121322', '131222', '122213', '122312',
  '132212', '221213', '221312', '231212', '112232', '122132', '122231', '113222',
  '123122', '123221', '223211', '221132', '221231', '213212', '223112', '312131',
  '311222', '321122', '321221', '312212', '322112', '322211', '212123', '212321',
  '232121', '111323', '131123', '131321', '112313', '132113', '132311', '211313',
  '231113', '231311', '112133', '112331', '132131', '113123', '113321', '133121',
  '313121', '211331', '231131', '213113', '213311', '213131', '311123', '311321',
  '331121', '312113', '312311', '332111', '314111', '221411', '431111', '111224',
  '111422', '121124', '121421', '141122', '141221', '112214', '112412', '122114',
  '122411', '142112', '142211', '241211', '221114', '413111', '241112', '134111',
  '111242', '121142', '121241', '114212', '124112', '124211', '411212', '421112',
  '421211', '212141', '214121', '412121', '111143', '111341', '131141', '114113',
  '114311', '411113', '411311', '113141', '114131', '311141', '411131', '211412',
  '211214', '211232', '2331112',
]

const START_B = 104
const STOP_CODE = 106

export interface BarcodeLabelItem {
  id: string
  barcode: string
  name: string
  salePrice: number
  qty: number
  company?: string
  hidePrice?: boolean
}

export type BarcodeLayoutMode = 'single' | 'double'

export const ZEBRA_LABEL_WIDTH_MM = 38
export const ZEBRA_LABEL_HEIGHT_MM = 28

export interface BarcodePrintOptions {
  shopShortName: string
  layoutMode: BarcodeLayoutMode // 'single' = 38×28mm, 'double' = 76×28mm (2-across)
  showShopName: boolean
  showProductName: boolean
  showPrice: boolean
  gapMm?: number // optional gap between left & right sticker in double mode (default 0mm)
}

/** Sanitizes text into safe printable ASCII for Code 128B & ZPL. */
export function sanitizeBarcodeText(raw: string): string {
  const cleaned = String(raw || '')
    .replace(/[^\x20-\x7E]/g, '')
    .trim()
  return cleaned || '0000'
}

/** Encodes ASCII string using Code 128B into an array of module runs (alternating bar, space...). */
export function encodeCode128B(rawValue: string): number[] {
  const text = sanitizeBarcodeText(rawValue).slice(0, 40)
  const codes: number[] = [START_B]
  let checksum = START_B
  for (let i = 0; i < text.length; i++) {
    const code = Math.max(0, Math.min(95, text.charCodeAt(i) - 32))
    codes.push(code)
    checksum += code * (i + 1)
  }
  codes.push(checksum % 103)
  codes.push(STOP_CODE)

  const runs: number[] = []
  for (const c of codes) {
    const pat = CODE128_PATTERNS[c]
    for (let i = 0; i < pat.length; i++) {
      runs.push(Number(pat[i]))
    }
  }
  return runs
}

/** Generates a crisp vector SVG string for Code 128B. */
export function renderCode128Svg(value: string, barHeight = 46, quietZoneModules = 4): string {
  const runs = encodeCode128B(value)
  const totalModules = runs.reduce((s, r) => s + r, 0) + quietZoneModules * 2
  let x = quietZoneModules
  const rects: string[] = []
  for (let i = 0; i < runs.length; i++) {
    const w = runs[i]
    if (i % 2 === 0) {
      rects.push(`<rect x="${x}" y="0" width="${w}" height="${barHeight}" fill="#000"/>`)
    }
    x += w
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalModules} ${barHeight}" preserveAspectRatio="none" style="width:100%;height:100%;display:block;shape-rendering:crispEdges">${rects.join('')}</svg>`
}

function escHtml(s: string): string {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function escZpl(s: string): string {
  return String(s || '')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\^/g, '')
    .replace(/~/g, '')
    .trim()
}

function expandLabels(items: BarcodeLabelItem[]): BarcodeLabelItem[] {
  const out: BarcodeLabelItem[] = []
  for (const item of items) {
    const count = Math.max(0, Math.min(500, Math.round(item.qty || 0)))
    for (let i = 0; i < count; i++) out.push(item)
  }
  return out
}

/** Returns formatted price string ONLY when price > 0 and not hidden; otherwise empty string (never prints Rs. 0). */
export function getStickerPriceText(
  item: Pick<BarcodeLabelItem, 'salePrice' | 'hidePrice'>,
  showPrice: boolean,
): string {
  if (!showPrice || item.hidePrice) return ''
  const rounded = Math.round(Number(item.salePrice) || 0)
  if (rounded <= 0) return ''
  return `Rs. ${rounded.toLocaleString('en-US')}`
}

function getDimensions(options: BarcodePrintOptions) {
  const cols: 1 | 2 = options.layoutMode === 'double' ? 2 : 1
  const gapMm = cols === 2 ? Math.max(0, Math.min(6, Number(options.gapMm) || 0)) : 0
  const labelWidthMm = ZEBRA_LABEL_WIDTH_MM // 38mm
  const labelHeightMm = ZEBRA_LABEL_HEIGHT_MM // 28mm
  const pageWidthMm = cols === 2 ? labelWidthMm * 2 + gapMm : labelWidthMm // 76mm (or 76+gap) / 38mm
  const pageHeightMm = labelHeightMm // 28mm
  return { cols, gapMm, labelWidthMm, labelHeightMm, pageWidthMm, pageHeightMm }
}

/**
 * Builds raw Zebra ZPL II commands (203 DPI = 8 dots/mm) for 38×28mm Single or 76×28mm Double rolls.
 * Field order: Shop Name ("Hanan Crockery Centre") -> Code128 Barcode + readable code -> Product Name -> Price (blank if 0/hidden).
 */
export function buildZplLabels(items: BarcodeLabelItem[], options: BarcodePrintOptions): string {
  const { cols, gapMm, labelWidthMm, pageWidthMm, pageHeightMm } = getDimensions(options)
  const dpm = 8 // 203 DPI standard Zebra
  const pw = Math.round(pageWidthMm * dpm)
  const ll = Math.round(pageHeightMm * dpm)
  const lw = Math.round(labelWidthMm * dpm)
  const gapDots = Math.round(gapMm * dpm)
  const expanded = expandLabels(items)
  if (expanded.length === 0) return ''

  const chunks: string[] = []
  for (let i = 0; i < expanded.length; i += cols) {
    const lines: string[] = ['^XA', '^CI28', `^PW${pw}`, `^LL${ll}`, '^LH0,0']
    for (let c = 0; c < cols; c++) {
      const it = expanded[i + c]
      if (!it) continue
      const ox = c * (lw + gapDots)
      const pad = 10
      const innerW = lw - pad * 2
      let y = 14

      // 1. Shop Name (e.g. Hanan Crockery Centre) at top, Bold
      if (options.showShopName) {
        const shopTxt = escZpl(options.shopShortName || 'Hanan Crockery Centre').slice(0, 24)
        if (shopTxt) {
          lines.push(`^FO${ox + pad},${y}^A0N,18,17^FB${innerW},1,0,C^FD${shopTxt}^FS`)
          y += 24
        }
      }

      // 2. Code 128 Barcode + Readable Code
      const code = escZpl(sanitizeBarcodeText(it.barcode)).slice(0, 22)
      const priceText = getStickerPriceText(it, options.showPrice)
      const bottomReserve = (options.showProductName ? 24 : 0) + (priceText ? 30 : 0) + 22
      const barH = Math.max(58, ll - y - bottomReserve)
      const moduleW = code.length <= 7 ? 2 : 1
      const barLeftOffset = moduleW === 2 ? 16 : 20
      lines.push(`^BY${moduleW},2,${barH}`)
      lines.push(`^FO${ox + pad + barLeftOffset},${y}^BCN,${barH},N,N,N^FD${code}^FS`)
      y += barH + 5
      lines.push(`^FO${ox + pad},${y}^A0N,15,15^FB${innerW},1,0,C^FD${code}^FS`)
      y += 20

      // 3. Product Name
      if (options.showProductName) {
        const nameTxt = escZpl(it.name).slice(0, 24)
        lines.push(`^FO${ox + pad},${y}^A0N,18,16^FB${innerW},1,0,C^FD${nameTxt}^FS`)
        y += 22
      }

      // 4. Product Price (Bold — omitted completely if 0 or hidden!)
      if (priceText) {
        lines.push(
          `^FO${ox + pad},${y}^A0N,26,24^FB${innerW},1,0,C^FD${escZpl(priceText)}^FS`,
        )
      }
    }
    lines.push('^XZ')
    chunks.push(lines.join('\n'))
  }

  return chunks.join('\n')
}

export function downloadZplFile(zpl: string, filename: string): void {
  const blob = new Blob([zpl], { type: 'text/plain;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename.endsWith('.zpl') ? filename : `${filename}.zpl`
  document.body.appendChild(a)
  a.click()
  a.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1500)
}

/** Opens a crisp 1:1 mm thermal label print window for Zebra USB/LAN drivers (38×28mm Single / 76×28mm Double). */
export function printBarcodeLabels(
  items: BarcodeLabelItem[],
  options: BarcodePrintOptions,
): boolean {
  const { cols, gapMm, labelWidthMm, labelHeightMm, pageWidthMm, pageHeightMm } = getDimensions(options)
  const expanded = expandLabels(items)
  if (expanded.length === 0) return false

  const pagesHtml: string[] = []
  for (let i = 0; i < expanded.length; i += cols) {
    const cells: string[] = []
    for (let c = 0; c < cols; c++) {
      const it = expanded[i + c]
      if (!it) {
        cells.push(`<div class="sticker empty"></div>`)
        continue
      }
      const code = sanitizeBarcodeText(it.barcode)
      const shopLabel = (options.shopShortName || 'Hanan Crockery Centre').trim()
      const priceText = getStickerPriceText(it, options.showPrice)
      cells.push(`
        <div class="sticker">
          ${options.showShopName && shopLabel ? `<div class="shop">${escHtml(shopLabel)}</div>` : ''}
          <div class="bar">${renderCode128Svg(code, 48, 4)}</div>
          <div class="code">${escHtml(code)}</div>
          ${options.showProductName ? `<div class="name">${escHtml(it.name)}</div>` : ''}
          ${priceText ? `<div class="price">${escHtml(priceText)}</div>` : ''}
        </div>
      `)
    }
    pagesHtml.push(`<div class="row">${cells.join('')}</div>`)
  }

  const html = `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<title>Zebra Barcode Labels (${pageWidthMm}x${pageHeightMm}mm)</title>
<style>
  @page {
    size: ${pageWidthMm}mm ${pageHeightMm}mm;
    margin: 0;
  }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: ${pageWidthMm}mm;
    background: #fff;
    color: #000;
    font-family: Arial, Helvetica, sans-serif;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  .row {
    width: ${pageWidthMm}mm;
    height: ${pageHeightMm}mm;
    display: flex;
    align-items: stretch;
    justify-content: flex-start;
    gap: ${gapMm}mm;
    overflow: hidden;
    page-break-after: always;
    break-after: page;
  }
  .row:last-child {
    page-break-after: auto;
    break-after: auto;
  }
  .sticker {
    width: ${labelWidthMm}mm;
    height: ${labelHeightMm}mm;
    padding: 1.4mm 1.6mm 1.2mm;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    text-align: center;
    overflow: hidden;
  }
  .sticker.empty { visibility: hidden; }
  .shop {
    font-size: 6.6pt;
    font-weight: 900;
    line-height: 1.05;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    max-width: 100%;
    margin-bottom: 0.6mm;
  }
  .bar {
    width: 96%;
    flex: 1 1 auto;
    min-height: 9mm;
    max-height: 13mm;
  }
  .code {
    font-family: "Courier New", monospace;
    font-size: 6.4pt;
    font-weight: 700;
    line-height: 1.05;
    letter-spacing: 0.35px;
    margin-top: 0.3mm;
  }
  .name {
    font-size: 7pt;
    font-weight: 700;
    line-height: 1.1;
    margin-top: 0.4mm;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    max-width: 100%;
  }
  .price {
    font-size: 9.8pt;
    font-weight: 900;
    line-height: 1.05;
    margin-top: 0.4mm;
  }
  @media screen {
    body { background: #e2e8f0; padding: 12px; width: auto; }
    .row { margin: 0 auto 8px; background: #fff; box-shadow: 0 2px 6px rgba(0,0,0,0.15); }
  }
</style>
</head>
<body>
${pagesHtml.join('\n')}
<script>
  window.addEventListener('load', function () {
    setTimeout(function () { window.focus(); window.print(); }, 180);
  });
</script>
</body>
</html>`

  const win = window.open('', '_blank', 'width=560,height=640')
  if (!win) return false
  win.document.open()
  win.document.write(html)
  win.document.close()
  return true
}

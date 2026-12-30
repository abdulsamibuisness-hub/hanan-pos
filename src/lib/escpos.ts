import { Capacitor, registerPlugin } from '@capacitor/core'
import type {
  PaperWidthMm,
  PrintResult,
  PrinterConfig,
  PrinterStatus,
  Receipt,
  ShopSettings,
} from '../types'
import { buildRasterEscPosFromNode, uint8ToBase64 } from './escposRaster'
import { formatBalancedAddress, formatDateTime, formatRs } from './format'

const ESC = 0x1b
const GS = 0x1d

function getColsForPaper(widthMm: PaperWidthMm): number {
  if (widthMm === 58) return 32
  if (widthMm === 72) return 42
  return 48
}

function padRight(text: string, width: number): string {
  if (text.length >= width) return text.slice(0, width)
  return text + ' '.repeat(width - text.length)
}

function padLeft(text: string, width: number): string {
  if (text.length >= width) return text.slice(0, width)
  return ' '.repeat(width - text.length) + text
}

function twoCol(left: string, right: string, cols: number): string {
  const space = Math.max(1, cols - left.length - right.length)
  if (left.length + right.length + 1 > cols) {
    return padRight(left, Math.max(1, cols - right.length - 1)) + ' ' + right
  }
  return left + ' '.repeat(space) + right
}

function wordWrap(text: string, maxCols: number): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean)
  const lines: string[] = []
  let current = ''
  for (const word of words) {
    if (!current) {
      current = word
    } else if (current.length + 1 + word.length <= maxCols) {
      current += ` ${word}`
    } else {
      lines.push(current)
      current = word
    }
  }
  if (current) lines.push(current)
  return lines.length > 0 ? lines : ['']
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

const encoder = new TextEncoder()
const encodeText = (str: string) => encoder.encode(str)

/**
 * Text-based ESC/POS fallback (used for Test Print or if raster DOM capture is unavailable).
 * Uses clean word wrapping so addresses never break mid-word.
 */
export function buildEscPosReceipt(
  receipt: Receipt,
  settings: ShopSettings,
  options?: { isTestPrint?: boolean },
): Uint8Array {
  const cols = getColsForPaper(settings.paper.widthMm)
  const rule = '-'.repeat(cols) + '\n'
  const heavyRule = '='.repeat(cols) + '\n'
  const dt = formatDateTime(receipt.createdAt)
  const chunks: Uint8Array[] = []

  // Initialize printer
  chunks.push(new Uint8Array([ESC, 0x40]))

  // Center align header
  chunks.push(new Uint8Array([ESC, 0x61, 0x01]))
  chunks.push(new Uint8Array([ESC, 0x45, 0x01, GS, 0x21, 0x11]))
  chunks.push(encodeText(`${settings.shortName}\n`))
  chunks.push(new Uint8Array([GS, 0x21, 0x00, ESC, 0x45, 0x00]))
  if (settings.phone) {
    chunks.push(new Uint8Array([ESC, 0x45, 0x01]))
    chunks.push(encodeText(`Ph: ${settings.phone}\n`))
    chunks.push(new Uint8Array([ESC, 0x45, 0x00]))
  }
  if (settings.address) {
    for (const rawLine of formatBalancedAddress(settings.address).split('\n')) {
      for (const line of wordWrap(rawLine, cols - 2)) {
        chunks.push(encodeText(`${line}\n`))
      }
    }
  }

  if (options?.isTestPrint) {
    chunks.push(encodeText(heavyRule))
    chunks.push(new Uint8Array([ESC, 0x45, 0x01]))
    chunks.push(encodeText('*** PRINTER TEST OK ***\n'))
    chunks.push(new Uint8Array([ESC, 0x45, 0x00]))
    chunks.push(encodeText(`IP: ${settings.printer.ip}:${settings.printer.port}\n`))
    chunks.push(encodeText(`Paper: ${settings.paper.widthMm}mm (${cols} cols)\n`))
    chunks.push(encodeText(`Margin: ${settings.paper.marginMm}mm\n`))
    chunks.push(encodeText(`Auto-Cut: ${settings.printer.autoCut ? 'ON' : 'OFF'}\n`))
    chunks.push(encodeText(`Cash Drawer: ${settings.printer.openDrawer ? 'ON' : 'OFF'}\n`))
    chunks.push(encodeText(`Time: ${dt.full}\n`))
    chunks.push(encodeText(heavyRule))
  } else {
    chunks.push(encodeText(heavyRule))

    // Left align metadata
    chunks.push(new Uint8Array([ESC, 0x61, 0x00]))
    chunks.push(encodeText(twoCol(`Receipt #${receipt.invoiceNumber}`, dt.date, cols) + '\n'))
    chunks.push(encodeText(twoCol(`Salesman: ${receipt.salesman}`, dt.time, cols) + '\n'))
    chunks.push(
      encodeText(
        twoCol(
          `Bill To: ${receipt.customerName?.trim() || 'Walk-in Customer'}`,
          receipt.paymentMethod.toUpperCase(),
          cols,
        ) + '\n',
      ),
    )
    if (receipt.status === 'Approved') {
      chunks.push(new Uint8Array([ESC, 0x61, 0x01, ESC, 0x45, 0x01]))
      chunks.push(encodeText('*** OWNER APPROVED ***\n'))
      chunks.push(new Uint8Array([ESC, 0x45, 0x00, ESC, 0x61, 0x00]))
    }
    chunks.push(encodeText(rule))

    // Header
    chunks.push(new Uint8Array([ESC, 0x45, 0x01]))
    chunks.push(encodeText(twoCol('ITEM DETAILS', 'AMOUNT', cols) + '\n'))
    chunks.push(new Uint8Array([ESC, 0x45, 0x00]))
    chunks.push(encodeText(rule))

    // Numbered items — hide price/amount line completely when item.price <= 0
    const hasPricedItems = receipt.items.some((i) => i.price > 0)
    receipt.items.forEach((item, idx) => {
      const num = String(idx + 1).padStart(2, '0')
      const hasPrice = item.price > 0
      const lineAmt = Math.round(item.price * item.qty)
      chunks.push(new Uint8Array([ESC, 0x45, 0x01]))
      for (const line of wordWrap(`${num}. ${item.name}`, cols)) {
        chunks.push(encodeText(`${line}\n`))
      }
      chunks.push(new Uint8Array([ESC, 0x45, 0x00]))
      if (item.showWarranty && item.warranty?.trim()) {
        chunks.push(encodeText(`    Warranty: ${item.warranty.trim().slice(0, cols - 14)}\n`))
      }
      if (hasPrice) {
        chunks.push(encodeText(twoCol(`    ${formatRs(item.price)}  QTY ${item.qty}`, formatRs(lineAmt), cols) + '\n'))
      } else {
        chunks.push(encodeText(twoCol('', `QTY ${item.qty}`, cols) + '\n'))
      }
    })

    const totalQty = receipt.items.reduce((s, i) => s + (Number(i.qty) || 0), 0)
    chunks.push(encodeText(rule))
    const showSub = hasPricedItems && receipt.subtotal > 0 && (receipt.discount > 0 || receipt.subtotal !== receipt.total)
    chunks.push(
      encodeText(
        twoCol(
          `Items: ${receipt.items.length} (${totalQty} qty)`,
          showSub ? `Sub: ${formatRs(receipt.subtotal)}` : '',
          cols,
        ) + '\n',
      ),
    )
    if (receipt.discount > 0 && hasPricedItems) {
      chunks.push(encodeText(twoCol('Discount', `- ${formatRs(receipt.discount)}`, cols) + '\n'))
    }
    if (receipt.total > 0 || hasPricedItems) {
      chunks.push(encodeText(heavyRule))
      chunks.push(new Uint8Array([ESC, 0x45, 0x01, GS, 0x21, 0x01]))
      chunks.push(encodeText(twoCol('TOTAL', formatRs(receipt.total), cols) + '\n'))
      chunks.push(new Uint8Array([GS, 0x21, 0x00, ESC, 0x45, 0x00]))
      chunks.push(encodeText(heavyRule))
    }
    if (typeof receipt.advancePaid === 'number' && receipt.advancePaid > 0) {
      chunks.push(encodeText(twoCol('Advance (Biyana)', formatRs(receipt.advancePaid), cols) + '\n'))
      if ((receipt.remainingBalance ?? 0) > 0) {
        chunks.push(new Uint8Array([ESC, 0x45, 0x01]))
        chunks.push(encodeText(twoCol('BALANCE DUE', formatRs(receipt.remainingBalance ?? 0), cols) + '\n'))
        chunks.push(new Uint8Array([ESC, 0x45, 0x00]))
      } else if (receipt.balanceSettledAt) {
        chunks.push(encodeText(`BALANCE SETTLED (${receipt.balanceSettledMethod || 'Cash'})\n`))
      }
      chunks.push(encodeText(rule))
    }
  }

  // Footer
  chunks.push(new Uint8Array([ESC, 0x61, 0x01]))
  chunks.push(encodeText('Thank you for shopping with us!\n'))
  chunks.push(encodeText(`- ${settings.shortName} -\n\n\n`))

  if (settings.printer.openDrawer) {
    chunks.push(new Uint8Array([ESC, 0x70, 0x00, 0x19, 0xfa]))
  }
  if (settings.printer.autoCut) {
    chunks.push(new Uint8Array([GS, 0x56, 0x42, 0x00]))
  }

  void padLeft
  return concatBytes(chunks)
}

interface NativeTcpBridge {
  sendEscPos: (payload: {
    host: string
    port: number
    bytes?: number[]
    base64?: string
  }) => Promise<void>
  checkStatus?: (payload: {
    host: string
    port: number
  }) => Promise<{ connected: boolean; latencyMs?: number; error?: string }>
}

const NativeThermalPrinter = registerPlugin<NativeTcpBridge>('ThermalPrinter')

function getNativeBridge(): NativeTcpBridge | undefined {
  if (Capacitor.isNativePlatform()) {
    return NativeThermalPrinter
  }
  const w = window as unknown as {
    HananThermalBridge?: NativeTcpBridge
  }
  return w.HananThermalBridge
}

export async function checkLanPrinterStatus(config: PrinterConfig): Promise<PrinterStatus> {
  const host = (config.ip || '').trim()
  const port = Number(config.port) || 9100
  const checkedAt = Date.now()

  if (!host) {
    return { state: 'offline', error: 'Printer IP is empty', checkedAt }
  }

  const bridge = getNativeBridge()
  if (!bridge?.checkStatus) {
    return {
      state: 'web-only',
      error: 'Direct LAN TCP check runs inside the Android APK.',
      checkedAt,
    }
  }

  try {
    const res = await bridge.checkStatus({ host, port })
    if (res.connected) {
      return { state: 'online', latencyMs: res.latencyMs, checkedAt }
    }
    return { state: 'offline', error: res.error || 'Printer unreachable', checkedAt }
  } catch (err) {
    return {
      state: 'offline',
      error: err instanceof Error ? err.message : 'Printer unreachable',
      checkedAt,
    }
  }
}

export async function printViaLanOrFallback(
  receipt: Receipt,
  settings: ShopSettings,
  options?: {
    isTestPrint?: boolean
    allowBrowserDialog?: boolean
    receiptNode?: HTMLElement | null
  },
): Promise<PrintResult> {
  if (!options?.isTestPrint && (!receipt.items || receipt.items.length === 0)) {
    return {
      ok: false,
      mode: 'error',
      status: 'Saved',
      message: 'Cannot print an empty receipt.',
      bytesLength: 0,
    }
  }

  // Prefer pixel-perfect boutique raster bitmap (exact logo + Urdu + styled ticket)
  // whenever a rendered ThermalReceipt DOM node is available for a real receipt.
  let escBytes: Uint8Array | null = null
  let isRaster = false
  if (!options?.isTestPrint && options?.receiptNode) {
    escBytes = await buildRasterEscPosFromNode(options.receiptNode, settings)
    if (escBytes) isRaster = true
  }
  if (!escBytes) {
    escBytes = buildEscPosReceipt(receipt, settings, options)
  }

  const { ip, port } = settings.printer as PrinterConfig

  if (!ip.trim()) {
    return {
      ok: false,
      mode: 'error',
      status: 'Saved',
      message: 'Printer IP is empty. Set it in Settings.',
      bytesLength: escBytes.length,
    }
  }

  // 1) Try native Capacitor TCP bridge (available when wrapped in Android APK)
  const bridge = getNativeBridge()
  if (bridge?.sendEscPos) {
    try {
      await bridge.sendEscPos({
        host: ip.trim(),
        port: Number(port) || 9100,
        base64: uint8ToBase64(escBytes),
      })
      return {
        ok: true,
        mode: 'capacitor-tcp',
        status: 'Printed (LAN)',
        message: isRaster
          ? `Printed styled receipt (${Math.round(escBytes.length / 1024)} KB) to ${ip}:${port}`
          : `Printed ${escBytes.length} bytes to ${ip}:${port}`,
        bytesLength: escBytes.length,
      }
    } catch (err) {
      return {
        ok: false,
        mode: 'error',
        status: 'Sent to Print',
        message:
          err instanceof Error
            ? `LAN print failed (${ip}:${port}): ${err.message}`
            : `Could not reach ${ip}:${port}`,
        bytesLength: escBytes.length,
      }
    }
  }

  // 2) Web browser mode
  if (options?.allowBrowserDialog && typeof window.print === 'function') {
    window.print()
  }

  return {
    ok: true,
    mode: 'queued-lan',
    status: 'Sent to Print',
    message: `ESC/POS job prepared (${escBytes.length} bytes) for ${ip}:${port}. Direct TCP runs in the Capacitor Android APK.`,
    bytesLength: escBytes.length,
  }
}

export async function printRawBytesToLan(
  escBytes: Uint8Array,
  settings: ShopSettings,
): Promise<{ ok: boolean; message: string }> {
  const { ip, port } = settings.printer as PrinterConfig
  if (!ip.trim()) {
    return { ok: false, message: 'Printer IP is empty. Set it in Settings.' }
  }
  const bridge = getNativeBridge()
  if (!bridge?.sendEscPos) {
    return { ok: false, message: 'Direct LAN TCP runs in the Android APK.' }
  }
  try {
    await bridge.sendEscPos({
      host: ip.trim(),
      port: Number(port) || 9100,
      base64: uint8ToBase64(escBytes),
    })
    return { ok: true, message: `Printed slip (${Math.round(escBytes.length / 1024) || 1} KB) to ${ip}:${port}` }
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : `Could not reach ${ip}:${port}`,
    }
  }
}

export function downloadEscPosFile(bytes: Uint8Array, filename: string): void {
  const copy = new Uint8Array(bytes.length)
  copy.set(bytes)
  const blob = new Blob([copy.buffer as ArrayBuffer], { type: 'application/octet-stream' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

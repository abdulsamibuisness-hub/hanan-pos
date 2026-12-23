import { Capacitor, registerPlugin } from '@capacitor/core'
import type {
  PaperWidthMm,
  PrintResult,
  PrinterConfig,
  PrinterStatus,
  Receipt,
  ShopSettings,
} from '../types'
import { formatDateTime, formatRs } from './format'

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
 * Generates authentic ESC/POS binary bytes for a thermal receipt printer.
 * Ready to stream straight to a LAN printer socket (e.g. 192.168.0.102:9100)
 * via a Capacitor TCP plugin on Android.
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
  // Bold + Double height/width for shop name
  chunks.push(new Uint8Array([ESC, 0x45, 0x01, GS, 0x21, 0x11]))
  chunks.push(encodeText(`${settings.shortName}\n`))
  chunks.push(new Uint8Array([GS, 0x21, 0x00, ESC, 0x45, 0x00]))
  chunks.push(encodeText(`${settings.shopName}\n`))
  if (settings.address) chunks.push(encodeText(`${settings.address}\n`))
  if (settings.phone) chunks.push(encodeText(`Tel: ${settings.phone}\n`))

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
    chunks.push(encodeText(rule))

    // Left align metadata
    chunks.push(new Uint8Array([ESC, 0x61, 0x00]))
    chunks.push(encodeText(twoCol(`Inv: ${receipt.invoiceNumber}`, dt.date, cols) + '\n'))
    if (receipt.customerName?.trim()) {
      chunks.push(new Uint8Array([ESC, 0x45, 0x01]))
      chunks.push(encodeText(`Customer: ${receipt.customerName.trim()}\n`))
      chunks.push(new Uint8Array([ESC, 0x45, 0x00]))
    }
    chunks.push(encodeText(twoCol(`Salesman: ${receipt.salesman}`, dt.time, cols) + '\n'))
    chunks.push(encodeText(`Payment: ${receipt.paymentMethod}\n`))
    chunks.push(encodeText(rule))

    // Table header
    const qtyW = 4
    const rateW = Math.floor(cols * 0.2)
    const amtW = Math.floor(cols * 0.24)
    const nameW = cols - qtyW - rateW - amtW
    chunks.push(new Uint8Array([ESC, 0x45, 0x01]))
    chunks.push(
      encodeText(
        padRight('ITEM', nameW) +
          padLeft('QTY', qtyW) +
          padLeft('RATE', rateW) +
          padLeft('AMT', amtW) +
          '\n',
      ),
    )
    chunks.push(new Uint8Array([ESC, 0x45, 0x00]))
    chunks.push(encodeText(rule))

    // Line items
    for (const item of receipt.items) {
      const lineAmt = Math.round(item.price * item.qty)
      const rateStr = item.price > 0 ? String(Math.round(item.price)) : '-'
      const amtStr = lineAmt > 0 ? String(lineAmt) : '-'
      const label = item.name
      if (label.length > nameW - 1) {
        chunks.push(encodeText(label.slice(0, cols) + '\n'))
        chunks.push(
          encodeText(
            padRight('', nameW) +
              padLeft(String(item.qty), qtyW) +
              padLeft(rateStr, rateW) +
              padLeft(amtStr, amtW) +
              '\n',
          ),
        )
      } else {
        chunks.push(
          encodeText(
            padRight(label, nameW) +
              padLeft(String(item.qty), qtyW) +
              padLeft(rateStr, rateW) +
              padLeft(amtStr, amtW) +
              '\n',
          ),
        )
      }
      if (item.showWarranty && item.warranty?.trim()) {
        chunks.push(encodeText(`  W: ${item.warranty.trim().slice(0, cols - 5)}\n`))
      }
    }

    chunks.push(encodeText(rule))
    chunks.push(encodeText(twoCol('Subtotal', formatRs(receipt.subtotal), cols) + '\n'))
    if (receipt.discount > 0) {
      chunks.push(encodeText(twoCol('Discount', `- ${formatRs(receipt.discount)}`, cols) + '\n'))
    }
    chunks.push(encodeText(heavyRule))
    chunks.push(new Uint8Array([ESC, 0x45, 0x01, GS, 0x21, 0x01]))
    chunks.push(encodeText(twoCol('GRAND TOTAL', formatRs(receipt.total), cols) + '\n'))
    chunks.push(new Uint8Array([GS, 0x21, 0x00, ESC, 0x45, 0x00]))
    chunks.push(encodeText(heavyRule))
  }

  // Footer
  chunks.push(new Uint8Array([ESC, 0x61, 0x01]))
  chunks.push(encodeText('Thank you for shopping with us!\n'))
  chunks.push(encodeText('Powered by Hanan POS\n\n\n'))

  // Open Cash Drawer (ESC p m t1 t2)
  if (settings.printer.openDrawer) {
    chunks.push(new Uint8Array([ESC, 0x70, 0x00, 0x19, 0xfa]))
  }

  // Auto-Cut Paper (GS V 66 0 — partial feed & cut)
  if (settings.printer.autoCut) {
    chunks.push(new Uint8Array([GS, 0x56, 0x42, 0x00]))
  }

  return concatBytes(chunks)
}

interface NativeTcpBridge {
  sendEscPos: (payload: { host: string; port: number; bytes: number[] }) => Promise<void>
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
  options?: { isTestPrint?: boolean; allowBrowserDialog?: boolean },
): Promise<PrintResult> {
  const escBytes = buildEscPosReceipt(receipt, settings, options)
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
        bytes: Array.from(escBytes),
      })
      return {
        ok: true,
        mode: 'capacitor-tcp',
        status: 'Printed (LAN)',
        message: `Printed ${escBytes.length} bytes to ${ip}:${port}`,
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

  // 2) Web browser mode: raw TCP port 9100 requires native Capacitor socket plugin.
  // Trigger clean thermal print preview feedback & optional browser print dialog.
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

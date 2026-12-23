import { Capacitor } from '@capacitor/core'
import { Directory, Filesystem } from '@capacitor/filesystem'
import { Share } from '@capacitor/share'
import { toPng } from 'html-to-image'
import type { Receipt, ShopSettings } from '../types'
import { formatDateTime, formatRs } from './format'

export function buildReceiptPlainText(receipt: Receipt, settings: ShopSettings): string {
  const dt = formatDateTime(receipt.createdAt)
  const lines = [
    `*${settings.shopName}*`,
    settings.address,
    `Tel: ${settings.phone}`,
    '--------------------------------',
    `Invoice: ${receipt.invoiceNumber}`,
    ...(receipt.customerName?.trim() ? [`Customer: ${receipt.customerName.trim()}`] : []),
    `Date: ${dt.full}`,
    `Salesman: ${receipt.salesman}`,
    `Payment: ${receipt.paymentMethod}`,
    '--------------------------------',
    ...receipt.items.map((i) => {
      const base =
        i.price > 0
          ? `${i.name}  (${i.qty} x ${Math.round(i.price)}) = ${formatRs(i.price * i.qty)}`
          : i.qty > 1
            ? `${i.name}  (QTY ${i.qty})`
            : i.name
      return i.showWarranty && i.warranty?.trim() ? `${base} [Warranty: ${i.warranty.trim()}]` : base
    }),
    '--------------------------------',
  ]
  const hasPricedItems = receipt.items.some((i) => i.price > 0)
  if (hasPricedItems && receipt.discount > 0) {
    lines.push(`Subtotal: ${formatRs(receipt.subtotal)}`)
    lines.push(`Discount: - ${formatRs(receipt.discount)}`)
  }
  if (receipt.total > 0 || hasPricedItems) {
    lines.push(`*GRAND TOTAL: ${formatRs(receipt.total)}*`)
    lines.push('--------------------------------')
  }
  if (settings.urduPolicy) {
    lines.push(settings.urduPolicy)
  }
  return lines.join('\n')
}

export async function exportReceiptAsPng(node: HTMLElement): Promise<string> {
  return toPng(node, {
    pixelRatio: 2.5,
    backgroundColor: '#ffffff',
    cacheBust: true,
    filter: (el) => {
      if (el instanceof HTMLElement && el.dataset.exportIgnore === 'true') return false
      return true
    },
  })
}

export interface ShareResult {
  ok: boolean
  method: 'capacitor-share' | 'web-share' | 'download'
  message: string
}

export async function shareReceiptImage(
  node: HTMLElement | null,
  receipt: Receipt,
  settings: ShopSettings,
): Promise<ShareResult> {
  const filename = `${receipt.invoiceNumber.replace(/[^A-Za-z0-9-_]/g, '_')}.png`
  const textSummary = buildReceiptPlainText(receipt, settings)

  if (!node) {
    const waUrl = `https://wa.me/?text=${encodeURIComponent(textSummary)}`
    window.open(waUrl, '_blank', 'noopener,noreferrer')
    return { ok: true, method: 'download', message: 'Opened WhatsApp text share.' }
  }

  const dataUrl = await exportReceiptAsPng(node)

  // 1) Native Android APK via Capacitor Filesystem + Share
  if (Capacitor.isNativePlatform()) {
    try {
      const base64Data = dataUrl.split(',')[1]
      const saved = await Filesystem.writeFile({
        path: filename,
        data: base64Data,
        directory: Directory.Cache,
      })
      await Share.share({
        title: `Receipt ${receipt.invoiceNumber}`,
        text: `${settings.shortName} — ${formatRs(receipt.total)}`,
        url: saved.uri,
        dialogTitle: 'Share Receipt via WhatsApp / Apps',
      })
      return { ok: true, method: 'capacitor-share', message: 'Receipt shared.' }
    } catch {
      // Fallback below
    }
  }

  // 2) Web Share API with PNG File (mobile browsers)
  try {
    const res = await fetch(dataUrl)
    const blob = await res.blob()
    const file = new File([blob], filename, { type: 'image/png' })
    const nav = navigator as Navigator & {
      canShare?: (data: ShareData) => boolean
    }
    if (nav.share && (!nav.canShare || nav.canShare({ files: [file] }))) {
      await nav.share({
        title: `Receipt ${receipt.invoiceNumber}`,
        text: textSummary,
        files: [file],
      })
      return { ok: true, method: 'web-share', message: 'Receipt image shared.' }
    }
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return { ok: false, method: 'web-share', message: 'Share cancelled.' }
    }
  }

  // 3) Download PNG image directly
  const a = document.createElement('a')
  a.href = dataUrl
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()

  return {
    ok: true,
    method: 'download',
    message: `Downloaded ${filename}. Ready to attach on WhatsApp!`,
  }
}

export function openWhatsAppShareText(receipt: Receipt, settings: ShopSettings): void {
  const text = buildReceiptPlainText(receipt, settings)
  const url = `https://wa.me/?text=${encodeURIComponent(text)}`
  window.open(url, '_blank', 'noopener,noreferrer')
}

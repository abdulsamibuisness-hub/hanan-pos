import { toCanvas } from 'html-to-image'
import type { PaperWidthMm, ShopSettings } from '../types'

const ESC = 0x1b
const GS = 0x1d

/**
 * Exact thermal printhead dot width (must be a multiple of 8 for GS v 0).
 * Standard 203 dpi printers:
 * - 58mm paper: 384 dots (48 bytes/row)
 * - 72mm paper: 512 dots (64 bytes/row)
 * - 80mm paper: 576 dots (72 bytes/row)
 */
export function getDotWidthForPaper(widthMm: PaperWidthMm): number {
  if (widthMm === 58) return 384
  if (widthMm === 72) return 512
  return 576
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

export function uint8ToBase64(bytes: Uint8Array): string {
  const chunkSize = 0x8000
  const parts: string[] = []
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize)
    parts.push(String.fromCharCode(...slice))
  }
  return btoa(parts.join(''))
}

async function waitForFontsBriefly(timeoutMs = 1200): Promise<void> {
  if (typeof document === 'undefined' || !('fonts' in document)) return
  try {
    await Promise.race([
      document.fonts.ready,
      new Promise<void>((resolve) => window.setTimeout(resolve, timeoutMs)),
    ])
  } catch {
    // Ignore offline font check failures
  }
}

async function renderNodeToCanvas(node: HTMLElement, targetWidth: number): Promise<HTMLCanvasElement> {
  const nodeWidth = Math.max(1, node.getBoundingClientRect().width || node.offsetWidth || 326)
  const pixelRatio = targetWidth / nodeWidth

  await waitForFontsBriefly(1200)

  // Try with loaded web fonts first (best Urdu Nastaliq), then retry skipping external fonts
  // so Android WebView offline/CORS never blocks raster capture.
  let rawCanvas: HTMLCanvasElement
  try {
    rawCanvas = await toCanvas(node, {
      pixelRatio,
      backgroundColor: '#ffffff',
      cacheBust: false,
      skipFonts: false,
    })
  } catch {
    rawCanvas = await toCanvas(node, {
      pixelRatio,
      backgroundColor: '#ffffff',
      cacheBust: false,
      skipFonts: true,
    })
  }

  // Normalize onto an exact multiple-of-8 dot-width canvas with pure white background
  const finalWidth = Math.floor(targetWidth / 8) * 8
  const finalHeight = Math.max(1, Math.round((rawCanvas.height * finalWidth) / Math.max(1, rawCanvas.width)))
  const out = document.createElement('canvas')
  out.width = finalWidth
  out.height = finalHeight
  const ctx = out.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw new Error('Canvas 2D context unavailable')
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, finalWidth, finalHeight)
  ctx.drawImage(rawCanvas, 0, 0, finalWidth, finalHeight)
  return out
}

/**
 * Converts a monochrome HTMLCanvasElement into sliced ESC/POS `GS v 0` raster bitmap bytes.
 * Slicing into 180px-tall strips prevents buffer overflow on low-RAM LAN thermal printers.
 */
function canvasToEscPosRaster(
  canvas: HTMLCanvasElement,
  settings: ShopSettings,
): { bytes: Uint8Array; blackDots: number } {
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw new Error('Canvas 2D context unavailable')

  const width = Math.floor(canvas.width / 8) * 8
  const height = canvas.height
  const bytesPerRow = width / 8
  const imgData = ctx.getImageData(0, 0, width, height).data

  const threshold = 212
  const sliceHeight = 150
  let blackDots = 0
  let firstDarkRow = -1
  let lastDarkRow = -1

  // Pre-scan vertical bounds so ZERO leading blank rows waste paper above the logo
  for (let y = 0; y < height; y++) {
    let rowHasDark = false
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4
      const a = imgData[idx + 3] / 255
      const wr = imgData[idx] * a + 255 * (1 - a)
      const wg = imgData[idx + 1] * a + 255 * (1 - a)
      const wb = imgData[idx + 2] * a + 255 * (1 - a)
      const lum = 0.299 * wr + 0.587 * wg + 0.114 * wb
      if (lum < threshold) {
        rowHasDark = true
        break
      }
    }
    if (rowHasDark) {
      if (firstDarkRow === -1) firstDarkRow = y
      lastDarkRow = y
    }
  }

  if (firstDarkRow === -1) {
    return { bytes: new Uint8Array(0), blackDots: 0 }
  }

  const yMin = Math.max(0, firstDarkRow - 2)
  const yMax = Math.min(height, lastDarkRow + 4)

  const chunks: Uint8Array[] = []

  // Initialize printer
  chunks.push(new Uint8Array([ESC, 0x40]))
  // Center alignment for raster image
  chunks.push(new Uint8Array([ESC, 0x61, 0x01]))
  // Zero line spacing between raster slices so there are no horizontal white gaps
  chunks.push(new Uint8Array([ESC, 0x33, 0x00]))

  for (let yStart = yMin; yStart < yMax; yStart += sliceHeight) {
    const h = Math.min(sliceHeight, yMax - yStart)
    const header = new Uint8Array([
      GS,
      0x76,
      0x30,
      0x00, // normal 1:1 mode
      bytesPerRow & 0xff,
      (bytesPerRow >> 8) & 0xff,
      h & 0xff,
      (h >> 8) & 0xff,
    ])
    const raster = new Uint8Array(bytesPerRow * h)

    for (let y = 0; y < h; y++) {
      const absY = yStart + y
      const rowOffset = y * bytesPerRow
      for (let bx = 0; bx < bytesPerRow; bx++) {
        let byteVal = 0
        for (let bit = 0; bit < 8; bit++) {
          const x = bx * 8 + bit
          const idx = (absY * width + x) * 4
          const r = imgData[idx]
          const g = imgData[idx + 1]
          const b = imgData[idx + 2]
          const a = imgData[idx + 3] / 255
          // Composite onto white background
          const wr = r * a + 255 * (1 - a)
          const wg = g * a + 255 * (1 - a)
          const wb = b * a + 255 * (1 - a)
          const lum = 0.299 * wr + 0.587 * wg + 0.114 * wb
          if (lum < threshold) {
            byteVal |= 0x80 >> bit
            blackDots++
          }
        }
        raster[rowOffset + bx] = byteVal
      }
    }

    chunks.push(header)
    chunks.push(raster)
  }

  // Restore default line spacing and feed 3 lines past cutter
  chunks.push(new Uint8Array([ESC, 0x32]))
  chunks.push(new Uint8Array([ESC, 0x64, 0x03]))

  // Open Cash Drawer (ESC p m t1 t2)
  if (settings.printer.openDrawer) {
    chunks.push(new Uint8Array([ESC, 0x70, 0x00, 0x19, 0xfa]))
  }

  // Auto-Cut Paper (GS V 66 0 — partial feed & cut)
  if (settings.printer.autoCut) {
    chunks.push(new Uint8Array([GS, 0x56, 0x42, 0x00]))
  }

  return { bytes: concatBytes(chunks), blackDots }
}

/**
 * Renders the exact styled ThermalReceipt DOM node to a razor-sharp ESC/POS
 * monochrome raster bitmap (`GS v 0`). Returns null if capture fails or looks blank.
 */
export async function buildRasterEscPosFromNode(
  node: HTMLElement | null | undefined,
  settings: ShopSettings,
): Promise<Uint8Array | null> {
  if (!node) return null
  try {
    const imgs = Array.from(node.querySelectorAll('img'))
    await Promise.all(
      imgs.map((img) =>
        typeof img.decode === 'function' ? img.decode().catch(() => {}) : Promise.resolve(),
      ),
    )
    const dotWidth = getDotWidthForPaper(settings.paper.widthMm)
    const canvas = await renderNodeToCanvas(node, dotWidth)
    const { bytes, blackDots } = canvasToEscPosRaster(canvas, settings)
    // Sanity check: never print a blank strip if WebView failed to paint foreignObject
    if (blackDots < 250 || canvas.height < 120) return null
    return bytes
  } catch {
    return null
  }
}

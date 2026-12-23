import type { DitherMode } from '../types'

export interface DitherOptions {
  targetWidth?: number
  threshold?: number
  mode?: DitherMode
}

export interface DitherResult {
  dataUrl: string
  width: number
  height: number
  /** Packed 1-bit monochrome bitmap (MSB first) ready for ESC/POS GS v 0 */
  rasterBytes: Uint8Array
  widthBytes: number
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    if (!src.startsWith('data:') && !src.startsWith('blob:')) {
      img.crossOrigin = 'anonymous'
    }
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Failed to load image for dithering'))
    img.src = src
  })
}

/**
 * Converts an image URL / Data URL into a crisp 1-bit monochrome dithered PNG
 * suitable for thermal receipt printers (58/72/80 mm).
 */
export async function ditherImageToMonochrome(
  src: string,
  options: DitherOptions = {},
): Promise<DitherResult> {
  const { targetWidth = 220, threshold = 145, mode = 'floyd-steinberg' } = options

  const img = await loadImage(src)
  const scale = targetWidth / Math.max(1, img.width)
  const width = Math.max(16, Math.round(targetWidth))
  const height = Math.max(16, Math.round(img.height * scale))

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw new Error('Canvas 2D context unavailable')

  // Fill pure white background so transparent PNG logos become crisp white paper
  ctx.fillStyle = '#FFFFFF'
  ctx.fillRect(0, 0, width, height)
  ctx.drawImage(img, 0, 0, width, height)

  const imgData = ctx.getImageData(0, 0, width, height)
  const data = imgData.data

  // Convert RGB to luminance float array for error diffusion
  const gray = new Float32Array(width * height)
  for (let i = 0; i < width * height; i++) {
    const idx = i * 4
    const r = data[idx]
    const g = data[idx + 1]
    const b = data[idx + 2]
    const a = data[idx + 3] / 255
    const blendedR = r * a + 255 * (1 - a)
    const blendedG = g * a + 255 * (1 - a)
    const blendedB = b * a + 255 * (1 - a)
    gray[i] = 0.299 * blendedR + 0.587 * blendedG + 0.114 * blendedB
  }

  const outBits = new Uint8Array(width * height) // 1 = black ink, 0 = white paper

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x
      const oldPixel = gray[i]
      const newPixel = oldPixel < threshold ? 0 : 255
      outBits[i] = newPixel === 0 ? 1 : 0
      const err = oldPixel - newPixel

      if (mode === 'floyd-steinberg') {
        if (x + 1 < width) gray[i + 1] += (err * 7) / 16
        if (y + 1 < height) {
          if (x > 0) gray[i + width - 1] += (err * 3) / 16
          gray[i + width] += (err * 5) / 16
          if (x + 1 < width) gray[i + width + 1] += (err * 1) / 16
        }
      } else if (mode === 'atkinson') {
        const share = err / 8
        if (x + 1 < width) gray[i + 1] += share
        if (x + 2 < width) gray[i + 2] += share
        if (y + 1 < height) {
          if (x > 0) gray[i + width - 1] += share
          gray[i + width] += share
          if (x + 1 < width) gray[i + width + 1] += share
        }
        if (y + 2 < height) {
          gray[i + width * 2] += share
        }
      }
    }
  }

  // Write pure 0/255 RGBA back to canvas
  for (let i = 0; i < width * height; i++) {
    const val = outBits[i] ? 0 : 255
    const idx = i * 4
    data[idx] = val
    data[idx + 1] = val
    data[idx + 2] = val
    data[idx + 3] = 255
  }
  ctx.putImageData(imgData, 0, 0)

  // Pack 1-bit MSB-first raster rows for ESC/POS GS v 0
  const widthBytes = Math.ceil(width / 8)
  const rasterBytes = new Uint8Array(widthBytes * height)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (outBits[y * width + x]) {
        const byteIndex = y * widthBytes + (x >> 3)
        rasterBytes[byteIndex] |= 0x80 >> (x & 7)
      }
    }
  }

  return {
    dataUrl: canvas.toDataURL('image/png'),
    width,
    height,
    rasterBytes,
    widthBytes,
  }
}

export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result || ''))
    reader.onerror = () => reject(new Error('Could not read uploaded image'))
    reader.readAsDataURL(file)
  })
}

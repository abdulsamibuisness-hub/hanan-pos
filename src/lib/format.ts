export const PKT_TIMEZONE = 'Asia/Karachi'

export function formatRs(amount: number): string {
  const rounded = Math.round(Number.isFinite(amount) ? amount : 0)
  const sign = rounded < 0 ? '-' : ''
  const absFormatted = Math.abs(rounded).toLocaleString('en-US')
  return `${sign}Rs. ${absFormatted}`
}

export function formatAmountPlain(amount: number): string {
  const rounded = Math.round(Number.isFinite(amount) ? amount : 0)
  return rounded.toLocaleString('en-US')
}

export function formatCompactRs(amount: number): string {
  const abs = Math.abs(amount)
  const sign = amount < 0 ? '-' : ''
  if (abs >= 1_000_000) return `${sign}${(abs / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`
  if (abs >= 1_000) return `${sign}${(abs / 1_000).toFixed(abs >= 10_000 ? 0 : 1).replace(/\.0$/, '')}k`
  return `${sign}${Math.round(abs)}`
}

export function generateId(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`
}

export function formatInvoiceNumber(prefix: string, seq: number): string {
  const shortPrefix = (prefix || '').trim().toUpperCase().slice(0, 2)
  const padded = String(Math.max(1, seq)).padStart(3, '0')
  return shortPrefix ? `${shortPrefix}-${padded}` : padded
}

export function formatDateTime(timestamp: number): { date: string; time: string; full: string } {
  const d = new Date(timestamp)
  try {
    const date = d.toLocaleDateString('en-GB', {
      timeZone: PKT_TIMEZONE,
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    })
    const time = d.toLocaleTimeString('en-US', {
      timeZone: PKT_TIMEZONE,
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    })
    return { date, time, full: `${date} • ${time}` }
  } catch {
    const date = d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
    const time = d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true })
    return { date, time, full: `${date} • ${time}` }
  }
}

/** Returns YYYY-MM-DD in Pakistan Standard Time (Asia/Karachi, UTC+5). */
export function getPktDateKey(timestamp: number): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: PKT_TIMEZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date(timestamp))
  } catch {
    const d = new Date(timestamp)
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  }
}

/** Start of day (00:00:00.000) in Pakistan Standard Time (UTC+5, no DST). */
export function startOfPktDay(timestamp: number): number {
  const key = getPktDateKey(timestamp)
  return new Date(`${key}T00:00:00+05:00`).getTime()
}

export function isSameLocalDay(a: number, b: number): boolean {
  return getPktDateKey(a) === getPktDateKey(b)
}

export function sanitizeNumberInput(value: string): number {
  const cleaned = value.replace(/[^0-9.]/g, '')
  const parsed = parseFloat(cleaned)
  return Number.isFinite(parsed) ? parsed : 0
}

/**
 * Normalizes English, Roman Urdu, and Urdu/Arabic keyboard variants for reliable mobile search.
 */
export function normalizeSearchText(value: unknown): string {
  if (value === null || value === undefined) return ''
  return String(value)
    .normalize('NFKC')
    .replace(/[\u200B-\u200F\uFEFF\u0640]/g, '') // zero-width chars & tatweel
    .replace(/[\u064B-\u065F\u0670]/g, '') // Arabic/Urdu diacritics
    .replace(/[\u064A\u0649\u06D2\u06D3]/g, 'ی') // Yeh variants
    .replace(/\u0643/g, 'ک') // Arabic Kaf -> Urdu Kaf
    .replace(/[\u0629\u06C0\u06BE]/g, 'ہ') // Teh marbuta / Heh variants
    .replace(/[\u0622\u0623\u0625\u0671]/g, 'ا') // Alef variants
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * Returns true if every whitespace-separated query token appears across the combined fields.
 */
export function matchesSearchQuery(fields: unknown[], rawQuery: string): boolean {
  const q = normalizeSearchText(rawQuery)
  if (!q) return true
  const haystack = normalizeSearchText(fields.map((f) => (f === null || f === undefined ? '' : String(f))).join(' '))
  if (!haystack) return false
  const tokens = q.split(' ').filter(Boolean)
  return tokens.every((tok) => haystack.includes(tok))
}

/**
 * Preserves explicit newlines in the shop address (and ensures the default single-line
 * Hanan address prints "Front Of Jamia Masjid Ahle Hadees Main Bazaar" on line 1
 * and "Raiwind" centered on line 2 across preview, Chrome print, and ESC/POS).
 */
export function formatBalancedAddress(raw: string): string {
  const cleaned = String(raw || '').trim()
  if (!cleaned) return ''
  if (cleaned.includes('\n')) {
    return cleaned
      .split('\n')
      .map((line) => line.replace(/\s+/g, ' ').trim())
      .filter(Boolean)
      .join('\n')
  }
  const single = cleaned.replace(/\s+/g, ' ')
  const raiwindMatch = single.match(/^(.+\bMain\s+Bazaar)\s+(Raiwind)$/i)
  if (raiwindMatch) {
    return `${raiwindMatch[1]}\n${raiwindMatch[2]}`
  }
  return single
}

export const UDHAAR_CUSTOMER_REQUIRED_MSG =
  'Udhaar / Baqi bill ke liye Customer ka Naam aur Phone Number likhna zaroori hai!'

/**
 * Validates customer name and phone number required on Udhaar / credit-balance bills.
 * Requires a trimmed name of at least 2 characters and at least 7 numeric digits in phone.
 */
export function validateUdhaarCustomer(
  name: string | undefined,
  phone: string | undefined,
): { ok: boolean; missingName: boolean; missingPhone: boolean; message: string } {
  const cleanName = (name ?? '').trim()
  const digits = (phone ?? '').replace(/\D/g, '')
  const missingName = cleanName.length < 2
  const missingPhone = digits.length < 7
  if (!missingName && !missingPhone) {
    return { ok: true, missingName: false, missingPhone: false, message: '' }
  }
  if (missingName && missingPhone) {
    return {
      ok: false,
      missingName: true,
      missingPhone: true,
      message: UDHAAR_CUSTOMER_REQUIRED_MSG,
    }
  }
  if (missingName) {
    return {
      ok: false,
      missingName: true,
      missingPhone: false,
      message: 'Udhaar / Baqi bill ke liye Customer ka Naam likhna zaroori hai!',
    }
  }
  return {
    ok: false,
    missingName: false,
    missingPhone: true,
    message: 'Udhaar / Baqi bill ke liye Phone Number (kam az kam 7 digits) zaroori hai!',
  }
}


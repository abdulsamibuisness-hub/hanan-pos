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

export function generateId(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`
}

export function formatInvoiceNumber(prefix: string, seq: number): string {
  const year = new Date().getFullYear()
  const padded = String(Math.max(1, seq)).padStart(4, '0')
  return `${prefix}-${year}-${padded}`
}

export function formatDateTime(timestamp: number): { date: string; time: string; full: string } {
  const d = new Date(timestamp)
  const date = d.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
  const time = d.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  })
  return { date, time, full: `${date} • ${time}` }
}

export function isSameLocalDay(a: number, b: number): boolean {
  const da = new Date(a)
  const db = new Date(b)
  return (
    da.getFullYear() === db.getFullYear() &&
    da.getMonth() === db.getMonth() &&
    da.getDate() === db.getDate()
  )
}

export function sanitizeNumberInput(value: string): number {
  const cleaned = value.replace(/[^0-9.]/g, '')
  const parsed = parseFloat(cleaned)
  return Number.isFinite(parsed) ? parsed : 0
}

export interface ParsedLoginId {
  kind: 'phone' | 'username' | 'email'
  normalized: string
  authEmail: string
  displayLabel: string
}

const SYNTHETIC_DOMAIN = 'login.hananpos.app'

export function normalizePakistanPhone(raw: string): string | null {
  const digits = raw.replace(/\D/g, '')
  if (!digits) return null
  // Handle +92 3xx xxxxxxx / 923xxxxxxxxx (12 digits) -> 03xxxxxxxxx (11 digits)
  if (digits.length === 12 && digits.startsWith('92')) {
    return `0${digits.slice(2)}`
  }
  // Handle 0092 3xx xxxxxxx (14 digits) -> 03xxxxxxxxx
  if (digits.length === 14 && digits.startsWith('0092')) {
    return `0${digits.slice(4)}`
  }
  // Handle 10-digit mobile without leading 0 (e.g. 3001234567) -> 03001234567
  if (digits.length === 10 && digits.startsWith('3')) {
    return `0${digits}`
  }
  // Standard 7..15 digit phone
  if (digits.length >= 7 && digits.length <= 15) {
    return digits
  }
  return null
}

/**
 * Converts a Phone Number, Username, or Email into a normalized Firebase Auth identifier.
 * Examples:
 * - "0300-1234567" -> p_03001234567@login.hananpos.app (kind: 'phone')
 * - "abdul.rehman" -> u_abdul.rehman@login.hananpos.app (kind: 'username')
 * - "ali@gmail.com" -> ali@gmail.com (kind: 'email')
 */
export function parseLoginIdentifier(raw: string): ParsedLoginId | null {
  const trimmed = (raw || '').trim()
  if (!trimmed) return null

  if (trimmed.includes('@')) {
    const email = trimmed.toLowerCase()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null
    return {
      kind: isSyntheticStaffEmail(email)
        ? email.startsWith('p_')
          ? 'phone'
          : 'username'
        : 'email',
      normalized: email,
      authEmail: email,
      displayLabel: formatUserLoginLabel(email),
    }
  }

  // Phone number (only digits, +, spaces, dashes, parentheses)
  if (/^[\d\s+\-()]+$/.test(trimmed)) {
    const phone = normalizePakistanPhone(trimmed)
    if (!phone) return null
    return {
      kind: 'phone',
      normalized: phone,
      authEmail: `p_${phone}@${SYNTHETIC_DOMAIN}`,
      displayLabel: phone,
    }
  }

  // Username: lowercase a-z, 0-9, dot, underscore, hyphen (3..32 chars)
  const username = trimmed.toLowerCase().replace(/\s+/g, '')
  if (!/^[a-z0-9._-]{3,32}$/.test(username)) return null
  return {
    kind: 'username',
    normalized: username,
    authEmail: `u_${username}@${SYNTHETIC_DOMAIN}`,
    displayLabel: `@${username}`,
  }
}

export function isSyntheticStaffEmail(email?: string | null): boolean {
  if (!email) return false
  return /^[pu]_[a-z0-9._-]{3,32}@login\.hananpos\.app$/i.test(email.trim())
}

export function formatUserLoginLabel(email?: string | null): string {
  const clean = (email || '').trim().toLowerCase()
  if (!clean) return ''
  const m = clean.match(/^([pu])_([a-z0-9._-]{3,32})@login\.hananpos\.app$/)
  if (!m) return clean
  return m[1] === 'p' ? m[2] : `@${m[2]}`
}

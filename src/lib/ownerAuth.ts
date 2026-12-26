import type { OwnerAccount } from '../types'
import { OWNER_EMAIL } from './firebase'

// Default Main Owner fallback so existing account always keeps full access
export function getConfiguredOwnerEmails(owners: OwnerAccount[]): string[] {
  const list = owners
    .map((o) => (o.email || '').trim().toLowerCase())
    .filter(Boolean)
  if (!list.includes(OWNER_EMAIL)) list.unshift(OWNER_EMAIL)
  return Array.from(new Set(list)).slice(0, 3)
}

export async function sha256Hex(input: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const buf = new TextEncoder().encode(input)
    const hash = await crypto.subtle.digest('SHA-256', buf)
    return Array.from(new Uint8Array(hash))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('')
  }
  // Safe deterministic fallback for non-HTTPS test environments only
  let h = 2166136261
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return (h >>> 0).toString(16).padStart(8, '0')
}

export function generatePinSalt(): string {
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const arr = new Uint8Array(12)
    crypto.getRandomValues(arr)
    return Array.from(arr)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('')
  }
  return String(Date.now()) + Math.random().toString(36).slice(2)
}

export async function hashOwnerPin(pin: string, salt?: string): Promise<{ pinSalt: string; pinHash: string }> {
  const pinSalt = salt || generatePinSalt()
  const pinHash = await sha256Hex(`${pinSalt}:${pin.trim()}`)
  return { pinSalt, pinHash }
}

export async function verifyPinAgainstOwners(
  pin: string,
  owners: OwnerAccount[],
  legacyOwnerPin = '1234',
): Promise<{ ownerId: string; ownerName: string } | null> {
  const clean = pin.trim()
  if (!/^\d{4}$/.test(clean)) return null

  const activeOwners = owners.filter((o) => o.pinHash && o.pinSalt)
  if (activeOwners.length > 0) {
    for (const owner of activeOwners) {
      const candidate = await sha256Hex(`${owner.pinSalt}:${clean}`)
      if (candidate === owner.pinHash) {
        return { ownerId: owner.id, ownerName: owner.displayName || owner.email }
      }
    }
    return null
  }

  // Backward-compatible fallback to legacy ownerPin before 3 owners are configured
  if (clean === (legacyOwnerPin || '1234').trim()) {
    return { ownerId: 'owner_main', ownerName: 'Main Owner' }
  }
  return null
}

export async function isPinAlreadyUsed(
  pin: string,
  owners: OwnerAccount[],
  excludeOwnerId?: string,
): Promise<boolean> {
  const clean = pin.trim()
  for (const o of owners) {
    if (excludeOwnerId && o.id === excludeOwnerId) continue
    if (!o.pinHash || !o.pinSalt) continue
    const candidate = await sha256Hex(`${o.pinSalt}:${clean}`)
    if (candidate === o.pinHash) return true
  }
  return false
}

export const APP_VERSION = '5.9.12'

export const UPDATE_EVENT_NAME = 'hanan:update-available'

export interface UpdateAvailableDetail {
  version: string
}

let checkingInFlight = false
let lastNotifiedVersion: string | null = null

export async function checkForLiveUpdate(): Promise<string | null> {
  if (checkingInFlight) return null
  if (typeof window === 'undefined') return null
  if (window.location.protocol !== 'https:' && window.location.hostname !== 'localhost') {
    return null
  }
  if (window.location.hostname === 'localhost') return null
  if (typeof navigator !== 'undefined' && !navigator.onLine) return null

  checkingInFlight = true
  try {
    const res = await fetch(`/version.json?t=${Date.now()}`, {
      cache: 'no-store',
      headers: { 'Cache-Control': 'no-cache' },
    })
    if (!res.ok) return null
    const data = (await res.json()) as { version?: unknown }
    const remoteVersion = typeof data.version === 'string' ? data.version.trim() : ''
    if (remoteVersion && remoteVersion !== APP_VERSION) {
      if (lastNotifiedVersion !== remoteVersion) {
        lastNotifiedVersion = remoteVersion
        window.dispatchEvent(
          new CustomEvent<UpdateAvailableDetail>(UPDATE_EVENT_NAME, {
            detail: { version: remoteVersion },
          }),
        )
      }
      return remoteVersion
    }
    return null
  } catch {
    return null
  } finally {
    checkingInFlight = false
  }
}

export async function applyLiveUpdate(): Promise<void> {
  try {
    if (typeof caches !== 'undefined') {
      const keys = await caches.keys()
      await Promise.all(
        keys
          .filter((k) => k.startsWith('hanan-pos-shell-'))
          .map((k) => caches.delete(k)),
      )
    }
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations()
      await Promise.all(regs.map((r) => r.update().catch(() => {})))
    }
  } catch {
    // Proceed with reload even if cache cleanup fails
  }
  window.location.reload()
}

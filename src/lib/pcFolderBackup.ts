/**
 * Real Hybrid PC Folder Auto-Save using File System Access API (NO browser downloads!).
 * Persists the FileSystemDirectoryHandle inside IndexedDB and silently writes:
 *   - hanan_live_data.json
 *   - daily_backups/YYYY-MM-DD.json
 */

const DB_NAME = 'hanan_pos_handles_db'
const STORE_NAME = 'handles'
const DIR_KEY = 'pc_backup_dir'

interface FsDirectoryHandleExt extends FileSystemDirectoryHandle {
  queryPermission?: (opts: { mode: 'read' | 'readwrite' }) => Promise<PermissionState>
  requestPermission?: (opts: { mode: 'read' | 'readwrite' }) => Promise<PermissionState>
}

interface WindowWithPicker extends Window {
  showDirectoryPicker?: (opts?: { mode?: 'read' | 'readwrite'; id?: string }) => Promise<FileSystemDirectoryHandle>
}

export function isFolderPickerSupported(): boolean {
  return typeof window !== 'undefined' && typeof (window as WindowWithPicker).showDirectoryPicker === 'function'
}

function openHandlesDB(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null)
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, 1)
      req.onupgradeneeded = () => {
        const db = req.result
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME)
        }
      }
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => resolve(null)
    } catch {
      resolve(null)
    }
  })
}

export async function getSavedFolderHandle(): Promise<FileSystemDirectoryHandle | null> {
  const db = await openHandlesDB()
  if (!db) return null
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly')
      const req = tx.objectStore(STORE_NAME).get(DIR_KEY)
      req.onsuccess = () => resolve((req.result as FileSystemDirectoryHandle) ?? null)
      req.onerror = () => resolve(null)
    } catch {
      resolve(null)
    }
  })
}

async function saveFolderHandle(handle: FileSystemDirectoryHandle | null): Promise<void> {
  const db = await openHandlesDB()
  if (!db) return
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite')
      const store = tx.objectStore(STORE_NAME)
      if (handle) store.put(handle, DIR_KEY)
      else store.delete(DIR_KEY)
      tx.oncomplete = () => resolve()
      tx.onerror = () => resolve()
    } catch {
      resolve()
    }
  })
}

export type FolderLinkStatus = 'unsupported' | 'unlinked' | 'needs-permission' | 'connected'

export async function inspectSavedFolder(): Promise<{
  status: FolderLinkStatus
  folderName: string | null
  handle: FileSystemDirectoryHandle | null
}> {
  if (!isFolderPickerSupported()) {
    return { status: 'unsupported', folderName: null, handle: null }
  }
  const handle = await getSavedFolderHandle()
  if (!handle) {
    return { status: 'unlinked', folderName: null, handle: null }
  }
  const ext = handle as FsDirectoryHandleExt
  try {
    const state = ext.queryPermission ? await ext.queryPermission({ mode: 'readwrite' }) : 'granted'
    if (state === 'granted') {
      return { status: 'connected', folderName: handle.name, handle }
    }
    return { status: 'needs-permission', folderName: handle.name, handle }
  } catch {
    return { status: 'needs-permission', folderName: handle.name, handle }
  }
}

export async function pickAndSavePcFolder(): Promise<{
  ok: boolean
  folderName?: string
  handle?: FileSystemDirectoryHandle
  error?: string
}> {
  if (!isFolderPickerSupported()) {
    return { ok: false, error: 'Folder picker requires Chrome/Edge on Windows PC.' }
  }
  try {
    const handle = await (window as WindowWithPicker).showDirectoryPicker!({
      mode: 'readwrite',
      id: 'hanan-pos-backup',
    })
    await saveFolderHandle(handle)
    return { ok: true, folderName: handle.name, handle }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    return { ok: false, error: /abort|cancel/i.test(msg) ? 'Cancelled.' : msg }
  }
}

export async function reconnectSavedFolder(): Promise<{
  ok: boolean
  folderName?: string
  handle?: FileSystemDirectoryHandle
}> {
  const handle = await getSavedFolderHandle()
  if (!handle) return { ok: false }
  const ext = handle as FsDirectoryHandleExt
  try {
    const res = ext.requestPermission ? await ext.requestPermission({ mode: 'readwrite' }) : 'granted'
    if (res === 'granted') {
      return { ok: true, folderName: handle.name, handle }
    }
  } catch {
    // User denied permission prompt
  }
  return { ok: false, folderName: handle.name }
}

export async function clearSavedFolder(): Promise<void> {
  await saveFolderHandle(null)
}

function getTodayIsoPkt(): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Karachi',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date())
  } catch {
    return new Date().toISOString().slice(0, 10)
  }
}

/** Silently writes hanan_live_data.json + daily_backups/YYYY-MM-DD.json (NO browser download!). */
export async function writeSilentBackupToFolder(
  handle: FileSystemDirectoryHandle,
  payload: Record<string, unknown>,
): Promise<{ ok: boolean; savedAt?: number; error?: string }> {
  try {
    const ext = handle as FsDirectoryHandleExt
    if (ext.queryPermission) {
      const state = await ext.queryPermission({ mode: 'readwrite' })
      if (state !== 'granted') {
        return { ok: false, error: 'needs-permission' }
      }
    }

    const json = JSON.stringify(payload, null, 2)

    // 1. Live snapshot in root folder
    const liveFile = await handle.getFileHandle('hanan_live_data.json', { create: true })
    const liveWriter = await liveFile.createWritable()
    await liveWriter.write(json)
    await liveWriter.close()

    // 2. Daily snapshot inside daily_backups/YYYY-MM-DD.json
    const dailyDir = await handle.getDirectoryHandle('daily_backups', { create: true })
    const dateKey = getTodayIsoPkt()
    const dailyFile = await dailyDir.getFileHandle(`${dateKey}.json`, { create: true })
    const dailyWriter = await dailyFile.createWritable()
    await dailyWriter.write(json)
    await dailyWriter.close()

    return { ok: true, savedAt: Date.now() }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) }
  }
}

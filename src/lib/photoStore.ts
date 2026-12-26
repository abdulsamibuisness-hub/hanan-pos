import { doc, getDoc, setDoc } from 'firebase/firestore'
import { db } from './firebase'

const DB_NAME = 'hanan_pos_photos_db'
const STORE_NAME = 'photos'

function openPhotosDB(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null)
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, 1)
      req.onupgradeneeded = () => {
        const database = req.result
        if (!database.objectStoreNames.contains(STORE_NAME)) {
          database.createObjectStore(STORE_NAME)
        }
      }
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => resolve(null)
    } catch {
      resolve(null)
    }
  })
}

export async function getLocalItemPhoto(itemId: string): Promise<string | null> {
  const database = await openPhotosDB()
  if (!database) return null
  return new Promise((resolve) => {
    try {
      const tx = database.transaction(STORE_NAME, 'readonly')
      const req = tx.objectStore(STORE_NAME).get(itemId)
      req.onsuccess = () => resolve(typeof req.result === 'string' ? req.result : null)
      req.onerror = () => resolve(null)
    } catch {
      resolve(null)
    }
  })
}

export async function saveLocalItemPhoto(itemId: string, dataUrl: string): Promise<void> {
  const database = await openPhotosDB()
  if (!database) return
  await new Promise<void>((resolve) => {
    try {
      const tx = database.transaction(STORE_NAME, 'readwrite')
      tx.objectStore(STORE_NAME).put(dataUrl, itemId)
      tx.oncomplete = () => resolve()
      tx.onerror = () => resolve()
    } catch {
      resolve()
    }
  })
}

export async function deleteLocalItemPhoto(itemId: string): Promise<void> {
  const database = await openPhotosDB()
  if (!database) return
  await new Promise<void>((resolve) => {
    try {
      const tx = database.transaction(STORE_NAME, 'readwrite')
      tx.objectStore(STORE_NAME).delete(itemId)
      tx.oncomplete = () => resolve()
      tx.onerror = () => resolve()
    } catch {
      resolve()
    }
  })
}

/**
 * Compress any uploaded product image into a lightweight ~250x250px WebP thumbnail
 * targeting 20–30 KB (JPEG fallback if WebP encoder is unavailable).
 */
export async function compressProductPhoto(file: File): Promise<{
  dataUrl: string
  approxBytes: number
}> {
  const srcUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result || ''))
    reader.onerror = () => reject(new Error('Could not read image file.'))
    reader.readAsDataURL(file)
  })

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image()
    el.onload = () => resolve(el)
    el.onerror = () => reject(new Error('Invalid image file.'))
    el.src = srcUrl
  })

  const maxDim = 250
  const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1))
  const w = Math.max(1, Math.round(img.width * scale))
  const h = Math.max(1, Math.round(img.height * scale))

  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas unavailable.')
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, w, h)
  ctx.drawImage(img, 0, 0, w, h)

  let dataUrl = canvas.toDataURL('image/webp', 0.72)
  if (!dataUrl.startsWith('data:image/webp')) {
    dataUrl = canvas.toDataURL('image/jpeg', 0.72)
  }
  // If still > 35 KB, lower quality slightly
  if (dataUrl.length > 48_000) {
    dataUrl = canvas.toDataURL(
      dataUrl.startsWith('data:image/webp') ? 'image/webp' : 'image/jpeg',
      0.55,
    )
  }
  const approxBytes = Math.round((dataUrl.length * 3) / 4)
  return { dataUrl, approxBytes }
}

const SAFE_PHOTO_RE = /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/

export async function saveItemPhotoEverywhere(
  itemId: string,
  dataUrl: string,
  pushCloud: boolean,
): Promise<void> {
  if (!SAFE_PHOTO_RE.test(dataUrl)) return
  await saveLocalItemPhoto(itemId, dataUrl)
  if (pushCloud && dataUrl.length <= 98_000) {
    try {
      await setDoc(doc(db, 'item_photos', itemId), {
        itemId,
        dataUrl,
        updatedAt: Date.now(),
      })
    } catch {
      // Offline — cached locally in IndexedDB
    }
  }
}

/** Lazy-fetch photo: IndexedDB first, then Firestore /item_photos/{itemId} only on demand. */
export async function loadItemPhotoLazy(
  itemId: string,
  allowCloud: boolean,
): Promise<string | null> {
  const local = await getLocalItemPhoto(itemId)
  if (local && SAFE_PHOTO_RE.test(local)) return local
  if (!allowCloud) return null
  try {
    const snap = await getDoc(doc(db, 'item_photos', itemId))
    if (snap.exists()) {
      const val = snap.data()?.dataUrl
      if (typeof val === 'string' && SAFE_PHOTO_RE.test(val)) {
        await saveLocalItemPhoto(itemId, val)
        return val
      }
    }
  } catch {
    // Ignore offline/permission errors on lazy fetch
  }
  return null
}

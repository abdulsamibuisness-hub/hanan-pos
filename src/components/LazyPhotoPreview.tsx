import { Image as ImageIcon, Loader2, X } from 'lucide-react'
import { useState } from 'react'
import { loadItemPhotoLazy } from '../lib/photoStore'

interface LazyPhotoPreviewProps {
  itemId: string
  itemName: string
  hasPhoto?: boolean
  allowCloud?: boolean
}

/**
 * Keeps the billing & catalog screens text-only and super fast.
 * Only fetches the ~250px WebP thumbnail from IndexedDB / Firestore when hovered (PC) or tapped (Mobile).
 */
export function LazyPhotoPreview({
  itemId,
  itemName,
  hasPhoto,
  allowCloud = true,
}: LazyPhotoPreviewProps) {
  const [src, setSrc] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [openModal, setOpenModal] = useState(false)
  const [hovering, setHovering] = useState(false)
  const [missing, setMissing] = useState(false)

  if (!hasPhoto) return null

  const ensureLoaded = async () => {
    if (src || loading || missing) return
    setLoading(true)
    try {
      const url = await loadItemPhotoLazy(itemId, allowCloud)
      if (url) setSrc(url)
      else setMissing(true)
    } finally {
      setLoading(false)
    }
  }

  return (
    <span
      className="relative inline-flex shrink-0 items-center"
      onMouseEnter={() => {
        setHovering(true)
        void ensureLoaded()
      }}
      onMouseLeave={() => setHovering(false)}
      onClick={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation()
          setOpenModal(true)
          void ensureLoaded()
        }}
        title="View product photo"
        aria-label={`View photo for ${itemName}`}
        className="flex h-6 w-6 items-center justify-center rounded-md bg-[#F6F4EE] text-[#146356] ring-1 ring-[#DDD9CF] transition hover:bg-[#E2EFEA]"
      >
        <ImageIcon className="h-3.5 w-3.5" />
      </button>

      {/* Desktop Hover Preview Popup */}
      {hovering && (
        <div className="pointer-events-none absolute bottom-full left-1/2 z-40 mb-2 hidden w-40 -translate-x-1/2 overflow-hidden rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl lg:block">
          <div className="flex h-36 w-full items-center justify-center overflow-hidden rounded-xl bg-slate-50">
            {loading ? (
              <Loader2 className="h-5 w-5 animate-spin text-[#146356]" />
            ) : src ? (
              <img src={src} alt={itemName} className="h-full w-full object-contain" />
            ) : (
              <span className="text-[10px] text-slate-400">No photo cached</span>
            )}
          </div>
          <div className="mt-1 truncate px-1 text-center text-[10px] font-bold text-slate-700">
            {itemName}
          </div>
        </div>
      )}

      {/* Mobile Tap Photo Popup Modal */}
      {openModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[2px]"
          onClick={() => setOpenModal(false)}
        >
          <div
            className="w-full max-w-xs overflow-hidden rounded-3xl bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
              <span className="truncate text-sm font-bold text-slate-900">{itemName}</span>
              <button
                type="button"
                onClick={() => setOpenModal(false)}
                aria-label="Close photo preview"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex h-64 w-full items-center justify-center bg-slate-50 p-3">
              {loading ? (
                <Loader2 className="h-7 w-7 animate-spin text-[#146356]" />
              ) : src ? (
                <img src={src} alt={itemName} className="max-h-full max-w-full rounded-xl object-contain" />
              ) : (
                <span className="text-xs font-medium text-slate-400">Photo not available</span>
              )}
            </div>
          </div>
        </div>
      )}
    </span>
  )
}

import { Image as ImageIcon, Loader2, X } from 'lucide-react'
import { useState } from 'react'
import { createPortal } from 'react-dom'
import { loadItemPhotoLazy } from '../lib/photoStore'

interface LazyPhotoPreviewProps {
  itemId: string
  itemName: string
  hasPhoto?: boolean
  allowCloud?: boolean
  size?: 'xs' | 'sm'
}

function canUseHover(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
  return window.matchMedia('(hover: hover) and (pointer: fine)').matches
}

/**
 * Keeps billing & catalog screens text-only and super fast.
 * - On PC (fine pointer + hover): shows hover popup ONLY.
 * - On Mobile (touch): hover is completely disabled; opens via createPortal ONLY on explicit tap.
 *   Close (X) and backdrop stopPropagation + preventDefault so a single tap cleanly closes with zero loop.
 */
export function LazyPhotoPreview({
  itemId,
  itemName,
  hasPhoto,
  allowCloud = true,
  size = 'sm',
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

  const handleOpenTap = (e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setHovering(false)
    setOpenModal(true)
    void ensureLoaded()
  }

  const handleCloseModal = (e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setOpenModal(false)
    setHovering(false)
  }

  const btnCls =
    size === 'xs'
      ? 'flex h-5 w-5 items-center justify-center rounded bg-[#F6F4EE] text-[#146356] ring-1 ring-[#DDD9CF] transition hover:bg-[#E2EFEA]'
      : 'flex h-6 w-6 items-center justify-center rounded-md bg-[#F6F4EE] text-[#146356] ring-1 ring-[#DDD9CF] transition hover:bg-[#E2EFEA]'

  return (
    <span
      className="relative inline-flex shrink-0 items-center"
      onMouseEnter={() => {
        if (!canUseHover() || openModal) return
        setHovering(true)
        void ensureLoaded()
      }}
      onMouseLeave={() => {
        if (!canUseHover()) return
        setHovering(false)
      }}
      onClick={(e) => {
        e.stopPropagation()
      }}
    >
      <button
        type="button"
        onClick={handleOpenTap}
        title="View product photo"
        aria-label={`View photo for ${itemName}`}
        className={btnCls}
      >
        <ImageIcon className={size === 'xs' ? 'h-3 w-3' : 'h-3.5 w-3.5'} />
      </button>

      {/* Desktop Hover Preview Popup (strictly disabled on touch/mobile!) */}
      {hovering && !openModal && canUseHover() && (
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

      {/* Full Modal via Portal — escapes parent tile click/hover completely so X closes on 1 tap */}
      {openModal &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Photo preview for ${itemName}`}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-[2px]"
            onClick={handleCloseModal}
          >
            <div
              className="w-full max-w-xs overflow-hidden rounded-3xl bg-white shadow-2xl"
              onClick={(e) => {
                e.stopPropagation()
              }}
            >
              <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                <span className="truncate text-sm font-bold text-slate-900">{itemName}</span>
                <button
                  type="button"
                  onClick={handleCloseModal}
                  aria-label="Close photo preview"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700 transition hover:bg-slate-200 active:scale-95"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="flex h-64 w-full items-center justify-center bg-slate-50 p-3">
                {loading ? (
                  <Loader2 className="h-7 w-7 animate-spin text-[#146356]" />
                ) : src ? (
                  <img
                    src={src}
                    alt={itemName}
                    className="max-h-full max-w-full rounded-xl object-contain"
                  />
                ) : (
                  <span className="text-xs font-medium text-slate-400">Photo not available</span>
                )}
              </div>
            </div>
          </div>,
          document.body,
        )}
    </span>
  )
}

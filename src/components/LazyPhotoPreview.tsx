import { Image as ImageIcon, Loader2, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { loadItemPhotoLazy } from '../lib/photoStore'

interface LazyPhotoPreviewProps {
  itemId: string
  itemName: string
  hasPhoto?: boolean
  allowCloud?: boolean
  size?: 'xs' | 'sm'
}

interface HoverBoxStyle {
  top?: number
  bottom?: number
  left: number
}

function canUseHover(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
  return window.matchMedia('(hover: hover) and (pointer: fine)').matches
}

/**
 * Keeps billing & catalog screens text-only and super fast.
 * - On PC (fine pointer + hover): renders hover popup via fixed document.body portal
 *   with automatic top/bottom flipping so it is NEVER clipped by scroll containers.
 * - On Mobile (touch): hover is completely disabled; opens centered modal via createPortal
 *   ONLY on explicit tap. Close (X) and backdrop stopPropagation + preventDefault so a
 *   single tap cleanly closes with zero loop.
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
  const [hoverPos, setHoverPos] = useState<HoverBoxStyle | null>(null)
  const [missing, setMissing] = useState(false)
  const triggerRef = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    if (!hoverPos) return
    const hide = () => setHoverPos(null)
    window.addEventListener('scroll', hide, true)
    window.addEventListener('resize', hide)
    return () => {
      window.removeEventListener('scroll', hide, true)
      window.removeEventListener('resize', hide)
    }
  }, [hoverPos])

  if (!hasPhoto) return null

  const ensureLoaded = async (forceRetry = false) => {
    if (src || loading || (missing && !forceRetry)) return
    if (forceRetry) setMissing(false)
    setLoading(true)
    try {
      const url = await loadItemPhotoLazy(itemId, allowCloud)
      if (url) setSrc(url)
      else setMissing(true)
    } finally {
      setLoading(false)
    }
  }

  const computeHoverStyle = (): HoverBoxStyle | null => {
    const el = triggerRef.current
    if (!el || typeof window === 'undefined') return null
    const rect = el.getBoundingClientRect()
    const popupWidth = 176
    const popupHeight = 196
    const margin = 12
    const left = Math.max(
      margin,
      Math.min(window.innerWidth - popupWidth - margin, rect.left + rect.width / 2 - popupWidth / 2),
    )
    // Flip below if not enough vertical room above (e.g., top row under sticky header)
    const spaceAbove = rect.top
    if (spaceAbove < popupHeight + 16) {
      return { top: Math.min(window.innerHeight - popupHeight - margin, rect.bottom + 8), left }
    }
    return { bottom: Math.max(margin, window.innerHeight - rect.top + 8), left }
  }

  const handleOpenTap = (e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setHoverPos(null)
    setOpenModal(true)
    void ensureLoaded(true)
  }

  const handleCloseModal = (e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setOpenModal(false)
    setHoverPos(null)
  }

  const btnCls =
    size === 'xs'
      ? 'flex h-5 w-5 items-center justify-center rounded bg-[#F6F4EE] text-[#146356] ring-1 ring-[#DDD9CF] transition hover:bg-[#E2EFEA]'
      : 'flex h-6 w-6 items-center justify-center rounded-md bg-[#F6F4EE] text-[#146356] ring-1 ring-[#DDD9CF] transition hover:bg-[#E2EFEA]'

  return (
    <span
      ref={triggerRef}
      className="relative inline-flex shrink-0 items-center"
      onMouseEnter={() => {
        if (!canUseHover() || openModal) return
        setHoverPos(computeHoverStyle())
        void ensureLoaded()
      }}
      onMouseLeave={() => {
        if (!canUseHover()) return
        setHoverPos(null)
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

      {/* Desktop Hover Preview Popup via fixed Portal — NEVER clipped by overflow or sticky headers */}
      {hoverPos &&
        !openModal &&
        canUseHover() &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            style={{
              position: 'fixed',
              left: `${hoverPos.left}px`,
              top: hoverPos.top !== undefined ? `${hoverPos.top}px` : undefined,
              bottom: hoverPos.bottom !== undefined ? `${hoverPos.bottom}px` : undefined,
              width: '176px',
            }}
            className="pointer-events-none z-[110] overflow-hidden rounded-2xl border border-slate-200 bg-white p-1.5 shadow-2xl"
          >
            <div className="flex h-36 w-full items-center justify-center overflow-hidden rounded-xl bg-slate-50">
              {loading ? (
                <Loader2 className="h-5 w-5 animate-spin text-[#146356]" />
              ) : src ? (
                <img src={src} alt={itemName} className="h-full w-full object-contain" />
              ) : (
                <span className="px-2 text-center text-[10px] font-medium text-slate-400">
                  Photo not cached
                </span>
              )}
            </div>
            <div className="mt-1 truncate px-1 text-center text-[10.5px] font-bold text-slate-700">
              {itemName}
            </div>
          </div>,
          document.body,
        )}

      {/* Full Modal via Portal — escapes parent tile click/hover completely so X closes on 1 tap */}
      {openModal &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Photo preview for ${itemName}`}
            className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-[2px]"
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
                  <div className="space-y-1 text-center">
                    <p className="text-xs font-bold text-slate-500">Photo available nahi</p>
                    <p className="text-[10.5px] text-slate-400">
                      Internet check karein ya Items se dubara save karein
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>,
          document.body,
        )}
    </span>
  )
}

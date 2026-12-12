import { useState } from 'react'
import { AlertCircle, ImageOff, Loader2, RefreshCw } from 'lucide-react'
import Favicon from '../Favicon'
import { safeUrl } from '../../../utils/format'

function PreviewImage({ src, onRemove }) {
  const [failedSrc, setFailedSrc] = useState(null)
  const url = safeUrl(src)
  if (!url || failedSrc === url) return null
  return (
    <div className="relative border-b border-neutral-100 bg-neutral-100">
      <img src={url} alt="" referrerPolicy="no-referrer" onError={() => setFailedSrc(url)} className="aspect-[1.91/1] max-h-48 w-full object-cover" />
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          className="absolute top-2 right-2 inline-flex items-center gap-1 rounded-md bg-white/90 px-2 py-1 text-[12px] font-medium text-neutral-700 shadow-card backdrop-blur hover:bg-white"
        >
          <ImageOff className="size-3.5" aria-hidden />
          Remove image
        </button>
      )}
    </div>
  )
}

/** Shows what was read from the page, or why it couldn't be. */
export default function LinkPreviewCard({ status, error, domain, siteName, favicon, previewImage, onRemoveImage, onRetry }) {
  if (status === 'idle') return null

  if (status === 'loading') {
    return (
      <div className="flex items-center gap-2 rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2.5 text-[13px] text-neutral-500" aria-live="polite">
        <Loader2 className="size-4 animate-spin" aria-hidden />
        Reading the page…
      </div>
    )
  }

  if (status === 'error') {
    return (
      <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/60 px-3 py-2.5 text-[13px] text-amber-800" aria-live="polite">
        <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
        <span className="flex-1">{error} You can still save it and fill in the details yourself.</span>
        {onRetry && (
          <button type="button" onClick={onRetry} className="inline-flex shrink-0 items-center gap-1 font-medium hover:underline">
            <RefreshCw className="size-3.5" aria-hidden />
            Retry
          </button>
        )}
      </div>
    )
  }

  return (
    <div className="overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-card">
      <PreviewImage src={previewImage} onRemove={onRemoveImage} />
      <div className="flex items-center gap-2 px-3 py-2.5">
        <Favicon src={favicon} className="size-4" />
        <span className="truncate text-[13px] text-neutral-700">{siteName || domain}</span>
        {siteName && domain && siteName.toLowerCase() !== domain && <span className="truncate text-[12px] text-neutral-400">{domain}</span>}
      </div>
    </div>
  )
}

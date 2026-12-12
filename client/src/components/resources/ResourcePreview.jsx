import { useState } from 'react'
import { FileText } from 'lucide-react'
import Favicon from './Favicon'
import TypeIcon from './TypeIcon'
import { formatBytes, safeUrl } from '../../utils/format'
import cn from '../../utils/cn'

function ExternalImage({ src, alt, className, fallback }) {
  const [failed, setFailed] = useState(false)
  const url = safeUrl(src)
  if (!url || failed) return fallback
  return (
    <img
      src={url}
      alt={alt}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  )
}

/** The top area of a grid card. Each type shows something different. */
export default function ResourcePreview({ resource, className }) {
  const { type, metadata = {} } = resource
  const box = cn('relative aspect-[16/9] w-full overflow-hidden bg-neutral-100', className)

  if (type === 'link') {
    const fallback = (
      <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-b from-sky-50 to-white">
        <span className="flex size-10 items-center justify-center rounded-xl border border-neutral-200 bg-white shadow-card">
          <Favicon src={metadata.favicon} className="size-5" />
        </span>
        <span className="max-w-[80%] truncate text-[12px] text-neutral-500">{metadata.domain}</span>
      </div>
    )
    return (
      <div className={box}>
        <ExternalImage src={metadata.previewImage} alt="" className="h-full w-full object-cover" fallback={fallback} />
      </div>
    )
  }

  if (type === 'note') {
    return (
      <div className={cn(box, 'bg-amber-50/60 p-4')}>
        <p className="line-clamp-5 text-[12.5px] leading-relaxed whitespace-pre-line text-neutral-600">{resource.content}</p>
        <div aria-hidden className="absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-amber-50/90 to-transparent" />
      </div>
    )
  }

  if (type === 'image') {
    return (
      <div className={box}>
        <ExternalImage
          src={resource.fileUrl}
          alt={resource.title}
          className="h-full w-full object-cover"
          fallback={
            <div className="flex h-full items-center justify-center">
              <TypeIcon type="image" className="size-6" />
            </div>
          }
        />
      </div>
    )
  }

  // pdf
  return (
    <div className={cn(box, 'flex items-center justify-center bg-rose-50/60')}>
      <div className="flex h-[72%] aspect-[3/4] flex-col items-center justify-center gap-1.5 rounded-md border border-rose-100 bg-white shadow-card">
        <FileText className="size-6 text-rose-500" aria-hidden />
        <span className="text-[10px] font-semibold tracking-wider text-rose-500">PDF</span>
        {metadata.sizeBytes ? <span className="text-[10px] text-neutral-400">{formatBytes(metadata.sizeBytes)}</span> : null}
      </div>
    </div>
  )
}

import { useState } from 'react'
import { Globe } from 'lucide-react'
import { safeUrl } from '../../utils/format'
import cn from '../../utils/cn'

export default function Favicon({ src, className }) {
  const [failed, setFailed] = useState(false)
  const url = safeUrl(src)
  if (!url || failed) return <Globe className={cn('size-3.5 text-neutral-400', className)} aria-hidden />
  return (
    <img
      src={url}
      alt=""
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={cn('size-3.5 rounded-sm object-contain', className)}
    />
  )
}

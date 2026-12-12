import { useEffect, useState } from 'react'
import { Loader2 } from 'lucide-react'
import cn from '../../utils/cn'

export default function Spinner({ className, label = 'Loading' }) {
  return (
    <span role="status" className="inline-flex">
      <Loader2 className={cn('size-5 animate-spin text-neutral-400', className)} aria-hidden />
      <span className="sr-only">{label}</span>
    </span>
  )
}

/** Full-screen loader. If loading drags on, explain that the server may be starting up. */
export function FullPageSpinner() {
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    const id = setTimeout(() => setSlow(true), 4000)
    return () => clearTimeout(id)
  }, [])
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 px-6 text-center">
      <Spinner className="size-6" />
      {slow && (
        <p className="max-w-xs text-[13px] text-neutral-500" aria-live="polite">
          Waking up the server. On the free hosting plan this can take up to a minute after a quiet spell.
        </p>
      )}
    </div>
  )
}

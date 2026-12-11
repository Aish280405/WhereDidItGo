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

export function FullPageSpinner() {
  return (
    <div className="flex min-h-screen items-center justify-center">
      <Spinner className="size-6" />
    </div>
  )
}

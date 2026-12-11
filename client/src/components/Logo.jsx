import { Bookmark } from 'lucide-react'
import cn from '../utils/cn'

export default function Logo({ className, showText = true }) {
  return (
    <span className={cn('inline-flex items-center gap-2', className)}>
      <span className="flex size-7 items-center justify-center rounded-lg bg-accent-600 text-white">
        <Bookmark className="size-4" fill="currentColor" strokeWidth={0} aria-hidden />
      </span>
      {showText && <span className="text-[15px] font-semibold tracking-tight">WhereDidItGo</span>}
    </span>
  )
}

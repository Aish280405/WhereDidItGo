import cn from '../utils/cn'
import { initials } from '../utils/format'

export default function Avatar({ name, className }) {
  return (
    <span
      aria-hidden
      className={cn(
        'flex size-7 shrink-0 items-center justify-center rounded-full bg-accent-100 text-[11px] font-semibold text-accent-700',
        className,
      )}
    >
      {initials(name)}
    </span>
  )
}

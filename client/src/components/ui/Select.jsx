import { ChevronDown } from 'lucide-react'
import cn from '../../utils/cn'

/** Native select styled to match the inputs. Native keeps keyboard and mobile behaviour right. */
export default function Select({ value, onChange, options, className, 'aria-label': ariaLabel, ...props }) {
  // React only re-applies a controlled select's value when `value` changes. If options load
  // after the value is set, remount so the browser selects the matching option.
  const hasMatch = options.some((o) => o.value === value)
  return (
    <div className={cn('relative', className)}>
      <select
        key={hasMatch ? 'ready' : 'waiting'}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label={ariaLabel}
        className="h-8 w-full cursor-pointer appearance-none truncate rounded-lg border border-neutral-200 bg-white pr-8 pl-2.5 text-[13px] text-neutral-700 shadow-card hover:bg-neutral-50 focus:border-accent-500 focus:ring-3 focus:ring-accent-100 focus:outline-none"
        {...props}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 size-3.5 -translate-y-1/2 text-neutral-400" aria-hidden />
    </div>
  )
}

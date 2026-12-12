import { AlertCircle } from 'lucide-react'
import Button from './Button'
import cn from '../../utils/cn'
import { getErrorMessage } from '../../services/api'

export function EmptyState({ icon: Icon, title, description, action, className }) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center rounded-xl border border-dashed border-neutral-300 bg-white px-6 py-14 text-center',
        className,
      )}
    >
      {Icon && (
        <span className="flex size-10 items-center justify-center rounded-xl bg-neutral-100 text-neutral-500">
          <Icon className="size-5" aria-hidden />
        </span>
      )}
      <p className="mt-4 font-medium text-neutral-900">{title}</p>
      {description && <p className="mt-1 max-w-sm text-[13px] text-neutral-500">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

export function ErrorState({ error, onRetry, className }) {
  return (
    <div
      role="alert"
      className={cn('flex flex-col items-center justify-center rounded-xl border border-red-200 bg-red-50/50 px-6 py-12 text-center', className)}
    >
      <AlertCircle className="size-5 text-red-500" aria-hidden />
      <p className="mt-3 font-medium text-neutral-900">Couldn&rsquo;t load this</p>
      <p className="mt-1 text-[13px] text-neutral-600">{getErrorMessage(error)}</p>
      {onRetry && (
        <Button variant="secondary" size="sm" className="mt-4" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  )
}

export function Skeleton({ className }) {
  return <div aria-hidden className={cn('animate-pulse rounded-md bg-neutral-200/70', className)} />
}

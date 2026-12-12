import { RESOURCE_TYPES } from '../../utils/resourceTypes'
import cn from '../../utils/cn'

export default function TypeIcon({ type, className, boxed = false }) {
  const meta = RESOURCE_TYPES[type]
  if (!meta) return null
  const Icon = meta.icon
  if (!boxed) return <Icon className={cn('size-3.5', meta.text, className)} aria-hidden />
  return (
    <span className={cn('flex size-8 shrink-0 items-center justify-center rounded-lg', meta.bg, className)}>
      <Icon className={cn('size-4', meta.text)} aria-hidden />
    </span>
  )
}

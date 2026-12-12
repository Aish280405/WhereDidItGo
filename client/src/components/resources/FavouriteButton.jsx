import { Star } from 'lucide-react'
import cn from '../../utils/cn'

export default function FavouriteButton({ active, onClick, className, size = 'sm' }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      aria-label={active ? 'Remove from favourites' : 'Add to favourites'}
      title={active ? 'Remove from favourites' : 'Add to favourites'}
      className={cn(
        'rounded-md transition-colors focus-visible:outline-2 focus-visible:outline-accent-500',
        size === 'sm' ? 'p-1.5' : 'p-2',
        active ? 'text-amber-500 hover:text-amber-600' : 'text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700',
        className,
      )}
    >
      <Star className="size-4" fill={active ? 'currentColor' : 'none'} aria-hidden />
    </button>
  )
}

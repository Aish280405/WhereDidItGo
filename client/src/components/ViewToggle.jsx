import { LayoutGrid, List } from 'lucide-react'
import cn from '../utils/cn'

export default function ViewToggle({ view, onChange }) {
  const btn = (value, Icon, label) => (
    <button
      type="button"
      onClick={() => onChange(value)}
      aria-pressed={view === value}
      aria-label={label}
      title={label}
      className={cn(
        'flex h-7 w-7 items-center justify-center rounded-md transition-colors',
        view === value ? 'bg-white text-neutral-900 shadow-card' : 'text-neutral-500 hover:text-neutral-800',
      )}
    >
      <Icon className="size-4" aria-hidden />
    </button>
  )
  return (
    <div className="flex rounded-lg border border-neutral-200 bg-neutral-100 p-0.5">
      {btn('grid', LayoutGrid, 'Grid view')}
      {btn('list', List, 'List view')}
    </div>
  )
}

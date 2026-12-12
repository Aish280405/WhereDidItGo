import { useCallback, useRef, useState } from 'react'
import { MoreHorizontal } from 'lucide-react'
import useClickOutside from '../../hooks/useClickOutside'
import cn from '../../utils/cn'

/**
 * Small dropdown of actions. Items: { label, icon, onClick, href, danger }.
 * Items with href open in a new tab (used for external links and files).
 */
export default function Menu({ items, label = 'More actions', className }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  const close = useCallback(() => setOpen(false), [])
  useClickOutside(ref, close, open)

  const itemClass = (danger) =>
    cn(
      'flex w-full items-center gap-2 px-3 py-1.5 text-left text-[13px]',
      danger ? 'text-red-600 hover:bg-red-50' : 'text-neutral-700 hover:bg-neutral-50',
    )

  return (
    <div ref={ref} className={cn('relative', className)}>
      <button
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={(e) => {
          e.stopPropagation()
          setOpen((o) => !o)
        }}
        className="rounded-md p-1.5 text-neutral-400 transition-colors hover:bg-neutral-100 hover:text-neutral-700 focus-visible:outline-2 focus-visible:outline-accent-500"
      >
        <MoreHorizontal className="size-4" aria-hidden />
      </button>
      {open && (
        <div role="menu" className="absolute top-full right-0 z-30 mt-1 w-48 rounded-xl border border-neutral-200 bg-white py-1 shadow-pop">
          {items.filter(Boolean).map(({ label: itemLabel, icon: Icon, onClick, href, danger }) => {
            const content = (
              <>
                {Icon && <Icon className={cn('size-4', danger ? 'text-red-500' : 'text-neutral-400')} aria-hidden />}
                {itemLabel}
              </>
            )
            return href ? (
              <a key={itemLabel} role="menuitem" href={href} target="_blank" rel="noopener noreferrer" onClick={close} className={itemClass(danger)}>
                {content}
              </a>
            ) : (
              <button
                key={itemLabel}
                type="button"
                role="menuitem"
                onClick={() => {
                  close()
                  onClick()
                }}
                className={itemClass(danger)}
              >
                {content}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

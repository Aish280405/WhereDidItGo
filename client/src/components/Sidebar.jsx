import { NavLink } from 'react-router-dom'
import { Clock, Folder, FolderPlus, LayoutDashboard, Library, Settings, Star, X } from 'lucide-react'
import Logo from './Logo'
import useAsync from '../hooks/useAsync'
import useCollectionActions from '../hooks/useCollectionActions'
import useLibrary from '../hooks/useLibrary'
import { listCollections } from '../services/collection.service'
import cn from '../utils/cn'

const primary = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/library', label: 'Library', icon: Library },
  { to: '/favourites', label: 'Favourites', icon: Star },
  { to: '/recent', label: 'Recently added', icon: Clock },
  { to: '/collections', label: 'Collections', icon: Folder, end: true },
]

const SHOWN_COLLECTIONS = 8

function NavItem({ to, label, icon: Icon, end, onNavigate, count }) {
  return (
    <NavLink
      to={to}
      end={end}
      onClick={onNavigate}
      className={({ isActive }) =>
        cn(
          'flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13px] font-medium transition-colors',
          isActive ? 'bg-white text-neutral-900 shadow-card ring-1 ring-neutral-200' : 'text-neutral-600 hover:bg-neutral-200/60 hover:text-neutral-900',
        )
      }
    >
      {({ isActive }) => (
        <>
          <Icon className={cn('size-4 shrink-0', isActive ? 'text-accent-600' : 'text-neutral-400')} aria-hidden />
          <span className="truncate">{label}</span>
          {count != null && <span className="ml-auto text-[11.5px] font-normal text-neutral-400 tabular-nums">{count}</span>}
        </>
      )}
    </NavLink>
  )
}

export default function Sidebar({ open, onClose }) {
  const { version } = useLibrary()
  const collections = useAsync(({ signal }) => listCollections({ signal }), [version])
  const collectionActions = useCollectionActions()
  const list = collections.data ?? []

  return (
    <>
      {/* Mobile backdrop */}
      <div aria-hidden onClick={onClose} className={cn('fixed inset-0 z-30 bg-neutral-900/20 lg:hidden', open ? 'block' : 'hidden')} />
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-40 flex w-60 flex-col border-r border-neutral-200 bg-neutral-100 lg:bg-neutral-100/80 lg:backdrop-blur',
          'transition-transform duration-200 lg:translate-x-0',
          open ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        <div className="flex h-14 items-center justify-between px-4">
          <Logo />
          <button type="button" onClick={onClose} className="rounded-md p-1 text-neutral-500 hover:bg-neutral-200 lg:hidden" aria-label="Close menu">
            <X className="size-4" />
          </button>
        </div>

        <nav className="flex min-h-0 flex-1 flex-col px-3 py-2" aria-label="Main">
          <div className="flex flex-col gap-0.5">
            {primary.map((item) => (
              <NavItem key={item.to} {...item} onNavigate={onClose} />
            ))}
          </div>

          <div className="mt-6 flex min-h-0 flex-col">
            <div className="flex items-center justify-between px-2.5 pb-1">
              <span className="text-[11px] font-semibold tracking-wide text-neutral-400 uppercase">Your collections</span>
              <button
                type="button"
                onClick={collectionActions.openCreate}
                aria-label="New collection"
                title="New collection"
                className="-my-1 -mr-1.5 rounded-md p-1.5 text-neutral-400 hover:bg-neutral-200 hover:text-neutral-700"
              >
                <FolderPlus className="size-3.5" />
              </button>
            </div>
            <div className="flex min-h-0 flex-col gap-0.5 overflow-y-auto">
              {list.length === 0 && collections.data && <p className="px-2.5 py-1 text-[12px] text-neutral-400">None yet</p>}
              {list.slice(0, SHOWN_COLLECTIONS).map((c) => (
                <NavItem key={c._id} to={`/collections/${c._id}`} label={c.name} icon={Folder} count={c.resourceCount} onNavigate={onClose} />
              ))}
              {list.length > SHOWN_COLLECTIONS && (
                <NavLink to="/collections" onClick={onClose} className="px-2.5 py-1 text-[12px] text-neutral-500 hover:text-neutral-900">
                  View all {list.length}
                </NavLink>
              )}
            </div>
          </div>

          <div className="mt-auto flex flex-col gap-0.5 pt-4">
            <NavItem to="/settings" label="Settings" icon={Settings} onNavigate={onClose} />
          </div>
        </nav>
      </aside>
      {collectionActions.dialogs}
    </>
  )
}

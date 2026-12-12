import { NavLink } from 'react-router-dom'
import { LayoutDashboard, Library, Settings, X } from 'lucide-react'
import Logo from './Logo'
import cn from '../utils/cn'

// Favourites, Recently Added and Collections are added with their pages in Phase 9.
const primary = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/library', label: 'Library', icon: Library },
]
const secondary = [{ to: '/settings', label: 'Settings', icon: Settings }]

function NavItem({ to, label, icon: Icon, end, onNavigate }) {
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
          <Icon className={cn('size-4', isActive ? 'text-accent-600' : 'text-neutral-400')} aria-hidden />
          {label}
        </>
      )}
    </NavLink>
  )
}

export default function Sidebar({ open, onClose }) {
  return (
    <>
      {/* Mobile backdrop */}
      <div
        aria-hidden
        onClick={onClose}
        className={cn('fixed inset-0 z-30 bg-neutral-900/20 lg:hidden', open ? 'block' : 'hidden')}
      />
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-40 flex w-60 flex-col border-r border-neutral-200 bg-neutral-100/80 backdrop-blur',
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

        <nav className="flex flex-1 flex-col gap-0.5 px-3 py-2" aria-label="Main">
          {primary.map((item) => (
            <NavItem key={item.to} {...item} onNavigate={onClose} />
          ))}
          <div className="mt-auto flex flex-col gap-0.5 pt-4">
            {secondary.map((item) => (
              <NavItem key={item.to} {...item} onNavigate={onClose} />
            ))}
          </div>
        </nav>
      </aside>
    </>
  )
}

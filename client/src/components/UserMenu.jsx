import { useCallback, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ChevronDown, LogOut, Settings } from 'lucide-react'
import toast from 'react-hot-toast'
import Avatar from './Avatar'
import useAuth from '../hooks/useAuth'
import useClickOutside from '../hooks/useClickOutside'

export default function UserMenu() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  const close = useCallback(() => setOpen(false), [])
  useClickOutside(ref, close, open)

  async function onLogout() {
    close()
    await logout()
    toast.success('Logged out')
    navigate('/login', { replace: true })
  }

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="flex items-center gap-2 rounded-lg py-1 pr-1.5 pl-1 text-neutral-700 transition-colors hover:bg-neutral-100 focus-visible:outline-2 focus-visible:outline-accent-500"
      >
        <Avatar name={user.name} />
        <span className="hidden max-w-32 truncate text-[13px] font-medium sm:block">{user.name}</span>
        <ChevronDown className="size-3.5 text-neutral-400" aria-hidden />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 z-30 mt-1.5 w-56 overflow-hidden rounded-xl border border-neutral-200 bg-white py-1 shadow-pop"
        >
          <div className="border-b border-neutral-100 px-3 py-2.5">
            <p className="truncate text-[13px] font-medium">{user.name}</p>
            <p className="truncate text-[12px] text-neutral-500">{user.email}</p>
          </div>
          <Link
            to="/settings"
            role="menuitem"
            onClick={close}
            className="flex items-center gap-2 px-3 py-2 text-[13px] text-neutral-700 hover:bg-neutral-50"
          >
            <Settings className="size-4 text-neutral-400" aria-hidden />
            Settings
          </Link>
          <button
            type="button"
            role="menuitem"
            onClick={onLogout}
            className="flex w-full items-center gap-2 px-3 py-2 text-left text-[13px] text-neutral-700 hover:bg-neutral-50"
          >
            <LogOut className="size-4 text-neutral-400" aria-hidden />
            Log out
          </button>
        </div>
      )}
    </div>
  )
}

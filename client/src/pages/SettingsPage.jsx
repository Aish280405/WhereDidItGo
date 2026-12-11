import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { LogOut } from 'lucide-react'
import toast from 'react-hot-toast'
import Avatar from '../components/Avatar'
import Button from '../components/ui/Button'
import useAuth from '../hooks/useAuth'
import { formatDate } from '../utils/format'

function Row({ label, children }) {
  return (
    <div className="flex flex-col gap-1 px-5 py-4 sm:flex-row sm:items-center sm:gap-6">
      <dt className="w-40 shrink-0 text-[13px] text-neutral-500">{label}</dt>
      <dd className="text-sm text-neutral-900">{children}</dd>
    </div>
  )
}

export default function SettingsPage() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [loggingOut, setLoggingOut] = useState(false)

  async function onLogout() {
    setLoggingOut(true)
    await logout()
    toast.success('Logged out')
    navigate('/login', { replace: true })
  }

  return (
    <div className="max-w-2xl">
      <h1 className="text-xl font-semibold tracking-tight">Settings</h1>
      <p className="mt-1 text-neutral-500">Your account details.</p>

      <section className="mt-8 rounded-xl border border-neutral-200 bg-white shadow-card">
        <div className="flex items-center gap-3 border-b border-neutral-100 px-5 py-4">
          <Avatar name={user.name} className="size-10 text-sm" />
          <div className="min-w-0">
            <p className="truncate font-medium">{user.name}</p>
            <p className="truncate text-[13px] text-neutral-500">{user.email}</p>
          </div>
        </div>
        <dl className="divide-y divide-neutral-100">
          <Row label="Name">{user.name}</Row>
          <Row label="Email">{user.email}</Row>
          <Row label="Member since">{formatDate(user.createdAt)}</Row>
        </dl>
      </section>

      <section className="mt-6 flex flex-col gap-3 rounded-xl border border-neutral-200 bg-white px-5 py-4 shadow-card sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm font-medium">Log out</p>
          <p className="text-[13px] text-neutral-500">End your session on this device.</p>
        </div>
        <Button variant="secondary" onClick={onLogout} loading={loggingOut}>
          <LogOut className="size-4" aria-hidden />
          Log out
        </Button>
      </section>
    </div>
  )
}

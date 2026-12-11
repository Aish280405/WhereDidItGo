import useAuth from '../hooks/useAuth'

// Replaced with the full dashboard (stats, recent items, collections) in Phase 7.
export default function DashboardPage() {
  const { user } = useAuth()
  return (
    <div>
      <h1 className="text-xl font-semibold tracking-tight">Good to see you, {user.name.split(' ')[0]}</h1>
      <p className="mt-1 text-neutral-500">Save it now. Find it when you need it.</p>
    </div>
  )
}

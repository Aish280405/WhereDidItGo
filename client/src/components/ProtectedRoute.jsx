import { Navigate, Outlet, useLocation } from 'react-router-dom'
import useAuth from '../hooks/useAuth'
import { FullPageSpinner } from './ui/Spinner'
import ServerUnreachable from './ServerUnreachable'

/** Renders child routes only for logged-in users; otherwise sends them to /login and back afterwards. */
export default function ProtectedRoute() {
  const { status } = useAuth()
  const location = useLocation()

  if (status === 'loading') return <FullPageSpinner />
  if (status === 'unreachable') return <ServerUnreachable />
  if (status !== 'authenticated') return <Navigate to="/login" replace state={{ from: location }} />
  return <Outlet />
}

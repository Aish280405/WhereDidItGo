import { Navigate, Outlet, useLocation } from 'react-router-dom'
import useAuth from '../hooks/useAuth'
import { FullPageSpinner } from './ui/Spinner'
import ServerUnreachable from './ServerUnreachable'

/**
 * Login and register pages: logged-in users go straight to the app.
 * After logging in, this also runs, so it must send users to the page they
 * originally asked for, the same place the login page navigates to.
 */
export default function PublicOnlyRoute() {
  const { status } = useAuth()
  const location = useLocation()
  if (status === 'loading') return <FullPageSpinner />
  if (status === 'unreachable') return <ServerUnreachable />
  if (status === 'authenticated') return <Navigate to={location.state?.from?.pathname ?? '/'} replace />
  return <Outlet />
}

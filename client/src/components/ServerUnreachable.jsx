import { CloudOff } from 'lucide-react'
import Button from './ui/Button'
import useAuth from '../hooks/useAuth'

/** Shown when a saved session can't be checked because the API didn't answer. */
export default function ServerUnreachable() {
  const { retrySession, logout } = useAuth()
  return (
    <div className="flex min-h-screen items-center justify-center px-6">
      <div className="max-w-sm text-center">
        <span className="mx-auto flex size-10 items-center justify-center rounded-xl bg-neutral-100 text-neutral-500">
          <CloudOff className="size-5" aria-hidden />
        </span>
        <h1 className="mt-4 font-semibold">Can&rsquo;t reach the server</h1>
        <p className="mt-1 text-[13px] text-neutral-500">Check your connection. If the server was asleep it may need another moment to start.</p>
        <div className="mt-5 flex justify-center gap-2">
          <Button onClick={retrySession}>Try again</Button>
          <Button variant="ghost" onClick={logout}>
            Log out
          </Button>
        </div>
      </div>
    </div>
  )
}

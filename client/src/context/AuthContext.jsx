import { useCallback, useEffect, useMemo, useState } from 'react'
import toast from 'react-hot-toast'
import { AuthContext } from './auth-context'
import { AUTH_EXPIRED_EVENT, tokenStore } from '../services/api'
import * as authApi from '../services/auth.service'

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  // "loading" until we know whether a stored token is still valid
  const [status, setStatus] = useState(() => (tokenStore.get() ? 'loading' : 'guest'))

  useEffect(() => {
    if (!tokenStore.get()) return
    let cancelled = false
    authApi
      .fetchMe()
      .then((me) => {
        if (cancelled) return
        setUser(me)
        setStatus('authenticated')
      })
      .catch(() => {
        if (cancelled) return
        tokenStore.clear()
        setUser(null)
        setStatus('guest')
      })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    const onExpired = () => {
      setUser(null)
      setStatus('guest')
      toast.error('Your session has expired. Please log in again.', { id: 'session-expired' })
    }
    window.addEventListener(AUTH_EXPIRED_EVENT, onExpired)
    return () => window.removeEventListener(AUTH_EXPIRED_EVENT, onExpired)
  }, [])

  const startSession = useCallback(({ user: nextUser, token }) => {
    tokenStore.set(token)
    setUser(nextUser)
    setStatus('authenticated')
    return nextUser
  }, [])

  const login = useCallback(async (credentials) => startSession(await authApi.login(credentials)), [startSession])
  const register = useCallback(async (details) => startSession(await authApi.register(details)), [startSession])

  const logout = useCallback(async () => {
    try {
      await authApi.logout()
    } catch {
      // The local session is cleared either way.
    }
    tokenStore.clear()
    setUser(null)
    setStatus('guest')
  }, [])

  const value = useMemo(
    () => ({ user, status, isAuthenticated: status === 'authenticated', login, register, logout }),
    [user, status, login, register, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

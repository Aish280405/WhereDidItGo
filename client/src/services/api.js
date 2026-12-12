import axios from 'axios'

export const TOKEN_KEY = 'wdig.token'
export const AUTH_EXPIRED_EVENT = 'wdig:auth-expired'

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
}

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  // Generous because a sleeping free-tier server can take most of a minute to start.
  timeout: 60000,
})

api.interceptors.request.use((config) => {
  const token = tokenStore.get()
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

// A 401 on any request except login/register means the session is no longer valid.
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const url = error.config?.url ?? ''
    const isCredentialCheck = url.includes('/auth/login') || url.includes('/auth/register')
    if (error.response?.status === 401 && !isCredentialCheck && tokenStore.get()) {
      tokenStore.clear()
      window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT))
    }
    return Promise.reject(error)
  },
)

/** Human-readable message for any API or network error. */
export function getErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  if (error?.response?.data?.error?.message) return error.response.data.error.message
  if (error?.code === 'ECONNABORTED') return 'The request timed out. Please try again.'
  if (error?.request && !error.response) return 'Cannot reach the server. Check your connection.'
  return fallback
}

/** Server field errors as { field: message }, for showing next to form inputs. */
export function getFieldErrors(error) {
  const details = error?.response?.data?.error?.details
  if (!Array.isArray(details)) return {}
  return Object.fromEntries(details.filter((d) => d.field).map((d) => [d.field, d.message]))
}

export default api

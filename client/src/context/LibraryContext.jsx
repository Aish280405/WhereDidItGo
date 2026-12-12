import { useCallback, useMemo, useState } from 'react'
import { LibraryContext } from './library-context'

/**
 * Tells pages that resources or collections changed somewhere else in the app
 * (for example after deleting from a card), so they refetch from the API.
 */
export function LibraryProvider({ children }) {
  const [version, setVersion] = useState(0)
  const notifyChange = useCallback(() => setVersion((v) => v + 1), [])
  const value = useMemo(() => ({ version, notifyChange }), [version, notifyChange])
  return <LibraryContext.Provider value={value}>{children}</LibraryContext.Provider>
}

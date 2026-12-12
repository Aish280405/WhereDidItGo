import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * Run an async loader whenever deps change. Earlier requests are aborted, so a slow
 * response can never overwrite a newer one (important for search-as-you-type).
 * Previous data stays visible while the next request loads.
 *
 * Returns { data, error, loading, reload, setData }.
 */
export default function useAsync(loader, deps) {
  const [nonce, setNonce] = useState(0)
  const key = JSON.stringify([...deps, nonce])
  // `key` records which request the stored result belongs to; loading is derived from it.
  const [state, setState] = useState({ key: null, data: undefined, error: null })

  const loaderRef = useRef(loader)
  useEffect(() => {
    loaderRef.current = loader
  })

  useEffect(() => {
    const controller = new AbortController()
    loaderRef
      .current({ signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) setState({ key, data, error: null })
      })
      .catch((error) => {
        if (controller.signal.aborted || error?.code === 'ERR_CANCELED') return
        setState((s) => ({ ...s, key, error }))
      })
    return () => controller.abort()
  }, [key])

  const reload = useCallback(() => setNonce((n) => n + 1), [])
  const setData = useCallback((update) => {
    setState((s) => ({ ...s, data: typeof update === 'function' ? update(s.data) : update }))
  }, [])

  return { data: state.data, error: state.key === key ? state.error : null, loading: state.key !== key, reload, setData }
}

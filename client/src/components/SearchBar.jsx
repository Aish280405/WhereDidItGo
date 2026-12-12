import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { Search, X } from 'lucide-react'
import useDebounce from '../hooks/useDebounce'
import useMediaQuery from '../hooks/useMediaQuery'

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)

/**
 * Global search. Typing updates /library?q=… after a short pause, so results come from
 * the server as you type. On the library page it keeps the other active filters.
 */
export default function SearchBar() {
  const location = useLocation()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const onLibrary = location.pathname === '/library'
  const urlQuery = onLibrary ? (params.get('q') ?? '') : ''

  const [value, setValue] = useState(urlQuery)
  const debounced = useDebounce(value, 300)
  const inputRef = useRef(null)
  const wide = useMediaQuery('(min-width: 768px)')

  // Follow URL changes made elsewhere (back button, clicking a tag, leaving the library).
  // Adjusting state during render avoids an extra effect pass.
  const [prevUrlQuery, setPrevUrlQuery] = useState(urlQuery)
  if (urlQuery !== prevUrlQuery) {
    setPrevUrlQuery(urlQuery)
    if (value.trim() !== urlQuery.trim()) setValue(urlQuery)
  }

  function go(raw) {
    const q = raw.trim()
    if (q === urlQuery.trim() && onLibrary) return
    if (!q && !onLibrary) return
    const next = onLibrary ? new URLSearchParams(params) : new URLSearchParams()
    if (q) next.set('q', q)
    else next.delete('q')
    next.delete('page')
    // Replace while typing on the library so Back doesn't step through every keystroke.
    navigate({ pathname: '/library', search: next.toString() }, { replace: onLibrary })
  }

  useEffect(() => {
    go(debounced)
    // Only react to the debounced text; `go` reads the latest location itself.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced])

  // "/" or Cmd/Ctrl+K focuses search from anywhere.
  useEffect(() => {
    function onKey(e) {
      const typing = ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName) || document.activeElement?.isContentEditable
      if ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !typing)) {
        e.preventDefault()
        inputRef.current?.focus()
        inputRef.current?.select()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  return (
    <form
      role="search"
      className="relative w-full max-w-xl"
      onSubmit={(e) => {
        e.preventDefault()
        go(value)
      }}
    >
      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-neutral-400" aria-hidden />
      <input
        ref={inputRef}
        type="search"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            setValue('')
            e.currentTarget.blur()
          }
        }}
        placeholder={wide ? 'Search your library…  try #tag or site:github.com' : 'Search…'}
        aria-label="Search your library"
        className="h-9 w-full rounded-lg border border-neutral-200 bg-white pr-16 pl-9 text-sm shadow-card placeholder:text-neutral-400 focus:border-accent-500 focus:ring-3 focus:ring-accent-100 focus:outline-none [&::-webkit-search-cancel-button]:hidden"
      />
      <div className="absolute top-1/2 right-2 flex -translate-y-1/2 items-center gap-1">
        {value ? (
          <button
            type="button"
            onClick={() => {
              setValue('')
              inputRef.current?.focus()
            }}
            aria-label="Clear search"
            className="-mr-1 rounded-md p-1.5 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700"
          >
            <X className="size-4" />
          </button>
        ) : (
          <kbd className="hidden rounded border border-neutral-200 bg-neutral-50 px-1.5 text-[11px] font-medium text-neutral-400 sm:inline">
            {isMac ? '⌘K' : 'Ctrl K'}
          </kbd>
        )}
      </div>
    </form>
  )
}

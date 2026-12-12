import { Fragment, useMemo } from 'react'

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Highlight search words in text. Ignores #tag and site: operators. */
export default function Highlight({ text = '', query = '' }) {
  const pattern = useMemo(() => {
    const words = query
      .split(/\s+/)
      .filter((w) => w && !w.startsWith('#') && !w.toLowerCase().startsWith('site:'))
      .map(escape)
    return words.length ? new RegExp(`(${words.join('|')})`, 'gi') : null
  }, [query])

  if (!pattern) return text
  return text.split(pattern).map((part, i) =>
    i % 2 === 1 ? (
      <mark key={i} className="rounded-sm bg-accent-100 px-0.5 text-inherit">
        {part}
      </mark>
    ) : (
      <Fragment key={i}>{part}</Fragment>
    ),
  )
}

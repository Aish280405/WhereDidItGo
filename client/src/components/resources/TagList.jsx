import { Link } from 'react-router-dom'
import cn from '../../utils/cn'

/** Tags link to the library filtered by that tag. */
export default function TagList({ tags = [], max = 3, className }) {
  if (!tags.length) return null
  const shown = tags.slice(0, max)
  const extra = tags.length - shown.length
  return (
    <ul className={cn('relative z-10 flex flex-wrap items-center gap-1', className)}>
      {shown.map((tag) => (
        <li key={tag}>
          <Link
            to={`/library?tags=${encodeURIComponent(tag)}`}
            className="inline-flex rounded-md bg-neutral-100 px-1.5 py-0.5 text-[11.5px] text-neutral-600 hover:bg-neutral-200 hover:text-neutral-900"
          >
            #{tag}
          </Link>
        </li>
      ))}
      {extra > 0 && <li className="text-[11.5px] text-neutral-400">+{extra}</li>}
    </ul>
  )
}

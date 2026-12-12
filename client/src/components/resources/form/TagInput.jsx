import { useId, useState } from 'react'
import { X } from 'lucide-react'
import cn from '../../../utils/cn'

const MAX_TAGS = 20
const MAX_LENGTH = 40

/** Type a tag and press Enter or comma. Backspace on an empty input removes the last tag. */
export default function TagInput({ value, onChange, error }) {
  const id = useId()
  const [draft, setDraft] = useState('')
  const [localError, setLocalError] = useState('')

  function commit(raw = draft) {
    const parts = raw.split(',').map((t) => t.trim().replace(/^#/, '').toLowerCase()).filter(Boolean)
    if (!parts.length) return setDraft('')
    const next = [...value]
    for (const tag of parts) {
      if (tag.length > MAX_LENGTH) return setLocalError(`Tags must be ${MAX_LENGTH} characters or fewer`)
      if (!next.includes(tag)) next.push(tag)
    }
    if (next.length > MAX_TAGS) return setLocalError(`You can add up to ${MAX_TAGS} tags`)
    setLocalError('')
    onChange(next)
    setDraft('')
  }

  const shownError = localError || error

  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-[13px] font-medium text-neutral-700">
        Tags
      </label>
      <div
        className={cn(
          'flex min-h-9 flex-wrap items-center gap-1 rounded-lg border border-neutral-200 bg-white px-1.5 py-1 shadow-card',
          'focus-within:border-accent-500 focus-within:ring-3 focus-within:ring-accent-100',
          shownError && 'border-red-400',
        )}
      >
        {value.map((tag) => (
          <span key={tag} className="inline-flex items-center gap-0.5 rounded-md bg-neutral-100 py-0.5 pr-0.5 pl-1.5 text-[12px] text-neutral-700">
            #{tag}
            <button
              type="button"
              onClick={() => onChange(value.filter((t) => t !== tag))}
              aria-label={`Remove tag ${tag}`}
              className="rounded p-0.5 text-neutral-400 hover:bg-neutral-200 hover:text-neutral-700"
            >
              <X className="size-3" />
            </button>
          </span>
        ))}
        <input
          id={id}
          value={draft}
          onChange={(e) => {
            setLocalError('')
            if (e.target.value.includes(',')) commit(e.target.value)
            else setDraft(e.target.value)
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              commit()
            } else if (e.key === 'Backspace' && !draft && value.length) {
              onChange(value.slice(0, -1))
            }
          }}
          onBlur={() => commit()}
          placeholder={value.length ? '' : 'Add tags, press Enter'}
          aria-describedby={shownError ? `${id}-error` : undefined}
          className="h-6 min-w-24 flex-1 border-0 bg-transparent px-1 text-sm placeholder:text-neutral-400 focus:outline-none"
        />
      </div>
      {shownError && (
        <p id={`${id}-error`} className="mt-1.5 text-[13px] text-red-600">
          {shownError}
        </p>
      )}
    </div>
  )
}

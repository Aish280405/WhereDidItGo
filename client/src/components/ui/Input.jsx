import { forwardRef, useId } from 'react'
import cn from '../../utils/cn'

export const inputClass =
  'block w-full rounded-lg border border-neutral-200 bg-white px-3 text-sm text-neutral-900 shadow-card ' +
  'placeholder:text-neutral-400 transition-colors ' +
  'focus:border-accent-500 focus:outline-none focus:ring-3 focus:ring-accent-100 ' +
  'disabled:bg-neutral-50 disabled:text-neutral-500'

/** Labelled input with an inline error message. */
const Input = forwardRef(function Input({ label, error, hint, className, id, ...props }, ref) {
  const autoId = useId()
  const inputId = id ?? autoId
  const describedBy = error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined

  return (
    <div className={className}>
      {label && (
        <label htmlFor={inputId} className="mb-1.5 block text-[13px] font-medium text-neutral-700">
          {label}
        </label>
      )}
      <input
        ref={ref}
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={cn(inputClass, 'h-9', error && 'border-red-400 focus:border-red-500 focus:ring-red-100')}
        {...props}
      />
      {error ? (
        <p id={`${inputId}-error`} className="mt-1.5 text-[13px] text-red-600">
          {error}
        </p>
      ) : (
        hint && (
          <p id={`${inputId}-hint`} className="mt-1.5 text-[13px] text-neutral-500">
            {hint}
          </p>
        )
      )}
    </div>
  )
})

export default Input

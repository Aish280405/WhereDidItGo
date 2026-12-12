import { forwardRef, useId } from 'react'
import cn from '../../utils/cn'
import { inputClass } from './Input'

const Textarea = forwardRef(function Textarea({ label, error, hint, className, id, rows = 4, ...props }, ref) {
  const autoId = useId()
  const inputId = id ?? autoId
  return (
    <div className={className}>
      {label && (
        <label htmlFor={inputId} className="mb-1.5 block text-[13px] font-medium text-neutral-700">
          {label}
        </label>
      )}
      <textarea
        ref={ref}
        id={inputId}
        rows={rows}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${inputId}-error` : undefined}
        className={cn(inputClass, 'resize-y py-2 leading-relaxed', error && 'border-red-400 focus:border-red-500 focus:ring-red-100')}
        {...props}
      />
      {error ? (
        <p id={`${inputId}-error`} className="mt-1.5 text-[13px] text-red-600">
          {error}
        </p>
      ) : (
        hint && <p className="mt-1.5 text-[13px] text-neutral-500">{hint}</p>
      )}
    </div>
  )
})

export default Textarea

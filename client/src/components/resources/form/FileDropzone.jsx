import { useCallback, useId, useRef, useState } from 'react'
import { FileText, UploadCloud, X } from 'lucide-react'
import { ACCEPT } from '../../../utils/files'
import { formatBytes } from '../../../utils/format'
import cn from '../../../utils/cn'

/** Click, drag-and-drop or (for images) paste a file. */
export default function FileDropzone({ type, file, onFile, error, disabled }) {
  const inputId = useId()
  const inputRef = useRef(null)
  const [dragging, setDragging] = useState(false)
  // React 19 ref callbacks can return a cleanup, so the object URL lives exactly as long as the <img>.
  const previewRef = useCallback(
    (img) => {
      if (!img || !file) return
      const url = URL.createObjectURL(file)
      img.src = url
      return () => URL.revokeObjectURL(url)
    },
    [file],
  )

  const label = type === 'pdf' ? 'PDF' : 'image'

  if (file) {
    return (
      <div>
        <div className="flex items-center gap-3 rounded-xl border border-neutral-200 bg-neutral-50 p-3">
          {type === 'image' ? (
            <img ref={previewRef} alt="" className="size-14 shrink-0 rounded-lg border border-neutral-200 object-cover" />
          ) : (
            <span className="flex size-14 shrink-0 items-center justify-center rounded-lg border border-rose-100 bg-white">
              <FileText className="size-6 text-rose-500" aria-hidden />
            </span>
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-medium text-neutral-800">{file.name}</p>
            <p className="text-[12px] text-neutral-500">{formatBytes(file.size)}</p>
          </div>
          {!disabled && (
            <button type="button" onClick={() => onFile(null)} aria-label="Remove file" className="rounded-md p-1.5 text-neutral-400 hover:bg-neutral-200 hover:text-neutral-700">
              <X className="size-4" />
            </button>
          )}
        </div>
        {error && <p className="mt-1.5 text-[13px] text-red-600">{error}</p>}
      </div>
    )
  }

  return (
    <div>
      <label
        htmlFor={inputId}
        onDragOver={(e) => {
          e.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDragging(false)
          const dropped = e.dataTransfer.files?.[0]
          if (dropped) onFile(dropped)
        }}
        className={cn(
          'flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed px-6 py-8 text-center transition-colors',
          dragging ? 'border-accent-500 bg-accent-50' : 'border-neutral-300 bg-neutral-50 hover:bg-neutral-100/70',
          error && 'border-red-300',
        )}
      >
        <UploadCloud className={cn('size-6', dragging ? 'text-accent-600' : 'text-neutral-400')} aria-hidden />
        <span className="text-[13px] text-neutral-700">
          <span className="font-medium text-accent-600">Choose {type === 'pdf' ? 'a PDF' : 'an image'}</span> or drag it here
        </span>
        <span className="text-[12px] text-neutral-500">
          {type === 'pdf' ? 'PDF' : 'JPEG, PNG, GIF or WebP'}, up to 10 MB{type === 'image' ? '. You can also paste a screenshot.' : ''}
        </span>
      </label>
      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept={ACCEPT[type].join(',')}
        className="sr-only"
        aria-label={`Choose ${label}`}
        onChange={(e) => {
          const picked = e.target.files?.[0]
          if (picked) onFile(picked)
          e.target.value = ''
        }}
      />
      {error && <p className="mt-1.5 text-[13px] text-red-600">{error}</p>}
    </div>
  )
}

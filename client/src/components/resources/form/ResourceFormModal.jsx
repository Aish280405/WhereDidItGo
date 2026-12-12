import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import FileDropzone from './FileDropzone'
import TagInput from './TagInput'
import Button from '../../ui/Button'
import Input from '../../ui/Input'
import Modal from '../../ui/Modal'
import Select from '../../ui/Select'
import Textarea from '../../ui/Textarea'
import useAsync from '../../../hooks/useAsync'
import useAuth from '../../../hooks/useAuth'
import useLibrary from '../../../hooks/useLibrary'
import { createResource, updateResource, uploadResource } from '../../../services/resource.service'
import { listCollections } from '../../../services/collection.service'
import { getErrorMessage, getFieldErrors } from '../../../services/api'
import { RESOURCE_TYPES, TYPE_KEYS } from '../../../utils/resourceTypes'
import { typeForFile, validateFile } from '../../../utils/files'
import { safeUrl } from '../../../utils/format'
import cn from '../../../utils/cn'

const EMPTY = { url: '', title: '', description: '', content: '', tags: [], collectionId: '', isFavourite: false, file: null }

function fromResource(r) {
  return {
    ...EMPTY,
    url: r.url ?? '',
    title: r.title ?? '',
    description: r.description ?? '',
    content: r.content ?? '',
    tags: [...(r.tags ?? [])],
    collectionId: r.collectionId?._id ?? r.collectionId ?? '',
    isFavourite: r.isFavourite,
  }
}

function validate(type, form, isEdit) {
  const e = {}
  if (form.title.length > 200) e.title = 'Title must be 200 characters or fewer'
  if (form.description.length > 1000) e.description = 'Description must be 1000 characters or fewer'
  if (type === 'link') {
    if (!form.url.trim()) e.url = 'Paste the website address'
    else if (!safeUrl(form.url.trim())) e.url = 'Enter a full address starting with http:// or https://'
  }
  if (type === 'note') {
    if (!form.title.trim()) e.title = 'Give the note a title'
    if (!form.content.trim()) e.content = 'Write something in the note'
    else if (form.content.length > 50000) e.content = 'Notes can be up to 50,000 characters'
  }
  if (isEdit && !form.title.trim()) e.title = 'Title is required'
  if (!isEdit && (type === 'image' || type === 'pdf')) {
    const fileError = validateFile(form.file, type)
    if (fileError) e.file = fileError
  }
  return e
}

/** Only send fields that changed, so editing one field never overwrites another. */
function changedFields(type, form, original) {
  const before = fromResource(original)
  const out = {}
  for (const key of ['title', 'description']) if (form[key].trim() !== before[key]) out[key] = form[key].trim()
  if (form.tags.join() !== before.tags.join()) out.tags = form.tags
  if (form.collectionId !== before.collectionId) out.collectionId = form.collectionId || null
  if (type === 'link' && form.url.trim() !== before.url) out.url = form.url.trim()
  if (type === 'note' && form.content !== before.content) out.content = form.content
  return out
}

/**
 * Add or edit a resource. In create mode the user picks the type;
 * in edit mode the type is fixed and only changed fields are sent.
 */
export default function ResourceFormModal({ open, mode, initialType = 'link', defaults, resource, onClose, onSaved }) {
  const isEdit = mode === 'edit'
  const { version, notifyChange } = useLibrary()
  const [type, setType] = useState(initialType)
  const [form, setForm] = useState(EMPTY)
  const [errors, setErrors] = useState({})
  const [submitting, setSubmitting] = useState(false)
  const [progress, setProgress] = useState(null)
  // This dialog is mounted for the whole app, including before login, so load collections
  // once a user is signed in and again whenever the library changes.
  const userId = useAuth().user?._id
  const collections = useAsync(({ signal }) => (userId ? listCollections({ signal }) : Promise.resolve([])), [version, userId])

  // Reset whenever the dialog opens. Opening is an event from outside this component,
  // so this is the one place an effect is the right tool.
  const [openedFor, setOpenedFor] = useState(null)
  const openKey = open ? `${mode}:${resource?._id ?? initialType}` : null
  if (openKey !== openedFor) {
    setOpenedFor(openKey)
    if (open) {
      setType(isEdit ? resource.type : initialType)
      setForm(isEdit ? fromResource(resource) : { ...EMPTY, ...defaults })
      setErrors({})
      setProgress(null)
      setSubmitting(false)
    }
  }

  const set = (field) => (value) => {
    setForm((f) => ({ ...f, [field]: value }))
    setErrors((e) => ({ ...e, [field]: undefined, form: undefined }))
  }
  const onInput = (field) => (e) => set(field)(e.target.value)

  function onFile(file) {
    let fileError
    if (file) {
      // Picking a PDF on the Image tab (or the reverse) switches tabs instead of failing.
      const detected = typeForFile(file)
      if (detected && detected !== type) setType(detected)
      fileError = validateFile(file, detected ?? type) || undefined
    }
    setForm((f) => ({ ...f, file }))
    setErrors((e) => ({ ...e, file: fileError, form: undefined }))
  }

  // Paste a screenshot straight into the Image tab.
  useEffect(() => {
    if (!open || isEdit || type !== 'image') return
    function onPaste(e) {
      const item = [...(e.clipboardData?.items ?? [])].find((i) => i.kind === 'file' && i.type.startsWith('image/'))
      const file = item?.getAsFile()
      if (!file) return
      e.preventDefault()
      const ext = file.type.split('/')[1] || 'png'
      onFile(new File([file], file.name && file.name !== 'image.png' ? file.name : `Pasted image ${new Date().toLocaleString()}.${ext}`, { type: file.type }))
    }
    document.addEventListener('paste', onPaste)
    return () => document.removeEventListener('paste', onPaste)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, isEdit, type])

  async function onSubmit(e) {
    e.preventDefault()
    const clientErrors = validate(type, form, isEdit)
    setErrors(clientErrors)
    if (Object.keys(clientErrors).length) return

    const common = {
      title: form.title.trim() || undefined,
      description: form.description.trim() || undefined,
      tags: form.tags,
      collectionId: form.collectionId || null,
      isFavourite: form.isFavourite,
    }

    setSubmitting(true)
    try {
      let saved
      if (isEdit) {
        const changes = changedFields(type, form, resource)
        if (!Object.keys(changes).length) {
          onClose()
          return
        }
        saved = await updateResource(resource._id, changes)
        toast.success('Changes saved')
      } else if (type === 'link') {
        saved = await createResource({ type, url: form.url.trim(), ...common })
      } else if (type === 'note') {
        saved = await createResource({ type, content: form.content, ...common })
      } else {
        setProgress(0)
        saved = await uploadResource({ file: form.file, ...common }, { onProgress: setProgress })
      }
      if (!isEdit) toast.success(`Saved “${saved.title}”`)
      notifyChange()
      onSaved?.(saved)
      onClose()
    } catch (err) {
      const fieldErrors = getFieldErrors(err)
      setErrors({ ...fieldErrors, form: Object.keys(fieldErrors).length ? undefined : getErrorMessage(err) })
      setProgress(null)
    } finally {
      setSubmitting(false)
    }
  }

  const collectionOptions = [
    { value: '', label: 'No collection' },
    ...(collections.data ?? []).map((c) => ({ value: c._id, label: c.name })),
  ]
  const isFile = type === 'image' || type === 'pdf'
  const submitLabel = isEdit ? 'Save changes' : isFile ? 'Upload' : 'Save'

  return (
    <Modal
      open={open}
      onClose={onClose}
      dismissible={!submitting}
      title={isEdit ? `Edit ${RESOURCE_TYPES[type].label.toLowerCase()}` : 'Add to your library'}
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" form="resource-form" loading={submitting}>
            {progress !== null && progress < 100 ? `Uploading ${progress}%` : submitLabel}
          </Button>
        </>
      }
    >
      {!isEdit && (
        <div className="mb-5 grid grid-cols-4 gap-1 rounded-xl bg-neutral-100 p-1" role="tablist" aria-label="Resource type">
          {TYPE_KEYS.map((key) => {
            const meta = RESOURCE_TYPES[key]
            const Icon = meta.icon
            const active = type === key
            return (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={active}
                disabled={submitting}
                onClick={() => {
                  setType(key)
                  setErrors({})
                  if (form.file && typeForFile(form.file) !== key) set('file')(null)
                }}
                className={cn(
                  'flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-[13px] font-medium transition-colors',
                  active ? 'bg-white text-neutral-900 shadow-card' : 'text-neutral-500 hover:text-neutral-800',
                )}
              >
                <Icon className={cn('size-4', active ? meta.text : 'text-neutral-400')} aria-hidden />
                {meta.label}
              </button>
            )
          })}
        </div>
      )}

      <form id="resource-form" onSubmit={onSubmit} noValidate className="space-y-4">
        {errors.form && (
          <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[13px] text-red-700">
            {errors.form}
          </div>
        )}

        {type === 'link' && (
          <Input
            label="Website address"
            type="url"
            inputMode="url"
            placeholder="https://"
            value={form.url}
            onChange={onInput('url')}
            error={errors.url}
            data-autofocus
          />
        )}

        {isFile && !isEdit && <FileDropzone type={type} file={form.file} onFile={onFile} error={errors.file} disabled={submitting} />}

        <Input
          label="Title"
          value={form.title}
          onChange={onInput('title')}
          error={errors.title}
          maxLength={200}
          placeholder={type === 'link' ? 'Optional, uses the website name if empty' : isFile ? 'Optional, uses the file name if empty' : ''}
          data-autofocus={type === 'note' || isEdit ? true : undefined}
        />

        {type === 'note' && (
          <Textarea
            label="Note"
            rows={8}
            value={form.content}
            onChange={onInput('content')}
            error={errors.content}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) e.currentTarget.form.requestSubmit()
            }}
          />
        )}

        <Textarea
          label="Description"
          rows={2}
          value={form.description}
          onChange={onInput('description')}
          error={errors.description}
          maxLength={1000}
          placeholder="Why is this worth keeping?"
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <TagInput value={form.tags} onChange={set('tags')} error={errors.tags} />
          <div>
            <span className="mb-1.5 block text-[13px] font-medium text-neutral-700">Collection</span>
            <Select aria-label="Collection" value={form.collectionId} onChange={set('collectionId')} options={collectionOptions} className="[&_select]:h-9" />
            {errors.collectionId && <p className="mt-1.5 text-[13px] text-red-600">{errors.collectionId}</p>}
          </div>
        </div>

        {!isEdit && (
          <label className="flex w-fit cursor-pointer items-center gap-2 text-[13px] text-neutral-700">
            <input
              type="checkbox"
              checked={form.isFavourite}
              onChange={(e) => set('isFavourite')(e.target.checked)}
              className="size-4 rounded border-neutral-300 accent-accent-600"
            />
            Add to favourites
          </label>
        )}

        {progress !== null && (
          <div className="h-1.5 overflow-hidden rounded-full bg-neutral-100" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
            <div className="h-full bg-accent-600 transition-[width]" style={{ width: `${progress}%` }} />
          </div>
        )}
      </form>
    </Modal>
  )
}

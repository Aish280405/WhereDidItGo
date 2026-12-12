import { useState } from 'react'
import toast from 'react-hot-toast'
import Button from '../ui/Button'
import Input from '../ui/Input'
import Modal from '../ui/Modal'
import Textarea from '../ui/Textarea'
import useLibrary from '../../hooks/useLibrary'
import { createCollection, updateCollection } from '../../services/collection.service'
import { getErrorMessage, getFieldErrors } from '../../services/api'

/** Create a collection, or rename/re-describe one when `collection` is given. */
export default function CollectionFormModal({ open, collection, onClose, onSaved }) {
  const isEdit = Boolean(collection)
  const { notifyChange } = useLibrary()
  const [form, setForm] = useState({ name: '', description: '' })
  const [errors, setErrors] = useState({})
  const [submitting, setSubmitting] = useState(false)

  // Reset each time the dialog opens.
  const openKey = open ? (collection?._id ?? 'new') : null
  const [openedFor, setOpenedFor] = useState(null)
  if (openKey !== openedFor) {
    setOpenedFor(openKey)
    if (open) {
      setForm({ name: collection?.name ?? '', description: collection?.description ?? '' })
      setErrors({})
      setSubmitting(false)
    }
  }

  const onInput = (field) => (e) => {
    setForm((f) => ({ ...f, [field]: e.target.value }))
    setErrors((er) => ({ ...er, [field]: undefined, form: undefined }))
  }

  async function onSubmit(e) {
    e.preventDefault()
    const name = form.name.trim()
    const description = form.description.trim()
    const clientErrors = {}
    if (!name) clientErrors.name = 'Give the collection a name'
    else if (name.length > 80) clientErrors.name = 'Name must be 80 characters or fewer'
    if (description.length > 500) clientErrors.description = 'Description must be 500 characters or fewer'
    setErrors(clientErrors)
    if (Object.keys(clientErrors).length) return

    setSubmitting(true)
    try {
      const saved = isEdit ? await updateCollection(collection._id, { name, description }) : await createCollection({ name, description })
      toast.success(isEdit ? 'Collection updated' : `Created “${saved.name}”`)
      notifyChange()
      onSaved?.(saved)
      onClose()
    } catch (err) {
      const fieldErrors = getFieldErrors(err)
      if (err.response?.status === 409) fieldErrors.name = getErrorMessage(err)
      setErrors({ ...fieldErrors, form: Object.keys(fieldErrors).length ? undefined : getErrorMessage(err) })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      dismissible={!submitting}
      title={isEdit ? 'Edit collection' : 'New collection'}
      description={isEdit ? undefined : 'Group related links, notes and files together.'}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" form="collection-form" loading={submitting}>
            {isEdit ? 'Save' : 'Create'}
          </Button>
        </>
      }
    >
      <form id="collection-form" onSubmit={onSubmit} noValidate className="space-y-4">
        {errors.form && (
          <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[13px] text-red-700">
            {errors.form}
          </div>
        )}
        <Input label="Name" value={form.name} onChange={onInput('name')} error={errors.name} maxLength={80} placeholder="e.g. Job hunt, Recipes, Thesis" data-autofocus />
        <Textarea label="Description" rows={3} value={form.description} onChange={onInput('description')} error={errors.description} maxLength={500} placeholder="Optional" />
      </form>
    </Modal>
  )
}

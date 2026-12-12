import { useState } from 'react'
import toast from 'react-hot-toast'
import ConfirmDialog from '../components/ui/ConfirmDialog'
import useLibrary from './useLibrary'
import * as resourceApi from '../services/resource.service'
import { getErrorMessage } from '../services/api'

/**
 * Favourite and delete actions shared by cards, rows and the detail page.
 * Render `confirmDialog` somewhere in the component that uses this hook.
 */
export default function useResourceActions({ onUpdated, onDeleted } = {}) {
  const { notifyChange } = useLibrary()
  const [pendingDelete, setPendingDelete] = useState(null)
  const [deleting, setDeleting] = useState(false)

  async function toggleFavourite(resource) {
    const next = !resource.isFavourite
    onUpdated?.({ ...resource, isFavourite: next }) // optimistic
    try {
      const saved = await resourceApi.setFavourite(resource._id, next)
      onUpdated?.(saved)
      toast.success(next ? 'Added to favourites' : 'Removed from favourites', { id: `fav-${resource._id}` })
      notifyChange()
    } catch (err) {
      onUpdated?.(resource)
      toast.error(getErrorMessage(err))
    }
  }

  async function confirmDelete() {
    const resource = pendingDelete
    setDeleting(true)
    try {
      await resourceApi.deleteResource(resource._id)
      toast.success(`Deleted “${resource.title}”`)
      setPendingDelete(null)
      onDeleted?.(resource)
      notifyChange()
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setDeleting(false)
    }
  }

  const confirmDialog = (
    <ConfirmDialog
      open={Boolean(pendingDelete)}
      title="Delete this resource?"
      description={pendingDelete ? `“${pendingDelete.title}” will be permanently removed from your library.` : ''}
      loading={deleting}
      onConfirm={confirmDelete}
      onCancel={() => setPendingDelete(null)}
    />
  )

  return { toggleFavourite, requestDelete: setPendingDelete, confirmDialog }
}

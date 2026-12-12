import { useState } from 'react'
import toast from 'react-hot-toast'
import CollectionFormModal from '../components/collections/CollectionFormModal'
import ConfirmDialog from '../components/ui/ConfirmDialog'
import useLibrary from './useLibrary'
import { deleteCollection } from '../services/collection.service'
import { getErrorMessage } from '../services/api'
import { pluralize } from '../utils/format'

/** Create, edit and delete dialogs for collections. Render `dialogs` once in the page. */
export default function useCollectionActions({ onSaved, onDeleted } = {}) {
  const { notifyChange } = useLibrary()
  const [editing, setEditing] = useState(null) // null = closed, 'new', or a collection
  const [pendingDelete, setPendingDelete] = useState(null)
  const [deleting, setDeleting] = useState(false)

  async function confirmDelete() {
    const collection = pendingDelete
    setDeleting(true)
    try {
      const { detachedResources } = await deleteCollection(collection._id)
      toast.success(
        detachedResources ? `Deleted “${collection.name}”. ${pluralize(detachedResources, 'item')} kept in your library.` : `Deleted “${collection.name}”`,
      )
      setPendingDelete(null)
      notifyChange()
      onDeleted?.(collection)
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setDeleting(false)
    }
  }

  const count = pendingDelete?.resourceCount ?? 0
  const dialogs = (
    <>
      <CollectionFormModal
        open={editing !== null}
        collection={editing === 'new' ? null : editing}
        onClose={() => setEditing(null)}
        onSaved={onSaved}
      />
      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Delete this collection?"
        description={
          pendingDelete
            ? count
              ? `“${pendingDelete.name}” will be deleted. Its ${pluralize(count, 'item')} will stay in your library, just not in a collection.`
              : `“${pendingDelete.name}” will be deleted.`
            : ''
        }
        confirmLabel="Delete collection"
        loading={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </>
  )

  return {
    openCreate: () => setEditing('new'),
    openEdit: (collection) => setEditing(collection),
    requestDelete: setPendingDelete,
    dialogs,
  }
}

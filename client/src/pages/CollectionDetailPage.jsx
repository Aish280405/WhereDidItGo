import { useMemo } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Folder, FolderX, Pencil, Plus, Trash2 } from 'lucide-react'
import PageHeader from '../components/PageHeader'
import ResourceBrowser from '../components/resources/ResourceBrowser'
import Button from '../components/ui/Button'
import { EmptyState, ErrorState, Skeleton } from '../components/ui/States'
import useAsync from '../hooks/useAsync'
import useCollectionActions from '../hooks/useCollectionActions'
import useLibrary from '../hooks/useLibrary'
import useResourceEditor from '../hooks/useResourceEditor'
import { getCollection } from '../services/collection.service'
import { pluralize } from '../utils/format'

export default function CollectionDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { version } = useLibrary()
  const { openCreate } = useResourceEditor()
  const { data: collection, error, loading, reload } = useAsync(({ signal }) => getCollection(id, { signal }), [id, version])
  const actions = useCollectionActions({ onDeleted: () => navigate('/collections', { replace: true }) })
  const fixed = useMemo(() => ({ collectionId: id }), [id])

  if (loading && !collection) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-7 w-1/3" />
        <Skeleton className="h-4 w-1/2" />
        <Skeleton className="mt-6 h-64 rounded-xl" />
      </div>
    )
  }
  if (error) {
    const missing = [400, 404].includes(error.response?.status)
    return missing ? (
      <EmptyState
        icon={FolderX}
        title="Collection not found"
        description="It may have been deleted, or the link is wrong."
        action={
          <Link to="/collections">
            <Button variant="secondary">All collections</Button>
          </Link>
        }
      />
    ) : (
      <ErrorState error={error} onRetry={reload} />
    )
  }

  const addHere = () => openCreate('link', { collectionId: id })

  return (
    <div className="space-y-5">
      <Link to="/collections" className="-mx-2 inline-flex items-center gap-1.5 rounded-md px-2 py-1.5 text-[13px] text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900">
        <ArrowLeft className="size-4" aria-hidden />
        Collections
      </Link>

      <ResourceBrowser
        fixed={fixed}
        removeWhen={(r) => (r.collectionId?._id ?? r.collectionId) !== id}
        header={(meta, { hasFilters }) => (
          <PageHeader
            icon={Folder}
            title={collection.name}
            subtitle={
              <>
                {collection.description && <span className="block text-neutral-600">{collection.description}</span>}
                <span className="mt-1 block text-[13px]">
                  {meta && hasFilters ? `${pluralize(meta.total, 'matching item')} of ${collection.resourceCount}` : pluralize(collection.resourceCount, 'item')}
                </span>
              </>
            }
            actions={
              <>
                <Button variant="secondary" onClick={() => actions.openEdit(collection)}>
                  <Pencil className="size-4" aria-hidden />
                  Edit
                </Button>
                <Button variant="secondary" onClick={() => actions.requestDelete(collection)} aria-label="Delete collection" title="Delete collection" className="text-red-600 hover:bg-red-50">
                  <Trash2 className="size-4" aria-hidden />
                </Button>
                <Button onClick={addHere}>
                  <Plus className="size-4" aria-hidden />
                  Add here
                </Button>
              </>
            }
          />
        )}
        emptyState={
          <EmptyState
            icon={Folder}
            title="This collection is empty"
            description="Add something new here, or move existing items in by editing them and choosing this collection."
            action={
              <Button onClick={addHere}>
                <Plus className="size-4" aria-hidden />
                Add to {collection.name}
              </Button>
            }
          />
        }
      />
      {actions.dialogs}
    </div>
  )
}

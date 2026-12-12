import { Link } from 'react-router-dom'
import { Folder, FolderPlus, Pencil, Trash2 } from 'lucide-react'
import PageHeader from '../components/PageHeader'
import Button from '../components/ui/Button'
import Menu from '../components/ui/Menu'
import { EmptyState, ErrorState, Skeleton } from '../components/ui/States'
import useAsync from '../hooks/useAsync'
import useCollectionActions from '../hooks/useCollectionActions'
import useLibrary from '../hooks/useLibrary'
import { listCollections } from '../services/collection.service'
import { pluralize, timeAgo } from '../utils/format'

function CollectionCard({ collection, actions }) {
  return (
    <article className="group relative flex flex-col rounded-xl border border-neutral-200 bg-white p-4 shadow-card transition-colors hover:border-neutral-300">
      <div className="flex items-start justify-between gap-3">
        <span className="flex size-9 items-center justify-center rounded-lg bg-accent-50">
          <Folder className="size-4 text-accent-600" aria-hidden />
        </span>
        <div className="relative z-10 -mt-1 -mr-1">
          <Menu
            label={`Actions for ${collection.name}`}
            items={[
              { label: 'Edit', icon: Pencil, onClick: () => actions.openEdit(collection) },
              { label: 'Delete', icon: Trash2, danger: true, onClick: () => actions.requestDelete(collection) },
            ]}
          />
        </div>
      </div>
      <h3 className="mt-3 truncate font-medium text-neutral-900">
        <Link to={`/collections/${collection._id}`} className="after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none after:focus-visible:ring-2 after:focus-visible:ring-accent-500">
          {collection.name}
        </Link>
      </h3>
      <p className="mt-1 line-clamp-2 min-h-[2.5em] text-[13px] text-neutral-500">{collection.description || 'No description'}</p>
      <div className="mt-3 flex items-center justify-between text-[12px] text-neutral-500">
        <span className="font-medium text-neutral-700">{pluralize(collection.resourceCount, 'item')}</span>
        <span>Updated {timeAgo(collection.updatedAt)}</span>
      </div>
    </article>
  )
}

export default function CollectionsPage() {
  const { version } = useLibrary()
  const { data, error, loading, reload } = useAsync(({ signal }) => listCollections({ signal }), [version])
  const actions = useCollectionActions()

  const newButton = (
    <Button onClick={actions.openCreate}>
      <FolderPlus className="size-4" aria-hidden />
      New collection
    </Button>
  )

  return (
    <div className="space-y-6">
      <PageHeader
        icon={Folder}
        title="Collections"
        subtitle={data ? pluralize(data.length, 'collection') : ' '}
        actions={data?.length ? newButton : null}
      />

      {error && !data ? (
        <ErrorState error={error} onRetry={reload} />
      ) : loading && !data ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-40 rounded-xl" />
          ))}
        </div>
      ) : data.length === 0 ? (
        <EmptyState
          icon={Folder}
          title="No collections yet"
          description="Collections group related items, like a project, a trip or a course. An item can live in one collection."
          action={newButton}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {data.map((c) => (
            <CollectionCard key={c._id} collection={c} actions={actions} />
          ))}
        </div>
      )}
      {actions.dialogs}
    </div>
  )
}

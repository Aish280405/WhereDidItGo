import ResourceCard from './ResourceCard'
import ResourceRow from './ResourceRow'
import { Skeleton } from '../ui/States'
import useResourceActions from '../../hooks/useResourceActions'
import useResourceEditor from '../../hooks/useResourceEditor'

/**
 * Grid or list of resources with working favourite and delete actions.
 * onItemUpdated/onItemDeleted let the parent update its list without a full reload.
 */
export default function ResourceResults({ items, view = 'grid', query, onItemUpdated, onItemDeleted }) {
  const base = useResourceActions({ onUpdated: onItemUpdated, onDeleted: onItemDeleted })
  const { openEdit } = useResourceEditor()
  const actions = { ...base, edit: (resource) => openEdit(resource, onItemUpdated) }

  return (
    <>
      {view === 'list' ? (
        <ul className="divide-y divide-neutral-100 rounded-xl border border-neutral-200 bg-white shadow-card">
          {items.map((r) => (
            <ResourceRow key={r._id} resource={r} query={query} actions={actions} />
          ))}
        </ul>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {items.map((r) => (
            <ResourceCard key={r._id} resource={r} query={query} actions={actions} />
          ))}
        </div>
      )}
      {base.confirmDialog}
    </>
  )
}

export function ResourceResultsSkeleton({ view = 'grid', count = 6 }) {
  if (view === 'list') {
    return (
      <div className="divide-y divide-neutral-100 rounded-xl border border-neutral-200 bg-white">
        {Array.from({ length: count }, (_, i) => (
          <div key={i} className="flex items-center gap-3 px-4 py-3">
            <Skeleton className="size-10 rounded-lg" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-3.5 w-1/3" />
              <Skeleton className="h-3 w-1/2" />
            </div>
          </div>
        ))}
      </div>
    )
  }
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="overflow-hidden rounded-xl border border-neutral-200 bg-white">
          <Skeleton className="aspect-[16/9] rounded-none" />
          <div className="space-y-2 p-3.5">
            <Skeleton className="h-3 w-1/3" />
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-3 w-full" />
          </div>
        </div>
      ))}
    </div>
  )
}

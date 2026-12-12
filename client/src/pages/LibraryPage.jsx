import { useEffect, useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Library, Plus, SearchX, Star, X } from 'lucide-react'
import ResourceResults, { ResourceResultsSkeleton } from '../components/resources/ResourceResults'
import ViewToggle from '../components/ViewToggle'
import Button from '../components/ui/Button'
import Pagination from '../components/ui/Pagination'
import Select from '../components/ui/Select'
import { EmptyState, ErrorState } from '../components/ui/States'
import useAsync from '../hooks/useAsync'
import useLibrary from '../hooks/useLibrary'
import useLocalStorage from '../hooks/useLocalStorage'
import useResourceEditor from '../hooks/useResourceEditor'
import { searchResources } from '../services/resource.service'
import { listCollections } from '../services/collection.service'
import { RESOURCE_TYPES, TYPE_KEYS } from '../utils/resourceTypes'
import { pluralize } from '../utils/format'
import cn from '../utils/cn'

const PAGE_SIZE = 24
const FILTER_KEYS = ['type', 'collectionId', 'favourite', 'tags', 'domain']

function Chip({ children, onRemove }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-md border border-neutral-200 bg-white py-0.5 pr-1 pl-2 text-[12px] text-neutral-700">
      {children}
      <button type="button" onClick={onRemove} aria-label="Remove filter" className="rounded p-0.5 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700">
        <X className="size-3" />
      </button>
    </span>
  )
}

export default function LibraryPage() {
  const [params, setParams] = useSearchParams()
  const { version } = useLibrary()
  const [view, setView] = useLocalStorage('wdig.view', 'grid')
  const { openCreate } = useResourceEditor()

  const q = params.get('q') ?? ''
  const type = params.get('type') ?? ''
  const collectionId = params.get('collectionId') ?? ''
  const favourite = params.get('favourite') === 'true'
  const tags = useMemo(() => (params.get('tags') ?? '').split(',').filter(Boolean), [params])
  const domain = params.get('domain') ?? ''
  const sort = params.get('sort') ?? (q ? 'relevance' : 'newest')
  const page = Math.max(1, Number(params.get('page')) || 1)

  const search = useAsync(
    ({ signal }) =>
      searchResources(
        { q, type, collectionId, favourite: favourite || undefined, tags, domain, sort, page, limit: PAGE_SIZE },
        { signal },
      ),
    [params.toString(), version],
  )
  const collections = useAsync(({ signal }) => listCollections({ signal }), [version])

  /** Update URL params. Any change except paging goes back to page 1. */
  function update(changes) {
    const next = new URLSearchParams(params)
    for (const [key, value] of Object.entries(changes)) {
      if (value === '' || value == null || value === false) next.delete(key)
      else next.set(key, value)
    }
    if (!('page' in changes)) next.delete('page')
    setParams(next)
  }

  const hasFilters = Boolean(q) || FILTER_KEYS.some((k) => params.get(k))
  const clearAll = () => setParams(new URLSearchParams())

  const { data, error, loading, reload, setData } = search
  const items = data?.items ?? []
  const meta = data?.meta

  const collectionOptions = [
    { value: '', label: 'All collections' },
    { value: 'none', label: 'Not in a collection' },
    ...(collections.data ?? []).map((c) => ({ value: c._id, label: c.name })),
  ]
  const collectionName = collectionOptions.find((o) => o.value === collectionId)?.label

  const sortOptions = [
    ...(q ? [{ value: 'relevance', label: 'Best match' }] : []),
    { value: 'newest', label: 'Newest first' },
    { value: 'oldest', label: 'Oldest first' },
    { value: 'az', label: 'Title A–Z' },
    { value: 'za', label: 'Title Z–A' },
  ]

  // If the last item on a later page is deleted, step back a page instead of showing an empty one.
  const pageIsEmpty = Boolean(data) && !loading && items.length === 0 && page > 1
  useEffect(() => {
    if (pageIsEmpty) update({ page: page > 2 ? page - 1 : '' })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pageIsEmpty])

  const onItemUpdated = (updated) =>
    setData((d) => d && { ...d, items: d.items.map((r) => (r._id === updated._id ? updated : r)) })
  const onItemDeleted = (deleted) =>
    setData((d) => d && { ...d, items: d.items.filter((r) => r._id !== deleted._id) })

  return (
    <div className="space-y-5">
      <header className="flex flex-col gap-1">
        <h1 className="text-xl font-semibold tracking-tight">
          {q ? (
            <>
              Results for <span className="text-accent-600">&ldquo;{q}&rdquo;</span>
            </>
          ) : (
            'Library'
          )}
        </h1>
        <p className="text-neutral-500" aria-live="polite">
          {meta ? (hasFilters ? pluralize(meta.total, 'result') : pluralize(meta.total, 'saved item')) : ' '}
        </p>
      </header>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-0.5" role="group" aria-label="Filter by type">
          {['', ...TYPE_KEYS].map((key) => {
            const active = type === key
            const meta = RESOURCE_TYPES[key]
            const Icon = meta?.icon ?? Library
            return (
              <button
                key={key || 'all'}
                type="button"
                aria-pressed={active}
                onClick={() => update({ type: key })}
                className={cn(
                  'inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-[13px] font-medium transition-colors',
                  active ? 'bg-neutral-900 text-white' : 'text-neutral-600 hover:bg-neutral-200/60',
                )}
              >
                <Icon className={cn('size-3.5', active ? 'text-white' : meta?.text ?? 'text-neutral-400')} aria-hidden />
                {meta?.plural ?? 'All'}
              </button>
            )
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select
            aria-label="Collection"
            value={collectionId}
            onChange={(v) => update({ collectionId: v })}
            options={collectionOptions}
            className="w-44"
          />
          <Select aria-label="Sort" value={sort} onChange={(v) => update({ sort: v })} options={sortOptions} className="w-36" />
          <Button
            variant="secondary"
            size="sm"
            aria-pressed={favourite}
            onClick={() => update({ favourite: !favourite && 'true' })}
            className={cn(favourite && 'border-amber-300 bg-amber-50 text-amber-700 hover:bg-amber-50')}
          >
            <Star className="size-3.5" fill={favourite ? 'currentColor' : 'none'} aria-hidden />
            Favourites
          </Button>
          <ViewToggle view={view} onChange={setView} />
        </div>
      </div>

      {(tags.length > 0 || domain || collectionId || hasFilters) && (
        <div className="flex flex-wrap items-center gap-1.5">
          {collectionId && <Chip onRemove={() => update({ collectionId: '' })}>{collectionName ?? 'Collection'}</Chip>}
          {tags.map((tag) => (
            <Chip key={tag} onRemove={() => update({ tags: tags.filter((t) => t !== tag).join(',') })}>
              #{tag}
            </Chip>
          ))}
          {domain && <Chip onRemove={() => update({ domain: '' })}>site: {domain}</Chip>}
          {hasFilters && (
            <button type="button" onClick={clearAll} className="ml-1 text-[12px] font-medium text-neutral-500 hover:text-neutral-900">
              Clear all
            </button>
          )}
        </div>
      )}

      {meta?.mode === 'partial' && items.length > 0 && (
        <p className="rounded-lg border border-neutral-200 bg-white px-3 py-2 text-[13px] text-neutral-600">
          No exact word matches. Showing items that contain &ldquo;{q}&rdquo;.
        </p>
      )}

      {error && !data ? (
        <ErrorState error={error} onRetry={reload} />
      ) : loading && !data ? (
        <ResourceResultsSkeleton view={view} />
      ) : items.length === 0 ? (
        hasFilters ? (
          <EmptyState
            icon={SearchX}
            title="Nothing matches"
            description={q ? `No saved items match “${q}” with these filters.` : 'No saved items match these filters.'}
            action={
              <Button variant="secondary" onClick={clearAll}>
                Clear search and filters
              </Button>
            }
          />
        ) : (
          <EmptyState
            icon={Library}
            title="Your library is empty"
            description="Links, notes, images and PDFs you save will show up here."
            action={
              <Button onClick={() => openCreate()}>
                <Plus className="size-4" aria-hidden />
                Add your first item
              </Button>
            }
          />
        )
      ) : (
        <div className={cn('space-y-6 transition-opacity', loading && 'opacity-60')}>
          <ResourceResults items={items} view={view} query={q} onItemUpdated={onItemUpdated} onItemDeleted={onItemDeleted} />
          <Pagination page={meta.page} totalPages={meta.totalPages} onChange={(p) => update({ page: p > 1 ? p : '' })} />
        </div>
      )}
    </div>
  )
}

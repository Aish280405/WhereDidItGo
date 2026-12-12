import { useSearchParams } from 'react-router-dom'
import { Clock, Eye } from 'lucide-react'
import PageHeader from '../components/PageHeader'
import ResourceResults, { ResourceResultsSkeleton } from '../components/resources/ResourceResults'
import Pagination from '../components/ui/Pagination'
import { EmptyState, ErrorState } from '../components/ui/States'
import useAsync from '../hooks/useAsync'
import useLibrary from '../hooks/useLibrary'
import { searchResources } from '../services/resource.service'
import { getRecent } from '../services/dashboard.service'
import { groupByDay } from '../utils/format'
import cn from '../utils/cn'

const PAGE_SIZE = 30
const TABS = [
  { key: 'added', label: 'Recently added', icon: Clock },
  { key: 'viewed', label: 'Recently viewed', icon: Eye },
]

export default function RecentPage() {
  const [params, setParams] = useSearchParams()
  const { version } = useLibrary()
  const tab = params.get('tab') === 'viewed' ? 'viewed' : 'added'
  const page = Math.max(1, Number(params.get('page')) || 1)

  const { data, error, loading, reload, setData } = useAsync(
    async ({ signal }) => {
      if (tab === 'viewed') {
        const { viewed } = await getRecent(50, { signal })
        return { items: viewed, meta: null }
      }
      return searchResources({ sort: 'newest', page, limit: PAGE_SIZE }, { signal })
    },
    [tab, page, version],
  )

  const field = tab === 'viewed' ? 'lastViewedAt' : 'createdAt'
  const groups = groupByDay(data?.items ?? [], field)

  const replaceItem = (updated) =>
    setData((d) => d && { ...d, items: d.items.map((r) => (r._id === updated._id ? updated : r)) })
  const removeItem = (deleted) => setData((d) => d && { ...d, items: d.items.filter((r) => r._id !== deleted._id) })

  return (
    <div className="space-y-5">
      <PageHeader icon={Clock} title="Recent" subtitle={tab === 'viewed' ? 'Things you opened lately, most recent first.' : 'Everything you saved, newest first.'} />

      <div className="flex gap-1 border-b border-neutral-200" role="tablist">
        {TABS.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            onClick={() => setParams(key === 'added' ? {} : { tab: key })}
            className={cn(
              '-mb-px inline-flex items-center gap-1.5 border-b-2 px-3 py-2 text-[13px] font-medium transition-colors',
              tab === key ? 'border-accent-600 text-neutral-900' : 'border-transparent text-neutral-500 hover:text-neutral-800',
            )}
          >
            <Icon className="size-3.5" aria-hidden />
            {label}
          </button>
        ))}
      </div>

      {error && !data ? (
        <ErrorState error={error} onRetry={reload} />
      ) : loading && !data ? (
        <ResourceResultsSkeleton view="list" count={8} />
      ) : groups.length === 0 ? (
        <EmptyState
          icon={tab === 'viewed' ? Eye : Clock}
          title={tab === 'viewed' ? 'Nothing viewed yet' : 'Nothing saved yet'}
          description={tab === 'viewed' ? 'Items you open will show up here so you can get back to them.' : 'Items you save will show up here, newest first.'}
        />
      ) : (
        <div className={cn('space-y-6 transition-opacity', loading && 'opacity-60')}>
          {groups.map((g) => (
            <section key={g.label}>
              <h2 className="mb-2 text-[12px] font-semibold tracking-wide text-neutral-500 uppercase">{g.label}</h2>
              <ResourceResults items={g.items} view="list" onItemUpdated={replaceItem} onItemDeleted={removeItem} />
            </section>
          ))}
          {data.meta && (
            <Pagination
              page={data.meta.page}
              totalPages={data.meta.totalPages}
              onChange={(p) => setParams(p > 1 ? { page: String(p) } : {})}
            />
          )}
        </div>
      )}
    </div>
  )
}

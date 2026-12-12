import { Link } from 'react-router-dom'
import { ArrowRight, Folder, FolderOpen, Library, Star } from 'lucide-react'
import Button from '../components/ui/Button'
import useResourceEditor from '../hooks/useResourceEditor'
import ResourceResults from '../components/resources/ResourceResults'
import { EmptyState, ErrorState, Skeleton } from '../components/ui/States'
import useAsync from '../hooks/useAsync'
import useAuth from '../hooks/useAuth'
import useLibrary from '../hooks/useLibrary'
import { getRecent, getStats } from '../services/dashboard.service'
import { listCollections } from '../services/collection.service'
import { RESOURCE_TYPES, TYPE_KEYS } from '../utils/resourceTypes'
import { pluralize } from '../utils/format'
import cn from '../utils/cn'

function greeting() {
  const h = new Date().getHours()
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
}

function Panel({ title, action, children, className }) {
  return (
    <section className={cn('rounded-xl border border-neutral-200 bg-white shadow-card', className)}>
      <div className="flex items-center justify-between px-4 pt-3.5 pb-2">
        <h2 className="text-[13px] font-semibold text-neutral-800">{title}</h2>
        {action}
      </div>
      <div className="px-4 pb-4">{children}</div>
    </section>
  )
}

function ViewAll({ to }) {
  return (
    <Link to={to} className="-my-1.5 inline-flex items-center gap-1 rounded-md px-1.5 py-1.5 text-[12px] font-medium text-neutral-500 hover:text-accent-600">
      View all <ArrowRight className="size-3" aria-hidden />
    </Link>
  )
}

function StatCard({ label, value, icon: Icon, tint, to }) {
  return (
    <Link
      to={to}
      className="group rounded-xl border border-neutral-200 bg-white p-4 shadow-card transition-colors hover:border-neutral-300"
    >
      <div className="flex items-center justify-between">
        <span className="text-[12.5px] text-neutral-500">{label}</span>
        <span className={cn('flex size-7 items-center justify-center rounded-lg', tint.bg)}>
          <Icon className={cn('size-3.5', tint.text)} aria-hidden />
        </span>
      </div>
      <p className="mt-2 text-2xl font-semibold tracking-tight tabular-nums">{value.toLocaleString()}</p>
    </Link>
  )
}

function Distribution({ stats }) {
  if (!stats.total) return <p className="text-[13px] text-neutral-500">Nothing saved yet.</p>
  return (
    <div>
      <div className="flex h-2.5 overflow-hidden rounded-full bg-neutral-100" role="img" aria-label="Resource type distribution">
        {TYPE_KEYS.map((t) =>
          stats.byType[t] ? (
            <div key={t} className={RESOURCE_TYPES[t].bar} style={{ width: `${(stats.byType[t] / stats.total) * 100}%` }} />
          ) : null,
        )}
      </div>
      <ul className="mt-4 space-y-2">
        {TYPE_KEYS.map((t) => {
          const count = stats.byType[t]
          const pct = Math.round((count / stats.total) * 100)
          return (
            <li key={t}>
              <Link to={`/library?type=${t}`} className="flex items-center gap-2 text-[13px] hover:text-accent-600">
                <span className={cn('size-2 rounded-full', RESOURCE_TYPES[t].bar)} aria-hidden />
                <span className="text-neutral-700">{RESOURCE_TYPES[t].plural}</span>
                <span className="ml-auto text-neutral-500 tabular-nums">{count}</span>
                <span className="w-9 text-right text-neutral-400 tabular-nums">{pct}%</span>
              </Link>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} className="h-[86px] rounded-xl" />
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <Skeleton className="h-80 rounded-xl lg:col-span-2" />
        <Skeleton className="h-80 rounded-xl" />
      </div>
    </div>
  )
}

export default function DashboardPage() {
  const { user } = useAuth()
  const { version } = useLibrary()
  const { openCreate } = useResourceEditor()
  const stats = useAsync(({ signal }) => getStats({ signal }), [version])
  const recent = useAsync(({ signal }) => getRecent(6, { signal }), [version])
  const collections = useAsync(({ signal }) => listCollections({ signal }), [version])

  const loading = (stats.loading && !stats.data) || (recent.loading && !recent.data)
  const error = stats.error || recent.error
  const reloadAll = () => {
    stats.reload()
    recent.reload()
    collections.reload()
  }

  const s = stats.data
  const updateRecent = (key) => (updated) =>
    recent.setData((d) => d && { ...d, [key]: d[key].map((r) => (r._id === updated._id ? updated : r)) })
  const removeRecent = (deleted) =>
    recent.setData((d) => d && { added: d.added.filter((r) => r._id !== deleted._id), viewed: d.viewed.filter((r) => r._id !== deleted._id) })

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-xl font-semibold tracking-tight">
          {greeting()}, {user.name.split(' ')[0]}
        </h1>
        <p className="mt-1 text-neutral-500">
          {s ? (s.total ? `You have ${pluralize(s.total, 'item')} saved across ${pluralize(s.collections, 'collection')}.` : 'Save it now. Find it when you need it.') : ' '}
        </p>
      </header>

      {error && !s ? (
        <ErrorState error={error} onRetry={reloadAll} />
      ) : loading ? (
        <DashboardSkeleton />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
            <StatCard label="Total saved" value={s.total} icon={Library} tint={{ bg: 'bg-accent-50', text: 'text-accent-600' }} to="/library" />
            <StatCard label="Links" value={s.byType.link} icon={RESOURCE_TYPES.link.icon} tint={RESOURCE_TYPES.link} to="/library?type=link" />
            <StatCard label="Notes" value={s.byType.note} icon={RESOURCE_TYPES.note.icon} tint={RESOURCE_TYPES.note} to="/library?type=note" />
            <StatCard label="Images & PDFs" value={s.files} icon={RESOURCE_TYPES.image.icon} tint={RESOURCE_TYPES.image} to="/library?type=image%2Cpdf" />
            <StatCard label="Favourites" value={s.favourites} icon={Star} tint={{ bg: 'bg-amber-50', text: 'text-amber-500' }} to="/favourites" />
          </div>

          {s.total === 0 ? (
            <EmptyState
              icon={Library}
              title="Your library is empty"
              description="Save your first link, note, image or PDF and it will appear here."
              action={
                <div className="flex flex-wrap justify-center gap-2">
                  {TYPE_KEYS.map((t) => {
                    const Icon = RESOURCE_TYPES[t].icon
                    return (
                      <Button key={t} variant="secondary" onClick={() => openCreate(t)}>
                        <Icon className={cn('size-4', RESOURCE_TYPES[t].text)} aria-hidden />
                        {RESOURCE_TYPES[t].label}
                      </Button>
                    )
                  })}
                </div>
              }
            />
          ) : (
            <div className="grid gap-6 lg:grid-cols-3">
              <div className="min-w-0 space-y-6 lg:col-span-2">
                <section>
                  <div className="mb-3 flex items-center justify-between">
                    <h2 className="text-[13px] font-semibold text-neutral-800">Recently added</h2>
                    <ViewAll to="/recent" />
                  </div>
                  <ResourceResults items={recent.data.added} view="grid" onItemUpdated={updateRecent('added')} onItemDeleted={removeRecent} />
                </section>

                {recent.data.viewed.length > 0 && (
                  <section>
                    <div className="mb-3 flex items-center justify-between">
                      <h2 className="text-[13px] font-semibold text-neutral-800">Recently viewed</h2>
                      <ViewAll to="/recent?tab=viewed" />
                    </div>
                    <ResourceResults items={recent.data.viewed} view="list" onItemUpdated={updateRecent('viewed')} onItemDeleted={removeRecent} />
                  </section>
                )}
              </div>

              <div className="min-w-0 space-y-6">
                <Panel title="By type">
                  <Distribution stats={s} />
                </Panel>

                <Panel title="Collections" action={<ViewAll to="/collections" />}>
                  {collections.error ? (
                    <p className="text-[13px] text-red-600">Couldn&rsquo;t load collections.</p>
                  ) : !collections.data ? (
                    <Skeleton className="h-20" />
                  ) : collections.data.length === 0 ? (
                    <div className="flex items-center gap-2 text-[13px] text-neutral-500">
                      <FolderOpen className="size-4" aria-hidden />
                      No collections yet.
                    </div>
                  ) : (
                    <ul className="-mx-2">
                      {collections.data.slice(0, 8).map((c) => (
                        <li key={c._id}>
                          <Link
                            to={`/collections/${c._id}`}
                            className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-[13px] text-neutral-700 hover:bg-neutral-50"
                          >
                            <Folder className="size-4 text-neutral-400" aria-hidden />
                            <span className="truncate">{c.name}</span>
                            <span className="ml-auto text-[12px] text-neutral-400 tabular-nums">{c.resourceCount}</span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </Panel>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}

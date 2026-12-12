import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, ExternalLink, FileQuestion, Folder, Pencil, Trash2 } from 'lucide-react'
import FavouriteButton from '../components/resources/FavouriteButton'
import Favicon from '../components/resources/Favicon'
import TagList from '../components/resources/TagList'
import TypeIcon from '../components/resources/TypeIcon'
import Button from '../components/ui/Button'
import { EmptyState, ErrorState, Skeleton } from '../components/ui/States'
import useAsync from '../hooks/useAsync'
import useResourceActions from '../hooks/useResourceActions'
import useResourceEditor from '../hooks/useResourceEditor'
import { getResource, markViewed } from '../services/resource.service'
import { RESOURCE_TYPES } from '../utils/resourceTypes'
import { formatBytes, formatDateTime, safeUrl } from '../utils/format'

function DetailRow({ label, children }) {
  if (children == null || children === '' || children === false) return null
  return (
    <div className="py-2.5">
      <dt className="text-[12px] text-neutral-500">{label}</dt>
      <dd className="mt-0.5 text-[13px] break-words text-neutral-800">{children}</dd>
    </div>
  )
}

function LinkBody({ resource }) {
  const [imgFailed, setImgFailed] = useState(false)
  const href = safeUrl(resource.url)
  const preview = safeUrl(resource.metadata?.previewImage)
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="block overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-card transition-colors hover:border-neutral-300"
    >
      {preview && !imgFailed && (
        <img
          src={preview}
          alt=""
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="aspect-[1.91/1] w-full border-b border-neutral-100 object-cover"
        />
      )}
      <div className="flex items-center gap-3 p-4">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-neutral-200">
          <Favicon src={resource.metadata?.favicon} className="size-4" />
        </span>
        <div className="min-w-0">
          <p className="truncate text-[13px] font-medium text-neutral-800">{resource.metadata?.domain}</p>
          <p className="truncate text-[12px] text-neutral-500">{resource.url}</p>
        </div>
        <ExternalLink className="ml-auto size-4 shrink-0 text-neutral-400" aria-hidden />
      </div>
    </a>
  )
}

function Body({ resource }) {
  if (resource.type === 'link') return <LinkBody resource={resource} />
  if (resource.type === 'note') {
    return (
      <article className="rounded-xl border border-neutral-200 bg-white p-6 text-[14.5px] leading-7 whitespace-pre-wrap text-neutral-800 shadow-card">
        {resource.content}
      </article>
    )
  }
  const fileUrl = safeUrl(resource.fileUrl)
  if (resource.type === 'image') {
    return (
      <div className="flex justify-center overflow-hidden rounded-xl border border-neutral-200 bg-neutral-100 shadow-card">
        <img src={fileUrl} alt={resource.title} className="max-h-[70vh] w-auto object-contain" />
      </div>
    )
  }
  return (
    <div className="overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-card">
      <object data={fileUrl} type="application/pdf" className="h-[70vh] w-full" aria-label={resource.title}>
        <div className="flex flex-col items-center gap-3 p-10 text-center">
          <TypeIcon type="pdf" boxed />
          <p className="text-[13px] text-neutral-600">This browser can&rsquo;t show the PDF here.</p>
          <a href={fileUrl} target="_blank" rel="noopener noreferrer">
            <Button variant="secondary">Open PDF</Button>
          </a>
        </div>
      </object>
    </div>
  )
}

function DetailSkeleton() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-4 w-24" />
      <Skeleton className="h-7 w-2/3" />
      <Skeleton className="h-4 w-1/2" />
      <Skeleton className="mt-6 h-72 w-full rounded-xl" />
    </div>
  )
}

export default function ResourceDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { data: resource, error, loading, reload, setData } = useAsync(({ signal }) => getResource(id, { signal }), [id])
  const { openEdit } = useResourceEditor()
  const actions = useResourceActions({ onUpdated: setData, onDeleted: () => navigate('/library', { replace: true }) })

  // Record the visit for "recently viewed". Failure here should not disturb the page.
  useEffect(() => {
    if (resource?._id === id) markViewed(id).catch(() => {})
  }, [resource?._id, id])

  if (loading && !resource) return <DetailSkeleton />
  if (error) {
    if (error.response?.status === 404 || error.response?.status === 400) {
      return (
        <EmptyState
          icon={FileQuestion}
          title="Resource not found"
          description="It may have been deleted, or the link is wrong."
          action={
            <Link to="/library">
              <Button variant="secondary">Back to library</Button>
            </Link>
          }
        />
      )
    }
    return <ErrorState error={error} onRetry={reload} />
  }

  const meta = RESOURCE_TYPES[resource.type]
  const external = safeUrl(resource.type === 'link' ? resource.url : resource.fileUrl)

  return (
    <div className="space-y-6">
      <button
        type="button"
        onClick={() => (window.history.length > 1 ? navigate(-1) : navigate('/library'))}
        className="-mx-2 inline-flex items-center gap-1.5 rounded-md px-2 py-1.5 text-[13px] text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Back
      </button>

      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <p className={`inline-flex items-center gap-1.5 text-[12px] font-medium ${meta.text}`}>
            <TypeIcon type={resource.type} />
            {meta.label}
          </p>
          <h1 className="mt-1.5 text-2xl font-semibold tracking-tight break-words">{resource.title}</h1>
          {resource.description && <p className="mt-2 max-w-2xl text-neutral-600">{resource.description}</p>}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <FavouriteButton active={resource.isFavourite} onClick={() => actions.toggleFavourite(resource)} size="md" className="border border-neutral-200 bg-white shadow-card" />
          {external && (
            <a href={external} target="_blank" rel="noopener noreferrer">
              <Button variant="secondary">
                <ExternalLink className="size-4" aria-hidden />
                {resource.type === 'link' ? 'Visit' : 'Open file'}
              </Button>
            </a>
          )}
          <Button variant="secondary" onClick={() => openEdit(resource, setData)}>
            <Pencil className="size-4" aria-hidden />
            Edit
          </Button>
          <Button variant="secondary" onClick={() => actions.requestDelete(resource)} aria-label="Delete" title="Delete" className="text-red-600 hover:bg-red-50">
            <Trash2 className="size-4" aria-hidden />
          </Button>
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-[1fr_260px]">
        <div className="min-w-0">
          <Body resource={resource} />
        </div>
        <aside>
          <dl className="divide-y divide-neutral-100 rounded-xl border border-neutral-200 bg-white px-4 shadow-card">
            <DetailRow label="Collection">
              {resource.collectionId ? (
                <Link to={`/collections/${resource.collectionId._id}`} className="inline-flex items-center gap-1.5 hover:text-accent-600">
                  <Folder className="size-3.5 text-neutral-400" aria-hidden />
                  {resource.collectionId.name}
                </Link>
              ) : (
                <span className="text-neutral-400">None</span>
              )}
            </DetailRow>
            <DetailRow label="Tags">
              {resource.tags.length ? <TagList tags={resource.tags} max={20} /> : <span className="text-neutral-400">None</span>}
            </DetailRow>
            {resource.type === 'link' && <DetailRow label="Website">{resource.metadata?.domain}</DetailRow>}
            <DetailRow label="File">{resource.metadata?.originalName}</DetailRow>
            <DetailRow label="Size">{resource.metadata?.sizeBytes ? formatBytes(resource.metadata.sizeBytes) : null}</DetailRow>
            <DetailRow label="Added">{formatDateTime(resource.createdAt)}</DetailRow>
            {resource.updatedAt !== resource.createdAt && <DetailRow label="Last edited">{formatDateTime(resource.updatedAt)}</DetailRow>}
          </dl>
        </aside>
      </div>
      {actions.confirmDialog}
    </div>
  )
}

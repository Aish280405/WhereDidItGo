import { RESOURCE_TYPES } from '../../utils/resourceTypes'
import { timeAgo } from '../../utils/format'
import Favicon from './Favicon'
import TypeIcon from './TypeIcon'

/** "Link · github.com · 2 days ago" */
export default function ResourceMeta({ resource }) {
  const source =
    resource.type === 'link' ? resource.metadata?.domain : resource.metadata?.originalName
  return (
    <div className="flex min-w-0 items-center gap-1.5 text-[12px] text-neutral-500">
      {resource.type === 'link' ? <Favicon src={resource.metadata?.favicon} /> : <TypeIcon type={resource.type} />}
      <span className="shrink-0">{RESOURCE_TYPES[resource.type]?.label}</span>
      {source && (
        <>
          <span aria-hidden className="text-neutral-300">·</span>
          <span className="truncate">{source}</span>
        </>
      )}
      <span aria-hidden className="text-neutral-300">·</span>
      <time dateTime={resource.createdAt} className="shrink-0" title={new Date(resource.createdAt).toLocaleString()}>
        {timeAgo(resource.createdAt)}
      </time>
    </div>
  )
}

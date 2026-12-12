import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Folder } from 'lucide-react'
import FavouriteButton from './FavouriteButton'
import Favicon from './Favicon'
import Highlight from './Highlight'
import TagList from './TagList'
import TypeIcon from './TypeIcon'
import Menu from '../ui/Menu'
import { resourceMenuItems } from './resourceMenuItems'
import { RESOURCE_TYPES } from '../../utils/resourceTypes'
import { safeUrl, timeAgo } from '../../utils/format'

function Thumb({ resource }) {
  const [failed, setFailed] = useState(false)
  const src = safeUrl(resource.type === 'image' ? resource.fileUrl : resource.metadata?.previewImage)
  if (src && !failed && (resource.type === 'image' || resource.type === 'link')) {
    return (
      <img
        src={src}
        alt=""
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="size-10 shrink-0 rounded-lg border border-neutral-200 object-cover"
      />
    )
  }
  if (resource.type === 'link') {
    return (
      <span className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-neutral-200 bg-white">
        <Favicon src={resource.metadata?.favicon} className="size-4" />
      </span>
    )
  }
  return <TypeIcon type={resource.type} boxed className="size-10 rounded-lg" />
}

export default function ResourceRow({ resource, query, actions }) {
  const navigate = useNavigate()
  const secondary =
    resource.description ||
    (resource.type === 'link' ? resource.metadata?.domain : resource.type === 'note' ? resource.content : resource.metadata?.originalName)

  return (
    <li className="group relative flex items-center gap-3 px-3 py-2.5 transition-colors hover:bg-neutral-50 sm:px-4">
      <Thumb resource={resource} />
      <div className="min-w-0 flex-1">
        <h3 className="truncate text-[13.5px] font-medium text-neutral-900">
          <Link to={`/resources/${resource._id}`} className="after:absolute after:inset-0 focus-visible:outline-none after:focus-visible:ring-2 after:focus-visible:ring-accent-500 after:focus-visible:ring-inset">
            <Highlight text={resource.title} query={query} />
          </Link>
        </h3>
        {secondary && (
          <p className="truncate text-[12.5px] text-neutral-500">
            <Highlight text={secondary} query={query} />
          </p>
        )}
      </div>
      <TagList tags={resource.tags} max={2} className="hidden md:flex" />
      {resource.collectionId?.name && (
        <span className="hidden max-w-32 items-center gap-1 truncate text-[12px] text-neutral-500 lg:inline-flex">
          <Folder className="size-3 shrink-0" aria-hidden />
          <span className="truncate">{resource.collectionId.name}</span>
        </span>
      )}
      <span className="hidden w-14 text-[12px] text-neutral-500 sm:block">{RESOURCE_TYPES[resource.type]?.label}</span>
      <time dateTime={resource.createdAt} className="hidden w-24 text-right text-[12px] text-neutral-400 sm:block">
        {timeAgo(resource.createdAt)}
      </time>
      <div className="relative z-10 flex items-center">
        <FavouriteButton active={resource.isFavourite} onClick={() => actions.toggleFavourite(resource)} />
        <Menu items={resourceMenuItems(resource, { navigate, ...actions })} />
      </div>
    </li>
  )
}

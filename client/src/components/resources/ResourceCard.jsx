import { Link, useNavigate } from 'react-router-dom'
import { Folder } from 'lucide-react'
import FavouriteButton from './FavouriteButton'
import Highlight from './Highlight'
import ResourceMeta from './ResourceMeta'
import ResourcePreview from './ResourcePreview'
import TagList from './TagList'
import Menu from '../ui/Menu'
import { resourceMenuItems } from './resourceMenuItems'

export default function ResourceCard({ resource, query, actions }) {
  const navigate = useNavigate()
  return (
    <article className="group relative flex flex-col rounded-xl border border-neutral-200 bg-white shadow-card transition-colors hover:border-neutral-300">
      <div className="overflow-hidden rounded-t-xl border-b border-neutral-100">
        <ResourcePreview resource={resource} className="transition-transform duration-300 group-hover:scale-[1.015]" />
      </div>

      <div className="flex flex-1 flex-col gap-1.5 p-3.5">
        <ResourceMeta resource={resource} />
        <h3 className="line-clamp-2 text-[14px] leading-snug font-medium text-neutral-900">
          {/* The ::after overlay makes the whole card clickable; tags and actions sit above it. */}
          <Link to={`/resources/${resource._id}`} className="after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none after:focus-visible:ring-2 after:focus-visible:ring-accent-500">
            <Highlight text={resource.title} query={query} />
          </Link>
        </h3>
        {resource.description && (
          <p className="line-clamp-2 text-[13px] leading-relaxed text-neutral-500">
            <Highlight text={resource.description} query={query} />
          </p>
        )}
        <div className="mt-auto flex flex-wrap items-center gap-x-2 gap-y-1.5 pt-1.5">
          <TagList tags={resource.tags} />
          {resource.collectionId?.name && (
            <Link
              to={`/collections/${resource.collectionId._id}`}
              className="relative z-10 inline-flex items-center gap-1 text-[11.5px] text-neutral-500 hover:text-accent-600"
            >
              <Folder className="size-3" aria-hidden />
              {resource.collectionId.name}
            </Link>
          )}
        </div>
      </div>

      <div className="absolute top-2 right-2 z-10 flex items-center gap-0.5 rounded-lg border border-neutral-200/80 bg-white/90 shadow-card backdrop-blur">
        <FavouriteButton active={resource.isFavourite} onClick={() => actions.toggleFavourite(resource)} />
        <Menu items={resourceMenuItems(resource, { navigate, ...actions })} />
      </div>
    </article>
  )
}

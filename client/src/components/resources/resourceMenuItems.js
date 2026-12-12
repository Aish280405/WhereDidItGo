import { ExternalLink, Eye, Link2, Pencil, Star, Trash2 } from 'lucide-react'
import toast from 'react-hot-toast'
import { safeUrl } from '../../utils/format'

/** Menu items shared by cards and rows. */
export function resourceMenuItems(resource, { navigate, toggleFavourite, requestDelete, edit }) {
  const external = safeUrl(resource.type === 'link' ? resource.url : resource.fileUrl)
  return [
    { label: 'Open details', icon: Eye, onClick: () => navigate(`/resources/${resource._id}`) },
    { label: 'Edit', icon: Pencil, onClick: () => edit(resource) },
    external && {
      label: resource.type === 'link' ? 'Visit website' : 'Open file',
      icon: ExternalLink,
      href: external,
    },
    external && {
      label: 'Copy link',
      icon: Link2,
      onClick: () =>
        navigator.clipboard
          .writeText(external)
          .then(() => toast.success('Link copied'))
          .catch(() => toast.error('Could not copy the link')),
    },
    {
      label: resource.isFavourite ? 'Remove favourite' : 'Add to favourites',
      icon: Star,
      onClick: () => toggleFavourite(resource),
    },
    { label: 'Delete', icon: Trash2, danger: true, onClick: () => requestDelete(resource) },
  ]
}

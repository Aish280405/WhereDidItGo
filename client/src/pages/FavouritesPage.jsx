import { Star } from 'lucide-react'
import PageHeader from '../components/PageHeader'
import ResourceBrowser from '../components/resources/ResourceBrowser'
import { EmptyState } from '../components/ui/States'
import { pluralize } from '../utils/format'

const FIXED = { favourite: true }

export default function FavouritesPage() {
  return (
    <ResourceBrowser
      fixed={FIXED}
      removeWhen={(r) => !r.isFavourite}
      header={(meta, { hasFilters }) => (
        <PageHeader
          icon={Star}
          title="Favourites"
          subtitle={meta ? pluralize(meta.total, hasFilters ? 'matching favourite' : 'favourite') : ' '}
        />
      )}
      emptyState={
        <EmptyState
          icon={Star}
          title="No favourites yet"
          description="Star the things you come back to most and they'll be collected here."
        />
      }
    />
  )
}

import { Library, Plus } from 'lucide-react'
import PageHeader from '../components/PageHeader'
import ResourceBrowser from '../components/resources/ResourceBrowser'
import Button from '../components/ui/Button'
import { EmptyState } from '../components/ui/States'
import useResourceEditor from '../hooks/useResourceEditor'
import { pluralize } from '../utils/format'

export default function LibraryPage() {
  const { openCreate } = useResourceEditor()
  return (
    <ResourceBrowser
      header={(meta, { hasFilters, q }) => (
        <PageHeader
          title={
            q ? (
              <>
                Results for <span className="text-accent-600">&ldquo;{q}&rdquo;</span>
              </>
            ) : (
              'Library'
            )
          }
          subtitle={meta ? (hasFilters ? pluralize(meta.total, 'result') : pluralize(meta.total, 'saved item')) : ' '}
        />
      )}
      emptyState={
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
      }
    />
  )
}

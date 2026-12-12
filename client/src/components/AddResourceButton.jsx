import { useEffect } from 'react'
import { Plus } from 'lucide-react'
import Button from './ui/Button'
import useResourceEditor from '../hooks/useResourceEditor'

/** Top-bar Add button. Also opens with the "N" key when not typing. */
export default function AddResourceButton() {
  const { openCreate } = useResourceEditor()

  useEffect(() => {
    function onKey(e) {
      const el = document.activeElement
      const typing = ['INPUT', 'TEXTAREA', 'SELECT'].includes(el?.tagName) || el?.isContentEditable
      if (e.key === 'n' && !typing && !e.metaKey && !e.ctrlKey && !e.altKey && !document.querySelector('[role=dialog]')) {
        e.preventDefault()
        openCreate()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [openCreate])

  return (
    <Button onClick={() => openCreate()} title="Add resource (N)">
      <Plus className="size-4" aria-hidden />
      <span className="hidden sm:inline">Add</span>
      <span className="sr-only sm:hidden">Add resource</span>
    </Button>
  )
}

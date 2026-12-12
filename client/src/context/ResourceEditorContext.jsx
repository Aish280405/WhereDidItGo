import { useCallback, useMemo, useState } from 'react'
import { ResourceEditorContext } from './resource-editor-context'
import ResourceFormModal from '../components/resources/form/ResourceFormModal'

/** One Add/Edit dialog for the whole app, opened from the top bar, empty states, cards and detail pages. */
export function ResourceEditorProvider({ children }) {
  const [state, setState] = useState({ open: false, mode: 'create', initialType: 'link', resource: null, onSaved: null })

  const openCreate = useCallback((initialType = 'link') => {
    setState({ open: true, mode: 'create', initialType, resource: null, onSaved: null })
  }, [])
  const openEdit = useCallback((resource, onSaved) => {
    setState({ open: true, mode: 'edit', initialType: resource.type, resource, onSaved })
  }, [])
  const close = useCallback(() => setState((s) => ({ ...s, open: false })), [])

  const value = useMemo(() => ({ openCreate, openEdit }), [openCreate, openEdit])

  return (
    <ResourceEditorContext.Provider value={value}>
      {children}
      <ResourceFormModal {...state} onClose={close} />
    </ResourceEditorContext.Provider>
  )
}

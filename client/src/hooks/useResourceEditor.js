import { useContext } from 'react'
import { ResourceEditorContext } from '../context/resource-editor-context'

export default function useResourceEditor() {
  const ctx = useContext(ResourceEditorContext)
  if (!ctx) throw new Error('useResourceEditor must be used inside <ResourceEditorProvider>')
  return ctx
}

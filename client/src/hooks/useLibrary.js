import { useContext } from 'react'
import { LibraryContext } from '../context/library-context'

export default function useLibrary() {
  const ctx = useContext(LibraryContext)
  if (!ctx) throw new Error('useLibrary must be used inside <LibraryProvider>')
  return ctx
}

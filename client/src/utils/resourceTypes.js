import { FileText, Image, Link2, StickyNote } from 'lucide-react'

export const RESOURCE_TYPES = {
  link: { label: 'Link', plural: 'Links', icon: Link2, text: 'text-sky-600', bg: 'bg-sky-50', bar: 'bg-sky-500' },
  note: { label: 'Note', plural: 'Notes', icon: StickyNote, text: 'text-amber-600', bg: 'bg-amber-50', bar: 'bg-amber-400' },
  image: { label: 'Image', plural: 'Images', icon: Image, text: 'text-emerald-600', bg: 'bg-emerald-50', bar: 'bg-emerald-500' },
  pdf: { label: 'PDF', plural: 'PDFs', icon: FileText, text: 'text-rose-600', bg: 'bg-rose-50', bar: 'bg-rose-500' },
}

export const TYPE_KEYS = Object.keys(RESOURCE_TYPES)

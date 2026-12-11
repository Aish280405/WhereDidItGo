import { FileText, Image, Link2, Search, StickyNote } from 'lucide-react'
import { Outlet } from 'react-router-dom'
import Logo from '../components/Logo'

const points = [
  { icon: Link2, text: 'Links with their title, description and preview' },
  { icon: StickyNote, text: 'Quick notes you can tag and organise' },
  { icon: Image, text: 'Screenshots and images' },
  { icon: FileText, text: 'PDFs and documents' },
]

export default function AuthLayout() {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <main className="flex flex-col px-6 py-8 sm:px-12">
        <Logo />
        <div className="flex flex-1 items-center justify-center py-12">
          <div className="w-full max-w-sm">
            <Outlet />
          </div>
        </div>
      </main>

      <aside className="hidden border-l border-neutral-200 bg-white lg:flex lg:items-center lg:justify-center">
        <div className="max-w-md px-12">
          <p className="text-2xl font-semibold tracking-tight text-neutral-900">Save it now.</p>
          <p className="text-2xl font-semibold tracking-tight text-neutral-400">Find it when you need it.</p>

          <div className="mt-8 flex items-center gap-2 rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2.5 text-neutral-400">
            <Search className="size-4" aria-hidden />
            <span className="text-sm">Search everything you&rsquo;ve saved…</span>
          </div>

          <ul className="mt-8 space-y-3">
            {points.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-3 text-sm text-neutral-600">
                <span className="flex size-8 items-center justify-center rounded-lg border border-neutral-200 bg-white">
                  <Icon className="size-4 text-neutral-500" aria-hidden />
                </span>
                {text}
              </li>
            ))}
          </ul>
        </div>
      </aside>
    </div>
  )
}

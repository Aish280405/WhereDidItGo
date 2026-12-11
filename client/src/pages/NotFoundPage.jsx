import { Link } from 'react-router-dom'
import Button from '../components/ui/Button'

export default function NotFoundPage() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center text-center">
      <p className="text-sm font-medium text-accent-600">404</p>
      <h1 className="mt-2 text-xl font-semibold tracking-tight">This page doesn&rsquo;t exist</h1>
      <p className="mt-1 text-neutral-500">The link may be broken, or the page may have moved.</p>
      <Link to="/" className="mt-6">
        <Button variant="secondary">Go to dashboard</Button>
      </Link>
    </div>
  )
}

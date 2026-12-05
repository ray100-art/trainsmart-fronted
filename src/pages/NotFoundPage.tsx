import { Link } from 'react-router-dom'
import { BrandLogo, KenyaStripe } from '@/components/layout/Brand'
import { Button } from '@/components/ui/button'

export function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col bg-gray-50">
      <header className="relative bg-brand-800">
        <KenyaStripe />
        <div className="mx-auto flex max-w-5xl items-center px-6 py-5">
          <Link to="/" aria-label="TrainSMART home">
            <BrandLogo light />
          </Link>
        </div>
      </header>
      <main className="flex flex-1 items-center justify-center px-6 py-16">
        <div className="max-w-md text-center">
          <p className="font-mono text-sm font-bold tracking-widest text-brand-700">404</p>
          <h1 className="mt-3 text-3xl font-black text-gray-900">Page not found</h1>
          <p className="mt-3 text-sm leading-relaxed text-gray-500">
            The page you are looking for does not exist or may have moved. Check the address,
            or use one of the links below.
          </p>
          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <Button asChild>
              <Link to="/dashboard">Go to dashboard</Link>
            </Button>
            <Button asChild variant="outline">
              <Link to="/verify">Verify a certificate</Link>
            </Button>
          </div>
        </div>
      </main>
    </div>
  )
}

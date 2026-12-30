import { Link } from 'react-router-dom'
import { ArrowLeft, ArrowUpRight } from 'lucide-react'

export default function AuthShell({
  title,
  subtitle,
  children,
  footer,
  size = 'md',
  backTo = '/',
  backLabel = 'Back to home',
}) {
  return (
    <div className="min-h-screen flex flex-col bg-light-surface font-body text-light-on-surface">
      {/* Auth top bar */}
      <header className="bg-light-surface-container-lowest border-b border-light-outline-variant">
        <div className="max-w-7xl mx-auto px-gutter-md md:px-page-margin h-14 flex items-center justify-between gap-gutter-md">
          <Link
            to="/"
            className="flex items-center gap-gutter-sm rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
          >
            <span className="w-8 h-8 rounded-sm bg-light-primary text-light-on-primary flex items-center justify-center shrink-0">
              <ArrowUpRight size={18} strokeWidth={2.2} />
            </span>
            <span className="flex items-baseline gap-gutter-sm">
              <span className="font-title text-title-md text-light-on-surface leading-none">NextStep</span>
              <span className="font-mono text-mono-md text-light-on-surface-variant">GSSS IETW</span>
            </span>
          </Link>

          <Link
            to={backTo}
            className="inline-flex items-center gap-2 font-label text-label-lg text-light-on-surface-variant hover:text-light-primary transition-colors duration-state-change rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
          >
            <ArrowLeft size={16} />
            <span>{backLabel}</span>
          </Link>
        </div>
      </header>

      {/* Centered auth card */}
      <main className="flex-1 flex items-center justify-center px-gutter-md py-12">
        <div className={`w-full ${size === 'lg' ? 'max-w-lg' : 'max-w-md'} flex flex-col gap-gutter-lg`}>
          <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg md:p-gutter-xl flex flex-col gap-gutter-lg shadow-sm">
            <header className="flex flex-col gap-gutter-xs">
              <h1 className="font-headline text-headline-md text-light-on-surface">{title}</h1>
              {subtitle && (
                <p className="font-body text-body-md text-light-on-surface-variant leading-relaxed">{subtitle}</p>
              )}
            </header>

            {children}

            {footer && (
              <footer className="pt-gutter-md border-t border-light-outline-variant flex items-center justify-center gap-1.5 flex-wrap text-center font-body text-body-md text-light-on-surface-variant">
                {footer}
              </footer>
            )}
          </section>
        </div>
      </main>
    </div>
  )
}

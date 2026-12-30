import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight, ArrowUpRight, BadgeCheck, ClipboardCheck, FileCheck2, FileText,
  GraduationCap, Menu, ShieldCheck, UserRound, X,
} from 'lucide-react'
import api from '../utils/api'
import campusImg from '../assets/gsss-campus.jpg'
import { formatNumber } from '../utils/format'

const ROLE_LIST = [
  { label: 'Student', dot: 'bg-role-student' },
  { label: 'Faculty', dot: 'bg-role-faculty' },
  { label: 'Coordinator', dot: 'bg-role-coordinator' },
  { label: 'Admin', dot: 'bg-role-admin' },
]

export default function LandingPage() {
  const [stats, setStats] = useState(null)
  const [menuOpen, setMenuOpen] = useState(false)

  // Real counts from the database — no hardcoded or random numbers.
  useEffect(() => {
    let cancelled = false
    api.get('/public/stats')
      .then(r => { if (!cancelled) setStats(r.data) })
      .catch(() => { /* stats simply show dashes if unavailable */ })
    return () => { cancelled = true }
  }, [])

  const statItems = [
    { label: 'Letters Generated', value: stats ? formatNumber(stats.letters || 0) : '—' },
    { label: 'Students Helped', value: stats ? formatNumber(stats.students || 0) : '—' },
    { label: 'Approval Rate', value: stats ? `${stats.approvalRate ?? 0}%` : '—' },
  ]

  const roleCards = [
    {
      role: 'Student',
      icon: UserRound,
      count: stats ? `${formatNumber(stats.students || 0)} active` : '— active',
      iconTone: 'bg-role-student-container text-role-student',
      countTone: 'text-role-student',
      borderTone: 'hover:border-role-student focus-visible:ring-role-student',
      arrowTone: 'text-role-student',
      to: '/login?role=student',
    },
    {
      role: 'Faculty',
      icon: BadgeCheck,
      count: stats ? `${formatNumber(stats.faculty || 0)} active` : '— active',
      iconTone: 'bg-role-faculty-container text-role-faculty',
      countTone: 'text-role-faculty',
      borderTone: 'hover:border-role-faculty focus-visible:ring-role-faculty',
      arrowTone: 'text-role-faculty',
      to: '/login?role=faculty',
    },
    {
      role: 'Coordinator',
      icon: ClipboardCheck,
      count: stats ? `${formatNumber(stats.coordinators || 0)} active` : '— active',
      iconTone: 'bg-role-coordinator-container text-role-coordinator',
      countTone: 'text-role-coordinator',
      borderTone: 'hover:border-role-coordinator focus-visible:ring-role-coordinator',
      arrowTone: 'text-role-coordinator',
      to: '/login?role=coordinator',
    },
  ]

  return (
    <div className="min-h-screen flex flex-col bg-light-surface font-body text-light-on-surface">
      {/* Header */}
      <header className="sticky top-0 z-40 bg-light-surface-container-lowest border-b border-light-outline-variant">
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

          <nav className="hidden md:flex items-center gap-gutter-sm" aria-label="Primary actions">
            <Link
              to="/login"
              className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-xs min-h-[36px] rounded-sm bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant font-label text-label-lg hover:bg-light-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary transition-colors duration-state-change"
            >
              Sign in
            </Link>
            <Link
              to="/register"
              className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-xs min-h-[36px] rounded-sm bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary transition-colors duration-state-change"
            >
              Get started
            </Link>
          </nav>

          <button
            type="button"
            onClick={() => setMenuOpen(o => !o)}
            aria-label="Toggle navigation menu"
            aria-expanded={menuOpen}
            aria-controls="mobile-menu-drawer"
            className="md:hidden inline-flex items-center justify-center w-9 h-9 rounded-sm bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary transition-colors"
          >
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>

        {menuOpen && (
          <div id="mobile-menu-drawer" className="md:hidden border-t border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-md">
            <div className="flex flex-col gap-gutter-sm">
              <Link
                to="/login"
                onClick={() => setMenuOpen(false)}
                className="inline-flex items-center justify-center px-gutter-lg py-gutter-sm min-h-[40px] rounded-sm bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant font-label text-label-lg"
              >
                Sign in
              </Link>
              <Link
                to="/register"
                onClick={() => setMenuOpen(false)}
                className="inline-flex items-center justify-center px-gutter-lg py-gutter-sm min-h-[40px] rounded-sm bg-light-primary text-light-on-primary font-label text-label-lg"
              >
                Get started
              </Link>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">
        {/* Hero + campus image card */}
        <section className="max-w-7xl mx-auto px-gutter-md md:px-page-margin py-12 lg:py-section">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg lg:gap-gutter-xl items-center">
            <div className="lg:col-span-6 flex flex-col items-start gap-gutter-md">
              <span
                role="status"
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-light-surface-container-low border border-light-outline-variant text-light-on-surface-variant font-label text-label-sm"
              >
                <GraduationCap size={14} className="text-light-primary" />
                GSSS IETW · Mysuru
              </span>

              <h1 className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface text-balance">
                Academic LORs and placement verification, in one portal.
              </h1>

              <p className="font-body text-body-md text-light-on-surface-variant max-w-prose text-pretty">
                Official LOR requests and direct Placement Cell verification for GSSS IETW.
              </p>

              <div className="flex flex-wrap items-center gap-gutter-sm pt-gutter-xs">
                <Link
                  to="/student/new"
                  className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-sm min-h-[40px] rounded-sm bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary transition-colors duration-state-change"
                >
                  <FileText size={18} />
                  Request LOR
                </Link>
                <Link
                  to="/login"
                  className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-sm min-h-[40px] rounded-sm bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant font-label text-label-lg hover:bg-light-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary transition-colors duration-state-change"
                >
                  Sign in
                </Link>
              </div>

              <div className="pt-gutter-sm flex flex-wrap items-center gap-x-gutter-lg gap-y-gutter-xs border-t border-light-outline-variant w-full">
                {ROLE_LIST.map(role => (
                  <span key={role.label} className="inline-flex items-center gap-1.5 font-label text-label-sm text-light-on-surface-variant">
                    <span className={`w-2 h-2 rounded-full ${role.dot}`} aria-hidden="true" />
                    {role.label}
                  </span>
                ))}
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-xs shadow-sm">
                <img
                  src={campusImg}
                  alt="GSSS IETW campus building in warm morning sunlight"
                  className="w-full h-56 md:h-64 object-cover rounded-sm"
                />
                <div className="px-gutter-md py-gutter-sm flex flex-wrap items-center justify-between gap-gutter-sm">
                  <div className="flex items-center gap-gutter-sm">
                    <ShieldCheck size={18} className="text-light-primary" />
                    <span className="font-label text-label-lg text-light-on-surface">Two-Track Campus Workflow</span>
                  </div>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-status-approved-container text-status-approved font-label text-label-sm">
                    <FileCheck2 size={14} />
                    Instant PDF on approval
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Live statistics strip */}
        <section className="border-y border-light-outline-variant bg-light-surface-container-lowest" aria-label="Campus statistics">
          <div className="max-w-7xl mx-auto px-gutter-md md:px-page-margin py-gutter-md">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md">
              {statItems.map((item, index) => (
                <div
                  key={item.label}
                  className={`flex items-baseline justify-between sm:justify-start sm:gap-gutter-md ${
                    index > 0 ? 'sm:border-l sm:border-light-outline-variant sm:pl-gutter-lg' : ''
                  }`}
                >
                  <span className="font-headline text-headline-md text-light-primary tabular-nums">{item.value}</span>
                  <span className="font-label text-label-lg text-light-on-surface">{item.label}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Two tracks */}
        <section className="max-w-7xl mx-auto px-gutter-md md:px-page-margin py-gutter-lg">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md items-stretch">
            <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-md flex items-center justify-between gap-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-role-student">Higher Studies &amp; Research</span>
                <h2 className="font-title text-title-md text-light-on-surface">Faculty LOR</h2>
              </div>
              <Link
                to="/student/new"
                className="inline-flex items-center gap-1.5 px-gutter-md py-gutter-xs rounded-sm bg-light-surface-container-low border border-light-outline-variant font-label text-label-lg text-light-primary hover:border-light-primary transition-colors duration-state-change shrink-0"
              >
                Request LOR
                <ArrowRight size={16} />
              </Link>
            </article>

            <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-md flex items-center justify-between gap-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-role-coordinator">No LOR Required</span>
                <h2 className="font-title text-title-md text-light-on-surface">Placement &amp; Internship Cell</h2>
              </div>
              <Link
                to="/student/placements"
                className="inline-flex items-center gap-1.5 px-gutter-md py-gutter-xs rounded-sm bg-light-surface-container-low border border-light-outline-variant font-label text-label-lg text-role-coordinator hover:border-role-coordinator transition-colors duration-state-change shrink-0"
              >
                Submit Offer
                <ArrowRight size={16} />
              </Link>
            </article>
          </div>
        </section>

        {/* Role portals */}
        <section className="bg-light-surface-container-low border-t border-light-outline-variant py-gutter-xl">
          <div className="max-w-7xl mx-auto px-gutter-md md:px-page-margin">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md items-stretch">
              {roleCards.map(card => (
                <Link
                  key={card.role}
                  to={card.to}
                  className={`h-full group bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-md flex items-center justify-between gap-gutter-md focus-visible:outline-none focus-visible:ring-2 transition-colors duration-state-change ${card.borderTone}`}
                >
                  <div className="flex items-center gap-gutter-sm">
                    <span className={`inline-flex items-center justify-center w-9 h-9 rounded-sm shrink-0 ${card.iconTone}`}>
                      <card.icon size={18} />
                    </span>
                    <div className="flex flex-col">
                      <h3 className="font-title text-title-md text-light-on-surface">{card.role}</h3>
                      <span className={`font-mono text-mono-md tabular-nums ${card.countTone}`}>{card.count}</span>
                    </div>
                  </div>
                  <ArrowRight size={18} className={`${card.arrowTone} group-hover:translate-x-0.5 transition-transform duration-state-change`} />
                </Link>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="bg-light-surface-container-lowest border-t border-light-outline-variant">
        <div className="max-w-7xl mx-auto px-gutter-md md:px-page-margin py-gutter-md flex flex-col md:flex-row items-start md:items-center justify-between gap-gutter-md">
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <span className="font-title text-title-md text-light-on-surface">NextStep</span>
            <span className="font-body text-body-md text-light-on-surface-variant">
              · GSSS Institute of Engineering and Technology for Women, Mysuru
            </span>
          </div>

          <nav className="flex flex-wrap items-center gap-x-gutter-lg gap-y-gutter-sm" aria-label="Footer links">
            <Link to="/login" className="font-label text-label-lg text-light-on-surface-variant hover:text-light-primary transition-colors">Sign in</Link>
            <Link to="/register" className="font-label text-label-lg text-light-on-surface-variant hover:text-light-primary transition-colors">Register</Link>
            <Link to="/student" className="font-label text-label-lg text-light-on-surface-variant hover:text-light-primary transition-colors">Student Portal</Link>
            <Link to="/student/placements" className="font-label text-label-lg text-light-on-surface-variant hover:text-light-primary transition-colors">Placement Cell</Link>
          </nav>
        </div>
      </footer>
    </div>
  )
}

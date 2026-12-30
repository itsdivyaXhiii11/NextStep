import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  LayoutDashboard, PlusCircle, List, User, Briefcase, FileText, ArrowRight, ShieldCheck, CalendarClock,
} from 'lucide-react'
import Layout from '../../components/Layout'
import { useAuth } from '../../context/AuthContext'
import api from '../../utils/api'
import { batchLabel } from '../../constants/academics'
import { formatDate } from '../../utils/format'
import { deadlineReminders, deadlineLabel } from '../../utils/deadlineReminders'

const NAV = [
  { to: '/student',            label: 'Dashboard',               icon: LayoutDashboard },
  { to: '/student/new',        label: 'New Request',             icon: PlusCircle },
  { to: '/student/requests',   label: 'My Requests',             icon: List },
  { to: '/student/placements', label: 'Placements & Internships', icon: Briefcase },
  { to: '/student/profile',    label: 'Profile',                 icon: User },
]

const STATUS_META = {
  pending:   { label: 'Pending',   className: 'bg-status-pending-container text-status-pending' },
  approved:  { label: 'Approved',  className: 'bg-status-approved-container text-status-approved' },
  rejected:  { label: 'Rejected',  className: 'bg-status-rejected-container text-status-rejected' },
  withdrawn: { label: 'Withdrawn', className: 'bg-light-surface-container text-light-on-surface-variant' },
}

const STAT_CARDS = [
  { key: 'total',    label: 'Total Requests', labelTone: 'text-light-on-surface-variant', valueTone: 'text-light-on-surface' },
  { key: 'pending',  label: 'Pending',        labelTone: 'text-status-pending',           valueTone: 'text-status-pending' },
  { key: 'approved', label: 'Approved',       labelTone: 'text-status-approved',          valueTone: 'text-status-approved' },
  { key: 'rejected', label: 'Rejected',       labelTone: 'text-status-rejected',          valueTone: 'text-status-rejected' },
]

function requestTitle(request) {
  if (request.institution_name) {
    return `${request.institution_name}${request.program_name ? ` — ${request.program_name}` : ''}`
  }
  return request.program_name || request.purpose || 'LOR request'
}

export default function StudentDashboard() {
  const { user } = useAuth()
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    api.get('/analytics/dashboard')
      .then(r => { if (!cancelled) setStats(r.data) })
      .catch(() => { /* cards fall back to zero if the analytics call fails */ })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [])

  const requests = stats?.requests || []
  const reminders = deadlineReminders(requests)

  return (
    <Layout navItems={NAV} title="Dashboard">
      <div className="flex flex-col gap-gutter-lg">

        {/* Welcome hero */}
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col md:flex-row md:items-center justify-between gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs min-w-0">
            <div className="flex flex-wrap items-center gap-gutter-sm">
              <span className="font-mono text-mono-md text-role-student bg-role-student-container px-2.5 py-0.5 rounded-full tabular-nums">
                {user?.usn || '—'}
              </span>
              <span className="font-label text-label-sm text-light-on-surface-variant">
                {user?.branch || 'CSE'} · Batch {batchLabel(user?.batch)}
              </span>
            </div>
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Welcome back, {user?.name || 'Student'}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-gutter-sm shrink-0">
            <Link to="/student/new" className="btn-primary">
              <PlusCircle size={18} />
              New LOR Request
            </Link>
            <Link to="/student/placements" className="btn-ghost">
              Placement / Internship
            </Link>
          </div>
        </section>

        {/* Summary cards */}
        <section aria-label="Request summary">
          {loading ? (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-gutter-md items-stretch">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="h-[88px] rounded border border-light-outline-variant bg-light-surface-container-low animate-pulse" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-gutter-md items-stretch">
              {STAT_CARDS.map(card => (
                <article
                  key={card.key}
                  className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-md flex flex-col justify-between gap-gutter-xs"
                >
                  <span className={`font-label text-label-sm ${card.labelTone}`}>{card.label}</span>
                  <span className={`font-headline text-headline-lg tabular-nums ${card.valueTone}`}>
                    {stats?.[card.key] ?? 0}
                  </span>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* Deadline reminders */}
        {!loading && reminders.length > 0 && (
          <section
            className="bg-light-surface-container-lowest border border-status-pending/30 rounded overflow-hidden"
            aria-labelledby="deadline-reminders-title"
          >
            <div className="px-gutter-lg py-gutter-md border-b border-light-outline-variant flex items-center gap-gutter-sm">
              <CalendarClock size={18} className="text-status-pending shrink-0" />
              <div className="min-w-0">
                <h3 id="deadline-reminders-title" className="font-title text-title-md text-light-on-surface">Deadline reminders</h3>
                <p className="font-body text-body-md text-light-on-surface-variant">Pending requests due within 7 days or overdue.</p>
              </div>
            </div>
            <div className="divide-y divide-light-outline-variant">
              {reminders.slice(0, 5).map(request => (
                <Link
                  key={request.id}
                  to={`/student/requests?id=${encodeURIComponent(request.id)}`}
                  className="px-gutter-lg py-gutter-sm flex items-center justify-between gap-gutter-md hover:bg-status-pending-container/30 transition-colors duration-state-change"
                >
                  <span className="font-body text-body-md text-light-on-surface truncate">
                    {request.institution_name || request.purpose}
                  </span>
                  <span className={`shrink-0 font-label text-label-sm ${request.daysLeft < 0 ? 'text-status-rejected' : 'text-status-pending'}`}>
                    {deadlineLabel(request.daysLeft)}
                  </span>
                </Link>
              ))}
            </div>
            {reminders.length > 5 && (
              <div className="px-gutter-lg py-gutter-sm border-t border-light-outline-variant">
                <Link to="/student/requests" className="font-label text-label-lg text-light-primary hover:underline">
                  View all requests
                </Link>
              </div>
            )}
          </section>
        )}

        {/* Recent requests */}
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded overflow-hidden">
          <div className="px-gutter-lg py-gutter-md border-b border-light-outline-variant flex items-center justify-between gap-gutter-md">
            <h3 className="font-title text-title-md text-light-on-surface">Recent Requests</h3>
            <Link
              to="/student/requests"
              className="inline-flex items-center gap-1 font-label text-label-lg text-light-primary hover:underline"
            >
              <span>View all</span>
              <ArrowRight size={16} />
            </Link>
          </div>

          {loading ? (
            <div className="p-gutter-lg flex flex-col gap-4">
              {[...Array(3)].map((_, i) => (
                <div key={i} className="h-12 rounded bg-light-surface-container-low animate-pulse" />
              ))}
            </div>
          ) : requests.length === 0 ? (
            <div className="px-gutter-lg py-12 text-center">
              <FileText size={30} className="text-light-outline-variant mx-auto mb-3" />
              <p className="font-title text-title-md text-light-on-surface">No LOR requests yet</p>
              <p className="font-body text-body-md text-light-on-surface-variant mt-1">
                Start your first faculty recommendation request in a few minutes.
              </p>
              <Link to="/student/new" className="btn-primary mt-5">
                <PlusCircle size={16} /> New LOR Request
              </Link>
            </div>
          ) : (
            <div className="divide-y divide-light-outline-variant">
              {requests.slice(0, 5).map(request => {
                const status = STATUS_META[request.status] || STATUS_META.withdrawn
                const subtitle = [
                  request.faculty?.name,
                  request.institution_name ? request.purpose : request.program_name,
                ].filter(Boolean).join(' · ')

                return (
                  <Link
                    key={request.id}
                    to={`/student/requests?id=${request.id}`}
                    className="px-gutter-lg py-gutter-md flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm hover:bg-light-surface-container-low/50 transition-colors duration-state-change"
                  >
                    <div className="flex flex-col gap-0.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-gutter-sm">
                        <span className="font-title text-title-md text-light-on-surface">{requestTitle(request)}</span>
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-label text-label-sm ${status.className}`}>
                          {status.label}
                        </span>
                      </div>
                      {subtitle && (
                        <span className="font-body text-body-md text-light-on-surface-variant">{subtitle}</span>
                      )}
                    </div>
                    <span className="font-mono text-mono-md text-light-on-surface-variant tabular-nums shrink-0">
                      {formatDate(request.created_at)}
                    </span>
                  </Link>
                )
              })}
            </div>
          )}
        </section>

        {/* Placement cell quick-help */}
        <section className="rounded bg-light-surface-container-low border border-light-outline-variant p-gutter-md flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
          <div className="flex items-center gap-gutter-sm">
            <span className="inline-flex items-center justify-center w-9 h-9 rounded-sm bg-role-coordinator-container text-role-coordinator shrink-0">
              <ShieldCheck size={18} />
            </span>
            <p className="font-body text-body-md text-light-on-surface">
              Placement and internship offers go directly to the Placement Cell — no faculty LOR required.
            </p>
          </div>
          <Link
            to="/student/placements"
            className="inline-flex items-center gap-1.5 font-label text-label-lg text-role-coordinator hover:underline shrink-0"
          >
            <span>Submit Offer</span>
            <ArrowRight size={16} />
          </Link>
        </section>
      </div>
    </Layout>
  )
}

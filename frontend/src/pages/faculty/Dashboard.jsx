import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { LayoutDashboard, List, User, Clock, ArrowRight } from 'lucide-react'
import Layout from '../../components/Layout'
import { useAuth } from '../../context/AuthContext'
import api from '../../utils/api'

const NAV = [
  { to: '/faculty',          label: 'Dashboard',  icon: LayoutDashboard },
  { to: '/faculty/requests', label: 'Requests',   icon: List },
  { to: '/faculty/profile',  label: 'Profile',    icon: User },
]

const STAT_CARDS = [
  { key: 'total',    label: 'Total Requests', labelTone: 'text-light-on-surface-variant', valueTone: 'text-light-on-surface' },
  { key: 'pending',  label: 'Pending',        labelTone: 'text-status-pending',           valueTone: 'text-status-pending' },
  { key: 'approved', label: 'Approved',       labelTone: 'text-status-approved',          valueTone: 'text-status-approved' },
  { key: 'rejected', label: 'Rejected',       labelTone: 'text-status-rejected',          valueTone: 'text-status-rejected' },
]

const STATUS_META = {
  pending:   { label: 'Pending',   className: 'bg-status-pending-container text-status-pending' },
  approved:  { label: 'Approved',  className: 'bg-status-approved-container text-status-approved' },
  rejected:  { label: 'Rejected',  className: 'bg-status-rejected-container text-status-rejected' },
  withdrawn: { label: 'Withdrawn', className: 'bg-light-surface-container-high text-light-on-surface-variant' },
}

export default function FacultyDashboard() {
  const { user } = useAuth()
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.get('/analytics/dashboard')
      .then(r => setStats(r.data))
      .catch(() => setStats(null))
      .finally(() => setLoading(false))
  }, [])

  return (
    <Layout navItems={NAV} title="Dashboard">
      <div className="flex flex-col gap-gutter-lg">

        {/* Welcome hero */}
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col md:flex-row md:items-center justify-between gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs min-w-0">
            <span className="font-label text-label-sm text-role-faculty">Faculty Portal</span>
            <h2 className="font-headline text-headline-md text-light-on-surface">Welcome, {user?.name}</h2>
            <p className="font-body text-body-md text-light-on-surface-variant">
              {user?.designation} · {user?.department}
            </p>
          </div>
          {stats?.pending > 0 && (
            <Link
              to="/faculty/requests?status=pending"
              className="inline-flex items-center justify-center gap-2 px-gutter-md min-h-[40px] rounded-sm bg-role-faculty-container text-role-faculty font-label text-label-lg hover:bg-role-faculty-container/70 transition-colors shrink-0"
            >
              <Clock size={16} /> {stats.pending} pending review
            </Link>
          )}
        </section>

        {/* Summary cards */}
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

        {/* Recent activity */}
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded overflow-hidden">
          <div className="px-gutter-lg py-gutter-md border-b border-light-outline-variant flex items-center justify-between gap-gutter-md">
            <h3 className="font-title text-title-md text-light-on-surface">Recent Activity</h3>
            <Link
              to="/faculty/requests"
              className="inline-flex items-center gap-1 font-label text-label-lg text-light-primary hover:underline"
            >
              <span>View all</span>
              <ArrowRight size={16} />
            </Link>
          </div>

          {!stats?.requests?.length ? (
            <p className="font-body text-body-md text-light-on-surface-variant text-center py-10 px-4">
              No requests yet
            </p>
          ) : (
            <div className="divide-y divide-light-outline-variant">
              {stats.requests.slice(0, 5).map((r, i) => {
                const status = STATUS_META[r.status] || STATUS_META.withdrawn
                return (
                  <div key={r.id || i} className="px-gutter-lg py-gutter-md flex items-center justify-between gap-gutter-md">
                    <div className="min-w-0">
                      <p className="font-title text-title-md text-light-on-surface truncate">{r.student?.name || 'Student'}</p>
                      <p className="font-body text-body-md text-light-on-surface-variant truncate">{r.institution_name || r.purpose}</p>
                    </div>
                    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-label text-label-sm shrink-0 ${status.className}`}>
                      {status.label}
                    </span>
                  </div>
                )
              })}
            </div>
          )}
        </section>
      </div>
    </Layout>
  )
}

import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Briefcase, FolderArchive, UserCog } from 'lucide-react'
import Layout from '../../components/Layout'
import { useAuth } from '../../context/AuthContext'
import api from '../../utils/api'
import { managedBranches } from '../../constants/academics'
import { COORDINATOR_NAV } from '../../constants/coordinatorNav'

const STAT_CARDS = [
  { key: 'total',    label: 'Total LORs', labelTone: 'text-light-on-surface-variant', valueTone: 'text-light-on-surface' },
  { key: 'pending',  label: 'Pending',    labelTone: 'text-status-pending',           valueTone: 'text-status-pending' },
  { key: 'approved', label: 'Approved',   labelTone: 'text-status-approved',          valueTone: 'text-status-approved' },
  { key: 'students', label: 'Students',   labelTone: 'text-role-coordinator',         valueTone: 'text-role-coordinator' },
]

export default function CoordDashboard() {
  const { user } = useAuth()
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(true)
  const department = user?.department || ''
  const branches = managedBranches(department)

  useEffect(() => {
    api.get('/analytics/dashboard')
      .then(r => setStats(r.data))
      .catch(() => setStats(null))
      .finally(() => setLoading(false))
  }, [])

  return (
    <Layout navItems={COORDINATOR_NAV} title="Coordinator Overview">
      <div className="flex flex-col gap-gutter-lg">

        {/* Overview hero */}
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs min-w-0">
            <span className="font-label text-label-sm text-role-coordinator">Coordinator Portal</span>
            <h2 className="font-headline text-headline-md text-light-on-surface">GSSS NextStep</h2>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Department: <span className="font-semibold text-light-on-surface">{department || 'Not assigned'}</span>
              {branches.length > 0 && <span> · Student branches: {branches.join(', ')}</span>}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <Link to="/coordinator/users" className="btn-primary">
              <UserCog size={16} /> Manage students &amp; faculty
            </Link>
            <Link to="/coordinator/records" className="btn-ghost">
              <FolderArchive size={16} /> Batch records
            </Link>
            <Link to="/coordinator/placements" className="btn-ghost">
              <Briefcase size={16} /> Placement &amp; Internship Cell
            </Link>
          </div>
        </section>

        {loading ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-gutter-md items-stretch">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="h-[88px] rounded border border-light-outline-variant bg-light-surface-container-low animate-pulse" />
            ))}
          </div>
        ) : (
          <>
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

            {/* Branch breakdown */}
            {stats?.branchStats && Object.keys(stats.branchStats).length > 0 && (
              <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg">
                <h3 className="font-title text-title-md text-light-on-surface mb-gutter-md">Branch-wise LORs</h3>
                <div className="flex flex-col gap-gutter-md">
                  {Object.entries(stats.branchStats).slice(0, 6).map(([branch, data]) => (
                    <div key={branch}>
                      <div className="flex justify-between items-baseline gap-gutter-sm mb-1.5">
                        <span className="font-label text-label-lg text-light-on-surface">{branch}</span>
                        <span className="font-mono text-mono-md text-light-on-surface-variant tabular-nums">{data.approved}/{data.total}</span>
                      </div>
                      <div className="h-2 bg-light-surface-container-high rounded-full overflow-hidden">
                        <div
                          className="h-full bg-light-primary rounded-full transition-all"
                          style={{ width: `${data.total ? (data.approved / data.total) * 100 : 0}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </div>
    </Layout>
  )
}

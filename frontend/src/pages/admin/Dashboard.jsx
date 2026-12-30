import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  LayoutDashboard, Users, Shield, FileText, Clock, CheckCircle,
  UserCheck, Briefcase, Building2, GraduationCap, Layers, Eye, XCircle,
  TrendingUp, ShieldCheck, AlertCircle, ArrowRight,
} from 'lucide-react'
import Layout from '../../components/Layout'
import api from '../../utils/api'
import { batchLabel } from '../../constants/academics'

const NAV = [
  { to: '/admin',       label: 'Dashboard', icon: LayoutDashboard },
  { to: '/admin/users', label: 'Directory', icon: Users },
]

function StatTile({ label, value, icon: Icon, color, suffix = '' }) {
  return (
    <div className="rounded bg-slate-50/80 border border-slate-100 px-3.5 py-3">
      <div className="flex items-center gap-2 text-[10px] uppercase tracking-[0.12em] text-slate-400 font-semibold">
        {Icon && <Icon size={12} className="shrink-0" />}
        <span className="truncate">{label}</span>
      </div>
      <p className={`font-display text-xl font-semibold mt-1.5 ${color || 'text-slate-900'}`}>
        {value}{suffix}
      </p>
    </div>
  )
}

function SectionTitle({ icon: Icon, title, subtitle }) {
  return (
    <div className="flex items-start gap-2.5 mb-4">
      <span className="w-8 h-8 rounded bg-primary-soft text-primary flex items-center justify-center shrink-0">
        <Icon size={15} />
      </span>
      <div>
        <h3 className="font-display font-semibold text-slate-900 leading-tight">{title}</h3>
        {subtitle && <p className="text-xs text-slate-400 mt-0.5">{subtitle}</p>}
      </div>
    </div>
  )
}

function BreakdownRows({ rows, labelFn, color = 'bg-primary', emptyText }) {
  const max = Math.max(1, ...rows.map(row => row.count || 0))
  if (!rows.length) {
    return <p className="text-sm text-slate-400 text-center py-6">{emptyText}</p>
  }
  return (
    <div className="space-y-2.5">
      {rows.map(row => (
        <div key={row.key}>
          <div className="flex items-center justify-between text-xs mb-1">
            <span className="text-slate-700 font-medium">{row.label}</span>
            <span className="text-slate-500 font-semibold">{row.count}</span>
          </div>
          <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
            <div className={`h-full ${color} rounded-full`} style={{ width: `${(row.count / max) * 100}%` }} />
          </div>
        </div>
      ))}
    </div>
  )
}

export default function AdminDashboard() {
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(true)
  const [statsError, setStatsError] = useState('')
  const [health, setHealth] = useState({ state: 'checking', time: null })
  const [pendingFaculty, setPendingFaculty] = useState(null)

  useEffect(() => {
    let cancelled = false

    api.get('/admin/stats')
      .then(r => { if (!cancelled) setStats(r.data) })
      .catch(err => { if (!cancelled) setStatsError(err.response?.data?.error || 'Failed to load statistics') })
      .finally(() => { if (!cancelled) setLoading(false) })

    // Real health check instead of a hardcoded "all systems operational" line
    api.get('/public/health')
      .then(r => { if (!cancelled) setHealth({ state: r.data?.status === 'ok' ? 'ok' : 'degraded', time: r.data?.time }) })
      .catch(() => { if (!cancelled) setHealth({ state: 'degraded', time: null }) })

    // Pending faculty accounts (read-only count)
    api.get('/admin/users?role=faculty&status=pending&limit=5')
      .then(r => { if (!cancelled) setPendingFaculty(r.data?.total ?? (r.data?.users?.length || 0)) })
      .catch(() => {})

    return () => { cancelled = true }
  }, [])

  const u = stats?.users || {}
  const l = stats?.lors || {}
  const p = stats?.placements || {}

  const overviewCards = [
    { label: 'Total Accounts', value: u.total || 0, icon: Users, color: 'text-primary bg-primary-soft' },
    { label: 'Students', value: u.students || 0, icon: GraduationCap, color: 'text-blue-600 bg-blue-50' },
    { label: 'Faculty', value: u.faculty || 0, icon: UserCheck, color: 'text-role-faculty bg-role-faculty-container' },
    { label: 'Coordinators & Admins', value: (u.coordinators || 0) + (u.admins || 0), icon: Shield, color: 'text-slate-600 bg-slate-100' },
    { label: 'Total LOR Requests', value: l.total || 0, icon: FileText, color: 'text-emerald-600 bg-emerald-50' },
    { label: 'Approved LORs', value: l.approved || 0, icon: CheckCircle, color: 'text-emerald-600 bg-emerald-50' },
    { label: 'Placement & Internship Offers', value: p.total || 0, icon: Briefcase, color: 'text-role-coordinator bg-role-coordinator-container' },
    { label: 'Verified Offers', value: p.verified || 0, icon: ShieldCheck, color: 'text-amber-600 bg-amber-50' },
  ]

  const batchRows = (u.studentBatches || []).map(item => ({
    key: item.batch,
    label: batchLabel(item.batch),
    count: item.count,
  }))

  const departmentRows = (u.facultyDepartments || []).map(item => ({
    key: item.department,
    label: item.department,
    count: item.count,
  }))

  return (
    <Layout navItems={NAV} title="Admin Overview">
      <div className="space-y-5">

        {/* Read-only header */}
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col sm:flex-row sm:items-start justify-between gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs min-w-0">
            <span className="inline-flex items-center gap-1.5 font-label text-label-sm uppercase tracking-[0.14em] text-role-admin">
              <Shield size={14} /> System Administration
            </span>
            <h2 className="font-headline text-headline-md text-light-on-surface">GSSS NextStep Admin</h2>
            <p className="font-body text-body-md text-light-on-surface-variant max-w-2xl">
              Read-only overview of accounts, faculty LORs, and the Placement &amp; Internship Cell.
              User creation and updates are handled by department coordinators.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 font-label text-label-sm bg-role-admin-container text-role-admin rounded-full px-3 py-1 shrink-0 self-start">
            <Eye size={14} /> Read-only statistics
          </span>
        </section>

        {statsError && (
          <div className="card p-4 border border-rose-100 bg-rose-50/60 flex items-start gap-3">
            <AlertCircle size={17} className="text-rose-500 mt-0.5 shrink-0" />
            <p className="text-sm text-rose-700">{statsError}</p>
          </div>
        )}

        {/* Overview KPI cards */}
        {loading ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {[...Array(8)].map((_, i) => <div key={i} className="card p-4 h-24 animate-pulse bg-gray-50" />)}
          </div>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {overviewCards.map(card => (
              <div key={card.label} className="card p-4">
                <div className={`w-9 h-9 rounded flex items-center justify-center mb-3 ${card.color}`}>
                  <card.icon size={17} />
                </div>
                <p className="text-2xl font-display font-semibold text-gray-900">{card.value}</p>
                <p className="text-xs text-gray-500 mt-0.5">{card.label}</p>
              </div>
            ))}
          </div>
        )}

        {/* Detailed statistics */}
        {!loading && stats && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">

            {/* Accounts */}
            <div className="card p-5">
              <SectionTitle icon={Users} title="User Accounts" subtitle="All roles and account states" />
              <div className="grid grid-cols-2 gap-2.5">
                <StatTile label="Total" value={u.total || 0} icon={Users} />
                <StatTile label="Active" value={u.active || 0} icon={CheckCircle} color="text-emerald-600" />
                <StatTile label="Pending approval" value={u.pending || 0} icon={Clock} color="text-amber-600" />
                <StatTile label="Read-only" value={u.readonly || 0} icon={Eye} color="text-blue-600" />
                <StatTile label="Deactivated" value={u.deactivated || 0} icon={XCircle} color="text-rose-500" />
                <StatTile label="Admins" value={u.admins || 0} icon={Shield} />
                <StatTile label="Coordinators" value={u.coordinators || 0} icon={UserCheck} />
                <StatTile label="Students / Faculty" value={`${u.students || 0} / ${u.faculty || 0}`} icon={GraduationCap} />
              </div>
              <div className="mt-4 pt-4 border-t border-slate-100">
                <div className="flex items-center justify-between text-xs mb-2">
                  <span className="text-slate-500 font-medium">Active accounts</span>
                  <span className="text-slate-700 font-semibold">{u.total ? Math.round(((u.active || 0) / u.total) * 100) : 0}%</span>
                </div>
                <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${u.total ? ((u.active || 0) / u.total) * 100 : 0}%` }} />
                </div>
              </div>
            </div>

            {/* LORs */}
            <div className="card p-5">
              <SectionTitle icon={FileText} title="Faculty LOR Requests" subtitle="Higher studies, research and IEEE" />
              <div className="grid grid-cols-2 gap-2.5">
                <StatTile label="Total LORs" value={l.total || 0} icon={FileText} />
                <StatTile label="Pending" value={l.pending || 0} icon={Clock} color="text-amber-600" />
                <StatTile label="Approved" value={l.approved || 0} icon={CheckCircle} color="text-emerald-600" />
                <StatTile label="Rejected" value={l.rejected || 0} icon={XCircle} color="text-rose-500" />
                <StatTile label="Withdrawn" value={l.withdrawn || 0} icon={Eye} color="text-slate-500" />
                <StatTile label="This month" value={l.thisMonth || 0} icon={TrendingUp} color="text-blue-600" />
              </div>
              <div className="mt-4 pt-4 border-t border-slate-100">
                <div className="flex items-center justify-between text-xs mb-2">
                  <span className="text-slate-500 font-medium">Approval rate</span>
                  <span className="text-slate-700 font-semibold">{l.approvalRate || 0}%</span>
                </div>
                <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${l.approvalRate || 0}%` }} />
                </div>
              </div>
            </div>

            {/* Placements */}
            <div className="card p-5">
              <SectionTitle icon={Briefcase} title="Placements & Internships" subtitle="Placement & Internship Cell records" />
              <div className="grid grid-cols-2 gap-2.5">
                <StatTile label="Total offers" value={p.total || 0} icon={Briefcase} />
                <StatTile label="Placements" value={p.placements || 0} icon={Building2} color="text-role-student" />
                <StatTile label="Internships" value={p.internships || 0} icon={GraduationCap} color="text-teal-600" />
                <StatTile label="Verified" value={p.verified || 0} icon={CheckCircle} color="text-emerald-600" />
                <StatTile label="Pending" value={p.pending || 0} icon={Clock} color="text-amber-600" />
                <StatTile label="Needs attention" value={p.rejected || 0} icon={AlertCircle} color="text-rose-500" />
                <StatTile label="Withdrawn" value={p.withdrawn || 0} icon={Eye} color="text-slate-500" />
                <StatTile label="This month" value={p.thisMonth || 0} icon={TrendingUp} color="text-blue-600" />
                <StatTile label="Companies" value={p.companies || 0} icon={Building2} />
              </div>
            </div>
          </div>
        )}

        {/* Breakdowns */}
        {!loading && stats && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
            <div className="card p-5">
              <SectionTitle icon={Layers} title="Students by Batch" subtitle={`${batchRows.length} batches on record`} />
              <BreakdownRows
                rows={batchRows}
                color="bg-primary"
                emptyText="No student batch data yet"
              />
            </div>

            <div className="card p-5">
              <SectionTitle icon={Building2} title="Faculty by Department" subtitle={`${departmentRows.length} departments on record`} />
              <BreakdownRows
                rows={departmentRows}
                color="bg-light-primary"
                emptyText="No faculty department data yet"
              />
            </div>
          </div>
        )}

        {/* Read-only links */}
        <div className="grid sm:grid-cols-2 gap-4">
          <Link to="/admin/users" className="card p-5 hover:shadow-md transition-all hover:-translate-y-0.5 group">
            <div className="w-10 h-10 rounded bg-primary-soft flex items-center justify-center mb-3">
              <Eye size={18} className="text-primary" />
            </div>
            <h3 className="font-display font-semibold text-gray-900 mb-1">Open User Directory</h3>
            <p className="text-sm text-gray-500">
              Browse the read-only directory of students, faculty, coordinators and admins with batch-wise filters.
            </p>
            <p className="text-xs font-semibold text-primary mt-3 inline-flex items-center gap-1">
              View directory <ArrowRight size={12} />
            </p>
          </Link>

          {pendingFaculty !== null ? (
            <Link to="/admin/users?tab=faculty&status=pending" className="card p-5 hover:shadow-md transition-all hover:-translate-y-0.5 group">
              <div className="w-10 h-10 rounded bg-amber-50 flex items-center justify-center mb-3">
                <UserCheck size={18} className="text-amber-600" />
              </div>
              <h3 className="font-display font-semibold text-gray-900 mb-1">
                Pending Faculty Accounts
                {pendingFaculty > 0 && (
                  <span className="ml-2 inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-amber-500 text-white text-[11px] font-semibold">
                    {pendingFaculty}
                  </span>
                )}
              </h3>
              <p className="text-sm text-gray-500">
                {pendingFaculty > 0
                  ? `${pendingFaculty} faculty account${pendingFaculty === 1 ? ' is' : 's are'} waiting for department coordinator approval.`
                  : 'No faculty accounts are pending approval right now.'}
              </p>
              <p className="text-xs font-semibold text-amber-700 mt-3">View read-only list</p>
            </Link>
          ) : (
            <div className="card p-5 bg-gray-50/50">
              <div className="w-10 h-10 rounded bg-gray-100 flex items-center justify-center mb-3">
                <UserCheck size={18} className="text-gray-400" />
              </div>
              <h3 className="font-display font-semibold text-gray-400 mb-1">Pending Faculty Accounts</h3>
              <p className="text-sm text-gray-400">Pending approvals will appear here once enabled.</p>
            </div>
          )}
        </div>

        {/* System health */}
        <div className={`card p-5 ${health.state === 'ok' ? 'bg-emerald-50/50' : health.state === 'degraded' ? 'bg-red-50/50' : 'bg-gray-50/50'}`}>
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded flex items-center justify-center shrink-0
              ${health.state === 'ok' ? 'bg-emerald-50' : health.state === 'degraded' ? 'bg-red-50' : 'bg-gray-100'}`}>
              <CheckCircle size={18} className={
                health.state === 'ok' ? 'text-emerald-600' : health.state === 'degraded' ? 'text-red-500' : 'text-gray-400'
              } />
            </div>
            <div>
              <h3 className="font-display font-semibold text-gray-900">System Health</h3>
              <p className="text-sm text-gray-500">
                {health.state === 'checking' && 'Checking system health…'}
                {health.state === 'ok' && `All systems operational · Database connected${health.time ? ` · checked ${new Date(health.time).toLocaleTimeString('en-IN')}` : ''}`}
                {health.state === 'degraded' && 'Service degraded · Database could not be reached'}
              </p>
            </div>
          </div>
        </div>
      </div>
    </Layout>
  )
}

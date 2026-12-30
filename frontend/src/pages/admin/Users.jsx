import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  LayoutDashboard, Users, Search, X, ShieldCheck, GraduationCap,
  Building2, RefreshCw, AlertCircle, Eye, Shield, UserCog,
} from 'lucide-react'
import Layout from '../../components/Layout'
import api from '../../utils/api'
import toast from 'react-hot-toast'
import { batchLabel } from '../../constants/academics'

const NAV = [
  { to: '/admin',       label: 'Dashboard', icon: LayoutDashboard },
  { to: '/admin/users', label: 'Directory', icon: Users },
]

const TABS = [
  { value: 'student', label: 'Students', icon: GraduationCap },
  { value: 'faculty', label: 'Faculty', icon: Users },
  { value: 'staff', label: 'Coordinators & Admins', icon: Shield },
]

const STATUS_STYLE = {
  active: 'badge-approved',
  pending: 'badge-pending',
  readonly: 'badge bg-blue-50 text-blue-700',
  deactivated: 'badge-rejected',
}

const STATUS_LABEL = {
  active: 'Active',
  pending: 'Pending approval',
  readonly: 'Read-only',
  deactivated: 'Deactivated',
}

const STATUS_FILTERS = [
  { value: '',            label: 'All statuses' },
  { value: 'active',      label: 'Active' },
  { value: 'pending',     label: 'Pending approval' },
  { value: 'readonly',    label: 'Read-only' },
  { value: 'deactivated', label: 'Deactivated' },
]

const ROLE_LABEL = {
  student: 'Student',
  faculty: 'Faculty',
  coordinator: 'Coordinator',
  admin: 'Admin',
}

function avatarText(name) {
  return String(name || 'U')
    .split(' ')
    .filter(Boolean)
    .map(part => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()
}

function StatusBadge({ status }) {
  return (
    <span className={STATUS_STYLE[status] || 'badge bg-gray-100 text-gray-600'}>
      {STATUS_LABEL[status] || status || '—'}
    </span>
  )
}

export default function AdminUsers() {
  const [searchParams] = useSearchParams()
  const initialTab = TABS.some(t => t.value === searchParams.get('tab'))
    ? searchParams.get('tab')
    : 'student'
  const [tab, setTab] = useState(initialTab)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState(searchParams.get('status') || '')
  const [batchFilter, setBatchFilter] = useState('')
  const [data, setData] = useState({ users: [], total: 0, batchCounts: [], scope: null })
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState('')

  const users = data.users || []
  const batchCounts = data.batchCounts || []

  const fetchUsers = useCallback(async (role, { silent = false } = {}) => {
    if (silent) setRefreshing(true)
    else setLoading(true)
    setError('')
    try {
      const { data: res } = await api.get('/coordinator/users', { params: { role } })
      setData({
        users: res.users || [],
        total: res.total || 0,
        batchCounts: res.batchCounts || [],
        scope: res.scope || null,
      })
    } catch (err) {
      const message = err.response?.data?.error || 'Failed to load the directory'
      setError(message)
      toast.error(message)
    } finally {
      if (silent) setRefreshing(false)
      else setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchUsers(tab)
  }, [tab, fetchUsers])

  function switchTab(next) {
    if (next === tab) return
    setTab(next)
    setSearch('')
    setStatusFilter('')
    setBatchFilter('')
  }

  function clearFilters() {
    setSearch('')
    setStatusFilter('')
    setBatchFilter('')
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return users.filter(u => {
      if (statusFilter && u.status !== statusFilter) return false
      if (tab === 'student' && batchFilter && Number(u.batch) !== Number(batchFilter)) return false
      if (!q) return true
      const haystack = [
        u.name, u.email, u.usn, u.branch, u.department, u.designation, u.phone,
        u.role, u.batch ? batchLabel(u.batch) : '',
      ]
      return haystack.some(value => String(value || '').toLowerCase().includes(q))
    })
  }, [users, statusFilter, batchFilter, search, tab])

  const hasFilters = Boolean(search.trim() || statusFilter || batchFilter)
  const isStudent = tab === 'student'
  const isFaculty = tab === 'faculty'

  const columns = isStudent
    ? ['Student', 'USN', 'Branch', 'Batch', 'Status']
    : isFaculty
      ? ['Faculty', 'Designation', 'Department', 'Phone', 'Status']
      : ['Account', 'Role', 'Designation / Department', 'Phone', 'Status']

  return (
    <Layout navItems={NAV} title="Directory">
      <div className="space-y-4">

        {/* Read-only header */}
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
          <div className="flex items-start gap-gutter-sm">
            <div className="w-10 h-10 rounded-sm bg-role-admin-container text-role-admin flex items-center justify-center shrink-0">
              <Eye size={18} />
            </div>
            <div className="flex flex-col gap-gutter-xs min-w-0">
              <span className="font-label text-label-sm uppercase tracking-[0.14em] text-role-admin">Admin view</span>
              <h2 className="font-headline text-headline-md text-light-on-surface">User Directory</h2>
              <p className="font-body text-body-md text-light-on-surface-variant">
                Read-only access to all student, faculty and staff accounts. Account changes are handled by department coordinators.
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 font-label text-label-sm bg-role-admin-container text-role-admin rounded-full px-3 py-1 shrink-0 self-start sm:self-auto">
            <ShieldCheck size={14} /> Read-only
          </span>
        </section>

        {/* Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex flex-wrap bg-white rounded p-1 border border-slate-200/80 shadow-sm">
            {TABS.map(item => {
              const Icon = item.icon
              const active = tab === item.value
              return (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => switchTab(item.value)}
                  className={`inline-flex items-center gap-2 text-sm font-semibold px-3.5 py-2 rounded transition-all ${
                    active ? 'bg-primary text-white shadow-sm' : 'text-slate-500 hover:text-primary hover:bg-primary-soft/50'
                  }`}
                >
                  <Icon size={15} /> {item.label}
                </button>
              )
            })}
          </div>
          <div className="flex items-center gap-2">
            <p className="text-xs text-slate-400">
              {loading ? 'Loading…' : `${filtered.length} of ${users.length} shown`}
            </p>
            <button
              type="button"
              onClick={() => fetchUsers(tab, { silent: true })}
              disabled={loading || refreshing}
              className="btn-ghost text-xs !px-3 !py-2 disabled:opacity-50"
              title="Refresh directory"
            >
              <RefreshCw size={13} className={refreshing ? 'animate-spin' : ''} /> Refresh
            </button>
          </div>
        </div>

        {/* Batch chips */}
        {isStudent && !error && !loading && batchCounts.length > 0 && (
          <div className="flex flex-wrap items-center gap-2" aria-label="Filter students by batch">
            <button
              type="button"
              onClick={() => setBatchFilter('')}
              className={`text-xs px-3 py-1.5 rounded-full border font-semibold transition-all ${
                !batchFilter
                  ? 'bg-primary text-white border-primary'
                  : 'bg-white border-slate-200 text-slate-600 hover:border-primary/40'
              }`}
            >
              All batches <span className="opacity-70 font-normal ml-1">{users.length}</span>
            </button>
            {batchCounts.map(({ batch, count }) => {
              const active = Number(batchFilter) === Number(batch)
              return (
                <button
                  key={batch}
                  type="button"
                  onClick={() => setBatchFilter(active ? '' : String(batch))}
                  className={`text-xs px-3 py-1.5 rounded-full border font-semibold transition-all ${
                    active
                      ? 'bg-primary text-white border-primary'
                      : 'bg-white border-slate-200 text-slate-600 hover:border-primary/40'
                  }`}
                >
                  {batchLabel(batch)} <span className="opacity-70 font-normal ml-1">{count}</span>
                </button>
              )
            })}
          </div>
        )}

        {/* Filters */}
        <div className="card p-4 flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              className="form-input !py-2.5 !pl-10 text-sm"
              placeholder={isStudent
                ? 'Search name, USN, email, branch or batch…'
                : isFaculty
                  ? 'Search name, email, designation or department…'
                  : 'Search name, email, role or department…'}
              value={search}
              onChange={e => setSearch(e.target.value)}
              aria-label="Search directory"
            />
          </div>
          <select
            className="form-select !py-2.5 text-sm w-auto min-w-[160px]"
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value)}
            aria-label="Filter by status"
          >
            {STATUS_FILTERS.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
          {hasFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-primary border border-slate-200 rounded px-3 py-2.5"
            >
              <X size={13} /> Clear
            </button>
          )}
        </div>

        {/* Table */}
        {loading ? (
          <div className="card p-4 space-y-3">
            {[...Array(6)].map((_, i) => <div key={i} className="h-12 rounded bg-slate-50 animate-pulse" />)}
          </div>
        ) : error ? (
          <div className="card p-10 text-center">
            <AlertCircle size={28} className="text-rose-300 mx-auto mb-2" />
            <p className="text-sm font-medium text-slate-500">{error}</p>
            <button type="button" onClick={() => fetchUsers(tab)} className="btn-primary text-sm mt-4">Try again</button>
          </div>
        ) : (
          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm min-w-[760px]">
                <thead className="bg-slate-50 border-b border-slate-100">
                  <tr className="text-left text-[10px] uppercase tracking-[0.12em] text-slate-400">
                    {columns.map(header => (
                      <th key={header} className="px-4 py-3 font-semibold whitespace-nowrap">{header}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {filtered.map(user => (
                    <tr key={user.id} className="hover:bg-slate-50/60 transition-colors align-middle">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="w-9 h-9 rounded bg-primary-soft text-primary flex items-center justify-center text-[11px] font-semibold shrink-0">
                            {avatarText(user.name)}
                          </span>
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-800 truncate max-w-[220px]">{user.name || '—'}</p>
                            <p className="text-xs text-slate-400 truncate max-w-[220px]">{user.email || '—'}</p>
                          </div>
                        </div>
                      </td>

                      {isStudent ? (
                        <>
                          <td className="px-4 py-3 font-mono text-xs text-slate-500 whitespace-nowrap">{user.usn || '—'}</td>
                          <td className="px-4 py-3 text-slate-600 whitespace-nowrap">{user.branch || '—'}</td>
                          <td className="px-4 py-3 text-slate-600 whitespace-nowrap">{batchLabel(user.batch)}</td>
                        </>
                      ) : isFaculty ? (
                        <>
                          <td className="px-4 py-3 text-slate-600">{user.designation || '—'}</td>
                          <td className="px-4 py-3 text-slate-600 whitespace-nowrap">{user.department || '—'}</td>
                          <td className="px-4 py-3 text-slate-500 whitespace-nowrap text-xs">{user.phone || '—'}</td>
                        </>
                      ) : (
                        <>
                          <td className="px-4 py-3">
                            <span className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full ${
                              user.role === 'admin'
                                ? 'bg-slate-100 text-slate-700'
                                : 'bg-role-student-container text-role-student'
                            }`}>
                              {user.role === 'admin' ? <Shield size={11} /> : <UserCog size={11} />}
                              {ROLE_LABEL[user.role] || user.role}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-slate-600">
                            <p className="text-sm">{user.designation || '—'}</p>
                            {user.department && (
                              <p className="text-xs text-slate-400 mt-0.5 flex items-center gap-1">
                                <Building2 size={11} /> {user.department}
                              </p>
                            )}
                          </td>
                          <td className="px-4 py-3 text-slate-500 whitespace-nowrap text-xs">{user.phone || '—'}</td>
                        </>
                      )}

                      <td className="px-4 py-3"><StatusBadge status={user.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {filtered.length === 0 && (
              <div className="p-10 text-center">
                <Search size={28} className="text-slate-200 mx-auto mb-2" />
                <p className="text-sm font-medium text-slate-500">No accounts match these filters</p>
                {hasFilters && (
                  <button type="button" onClick={clearFilters} className="text-xs font-semibold text-primary hover:underline mt-2">
                    Clear filters
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {!loading && !error && users.length > 0 && (
          <p className="text-[11px] text-slate-400 flex items-center gap-1.5">
            <ShieldCheck size={12} /> Read-only directory · Contact the department coordinator to create, update, deactivate or delete accounts.
          </p>
        )}
      </div>
    </Layout>
  )
}

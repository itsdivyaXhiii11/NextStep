import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  LayoutDashboard, List, BarChart2, Users, Briefcase, Search, Plus, Pencil, Trash2,
  X, Loader2, UserPlus, GraduationCap, Building2, AlertCircle, ShieldCheck,
  Laptop, Phone, Mail, CalendarDays, RefreshCw, UploadCloud,
} from 'lucide-react'
import Layout from '../../components/Layout'
import BulkImportModal from '../../components/BulkImportModal'
import api from '../../utils/api'
import toast from 'react-hot-toast'
import { batchLabel, batchOptions } from '../../constants/academics'

const NAV = [
  { to: '/coordinator',          label: 'Dashboard', icon: LayoutDashboard },
  { to: '/coordinator/requests', label: 'Requests',  icon: List },
  { to: '/coordinator/placements', label: 'Placements & Internships', icon: Briefcase },
  { to: '/coordinator/reports',  label: 'Reports',   icon: BarChart2 },
  { to: '/coordinator/users',    label: 'Users',     icon: Users },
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

const CREATE_STATUSES = ['active', 'readonly', 'deactivated']
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const EMPTY_FORM = {
  name: '', email: '', phone: '', status: 'active', password: '',
  usn: '', branch: '', batch: '', designation: '', department: '',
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

function statusBadge(status) {
  return (
    <span className={STATUS_STYLE[status] || 'badge bg-gray-100 text-gray-600'}>
      {STATUS_LABEL[status] || status || '—'}
    </span>
  )
}

function Modal({ title, subtitle, onClose, children, maxWidth = 'max-w-lg', busy = false }) {
  useEffect(() => {
    function onKeyDown(e) {
      if (e.key === 'Escape' && !busy) onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose, busy])

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/50 backdrop-blur-sm p-3 sm:p-5"
      onClick={() => { if (!busy) onClose() }}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className={`w-full ${maxWidth} max-h-[90vh] bg-white rounded-3xl shadow-2xl flex flex-col overflow-hidden`}
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-slate-100">
          <div className="min-w-0">
            <h3 className="font-display text-lg font-semibold text-slate-900">{title}</h3>
            {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="p-2 rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-40"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>
        <div className="overflow-y-auto">{children}</div>
      </div>
    </div>
  )
}

export default function CoordUsers() {
  const [tab, setTab] = useState('student')
  const [data, setData] = useState({ users: [], total: 0, batchCounts: [], scope: { department: '', branches: [], isAdmin: false } })
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [refreshing, setRefreshing] = useState(false)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [batchFilter, setBatchFilter] = useState('')

  const [formOpen, setFormOpen] = useState(false)
  const [bulkOpen, setBulkOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(EMPTY_FORM)
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)

  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleteError, setDeleteError] = useState('')
  const [deleting, setDeleting] = useState(false)

  const scope = data.scope || { department: '', branches: [], isAdmin: false }
  const users = data.users || []
  const batchCounts = data.batchCounts || []

  const fetchUsers = useCallback(async (role, { silent = false } = {}) => {
    if (silent) setRefreshing(true)
    else setLoading(true)
    setLoadError('')
    try {
      const { data: res } = await api.get('/coordinator/users', { params: { role } })
      setData({
        users: res.users || [],
        total: res.total || 0,
        batchCounts: res.batchCounts || [],
        scope: res.scope || { department: '', branches: [], isAdmin: false },
      })
    } catch (err) {
      const message = err.response?.data?.error || 'Failed to load users'
      setLoadError(message)
      if (!silent) {
        setData({ users: [], total: 0, batchCounts: [], scope: { department: '', branches: [], isAdmin: false } })
      }
    } finally {
      if (silent) setRefreshing(false)
      else setLoading(false)
    }
  }, [])

  useEffect(() => {
    setSearch('')
    setStatusFilter('')
    setBatchFilter('')
    setLoadError('')
    fetchUsers(tab)
  }, [tab, fetchUsers])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return users.filter(u => {
      if (statusFilter && u.status !== statusFilter) return false
      if (tab === 'student' && batchFilter && Number(u.batch) !== Number(batchFilter)) return false
      if (!q) return true
      const haystack = [
        u.name, u.email, u.usn, u.branch, u.department, u.designation, u.phone,
        u.batch ? batchLabel(u.batch) : '',
      ]
      return haystack.some(value => String(value || '').toLowerCase().includes(q))
    })
  }, [users, statusFilter, batchFilter, search, tab])

  const hasFilters = Boolean(search.trim() || statusFilter || batchFilter)
  const canManage = Boolean(scope.department) && !loadError

  const batchChoices = useMemo(
    () => batchOptions(form.batch ? [form.batch] : []),
    [form.batch],
  )

  function clearFilters() {
    setSearch('')
    setStatusFilter('')
    setBatchFilter('')
  }

  function openCreate() {
    setEditing(null)
    setForm({
      ...EMPTY_FORM,
      branch: scope.branches?.[0] || '',
      department: scope.department || '',
    })
    setFormError('')
    setFormOpen(true)
  }

  function openEdit(user) {
    setEditing(user)
    setForm({
      name: user.name || '',
      email: user.email || '',
      phone: user.phone || '',
      status: user.status || 'active',
      password: '',
      usn: user.usn || '',
      branch: user.branch || scope.branches?.[0] || '',
      batch: user.batch || '',
      designation: user.designation || '',
      department: user.department || scope.department || '',
    })
    setFormError('')
    setFormOpen(true)
  }

  function closeForm() {
    if (saving) return
    setFormOpen(false)
    setEditing(null)
    setFormError('')
  }

  function setField(key, value) {
    setForm(prev => ({ ...prev, [key]: value }))
  }

  async function submitForm(e) {
    e.preventDefault()
    if (saving) return
    setFormError('')

    const name = form.name.trim()
    const email = form.email.trim()
    const phone = form.phone.trim()

    if (!name) return setFormError('Full name is required.')
    if (!EMAIL_RE.test(email)) return setFormError('Please enter a valid email address.')
    if (!editing && form.password.trim() && form.password.trim().length < 8) {
      return setFormError('Password must be at least 8 characters, or leave it blank.')
    }

    const payload = { role: tab, name, email, phone, status: form.status }

    if (tab === 'student') {
      if (!form.branch) return setFormError('Please choose a branch.')
      if (!form.batch) return setFormError('Please choose a batch.')
      payload.usn = form.usn.trim().toUpperCase()
      payload.branch = form.branch
      payload.batch = Number(form.batch)
    } else {
      if (!form.designation.trim()) return setFormError('Designation is required.')
      payload.designation = form.designation.trim()
      payload.department = scope.department
      payload.status = form.status
    }

    if (!editing) {
      const password = form.password.trim()
      if (password) payload.password = password
    }

    setSaving(true)
    try {
      if (editing) {
        const { data: res } = await api.patch(`/coordinator/users/${editing.id}`, payload)
        toast.success(res.message || 'User updated')
      } else {
        const { data: res } = await api.post('/coordinator/users', payload)
        toast.success(res.message || 'User created', { duration: 6500 })
      }
      setFormOpen(false)
      setEditing(null)
      await fetchUsers(tab, { silent: true })
    } catch (err) {
      setFormError(err.response?.data?.error || 'Could not save user. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  async function handleBulkImported(result, { refresh = false } = {}) {
    if (!refresh) return
    await fetchUsers('student', { silent: true })
    if (result?.batch) setBatchFilter(String(result.batch))
    setTab('student')
  }

  function openDelete(user) {
    setDeleteTarget(user)
    setDeleteError('')
  }

  function closeDelete() {
    if (deleting) return
    setDeleteTarget(null)
    setDeleteError('')
  }

  async function confirmDelete() {
    if (!deleteTarget || deleting) return
    setDeleting(true)
    setDeleteError('')
    try {
      await api.delete(`/coordinator/users/${deleteTarget.id}`)
      toast.success('User deleted')
      setDeleteTarget(null)
      await fetchUsers(tab, { silent: true })
    } catch (err) {
      setDeleteError(err.response?.data?.error || 'Could not delete user. Please try again.')
    } finally {
      setDeleting(false)
    }
  }

  const isStudent = tab === 'student'
  const scopeSummary = isStudent
    ? `Students in ${(scope.branches || []).join(', ') || 'your mapped branch'}`
    : `Faculty in ${scope.department || 'your department'}`

  const editStatuses = editing && !CREATE_STATUSES.includes(editing.status)
    ? [editing.status, ...CREATE_STATUSES]
    : CREATE_STATUSES

  return (
    <Layout navItems={NAV} title="Users">
      <div className="space-y-4">

        {/* Scope header */}
        <div className="card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-primary-soft text-primary flex items-center justify-center shrink-0">
              <ShieldCheck size={18} />
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-400">Coordinator scope</p>
              <h2 className="font-display text-lg font-semibold text-slate-900 leading-tight">
                {scope.department ? `${scope.department} Department` : 'Department not assigned'}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">{scopeSummary}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => fetchUsers(tab, { silent: true })}
              disabled={loading || refreshing || Boolean(loadError)}
              className="btn-ghost text-sm !px-3.5 !py-2.5 disabled:opacity-50"
              title="Refresh users"
            >
              <RefreshCw size={14} className={refreshing ? 'animate-spin' : ''} />
              Refresh
            </button>
            {isStudent && (
              <button
                type="button"
                onClick={() => setBulkOpen(true)}
                disabled={!canManage}
                className="btn-ghost text-sm !px-3.5 !py-2.5 disabled:opacity-50"
                title={canManage ? 'Import or update a whole batch from CSV' : 'Department scope is required to import students'}
              >
                <UploadCloud size={15} /> Bulk import
              </button>
            )}
            <button
              type="button"
              onClick={openCreate}
              disabled={!canManage}
              className="btn-primary text-sm !px-4 !py-2.5 disabled:opacity-50"
              title={canManage ? `Add ${tab}` : 'Department scope is required to add users'}
            >
              <UserPlus size={15} /> Add {isStudent ? 'student' : 'faculty'}
            </button>
          </div>
        </div>

        {loadError && (
          <div className="card p-4 border border-rose-100 bg-rose-50/60 flex items-start gap-3">
            <AlertCircle size={17} className="text-rose-500 mt-0.5 shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-rose-800">{loadError}</p>
              <p className="text-xs text-rose-600 mt-0.5">
                User management is limited to your assigned department and mapped student branches.
              </p>
            </div>
            <button
              type="button"
              onClick={() => fetchUsers(tab)}
              className="text-xs font-semibold text-rose-700 hover:underline shrink-0"
            >
              Try again
            </button>
          </div>
        )}

        {/* Tabs + batch chips */}
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex bg-white rounded-2xl p-1 border border-slate-200/80 shadow-sm">
              {[
                { value: 'student', label: 'Students', icon: GraduationCap },
                { value: 'faculty', label: 'Faculty', icon: Users },
              ].map(item => {
                const Icon = item.icon
                const active = tab === item.value
                return (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => setTab(item.value)}
                    className={`inline-flex items-center gap-2 text-sm font-semibold px-4 py-2 rounded-xl transition-all ${
                      active ? 'bg-primary text-white shadow-sm' : 'text-slate-500 hover:text-primary hover:bg-primary-soft/50'
                    }`}
                  >
                    <Icon size={15} /> {item.label}
                  </button>
                )
              })}
            </div>
            <p className="text-xs text-slate-400">
              {loading ? 'Loading…' : `${data.total || users.length} ${isStudent ? 'student' : 'faculty'} record${(data.total || users.length) === 1 ? '' : 's'}`}
            </p>
          </div>

          {isStudent && !loadError && !loading && batchCounts.length > 0 && (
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
        </div>

        {/* Search + status */}
        {!loadError && (
          <div className="card p-4 flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[220px]">
              <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                className="form-input !py-2.5 !pl-10 text-sm"
                placeholder={isStudent
                  ? 'Search name, USN, email, branch or batch…'
                  : 'Search name, email, designation or department…'}
                value={search}
                onChange={e => setSearch(e.target.value)}
                aria-label="Search users"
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
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-primary border border-slate-200 rounded-xl px-3 py-2.5"
              >
                <X size={13} /> Clear
              </button>
            )}
            <p className="text-xs text-slate-400 ml-auto">
              Showing {filtered.length} of {users.length}
            </p>
          </div>
        )}

        {/* Table */}
        {loading ? (
          <div className="card p-4 space-y-3">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="h-12 rounded-2xl bg-slate-50 animate-pulse" />
            ))}
          </div>
        ) : loadError ? null : (
          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm min-w-[780px]">
                <thead className="bg-slate-50 border-b border-slate-100">
                  <tr className="text-left text-[10px] uppercase tracking-[0.12em] text-slate-400">
                    {(isStudent
                      ? ['Student', 'USN', 'Branch', 'Batch', 'Status', 'Actions']
                      : ['Faculty', 'Designation', 'Department', 'Phone', 'Status', 'Actions']
                    ).map(header => (
                      <th key={header} className={`px-4 py-3 font-semibold whitespace-nowrap ${header === 'Actions' ? 'text-right' : ''}`}>
                        {header}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {filtered.map(user => (
                    <tr key={user.id} className="hover:bg-slate-50/60 transition-colors align-middle">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="w-9 h-9 rounded-xl bg-primary-soft text-primary flex items-center justify-center text-[11px] font-semibold shrink-0">
                            {avatarText(user.name)}
                          </span>
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-800 truncate max-w-[210px]">{user.name || '—'}</p>
                            <p className="text-xs text-slate-400 truncate max-w-[210px]">{user.email || '—'}</p>
                          </div>
                        </div>
                      </td>
                      {isStudent ? (
                        <>
                          <td className="px-4 py-3 font-mono text-xs text-slate-500 whitespace-nowrap">{user.usn || '—'}</td>
                          <td className="px-4 py-3 text-slate-600 whitespace-nowrap">{user.branch || '—'}</td>
                          <td className="px-4 py-3 text-slate-600 whitespace-nowrap">{batchLabel(user.batch)}</td>
                        </>
                      ) : (
                        <>
                          <td className="px-4 py-3 text-slate-600">{user.designation || '—'}</td>
                          <td className="px-4 py-3 text-slate-600 whitespace-nowrap">{user.department || '—'}</td>
                          <td className="px-4 py-3 text-slate-500 whitespace-nowrap text-xs">{user.phone || '—'}</td>
                        </>
                      )}
                      <td className="px-4 py-3">{statusBadge(user.status)}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEdit(user)}
                            className="p-2 rounded-xl border border-slate-200 text-slate-500 hover:text-primary hover:border-primary/30 hover:bg-primary-soft/40 transition-colors"
                            title={`Edit ${user.name}`}
                            aria-label={`Edit ${user.name}`}
                          >
                            <Pencil size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => openDelete(user)}
                            className="p-2 rounded-xl border border-slate-200 text-slate-500 hover:text-rose-600 hover:border-rose-200 hover:bg-rose-50 transition-colors"
                            title={`Delete ${user.name}`}
                            aria-label={`Delete ${user.name}`}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {filtered.length === 0 && (
              <div className="p-10 text-center">
                {users.length === 0 ? (
                  <>
                    <Users size={30} className="text-slate-200 mx-auto mb-2" />
                    <p className="text-sm font-medium text-slate-500">No {isStudent ? 'students' : 'faculty'} yet</p>
                    <p className="text-xs text-slate-400 mt-1">
                      Add the first {isStudent ? 'student' : 'faculty member'} to this department.
                    </p>
                    <button type="button" onClick={openCreate} className="btn-primary text-sm mt-4">
                      <Plus size={14} /> Add {isStudent ? 'student' : 'faculty'}
                    </button>
                  </>
                ) : (
                  <>
                    <Search size={28} className="text-slate-200 mx-auto mb-2" />
                    <p className="text-sm font-medium text-slate-500">No users match these filters</p>
                    <button type="button" onClick={clearFilters} className="text-xs font-semibold text-primary hover:underline mt-2">
                      Clear filters
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Create / edit modal */}
      {formOpen && (
        <Modal
          title={editing
            ? `Edit ${isStudent ? 'student' : 'faculty'}`
            : `Add ${isStudent ? 'student' : 'faculty'}`}
          subtitle={isStudent
            ? `Students are managed for ${(scope.branches || []).join(', ') || 'your mapped branch'}.`
            : `Faculty are managed for the ${scope.department || 'assigned'} department.`}
          onClose={closeForm}
          busy={saving}
          maxWidth="max-w-xl"
        >
          <form onSubmit={submitForm} className="p-5 space-y-4" noValidate>
            {formError && (
              <div className="flex items-start gap-2 rounded-2xl border border-rose-100 bg-rose-50/70 px-3.5 py-3 text-xs text-rose-700" role="alert">
                <AlertCircle size={14} className="mt-0.5 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="sm:col-span-2">
                <label className="form-label" htmlFor="user-name">Full name <span className="text-rose-400">*</span></label>
                <div className="relative">
                  <Users size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                  <input
                    id="user-name"
                    className="form-input !pl-10 text-sm"
                    value={form.name}
                    onChange={e => setField('name', e.target.value)}
                    placeholder="Full name"
                    autoComplete="off"
                    autoFocus
                  />
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="form-label" htmlFor="user-email">Email address <span className="text-rose-400">*</span></label>
                <div className="relative">
                  <Mail size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                  <input
                    id="user-email"
                    type="email"
                    className="form-input !pl-10 text-sm"
                    value={form.email}
                    onChange={e => setField('email', e.target.value)}
                    placeholder="name@gsss.edu"
                    autoComplete="off"
                  />
                </div>
              </div>

              {isStudent ? (
                <>
                  <div>
                    <label className="form-label" htmlFor="user-usn">USN <span className="font-normal text-slate-400">(optional)</span></label>
                    <div className="relative">
                      <Laptop size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                      <input
                        id="user-usn"
                        className="form-input !pl-10 text-sm uppercase"
                        value={form.usn}
                        onChange={e => setField('usn', e.target.value.toUpperCase())}
                        placeholder="1XX24CS001"
                        autoComplete="off"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="form-label" htmlFor="user-branch">Branch <span className="text-rose-400">*</span></label>
                    <select
                      id="user-branch"
                      className="form-select text-sm"
                      value={form.branch}
                      onChange={e => setField('branch', e.target.value)}
                    >
                      <option value="">Select branch</option>
                      {(scope.branches || []).map(branch => <option key={branch} value={branch}>{branch}</option>)}
                    </select>
                  </div>

                  <div>
                    <label className="form-label" htmlFor="user-batch">Batch <span className="text-rose-400">*</span></label>
                    <div className="relative">
                      <CalendarDays size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                      <select
                        id="user-batch"
                        className="form-select !pl-10 text-sm"
                        value={form.batch}
                        onChange={e => setField('batch', e.target.value)}
                      >
                        <option value="">Select batch</option>
                        {batchChoices.map(year => (
                          <option key={year} value={year}>{batchLabel(year)}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="form-label" htmlFor="user-phone">Phone <span className="font-normal text-slate-400">(optional)</span></label>
                    <div className="relative">
                      <Phone size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                      <input
                        id="user-phone"
                        className="form-input !pl-10 text-sm"
                        value={form.phone}
                        onChange={e => setField('phone', e.target.value)}
                        placeholder="+91 9876543210"
                        autoComplete="off"
                      />
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <label className="form-label" htmlFor="user-designation">Designation <span className="text-rose-400">*</span></label>
                    <input
                      id="user-designation"
                      className="form-input text-sm"
                      value={form.designation}
                      onChange={e => setField('designation', e.target.value)}
                      placeholder="Assistant Professor"
                      autoComplete="off"
                    />
                  </div>

                  <div>
                    <label className="form-label" htmlFor="user-department">Department</label>
                    <div className="relative">
                      <Building2 size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                      <input
                        id="user-department"
                        className="form-input !pl-10 text-sm bg-slate-50 text-slate-500"
                        value={scope.department || ''}
                        readOnly
                        disabled
                      />
                    </div>
                    <p className="text-[11px] text-slate-400 mt-1.5">Fixed to your assigned department.</p>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="form-label" htmlFor="user-phone">Phone <span className="font-normal text-slate-400">(optional)</span></label>
                    <div className="relative">
                      <Phone size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                      <input
                        id="user-phone"
                        className="form-input !pl-10 text-sm"
                        value={form.phone}
                        onChange={e => setField('phone', e.target.value)}
                        placeholder="+91 9876543210"
                        autoComplete="off"
                      />
                    </div>
                  </div>
                </>
              )}

              <div className="sm:col-span-2">
                <label className="form-label" htmlFor="user-status">Account status</label>
                <select
                  id="user-status"
                  className="form-select text-sm"
                  value={form.status}
                  onChange={e => setField('status', e.target.value)}
                >
                  {editStatuses.map(value => (
                    <option key={value} value={value}>{STATUS_LABEL[value] || value}</option>
                  ))}
                </select>
                <p className="text-[11px] text-slate-400 mt-1.5">
                  {form.status === 'readonly'
                    ? 'Read-only users can sign in and view their data but cannot submit changes.'
                    : form.status === 'deactivated'
                      ? 'Deactivated users cannot sign in.'
                      : form.status === 'pending'
                        ? 'Pending accounts can sign in only after status is set to Active.'
                        : 'Active users can sign in and use NextStep.'}
                </p>
              </div>

              {!editing && (
                <div className="sm:col-span-2">
                  <label className="form-label" htmlFor="user-password">Temporary password <span className="font-normal text-slate-400">(optional)</span></label>
                  <input
                    id="user-password"
                    type="password"
                    className="form-input text-sm"
                    value={form.password}
                    onChange={e => setField('password', e.target.value)}
                    placeholder="Minimum 8 characters"
                    autoComplete="new-password"
                  />
                  <p className="text-[11px] text-slate-400 mt-1.5">
                    Leave blank and the user can set their own password using Forgot Password on the login page.
                  </p>
                </div>
              )}
            </div>

            <div className="flex flex-col-reverse sm:flex-row gap-2.5 pt-1">
              <button
                type="button"
                onClick={closeForm}
                disabled={saving}
                className="btn-ghost flex-1 text-sm disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving || !canManage}
                className="btn-primary flex-1 text-sm disabled:opacity-50"
              >
                {saving
                  ? <><Loader2 size={15} className="animate-spin" /> Saving…</>
                  : editing ? 'Save changes' : `Create ${isStudent ? 'student' : 'faculty'}`}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Bulk import students */}
      {bulkOpen && (
        <BulkImportModal
          scope={scope}
          onClose={() => setBulkOpen(false)}
          onImported={handleBulkImported}
        />
      )}

      {/* Delete confirmation */}
      {deleteTarget && (
        <Modal
          title={`Delete ${deleteTarget.role === 'faculty' ? 'faculty' : 'student'}`}
          subtitle="This action cannot be undone."
          onClose={closeDelete}
          busy={deleting}
          maxWidth="max-w-md"
        >
          <div className="p-5 space-y-4">
            <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4 flex items-center gap-3">
              <span className="w-10 h-10 rounded-xl bg-white text-slate-500 border border-slate-200 flex items-center justify-center text-xs font-semibold shrink-0">
                {avatarText(deleteTarget.name)}
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900 truncate">{deleteTarget.name}</p>
                <p className="text-xs text-slate-500 truncate">{deleteTarget.email}</p>
              </div>
            </div>

            <p className="text-sm text-slate-600 leading-relaxed">
              This permanently removes <span className="font-semibold text-slate-800">{deleteTarget.name}</span> and their login account.
              Users with existing LOR or placement records cannot be deleted — deactivate them instead.
            </p>

            {deleteError && (
              <div className="flex items-start gap-2 rounded-2xl border border-rose-100 bg-rose-50/70 px-3.5 py-3 text-xs text-rose-700" role="alert">
                <AlertCircle size={14} className="mt-0.5 shrink-0" />
                <span>{deleteError}</span>
              </div>
            )}

            <div className="flex flex-col-reverse sm:flex-row gap-2.5">
              <button
                type="button"
                onClick={closeDelete}
                disabled={deleting}
                className="btn-ghost flex-1 text-sm disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                disabled={deleting}
                className="btn-danger flex-1 text-sm disabled:opacity-50"
              >
                {deleting ? <><Loader2 size={15} className="animate-spin" /> Deleting…</> : <><Trash2 size={14} /> Delete permanently</>}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </Layout>
  )
}

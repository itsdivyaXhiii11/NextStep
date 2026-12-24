import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { LayoutDashboard, Users, Search, UserX, UserCheck, X } from 'lucide-react'
import Layout from '../../components/Layout'
import api from '../../utils/api'
import toast from 'react-hot-toast'
import { useAuth } from '../../context/AuthContext'

const NAV = [
  { to: '/admin',       label: 'Dashboard', icon: LayoutDashboard },
  { to: '/admin/users', label: 'Users',     icon: Users },
]

const ROLES = ['student', 'faculty', 'coordinator', 'admin']
const STATUS_FILTERS = [
  { value: '',            label: 'All statuses' },
  { value: 'pending',     label: 'Pending approval' },
  { value: 'active',      label: 'Active' },
  { value: 'readonly',    label: 'Read-only' },
  { value: 'deactivated', label: 'Deactivated' },
]

function statusBadge(status) {
  if (status === 'active') return 'badge-approved'
  if (status === 'pending') return 'badge-pending'
  if (status === 'readonly') return 'badge bg-blue-50 text-blue-700'
  return 'badge-rejected'
}

export default function AdminUsers() {
  const { user: me } = useAuth()
  const [searchParams] = useSearchParams()
  const [users, setUsers]   = useState([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter]   = useState('')
  const [statusFilter, setStatusFilter] = useState(searchParams.get('status') || '')
  const [search, setSearch]   = useState('')
  const [acting, setActing]   = useState(null)
  const [rejectTarget, setRejectTarget] = useState(null)
  const [rejectReason, setRejectReason] = useState('')

  useEffect(() => {
    let cancelled = false
    setLoading(true)

    const params = new URLSearchParams({ limit: '200' })
    if (filter) params.set('role', filter)
    if (statusFilter) params.set('status', statusFilter)

    api.get(`/admin/users?${params.toString()}`)
      .then(r => { if (!cancelled) setUsers(r.data.users || []) })
      .catch(err => { if (!cancelled) toast.error(err.response?.data?.error || 'Failed to load users') })
      .finally(() => { if (!cancelled) setLoading(false) })

    return () => { cancelled = true }
  }, [filter, statusFilter])

  async function setStatus(id, status) {
    setActing(id + status)
    try {
      await api.patch(`/admin/users/${id}/status`, { status })
      setUsers(prev => prev.map(u => u.id === id ? { ...u, status } : u))
      toast.success('User status updated')
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to update user status')
    } finally {
      setActing(null)
    }
  }

  async function approveUser(id) {
    setActing(id + 'approve')
    try {
      await api.patch(`/admin/users/${id}/approve`)
      setUsers(prev => prev.map(u => u.id === id ? { ...u, status: 'active' } : u))
      toast.success('Account approved')
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to approve account')
    } finally {
      setActing(null)
    }
  }

  async function confirmReject() {
    if (!rejectTarget) return
    setActing(rejectTarget.id + 'reject')
    try {
      await api.patch(`/admin/users/${rejectTarget.id}/reject`, { reason: rejectReason })
      setUsers(prev => prev.map(u => u.id === rejectTarget.id ? { ...u, status: 'deactivated' } : u))
      toast.success('Account rejected')
      setRejectTarget(null)
      setRejectReason('')
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to reject account')
    } finally {
      setActing(null)
    }
  }

  async function setRole(id, role) {
    setActing(id + role)
    try {
      await api.patch(`/admin/users/${id}/role`, { role })
      setUsers(prev => prev.map(u => u.id === id ? { ...u, role } : u))
      toast.success('Role updated')
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to update role')
    } finally {
      setActing(null)
    }
  }

  const filtered = users.filter(u =>
    u.name?.toLowerCase().includes(search.toLowerCase()) ||
    u.email?.toLowerCase().includes(search.toLowerCase()) ||
    u.usn?.toLowerCase().includes(search.toLowerCase())
  )

  return (
    <Layout navItems={NAV} title="Manage Users">
      <div className="space-y-4">

        {/* Filters */}
        <div className="flex flex-wrap gap-3 items-center">
          <div className="flex gap-2 flex-wrap">
            {['', ...ROLES].map(r => (
              <button key={r} onClick={() => setFilter(r)}
                className={`text-xs px-3 py-1.5 rounded-full border font-medium capitalize transition-all
                  ${filter === r ? 'bg-primary text-white border-primary' : 'border-gray-200 text-gray-600 hover:border-primary/50'}`}>
                {r || 'All'}
              </button>
            ))}
          </div>
          <select className="form-select text-sm py-1.5 w-auto min-w-[150px]" value={statusFilter}
            onChange={e => setStatusFilter(e.target.value)} aria-label="Filter by account status">
            {STATUS_FILTERS.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
          <div className="relative flex-1 min-w-[200px]">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input className="form-input pl-8 text-sm py-1.5" placeholder="Search name, email, USN…"
              value={search} onChange={e => setSearch(e.target.value)} />
          </div>
        </div>

        {loading ? (
          <div className="space-y-2">{[...Array(5)].map((_, i) => <div key={i} className="card p-3 h-16 animate-pulse bg-gray-50" />)}</div>
        ) : (
          <div className="space-y-2">
            {filtered.map(u => {
              const isSelf = u.id === me?.id
              return (
                <div key={u.id} className="card p-4 flex items-center gap-4 flex-wrap">
                  {/* Avatar */}
                  <div className="w-9 h-9 rounded-xl bg-primary-soft flex items-center justify-center shrink-0">
                    <span className="font-display font-semibold text-primary text-sm">{u.name?.[0]}</span>
                  </div>

                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-gray-900 text-sm truncate">
                      {u.name} {isSelf && <span className="text-xs font-normal text-gray-400">(you)</span>}
                    </p>
                    <p className="text-xs text-gray-400 truncate">{u.email} {u.usn ? `· ${u.usn}` : ''}</p>
                  </div>

                  {/* Status badge */}
                  <span className={`badge shrink-0 ${statusBadge(u.status)}`}>
                    {u.status}
                  </span>

                  {/* Role select */}
                  <select value={u.role}
                    onChange={e => setRole(u.id, e.target.value)}
                    disabled={!!acting || isSelf}
                    className="text-xs border border-gray-200 rounded-lg px-2 py-1.5 text-gray-700 focus:outline-none focus:ring-2 focus:ring-primary/30 bg-white shrink-0 disabled:opacity-50">
                    {ROLES.map(r => <option key={r} value={r} className="capitalize">{r}</option>)}
                  </select>

                  {/* Action buttons */}
                  <div className="flex gap-1.5 shrink-0">
                    {u.status === 'pending' ? (
                      <>
                        <button onClick={() => approveUser(u.id)}
                          disabled={!!acting}
                          className="flex items-center gap-1 text-xs bg-emerald-50 text-emerald-700 hover:bg-emerald-100 px-2.5 py-1.5 rounded-lg transition-colors font-medium disabled:opacity-50">
                          <UserCheck size={12} /> Approve
                        </button>
                        <button onClick={() => { setRejectTarget(u); setRejectReason('') }}
                          disabled={!!acting}
                          className="flex items-center gap-1 text-xs bg-red-50 text-red-600 hover:bg-red-100 px-2.5 py-1.5 rounded-lg transition-colors font-medium disabled:opacity-50">
                          <UserX size={12} /> Reject
                        </button>
                      </>
                    ) : (
                      <>
                        {u.status === 'active' && !isSelf && (
                          <button onClick={() => setStatus(u.id, 'readonly')}
                            disabled={!!acting}
                            className="flex items-center gap-1 text-xs bg-blue-50 text-blue-700 hover:bg-blue-100 px-2.5 py-1.5 rounded-lg transition-colors font-medium disabled:opacity-50">
                            Read-only
                          </button>
                        )}
                        {u.status !== 'active' ? (
                          <button onClick={() => setStatus(u.id, 'active')}
                            disabled={!!acting}
                            className="flex items-center gap-1 text-xs bg-emerald-50 text-emerald-700 hover:bg-emerald-100 px-2.5 py-1.5 rounded-lg transition-colors font-medium disabled:opacity-50">
                            <UserCheck size={12} /> Activate
                          </button>
                        ) : (
                          !isSelf && (
                            <button onClick={() => setStatus(u.id, 'deactivated')}
                              disabled={!!acting}
                              className="flex items-center gap-1 text-xs bg-red-50 text-red-600 hover:bg-red-100 px-2.5 py-1.5 rounded-lg transition-colors font-medium disabled:opacity-50">
                              <UserX size={12} /> Deactivate
                            </button>
                          )
                        )}
                      </>
                    )}
                  </div>
                </div>
              )
            })}

            {filtered.length === 0 && (
              <div className="card p-10 text-center text-gray-400 text-sm">No users found</div>
            )}
          </div>
        )}
      </div>

      {rejectTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true" aria-label="Reject account">
          <div className="card w-full max-w-md p-6 bg-white">
            <div className="flex items-start justify-between gap-4 mb-3">
              <div>
                <h3 className="font-display text-lg font-semibold text-gray-900">Reject account request</h3>
                <p className="text-sm text-gray-500 mt-1">{rejectTarget.name} ({rejectTarget.email})</p>
              </div>
              <button type="button" onClick={() => setRejectTarget(null)} className="text-gray-400 hover:text-gray-600" aria-label="Close">
                <X size={18} />
              </button>
            </div>
            <label className="form-label">Reason (optional)</label>
            <textarea className="form-input resize-none" rows={3} maxLength={500}
              placeholder="Let the applicant know why the request was not approved…"
              value={rejectReason} onChange={e => setRejectReason(e.target.value)} />
            <div className="flex gap-3 mt-5">
              <button type="button" onClick={() => setRejectTarget(null)} className="btn-ghost flex-1">Cancel</button>
              <button type="button" onClick={confirmReject} disabled={!!acting}
                className="flex-1 bg-red-600 text-white rounded-xl py-2 text-sm font-medium hover:bg-red-700 transition-colors disabled:opacity-50">
                {acting ? 'Rejecting…' : 'Reject account'}
              </button>
            </div>
          </div>
        </div>
      )}
    </Layout>
  )
}

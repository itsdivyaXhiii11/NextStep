import { useEffect, useState } from 'react'
import { Download, Filter, GraduationCap, ShieldCheck, Loader2 } from 'lucide-react'
import Layout from '../../components/Layout'
import api from '../../utils/api'
import toast from 'react-hot-toast'
import { batchLabel } from '../../constants/academics'
import { COORDINATOR_NAV } from '../../constants/coordinatorNav'

function csvCell(value) {
  if (value === null || value === undefined) return '""'
  // Escape embedded quotes by doubling them, then wrap the value in quotes
  return `"${String(value).replace(/"/g, '""')}"`
}

function formatDate(value) {
  if (!value) return ''
  return new Date(value).toLocaleDateString('en-IN')
}

export default function CoordReports() {
  const [data, setData] = useState([])
  const [higherEd, setHigherEd] = useState(null)
  const [scope, setScope] = useState(null)
  const [scopeLoading, setScopeLoading] = useState(true)
  const [loading, setLoading] = useState(false)
  const [filters, setFilters] = useState({ status: '', branch: '', batch: '', from: '', to: '' })
  const set = (k, v) => setFilters(f => ({ ...f, [k]: v }))

  const branches = scope?.branches || []
  const batchYears = scope?.batchYears || []

  useEffect(() => {
    api.get('/coordinator/scope')
      .then(r => setScope(r.data))
      .catch(err => toast.error(err.response?.data?.error || 'Failed to load department scope'))
      .finally(() => setScopeLoading(false))
    api.get('/analytics/higher-education')
      .then(r => setHigherEd(r.data))
      .catch(() => setHigherEd(null))
  }, [])

  async function fetchReport() {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      Object.entries(filters).forEach(([k, v]) => v && params.append(k, v))
      const r = await api.get('/reports/export?' + params.toString())
      setData(r.data.data || [])
      if (!scope && r.data.scope) {
        setScope(prev => prev || { ...r.data.scope, batchYears: r.data.batches || [] })
      }
      toast.success(`${r.data.count} records loaded`)
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to load report')
    } finally { setLoading(false) }
  }

  function exportCSV() {
    if (!data.length) return
    const headers = [
      'Student', 'USN', 'Branch', 'Batch', 'Faculty',
      'Purpose', 'Institution', 'Program', 'Status',
      'Request Date', 'Decision Date', 'Placement Status',
      'Company', 'Package (LPA)', 'Program Admitted',
    ]
    const rows = data.map(r => [
      r.student?.name, r.student?.usn, r.student?.branch, batchLabel(r.student?.batch),
      r.faculty?.name, r.purpose, r.institution_name, r.program_name,
      r.status, formatDate(r.created_at), formatDate(r.decision_at || r.approved_at),
      r.placement_status, r.company_name, r.package_lpa, r.program_admitted,
    ])
    const csv = [headers, ...rows].map(row => row.map(csvCell).join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `NextStep-${scope?.department || 'Department'}-LOR-Report.csv`
    document.body.appendChild(a); a.click(); a.remove()
    URL.revokeObjectURL(url)
  }

  return (
    <Layout navItems={COORDINATOR_NAV} title="Reports">
      <div className="space-y-5">
        <div className="card p-5">
          <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
            <h3 className="font-display font-semibold text-gray-900 flex items-center gap-2">
              <Filter size={15} /> Filter Report
            </h3>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-medium text-primary bg-primary-soft px-2.5 py-1 rounded-sm">
              <ShieldCheck size={12} />
              {scopeLoading
                ? 'Loading department scope…'
                : `${scope?.department || 'Your department'} only${branches.length ? ` · ${branches.join(', ')}` : ''}`}
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 mb-4">
            <div>
              <label className="form-label">Status</label>
              <select className="form-select" value={filters.status} onChange={e => set('status', e.target.value)}>
                <option value="">All</option>
                <option value="pending">Pending</option>
                <option value="approved">Approved</option>
                <option value="rejected">Rejected</option>
                <option value="withdrawn">Withdrawn</option>
              </select>
            </div>
            <div>
              <label className="form-label">Branch</label>
              <select className="form-select" value={filters.branch} onChange={e => set('branch', e.target.value)}>
                <option value="">All in my department</option>
                {branches.map(b => <option key={b} value={b}>{b}</option>)}
              </select>
            </div>
            <div>
              <label className="form-label">Batch</label>
              <select className="form-select" value={filters.batch} onChange={e => set('batch', e.target.value)}>
                <option value="">All batches in department</option>
                {batchYears.map(y => <option key={y} value={y}>{batchLabel(y)}</option>)}
              </select>
            </div>
            <div>
              <label className="form-label">From</label>
              <input type="date" className="form-input" value={filters.from} onChange={e => set('from', e.target.value)} />
            </div>
            <div>
              <label className="form-label">To</label>
              <input type="date" className="form-input" value={filters.to} onChange={e => set('to', e.target.value)} />
            </div>
          </div>
          <div className="flex gap-2">
            <button onClick={fetchReport} disabled={loading || scopeLoading} className="btn-primary flex items-center gap-1.5 disabled:opacity-50">
              {loading && <Loader2 size={14} className="animate-spin" />} {loading ? 'Loading…' : 'Generate Report'}
            </button>
            {data.length > 0 && (
              <button onClick={exportCSV} className="btn-ghost flex items-center gap-1.5">
                <Download size={14} /> Export CSV
              </button>
            )}
          </div>
        </div>

        {data.length > 0 && (
          <div className="card overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-100">
                <tr>
                  {['Student', 'USN', 'Branch', 'Batch', 'Faculty', 'Purpose', 'Institution', 'Status', 'Decision Date', 'Placement'].map(h => (
                    <th key={h} className="px-4 py-3 text-left text-xs font-medium text-gray-500 whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {data.map(r => (
                  <tr key={r.id} className="hover:bg-gray-50/50 transition-colors">
                    <td className="px-4 py-3 font-medium text-gray-800">{r.student?.name}</td>
                    <td className="px-4 py-3 text-gray-500">{r.student?.usn}</td>
                    <td className="px-4 py-3 text-gray-500">{r.student?.branch}</td>
                    <td className="px-4 py-3 text-gray-500 whitespace-nowrap">{batchLabel(r.student?.batch)}</td>
                    <td className="px-4 py-3 text-gray-600">{r.faculty?.name}</td>
                    <td className="px-4 py-3 text-gray-600 max-w-[140px] truncate">{r.purpose}</td>
                    <td className="px-4 py-3 text-gray-600 max-w-[160px] truncate">{r.institution_name || '—'}</td>
                    <td className="px-4 py-3">
                      <span className={r.status === 'pending' ? 'badge-pending' : r.status === 'approved' ? 'badge-approved' : r.status === 'withdrawn' ? 'badge bg-gray-100 text-gray-600' : 'badge-rejected'}>{r.status}</span>
                    </td>
                    <td className="px-4 py-3 text-gray-400 text-xs whitespace-nowrap">{formatDate(r.decision_at || r.approved_at) || '—'}</td>
                    <td className="px-4 py-3 text-gray-600 text-xs">{r.placement_status || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {higherEd?.records?.length > 0 && (!filters.batch || Number(filters.batch) === Number(higherEd.batchYear)) && (
          <div className="card overflow-x-auto">
            <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between gap-3">
              <h3 className="font-display font-semibold text-gray-900 flex items-center gap-2">
                <GraduationCap size={16} className="text-primary" /> Higher Education · {higherEd.batch}
              </h3>
              <span className="text-xs text-gray-400">{higherEd.count} records</span>
            </div>
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-100">
                <tr>
                  {['Student', 'USN', 'PG Course', 'Institution'].map(h => (
                    <th key={h} className="px-4 py-3 text-left text-xs font-medium text-gray-500 whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {higherEd.records.map(r => (
                  <tr key={r.usn} className="hover:bg-gray-50/50 transition-colors">
                    <td className="px-4 py-3 font-medium text-gray-800">{r.name}</td>
                    <td className="px-4 py-3 text-gray-500">{r.usn}</td>
                    <td className="px-4 py-3 text-gray-600">{r.pg_course}</td>
                    <td className="px-4 py-3 text-gray-600">{r.institution}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </Layout>
  )
}

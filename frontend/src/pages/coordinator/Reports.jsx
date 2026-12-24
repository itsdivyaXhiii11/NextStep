import { useEffect, useState } from 'react'
import { LayoutDashboard, List, BarChart2, Users, Download, Filter } from 'lucide-react'
import Layout from '../../components/Layout'
import api from '../../utils/api'
import toast from 'react-hot-toast'

const NAV = [
  { to: '/coordinator',          label: 'Dashboard', icon: LayoutDashboard },
  { to: '/coordinator/requests', label: 'Requests',  icon: List },
  { to: '/coordinator/reports',  label: 'Reports',   icon: BarChart2 },
  { to: '/coordinator/users',    label: 'Users',     icon: Users },
]

const BRANCHES = ['CSE', 'ISE', 'ECE', 'EEE', 'ME', 'Civil', 'AI & ML', 'Data Science']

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
  const [loading, setLoading] = useState(false)
  const [filters, setFilters] = useState({ status: '', branch: '', from: '', to: '' })
  const set = (k, v) => setFilters(f => ({ ...f, [k]: v }))

  async function fetchReport() {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      Object.entries(filters).forEach(([k, v]) => v && params.append(k, v))
      const r = await api.get('/reports/export?' + params.toString())
      setData(r.data.data || [])
      toast.success(`${r.data.count} records loaded`)
    } catch { toast.error('Failed to load report') } finally { setLoading(false) }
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
      r.student?.name, r.student?.usn, r.student?.branch, r.student?.batch,
      r.faculty?.name, r.purpose, r.institution_name, r.program_name,
      r.status, formatDate(r.created_at), formatDate(r.decision_at || r.approved_at),
      r.placement_status, r.company_name, r.package_lpa, r.program_admitted,
    ])
    const csv = [headers, ...rows].map(row => row.map(csvCell).join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url; a.download = 'nextstep_report.csv'; a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <Layout navItems={NAV} title="Reports">
      <div className="space-y-5">
        <div className="card p-5">
          <h3 className="font-display font-semibold text-gray-900 mb-4 flex items-center gap-2">
            <Filter size={15} /> Filter Report
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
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
                <option value="">All</option>
                {BRANCHES.map(b => <option key={b} value={b}>{b}</option>)}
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
            <button onClick={fetchReport} disabled={loading} className="btn-primary flex items-center gap-1.5">
              {loading ? 'Loading…' : 'Generate Report'}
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
                  {['Student', 'USN', 'Branch', 'Faculty', 'Purpose', 'Institution', 'Status', 'Decision Date', 'Placement'].map(h => (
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
      </div>
    </Layout>
  )
}

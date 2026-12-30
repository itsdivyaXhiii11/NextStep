import { useEffect, useMemo, useState } from 'react'
import {
  Users, Briefcase, Building2, Search, ShieldCheck,
  CheckCircle, Clock, XCircle, GraduationCap, FileText, Eye, Download,
  Loader2, MapPin, Wallet, RefreshCw, Filter, X,
} from 'lucide-react'
import Layout from '../../components/Layout'
import OfferLetterModal, {
  OFFER_STATUS, formatCompensation, formatDate,
} from '../../components/OfferLetterModal'
import api from '../../utils/api'
import toast from 'react-hot-toast'
import { batchLabel } from '../../constants/academics'
import { COORDINATOR_NAV } from '../../constants/coordinatorNav'

const EMPTY_FILTERS = { search: '', category: '', status: '', company: '', branch: '', batch: '' }

function filenameFromDisposition(disposition, fallback) {
  const match = /filename="([^"]+)"/i.exec(disposition || '')
  return match?.[1] || fallback
}

export default function CoordPlacements() {
  const [records, setRecords] = useState([])
  const [summary, setSummary] = useState(null)
  const [scope, setScope] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [filters, setFilters] = useState(EMPTY_FILTERS)
  const [previewOffer, setPreviewOffer] = useState(null)
  const [downloading, setDownloading] = useState(null)

  async function loadOffers(showSpinner = true) {
    if (showSpinner) setLoading(true)
    setError('')
    try {
      const { data } = await api.get('/placement')
      setRecords(data.records || [])
      setSummary(data.summary || null)
      setScope(data.scope || null)
    } catch (err) {
      const message = err.response?.data?.error || 'Failed to load placement offers'
      setError(message)
      toast.error(message)
    } finally {
      if (showSpinner) setLoading(false)
    }
  }

  useEffect(() => { loadOffers() }, [])

  const setFilter = (key, value) => setFilters(f => ({ ...f, [key]: value }))
  const clearFilters = () => setFilters(EMPTY_FILTERS)
  const hasFilters = Object.values(filters).some(Boolean)

  const branchOptions = useMemo(() => {
    if (scope?.branches?.length) return scope.branches
    const set = new Set()
    records.forEach(r => { if (r.student?.branch) set.add(r.student.branch) })
    return [...set]
  }, [records, scope])

  const batchChoices = useMemo(() => {
    const set = new Set()
    records.forEach(r => {
      const y = Number(r.student?.batch)
      if (Number.isInteger(y) && y > 0) set.add(y)
    })
    return [...set].sort((a, b) => b - a)
  }, [records])

  const filtered = useMemo(() => {
    const q = filters.search.trim().toLowerCase()
    return records.filter(r => {
      if (filters.category && r.category !== filters.category) return false
      if (filters.status && r.status !== filters.status) return false
      if (filters.company && (r.company || '').trim().toLowerCase() !== filters.company.toLowerCase()) return false
      if (filters.branch && r.student?.branch !== filters.branch) return false
      if (filters.batch && Number(r.student?.batch) !== Number(filters.batch)) return false
      if (!q) return true
      return [
        r.company, r.role, r.location, r.student?.name, r.student?.usn,
        r.student?.branch, r.student?.batch, r.student?.batch ? batchLabel(r.student.batch) : '',
        r.student?.email,
      ].some(v => String(v || '').toLowerCase().includes(q))
    })
  }, [records, filters])

  async function downloadOffer(offer) {
    setDownloading(offer.id)
    try {
      const res = await api.get(`/placement/${offer.id}/offer-letter`, {
        params: { download: 1 },
        responseType: 'blob',
      })
      const blob = new Blob([res.data], { type: 'application/pdf' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = filenameFromDisposition(
        res.headers?.['content-disposition'],
        `Offer-${offer.student?.usn || offer.id.slice(0, 8)}.pdf`
      )
      document.body.appendChild(link)
      link.click()
      link.remove()
      URL.revokeObjectURL(url)
    } catch (err) {
      toast.error(err.response?.data?.error || 'Could not download offer letter')
    } finally {
      setDownloading(null)
    }
  }

  const s = summary || {
    total: 0, placements: 0, internships: 0, verified: 0, pending: 0,
    rejected: 0, withdrawn: 0, students: 0, companies: 0, companyStats: [],
  }

  const statCards = [
    {
      key: 'total', label: 'Total Offers', value: s.total, icon: Briefcase,
      color: 'text-primary bg-primary-soft',
      active: !filters.category && !filters.status && !filters.company && !filters.branch && !filters.batch && !filters.search,
      onClick: () => clearFilters(),
    },
    {
      key: 'placements', label: 'Placements', value: s.placements, icon: Building2,
      color: 'text-role-student bg-role-student-container',
      active: filters.category === 'Placement' && !filters.status && !filters.batch,
      onClick: () => setFilters({ ...EMPTY_FILTERS, category: 'Placement' }),
    },
    {
      key: 'internships', label: 'Internships', value: s.internships, icon: GraduationCap,
      color: 'text-role-coordinator bg-role-coordinator-container',
      active: filters.category === 'Internship' && !filters.status && !filters.batch,
      onClick: () => setFilters({ ...EMPTY_FILTERS, category: 'Internship' }),
    },
    {
      key: 'verified', label: 'Verified', value: s.verified, icon: CheckCircle,
      color: 'text-emerald-600 bg-emerald-50',
      active: filters.status === 'approved' && !filters.category && !filters.batch,
      onClick: () => setFilters({ ...EMPTY_FILTERS, status: 'approved' }),
    },
    {
      key: 'pending', label: 'Pending verification', value: s.pending, icon: Clock,
      color: 'text-amber-600 bg-amber-50',
      active: filters.status === 'pending' && !filters.category && !filters.batch,
      onClick: () => setFilters({ ...EMPTY_FILTERS, status: 'pending' }),
    },
    {
      key: 'rejected', label: 'Needs attention', value: s.rejected, icon: XCircle,
      color: 'text-red-500 bg-red-50',
      active: filters.status === 'rejected' && !filters.category && !filters.batch,
      onClick: () => setFilters({ ...EMPTY_FILTERS, status: 'rejected' }),
    },
    {
      key: 'students', label: 'Students with offers', value: s.students, icon: Users,
      color: 'text-blue-600 bg-blue-50',
    },
    {
      key: 'companies', label: 'Companies', value: s.companies, icon: Building2,
      color: 'text-slate-600 bg-slate-100',
    },
  ]

  return (
    <Layout navItems={COORDINATOR_NAV} title="Placements & Internships">
      <div className="flex flex-col gap-gutter-lg">

        {/* Hero */}
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col sm:flex-row sm:items-center gap-gutter-md justify-between">
          <div className="flex flex-col gap-gutter-xs min-w-0">
            <span className="font-label text-label-sm text-role-coordinator">Placement &amp; Internship Cell</span>
            <h2 className="font-headline text-headline-md text-light-on-surface">Every offer in one centered view</h2>
            <p className="font-body text-body-md text-light-on-surface-variant max-w-2xl">
              Company-wise and student-wise counts, verification status and all offer letters with PDF previews.
            </p>
            <div className="inline-flex items-center gap-1.5 font-label text-label-sm bg-role-coordinator-container text-role-coordinator rounded-full px-2.5 py-0.5 mt-1 w-fit">
              <ShieldCheck size={13} />
              {scope?.department || 'Your department'} only{scope?.branches?.length ? ` · ${scope.branches.join(', ')}` : ''}
            </div>
          </div>
          <div className="flex items-center gap-gutter-sm shrink-0 flex-wrap">
            {s.pending > 0 && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-status-pending-container text-status-pending font-label text-label-sm">
                <Clock size={14} /> {s.pending} pending
              </span>
            )}
            <button
              type="button"
              onClick={() => loadOffers(false)}
              className="btn-primary"
            >
              <RefreshCw size={16} /> Refresh
            </button>
          </div>
        </section>

        {/* Stats — clickable filters */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {statCards.map(card => {
            const clickable = Boolean(card.onClick)
            const Wrapper = clickable ? 'button' : 'div'
            return (
              <Wrapper
                key={card.key}
                type={clickable ? 'button' : undefined}
                onClick={card.onClick}
                className={`card p-4 text-left transition-all ${clickable ? 'hover:border-primary/35 hover:shadow-sm cursor-pointer' : ''} ${card.active ? 'ring-2 ring-primary border-primary' : ''}`}
              >
                <div className={`w-9 h-9 rounded flex items-center justify-center mb-3 ${card.color}`}>
                  <card.icon size={17} />
                </div>
                <p className="text-2xl font-display font-semibold text-gray-900">{card.value}</p>
                <p className="text-xs text-gray-500 mt-0.5">{card.label}</p>
              </Wrapper>
            )
          })}
        </div>

        {/* Company-wise overview */}
        {!loading && !error && (s.companyStats?.length > 0) && (
          <div className="card overflow-hidden">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-5 py-4 border-b border-slate-100">
              <div>
                <h3 className="font-display font-semibold text-gray-900 flex items-center gap-2">
                  <Building2 size={16} className="text-primary" /> Company-wise overview
                </h3>
                <p className="text-xs text-gray-400 mt-0.5">Click a company to see exactly which students have offers there.</p>
              </div>
              {filters.company && (
                <button
                  type="button"
                  onClick={() => setFilter('company', '')}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline self-start sm:self-auto"
                >
                  <X size={12} /> Clear company filter: {filters.company}
                </button>
              )}
            </div>
            <div className="overflow-x-auto max-h-72 overflow-y-auto">
              <table className="w-full text-sm min-w-[720px]">
                <thead className="bg-slate-50 sticky top-0 z-10">
                  <tr className="text-left text-[10px] uppercase tracking-wide text-slate-400">
                    <th className="px-5 py-2.5 font-semibold">Company</th>
                    <th className="px-3 py-2.5 font-semibold text-center">Total</th>
                    <th className="px-3 py-2.5 font-semibold text-center">Placements</th>
                    <th className="px-3 py-2.5 font-semibold text-center">Internships</th>
                    <th className="px-3 py-2.5 font-semibold text-center">Verified</th>
                    <th className="px-3 py-2.5 font-semibold text-center">Pending</th>
                    <th className="px-5 py-2.5 font-semibold text-center">Students</th>
                  </tr>
                </thead>
                <tbody>
                  {s.companyStats.map(c => {
                    const selected = filters.company.toLowerCase() === c.company.toLowerCase()
                    return (
                      <tr
                        key={c.company}
                        onClick={() => setFilter('company', selected ? '' : c.company)}
                        className={`border-t border-slate-50 cursor-pointer transition-colors ${selected ? 'bg-primary-soft/70' : 'hover:bg-slate-50'}`}
                      >
                        <td className="px-5 py-2.5 font-medium text-slate-800">{c.company}</td>
                        <td className="px-3 py-2.5 text-center font-semibold text-slate-900">{c.total}</td>
                        <td className="px-3 py-2.5 text-center text-slate-600">{c.placements}</td>
                        <td className="px-3 py-2.5 text-center text-slate-600">{c.internships}</td>
                        <td className="px-3 py-2.5 text-center text-emerald-600 font-medium">{c.verified}</td>
                        <td className="px-3 py-2.5 text-center text-amber-600 font-medium">{c.pending}</td>
                        <td className="px-5 py-2.5 text-center text-slate-600">{c.students}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Filters */}
        <div className="card p-4">
          <div className="flex flex-col lg:flex-row lg:items-center gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                className="form-input !pl-10 !py-2.5 text-sm"
                placeholder="Search student, USN, company, role or location…"
                value={filters.search}
                onChange={e => setFilter('search', e.target.value)}
              />
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-2.5">
              <select className="form-select !py-2.5 text-sm" value={filters.category} onChange={e => setFilter('category', e.target.value)}>
                <option value="">All types</option>
                <option value="Placement">Placement</option>
                <option value="Internship">Internship</option>
              </select>
              <select className="form-select !py-2.5 text-sm" value={filters.status} onChange={e => setFilter('status', e.target.value)}>
                <option value="">All statuses</option>
                <option value="pending">Pending verification</option>
                <option value="approved">Verified</option>
                <option value="rejected">Needs attention</option>
                <option value="withdrawn">Withdrawn</option>
              </select>
              <select className="form-select !py-2.5 text-sm" value={filters.branch} onChange={e => setFilter('branch', e.target.value)} aria-label="Filter by branch">
                <option value="">{branchOptions.length === 1 ? `${branchOptions[0]} (my department)` : 'All branches in my department'}</option>
                {branchOptions.map(b => <option key={b} value={b}>{b}</option>)}
              </select>
              <select className="form-select !py-2.5 text-sm" value={filters.batch} onChange={e => setFilter('batch', e.target.value)} aria-label="Filter by batch">
                <option value="">All batches</option>
                {batchChoices.map(y => <option key={y} value={y}>{batchLabel(y)}</option>)}
              </select>
              <select className="form-select !py-2.5 text-sm" value={filters.company} onChange={e => setFilter('company', e.target.value)}>
                <option value="">All companies</option>
                {s.companyStats.map(c => <option key={c.company} value={c.company}>{c.company} ({c.total})</option>)}
              </select>
            </div>
            {hasFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-primary border border-slate-200 rounded px-3 py-2.5 whitespace-nowrap"
              >
                <X size={13} /> Clear filters
              </button>
            )}
          </div>
        </div>

        {/* Offers table */}
        {loading ? (
          <div className="space-y-3">
            {[...Array(3)].map((_, i) => <div key={i} className="card p-4 h-24 animate-pulse bg-gray-50" />)}
          </div>
        ) : error ? (
          <div className="card p-10 text-center">
            <p className="text-sm text-gray-500">{error}</p>
            <button type="button" onClick={() => loadOffers()} className="btn-primary text-sm mt-4">Try again</button>
          </div>
        ) : (
          <div className="card overflow-hidden">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-5 py-4 border-b border-slate-100">
              <div>
                <h3 className="font-display font-semibold text-gray-900 flex items-center gap-2">
                  <Filter size={15} className="text-primary" /> Offer records
                </h3>
                <p className="text-xs text-gray-400 mt-0.5">
                  Showing {filtered.length} of {records.length} offer{records.length === 1 ? '' : 's'}
                  {s.withdrawn > 0 ? ` · ${s.withdrawn} withdrawn` : ''}
                </p>
              </div>
            </div>

            {records.length === 0 ? (
              <div className="p-12 text-center">
                <Briefcase size={34} className="text-gray-200 mx-auto mb-2" />
                <p className="text-sm font-medium text-gray-500">No placement or internship offers yet</p>
                <p className="text-xs text-gray-400 mt-1">Student submissions will appear here with their offer letter PDFs.</p>
              </div>
            ) : filtered.length === 0 ? (
              <div className="p-12 text-center">
                <Search size={30} className="text-gray-200 mx-auto mb-2" />
                <p className="text-sm font-medium text-gray-500">No offers match your filters</p>
                <button type="button" onClick={clearFilters} className="text-xs font-semibold text-primary hover:underline mt-2">Clear filters</button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm min-w-[1040px]">
                  <thead className="bg-slate-50">
                    <tr className="text-left text-[10px] uppercase tracking-wide text-slate-400">
                      <th className="px-5 py-3 font-semibold">Student</th>
                      <th className="px-3 py-3 font-semibold">Company & Role</th>
                      <th className="px-3 py-3 font-semibold">Type</th>
                      <th className="px-3 py-3 font-semibold">Compensation</th>
                      <th className="px-3 py-3 font-semibold">Location & Dates</th>
                      <th className="px-3 py-3 font-semibold">Status</th>
                      <th className="px-5 py-3 font-semibold text-right">Offer Letter</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map(offer => {
                      const status = OFFER_STATUS[offer.status] || OFFER_STATUS.pending
                      return (
                        <tr key={offer.id} className="border-t border-slate-50 hover:bg-slate-50/70 align-top">
                          <td className="px-5 py-3.5">
                            <div className="flex items-start gap-2.5">
                              <div className="w-8 h-8 rounded bg-primary-soft text-primary flex items-center justify-center text-xs font-semibold shrink-0">
                                {(offer.student?.name || 'S').split(' ').filter(Boolean).map(p => p[0]).slice(0, 2).join('').toUpperCase()}
                              </div>
                              <div className="min-w-0">
                                <p className="font-semibold text-slate-900 text-sm leading-tight">{offer.student?.name || 'Unknown student'}</p>
                                <p className="text-xs text-slate-500 mt-0.5">{offer.student?.usn || '—'}</p>
                                <p className="text-[11px] text-slate-400 mt-0.5">
                                  {offer.student?.branch || '—'} · {batchLabel(offer.student?.batch)}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="px-3 py-3.5">
                            <p className="font-medium text-slate-800">{offer.company || '—'}</p>
                            <p className="text-xs text-slate-500 mt-0.5">{offer.role || '—'}</p>
                          </td>
                          <td className="px-3 py-3.5">
                            <span className="badge bg-primary-soft text-primary">{offer.category}</span>
                          </td>
                          <td className="px-3 py-3.5">
                            <p className="text-slate-800 font-medium text-xs flex items-center gap-1.5">
                              <Wallet size={12} className="text-slate-400" /> {formatCompensation(offer)}
                            </p>
                          </td>
                          <td className="px-3 py-3.5">
                            <p className="text-xs text-slate-600 flex items-center gap-1.5">
                              <MapPin size={12} className="text-slate-400" /> {offer.location || '—'}
                            </p>
                            <p className="text-[11px] text-slate-400 mt-1">
                              Offer: {formatDate(offer.offer_date)} · Joining: {formatDate(offer.joining_date)}
                            </p>
                          </td>
                          <td className="px-3 py-3.5">
                            <span className={status.className}>{status.label}</span>
                            {offer.remarks && (
                              <p className="text-[11px] text-slate-400 mt-1 max-w-[180px] line-clamp-2" title={offer.remarks}>{offer.remarks}</p>
                            )}
                            <p className="text-[11px] text-slate-400 mt-1">Submitted {formatDate(offer.created_at)}</p>
                          </td>
                          <td className="px-5 py-3.5">
                            <div className="flex items-center justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => setPreviewOffer(offer)}
                                className={`inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded transition-colors whitespace-nowrap ${
                                  offer.status === 'pending'
                                    ? 'bg-primary text-white hover:bg-primary-dark'
                                    : 'border border-primary/25 text-primary bg-primary-soft/60 hover:bg-primary-soft'
                                }`}
                              >
                                {offer.status === 'pending' ? <FileText size={13} /> : <Eye size={13} />}
                                {offer.status === 'pending' ? 'Review' : 'View PDF'}
                              </button>
                              <button
                                type="button"
                                onClick={() => downloadOffer(offer)}
                                disabled={downloading === offer.id || !offer.has_offer_letter}
                                title="Download offer letter PDF"
                                aria-label={`Download offer letter for ${offer.student?.name || 'student'}`}
                                className="p-2 rounded border border-slate-200 text-slate-500 hover:text-primary hover:border-primary/30 transition-colors disabled:opacity-40"
                              >
                                {downloading === offer.id ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
                              </button>
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>

      {previewOffer && (
        <OfferLetterModal
          offer={previewOffer}
          reviewable
          onClose={() => setPreviewOffer(null)}
          onUpdated={() => loadOffers(false)}
        />
      )}
    </Layout>
  )
}

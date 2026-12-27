import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  Search, Filter, ChevronLeft, ChevronRight, ExternalLink, X, FileText,
  Stamp, ShieldCheck, Upload, Eye, Download, Loader2,
} from 'lucide-react'
import Layout from '../../components/Layout'
import DocumentUploadModal from '../../components/DocumentUploadModal'
import DocumentPreviewModal from '../../components/DocumentPreviewModal'
import { useAuth } from '../../context/AuthContext'
import api from '../../utils/api'
import toast from 'react-hot-toast'
import { COORDINATOR_NAV } from '../../constants/coordinatorNav'
import { batchLabel, managedBranches } from '../../constants/academics'
import { downloadSubmittedDocument } from '../../utils/documents'

const PAGE_SIZE = 10

const STATUS_STYLE = {
  pending:   'badge-pending',
  approved:  'badge-approved',
  rejected:  'badge-rejected',
  withdrawn: 'inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-600',
}

export default function CoordRequests() {
  const { user } = useAuth()
  const [filters, setFilters] = useState({ status: '', branch: '', batch: '', faculty_id: '', from: '', to: '', search: '' })
  const [faculty, setFaculty] = useState([])
  const [page, setPage] = useState(1)
  const [data, setData] = useState({ requests: [], total: 0, page: 1, limit: PAGE_SIZE, batches: [], scope: null })
  const [loading, setLoading] = useState(true)
  const [selected, setSelected] = useState(null)
  const [docModal, setDocModal] = useState(null)
  const [preview, setPreview] = useState(null)
  const [downloadingKey, setDownloadingKey] = useState('')
  const [searchParams, setSearchParams] = useSearchParams()
  const linkedId = searchParams.get('id') // set by notification and email links

  const scopeBranches = data.scope?.branches || managedBranches(user?.department || user?.branch || '')
  const department = data.scope?.department || user?.department || user?.branch || ''
  const deptFaculty = faculty.filter(f => !department || f.department === department)
  const facultyChoices = deptFaculty.length ? deptFaculty : faculty
  const batches = data.batches || []

  useEffect(() => {
    api.get('/profile/faculty')
      .then(r => setFaculty(Array.isArray(r.data) ? r.data : []))
      .catch(() => {})
  }, [])

  useEffect(() => {
    if (!linkedId) return
    let cancelled = false
    api.get(`/lor/${linkedId}`)
      .then(r => { if (!cancelled) setSelected(r.data.lor || r.data) })
      .catch(() => { if (!cancelled) toast.error('Could not open the linked request') })
    return () => { cancelled = true }
  }, [linkedId])

  function closeSelected() {
    setSelected(null)
    if (linkedId) setSearchParams({}, { replace: true })
  }

  function handleDocumentsUpdated(requestId, documents) {
    if (!requestId || !documents) return
    setData(prev => ({
      ...prev,
      requests: (prev.requests || []).map(r => (
        r.id === requestId ? { ...r, documents: { ...(r.documents || {}), ...(documents || {}) } } : r
      )),
    }))
    setSelected(prev => (
      prev && prev.id === requestId
        ? { ...prev, documents: { ...(prev.documents || {}), ...(documents || {}) } }
        : prev
    ))
  }

  // After a coordinator/faculty uploads on behalf of a student, update the
  // record and immediately open the in-portal preview (with download option).
  function handleUploaded(uploadData) {
    if (!docModal) return
    const { request, kind } = docModal
    const merged = {
      ...request,
      documents: { ...(request.documents || {}), ...(uploadData?.documents || {}) },
    }
    handleDocumentsUpdated(request.id, uploadData?.documents)
    setSelected(prev => (prev && prev.id === request.id ? merged : prev))
    setDocModal(null)
    setPreview({ request: merged, kind })
  }

  async function handleDownload(request, kind) {
    const key = `${request.id}:${kind}`
    setDownloadingKey(key)
    try {
      await downloadSubmittedDocument(request, kind)
    } finally {
      setDownloadingKey('')
    }
  }

  useEffect(() => {
    let cancelled = false
    const timer = setTimeout(async () => {
      setLoading(true)
      try {
        const params = new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE) })
        Object.entries(filters).forEach(([k, v]) => {
          if (String(v).trim()) params.set(k, String(v).trim())
        })
        const r = await api.get('/analytics/requests?' + params.toString())
        if (cancelled) return
        const next = r.data
        setData(next)
        setSelected(prev => prev ? (next.requests.find(x => x.id === prev.id) || prev) : null)
      } catch (err) {
        if (!cancelled) toast.error(err.response?.data?.error || 'Failed to load requests')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }, 250)
    return () => { cancelled = true; clearTimeout(timer) }
  }, [filters, page])

  function setFilter(key, value) {
    setFilters(f => ({ ...f, [key]: value }))
    setPage(1)
  }

  function clearFilters() {
    setFilters({ status: '', branch: '', batch: '', faculty_id: '', from: '', to: '', search: '' })
    setPage(1)
  }

  const totalPages = Math.max(1, Math.ceil((data.total || 0) / (data.limit || PAGE_SIZE)))
  const fromRow = data.total ? (page - 1) * PAGE_SIZE + 1 : 0
  const toRow = Math.min(page * PAGE_SIZE, data.total || 0)

  return (
    <Layout navItems={COORDINATOR_NAV} title="All LOR Requests">
      <div className="space-y-4">

        {/* Filters */}
        <div className="card p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-display font-semibold text-gray-900 text-sm flex items-center gap-2">
              <Filter size={14} className="text-primary" /> Filters
            </h3>
            <button type="button" onClick={clearFilters} className="text-xs text-gray-500 hover:text-primary">
              Clear all
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                className="form-input pl-8 text-sm py-2"
                placeholder="Search student, USN, faculty, institution…"
                value={filters.search}
                onChange={e => setFilter('search', e.target.value)}
              />
            </div>
            <select className="form-select text-sm py-2" value={filters.status} onChange={e => setFilter('status', e.target.value)}>
              <option value="">All statuses</option>
              <option value="pending">Pending</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
              <option value="withdrawn">Withdrawn</option>
            </select>
            <select className="form-select text-sm py-2" value={filters.branch} onChange={e => setFilter('branch', e.target.value)} aria-label="Filter by branch">
              <option value="">{scopeBranches.length === 1 ? `${scopeBranches[0]} (my department)` : 'All branches in my department'}</option>
              {scopeBranches.map(b => <option key={b} value={b}>{b}</option>)}
            </select>
            <select className="form-select text-sm py-2" value={filters.batch} onChange={e => setFilter('batch', e.target.value)} aria-label="Filter by batch">
              <option value="">All batches</option>
              {batches.map(y => <option key={y} value={y}>{batchLabel(y)}</option>)}
            </select>
            <select className="form-select text-sm py-2" value={filters.faculty_id} onChange={e => setFilter('faculty_id', e.target.value)} aria-label="Filter by faculty">
              <option value="">All faculty</option>
              {facultyChoices.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
            </select>
            <div>
              <label className="text-[11px] text-gray-400 block mb-1">From</label>
              <input type="date" className="form-input text-sm py-2" value={filters.from} onChange={e => setFilter('from', e.target.value)} />
            </div>
            <div>
              <label className="text-[11px] text-gray-400 block mb-1">To</label>
              <input type="date" className="form-input text-sm py-2" value={filters.to} onChange={e => setFilter('to', e.target.value)} />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
          {/* Listing */}
          <div className="lg:col-span-2 space-y-3">
            {loading ? (
              <div className="space-y-2">
                {[...Array(5)].map((_, i) => <div key={i} className="card p-4 h-16 animate-pulse bg-gray-50" />)}
              </div>
            ) : data.requests.length === 0 ? (
              <div className="card p-10 text-center">
                <FileText size={28} className="text-gray-200 mx-auto mb-2" />
                <p className="text-sm text-gray-400">No requests match these filters</p>
              </div>
            ) : (
              <div className="card overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50 border-b border-gray-100">
                    <tr>
                      {['Student', 'Faculty', 'Purpose / Institution', 'Status', 'Date'].map(h => (
                        <th key={h} className="px-4 py-3 text-left text-xs font-medium text-gray-500 whitespace-nowrap">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {data.requests.map(r => (
                      <tr
                        key={r.id}
                        onClick={() => setSelected(r)}
                        className={`cursor-pointer transition-colors hover:bg-primary-soft/30 ${selected?.id === r.id ? 'bg-primary-soft/50' : ''}`}>
                        <td className="px-4 py-3">
                          <p className="font-medium text-gray-800">{r.student?.name || '—'}</p>
                          <p className="text-xs text-gray-400">{r.student?.usn || '—'} · {r.student?.branch || '—'} · {batchLabel(r.student?.batch)}</p>
                        </td>
                        <td className="px-4 py-3 text-gray-600 whitespace-nowrap">{r.faculty?.name || '—'}</td>
                        <td className="px-4 py-3">
                          <p className="text-gray-700 max-w-[200px] truncate">{r.purpose}</p>
                          <p className="text-xs text-gray-400 max-w-[200px] truncate">{r.institution_name || '—'}</p>
                        </td>
                        <td className="px-4 py-3">
                          <span className={STATUS_STYLE[r.status] || STATUS_STYLE.withdrawn}>{r.status}</span>
                        </td>
                        <td className="px-4 py-3 text-xs text-gray-400 whitespace-nowrap">
                          {new Date(r.created_at).toLocaleDateString('en-IN')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Pagination */}
            <div className="flex items-center justify-between text-sm">
              <p className="text-xs text-gray-400">
                {data.total ? `Showing ${fromRow}–${toRow} of ${data.total}` : 'No results'}
              </p>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setPage(p => Math.max(1, p - 1))}
                  disabled={page <= 1 || loading}
                  className="p-1.5 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed">
                  <ChevronLeft size={15} />
                </button>
                <span className="text-xs text-gray-500 px-2">Page {page} of {totalPages}</span>
                <button
                  type="button"
                  onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                  disabled={page >= totalPages || loading}
                  className="p-1.5 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed">
                  <ChevronRight size={15} />
                </button>
              </div>
            </div>
          </div>

          {/* Read-only detail panel */}
          <div className="lg:sticky lg:top-20">
            {!selected ? (
              <div className="card p-6 text-center">
                <FileText size={26} className="text-gray-200 mx-auto mb-2" />
                <p className="text-sm text-gray-400">Select a request to view its details</p>
              </div>
            ) : (
              <div className="card p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs text-gray-400">Request details</p>
                    <h3 className="font-display font-semibold text-gray-900 text-base mt-0.5">
                      {selected.student?.name || 'Student'}
                    </h3>
                  </div>
                  <button type="button" onClick={closeSelected}
                    className="p-1.5 rounded-lg text-gray-400 hover:bg-gray-100 hover:text-gray-600">
                    <X size={15} />
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <span className={STATUS_STYLE[selected.status] || STATUS_STYLE.withdrawn}>{selected.status}</span>
                  <span className="text-xs text-gray-400">
                    {new Date(selected.created_at).toLocaleDateString('en-IN')}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3 text-sm">
                  {[
                    { label: 'USN', value: selected.student?.usn },
                    { label: 'Branch', value: selected.student?.branch },
                    { label: 'Batch', value: batchLabel(selected.student?.batch) },
                    { label: 'Deadline', value: selected.deadline ? new Date(selected.deadline).toLocaleDateString('en-IN') : null },
                    { label: 'Purpose', value: selected.purpose },
                    { label: 'Institution', value: selected.institution_name },
                    { label: 'Program', value: selected.program_name },
                    { label: 'Faculty', value: selected.faculty?.name },
                  ].map(f => (
                    <div key={f.label} className="bg-gray-50 rounded-xl px-3 py-2">
                      <p className="text-[10px] uppercase tracking-wide text-gray-400">{f.label}</p>
                      <p className="text-xs font-medium text-gray-800 mt-0.5 break-words">{f.value || '—'}</p>
                    </div>
                  ))}
                </div>

                {selected.additional_info && (
                  <div>
                    <p className="text-xs text-gray-400 mb-1">Additional information</p>
                    <p className="text-sm text-gray-600 bg-gray-50 rounded-xl p-3 whitespace-pre-wrap">{selected.additional_info}</p>
                  </div>
                )}

                {selected.faculty_remarks && (
                  <div>
                    <p className="text-xs text-gray-400 mb-1">Faculty remarks</p>
                    <p className="text-sm text-gray-600 bg-gray-50 rounded-xl p-3 italic whitespace-pre-wrap">"{selected.faculty_remarks}"</p>
                  </div>
                )}

                {(selected.placement_status || selected.company_name || selected.program_admitted) && (
                  <div className="border-t border-gray-100 pt-3">
                    <p className="text-xs text-gray-400 mb-2">Outcome</p>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <p><span className="text-gray-400">Status:</span> {selected.placement_status || '—'}</p>
                      <p><span className="text-gray-400">Company:</span> {selected.company_name || '—'}</p>
                      <p><span className="text-gray-400">Package:</span> {selected.package_lpa ? `${selected.package_lpa} LPA` : '—'}</p>
                      <p><span className="text-gray-400">Program:</span> {selected.program_admitted || '—'}</p>
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap gap-2 border-t border-gray-100 pt-3">
                  {selected.sop_url && (
                    <a href={selected.sop_url} target="_blank" rel="noreferrer"
                      className="text-xs flex items-center gap-1 text-primary bg-primary-soft px-2.5 py-1.5 rounded-lg">
                      <ExternalLink size={11} /> SOP
                    </a>
                  )}
                  {selected.resume_url && (
                    <a href={selected.resume_url} target="_blank" rel="noreferrer"
                      className="text-xs flex items-center gap-1 text-primary bg-primary-soft px-2.5 py-1.5 rounded-lg">
                      <ExternalLink size={11} /> Resume
                    </a>
                  )}
                  {selected.pdf_url && (
                    <a href={selected.pdf_url} target="_blank" rel="noreferrer"
                      className="text-xs flex items-center gap-1 text-emerald-700 bg-emerald-50 px-2.5 py-1.5 rounded-lg">
                      <ExternalLink size={11} /> LOR PDF
                    </a>
                  )}
                </div>

                {selected.status === 'approved' && (
                  <div className="border-t border-gray-100 pt-3 space-y-2.5">
                    <div>
                      <p className="text-xs font-semibold text-slate-700">Post-approval documents</p>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Stamped LOR hard copy and admission proof. Upload on behalf of the student if they cannot.
                      </p>
                    </div>
                    {[
                      { kind: 'hard_copy', label: 'Stamped LOR hard copy', icon: Stamp },
                      { kind: 'admission_doc', label: 'Admission proof / College ID', icon: ShieldCheck },
                    ].map(({ kind, label, icon: Icon }) => {
                      const doc = selected.documents?.[kind]
                      return (
                        <div key={kind} className={`rounded-xl border px-3 py-2.5 ${doc ? 'border-emerald-100 bg-emerald-50/50' : 'border-slate-200 bg-slate-50/60'}`}>
                          <div className="flex items-center gap-2">
                            <Icon size={14} className={doc ? 'text-emerald-600' : 'text-slate-400'} />
                            <p className="text-xs font-semibold text-slate-700">{label}</p>
                          </div>
                          {doc ? (
                            <>
                              <p className="text-[11px] text-emerald-700 mt-1 break-words">
                                {doc.document_type}{doc.college_name ? ` · ${doc.college_name}` : ''}
                              </p>
                              <p className="text-[11px] text-slate-400 mt-0.5">
                                {new Date(doc.uploaded_at).toLocaleDateString('en-IN')}
                                {doc.uploaded_by_role !== 'student' && doc.uploaded_by_name ? ` · uploaded by ${doc.uploaded_by_name}` : ' · uploaded by student'}
                              </p>
                            </>
                          ) : (
                            <p className="text-[11px] text-slate-400 mt-1">Not submitted yet</p>
                          )}
                          <div className="flex flex-wrap gap-2 mt-2">
                            {doc?.file_url && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => setPreview({ request: selected, kind })}
                                  className="text-[11px] inline-flex items-center gap-1 text-emerald-700 bg-emerald-50 px-2 py-1 rounded-lg font-medium hover:bg-emerald-100 transition-colors"
                                >
                                  <Eye size={10} /> Preview
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDownload(selected, kind)}
                                  disabled={downloadingKey === `${selected.id}:${kind}`}
                                  className="text-[11px] inline-flex items-center gap-1 text-slate-700 bg-white border border-slate-200 px-2 py-1 rounded-lg font-medium hover:bg-slate-50 transition-colors disabled:opacity-50"
                                >
                                  {downloadingKey === `${selected.id}:${kind}`
                                    ? <Loader2 size={10} className="animate-spin" />
                                    : <Download size={10} />} Download
                                </button>
                              </>
                            )}
                            <button
                              type="button"
                              onClick={() => setDocModal({ request: selected, kind })}
                              className="text-[11px] inline-flex items-center gap-1 font-semibold text-primary border border-primary/30 px-2 py-1 rounded-lg hover:bg-primary-soft transition-colors"
                            >
                              <Upload size={10} /> {doc ? 'Replace on behalf' : 'Upload on behalf'}
                            </button>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {docModal && (
        <DocumentUploadModal
          request={docModal.request}
          initialKind={docModal.kind}
          onBehalf
          onClose={() => setDocModal(null)}
          onUploaded={handleUploaded}
        />
      )}

      {preview && (
        <DocumentPreviewModal
          request={preview.request}
          kind={preview.kind}
          onClose={() => setPreview(null)}
        />
      )}
    </Layout>
  )
}

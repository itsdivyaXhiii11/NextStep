import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  LayoutDashboard, List, User, ExternalLink, ChevronDown, ChevronUp,
  Search, ChevronLeft, ChevronRight, FileText, AlertTriangle, PenLine,
  Stamp, ShieldCheck, Upload,
} from 'lucide-react'
import Layout from '../../components/Layout'
import LetterEditor from '../../components/LetterEditor'
import DocumentUploadModal from '../../components/DocumentUploadModal'
import api from '../../utils/api'
import toast from 'react-hot-toast'
import { batchLabel } from '../../constants/academics'

const NAV = [
  { to: '/faculty',          label: 'Dashboard', icon: LayoutDashboard },
  { to: '/faculty/requests', label: 'Requests',  icon: List },
  { to: '/faculty/profile',  label: 'Profile',   icon: User },
]

const PAGE_SIZE = 10
const FILTERS = [
  { val: 'pending',   label: 'Pending' },
  { val: 'approved',  label: 'Approved' },
  { val: 'rejected',  label: 'Rejected' },
  { val: 'withdrawn', label: 'Withdrawn' },
  { val: '',          label: 'All' },
]

const BADGE = {
  pending:   'badge-pending',
  approved:  'badge-approved',
  rejected:  'badge-rejected',
  withdrawn: 'inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-600',
}

function isOverdue(req) {
  if (req.status !== 'pending' || !req.deadline) return false
  const endOfDeadline = new Date(req.deadline)
  endOfDeadline.setHours(23, 59, 59, 999)
  return endOfDeadline.getTime() < Date.now()
}

function splitAdditionalInfo(value) {
  const raw = String(value || '')
  const marker = '\n\n[Change requested] '
  const idx = raw.lastIndexOf(marker)
  if (idx === -1) return { original: raw, changeNote: '' }
  return {
    original: raw.slice(0, idx).trim(),
    changeNote: raw.slice(idx + marker.length).trim(),
  }
}

export default function FacultyRequests() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [filter, setFilter] = useState(() => {
    const s = searchParams.get('status')
    return s && ['pending', 'approved', 'rejected', 'withdrawn', ''].includes(s) ? s : 'pending'
  })
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [requests, setRequests] = useState([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [expanded, setExpanded] = useState(null)
  const [editingId, setEditingId] = useState(null)
  const [docModal, setDocModal] = useState(null)
  const linkedId = searchParams.get('id') // set by notification and email links

  useEffect(() => {
    let cancelled = false
    const timer = setTimeout(async () => {
      setLoading(true)
      try {
        if (linkedId) {
          const { data } = await api.get(`/lor/${linkedId}`)
          if (cancelled) return
          const lor = data.lor || data
          setRequests([lor])
          setTotal(1)
          setFilter(lor.status)
          setExpanded(lor.id)
          return
        }
        const params = new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE) })
        if (filter) params.set('status', filter)
        if (search.trim()) params.set('search', search.trim())
        const r = await api.get('/lor?' + params.toString())
        if (cancelled) return
        setRequests(r.data.requests || [])
        setTotal(r.data.total || 0)
      } catch (err) {
        if (!cancelled) toast.error(err.response?.data?.error || 'Failed to load requests')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }, 250)
    return () => { cancelled = true; clearTimeout(timer) }
  }, [filter, page, search, linkedId])

  function changeFilter(val) {
    setFilter(val)
    setPage(1)
    setExpanded(null)
    setEditingId(null)
    const next = {}
    if (val) next.status = val
    setSearchParams(next, { replace: true })
  }

  function handleDecisionDone(reqId, updatedLor, decision) {
    setRequests(prev => prev.map(r => r.id === reqId ? { ...r, ...(updatedLor || {}), status: updatedLor?.status || decision } : r))
    setEditingId(null)
  }

  function handleDocumentsUpdated(requestId, documents) {
    if (!requestId || !documents) return
    setRequests(prev => prev.map(r => (
      r.id === requestId ? { ...r, documents: { ...(r.documents || {}), ...documents } } : r
    )))
  }

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const fromRow = total ? (page - 1) * PAGE_SIZE + 1 : 0
  const toRow = Math.min(page * PAGE_SIZE, total)

  return (
    <Layout navItems={NAV} title="LOR Requests">
      <div className="space-y-4">

        {/* Filters + search */}
        <div className="flex flex-wrap gap-3 items-center justify-between">
          <div className="flex gap-2 flex-wrap">
            {FILTERS.map(f => (
              <button key={f.val} type="button" onClick={() => changeFilter(f.val)}
                className={`text-xs px-3 py-1.5 rounded-full border font-medium transition-all
                  ${filter === f.val ? 'bg-primary text-white border-primary' : 'border-gray-200 text-gray-600 hover:border-primary/50'}`}>
                {f.label}
              </button>
            ))}
          </div>
          <div className="relative flex-1 min-w-[180px] max-w-xs">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              className="form-input pl-8 text-sm py-2"
              placeholder="Search student, USN, institution…"
              value={search}
              onChange={e => { setSearch(e.target.value); setPage(1); if (linkedId) setSearchParams({}, { replace: true }) }}
            />
          </div>
        </div>

        {loading ? (
          <div className="space-y-3">
            {[...Array(3)].map((_, i) => <div key={i} className="card p-4 h-24 animate-pulse bg-gray-50" />)}
          </div>
        ) : requests.length === 0 ? (
          <div className="card p-10 text-center">
            <FileText size={28} className="text-gray-200 mx-auto mb-2" />
            <p className="text-gray-400 text-sm">No {filter || ''} requests found</p>
          </div>
        ) : (
          <div className="space-y-3">
            {requests.map(req => {
              const overdue = isOverdue(req)
              const info = splitAdditionalInfo(req.additional_info)
              return (
                <div key={req.id} className={`card overflow-hidden ${overdue ? 'ring-1 ring-red-200 border-red-200' : ''}`}>
                  {/* Header */}
                  <div className="p-4 cursor-pointer" onClick={() => setExpanded(expanded === req.id ? null : req.id)}>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1 flex-wrap">
                          <span className={BADGE[req.status] || BADGE.withdrawn}>{req.status}</span>
                          <span className="text-xs text-gray-400">{new Date(req.created_at).toLocaleDateString('en-IN')}</span>
                          {overdue && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-red-600 bg-red-50 px-2 py-0.5 rounded-full">
                              <AlertTriangle size={11} /> Overdue
                            </span>
                          )}
                        </div>
                        <p className="font-medium text-gray-900 text-sm">{req.student?.name || 'Student'}</p>
                        <p className="text-xs text-gray-500">{req.student?.usn || '—'} · {req.student?.branch || '—'} · Batch {batchLabel(req.student?.batch)}</p>
                        {req.deadline && (
                          <p className={`text-xs mt-1 ${overdue ? 'text-red-600 font-medium' : 'text-gray-400'}`}>
                            Deadline: {new Date(req.deadline).toLocaleDateString('en-IN')}
                          </p>
                        )}
                      </div>
                      {expanded === req.id ? <ChevronUp size={16} className="text-gray-400 shrink-0" /> : <ChevronDown size={16} className="text-gray-400 shrink-0" />}
                    </div>
                  </div>

                  {/* Expanded */}
                  {expanded === req.id && (
                    <>
                      <div className="border-t border-gray-50 px-4 pb-4 pt-3 space-y-3 bg-gray-50/50">
                        <div className="grid grid-cols-2 gap-3 text-sm">
                          {[
                            { label: 'Purpose', value: req.purpose },
                            { label: 'Institution', value: req.institution_name || '—' },
                            { label: 'Program', value: req.program_name || '—' },
                            { label: 'Deadline', value: req.deadline ? new Date(req.deadline).toLocaleDateString('en-IN') : '—' },
                          ].map(f => (
                            <div key={f.label}>
                              <p className="text-xs text-gray-400">{f.label}</p>
                              <p className="font-medium text-gray-800">{f.value}</p>
                            </div>
                          ))}
                        </div>

                        {info.changeNote && (
                          <div className="bg-amber-50 rounded-xl p-3 text-sm text-amber-900 border border-amber-200/70">
                            <p className="text-xs font-semibold text-amber-700 mb-1">Change requested by student</p>
                            {info.changeNote}
                          </div>
                        )}

                        {info.original && (
                          <div className="bg-white rounded-xl p-3 text-sm text-gray-600 border border-gray-100">
                            <p className="text-xs text-gray-400 mb-1">Additional notes</p>
                            {info.original}
                          </div>
                        )}

                        <div className="flex gap-2 flex-wrap">
                          {req.sop_url && (
                            <a href={req.sop_url} target="_blank" rel="noreferrer"
                              className="text-xs flex items-center gap-1 text-primary bg-primary-soft px-3 py-1.5 rounded-lg">
                              <ExternalLink size={11} /> SOP
                            </a>
                          )}
                          {req.resume_url && (
                            <a href={req.resume_url} target="_blank" rel="noreferrer"
                              className="text-xs flex items-center gap-1 text-primary bg-primary-soft px-3 py-1.5 rounded-lg">
                              <ExternalLink size={11} /> Resume
                            </a>
                          )}
                          {req.pdf_url && (
                            <a href={req.pdf_url} target="_blank" rel="noreferrer"
                              className="text-xs flex items-center gap-1 text-emerald-700 bg-emerald-50 px-3 py-1.5 rounded-lg">
                              <ExternalLink size={11} /> LOR PDF
                            </a>
                          )}
                        </div>

                        {req.faculty_remarks && req.status !== 'pending' && (
                          <div className="bg-white rounded-xl p-3 text-sm text-gray-600 border border-gray-100">
                            <p className="text-xs text-gray-400 mb-1">Your remarks</p>
                            <p className="italic">"{req.faculty_remarks}"</p>
                          </div>
                        )}

                        {req.status === 'approved' && (
                          <div className="bg-white rounded-xl p-3 border border-slate-100 space-y-3">
                            <div>
                              <p className="text-xs font-semibold text-slate-700">Post-approval documents</p>
                              <p className="text-[11px] text-slate-400 mt-0.5">
                                Stamped hard copy and admission proof submitted by the student. If the student cannot upload, you can upload on their behalf.
                              </p>
                            </div>
                            <div className="grid sm:grid-cols-2 gap-2.5">
                              {[
                                { kind: 'hard_copy', label: 'Stamped LOR hard copy', icon: Stamp },
                                { kind: 'admission_doc', label: 'Admission proof / College ID', icon: ShieldCheck },
                              ].map(({ kind, label, icon: Icon }) => {
                                const doc = req.documents?.[kind]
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
                                        <a href={doc.file_url} target="_blank" rel="noreferrer"
                                          className="text-[11px] inline-flex items-center gap-1 text-emerald-700 bg-emerald-50 px-2 py-1 rounded-lg font-medium">
                                          <ExternalLink size={10} /> View file
                                        </a>
                                      )}
                                      <button
                                        type="button"
                                        onClick={() => setDocModal({ request: req, kind })}
                                        className="text-[11px] inline-flex items-center gap-1 font-semibold text-primary border border-primary/30 px-2 py-1 rounded-lg hover:bg-primary-soft transition-colors"
                                      >
                                        <Upload size={10} /> {doc ? 'Replace' : 'Upload on behalf'}
                                      </button>
                                    </div>
                                  </div>
                                )
                              })}
                            </div>
                          </div>
                        )}

                        {req.status === 'pending' && editingId !== req.id && (
                          <button
                            type="button"
                            onClick={() => setEditingId(req.id)}
                            className="btn-primary flex items-center gap-1.5 py-2 text-sm">
                            <PenLine size={14} /> Review & write letter
                          </button>
                        )}
                      </div>

                      {req.status === 'pending' && editingId === req.id && (
                        <LetterEditor
                          request={req}
                          onDone={(updated) => handleDecisionDone(req.id, updated)}
                        />
                      )}
                    </>
                  )}
                </div>
              )
            })}
          </div>
        )}

        {/* Pagination */}
        {!loading && total > 0 && (
          <div className="flex items-center justify-between text-sm">
            <p className="text-xs text-gray-400">Showing {fromRow}–{toRow} of {total}</p>
            <div className="flex items-center gap-1.5">
              <button type="button" onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={page <= 1}
                className="p-1.5 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed">
                <ChevronLeft size={15} />
              </button>
              <span className="text-xs text-gray-500 px-2">Page {page} of {totalPages}</span>
              <button type="button" onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages}
                className="p-1.5 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed">
                <ChevronRight size={15} />
              </button>
            </div>
          </div>
        )}
      </div>

      {docModal && (
        <DocumentUploadModal
          request={docModal.request}
          initialKind={docModal.kind}
          onBehalf
          onClose={() => setDocModal(null)}
          onUploaded={data => handleDocumentsUpdated(docModal.request.id, data.documents)}
        />
      )}
    </Layout>
  )
}

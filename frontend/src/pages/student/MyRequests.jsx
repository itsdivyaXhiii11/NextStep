import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  LayoutDashboard, PlusCircle, List, User, Briefcase, Download, Filter,
  ChevronDown, ChevronUp, ChevronLeft, ChevronRight, ExternalLink,
  Clock, CheckCircle, XCircle, Ban, X, PenLine, Loader2, Stamp, ShieldCheck, Upload, Search,
} from 'lucide-react'
import Layout from '../../components/Layout'
import DocumentUploadModal from '../../components/DocumentUploadModal'
import api from '../../utils/api'
import { requestListParams } from '../../utils/requestSearch'
import toast from 'react-hot-toast'

const NAV = [
  { to: '/student',          label: 'Dashboard',  icon: LayoutDashboard },
  { to: '/student/new',      label: 'New Request', icon: PlusCircle },
  { to: '/student/requests', label: 'My Requests', icon: List },
  { to: '/student/placements', label: 'Placements & Internships', icon: Briefcase },
  { to: '/student/profile',  label: 'Profile',     icon: User },
]

const PAGE_SIZE = 10
const DOWNLOADED_KEY = 'nextstep-downloaded-lors'

function readDownloadedIds() {
  try {
    const parsed = JSON.parse(localStorage.getItem(DOWNLOADED_KEY) || '{}')
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

const STATUS_COLOR = {
  pending:   'badge-pending',
  approved:  'badge-approved',
  rejected:  'badge-rejected',
  withdrawn: 'inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-600',
}

const OUTCOME_LABELS = {
  placed: 'Placed',
  higher_studies: 'Higher Studies',
  not_placed: 'Not Placed',
  pending: 'Pending',
}

function formatDate(value) {
  if (!value) return '—'
  return new Date(value).toLocaleDateString('en-IN')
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

function StatusTimeline({ request }) {
  const steps = [{ label: 'Request submitted', date: request.created_at, done: true, color: 'text-emerald-600 bg-emerald-50' }]

  if (request.status === 'pending') {
    steps.push({ label: 'Awaiting faculty review', date: null, done: false, current: true, color: 'text-amber-600 bg-amber-50' })
  } else if (request.status === 'withdrawn') {
    steps.push({ label: 'Withdrawn by you', date: request.withdrawn_at, done: true, color: 'text-gray-500 bg-gray-100' })
  } else if (request.status === 'rejected') {
    steps.push({ label: 'Rejected by faculty', date: request.decision_at, done: true, color: 'text-red-600 bg-red-50' })
  } else if (request.status === 'approved') {
    steps.push({ label: 'Approved by faculty', date: request.decision_at || request.approved_at, done: true, color: 'text-emerald-600 bg-emerald-50' })
    steps.push({
      label: request.pdf_url ? 'LOR PDF generated' : 'Generating LOR PDF',
      date: request.approved_at,
      done: Boolean(request.pdf_url),
      color: 'text-emerald-600 bg-emerald-50',
    })
    if (request.documents?.hard_copy) {
      steps.push({
        label: 'Stamped hard copy submitted',
        date: request.documents.hard_copy.uploaded_at,
        done: true,
        color: 'text-emerald-600 bg-emerald-50',
      })
    }
    if (request.documents?.admission_doc) {
      steps.push({
        label: 'Admission proof submitted',
        date: request.documents.admission_doc.uploaded_at,
        done: true,
        color: 'text-emerald-600 bg-emerald-50',
      })
    }
  }

  return (
    <div className="space-y-2.5">
      {steps.map((step, idx) => (
        <div key={idx} className="flex items-start gap-2.5">
          <div className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${step.color}`}>
            {step.done
              ? (request.status === 'withdrawn' && idx === 1 ? <Ban size={12} /> : request.status === 'rejected' && idx === 1 ? <XCircle size={12} /> : <CheckCircle size={12} />)
              : <Clock size={12} />}
          </div>
          <div className="flex-1 min-w-0">
            <p className={`text-xs font-medium ${step.done || step.current ? 'text-gray-700' : 'text-gray-400'}`}>{step.label}</p>
            {step.date && <p className="text-[11px] text-gray-400 mt-0.5">{new Date(step.date).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</p>}
          </div>
        </div>
      ))}
    </div>
  )
}

function OutcomeModal({ request, onClose, onSaved }) {
  const [form, setForm] = useState({
    placement_status: request.placement_status || 'placed',
    company_name: request.company_name || '',
    offer_type: request.offer_type || '',
    package_lpa: request.package_lpa ?? '',
    program_admitted: request.program_admitted || '',
  })
  const [saving, setSaving] = useState(false)
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))

  async function handleSubmit(e) {
    e.preventDefault()
    setSaving(true)
    try {
      const { data } = await api.patch(`/lor/${request.id}/outcome`, {
        ...form,
        package_lpa: form.package_lpa === '' ? null : form.package_lpa,
      })
      toast.success('Outcome updated')
      onSaved(data.data)
      onClose()
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to update outcome')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/30 flex items-center justify-center p-4" onClick={onClose}>
      <div className="card w-full max-w-md p-5" onClick={e => e.stopPropagation()}>
        <div className="flex items-start justify-between mb-4">
          <div>
            <h3 className="font-display font-semibold text-gray-900">Update Outcome</h3>
            <p className="text-xs text-gray-400 mt-0.5">{request.institution_name || request.purpose}</p>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-gray-400 hover:bg-gray-100 hover:text-gray-600">
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="form-label">Placement status</label>
            <select className="form-select" value={form.placement_status} onChange={e => set('placement_status', e.target.value)} required>
              {Object.entries(OUTCOME_LABELS).map(([val, label]) => <option key={val} value={val}>{label}</option>)}
            </select>
          </div>

          {form.placement_status === 'placed' && (
            <>
              <div>
                <label className="form-label">Company name</label>
                <input className="form-input" value={form.company_name} onChange={e => set('company_name', e.target.value)} placeholder="e.g. Infosys" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="form-label">Offer type</label>
                  <input className="form-input" value={form.offer_type} onChange={e => set('offer_type', e.target.value)} placeholder="Full-time / Internship" />
                </div>
                <div>
                  <label className="form-label">Package (LPA)</label>
                  <input type="number" step="0.01" min="0" max="999.99" className="form-input" value={form.package_lpa}
                    onChange={e => set('package_lpa', e.target.value)} placeholder="e.g. 6.5" />
                </div>
              </div>
            </>
          )}

          {form.placement_status === 'higher_studies' && (
            <div>
              <label className="form-label">Program admitted to</label>
              <input className="form-input" value={form.program_admitted} onChange={e => set('program_admitted', e.target.value)} placeholder="e.g. M.Tech CSE, University of Toronto" />
            </div>
          )}

          <div className="flex gap-2 pt-1">
            <button type="button" onClick={onClose} className="btn-ghost flex-1">Cancel</button>
            <button type="submit" disabled={saving} className="btn-primary flex-1">{saving ? 'Saving…' : 'Save Outcome'}</button>
          </div>
        </form>
      </div>
    </div>
  )
}

function ChangeRequestModal({ request, onClose, onSaved }) {
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()
    if (!note.trim()) return
    setSaving(true)
    try {
      const { data } = await api.patch(`/lor/${request.id}/request-changes`, { note })
      toast.success('Change request sent to faculty')
      onSaved(data.lor)
      onClose()
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to send change request')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/30 flex items-center justify-center p-4" onClick={onClose}>
      <div className="card w-full max-w-md p-5" onClick={e => e.stopPropagation()}>
        <div className="flex items-start justify-between mb-4">
          <div>
            <h3 className="font-display font-semibold text-gray-900">Request changes</h3>
            <p className="text-xs text-gray-400 mt-0.5">
              {request.faculty?.name || 'Your faculty'} will be notified to edit the letter and approve it again.
            </p>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-gray-400 hover:bg-gray-100 hover:text-gray-600">
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="form-label">What should be changed?</label>
            <textarea
              className="form-input text-sm resize-none"
              rows={4}
              required
              maxLength={1000}
              placeholder="Describe the edits you would like in the recommendation letter…"
              value={note}
              onChange={e => setNote(e.target.value)}
            />
          </div>
          <p className="text-[11px] text-slate-400">
            Your request will move back to pending, and the updated PDF will be available once faculty approve it again.
          </p>
          <div className="flex gap-2 pt-1">
            <button type="button" onClick={onClose} className="btn-ghost flex-1">Cancel</button>
            <button type="submit" disabled={saving || !note.trim()} className="btn-primary flex-1">
              {saving ? 'Sending…' : 'Send request'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

function DocumentStatusCard({ request, kind, onUpload }) {
  const doc = request.documents?.[kind]
  const isHard = kind === 'hard_copy'
  const Icon = isHard ? Stamp : ShieldCheck
  return (
    <div className={`rounded-2xl border px-3.5 py-3 ${doc ? 'border-emerald-100 bg-emerald-50/50' : 'border-slate-200 bg-slate-50/60'}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-2.5 min-w-0">
          <span className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${doc ? 'bg-emerald-100 text-emerald-700' : 'bg-white text-slate-500 border border-slate-200'}`}>
            <Icon size={15} />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-800">
              {isHard ? 'Stamped LOR hard copy' : 'Admission proof / College ID'}
            </p>
            {doc ? (
              <>
                <p className="text-[11px] text-emerald-700 mt-0.5 break-words">
                  {doc.document_type}{doc.college_name ? ` · ${doc.college_name}` : ''}
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Submitted {formatDate(doc.uploaded_at)}
                  {doc.uploaded_by_role && doc.uploaded_by_role !== 'student' && doc.uploaded_by_name
                    ? ` by ${doc.uploaded_by_name} (${doc.uploaded_by_role})`
                    : ''}
                </p>
              </>
            ) : (
              <p className="text-[11px] text-slate-400 mt-0.5">
                {isHard
                  ? 'Download the LOR PDF, get it printed and stamped by faculty, then upload the PDF here.'
                  : 'Upload your college ID card or admission document after joining.'}
              </p>
            )}
          </div>
        </div>
        {doc && <CheckCircle size={15} className="text-emerald-600 shrink-0 mt-1" />}
      </div>
      <div className="flex flex-wrap gap-2 mt-3">
        {doc?.file_url && (
          <a
            href={doc.file_url}
            target="_blank"
            rel="noreferrer"
            className="text-xs inline-flex items-center gap-1 text-emerald-700 bg-emerald-50 px-2.5 py-1.5 rounded-lg font-medium"
          >
            <ExternalLink size={11} /> View file
          </a>
        )}
        <button
          type="button"
          onClick={() => onUpload(request, kind)}
          className="text-xs inline-flex items-center gap-1.5 font-semibold px-3 py-1.5 rounded-lg border border-primary/30 text-primary hover:bg-primary-soft transition-colors"
        >
          <Upload size={12} /> {doc ? 'Replace file' : isHard ? 'Upload stamped copy' : 'Upload admission proof'}
        </button>
      </div>
    </div>
  )
}

export default function StudentMyRequests() {
  const [requests, setRequests] = useState([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('')
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [expanded, setExpanded] = useState(null)
  const [withdrawing, setWithdrawing] = useState(null)
  const [downloadingId, setDownloadingId] = useState(null)
  const [outcomeRequest, setOutcomeRequest] = useState(null)
  const [changeRequest, setChangeRequest] = useState(null)
  const [docModal, setDocModal] = useState(null)
  const [downloadedIds, setDownloadedIds] = useState(readDownloadedIds)
  const [searchParams, setSearchParams] = useSearchParams()
  const linkedId = searchParams.get('id') // set by notification and email links

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim())
      setPage(1)
    }, 300)
    return () => clearTimeout(timer)
  }, [searchInput])

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    const params = requestListParams({ page, limit: PAGE_SIZE, status: filter, search })
    const load = linkedId
      ? api.get(`/lor/${linkedId}`).then(r => ({ data: { requests: [r.data.lor || r.data], total: 1 } }))
      : api.get('/lor?' + params.toString())
    load
      .then(r => {
        if (cancelled) return
        if (linkedId) setExpanded(linkedId)
        setRequests(r.data.requests || [])
        setTotal(r.data.total || 0)
      })
      .catch(err => {
        if (!cancelled) toast.error(err.response?.data?.error || 'Failed to load requests')
      })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [filter, page, linkedId, search])

  function changeSearch(value) {
    if (linkedId) setSearchParams({}, { replace: true })
    setSearchInput(value)
    setExpanded(null)
  }

  function changeFilter(value) {
    if (linkedId) setSearchParams({}, { replace: true })
    setFilter(value)
    setPage(1)
    setExpanded(null)
  }

  async function downloadPDF(req) {
    if (!req.pdf_url) return toast.error('PDF not ready yet')
    setDownloadingId(req.id)
    try {
      const res = await api.get(`/lor/${req.id}/pdf`, { responseType: 'blob' })
      const blob = new Blob([res.data], { type: 'application/pdf' })
      const url = URL.createObjectURL(blob)
      const disposition = res.headers?.['content-disposition'] || ''
      const match = /filename="([^"]+)"/i.exec(disposition)
      const link = document.createElement('a')
      link.href = url
      link.download = match?.[1] || `LOR-${String(req.id).slice(0, 8)}.pdf`
      document.body.appendChild(link)
      link.click()
      link.remove()
      URL.revokeObjectURL(url)

      // Unlock the stamped hard-copy upload option once the PDF is downloaded.
      const next = { ...readDownloadedIds(), [req.id]: true }
      try { localStorage.setItem(DOWNLOADED_KEY, JSON.stringify(next)) } catch { /* ignore */ }
      setDownloadedIds(next)
    } catch (err) {
      toast.error(err.response?.data?.error || 'Could not download PDF')
    } finally {
      setDownloadingId(null)
    }
  }

  function handleDocumentsUpdated(requestId, documents) {
    if (!requestId || !documents) return
    setRequests(prev => prev.map(r => (
      r.id === requestId ? { ...r, documents: { ...(r.documents || {}), ...documents } } : r
    )))
  }

  async function withdrawRequest(req) {
    const ok = window.confirm(
      `Withdraw your LOR request for "${req.institution_name || req.purpose}"? This cannot be undone.`
    )
    if (!ok) return
    setWithdrawing(req.id)
    try {
      const { data } = await api.patch(`/lor/${req.id}/withdraw`)
      setRequests(prev => prev.map(r => r.id === req.id ? { ...r, ...(data.lor || {}), status: 'withdrawn' } : r))
      toast.success('Request withdrawn')
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to withdraw request')
    } finally {
      setWithdrawing(null)
    }
  }

  function handleOutcomeSaved(updated) {
    if (!updated?.id) return
    setRequests(prev => prev.map(r => r.id === updated.id ? { ...r, ...updated } : r))
  }

  function handleChangeSaved(updated) {
    if (!updated?.id) return
    setRequests(prev => prev.map(r => r.id === updated.id ? { ...r, ...updated } : r))
    if (linkedId) setSearchParams({}, { replace: true })
    setFilter('pending')
    setSearchInput('')
    setSearch('')
    setPage(1)
  }

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const fromRow = total ? (page - 1) * PAGE_SIZE + 1 : 0
  const toRow = Math.min(page * PAGE_SIZE, total)

  return (
    <Layout navItems={NAV} title="My Requests">
      <div className="space-y-4">

        <div className="relative max-w-md">
          <label htmlFor="student-request-search" className="sr-only">Search requests</label>
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
          <input
            id="student-request-search"
            type="search"
            value={searchInput}
            onChange={e => changeSearch(e.target.value)}
            placeholder="Search university, faculty or program…"
            className="w-full rounded-xl border border-gray-200 bg-white py-2.5 pl-9 pr-10 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
          {searchInput && (
            <button type="button" aria-label="Clear search" onClick={() => changeSearch('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-800">
              <X size={16} />
            </button>
          )}
        </div>

        {/* Filter bar */}
        <div className="flex items-center gap-2 flex-wrap">
          <Filter size={14} className="text-gray-400" />
          {[
            { val: '', label: 'All' },
            { val: 'pending', label: 'Pending' },
            { val: 'approved', label: 'Approved' },
            { val: 'rejected', label: 'Rejected' },
            { val: 'withdrawn', label: 'Withdrawn' },
          ].map(s => (
            <button key={s.val} type="button" onClick={() => changeFilter(s.val)}
              className={`text-xs px-3 py-1.5 rounded-full border font-medium transition-all
                ${filter === s.val ? 'bg-primary text-white border-primary' : 'border-gray-200 text-gray-600 hover:border-primary/50'}`}>
              {s.label}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="space-y-3">
            {[...Array(3)].map((_, i) => <div key={i} className="card p-4 h-20 animate-pulse bg-gray-50" />)}
          </div>
        ) : requests.length === 0 ? (
          <div className="card p-10 text-center">
            <List size={32} className="text-gray-200 mx-auto mb-2" />
            <p className="text-gray-400 text-sm">{search ? 'No requests match your search' : 'No requests found'}</p>
            {search && <button type="button" onClick={() => changeSearch('')}
              className="text-sm text-primary mt-3 hover:underline">Clear search</button>}
            <Link to="/student/new" className="btn-primary text-sm mt-3 inline-flex items-center gap-1.5">
              <PlusCircle size={14} /> New request
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            {requests.map(req => {
              const isOpen = expanded === req.id
              const info = splitAdditionalInfo(req.additional_info)
              return (
                <div key={req.id} className="card p-4">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0 cursor-pointer" onClick={() => setExpanded(isOpen ? null : req.id)}>
                      <div className="flex items-center gap-2 mb-1 flex-wrap">
                        <span className={STATUS_COLOR[req.status] || STATUS_COLOR.withdrawn}>{req.status}</span>
                        <span className="text-xs text-gray-400">{formatDate(req.created_at)}</span>
                      </div>
                      <p className="font-medium text-gray-900 text-sm truncate">{req.institution_name || req.purpose}</p>
                      {req.program_name && <p className="text-xs text-gray-500 mt-0.5">{req.program_name}</p>}
                      {req.faculty && <p className="text-xs text-gray-400 mt-1">Faculty: {req.faculty.name}</p>}
                      {(req.documents?.hard_copy || req.documents?.admission_doc) && (
                        <div className="flex flex-wrap gap-1.5 mt-1.5">
                          {req.documents?.hard_copy && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                              <Stamp size={10} /> Hard copy submitted
                            </span>
                          )}
                          {req.documents?.admission_doc && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                              <ShieldCheck size={10} /> Admission proof submitted
                            </span>
                          )}
                        </div>
                      )}
                      {req.faculty_remarks && (
                        <p className="text-xs text-gray-500 mt-1.5 bg-gray-50 rounded-lg px-2.5 py-1.5 italic">"{req.faculty_remarks}"</p>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {req.status === 'approved' && req.pdf_url && (
                        <button type="button" onClick={() => downloadPDF(req)} disabled={downloadingId === req.id}
                          className="flex items-center gap-1.5 text-xs bg-emerald-50 text-emerald-700 px-3 py-2 rounded-xl hover:bg-emerald-100 transition-colors font-semibold disabled:opacity-60">
                          {downloadingId === req.id
                            ? <Loader2 size={13} className="animate-spin" />
                            : <Download size={13} />}
                          {downloadingId === req.id ? 'Downloading…' : 'Download PDF'}
                        </button>
                      )}
                      {req.status === 'approved' && downloadedIds[req.id] && !req.documents?.hard_copy && (
                        <button type="button" onClick={() => setDocModal({ request: req, kind: 'hard_copy' })}
                          className="flex items-center gap-1.5 text-xs bg-emerald-600 text-white px-3 py-2 rounded-xl hover:bg-emerald-700 transition-colors font-semibold">
                          <Stamp size={13} /> Upload stamped copy
                        </button>
                      )}
                      <button type="button" onClick={() => setExpanded(isOpen ? null : req.id)}
                        className="p-1.5 rounded-lg text-gray-400 hover:bg-gray-50">
                        {isOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                      </button>
                    </div>
                  </div>

                  {/* Actions */}
                  {(req.status === 'pending' || req.status === 'approved') && (
                    <div className="flex flex-wrap gap-2 mt-3">
                      {req.status === 'pending' && (
                        <button type="button" onClick={() => withdrawRequest(req)} disabled={withdrawing === req.id}
                          className="flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 disabled:opacity-50 transition-colors">
                          <Ban size={13} /> {withdrawing === req.id ? 'Withdrawing…' : 'Withdraw request'}
                        </button>
                      )}
                      {req.status === 'approved' && (
                        <>
                          <button type="button" onClick={() => setChangeRequest(req)}
                            className="flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg border border-amber-200 text-amber-700 hover:bg-amber-50 transition-colors">
                            <PenLine size={13} /> Request changes
                          </button>
                          <button type="button" onClick={() => setOutcomeRequest(req)}
                            className="flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg border border-primary/30 text-primary hover:bg-primary-soft transition-colors">
                            <CheckCircle size={13} /> Update outcome
                          </button>
                        </>
                      )}
                    </div>
                  )}

                  {/* Request detail with timeline */}
                  {isOpen && (
                    <div className="border-t border-gray-50 mt-3 pt-3 space-y-4">
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-sm">
                        {[
                          { label: 'Purpose', value: req.purpose },
                          { label: 'Institution', value: req.institution_name || '—' },
                          { label: 'Program', value: req.program_name || '—' },
                          { label: 'Deadline', value: req.deadline ? formatDate(req.deadline) : '—' },
                          { label: 'Faculty', value: req.faculty?.name || '—' },
                          { label: 'Submitted', value: formatDate(req.created_at) },
                        ].map(f => (
                          <div key={f.label} className="bg-gray-50 rounded-xl px-3 py-2">
                            <p className="text-[10px] uppercase tracking-wide text-gray-400">{f.label}</p>
                            <p className="text-xs font-medium text-gray-800 mt-0.5 break-words">{f.value}</p>
                          </div>
                        ))}
                      </div>

                      {info.original && (
                        <div className="bg-gray-50 rounded-xl px-3 py-2">
                          <p className="text-[10px] uppercase tracking-wide text-gray-400 mb-1">Additional information</p>
                          <p className="text-xs text-gray-600 whitespace-pre-wrap">{info.original}</p>
                        </div>
                      )}

                      {info.changeNote && (
                        <div className="bg-amber-50/70 border border-amber-100 rounded-xl px-3 py-2">
                          <p className="text-[10px] uppercase tracking-wide text-amber-700 mb-1">Requested change</p>
                          <p className="text-xs text-amber-900 whitespace-pre-wrap">{info.changeNote}</p>
                        </div>
                      )}

                      {(req.status === 'approved' || req.status === 'rejected') && req.letter_body && (
                        <div>
                          <div className="flex items-center justify-between gap-2 mb-1.5">
                            <p className="text-[10px] uppercase tracking-wide text-gray-400">Letter text</p>
                            {req.status === 'approved' && (
                              <button type="button" onClick={() => setChangeRequest(req)}
                                className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 hover:underline">
                                <PenLine size={11} /> Request edit
                              </button>
                            )}
                          </div>
                          <pre className="max-h-56 overflow-y-auto whitespace-pre-wrap rounded-2xl bg-slate-50 border border-slate-200/70 p-3 font-serif text-xs text-slate-700 leading-relaxed">{req.letter_body}</pre>
                        </div>
                      )}

                      {req.placement_status && (
                        <div className="bg-emerald-50/50 border border-emerald-100 rounded-xl px-3 py-2">
                          <p className="text-[10px] uppercase tracking-wide text-emerald-600 mb-1">Outcome</p>
                          <p className="text-xs text-gray-700">
                            {OUTCOME_LABELS[req.placement_status] || req.placement_status}
                            {req.company_name ? ` · ${req.company_name}` : ''}
                            {req.package_lpa ? ` · ${req.package_lpa} LPA` : ''}
                            {req.program_admitted ? ` · ${req.program_admitted}` : ''}
                          </p>
                        </div>
                      )}

                      <div className="grid sm:grid-cols-2 gap-4">
                        <div>
                          <p className="text-xs font-medium text-gray-700 mb-2">Status timeline</p>
                          <StatusTimeline request={req} />
                        </div>
                        <div className="space-y-2">
                          <p className="text-xs font-medium text-gray-700">Files</p>
                          <div className="flex flex-wrap gap-2">
                            {req.sop_url && (
                              <a href={req.sop_url} target="_blank" rel="noreferrer"
                                className="text-xs flex items-center gap-1 text-primary bg-primary-soft px-2.5 py-1.5 rounded-lg">
                                <ExternalLink size={11} /> SOP
                              </a>
                            )}
                            {req.resume_url && (
                              <a href={req.resume_url} target="_blank" rel="noreferrer"
                                className="text-xs flex items-center gap-1 text-primary bg-primary-soft px-2.5 py-1.5 rounded-lg">
                                <ExternalLink size={11} /> Resume
                              </a>
                            )}
                            {req.pdf_url && (
                              <a href={req.pdf_url} target="_blank" rel="noreferrer"
                                className="text-xs flex items-center gap-1 text-emerald-700 bg-emerald-50 px-2.5 py-1.5 rounded-lg">
                                <ExternalLink size={11} /> LOR PDF
                              </a>
                            )}
                            {!req.sop_url && !req.resume_url && !req.pdf_url && (
                              <p className="text-xs text-gray-400">No files attached yet</p>
                            )}
                          </div>
                          {req.status === 'pending' && (
                            <p className="text-xs text-gray-400 mt-2">
                              Your faculty member has been notified. You can withdraw this request while it is still pending.
                            </p>
                          )}
                        </div>
                      </div>

                      {req.status === 'approved' && (
                        <div className="border-t border-gray-100 pt-3 space-y-3">
                          <div>
                            <p className="text-xs font-medium text-gray-700">Post-approval documents</p>
                            <p className="text-[11px] text-gray-400 mt-0.5 leading-relaxed">
                              Download the LOR PDF, get it printed and stamped by your faculty member, then upload the stamped copy here.
                              After admission, upload your college ID card or admission document. Your faculty member and the placement coordinator are notified for both.
                            </p>
                          </div>
                          <div className="grid sm:grid-cols-2 gap-3">
                            <DocumentStatusCard
                              request={req}
                              kind="hard_copy"
                              onUpload={(request, k) => setDocModal({ request, kind: k })}
                            />
                            <DocumentStatusCard
                              request={req}
                              kind="admission_doc"
                              onUpload={(request, k) => setDocModal({ request, kind: k })}
                            />
                          </div>
                        </div>
                      )}
                    </div>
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
              <button type="button" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page <= 1}
                className="p-1.5 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed">
                <ChevronLeft size={15} />
              </button>
              <span className="text-xs text-gray-500 px-2">Page {page} of {totalPages}</span>
              <button type="button" onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page >= totalPages}
                className="p-1.5 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed">
                <ChevronRight size={15} />
              </button>
            </div>
          </div>
        )}
      </div>

      {outcomeRequest && (
        <OutcomeModal
          request={outcomeRequest}
          onClose={() => setOutcomeRequest(null)}
          onSaved={handleOutcomeSaved}
        />
      )}

      {changeRequest && (
        <ChangeRequestModal
          request={changeRequest}
          onClose={() => setChangeRequest(null)}
          onSaved={handleChangeSaved}
        />
      )}

      {docModal && (
        <DocumentUploadModal
          request={docModal.request}
          initialKind={docModal.kind}
          onClose={() => setDocModal(null)}
          onUploaded={data => handleDocumentsUpdated(docModal.request.id, data.documents)}
        />
      )}
    </Layout>
  )
}

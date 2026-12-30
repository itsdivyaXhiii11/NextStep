import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  LayoutDashboard, PlusCircle, List, User, Briefcase, Download, Search,
  ChevronDown, ChevronUp, ChevronLeft, ChevronRight, ExternalLink,
  Clock, CheckCircle, XCircle, Ban, X, PenLine, Loader2, Stamp, ShieldCheck, Upload,
  FileText,
} from 'lucide-react'
import Layout from '../../components/Layout'
import LorActivityTimeline from '../../components/LorActivityTimeline'
import DocumentUploadModal from '../../components/DocumentUploadModal'
import api from '../../utils/api'
import { requestListParams } from '../../utils/requestSearch'
import toast from 'react-hot-toast'
import { formatDate, formatDateTime } from '../../utils/format'

const NAV = [
  { to: '/student',            label: 'Dashboard',               icon: LayoutDashboard },
  { to: '/student/new',        label: 'New Request',             icon: PlusCircle },
  { to: '/student/requests',   label: 'My Requests',             icon: List },
  { to: '/student/placements', label: 'Placements & Internships', icon: Briefcase },
  { to: '/student/profile',    label: 'Profile',                 icon: User },
]

const PAGE_SIZE = 10
const DOWNLOADED_KEY = 'nextstep-downloaded-lors'

const FILTERS = [
  { val: '',          key: 'all',       label: 'All' },
  { val: 'pending',   key: 'pending',   label: 'Pending' },
  { val: 'approved',  key: 'approved',  label: 'Approved' },
  { val: 'rejected',  key: 'rejected',  label: 'Rejected' },
  { val: 'withdrawn', key: 'withdrawn', label: 'Withdrawn' },
]

const STATUS_LABEL = {
  pending: 'Pending',
  approved: 'Approved',
  rejected: 'Rejected',
  withdrawn: 'Withdrawn',
}

const STATUS_COLOR = {
  pending:   'bg-status-pending-container text-status-pending',
  approved:  'bg-status-approved-container text-status-approved',
  rejected:  'bg-status-rejected-container text-status-rejected',
  withdrawn: 'bg-light-surface-container-high text-light-on-surface-variant',
}

const OUTCOME_LABELS = {
  placed: 'Placed',
  higher_studies: 'Higher Studies',
  not_placed: 'Not Placed',
  pending: 'Pending',
}

function readDownloadedIds() {
  try {
    const parsed = JSON.parse(localStorage.getItem(DOWNLOADED_KEY) || '{}')
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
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

function requestTitle(request) {
  if (request.institution_name) {
    return `${request.institution_name}${request.program_name ? ` — ${request.program_name}` : ''}`
  }
  return request.program_name || request.purpose || 'LOR request'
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
    <div className="fixed inset-0 z-50 bg-light-scrim/40 backdrop-blur-sm flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md shadow-2xl w-full max-w-md p-6" onClick={e => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3 mb-4">
          <div>
            <h3 className="font-headline text-headline-md text-light-on-surface">Update Outcome</h3>
            <p className="font-body text-body-md text-light-on-surface-variant mt-1">{requestTitle(request)}</p>
          </div>
          <button type="button" onClick={onClose} className="inline-flex items-center justify-center w-8 h-8 rounded-sm text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface transition-colors" aria-label="Close">
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <label className="form-label">Placement status</label>
            <select className="form-select" value={form.placement_status} onChange={e => set('placement_status', e.target.value)} required>
              {Object.entries(OUTCOME_LABELS).map(([val, label]) => <option key={val} value={val}>{label}</option>)}
            </select>
          </div>

          {form.placement_status === 'placed' && (
            <>
              <div className="flex flex-col gap-gutter-xs">
                <label className="form-label">Company name</label>
                <input className="form-input" value={form.company_name} onChange={e => set('company_name', e.target.value)} placeholder="e.g. Infosys" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-gutter-xs">
                  <label className="form-label">Offer type</label>
                  <input className="form-input" value={form.offer_type} onChange={e => set('offer_type', e.target.value)} placeholder="Full-time / Internship" />
                </div>
                <div className="flex flex-col gap-gutter-xs">
                  <label className="form-label">Package (LPA)</label>
                  <input type="number" step="0.01" min="0" max="999.99" className="form-input font-mono text-mono-md" value={form.package_lpa}
                    onChange={e => set('package_lpa', e.target.value)} placeholder="e.g. 6.5" />
                </div>
              </div>
            </>
          )}

          {form.placement_status === 'higher_studies' && (
            <div className="flex flex-col gap-gutter-xs">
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
    <div className="fixed inset-0 z-50 bg-light-scrim/40 backdrop-blur-sm flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md shadow-2xl w-full max-w-md p-6" onClick={e => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3 mb-4">
          <div>
            <h3 className="font-headline text-headline-md text-light-on-surface">Request changes</h3>
            <p className="font-body text-body-md text-light-on-surface-variant mt-1">
              {request.faculty?.name || 'Your faculty'} will be notified to edit the letter and approve it again.
            </p>
          </div>
          <button type="button" onClick={onClose} className="inline-flex items-center justify-center w-8 h-8 rounded-sm text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface transition-colors" aria-label="Close">
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <label className="form-label">What should be changed?</label>
            <textarea
              className="form-input text-body-md resize-none"
              rows={4}
              required
              maxLength={1000}
              placeholder="Describe the edits you would like in the recommendation letter…"
              value={note}
              onChange={e => setNote(e.target.value)}
            />
          </div>
          <p className="font-body text-body-md text-light-on-surface-variant leading-relaxed">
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
    <div className={`rounded border p-4 flex flex-col gap-3 ${doc ? 'border-status-approved/25 bg-status-approved-container/40' : 'border-light-outline-variant bg-light-surface-container-low/50'}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-2.5 min-w-0">
          <span className={`w-8 h-8 rounded-sm flex items-center justify-center shrink-0 ${doc ? 'bg-status-approved-container text-status-approved' : 'bg-white text-light-on-surface-variant border border-light-outline-variant'}`}>
            <Icon size={16} />
          </span>
          <div className="min-w-0">
            <p className="font-label text-label-lg text-light-on-surface">
              {isHard ? 'Stamped LOR hard copy' : 'Admission proof / College ID'}
            </p>
            {doc ? (
              <>
                <p className="font-body text-body-md text-status-approved mt-0.5 break-words">
                  {doc.document_type}{doc.college_name ? ` · ${doc.college_name}` : ''}
                </p>
                <p className="font-mono text-[11px] text-light-on-surface-variant mt-0.5">
                  Submitted {formatDate(doc.uploaded_at)}
                  {doc.uploaded_by_role && doc.uploaded_by_role !== 'student' && doc.uploaded_by_name
                    ? ` by ${doc.uploaded_by_name} (${doc.uploaded_by_role})`
                    : ''}
                </p>
              </>
            ) : (
              <p className="font-body text-body-md text-light-on-surface-variant mt-0.5">
                {isHard
                  ? 'Download the LOR PDF, get it printed and stamped by faculty, then upload the PDF here.'
                  : 'Upload your college ID card or admission document after joining.'}
              </p>
            )}
          </div>
        </div>
        {doc && <CheckCircle size={16} className="text-status-approved shrink-0 mt-1" />}
      </div>
      <div className="flex flex-wrap gap-2">
        {doc?.file_url && (
          <a
            href={doc.file_url}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 font-label text-label-sm text-status-approved bg-status-approved-container px-2.5 py-1.5 rounded-sm"
          >
            <ExternalLink size={12} /> View file
          </a>
        )}
        <button
          type="button"
          onClick={() => onUpload(request, kind)}
          className="inline-flex items-center gap-1.5 font-label text-label-sm px-3 py-1.5 rounded-sm border border-light-primary/30 text-light-primary hover:bg-light-surface-container-low transition-colors"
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
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [expanded, setExpanded] = useState(null)
  const [withdrawing, setWithdrawing] = useState(null)
  const [downloadingId, setDownloadingId] = useState(null)
  const [outcomeRequest, setOutcomeRequest] = useState(null)
  const [changeRequest, setChangeRequest] = useState(null)
  const [docModal, setDocModal] = useState(null)
  const [downloadedIds, setDownloadedIds] = useState(readDownloadedIds)
  const [counts, setCounts] = useState(null)
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [searchParams, setSearchParams] = useSearchParams()
  const linkedId = searchParams.get('id') // set by notification and email links

  async function loadCounts() {
    try {
      const { data } = await api.get('/analytics/dashboard')
      setCounts({
        all: data.total || 0,
        pending: data.pending || 0,
        approved: data.approved || 0,
        rejected: data.rejected || 0,
        withdrawn: data.withdrawn || 0,
      })
    } catch {
      // Counts are decorative; the request list still works without them.
    }
  }

  useEffect(() => {
    loadCounts()
  }, [])

  // Debounce the search box so each keystroke does not hit the API.
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim())
      setPage(1)
      setExpanded(null)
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

  function changeFilter(value) {
    if (linkedId) setSearchParams({}, { replace: true })
    setFilter(value)
    setPage(1)
    setExpanded(null)
  }

  function handleSearchChange(value) {
    setSearchInput(value)
    if (linkedId) setSearchParams({}, { replace: true })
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
      const updated = { ...req, ...(data.lor || {}), status: 'withdrawn' }
      if (filter === 'pending') {
        setRequests(prev => prev.filter(r => r.id !== req.id))
        setTotal(t => Math.max(0, t - 1))
      } else {
        setRequests(prev => prev.map(r => r.id === req.id ? updated : r))
      }
      toast.success('Request withdrawn')
      loadCounts()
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
    setExpanded(updated.id)
    loadCounts()
  }

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const fromRow = total ? (page - 1) * PAGE_SIZE + 1 : 0
  const toRow = Math.min(page * PAGE_SIZE, total)

  return (
    <Layout navItems={NAV} title="My Requests">
      <div className="flex flex-col gap-gutter-lg">

        {/* Page header */}
        <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <h2 className="font-headline text-headline-md text-light-on-surface">LOR Requests</h2>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Track approvals, download signed letters, and record admission outcomes.
            </p>
          </div>
          <Link to="/student/new" className="btn-primary shrink-0">
            <PlusCircle size={18} />
            New Request
          </Link>
        </section>

        {/* Filters + search */}
        <section className="flex flex-col md:flex-row md:items-center justify-between gap-gutter-md">
          <div className="flex flex-wrap items-center gap-gutter-xs" role="tablist" aria-label="Filter by status">
            {FILTERS.map(tab => {
              const count = counts?.[tab.key]
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={filter === tab.val}
                  onClick={() => changeFilter(tab.val)}
                  className={`px-3 py-1.5 rounded-full font-label text-label-sm tabular-nums transition-colors duration-state-change ${
                    filter === tab.val
                      ? 'bg-light-primary text-light-on-primary'
                      : 'bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface-variant hover:text-light-on-surface'
                  }`}
                >
                  {tab.label}{count !== undefined && count !== null ? ` (${count})` : ''}
                </button>
              )
            })}
          </div>

          <div className="relative w-full md:w-72">
            <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-light-on-surface-variant pointer-events-none" />
            <input
              type="search"
              value={searchInput}
              onChange={e => handleSearchChange(e.target.value)}
              placeholder="Search institution, faculty or program"
              aria-label="Search requests"
              className="form-input !pl-9"
            />
          </div>
        </section>

        {/* Request cards */}
        {loading ? (
          <div className="flex flex-col gap-gutter-md">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="h-[150px] rounded border border-light-outline-variant bg-light-surface-container-low animate-pulse" />
            ))}
          </div>
        ) : requests.length === 0 ? (
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded px-gutter-lg py-12 text-center">
            <List size={30} className="text-light-outline-variant mx-auto mb-3" />
            <p className="font-title text-title-md text-light-on-surface">
              {search || filter ? 'No requests match these filters' : 'No requests yet'}
            </p>
            <p className="font-body text-body-md text-light-on-surface-variant mt-1">
              {search || filter
                ? 'Try clearing the search or choosing a different status.'
                : 'Create your first faculty LOR request to get started.'}
            </p>
            <Link to="/student/new" className="btn-primary mt-5 inline-flex">
              <PlusCircle size={16} /> New Request
            </Link>
          </div>
        ) : (
          <section className="flex flex-col gap-gutter-md" aria-label="LOR requests">
            {requests.map(req => {
              const isOpen = expanded === req.id
              const info = splitAdditionalInfo(req.additional_info)
              const statusClass = STATUS_COLOR[req.status] || STATUS_COLOR.withdrawn
              const title = requestTitle(req)
              const assigned = req.faculty
                ? `${req.faculty.name}${req.faculty.department ? ` (${req.faculty.department})` : ''}`
                : '—'
              const attachments = [
                req.sop_url && { href: req.sop_url, label: 'SOP' },
                req.resume_url && { href: req.resume_url, label: 'Resume' },
                req.pdf_url && { href: req.pdf_url, label: 'LOR PDF' },
              ].filter(Boolean)

              return (
                <article
                  key={req.id}
                  className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md"
                >
                  <div className="flex flex-col md:flex-row md:items-start justify-between gap-gutter-md">
                    <div className="flex flex-col gap-gutter-xs min-w-0">
                      <div className="flex flex-wrap items-center gap-gutter-sm">
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-label text-label-sm ${statusClass}`}>
                          {STATUS_LABEL[req.status] || req.status}
                        </span>
                        <span className="font-mono text-mono-md text-light-on-surface-variant tabular-nums">
                          {formatDate(req.created_at)}
                          {req.purpose && (
                            <span className="font-label text-label-sm text-light-on-surface-variant">
                              {'\u00a0· '}{req.purpose}
                            </span>
                          )}
                        </span>
                      </div>

                      <h3 className="font-title text-title-lg text-light-on-surface">{title}</h3>
                      <p className="font-body text-body-md text-light-on-surface-variant">
                        Assigned faculty: {assigned}
                      </p>

                      {(req.documents?.hard_copy || req.documents?.admission_doc) && (
                        <div className="flex flex-wrap gap-1.5 mt-1">
                          {req.documents?.hard_copy && (
                            <span className="inline-flex items-center gap-1 font-label text-label-sm text-status-approved bg-status-approved-container px-2 py-0.5 rounded-full">
                              <Stamp size={11} /> Hard copy submitted
                            </span>
                          )}
                          {req.documents?.admission_doc && (
                            <span className="inline-flex items-center gap-1 font-label text-label-sm text-status-approved bg-status-approved-container px-2 py-0.5 rounded-full">
                              <ShieldCheck size={11} /> Admission proof submitted
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-gutter-sm shrink-0">
                      {req.status === 'approved' && req.pdf_url && (
                        <button
                          type="button"
                          onClick={() => downloadPDF(req)}
                          disabled={downloadingId === req.id}
                          className="inline-flex items-center gap-1.5 px-gutter-md py-gutter-xs min-h-[36px] rounded-sm bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container transition-colors duration-state-change disabled:opacity-60"
                        >
                          {downloadingId === req.id
                            ? <Loader2 size={16} className="animate-spin" />
                            : <Download size={16} />}
                          {downloadingId === req.id ? 'Downloading…' : 'Download PDF'}
                        </button>
                      )}
                      {req.status === 'approved' && downloadedIds[req.id] && !req.documents?.hard_copy && (
                        <button
                          type="button"
                          onClick={() => setDocModal({ request: req, kind: 'hard_copy' })}
                          className="inline-flex items-center gap-1.5 px-gutter-md py-gutter-xs min-h-[36px] rounded-sm bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant font-label text-label-lg hover:bg-light-surface-container-low transition-colors duration-state-change"
                        >
                          <Stamp size={16} /> Upload stamped copy
                        </button>
                      )}
                      {req.status === 'approved' && (
                        <>
                          <button
                            type="button"
                            onClick={() => setOutcomeRequest(req)}
                            className="inline-flex items-center gap-1.5 px-gutter-md py-gutter-xs min-h-[36px] rounded-sm bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant font-label text-label-lg hover:bg-light-surface-container-low transition-colors duration-state-change"
                          >
                            Update Outcome
                          </button>
                          <button
                            type="button"
                            onClick={() => setChangeRequest(req)}
                            className="inline-flex items-center gap-1.5 px-gutter-md py-gutter-xs min-h-[36px] rounded-sm bg-light-surface-container-lowest text-light-on-surface-variant border border-light-outline-variant font-label text-label-lg hover:text-light-on-surface transition-colors duration-state-change"
                          >
                            Request changes
                          </button>
                        </>
                      )}
                      {req.status === 'pending' && (
                        <button
                          type="button"
                          onClick={() => withdrawRequest(req)}
                          disabled={withdrawing === req.id}
                          className="inline-flex items-center gap-1.5 px-gutter-md py-gutter-xs min-h-[36px] rounded-sm bg-light-surface-container-lowest text-status-rejected border border-light-outline-variant font-label text-label-lg hover:bg-status-rejected-container transition-colors duration-state-change disabled:opacity-50"
                        >
                          {withdrawing === req.id
                            ? <Loader2 size={15} className="animate-spin" />
                            : <Ban size={15} />}
                          {withdrawing === req.id ? 'Withdrawing…' : 'Withdraw'}
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Attachment / remark strip */}
                  <div className="pt-gutter-sm border-t border-light-outline-variant flex flex-wrap items-center justify-between gap-gutter-sm">
                    <div className="flex flex-wrap items-center gap-gutter-md min-w-0">
                      {req.status === 'rejected' && req.faculty_remarks ? (
                        <span className="font-body text-body-md text-status-rejected">
                          Remark: {req.faculty_remarks}
                        </span>
                      ) : (
                        <>
                          {attachments.map(attachment => (
                            <a
                              key={attachment.label}
                              href={attachment.href}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 font-label text-label-sm text-light-primary hover:underline"
                            >
                              <FileText size={15} />
                              <span>{attachment.label}</span>
                            </a>
                          ))}
                          {attachments.length === 0 && (
                            <span className="font-body text-body-md text-light-on-surface-variant">No files attached yet</span>
                          )}
                          {req.faculty_remarks && (
                            <span className="font-body text-body-md text-light-on-surface-variant italic">
                              “{req.faculty_remarks}”
                            </span>
                          )}
                        </>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => setExpanded(isOpen ? null : req.id)}
                      aria-expanded={isOpen}
                      className="inline-flex items-center gap-1 font-label text-label-sm text-light-on-surface-variant hover:text-light-on-surface transition-colors duration-state-change"
                    >
                      <span>Timeline &amp; details</span>
                      {isOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                    </button>
                  </div>

                  {/* Expanded detail panel */}
                  {isOpen && (
                    <div className="rounded-sm bg-light-surface-container-low p-gutter-md flex flex-col gap-gutter-md">
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        {[
                          { label: 'Purpose', value: req.purpose || '—' },
                          { label: 'Institution', value: req.institution_name || '—' },
                          { label: 'Program', value: req.program_name || '—' },
                          { label: 'Deadline', value: req.deadline ? formatDate(req.deadline) : '—' },
                          { label: 'Faculty', value: assigned },
                          { label: 'Submitted', value: formatDate(req.created_at) },
                        ].map(field => (
                          <div key={field.label} className="bg-light-surface-container-lowest border border-light-outline-variant rounded-sm px-3 py-2">
                            <p className="font-label text-[11px] uppercase tracking-[0.12em] text-light-on-surface-variant">{field.label}</p>
                            <p className="font-body text-body-md text-light-on-surface mt-0.5 break-words">{field.value}</p>
                          </div>
                        ))}
                      </div>

                      {info.original && (
                        <div className="rounded-sm bg-light-surface-container-lowest border border-light-outline-variant p-4">
                          <p className="font-label text-[11px] uppercase tracking-[0.12em] text-light-on-surface-variant mb-1">Additional information</p>
                          <p className="font-body text-body-md text-light-on-surface whitespace-pre-wrap">{info.original}</p>
                        </div>
                      )}

                      {info.changeNote && (
                        <div className="rounded-sm bg-status-pending-container border border-status-pending/20 px-4 py-3">
                          <p className="font-label text-[11px] uppercase tracking-[0.12em] text-status-pending mb-1">Requested change</p>
                          <p className="font-body text-body-md text-light-on-surface whitespace-pre-wrap">{info.changeNote}</p>
                        </div>
                      )}

                      {(req.status === 'approved' || req.status === 'rejected') && req.letter_body && (
                        <div>
                          <div className="flex items-center justify-between gap-2 mb-2">
                            <p className="font-label text-[11px] uppercase tracking-[0.12em] text-light-on-surface-variant">Letter text</p>
                            {req.status === 'approved' && (
                              <button
                                type="button"
                                onClick={() => setChangeRequest(req)}
                                className="inline-flex items-center gap-1 font-label text-label-sm text-light-primary hover:underline"
                              >
                                <PenLine size={12} /> Request edit
                              </button>
                            )}
                          </div>
                          <pre className="max-h-56 overflow-y-auto whitespace-pre-wrap rounded-sm bg-light-surface-container-lowest border border-light-outline-variant p-4 font-body text-body-md text-light-on-surface leading-relaxed">{req.letter_body}</pre>
                        </div>
                      )}

                      {req.placement_status && (
                        <div className="rounded-sm bg-status-approved-container/60 border border-status-approved/20 px-4 py-3">
                          <p className="font-label text-[11px] uppercase tracking-[0.12em] text-status-approved mb-1">Outcome</p>
                          <p className="font-body text-body-md text-light-on-surface">
                            {OUTCOME_LABELS[req.placement_status] || req.placement_status}
                            {req.company_name ? ` · ${req.company_name}` : ''}
                            {req.package_lpa ? ` · ${req.package_lpa} LPA` : ''}
                            {req.program_admitted ? ` · ${req.program_admitted}` : ''}
                          </p>
                        </div>
                      )}

                      <div className="grid sm:grid-cols-2 gap-gutter-md">
                        <div>
                          <p className="font-label text-label-lg text-light-on-surface mb-2">Activity timeline</p>
                          <LorActivityTimeline request={req} />
                        </div>
                        <div className="flex flex-col gap-2">
                          <p className="font-label text-label-lg text-light-on-surface">Files</p>
                          <div className="flex flex-wrap gap-2">
                            {req.sop_url && (
                              <a href={req.sop_url} target="_blank" rel="noreferrer"
                                className="inline-flex items-center gap-1 font-label text-label-sm text-light-primary hover:underline">
                                <ExternalLink size={12} /> SOP
                              </a>
                            )}
                            {req.resume_url && (
                              <a href={req.resume_url} target="_blank" rel="noreferrer"
                                className="inline-flex items-center gap-1 font-label text-label-sm text-light-primary hover:underline">
                                <ExternalLink size={12} /> Resume
                              </a>
                            )}
                            {req.pdf_url && (
                              <a href={req.pdf_url} target="_blank" rel="noreferrer"
                                className="inline-flex items-center gap-1 font-label text-label-sm text-status-approved hover:underline">
                                <ExternalLink size={12} /> LOR PDF
                              </a>
                            )}
                            {!req.sop_url && !req.resume_url && !req.pdf_url && (
                              <p className="font-body text-body-md text-light-on-surface-variant">No files attached yet</p>
                            )}
                          </div>
                          {req.status === 'pending' && (
                            <p className="font-body text-body-md text-light-on-surface-variant">
                              Your faculty member has been notified. You can withdraw this request while it is still pending.
                            </p>
                          )}
                        </div>
                      </div>

                      {req.status === 'approved' && (
                        <div className="border-t border-light-outline-variant pt-gutter-md flex flex-col gap-gutter-sm">
                          <div>
                            <p className="font-label text-label-lg text-light-on-surface">Post-approval documents</p>
                            <p className="font-body text-body-md text-light-on-surface-variant mt-1 leading-relaxed">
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
                </article>
              )
            })}
          </section>
        )}

        {/* Pagination */}
        {!loading && total > 0 && (
          <div className="flex items-center justify-between font-body text-body-md">
            <p className="font-mono text-mono-md text-light-on-surface-variant">
              Showing {fromRow}–{toRow} of {total}
            </p>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={page <= 1}
                aria-label="Previous page"
                className="inline-flex items-center justify-center w-8 h-8 rounded-sm border border-light-outline-variant text-light-on-surface-variant hover:bg-light-surface-container-low disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronLeft size={16} />
              </button>
              <span className="font-mono text-mono-md text-light-on-surface-variant px-2">Page {page} of {totalPages}</span>
              <button
                type="button"
                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages}
                aria-label="Next page"
                className="inline-flex items-center justify-center w-8 h-8 rounded-sm border border-light-outline-variant text-light-on-surface-variant hover:bg-light-surface-container-low disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronRight size={16} />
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

import { useEffect, useMemo, useState } from 'react'
import {
  Users, FileText, Briefcase, FolderArchive, Download, FileArchive,
  RefreshCw, Search, Eye, Upload, Stamp, ShieldCheck, CheckCircle,
  Clock, XCircle, Loader2, GraduationCap, Building2, MapPin, Wallet,
} from 'lucide-react'
import Layout from '../../components/Layout'
import DocumentUploadModal from '../../components/DocumentUploadModal'
import DocumentPreviewModal from '../../components/DocumentPreviewModal'
import OfferLetterModal, { OFFER_STATUS, formatCompensation, formatDate } from '../../components/OfferLetterModal'
import api from '../../utils/api'
import toast from 'react-hot-toast'
import { COORDINATOR_NAV } from '../../constants/coordinatorNav'
import { batchLabel } from '../../constants/academics'
import { downloadSubmittedDocument } from '../../utils/documents'

const STATUS_STYLE = {
  pending:   'badge-pending',
  approved:  'badge-approved',
  rejected:  'badge-rejected',
  withdrawn: 'inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-600',
}

const DOC_KINDS = [
  { kind: 'hard_copy', label: 'Stamped LOR hard copy', icon: Stamp },
  { kind: 'admission_doc', label: 'Admission proof / College ID', icon: ShieldCheck },
]

function safePart(value, fallback = '') {
  return String(value || '')
    .replace(/[^a-zA-Z0-9\s._-]+/g, ' ')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 70) || fallback
}

function csvCell(value) {
  const text = value === null || value === undefined ? '' : String(value)
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

function shortDate(value) {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString('en-IN')
}

function roleLabel(role) {
  if (role === 'faculty') return 'Faculty'
  if (role === 'coordinator') return 'Coordinator'
  if (role === 'admin') return 'Admin'
  return 'Student'
}

function uploaderLabel(doc) {
  if (!doc?.uploaded_by_name) return roleLabel(doc?.uploaded_by_role || 'student')
  return `${doc.uploaded_by_name} (${roleLabel(doc.uploaded_by_role)})`
}

function buildCsv(data) {
  const columns = [
    'Record Type', 'Student Name', 'USN', 'Email', 'Phone', 'Branch', 'Batch',
    'Faculty', 'Purpose', 'Institution / Company', 'Program / Role', 'Category',
    'Status', 'Created / Offer Date', 'Decision / Approved Date', 'Deadline / Joining Date',
    'Package (LPA)', 'Stipend (INR per month)', 'Location', 'Placement Status',
    'Company Name', 'Program Admitted',
    'Stamped LOR', 'Stamped LOR Note', 'Stamped LOR Uploaded By', 'Stamped LOR Uploaded At',
    'Admission Document', 'Admission Document Type', 'Admission Document College',
    'Admission Document Note', 'Admission Document Uploaded By', 'Admission Document Uploaded At',
    'Faculty Remarks / Review Notes', 'Additional Info / Notes',
  ]

  const rows = []

  // One profile row per student (so students with no LOR/offer are included too).
  ;(data.students || []).forEach(s => {
    rows.push([
      'Student profile', s.name, s.usn, s.email, s.phone, s.branch, batchLabel(s.batch),
      '', '', '', '', '', s.status || '', s.created_at ? formatDate(s.created_at) : '', '', '',
      '', '', '', '', '', '',
      s.hard_copy_submitted ? 'Submitted' : 'Not submitted', '', '', '',
      s.admission_doc_submitted ? 'Submitted' : 'Not submitted', '', '', '', '', '',
      '', `LOR requests: ${s.lor_count || 0} (approved ${s.approved_lor_count || 0}); Placements/Internships: ${s.offer_count || 0}`,
    ])
  })

  ;(data.lorRequests || []).forEach(l => {
    const s = l.student || {}
    const hard = l.documents?.hard_copy
    const adm = l.documents?.admission_doc
    rows.push([
      'LOR Request', s.name, s.usn, s.email, s.phone, s.branch, batchLabel(s.batch),
      l.faculty?.name, l.purpose, l.institution_name, l.program_name, '', l.status,
      shortDate(l.created_at), shortDate(l.approved_at || l.decision_at), shortDate(l.deadline),
      '', '', '', l.placement_status, l.company_name, l.program_admitted,
      hard ? 'Submitted' : 'Not submitted', hard?.note || '', hard ? uploaderLabel(hard) : '', hard ? shortDate(hard.uploaded_at) : '',
      adm ? 'Submitted' : 'Not submitted', adm?.document_type || '', adm?.college_name || '', adm?.note || '',
      adm ? uploaderLabel(adm) : '', adm ? shortDate(adm.uploaded_at) : '',
      l.faculty_remarks || '', l.additional_info || '',
    ])
  })

  ;(data.placements || []).forEach(p => {
    const s = p.student || {}
    rows.push([
      `${p.category || 'Placement'} Offer`, s.name, s.usn, s.email, s.phone, s.branch, batchLabel(s.batch),
      '', '', p.company, p.role, p.category, p.status,
      p.offer_date ? formatDate(p.offer_date) : shortDate(p.created_at),
      shortDate(p.approved_at || p.decision_at), p.joining_date ? formatDate(p.joining_date) : '',
      p.package_lpa ?? '', p.stipend ?? '', p.location, '', '', '',
      '', '', '', '', '', '', '', '', '', '',
      p.remarks || '', p.notes || '',
    ])
  })

  const csv = [columns, ...rows].map(row => row.map(csvCell).join(',')).join('\n')
  return new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' })
}

function StatCard({ icon: Icon, label, value, hint, accent = 'text-primary bg-primary-soft' }) {
  return (
    <div className="card p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">{label}</p>
          <p className="font-display text-2xl font-semibold text-slate-900 mt-1">{value}</p>
          {hint && <p className="text-[11px] text-slate-400 mt-0.5">{hint}</p>}
        </div>
        <span className={`p-2 rounded-xl ${accent}`}><Icon size={16} /></span>
      </div>
    </div>
  )
}

export default function BatchRecords() {
  const [batch, setBatch] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)
  const [data, setData] = useState(null)
  const [scope, setScope] = useState(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [tab, setTab] = useState('students')
  const [search, setSearch] = useState('')
  const [docModal, setDocModal] = useState(null)
  const [preview, setPreview] = useState(null)
  const [activeOffer, setActiveOffer] = useState(null)
  const [zipLoading, setZipLoading] = useState(false)
  const [downloadingKey, setDownloadingKey] = useState('')

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setLoadError('')
    const params = batch ? { batch } : {}
    api.get('/coordinator/batch-records', { params })
      .then(r => {
        if (cancelled) return
        const next = r.data
        setData(next)
        setScope(next.scope || null)
        if (!batch && next.batch) setBatch(String(next.batch))
      })
      .catch(err => {
        if (cancelled) return
        setData(null)
        setLoadError(err.response?.data?.error || 'Failed to load batch records')
      })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [batch, refreshKey])

  useEffect(() => { setSearch('') }, [batch, tab])

  const counts = data?.counts || {}
  const availableBatches = data?.availableBatches || []
  const students = data?.students || []
  const lors = data?.lorRequests || []
  const placements = data?.placements || []

  const tabs = [
    { id: 'students', label: 'Students', icon: Users, count: students.length },
    { id: 'lor', label: 'LOR Requests', icon: FileText, count: lors.length },
    { id: 'placements', label: 'Placements & Internships', icon: Briefcase, count: placements.length },
  ]

  const query = search.trim().toLowerCase()
  const matches = (...values) => !query || values.some(v => String(v || '').toLowerCase().includes(query))

  const filteredStudents = useMemo(() => students.filter(s => matches(
    s.name, s.usn, s.email, s.phone, s.branch, s.status
  )), [students, query])

  const filteredLors = useMemo(() => lors.filter(l => matches(
    l.student?.name, l.student?.usn, l.student?.email, l.faculty?.name, l.purpose,
    l.institution_name, l.program_name, l.status, l.company_name, l.program_admitted
  )), [lors, query])

  const filteredPlacements = useMemo(() => placements.filter(p => matches(
    p.student?.name, p.student?.usn, p.category, p.company, p.role, p.location, p.status
  )), [placements, query])

  function handleDocumentsUpdated(requestId, documents) {
    if (!requestId || !documents) return
    setData(prev => prev ? {
      ...prev,
      lorRequests: (prev.lorRequests || []).map(l => (
        l.id === requestId ? { ...l, documents: { ...(l.documents || {}), ...documents } } : l
      )),
    } : prev)
  }

  // After an on-behalf upload, immediately open the preview modal with full
  // metadata and a Download PDF button.
  function handleUploaded(uploadData) {
    if (!docModal) return
    const { request, kind } = docModal
    const merged = {
      ...request,
      documents: { ...(request.documents || {}), ...(uploadData?.documents || {}) },
    }
    handleDocumentsUpdated(request.id, uploadData?.documents)
    setDocModal(null)
    setPreview({ request: merged, kind })
  }

  function downloadCsv() {
    if (!data?.batch) return
    const blob = buildCsv(data)
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `NextStep-${safePart(scope?.department, 'Department')}-${batchLabel(data.batch)}-Records.csv`
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(url)
    toast.success('Batch data downloaded as CSV')
  }

  async function downloadZip() {
    if (!data?.batch) return
    setZipLoading(true)
    try {
      const res = await api.get('/coordinator/batch-records/lor-archive', {
        params: { batch: data.batch },
        responseType: 'blob',
      })
      const blob = new Blob([res.data], { type: 'application/zip' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `NextStep-LORs-${safePart(scope?.department, 'Department')}-${batchLabel(data.batch)}.zip`
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
      toast.success('LOR ZIP downloaded')
    } catch (err) {
      let message = 'Could not build the LOR ZIP archive. Please try again.'
      const payload = err.response?.data
      if (payload instanceof Blob) {
        try {
          const parsed = JSON.parse(await payload.text())
          if (parsed?.error) message = parsed.error
        } catch { /* default */ }
      } else if (payload?.error) {
        message = payload.error
      }
      toast.error(message)
    } finally {
      setZipLoading(false)
    }
  }

  async function handleDownloadDoc(request, kind) {
    const key = `doc:${request.id}:${kind}`
    setDownloadingKey(key)
    try {
      await downloadSubmittedDocument(request, kind)
    } finally {
      setDownloadingKey('')
    }
  }

  async function handleDownloadLor(request) {
    const key = `lor:${request.id}`
    setDownloadingKey(key)
    try {
      const res = await api.get(`/lor/${request.id}/pdf`, { responseType: 'blob' })
      const blob = new Blob([res.data], { type: 'application/pdf' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      const studentPart = safePart(request.student?.name, 'Student')
      const usnPart = safePart(request.student?.usn)
      a.download = `LOR-${[studentPart, usnPart].filter(Boolean).join('-')}.pdf`
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
    } catch (err) {
      toast.error(err.response?.data?.error || 'Could not download the LOR PDF. Please try again.')
    } finally {
      setDownloadingKey('')
    }
  }

  const visibleData = data && (!batch || Number(data.batch) === Number(batch))

  return (
    <Layout navItems={COORDINATOR_NAV} title="Batch Records">
      <div className="space-y-4">
        {/* Header + batch scope */}
        <div className="card p-5 bg-gradient-to-r from-slate-900 via-primary to-indigo-500 text-white overflow-hidden relative">
          <div className="absolute -right-10 -top-12 h-44 w-44 rounded-full bg-white/10" />
          <div className="relative flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-wide text-white/70 font-semibold">
                <FolderArchive size={13} /> Department + batch scoped
              </div>
              <h2 className="font-display text-2xl font-semibold mt-1">
                {scope?.department || 'Department'} · {batch ? batchLabel(batch) : 'All batches'}
              </h2>
              <p className="text-xs text-white/75 mt-1 max-w-2xl">
                All LOR, placement and internship records for this batch. Only students in your department and the selected batch are included.
              </p>
              {scope?.branches?.length ? (
                <div className="flex flex-wrap gap-1.5 mt-2.5">
                  {scope.branches.map(b => (
                    <span key={b} className="text-[11px] font-semibold bg-white/15 border border-white/20 px-2 py-0.5 rounded-full">{b}</span>
                  ))}
                </div>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div>
                <label htmlFor="batch-select" className="block text-[10px] uppercase tracking-wide text-white/65 mb-1">Batch</label>
                <select
                  id="batch-select"
                  value={batch}
                  onChange={e => setBatch(e.target.value)}
                  className="bg-white text-slate-900 text-sm font-semibold rounded-xl px-3 py-2 min-w-[150px] outline-none focus:ring-2 focus:ring-white/60"
                  disabled={loading && !availableBatches.length}
                >
                  {!availableBatches.length && <option value="">No batches</option>}
                  {availableBatches.map(y => (
                    <option key={y} value={y}>{batchLabel(y)}</option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                onClick={downloadZip}
                disabled={zipLoading || !visibleData?.batch}
                className="mt-[18px] inline-flex items-center gap-1.5 bg-white text-primary text-xs font-semibold px-3 py-2 rounded-xl hover:bg-white/90 transition-colors disabled:opacity-50"
              >
                {zipLoading ? <Loader2 size={14} className="animate-spin" /> : <FileArchive size={14} />}
                Download LOR ZIP
              </button>
              <button
                type="button"
                onClick={downloadCsv}
                disabled={!visibleData?.batch}
                className="mt-[18px] inline-flex items-center gap-1.5 bg-white/15 border border-white/25 text-white text-xs font-semibold px-3 py-2 rounded-xl hover:bg-white/20 transition-colors disabled:opacity-50"
              >
                <Download size={14} /> Download data CSV
              </button>
              <button
                type="button"
                onClick={() => setRefreshKey(k => k + 1)}
                disabled={loading}
                className="mt-[18px] p-2 rounded-xl bg-white/15 border border-white/25 text-white hover:bg-white/25 transition-colors disabled:opacity-50"
                aria-label="Refresh batch records"
              >
                <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
              </button>
            </div>
          </div>
        </div>

        {loadError && (
          <div className="card p-5 text-center border border-rose-100 bg-rose-50/50">
            <p className="text-sm text-rose-700">{loadError}</p>
            <button type="button" onClick={() => setRefreshKey(k => k + 1)} className="btn-primary text-xs mt-3">Try again</button>
          </div>
        )}

        {!loadError && loading && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
              {[...Array(6)].map((_, i) => <div key={i} className="card p-4 h-24 animate-pulse bg-slate-50" />)}
            </div>
            <div className="card p-6 h-64 animate-pulse bg-slate-50" />
          </div>
        )}

        {!loadError && !loading && visibleData && !data?.batch && (
          <div className="card p-10 text-center">
            <FolderArchive size={30} className="text-slate-200 mx-auto mb-2" />
            <p className="text-sm font-medium text-slate-600">No students or records found in {scope?.department || 'your department'} yet.</p>
            <p className="text-xs text-slate-400 mt-1">Once students are added to your department, their batch data will appear here.</p>
          </div>
        )}

        {!loadError && !loading && visibleData && data?.batch && (
          <>
            {/* Stats */}
            <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
              <StatCard icon={GraduationCap} label="Students" value={counts.students ?? 0} hint={batchLabel(data.batch)} />
              <StatCard
                icon={FileText} label="LOR Requests" value={counts.lorTotal ?? 0}
                hint={`${counts.lorApproved ?? 0} approved · ${counts.lorPending ?? 0} pending`}
                accent="text-indigo-600 bg-indigo-50"
              />
              <StatCard
                icon={Briefcase} label="Placements" value={counts.placements ?? 0}
                hint={`${counts.offersVerified ?? 0} verified offers`}
                accent="text-emerald-600 bg-emerald-50"
              />
              <StatCard
                icon={Building2} label="Internships" value={counts.internships ?? 0}
                hint={`${counts.offersPending ?? 0} pending verification`}
                accent="text-sky-600 bg-sky-50"
              />
              <StatCard
                icon={Stamp} label="Stamped LORs" value={counts.hardCopies ?? 0}
                hint="hard copies submitted"
                accent="text-amber-600 bg-amber-50"
              />
              <StatCard
                icon={ShieldCheck} label="Admission Proofs" value={counts.admissionDocs ?? 0}
                hint="documents submitted"
                accent="text-violet-600 bg-violet-50"
              />
            </div>

            {/* Tabs + search */}
            <div className="card p-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex flex-wrap gap-1.5">
                  {tabs.map(t => {
                    const Icon = t.icon
                    const active = tab === t.id
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setTab(t.id)}
                        className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-colors ${
                          active ? 'bg-primary text-white shadow-glow' : 'bg-slate-50 text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        <Icon size={13} /> {t.label}
                        <span className={`ml-0.5 px-1.5 py-0.5 rounded-full text-[10px] ${
                          active ? 'bg-white/20 text-white' : 'bg-white text-slate-500 border border-slate-200'
                        }`}>{t.count}</span>
                      </button>
                    )
                  })}
                </div>
                <div className="relative sm:w-72">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    className="form-input pl-8 text-sm py-2"
                    placeholder={tab === 'students' ? 'Search students…' : tab === 'lor' ? 'Search LOR records…' : 'Search placements / internships…'}
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                  />
                </div>
              </div>
            </div>

            {/* Students tab */}
            {tab === 'students' && (
              <div className="card overflow-x-auto">
                {filteredStudents.length === 0 ? (
                  <div className="p-10 text-center">
                    <Users size={26} className="text-slate-200 mx-auto mb-2" />
                    <p className="text-sm text-slate-400">No students match this search</p>
                  </div>
                ) : (
                  <table className="w-full text-sm">
                    <thead className="bg-slate-50 border-b border-slate-100">
                      <tr>
                        {['Student', 'Contact', 'Branch / Batch', 'LORs', 'Placements & Internships', 'Documents', 'Status'].map(h => (
                          <th key={h} className="px-4 py-3 text-left text-xs font-medium text-slate-500 whitespace-nowrap">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50">
                      {filteredStudents.map(s => (
                        <tr key={s.id} className="hover:bg-primary-soft/20 transition-colors">
                          <td className="px-4 py-3">
                            <p className="font-medium text-slate-800">{s.name || '—'}</p>
                            <p className="text-xs text-slate-400">{s.usn || '—'}</p>
                          </td>
                          <td className="px-4 py-3">
                            <p className="text-xs text-slate-600 break-all">{s.email || '—'}</p>
                            <p className="text-xs text-slate-400">{s.phone || '—'}</p>
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <span className="text-xs font-semibold text-slate-700">{s.branch || '—'}</span>
                            <p className="text-xs text-slate-400">{batchLabel(s.batch)}</p>
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <p className="text-xs font-semibold text-slate-700">{s.lor_count || 0}</p>
                            <p className="text-[11px] text-slate-400">{s.approved_lor_count || 0} approved</p>
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <p className="text-xs font-semibold text-slate-700">{s.offer_count || 0}</p>
                            <p className="text-[11px] text-slate-400">offers / internships</p>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex flex-col gap-1 text-[11px]">
                              <span className={s.hard_copy_submitted ? 'text-emerald-600 font-medium' : 'text-slate-400'}>
                                {s.hard_copy_submitted ? 'Stamped LOR submitted' : 'Stamped LOR pending'}
                              </span>
                              <span className={s.admission_doc_submitted ? 'text-emerald-600 font-medium' : 'text-slate-400'}>
                                {s.admission_doc_submitted ? 'Admission proof submitted' : 'Admission proof pending'}
                              </span>
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium ${
                              s.status === 'active' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'
                            }`}>{s.status || '—'}</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )}

            {/* LOR tab */}
            {tab === 'lor' && (
              <div className="space-y-3">
                {filteredLors.length === 0 ? (
                  <div className="card p-10 text-center">
                    <FileText size={26} className="text-slate-200 mx-auto mb-2" />
                    <p className="text-sm text-slate-400">{lors.length ? 'No LOR records match this search' : 'No LOR requests for this batch'}</p>
                  </div>
                ) : filteredLors.map(l => (
                  <div key={l.id} className="card p-4 sm:p-5">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-display font-semibold text-slate-900">{l.student?.name || 'Student'}</h3>
                          <span className={STATUS_STYLE[l.status] || STATUS_STYLE.withdrawn}>{l.status}</span>
                        </div>
                        <p className="text-xs text-slate-400 mt-0.5">
                          {l.student?.usn || '—'} · {l.student?.branch || '—'} · {batchLabel(l.student?.batch)}
                          {l.student?.email ? ` · ${l.student.email}` : ''}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2 shrink-0">
                        {l.status === 'approved' && l.pdf_url && (
                          <button
                            type="button"
                            onClick={() => handleDownloadLor(l)}
                            disabled={downloadingKey === `lor:${l.id}`}
                            className="text-[11px] inline-flex items-center gap-1 text-emerald-700 bg-emerald-50 px-2.5 py-1.5 rounded-lg font-semibold hover:bg-emerald-100 transition-colors disabled:opacity-50"
                          >
                            {downloadingKey === `lor:${l.id}`
                              ? <Loader2 size={11} className="animate-spin" />
                              : <Download size={11} />} LOR PDF
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2.5 mt-3 text-xs">
                      {[
                        ['Faculty', l.faculty?.name],
                        ['Purpose', l.purpose],
                        ['Institution', l.institution_name],
                        ['Program', l.program_name],
                        ['Requested', shortDate(l.created_at)],
                        ['Approved / Decided', shortDate(l.approved_at || l.decision_at)],
                        ['Deadline', shortDate(l.deadline)],
                      ].filter(([, v]) => v).map(([label, value]) => (
                        <div key={label} className="bg-slate-50 rounded-xl px-3 py-2">
                          <p className="text-[10px] uppercase tracking-wide text-slate-400">{label}</p>
                          <p className="text-xs font-medium text-slate-800 mt-0.5 break-words">{value}</p>
                        </div>
                      ))}
                    </div>

                    {(l.additional_info || l.faculty_remarks) && (
                      <div className="grid sm:grid-cols-2 gap-2.5 mt-2.5 text-xs">
                        {l.additional_info && (
                          <div className="bg-slate-50 rounded-xl px-3 py-2">
                            <p className="text-[10px] uppercase tracking-wide text-slate-400">Additional information</p>
                            <p className="text-slate-700 mt-0.5 whitespace-pre-wrap break-words">{l.additional_info}</p>
                          </div>
                        )}
                        {l.faculty_remarks && (
                          <div className="bg-slate-50 rounded-xl px-3 py-2">
                            <p className="text-[10px] uppercase tracking-wide text-slate-400">Faculty remarks</p>
                            <p className="text-slate-700 mt-0.5 italic whitespace-pre-wrap break-words">"{l.faculty_remarks}"</p>
                          </div>
                        )}
                      </div>
                    )}

                    {l.status === 'approved' && (
                      <div className="mt-4 border-t border-slate-100 pt-3">
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <p className="text-xs font-semibold text-slate-700">Post-approval documents</p>
                          <p className="text-[11px] text-slate-400">Preview, download, or upload on behalf of the student</p>
                        </div>
                        <div className="grid md:grid-cols-2 gap-2.5">
                          {DOC_KINDS.map(({ kind, label, icon: Icon }) => {
                            const doc = l.documents?.[kind]
                            return (
                              <div key={kind} className={`rounded-2xl border px-3.5 py-3 ${doc ? 'border-emerald-100 bg-emerald-50/50' : 'border-slate-200 bg-slate-50/60'}`}>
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
                                      {shortDate(doc.uploaded_at)} · uploaded by {uploaderLabel(doc)}
                                    </p>
                                    {doc.note && <p className="text-[11px] text-slate-500 mt-1">Note: {doc.note}</p>}
                                  </>
                                ) : (
                                  <p className="text-[11px] text-slate-400 mt-1">Not submitted yet</p>
                                )}
                                <div className="flex flex-wrap gap-2 mt-2.5">
                                  {doc?.file_url && (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() => setPreview({ request: l, kind })}
                                        className="text-[11px] inline-flex items-center gap-1 text-emerald-700 bg-emerald-50 px-2 py-1 rounded-lg font-medium hover:bg-emerald-100 transition-colors"
                                      >
                                        <Eye size={10} /> Preview
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleDownloadDoc(l, kind)}
                                        disabled={downloadingKey === `doc:${l.id}:${kind}`}
                                        className="text-[11px] inline-flex items-center gap-1 text-slate-700 bg-white border border-slate-200 px-2 py-1 rounded-lg font-medium hover:bg-slate-50 transition-colors disabled:opacity-50"
                                      >
                                        {downloadingKey === `doc:${l.id}:${kind}`
                                          ? <Loader2 size={10} className="animate-spin" />
                                          : <Download size={10} />} Download
                                      </button>
                                    </>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => setDocModal({ request: l, kind })}
                                    className="text-[11px] inline-flex items-center gap-1 font-semibold text-primary border border-primary/30 px-2 py-1 rounded-lg hover:bg-primary-soft transition-colors"
                                  >
                                    <Upload size={10} /> {doc ? 'Replace on behalf' : 'Upload on behalf'}
                                  </button>
                                </div>
                              </div>
                            )
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Placements tab */}
            {tab === 'placements' && (
              <div className="card overflow-x-auto">
                {filteredPlacements.length === 0 ? (
                  <div className="p-10 text-center">
                    <Briefcase size={26} className="text-slate-200 mx-auto mb-2" />
                    <p className="text-sm text-slate-400">{placements.length ? 'No placement or internship records match this search' : 'No placements or internships for this batch'}</p>
                  </div>
                ) : (
                  <table className="w-full text-sm">
                    <thead className="bg-slate-50 border-b border-slate-100">
                      <tr>
                        {['Student', 'Category', 'Company / Role', 'Compensation', 'Status', 'Dates', 'Offer'].map(h => (
                          <th key={h} className="px-4 py-3 text-left text-xs font-medium text-slate-500 whitespace-nowrap">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50">
                      {filteredPlacements.map(p => {
                        const status = OFFER_STATUS[p.status] || OFFER_STATUS.pending
                        return (
                          <tr key={p.id} className="hover:bg-primary-soft/20 transition-colors">
                            <td className="px-4 py-3">
                              <p className="font-medium text-slate-800">{p.student?.name || '—'}</p>
                              <p className="text-xs text-slate-400">{p.student?.usn || '—'} · {p.student?.branch || '—'} · {batchLabel(p.student?.batch)}</p>
                            </td>
                            <td className="px-4 py-3">
                              <span className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                                p.category === 'Internship' ? 'bg-sky-50 text-sky-700' : 'bg-indigo-50 text-indigo-700'
                              }`}>{p.category || '—'}</span>
                            </td>
                            <td className="px-4 py-3">
                              <p className="font-medium text-slate-800">{p.company || '—'}</p>
                              <p className="text-xs text-slate-400">{p.role || '—'}</p>
                              {p.location && (
                                <p className="text-[11px] text-slate-400 inline-flex items-center gap-1 mt-0.5"><MapPin size={10} /> {p.location}</p>
                              )}
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap">
                              <p className="text-xs font-semibold text-slate-700 inline-flex items-center gap-1">
                                <Wallet size={12} className="text-slate-400" /> {formatCompensation(p)}
                              </p>
                            </td>
                            <td className="px-4 py-3">
                              <span className={status.className}>{status.label}</span>
                            </td>
                            <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">
                              <p>Offer: {p.offer_date ? formatDate(p.offer_date) : shortDate(p.created_at)}</p>
                              {p.joining_date && <p className="text-slate-400">Joining: {formatDate(p.joining_date)}</p>}
                            </td>
                            <td className="px-4 py-3">
                              {p.has_offer_letter ? (
                                <button
                                  type="button"
                                  onClick={() => setActiveOffer(p)}
                                  className="text-[11px] inline-flex items-center gap-1 font-semibold text-primary bg-primary-soft px-2.5 py-1.5 rounded-lg hover:bg-primary/10 transition-colors"
                                >
                                  <Eye size={11} /> View offer
                                </button>
                              ) : (
                                <span className="text-[11px] text-slate-400">No PDF</span>
                              )}
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                )}
              </div>
            )}
          </>
        )}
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

      {activeOffer && (
        <OfferLetterModal
          offer={activeOffer}
          reviewable
          onClose={() => setActiveOffer(null)}
          onUpdated={() => setRefreshKey(k => k + 1)}
        />
      )}
    </Layout>
  )
}

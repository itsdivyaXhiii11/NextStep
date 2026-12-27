import { useEffect, useMemo, useState } from 'react'
import { X, Download, FileText, Loader2, AlertCircle, User, ClipboardList } from 'lucide-react'
import api from '../utils/api'
import { batchLabel } from '../constants/academics'

function formatDateTime(value) {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? '—'
    : date.toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })
}

function safePart(value, fallback = '') {
  return String(value || '')
    .replace(/[^a-zA-Z0-9\s._-]+/g, ' ')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 70) || fallback
}

function roleLabel(role) {
  if (role === 'faculty') return 'Faculty'
  if (role === 'coordinator') return 'Coordinator'
  if (role === 'admin') return 'Admin'
  return 'Student'
}

export default function DocumentPreviewModal({ request, kind, onClose }) {
  const [blobUrl, setBlobUrl] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const doc = request?.documents?.[kind] || {}
  const student = request?.student || {}
  const kindLabel = kind === 'hard_copy' ? 'Stamped LOR hard copy' : 'Admission proof / College ID'
  const docType = kind === 'hard_copy'
    ? 'Stamped LOR PDF'
    : (doc.document_type || 'Admission document')

  useEffect(() => {
    let cancelled = false
    let createdUrl = ''
    setLoading(true)
    setError('')

    api.get(`/lor/${request.id}/documents/${kind}/file`, { responseType: 'blob' })
      .then(res => {
        if (cancelled) return
        const blob = new Blob([res.data], { type: 'application/pdf' })
        createdUrl = URL.createObjectURL(blob)
        setBlobUrl(createdUrl)
      })
      .catch(async err => {
        if (cancelled) return
        let message = 'Could not load this document. Please try again.'
        const data = err.response?.data
        if (data instanceof Blob) {
          try {
            const parsed = JSON.parse(await data.text())
            if (parsed?.error) message = parsed.error
          } catch { /* keep default */ }
        } else if (data?.error) {
          message = data.error
        }
        setError(message)
      })
      .finally(() => { if (!cancelled) setLoading(false) })

    return () => {
      cancelled = true
      if (createdUrl) URL.revokeObjectURL(createdUrl)
    }
  }, [request.id, kind])

  const downloadName = useMemo(() => {
    const label = kind === 'hard_copy' ? 'Stamped-LOR' : safePart(doc.document_type, 'Admission-Document')
    return [
      label,
      safePart(student.name, 'Student'),
      safePart(student.usn),
    ].filter(Boolean).join('-') + '.pdf'
  }, [kind, doc.document_type, student.name, student.usn])

  function download() {
    if (!blobUrl) return
    const a = document.createElement('a')
    a.href = blobUrl
    a.download = downloadName
    document.body.appendChild(a)
    a.click()
    a.remove()
  }

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-3 sm:p-5"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Document preview"
    >
      <div
        className="w-full max-w-5xl max-h-[94vh] flex flex-col bg-white rounded-3xl shadow-2xl overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-slate-100 shrink-0">
          <div className="min-w-0">
            <p className="text-[11px] uppercase tracking-wide text-slate-400 font-semibold">Document preview</p>
            <h3 className="font-display text-lg font-semibold text-slate-900 truncate">{kindLabel}</h3>
            <p className="text-xs text-slate-500 mt-0.5 truncate">
              {student.name || 'Student'}{student.usn ? ` (${student.usn})` : ''} · {request.purpose || 'LOR'}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={download}
              disabled={!blobUrl || loading}
              className="btn-primary text-xs px-3 py-2 disabled:opacity-40"
            >
              <Download size={14} /> Download PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              aria-label="Close preview"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="grid lg:grid-cols-[minmax(0,1fr)_320px] flex-1 min-h-0">
          <div className="bg-slate-100 min-h-[320px] lg:min-h-[560px] relative flex items-center justify-center">
            {loading && (
              <div className="flex flex-col items-center gap-2 text-slate-500 text-sm">
                <Loader2 size={22} className="animate-spin" />
                Loading PDF preview…
              </div>
            )}
            {!loading && error && (
              <div className="max-w-sm mx-4 rounded-2xl border border-rose-100 bg-rose-50 px-4 py-3 text-sm text-rose-700 flex items-start gap-2">
                <AlertCircle size={16} className="mt-0.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}
            {!loading && !error && blobUrl && (
              <iframe
                title={`${kindLabel} preview`}
                src={`${blobUrl}#toolbar=1&view=FitH`}
                className="w-full h-full min-h-[320px] lg:min-h-[560px] bg-white"
              />
            )}
          </div>

          <aside className="border-t lg:border-t-0 lg:border-l border-slate-100 p-4 sm:p-5 overflow-y-auto bg-white">
            <section className="space-y-2.5">
              <h4 className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                <FileText size={13} className="text-primary" /> Document details
              </h4>
              <dl className="space-y-2 text-xs">
                {[
                  ['Document', kindLabel],
                  ['Type', docType],
                  ['College / University', doc.college_name],
                  ['Note', doc.note],
                  ['Uploaded by', doc.uploaded_by_name
                    ? `${doc.uploaded_by_name} (${roleLabel(doc.uploaded_by_role)})`
                    : roleLabel(doc.uploaded_by_role || 'student')],
                  ['Uploaded at', formatDateTime(doc.uploaded_at)],
                ].map(([label, value]) => (
                  <div key={label} className="bg-slate-50 rounded-xl px-3 py-2">
                    <dt className="text-[10px] uppercase tracking-wide text-slate-400">{label}</dt>
                    <dd className="text-slate-800 font-medium mt-0.5 break-words whitespace-pre-wrap">{value || '—'}</dd>
                  </div>
                ))}
              </dl>
            </section>

            <section className="space-y-2.5 mt-5">
              <h4 className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                <User size={13} className="text-primary" /> Student
              </h4>
              <dl className="space-y-2 text-xs">
                {[
                  ['Name', student.name],
                  ['USN', student.usn],
                  ['Branch', student.branch],
                  ['Batch', batchLabel(student.batch)],
                  ['Email', student.email],
                ].map(([label, value]) => (
                  <div key={label} className="flex justify-between gap-3 border-b border-slate-50 pb-1.5 last:border-0">
                    <dt className="text-slate-400 shrink-0">{label}</dt>
                    <dd className="text-slate-800 font-medium text-right break-words">{value || '—'}</dd>
                  </div>
                ))}
              </dl>
            </section>

            <section className="space-y-2.5 mt-5">
              <h4 className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                <ClipboardList size={13} className="text-primary" /> LOR request
              </h4>
              <dl className="space-y-2 text-xs">
                {[
                  ['Purpose', request.purpose],
                  ['Institution', request.institution_name],
                  ['Program', request.program_name],
                  ['Faculty', request.faculty?.name],
                  ['Status', request.status],
                ].map(([label, value]) => (
                  <div key={label} className="flex justify-between gap-3 border-b border-slate-50 pb-1.5 last:border-0">
                    <dt className="text-slate-400 shrink-0">{label}</dt>
                    <dd className="text-slate-800 font-medium text-right break-words">{value || '—'}</dd>
                  </div>
                ))}
              </dl>
            </section>
          </aside>
        </div>
      </div>
    </div>
  )
}

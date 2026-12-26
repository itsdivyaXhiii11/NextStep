import { useEffect, useState } from 'react'
import {
  X, Download, ExternalLink, CheckCircle, XCircle, Loader2,
  FileText, Building2, MapPin, User, CalendarDays, Wallet,
} from 'lucide-react'
import api from '../utils/api'
import toast from 'react-hot-toast'
import { batchLabel } from '../constants/academics'

export const OFFER_STATUS = {
  pending: {
    label: 'Pending verification',
    className: 'badge-pending',
  },
  approved: {
    label: 'Verified',
    className: 'badge-approved',
  },
  rejected: {
    label: 'Needs attention',
    className: 'badge-rejected',
  },
  withdrawn: {
    label: 'Withdrawn',
    className: 'inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-600',
  },
}

export function formatCompensation(offer) {
  if (!offer) return '—'
  if (offer.category === 'Placement') {
    return offer.package_lpa != null ? `${Number(offer.package_lpa)} LPA` : '—'
  }
  return offer.stipend != null ? `INR ${Number(offer.stipend).toLocaleString('en-IN')}/month` : '—'
}

export function formatDate(value) {
  if (!value) return '—'
  return new Date(value).toLocaleDateString('en-IN')
}

function filenameFromDisposition(disposition, fallback) {
  const match = /filename="([^"]+)"/i.exec(disposition || '')
  return match?.[1] || fallback
}

export default function OfferLetterModal({ offer, onClose, onUpdated, reviewable = false }) {
  const [pdfUrl, setPdfUrl] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [remarks, setRemarks] = useState('')
  const [deciding, setDeciding] = useState('')
  const [downloading, setDownloading] = useState(false)

  useEffect(() => {
    let active = true
    let objectUrl = null
    setLoading(true)
    setError('')
    api.get(`/placement/${offer.id}/offer-letter`, { responseType: 'blob' })
      .then(res => {
        if (!active) return
        objectUrl = URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }))
        setPdfUrl(objectUrl)
      })
      .catch(err => {
        if (active) setError(err.response?.data?.error || 'Could not load the offer letter PDF')
      })
      .finally(() => { if (active) setLoading(false) })
    return () => {
      active = false
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [offer.id])

  useEffect(() => {
    function onKeyDown(e) {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  async function downloadPDF() {
    setDownloading(true)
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
      toast.error(err.response?.data?.error || 'Could not download the offer letter')
    } finally {
      setDownloading(false)
    }
  }

  async function decide(decision) {
    if (decision === 'rejected' && !remarks.trim()) {
      return toast.error('Please add a remark explaining why the offer needs attention')
    }
    setDeciding(decision)
    try {
      const { data } = await api.patch(`/placement/${offer.id}/review`, { decision, remarks })
      toast.success(data.message || 'Offer updated')
      onUpdated?.(data.offer)
      onClose()
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to update offer')
    } finally {
      setDeciding('')
    }
  }

  const status = OFFER_STATUS[offer.status] || OFFER_STATUS.pending

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/55 backdrop-blur-sm p-3 sm:p-5"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`${offer.company} offer letter`}
    >
      <div
        className="w-full max-w-4xl max-h-[92vh] bg-white rounded-3xl shadow-2xl flex flex-col overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-slate-100">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <span className="badge bg-primary-soft text-primary">{offer.category}</span>
              <span className={status.className}>{status.label}</span>
            </div>
            <h3 className="font-display text-lg font-semibold text-slate-900 truncate">{offer.company}</h3>
            <p className="text-sm text-slate-500 truncate">{offer.role}</p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={downloadPDF}
              disabled={downloading || !offer.has_offer_letter}
              className="btn-ghost !py-2 !px-3 text-xs flex items-center gap-1.5 disabled:opacity-50"
            >
              {downloading ? <Loader2 size={13} className="animate-spin" /> : <Download size={13} />}
              {downloading ? 'Downloading…' : 'Download PDF'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              aria-label="Close"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="overflow-y-auto flex-1 p-5 space-y-4 bg-slate-50/40">
          {offer.student && (
            <div className="rounded-2xl bg-white border border-slate-100 p-4 flex flex-wrap items-center gap-x-6 gap-y-2">
              <div className="flex items-center gap-2 text-sm text-slate-700">
                <User size={14} className="text-primary" />
                <span className="font-medium">{offer.student.name}</span>
              </div>
              <span className="text-xs text-slate-500">{offer.student.usn || '—'}</span>
              <span className="text-xs text-slate-500">{offer.student.branch || '—'} · Batch {batchLabel(offer.student.batch)}</span>
              {offer.student.email && <span className="text-xs text-slate-400">{offer.student.email}</span>}
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { icon: Building2, label: 'Company', value: offer.company || '—' },
              { icon: FileText, label: 'Role / Position', value: offer.role || '—' },
              { icon: MapPin, label: 'Location', value: offer.location || '—' },
              { icon: Wallet, label: offer.category === 'Placement' ? 'Annual package' : 'Monthly stipend', value: formatCompensation(offer) },
              { icon: CalendarDays, label: 'Offer date', value: formatDate(offer.offer_date) },
              { icon: CalendarDays, label: 'Joining date', value: formatDate(offer.joining_date) },
              { icon: CalendarDays, label: 'Submitted on', value: formatDate(offer.created_at) },
              { icon: FileText, label: 'Offer letter', value: offer.has_offer_letter ? 'PDF attached' : 'Not attached' },
            ].map(item => (
              <div key={item.label} className="rounded-2xl bg-white border border-slate-100 p-3">
                <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wide text-slate-400">
                  <item.icon size={11} /> {item.label}
                </div>
                <p className="text-sm font-medium text-slate-800 mt-1 break-words">{item.value}</p>
              </div>
            ))}
          </div>

          {offer.notes && (
            <div className="rounded-2xl bg-white border border-slate-100 p-4">
              <p className="text-[10px] uppercase tracking-wide text-slate-400 mb-1">Notes</p>
              <p className="text-sm text-slate-600 whitespace-pre-wrap">{offer.notes}</p>
            </div>
          )}

          {offer.remarks && (
            <div className={`rounded-2xl border p-4 ${offer.status === 'rejected' ? 'bg-red-50/60 border-red-100' : 'bg-emerald-50/60 border-emerald-100'}`}>
              <p className="text-[10px] uppercase tracking-wide text-slate-500 mb-1">Placement Cell remarks</p>
              <p className="text-sm text-slate-700 whitespace-pre-wrap">{offer.remarks}</p>
            </div>
          )}

          <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100">
              <p className="text-sm font-semibold text-slate-800 flex items-center gap-2">
                <FileText size={15} className="text-primary" /> Offer letter PDF
              </p>
              {pdfUrl && (
                <a href={pdfUrl} target="_blank" rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline">
                  <ExternalLink size={12} /> Open in new tab
                </a>
              )}
            </div>
            {loading ? (
              <div className="h-72 flex flex-col items-center justify-center gap-2 text-slate-400">
                <Loader2 size={22} className="animate-spin text-primary" />
                <span className="text-xs">Loading offer letter…</span>
              </div>
            ) : error ? (
              <div className="h-52 flex flex-col items-center justify-center gap-2 text-slate-400 px-4 text-center">
                <FileText size={26} className="text-slate-200" />
                <p className="text-sm">{error}</p>
              </div>
            ) : (
              <iframe
                src={pdfUrl}
                title="Offer letter PDF"
                className="w-full h-[52vh] min-h-[360px] bg-slate-50"
              />
            )}
          </div>

          {reviewable && offer.status === 'pending' && (
            <div className="rounded-2xl border border-primary/15 bg-primary-soft/40 p-4 space-y-3">
              <div>
                <p className="text-sm font-semibold text-slate-900">Placement Cell verification</p>
                <p className="text-xs text-slate-500 mt-1">Check the details and offer letter PDF, then verify the offer or send it back with a remark.</p>
              </div>
              <textarea
                className="form-input resize-none bg-white"
                rows={2}
                maxLength={1000}
                placeholder="Remarks (required if sending back for attention)…"
                value={remarks}
                onChange={e => setRemarks(e.target.value)}
              />
              <div className="flex flex-wrap gap-2 justify-end">
                <button
                  type="button"
                  onClick={() => decide('rejected')}
                  disabled={!!deciding}
                  className="flex items-center gap-1.5 text-xs font-semibold px-3.5 py-2 rounded-xl border border-red-200 text-red-600 bg-white hover:bg-red-50 disabled:opacity-50"
                >
                  {deciding === 'rejected' ? <Loader2 size={13} className="animate-spin" /> : <XCircle size={13} />}
                  {deciding === 'rejected' ? 'Saving…' : 'Needs attention'}
                </button>
                <button
                  type="button"
                  onClick={() => decide('approved')}
                  disabled={!!deciding}
                  className="flex items-center gap-1.5 text-xs font-semibold px-3.5 py-2 rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  {deciding === 'approved' ? <Loader2 size={13} className="animate-spin" /> : <CheckCircle size={13} />}
                  {deciding === 'approved' ? 'Verifying…' : 'Verify offer'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

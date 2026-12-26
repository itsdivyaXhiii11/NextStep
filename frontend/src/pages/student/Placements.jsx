import { useEffect, useState } from 'react'
import {
  LayoutDashboard, PlusCircle, List, User, Briefcase, MapPin,
  Upload, X, Loader2, Eye, Download, Ban, CheckCircle, Clock, XCircle,
  FileText, Wallet, CalendarDays, Plus,
} from 'lucide-react'
import Layout from '../../components/Layout'
import OfferLetterModal, {
  OFFER_STATUS, formatCompensation, formatDate,
} from '../../components/OfferLetterModal'
import api from '../../utils/api'
import toast from 'react-hot-toast'

const NAV = [
  { to: '/student',            label: 'Dashboard',             icon: LayoutDashboard },
  { to: '/student/new',        label: 'New Request',           icon: PlusCircle },
  { to: '/student/requests',   label: 'My Requests',           icon: List },
  { to: '/student/placements', label: 'Placements & Internships', icon: Briefcase },
  { to: '/student/profile',    label: 'Profile',               icon: User },
]

const MAX_FILE_SIZE = 5 * 1024 * 1024

function isPdfFile(file) {
  const ext = (file.name.split('.').pop() || '').toLowerCase()
  return ext === 'pdf' && file.size <= MAX_FILE_SIZE
}

function filenameFromDisposition(disposition, fallback) {
  const match = /filename="([^"]+)"/i.exec(disposition || '')
  return match?.[1] || fallback
}

function OfferFormModal({ onClose, onSubmitted }) {
  const [form, setForm] = useState({
    category: 'Placement',
    company: '',
    role: '',
    location: '',
    package_lpa: '',
    stipend: '',
    offer_date: '',
    joining_date: '',
    notes: '',
  })
  const [file, setFile] = useState(null)
  const [saving, setSaving] = useState(false)
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))

  async function handleSubmit(e) {
    e.preventDefault()
    if (!form.company.trim()) return toast.error('Company name is required')
    if (!form.role.trim()) return toast.error('Role or position is required')
    if (!file) return toast.error('Please upload the offer letter PDF')

    setSaving(true)
    try {
      const fd = new FormData()
      Object.entries(form).forEach(([k, v]) => {
        if (v !== '' && v !== null && v !== undefined) fd.append(k, v)
      })
      fd.append('offer_letter', file)
      const { data } = await api.post('/placement', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      toast.success(data.message || 'Offer submitted for verification')
      onSubmitted?.(data.offer)
      onClose()
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to submit offer')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-sm p-3 sm:p-5" onClick={onClose}>
      <div className="w-full max-w-lg max-h-[92vh] overflow-y-auto bg-white rounded-3xl shadow-2xl" onClick={e => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-slate-100 sticky top-0 bg-white z-10">
          <div>
            <h3 className="font-display text-lg font-semibold text-slate-900">Submit an offer</h3>
            <p className="text-xs text-slate-500 mt-0.5">Placement & Internship Cell · no faculty approval needed</p>
          </div>
          <button type="button" onClick={onClose} className="p-2 rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700" aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <label className="form-label">Offer type <span className="text-rose-400">*</span></label>
            <div className="grid grid-cols-2 gap-2.5">
              {['Placement', 'Internship'].map(cat => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => set('category', cat)}
                  className={`flex items-center justify-center gap-2 py-2.5 rounded-2xl border text-sm font-semibold transition-all
                    ${form.category === cat
                      ? 'bg-primary text-white border-primary shadow-glow'
                      : 'bg-white border-slate-200 text-slate-600 hover:border-primary/40 hover:text-primary'}`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="form-label">Company name <span className="text-rose-400">*</span></label>
            <input className="form-input" placeholder="e.g. Infosys" value={form.company}
              onChange={e => set('company', e.target.value)} required maxLength={200} />
          </div>

          <div>
            <label className="form-label">Role / Position <span className="text-rose-400">*</span></label>
            <input className="form-input" placeholder="e.g. Software Engineer / Data Analyst Intern" value={form.role}
              onChange={e => set('role', e.target.value)} required maxLength={200} />
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="form-label">Location</label>
              <input className="form-input" placeholder="e.g. Bengaluru" value={form.location}
                onChange={e => set('location', e.target.value)} maxLength={200} />
            </div>
            {form.category === 'Placement' ? (
              <div>
                <label className="form-label">Annual package (LPA)</label>
                <input type="number" step="0.01" min="0" max="999.99" className="form-input" placeholder="e.g. 6.5"
                  value={form.package_lpa} onChange={e => set('package_lpa', e.target.value)} />
              </div>
            ) : (
              <div>
                <label className="form-label">Monthly stipend (INR)</label>
                <input type="number" step="1" min="0" className="form-input" placeholder="e.g. 15000"
                  value={form.stipend} onChange={e => set('stipend', e.target.value)} />
              </div>
            )}
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="form-label">Offer date</label>
              <input type="date" className="form-input" value={form.offer_date} onChange={e => set('offer_date', e.target.value)} />
            </div>
            <div>
              <label className="form-label">Joining date</label>
              <input type="date" className="form-input" value={form.joining_date} onChange={e => set('joining_date', e.target.value)} />
            </div>
          </div>

          <div>
            <label className="form-label">Offer letter PDF <span className="text-rose-400">*</span></label>
            {file ? (
              <div className="flex items-center gap-2 p-3 bg-primary-soft rounded-xl">
                <FileText size={15} className="text-primary shrink-0" />
                <span className="text-sm text-primary flex-1 truncate">{file.name}</span>
                <button type="button" onClick={() => setFile(null)} className="text-primary/60 hover:text-primary" aria-label="Remove file">
                  <X size={14} />
                </button>
              </div>
            ) : (
              <label className="flex items-center gap-2 p-3 border-2 border-dashed border-slate-200 rounded-xl cursor-pointer hover:border-primary/40 transition-colors group">
                <Upload size={15} className="text-slate-400 group-hover:text-primary transition-colors" />
                <span className="text-sm text-slate-400 group-hover:text-primary transition-colors">Click to upload PDF (max 5 MB)</span>
                <input
                  type="file"
                  className="hidden"
                  accept=".pdf,application/pdf"
                  onChange={e => {
                    const f = e.target.files?.[0]
                    if (!f) return
                    if (!isPdfFile(f)) {
                      toast.error('Offer letter must be a PDF file up to 5 MB')
                      e.target.value = ''
                      return
                    }
                    setFile(f)
                  }}
                />
              </label>
            )}
          </div>

          <div>
            <label className="form-label">Notes <span className="font-normal text-slate-400">(optional)</span></label>
            <textarea className="form-input resize-none" rows={2} maxLength={1000}
              placeholder="Anything the placement cell should know…"
              value={form.notes} onChange={e => set('notes', e.target.value)} />
          </div>

          <div className="flex gap-3 pt-1">
            <button type="button" onClick={onClose} className="btn-ghost flex-1">Cancel</button>
            <button type="submit" disabled={saving} className="btn-primary flex-1">
              {saving ? 'Submitting…' : 'Submit offer'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default function StudentPlacements() {
  const [offers, setOffers] = useState([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [filter, setFilter] = useState('')
  const [previewOffer, setPreviewOffer] = useState(null)
  const [withdrawing, setWithdrawing] = useState(null)
  const [downloading, setDownloading] = useState(null)

  async function loadOffers() {
    setLoading(true)
    try {
      const { data } = await api.get('/placement/mine')
      setOffers(data.offers || [])
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to load your offers')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { loadOffers() }, [])

  async function withdrawOffer(offer) {
    const ok = window.confirm(`Withdraw your ${offer.category.toLowerCase()} offer from ${offer.company}?`)
    if (!ok) return
    setWithdrawing(offer.id)
    try {
      const { data } = await api.patch(`/placement/${offer.id}/withdraw`)
      setOffers(prev => prev.map(o => o.id === offer.id ? data.offer : o))
      toast.success('Offer withdrawn')
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to withdraw offer')
    } finally {
      setWithdrawing(null)
    }
  }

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
        `Offer-${offer.company.replace(/\s+/g, '-')}.pdf`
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

  const activeOffers = offers.filter(o => o.status !== 'withdrawn')
  const stats = {
    total: activeOffers.length,
    verified: activeOffers.filter(o => o.status === 'approved').length,
    pending: activeOffers.filter(o => o.status === 'pending').length,
    rejected: activeOffers.filter(o => o.status === 'rejected').length,
  }
  const visibleOffers = filter ? offers.filter(o => o.status === filter) : offers

  return (
    <Layout navItems={NAV} title="Placements & Internships">
      <div className="space-y-5">
        <div className="card p-5 bg-gradient-to-r from-emerald-600 to-teal-500 text-white flex flex-col sm:flex-row sm:items-center gap-4 justify-between">
          <div>
            <p className="text-emerald-100 text-sm mb-1">Placement & Internship Cell</p>
            <h2 className="font-display text-2xl font-semibold">Your offers, all in one place</h2>
            <p className="text-emerald-50/90 text-sm mt-1 max-w-2xl">
              Submit your placement or internship offer letter directly to the placement cell. Faculty LOR approval is not required.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowForm(true)}
            className="inline-flex items-center justify-center gap-2 bg-white text-emerald-700 text-sm font-semibold px-4 py-2.5 rounded-xl hover:bg-emerald-50 transition-colors shrink-0"
          >
            <Plus size={15} /> Submit offer
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: 'Total Offers', value: stats.total, icon: Briefcase, color: 'text-primary bg-primary-soft' },
            { label: 'Verified', value: stats.verified, icon: CheckCircle, color: 'text-emerald-600 bg-emerald-50' },
            { label: 'Pending verification', value: stats.pending, icon: Clock, color: 'text-amber-600 bg-amber-50' },
            { label: 'Needs attention', value: stats.rejected, icon: XCircle, color: 'text-red-500 bg-red-50' },
          ].map(card => (
            <div key={card.label} className="card p-4">
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center mb-3 ${card.color}`}>
                <card.icon size={17} />
              </div>
              <p className="text-2xl font-display font-semibold text-gray-900">{card.value}</p>
              <p className="text-xs text-gray-500 mt-0.5">{card.label}</p>
            </div>
          ))}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <FileText size={14} className="text-gray-400" />
          {[
            { val: '', label: 'All' },
            { val: 'pending', label: 'Pending' },
            { val: 'approved', label: 'Verified' },
            { val: 'rejected', label: 'Needs attention' },
            { val: 'withdrawn', label: 'Withdrawn' },
          ].map(s => (
            <button
              key={s.val}
              type="button"
              onClick={() => setFilter(s.val)}
              className={`text-xs px-3 py-1.5 rounded-full border font-medium transition-all
                ${filter === s.val ? 'bg-primary text-white border-primary' : 'border-gray-200 text-gray-600 hover:border-primary/50'}`}
            >
              {s.label}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="space-y-3">
            {[...Array(3)].map((_, i) => <div key={i} className="card p-4 h-28 animate-pulse bg-gray-50" />)}
          </div>
        ) : visibleOffers.length === 0 ? (
          <div className="card p-10 text-center">
            <Briefcase size={32} className="text-gray-200 mx-auto mb-2" />
            <p className="text-gray-500 text-sm font-medium">No {filter ? `${filter} ` : ''}offers yet</p>
            <p className="text-xs text-gray-400 mt-1">Submit your placement or internship offer letter to get started.</p>
            <button type="button" onClick={() => setShowForm(true)} className="btn-primary text-sm mt-4 inline-flex items-center gap-1.5">
              <Plus size={14} /> Submit offer
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {visibleOffers.map(offer => {
              const status = OFFER_STATUS[offer.status] || OFFER_STATUS.pending
              return (
                <div key={offer.id} className="card p-4">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 mb-1.5">
                        <span className="badge bg-primary-soft text-primary">{offer.category}</span>
                        <span className={status.className}>{status.label}</span>
                        <span className="text-xs text-gray-400">{formatDate(offer.created_at)}</span>
                      </div>
                      <h3 className="font-display font-semibold text-gray-900 text-base">{offer.company}</h3>
                      <p className="text-sm text-gray-600 mt-0.5">{offer.role}</p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setPreviewOffer(offer)}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-xl border border-primary/25 text-primary bg-primary-soft/60 hover:bg-primary-soft transition-colors"
                      >
                        <Eye size={13} /> View PDF
                      </button>
                      <button
                        type="button"
                        onClick={() => downloadOffer(offer)}
                        disabled={downloading === offer.id}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-xl border border-slate-200 text-slate-600 bg-white hover:bg-slate-50 transition-colors disabled:opacity-60"
                      >
                        {downloading === offer.id ? <Loader2 size={13} className="animate-spin" /> : <Download size={13} />}
                        {downloading === offer.id ? 'Downloading…' : 'Download'}
                      </button>
                      {offer.status === 'pending' && (
                        <button
                          type="button"
                          onClick={() => withdrawOffer(offer)}
                          disabled={withdrawing === offer.id}
                          className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-2 rounded-xl border border-red-200 text-red-600 hover:bg-red-50 transition-colors disabled:opacity-50"
                        >
                          <Ban size={13} /> {withdrawing === offer.id ? 'Withdrawing…' : 'Withdraw'}
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mt-4">
                    {[
                      { icon: Wallet, label: offer.category === 'Placement' ? 'Package' : 'Stipend', value: formatCompensation(offer) },
                      { icon: MapPin, label: 'Location', value: offer.location || '—' },
                      { icon: CalendarDays, label: 'Offer date', value: formatDate(offer.offer_date) },
                      { icon: CalendarDays, label: 'Joining date', value: formatDate(offer.joining_date) },
                    ].map(item => (
                      <div key={item.label} className="bg-slate-50 rounded-xl px-3 py-2">
                        <p className="text-[10px] uppercase tracking-wide text-gray-400 flex items-center gap-1">
                          <item.icon size={10} /> {item.label}
                        </p>
                        <p className="text-xs font-medium text-gray-800 mt-0.5 break-words">{item.value}</p>
                      </div>
                    ))}
                  </div>

                  {offer.notes && (
                    <p className="text-xs text-gray-500 mt-3 bg-slate-50 rounded-xl px-3 py-2 whitespace-pre-wrap">{offer.notes}</p>
                  )}
                  {offer.remarks && (
                    <p className={`text-xs mt-2 rounded-xl px-3 py-2 whitespace-pre-wrap border ${offer.status === 'rejected' ? 'bg-red-50/60 border-red-100 text-red-700' : 'bg-emerald-50/60 border-emerald-100 text-emerald-800'}`}>
                      Placement Cell remark: {offer.remarks}
                    </p>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>

      {showForm && (
        <OfferFormModal
          onClose={() => setShowForm(false)}
          onSubmitted={() => loadOffers()}
        />
      )}

      {previewOffer && (
        <OfferLetterModal
          offer={previewOffer}
          onClose={() => setPreviewOffer(null)}
        />
      )}
    </Layout>
  )
}

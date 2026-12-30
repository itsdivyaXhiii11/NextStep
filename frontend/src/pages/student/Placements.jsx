import { useEffect, useState } from 'react'
import {
  LayoutDashboard, PlusCircle, List, User, Briefcase, MapPin,
  Upload, X, Loader2, Eye, Download, Ban, FileText, Plus, Search,
} from 'lucide-react'
import Layout from '../../components/Layout'
import OfferLetterModal, {
  OFFER_STATUS, formatCompensation, formatDate,
} from '../../components/OfferLetterModal'
import api from '../../utils/api'
import toast from 'react-hot-toast'

const NAV = [
  { to: '/student',            label: 'Dashboard',               icon: LayoutDashboard },
  { to: '/student/new',        label: 'New Request',             icon: PlusCircle },
  { to: '/student/requests',   label: 'My Requests',             icon: List },
  { to: '/student/placements', label: 'Placements & Internships', icon: Briefcase },
  { to: '/student/profile',    label: 'Profile',                 icon: User },
]

const MAX_FILE_SIZE = 5 * 1024 * 1024

const STAT_CARDS = [
  { filter: '',             label: 'Total Offers',        tone: 'text-light-on-surface',      labelTone: 'text-light-on-surface-variant', activeBorder: 'border-light-primary' },
  { filter: 'approved',     label: 'Verified',            tone: 'text-status-approved',        labelTone: 'text-status-approved',          activeBorder: 'border-status-approved' },
  { filter: 'pending',      label: 'Pending verification', tone: 'text-status-pending',         labelTone: 'text-status-pending',           activeBorder: 'border-status-pending' },
  { filter: 'rejected',     label: 'Needs attention',     tone: 'text-status-rejected',        labelTone: 'text-status-rejected',          activeBorder: 'border-status-rejected' },
]

function isPdfFile(file) {
  const ext = (file.name.split('.').pop() || '').toLowerCase()
  return ext === 'pdf' && file.size <= MAX_FILE_SIZE
}

function filenameFromDisposition(disposition, fallback) {
  const match = /filename="([^"]+)"/i.exec(disposition || '')
  return match?.[1] || fallback
}

function statusNote(offer) {
  if (offer.status === 'approved') {
    return offer.remarks
      ? `Placement Cell: ${offer.remarks}`
      : 'Placement Cell: Verified against submitted offer letter.'
  }
  if (offer.status === 'rejected') {
    return offer.remarks ? `Placement Cell: ${offer.remarks}` : 'Placement Cell: Needs attention.'
  }
  if (offer.status === 'withdrawn') return 'Withdrawn from consideration.'
  return offer.remarks ? `Placement Cell: ${offer.remarks}` : 'Queued for Placement Cell review.'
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-light-scrim/40 backdrop-blur-sm p-3 sm:p-5">
      <div className="w-full max-w-lg max-h-[92vh] overflow-y-auto bg-light-surface-container-lowest border border-light-outline-variant rounded-md shadow-2xl">
        <div className="flex items-start justify-between gap-4 px-gutter-lg py-gutter-md border-b border-light-outline-variant sticky top-0 bg-light-surface-container-lowest z-10">
          <div>
            <h3 className="font-headline text-headline-md text-light-on-surface">Submit an offer</h3>
            <p className="font-body text-body-md text-light-on-surface-variant mt-0.5">
              Placement &amp; Internship Cell · no faculty approval needed
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center justify-center w-8 h-8 rounded-sm text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface transition-colors"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-gutter-lg flex flex-col gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <label className="form-label">Offer type <span className="text-status-rejected">*</span></label>
            <div className="grid grid-cols-2 gap-gutter-xs p-gutter-xs rounded-sm bg-light-surface-container-low border border-light-outline-variant">
              {['Placement', 'Internship'].map(cat => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => set('category', cat)}
                  className={`flex items-center justify-center gap-2 px-gutter-md py-gutter-sm rounded-sm border font-label text-label-lg transition-colors duration-state-change ${
                    form.category === cat
                      ? 'bg-light-surface-container-lowest text-role-student border-light-outline-variant shadow-sm'
                      : 'border-transparent text-light-on-surface-variant hover:text-light-on-surface'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-gutter-xs">
            <label className="form-label" htmlFor="offer-company">Company name <span className="text-status-rejected">*</span></label>
            <input
              id="offer-company"
              className="form-input"
              placeholder="e.g. Infosys"
              value={form.company}
              onChange={e => set('company', e.target.value)}
              required
              maxLength={200}
            />
          </div>

          <div className="flex flex-col gap-gutter-xs">
            <label className="form-label" htmlFor="offer-role">Role / Position <span className="text-status-rejected">*</span></label>
            <input
              id="offer-role"
              className="form-input"
              placeholder="e.g. Software Engineer / Data Analyst Intern"
              value={form.role}
              onChange={e => set('role', e.target.value)}
              required
              maxLength={200}
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div className="flex flex-col gap-gutter-xs">
              <label className="form-label" htmlFor="offer-location">Location</label>
              <input
                id="offer-location"
                className="form-input"
                placeholder="e.g. Bengaluru"
                value={form.location}
                onChange={e => set('location', e.target.value)}
                maxLength={200}
              />
            </div>
            {form.category === 'Placement' ? (
              <div className="flex flex-col gap-gutter-xs">
                <label className="form-label" htmlFor="offer-package">Annual package (LPA)</label>
                <input
                  id="offer-package"
                  type="number"
                  step="0.01"
                  min="0"
                  max="999.99"
                  className="form-input font-mono text-mono-md"
                  placeholder="e.g. 6.5"
                  value={form.package_lpa}
                  onChange={e => set('package_lpa', e.target.value)}
                />
              </div>
            ) : (
              <div className="flex flex-col gap-gutter-xs">
                <label className="form-label" htmlFor="offer-stipend">Monthly stipend (INR)</label>
                <input
                  id="offer-stipend"
                  type="number"
                  step="1"
                  min="0"
                  className="form-input font-mono text-mono-md"
                  placeholder="e.g. 15000"
                  value={form.stipend}
                  onChange={e => set('stipend', e.target.value)}
                />
              </div>
            )}
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div className="flex flex-col gap-gutter-xs">
              <label className="form-label" htmlFor="offer-date">Offer date</label>
              <input
                id="offer-date"
                type="date"
                className="form-input font-mono text-mono-md"
                value={form.offer_date}
                onChange={e => set('offer_date', e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-gutter-xs">
              <label className="form-label" htmlFor="offer-joining">Joining date</label>
              <input
                id="offer-joining"
                type="date"
                className="form-input font-mono text-mono-md"
                value={form.joining_date}
                onChange={e => set('joining_date', e.target.value)}
              />
            </div>
          </div>

          <div className="flex flex-col gap-gutter-xs">
            <label className="form-label">Offer letter PDF <span className="text-status-rejected">*</span></label>
            {file ? (
              <div className="flex items-center gap-2 p-3 bg-light-surface-container-low border border-light-outline-variant rounded-sm">
                <FileText size={16} className="text-light-primary shrink-0" />
                <span className="font-body text-body-md text-light-on-surface flex-1 truncate">{file.name}</span>
                <button type="button" onClick={() => setFile(null)} className="text-light-on-surface-variant hover:text-light-on-surface" aria-label="Remove file">
                  <X size={15} />
                </button>
              </div>
            ) : (
              <label className="flex items-center gap-2 p-gutter-md min-h-[64px] border border-dashed border-light-outline-variant bg-light-surface-container-low/50 rounded-sm cursor-pointer hover:border-light-primary transition-colors group">
                <Upload size={18} className="text-light-on-surface-variant group-hover:text-light-primary transition-colors shrink-0" />
                <span className="font-body text-body-md text-light-on-surface-variant group-hover:text-light-primary transition-colors">
                  Click to upload PDF (max 5 MB)
                </span>
                <input
                  type="file"
                  className="sr-only"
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

          <div className="flex flex-col gap-gutter-xs">
            <label className="form-label" htmlFor="offer-notes">
              Notes <span className="font-body text-body-md text-light-on-surface-variant">(optional)</span>
            </label>
            <textarea
              id="offer-notes"
              className="form-input resize-none"
              rows={2}
              maxLength={1000}
              placeholder="Anything the placement cell should know…"
              value={form.notes}
              onChange={e => set('notes', e.target.value)}
            />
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
  const [search, setSearch] = useState('')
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
  const withdrawnCount = offers.filter(o => o.status === 'withdrawn').length
  const stats = {
    all: activeOffers.length,
    approved: activeOffers.filter(o => o.status === 'approved').length,
    pending: activeOffers.filter(o => o.status === 'pending').length,
    rejected: activeOffers.filter(o => o.status === 'rejected').length,
  }
  const query = search.trim().toLowerCase()
  const visibleOffers = (filter === 'withdrawn' ? offers.filter(o => o.status === 'withdrawn') : activeOffers)
    .filter(o => !filter || filter === 'withdrawn' || o.status === filter)
    .filter(o => {
      if (!query) return true
      return [o.company, o.role, o.location].some(value => String(value || '').toLowerCase().includes(query))
    })

  return (
    <Layout navItems={NAV} title="Placements & Internships">
      <div className="flex flex-col gap-gutter-lg">

        {/* Page hero */}
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col md:flex-row md:items-center justify-between gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs min-w-0">
            <h2 className="font-headline text-headline-md text-light-on-surface">Your offers, all in one place</h2>
            <p className="font-body text-body-md text-light-on-surface-variant max-w-2xl">
              Submit your placement or internship offer letter directly to the Placement Cell. Faculty LOR approval is not required.
            </p>
          </div>
          <button type="button" onClick={() => setShowForm(true)} className="btn-primary shrink-0">
            <Plus size={18} /> Submit Offer
          </button>
        </section>

        {/* Filterable stats */}
        <section aria-label="Offer summary">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-gutter-md items-stretch">
            {STAT_CARDS.map(card => {
              const active = filter === card.filter
              return (
                <button
                  key={card.label}
                  type="button"
                  onClick={() => setFilter(card.filter)}
                  aria-pressed={active}
                  className={`h-full text-left bg-light-surface-container-lowest rounded p-gutter-md flex flex-col justify-between gap-gutter-xs border transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary ${
                    active ? card.activeBorder : 'border-light-outline-variant hover:border-light-outline'
                  }`}
                >
                  <span className={`font-label text-label-sm ${card.labelTone}`}>{card.label}</span>
                  <span className={`font-headline text-headline-lg tabular-nums ${card.tone}`}>{stats[card.filter || 'all']}</span>
                </button>
              )
            })}
          </div>
        </section>

        {/* Subheading, withdrawn filter + search */}
        <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <h3 className="font-title text-title-md text-light-on-surface">Submitted Offers</h3>
            {withdrawnCount > 0 && (
              <button
                type="button"
                onClick={() => setFilter(filter === 'withdrawn' ? '' : 'withdrawn')}
                aria-pressed={filter === 'withdrawn'}
                className={`px-2.5 py-0.5 rounded-full border font-label text-label-sm tabular-nums transition-colors duration-state-change ${
                  filter === 'withdrawn'
                    ? 'bg-light-secondary text-light-on-secondary border-light-secondary'
                    : 'bg-light-surface-container-lowest text-light-on-surface-variant border-light-outline-variant hover:text-light-on-surface'
                }`}
              >
                Withdrawn ({withdrawnCount})
              </button>
            )}
          </div>

          <div className="relative w-full sm:w-64">
            <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-light-on-surface-variant pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search company or role"
              aria-label="Search offers"
              className="form-input !pl-9"
            />
          </div>
        </section>

        {/* Offer cards */}
        {loading ? (
          <div className="flex flex-col gap-gutter-md">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="h-[144px] rounded border border-light-outline-variant bg-light-surface-container-low animate-pulse" />
            ))}
          </div>
        ) : visibleOffers.length === 0 ? (
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded px-gutter-lg py-12 text-center">
            <Briefcase size={30} className="text-light-outline-variant mx-auto mb-3" />
            <p className="font-title text-title-md text-light-on-surface">
              {query || filter ? 'No offers match this view' : 'No offers yet'}
            </p>
            <p className="font-body text-body-md text-light-on-surface-variant mt-1">
              {query || filter
                ? 'Try clearing the search or choosing a different status.'
                : 'Submit your placement or internship offer letter to get started.'}
            </p>
            <button type="button" onClick={() => setShowForm(true)} className="btn-primary mt-5">
              <Plus size={16} /> Submit Offer
            </button>
          </div>
        ) : (
          <section className="flex flex-col gap-gutter-md" aria-label="Submitted offers">
            {visibleOffers.map(offer => {
              const status = OFFER_STATUS[offer.status] || OFFER_STATUS.pending
              const statusTone = offer.status === 'approved'
                ? 'text-status-approved'
                : offer.status === 'rejected' ? 'text-status-rejected' : 'text-light-on-surface-variant'
              return (
                <article
                  key={offer.id}
                  className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-gutter-md">
                    <div className="flex flex-col gap-gutter-xs min-w-0">
                      <div className="flex flex-wrap items-center gap-gutter-sm">
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-label text-label-sm ${
                          offer.category === 'Internship'
                            ? 'bg-role-student-container text-role-student'
                            : 'bg-light-surface-container-low text-light-primary'
                        }`}>
                          {offer.category}
                        </span>
                        <span className={status.className}>{status.label}</span>
                      </div>
                      <h3 className="font-title text-title-lg text-light-on-surface">
                        {offer.company}{offer.role ? ` — ${offer.role}` : ''}
                      </h3>
                      <p className="font-mono text-mono-md text-light-on-surface-variant">
                        {[offer.location, formatCompensation(offer)].filter(value => value && value !== '—').join(' · ') || '—'}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-gutter-sm shrink-0">
                      <button
                        type="button"
                        onClick={() => setPreviewOffer(offer)}
                        className="inline-flex items-center gap-1.5 px-gutter-md py-gutter-xs min-h-[36px] rounded-sm bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant font-label text-label-lg hover:bg-light-surface-container-low transition-colors duration-state-change"
                      >
                        <Eye size={16} /> View PDF
                      </button>
                      <button
                        type="button"
                        onClick={() => downloadOffer(offer)}
                        disabled={downloading === offer.id}
                        className="inline-flex items-center gap-1.5 px-gutter-md py-gutter-xs min-h-[36px] rounded-sm bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container transition-colors duration-state-change disabled:opacity-60"
                      >
                        {downloading === offer.id
                          ? <Loader2 size={16} className="animate-spin" />
                          : <Download size={16} />}
                        {downloading === offer.id ? 'Downloading…' : 'Download'}
                      </button>
                      {offer.status === 'pending' && (
                        <button
                          type="button"
                          onClick={() => withdrawOffer(offer)}
                          disabled={withdrawing === offer.id}
                          className="inline-flex items-center gap-1.5 px-gutter-md py-gutter-xs min-h-[36px] rounded-sm bg-light-surface-container-lowest text-status-rejected border border-light-outline-variant font-label text-label-lg hover:bg-status-rejected-container transition-colors duration-state-change disabled:opacity-50"
                        >
                          {withdrawing === offer.id
                            ? <Loader2 size={15} className="animate-spin" />
                            : <Ban size={15} />}
                          {withdrawing === offer.id ? 'Withdrawing…' : 'Withdraw'}
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="border-t border-light-outline-variant pt-gutter-sm flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm">
                    <div className="flex flex-wrap items-center gap-x-gutter-md gap-y-gutter-xs font-mono text-mono-md text-light-on-surface-variant">
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin size={14} /> Offer date: {formatDate(offer.offer_date)}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Briefcase size={14} /> Joining date: {formatDate(offer.joining_date)}
                      </span>
                    </div>
                    <span className={`font-body text-body-md sm:text-right ${statusTone}`}>
                      {statusNote(offer)}
                    </span>
                  </div>

                  {offer.notes && (
                    <p className="rounded-sm bg-light-surface-container-low border border-light-outline-variant px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface-variant whitespace-pre-wrap">
                      <span className="font-label text-label-sm text-light-on-surface">Your notes: </span>
                      {offer.notes}
                    </p>
                  )}
                </article>
              )
            })}
          </section>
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

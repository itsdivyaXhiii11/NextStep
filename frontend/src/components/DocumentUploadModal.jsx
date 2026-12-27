import { useState } from 'react'
import { X, Upload, Loader2, FileText, AlertCircle } from 'lucide-react'
import api from '../utils/api'
import toast from 'react-hot-toast'

const MAX_FILE_SIZE = 5 * 1024 * 1024
const ADMISSION_TYPES = ['College ID Card', 'Admission Letter', 'Fee Receipt', 'Other Document']
const EXT_BY_KIND = {
  hard_copy: ['pdf'],
  admission_doc: ['pdf'],
}

function fileExt(name) {
  return (String(name || '').split('.').pop() || '').toLowerCase()
}

export default function DocumentUploadModal({ request, initialKind = 'hard_copy', onBehalf = false, onClose, onUploaded }) {
  const [kind, setKind] = useState(initialKind)
  const [documentType, setDocumentType] = useState('College ID Card')
  const [collegeName, setCollegeName] = useState(request?.institution_name || '')
  const [note, setNote] = useState('')
  const [file, setFile] = useState(null)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  function pickKind(nextKind) {
    setKind(nextKind)
    setFile(null)
    setError('')
  }

  function pickFile(f) {
    if (!f) return
    setError('')
    const allowed = EXT_BY_KIND[kind]
    if (!allowed.includes(fileExt(f.name))) {
      setError(kind === 'hard_copy'
        ? 'The stamped LOR hard copy must be a PDF file.'
        : 'The admission document must be a PDF file.')
      return
    }
    if (f.size > MAX_FILE_SIZE) {
      setError('File is too large. Maximum size is 5 MB.')
      return
    }
    setFile(f)
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    if (!file) {
      setError(kind === 'hard_copy'
        ? 'Please upload the stamped LOR hard copy PDF.'
        : 'Please upload the admission document.')
      return
    }
    if (kind === 'admission_doc' && !collegeName.trim()) {
      setError('Please enter the name of the college or university joined.')
      return
    }

    setSaving(true)
    try {
      const fd = new FormData()
      fd.append('kind', kind)
      fd.append('document', file)
      if (kind === 'admission_doc') {
        fd.append('document_type', documentType)
        fd.append('college_name', collegeName.trim())
        fd.append('note', note.trim())
      }
      const url = onBehalf
        ? `/lor/${request.id}/documents/on-behalf`
        : `/lor/${request.id}/documents`
      const { data } = await api.post(url, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      toast.success(data.message || 'Document submitted')
      onUploaded?.(data)
      onClose()
    } catch (err) {
      setError(err.response?.data?.error || 'Could not upload the document. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  const student = request?.student
  const title = onBehalf ? 'Upload document on behalf of student' : 'Submit post-approval document'
  const subtitle = kind === 'hard_copy'
    ? 'Stamped LOR hard copy (PDF, up to 5 MB)'
    : 'College ID card or admission document (PDF, up to 5 MB)'

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/50 backdrop-blur-sm p-3 sm:p-5"
      onClick={() => { if (!saving) onClose() }}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className="w-full max-w-lg max-h-[92vh] overflow-y-auto bg-white rounded-3xl shadow-2xl"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-slate-100 sticky top-0 bg-white z-10">
          <div className="min-w-0">
            <h3 className="font-display text-lg font-semibold text-slate-900">{title}</h3>
            <p className="text-xs text-slate-500 mt-0.5 truncate">
              {student?.name ? `${student.name}${student.usn ? ` (${student.usn})` : ''} · ` : ''}
              {request?.institution_name || request?.purpose}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="p-2 rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-40"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && (
            <div className="flex items-start gap-2 rounded-2xl border border-rose-100 bg-rose-50/70 px-3.5 py-3 text-xs text-rose-700" role="alert">
              <AlertCircle size={14} className="mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="form-label">Document type</label>
            <div className="grid grid-cols-2 gap-2.5">
              {[
                { value: 'hard_copy', label: 'Stamped LOR copy' },
                { value: 'admission_doc', label: 'Admission proof' },
              ].map(opt => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => pickKind(opt.value)}
                  className={`py-2.5 rounded-2xl border text-sm font-semibold transition-all ${
                    kind === opt.value
                      ? 'bg-primary text-white border-primary shadow-glow'
                      : 'bg-white border-slate-200 text-slate-600 hover:border-primary/40 hover:text-primary'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {kind === 'admission_doc' && (
            <>
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="form-label" htmlFor="doc-type">Document</label>
                  <select
                    id="doc-type"
                    className="form-select text-sm"
                    value={documentType}
                    onChange={e => setDocumentType(e.target.value)}
                  >
                    {ADMISSION_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
                <div>
                  <label className="form-label" htmlFor="doc-college">College / University joined <span className="text-rose-400">*</span></label>
                  <input
                    id="doc-college"
                    className="form-input text-sm"
                    value={collegeName}
                    onChange={e => setCollegeName(e.target.value)}
                    placeholder="e.g. University of Toronto"
                    maxLength={200}
                  />
                </div>
              </div>
              <div>
                <label className="form-label" htmlFor="doc-note">Note <span className="font-normal text-slate-400">(optional)</span></label>
                <input
                  id="doc-note"
                  className="form-input text-sm"
                  value={note}
                  onChange={e => setNote(e.target.value)}
                  placeholder="Anything the placement cell or faculty should know"
                  maxLength={500}
                />
              </div>
            </>
          )}

          <div>
            <label className="form-label">
              {kind === 'hard_copy' ? 'Stamped LOR PDF' : 'Admission document'} <span className="text-rose-400">*</span>
            </label>
            <p className="text-[11px] text-slate-400 mb-2">{subtitle}</p>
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
                <span className="text-sm text-slate-400 group-hover:text-primary transition-colors">
                  {kind === 'hard_copy' ? 'Click to upload stamped LOR PDF' : 'Click to upload admission document PDF'}
                </span>
                <input
                  type="file"
                  className="hidden"
                  accept=".pdf,application/pdf"
                  onChange={e => { pickFile(e.target.files?.[0]); e.target.value = '' }}
                />
              </label>
            )}
          </div>

          {!onBehalf && (
            <p className="text-[11px] text-slate-400 leading-relaxed">
              By submitting, your faculty member and the placement coordinator will be notified and the document will be saved to your LOR record.
            </p>
          )}

          <div className="flex gap-3 pt-1">
            <button type="button" onClick={onClose} disabled={saving} className="btn-ghost flex-1 disabled:opacity-50">Cancel</button>
            <button type="submit" disabled={saving} className="btn-primary flex-1 disabled:opacity-50">
              {saving ? <><Loader2 size={15} className="animate-spin" /> Uploading…</> : 'Submit document'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

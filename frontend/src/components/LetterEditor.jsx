import { useEffect, useState } from 'react'
import { RotateCcw, Eye, EyeOff, CheckCircle, XCircle, FileText } from 'lucide-react'
import api from '../utils/api'
import toast from 'react-hot-toast'

export default function LetterEditor({ request, onDone }) {
  const [templates, setTemplates] = useState([])
  const [templateId, setTemplateId] = useState('')
  const [letter, setLetter] = useState('')
  const [remarks, setRemarks] = useState('')
  const [preview, setPreview] = useState(false)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(null)

  async function loadDraft(template, reset = false) {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      if (reset && template) params.set('template', template)
      const qs = params.toString()
      const { data } = await api.get(`/lor/${request.id}/draft${qs ? `?${qs}` : ''}`)
      setTemplates(data.templates || [])
      setTemplateId(data.template || '')
      setLetter(data.letter || '')
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to load letter draft')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    setPreview(false)
    setRemarks('')
    loadDraft()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [request.id])

  async function changeTemplate(id) {
    setTemplateId(id)
    await loadDraft(id, true)
  }

  async function resetToTemplate() {
    await loadDraft(templateId, true)
  }

  async function decide(decision) {
    if (decision === 'approved' && !letter.trim()) {
      return toast.error('Letter text cannot be empty')
    }
    if (decision === 'rejected' && !remarks.trim()) {
      return toast.error('Please add remarks explaining the rejection')
    }

    setSubmitting(decision)
    try {
      const { data } = await api.patch(`/lor/${request.id}/decision`, {
        decision,
        remarks,
        letter_body: letter,
        letter_template: templateId,
      })
      toast.success(decision === 'approved' ? 'LOR approved and PDF generated' : 'Request rejected')
      onDone(data.lor, decision)
    } catch (err) {
      toast.error(err.response?.data?.error || `Failed to ${decision === 'approved' ? 'approve' : 'reject'} request`)
    } finally {
      setSubmitting(null)
    }
  }

  const busy = !!submitting || loading

  return (
    <div className="border-t border-gray-100 px-4 pb-4 pt-4 space-y-3 bg-gray-50/50">
      <div className="flex items-center gap-2 text-sm font-medium text-gray-900">
        <FileText size={15} className="text-primary" />
        Review & write letter
      </div>

      {loading && !letter ? (
        <div className="space-y-2">
          <div className="h-9 rounded-xl bg-white animate-pulse" />
          <div className="h-56 rounded-xl bg-white animate-pulse" />
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex-1 min-w-[200px]">
              <label className="text-xs text-gray-500 block mb-1">Template</label>
              <select
                className="form-select text-sm py-2 bg-white"
                value={templateId}
                disabled={busy}
                onChange={e => changeTemplate(e.target.value)}>
                {templates.map(t => (
                  <option key={t.id} value={t.id}>{t.name} — {t.description}</option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={resetToTemplate}
              disabled={busy}
              className="mt-5 flex items-center gap-1.5 text-xs font-medium px-3 py-2 rounded-xl border border-gray-200 text-gray-600 bg-white hover:bg-gray-50 disabled:opacity-50">
              <RotateCcw size={13} /> Reset to template
            </button>
            <button
              type="button"
              onClick={() => setPreview(p => !p)}
              disabled={busy}
              className="mt-5 flex items-center gap-1.5 text-xs font-medium px-3 py-2 rounded-xl border border-gray-200 text-gray-600 bg-white hover:bg-gray-50 disabled:opacity-50">
              {preview ? <EyeOff size={13} /> : <Eye size={13} />}
              {preview ? 'Edit letter' : 'Preview'}
            </button>
          </div>

          {preview ? (
            <div className="bg-white border border-gray-200 rounded-xl p-5 max-h-96 overflow-y-auto shadow-sm">
              <p className="text-xs text-gray-400 mb-3">Preview — the final PDF uses the official GSSS college letterhead with the title "To Whom It May Concern", followed by this letter body and your signature block.</p>
              <pre className="whitespace-pre-wrap font-serif text-sm text-gray-800 leading-relaxed">{letter}</pre>
            </div>
          ) : (
            <div>
              <label className="text-xs text-gray-500 block mb-1">Letter body (editable — this text goes into the official college-template PDF)</label>
              <textarea
                className="form-input text-sm resize-y leading-relaxed font-serif min-h-[240px] bg-white"
                rows={14}
                value={letter}
                disabled={busy}
                onChange={e => setLetter(e.target.value)}
              />
            </div>
          )}

          <div>
            <label className="text-xs text-gray-500 block mb-1">
              Remarks {submitting === 'rejected' ? <span className="text-red-400">(required to reject)</span> : <span className="text-gray-400">(optional)</span>}
            </label>
            <textarea
              className="form-input text-sm resize-none bg-white"
              rows={2}
              placeholder="Add remarks for the student…"
              value={remarks}
              disabled={busy}
              onChange={e => setRemarks(e.target.value)}
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => decide('rejected')}
              disabled={busy}
              className="btn-danger flex-1 min-w-[130px] flex items-center justify-center gap-1.5 py-2 text-sm">
              <XCircle size={14} />
              {submitting === 'rejected' ? 'Rejecting…' : 'Reject'}
            </button>
            <button
              type="button"
              onClick={() => decide('approved')}
              disabled={busy}
              className="bg-emerald-500 hover:bg-emerald-600 text-white flex-1 min-w-[170px] flex items-center justify-center gap-1.5 py-2 rounded-xl text-sm font-medium transition-colors disabled:opacity-50">
              <CheckCircle size={14} />
              {submitting === 'approved' ? 'Generating PDF…' : 'Approve & Generate LOR'}
            </button>
          </div>
        </>
      )}
    </div>
  )
}

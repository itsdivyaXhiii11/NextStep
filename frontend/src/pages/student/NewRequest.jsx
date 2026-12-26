import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { LayoutDashboard, PlusCircle, List, User, Briefcase, Upload, X, ArrowRight, Loader2, Info } from 'lucide-react'
import Layout from '../../components/Layout'
import FacultyPicker from '../../components/FacultyPicker'
import { useAuth } from '../../context/AuthContext'
import api from '../../utils/api'
import toast from 'react-hot-toast'

const NAV = [
  { to: '/student',            label: 'Dashboard',              icon: LayoutDashboard },
  { to: '/student/new',        label: 'New Request',            icon: PlusCircle },
  { to: '/student/requests',   label: 'My Requests',            icon: List },
  { to: '/student/placements', label: 'Placements & Internships', icon: Briefcase },
  { to: '/student/profile',    label: 'Profile',                icon: User },
]

const ALLOWED_EXTS = ['pdf', 'doc', 'docx']
const MAX_FILE_SIZE = 5 * 1024 * 1024

function validateFile(file) {
  const ext = (file.name.split('.').pop() || '').toLowerCase()
  if (!ALLOWED_EXTS.includes(ext)) return 'Only PDF, DOC or DOCX files are allowed'
  if (file.size > MAX_FILE_SIZE) return 'File is too large. Maximum size is 5 MB'
  return null
}

// Defined at module level so its identity is stable and the file input
// is never remounted when the parent form re-renders on keystrokes.
function FileInput({ label, file, setFile, accept = '.pdf,.doc,.docx' }) {
  return (
    <div>
      <label className="form-label">{label} <span className="text-gray-400 font-normal">(optional · PDF/DOC/DOCX · max 5 MB)</span></label>
      {file ? (
        <div className="flex items-center gap-2 p-3 bg-primary-soft rounded-xl">
          <Upload size={14} className="text-primary" />
          <span className="text-sm text-primary flex-1 truncate">{file.name}</span>
          <button type="button" onClick={() => setFile(null)} className="text-primary/60 hover:text-primary"><X size={14} /></button>
        </div>
      ) : (
        <label className="flex items-center gap-2 p-3 border-2 border-dashed border-gray-200 rounded-xl cursor-pointer hover:border-primary/40 transition-colors group">
          <Upload size={14} className="text-gray-400 group-hover:text-primary transition-colors" />
          <span className="text-sm text-gray-400 group-hover:text-primary transition-colors">Click to upload {label}</span>
          <input
            type="file"
            className="hidden"
            accept={accept}
            onChange={e => {
              const f = e.target.files?.[0]
              if (!f) return
              const error = validateFile(f)
              if (error) {
                toast.error(error)
                e.target.value = ''
                return
              }
              setFile(f)
            }}
          />
        </label>
      )}
    </div>
  )
}

export default function StudentNewRequest() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const [faculty, setFaculty] = useState([])
  const [facultyLoading, setFacultyLoading] = useState(true)
  const [facultyError, setFacultyError] = useState('')
  const [form, setForm] = useState({
    faculty_id: '', faculty_id_2: '', purpose: '', institution_name: '',
    program_name: '', deadline: '', additional_info: '',
  })
  const [sop, setSop] = useState(null)
  const [resume, setResume] = useState(null)
  const [loading, setLoading] = useState(false)
  const [slowHint, setSlowHint] = useState(false)

  const set = (k, v) => setForm(f => {
    const next = { ...f, [k]: v }
    // Keep the two faculty selections distinct.
    if (k === 'faculty_id' && v === f.faculty_id_2) next.faculty_id_2 = ''
    return next
  })

  const selectedCount = [form.faculty_id, form.faculty_id_2].filter(Boolean).length

  useEffect(() => {
    let cancelled = false
    api.get('/profile/faculty')
      .then(r => { if (!cancelled) setFaculty(Array.isArray(r.data) ? r.data : []) })
      .catch(() => { if (!cancelled) setFacultyError('Could not load the faculty list. Please refresh and try again.') })
      .finally(() => { if (!cancelled) setFacultyLoading(false) })
    return () => { cancelled = true }
  }, [])

  // A Render cold start can take a little while. Let the student know the
  // request is still moving instead of looking frozen.
  useEffect(() => {
    if (!loading) { setSlowHint(false); return undefined }
    const timer = setTimeout(() => setSlowHint(true), 5000)
    return () => clearTimeout(timer)
  }, [loading])

  async function handleSubmit(e) {
    e.preventDefault()
    if (loading) return
    if (!form.faculty_id) return toast.error('Please select at least one faculty member')
    if (form.faculty_id_2 && form.faculty_id_2 === form.faculty_id) {
      return toast.error('Please choose two different faculty members')
    }
    setLoading(true)
    try {
      const fd = new FormData()
      Object.entries(form).forEach(([k, v]) => v && fd.append(k, v))
      if (sop) fd.append('sop', sop)
      if (resume) fd.append('resume', resume)

      const { data } = await api.post('/lor', fd, { headers: { 'Content-Type': 'multipart/form-data' } })
      toast.success(data.message || 'LOR request submitted successfully')
      navigate('/student/requests')
    } catch (err) {
      const message = err.response?.data?.error
        || (err.code === 'ERR_NETWORK'
          ? 'Could not reach the server. Check your connection and try again.'
          : 'Failed to submit request')
      toast.error(message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <Layout navItems={NAV} title="New LOR Request">
      <div className="max-w-xl space-y-4">
        <p className="text-sm text-gray-500">Fill in the details below. Your selected faculty members will be notified immediately.</p>

        <div className="rounded-2xl border border-emerald-200/70 bg-emerald-50/70 p-4 flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
          <div className="flex items-start gap-2.5">
            <Briefcase size={16} className="text-emerald-700 mt-0.5 shrink-0" />
            <div>
              <p className="text-sm font-semibold text-emerald-900">Placement or Internship offer?</p>
              <p className="text-xs text-emerald-700/80 mt-0.5">No faculty LOR is needed. Submit your offer letter directly to the Placement &amp; Internship Cell.</p>
            </div>
          </div>
          <Link to="/student/placements" className="inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-emerald-800 bg-white border border-emerald-200 px-3 py-2 rounded-xl hover:bg-emerald-50 transition-colors shrink-0">
            Open section <ArrowRight size={13} />
          </Link>
        </div>

        <form onSubmit={handleSubmit} className="card p-6 space-y-4">
          <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="form-label mb-0">Choose faculty members <span className="text-rose-400">*</span></p>
                <p className="text-xs text-slate-500 mt-1">Select at least one faculty member. You can add a second faculty member to the same request.</p>
              </div>
              <span className="text-[11px] font-semibold text-primary bg-primary-soft px-2.5 py-1 rounded-full shrink-0">
                {selectedCount} / 2 selected
              </span>
            </div>

            <div>
              <FacultyPicker
                label="Faculty 1"
                required
                faculty={faculty}
                value={form.faculty_id}
                onChange={v => set('faculty_id', v)}
                loading={facultyLoading}
                error={facultyError}
                studentBranch={user?.branch || ''}
                placeholder="Search and choose first faculty member…"
                helperText="Recommended faculty for your branch appear first; search or switch department anytime."
              />
            </div>

            <div>
              <FacultyPicker
                label="Faculty 2 (optional)"
                faculty={faculty}
                value={form.faculty_id_2}
                onChange={v => set('faculty_id_2', v)}
                onClear={() => set('faculty_id_2', '')}
                disabled={!form.faculty_id}
                excludeId={form.faculty_id}
                loading={facultyLoading}
                error={facultyError}
                studentBranch={user?.branch || ''}
                placeholder={form.faculty_id ? 'Search and choose second faculty member…' : 'Select Faculty 1 first'}
                helperText={form.faculty_id
                  ? 'Leave blank if you only need one recommendation letter.'
                  : 'Choose Faculty 1 first to add a second recommender.'}
              />
            </div>
          </div>

          <div>
            <label className="form-label">Purpose <span className="text-red-400">*</span></label>
            <select className="form-select" value={form.purpose} onChange={e => set('purpose', e.target.value)} required>
              <option value="">Select purpose…</option>
              <option>Higher Studies Abroad</option>
              <option>Higher Studies in India</option>
              <option>Research Program</option>
              <option>Research Paper</option>
              <option>IEEE Program</option>
            </select>
            <p className="text-[11px] text-slate-400 mt-1.5">Faculty LORs are available for higher studies, research programs, research papers and IEEE programs.</p>
          </div>

          <div>
            <label className="form-label">Institution Name</label>
            <input className="form-input" placeholder="e.g. University of Toronto" value={form.institution_name}
              onChange={e => set('institution_name', e.target.value)} />
          </div>

          <div>
            <label className="form-label">Program / Position</label>
            <input className="form-input" placeholder="e.g. M.Tech Computer Science" value={form.program_name}
              onChange={e => set('program_name', e.target.value)} />
          </div>

          <div>
            <label className="form-label">Deadline</label>
            <input type="date" className="form-input" value={form.deadline}
              onChange={e => set('deadline', e.target.value)}
              min={new Date().toISOString().split('T')[0]} />
          </div>

          <div>
            <label className="form-label">Additional Information</label>
            <textarea className="form-input resize-none" rows={3}
              placeholder="Any specific points you'd like your faculty to mention…"
              value={form.additional_info} onChange={e => set('additional_info', e.target.value)} />
          </div>

          <FileInput label="Statement of Purpose (SOP)" file={sop} setFile={setSop} />
          <FileInput label="Resume / CV" file={resume} setFile={setResume} />

          {slowHint && (
            <div className="flex items-start gap-2 rounded-2xl border border-sky-200/80 bg-sky-50/70 px-3.5 py-3 text-xs text-sky-800" role="status" aria-live="polite">
              <Info size={14} className="mt-0.5 shrink-0 text-sky-600" />
              <span>Still submitting — the server may be waking up. Your request is on its way; please keep this page open.</span>
            </div>
          )}

          <div className="pt-2 flex gap-3">
            <button type="button" onClick={() => navigate('/student')} disabled={loading} className="btn-ghost flex-1 disabled:opacity-50 disabled:cursor-not-allowed">Cancel</button>
            <button type="submit" disabled={loading} className="btn-primary flex-1">
              {loading ? <><Loader2 size={15} className="animate-spin" /> Submitting…</> : 'Submit Request'}
            </button>
          </div>
        </form>
      </div>
    </Layout>
  )
}

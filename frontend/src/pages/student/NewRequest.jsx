import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard, PlusCircle, List, User, Briefcase, ArrowRight, Loader2, Info,
  FileUp, FileText, X,
} from 'lucide-react'
import Layout from '../../components/Layout'
import FacultyPicker from '../../components/FacultyPicker'
import { useAuth } from '../../context/AuthContext'
import api from '../../utils/api'
import toast from 'react-hot-toast'

const NAV = [
  { to: '/student',            label: 'Dashboard',               icon: LayoutDashboard },
  { to: '/student/new',        label: 'New Request',             icon: PlusCircle },
  { to: '/student/requests',   label: 'My Requests',             icon: List },
  { to: '/student/placements', label: 'Placements & Internships', icon: Briefcase },
  { to: '/student/profile',    label: 'Profile',                 icon: User },
]

const ALLOWED_EXTS = ['pdf', 'doc', 'docx']
const MAX_FILE_SIZE = 5 * 1024 * 1024

function validateFile(file) {
  const ext = (file.name.split('.').pop() || '').toLowerCase()
  if (!ALLOWED_EXTS.includes(ext)) return 'Only PDF, DOC or DOCX files are allowed'
  if (file.size > MAX_FILE_SIZE) return 'File is too large. Maximum size is 5 MB'
  return null
}

const NEXT_STEPS = [
  { title: 'Faculty review', desc: 'Assigned faculty review your SOP, resume, and deadline.' },
  { title: 'Approval & signing', desc: 'Once approved, the official letterhead PDF is generated.' },
  { title: 'Download & outcome', desc: 'Download your PDF in My Requests and log admit results later.' },
]

// Defined at module level so its identity is stable and the file input
// is never remounted when the parent form re-renders on keystrokes.
function FileInput({ label, hint, file, setFile, accept = '.pdf,.doc,.docx' }) {
  return (
    <div className="flex flex-col gap-gutter-xs">
      <span className="font-label text-label-lg text-light-on-surface">{label}</span>
      {file ? (
        <div className="flex items-center gap-gutter-sm px-gutter-md min-h-[64px] rounded-sm border border-light-outline-variant bg-light-surface-container-low">
          <FileText size={20} className="text-light-primary shrink-0" />
          <span className="font-body text-body-md text-light-on-surface flex-1 truncate">{file.name}</span>
          <button
            type="button"
            onClick={() => setFile(null)}
            className="inline-flex items-center justify-center w-8 h-8 rounded-sm text-light-on-surface-variant hover:text-status-rejected hover:bg-light-surface-container transition-colors"
            aria-label={`Remove ${label}`}
          >
            <X size={16} />
          </button>
        </div>
      ) : (
        <label className="cursor-pointer min-h-[64px] rounded-sm border border-dashed border-light-outline-variant bg-light-surface-container-low/50 hover:border-light-primary px-gutter-md py-gutter-md flex items-center gap-gutter-sm transition-colors duration-state-change">
          <FileUp size={20} className="text-light-primary shrink-0" />
          <span className="font-body text-body-md text-light-on-surface-variant truncate">
            {hint || `Upload ${label}`}
          </span>
          <input
            type="file"
            className="sr-only"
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
      <div className="flex flex-col gap-gutter-lg">

        {/* Intro + placement redirect banner */}
        <div className="flex flex-col gap-gutter-md">
          <p className="font-body text-body-md text-light-on-surface-variant">
            Request an official faculty recommendation letter for higher studies, research, or academic grants.
          </p>
          <div className="rounded bg-light-surface-container-low border border-light-outline-variant px-gutter-md py-gutter-sm flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm">
            <div className="flex items-center gap-gutter-sm">
              <Info size={18} className="text-role-coordinator shrink-0" />
              <span className="font-body text-body-md text-light-on-surface">
                Submitting a placement or internship offer? No faculty LOR is needed.
              </span>
            </div>
            <Link
              to="/student/placements"
              className="inline-flex items-center gap-1 font-label text-label-lg text-role-coordinator hover:underline shrink-0"
            >
              <span>Go to Placements</span>
              <ArrowRight size={16} />
            </Link>
          </div>
        </div>

        {/* Form left, next steps right */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
          <form
            onSubmit={handleSubmit}
            className="lg:col-span-8 bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md"
          >
            {/* Faculty pickers */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
              <FacultyPicker
                label="Faculty 1"
                required
                faculty={faculty}
                value={form.faculty_id}
                onChange={v => set('faculty_id', v)}
                loading={facultyLoading}
                error={facultyError}
                studentBranch={user?.branch || ''}
                placeholder="Select first faculty"
                helperText="Recommended faculty for your branch appear first."
              />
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
                placeholder={form.faculty_id ? 'Select second faculty' : 'Select Faculty 1 first'}
                helperText={form.faculty_id
                  ? 'Leave blank if you only need one recommendation letter.'
                  : 'Choose Faculty 1 first to add a second recommender.'}
              />
            </div>

            {/* Purpose & deadline */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <label htmlFor="purpose" className="font-label text-label-lg text-light-on-surface">
                  Purpose <span className="text-status-rejected">*</span>
                </label>
                <select
                  id="purpose"
                  className="form-select"
                  value={form.purpose}
                  onChange={e => set('purpose', e.target.value)}
                  required
                >
                  <option value="">Select purpose…</option>
                  <option>Higher Studies Abroad</option>
                  <option>Higher Studies in India</option>
                  <option>Research Program</option>
                  <option>Research Paper</option>
                  <option>IEEE Program</option>
                </select>
              </div>
              <div className="flex flex-col gap-gutter-xs">
                <label htmlFor="deadline" className="font-label text-label-lg text-light-on-surface">
                  Deadline <span className="text-status-rejected">*</span>
                </label>
                <input
                  id="deadline"
                  type="date"
                  className="form-input font-mono text-mono-md"
                  value={form.deadline}
                  onChange={e => set('deadline', e.target.value)}
                  min={new Date().toISOString().split('T')[0]}
                  required
                />
              </div>
            </div>

            {/* Institution & program */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <label htmlFor="institution" className="font-label text-label-lg text-light-on-surface">
                  Institution Name
                </label>
                <input
                  id="institution"
                  className="form-input"
                  placeholder="e.g. University of Toronto"
                  value={form.institution_name}
                  onChange={e => set('institution_name', e.target.value)}
                />
              </div>
              <div className="flex flex-col gap-gutter-xs">
                <label htmlFor="program" className="font-label text-label-lg text-light-on-surface">
                  Program / Position
                </label>
                <input
                  id="program"
                  className="form-input"
                  placeholder="e.g. M.Sc. Computer Science"
                  value={form.program_name}
                  onChange={e => set('program_name', e.target.value)}
                />
              </div>
            </div>

            {/* Additional information */}
            <div className="flex flex-col gap-gutter-xs">
              <label htmlFor="additional-info" className="font-label text-label-lg text-light-on-surface">
                Additional Information
              </label>
              <textarea
                id="additional-info"
                className="form-input resize-none"
                rows={3}
                placeholder="Mention key projects, courses taken with the faculty, or portal submission instructions."
                value={form.additional_info}
                onChange={e => set('additional_info', e.target.value)}
              />
            </div>

            {/* Uploads */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
              <FileInput
                label="SOP (PDF / DOC / DOCX)"
                hint="Upload SOP"
                file={sop}
                setFile={setSop}
              />
              <FileInput
                label="Resume (PDF / DOC / DOCX)"
                hint="Upload Resume"
                file={resume}
                setFile={setResume}
              />
            </div>

            {slowHint && (
              <div className="flex items-start gap-2 rounded-sm border border-light-outline-variant bg-light-surface-container-low px-4 py-3 text-light-on-surface" role="status" aria-live="polite">
                <Info size={15} className="mt-0.5 shrink-0 text-light-primary" />
                <span className="font-body text-body-md text-light-on-surface-variant">
                  Still submitting — the server may be waking up. Your request is on its way; please keep this page open.
                </span>
              </div>
            )}

            {/* Actions */}
            <div className="pt-gutter-md border-t border-light-outline-variant flex items-center justify-end gap-gutter-sm">
              <button
                type="button"
                onClick={() => navigate('/student')}
                disabled={loading}
                className="btn-ghost disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Cancel
              </button>
              <button type="submit" disabled={loading} className="btn-primary">
                {loading ? <><Loader2 size={15} className="animate-spin" /> Submitting…</> : 'Submit Request'}
              </button>
            </div>
          </form>

          {/* What happens next */}
          <aside className="lg:col-span-4 bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md">
            <h2 className="font-title text-title-md text-light-on-surface">What happens next</h2>
            <ol className="flex flex-col gap-gutter-md">
              {NEXT_STEPS.map((step, index) => (
                <li key={step.title} className="flex items-start gap-gutter-sm">
                  <span className="w-6 h-6 rounded-full bg-role-student-container text-role-student font-mono text-mono-md flex items-center justify-center shrink-0 tabular-nums">
                    {index + 1}
                  </span>
                  <div className="flex flex-col gap-0.5">
                    <span className="font-label text-label-lg text-light-on-surface">{step.title}</span>
                    <span className="font-body text-body-md text-light-on-surface-variant">{step.desc}</span>
                  </div>
                </li>
              ))}
            </ol>
          </aside>
        </div>
      </div>
    </Layout>
  )
}

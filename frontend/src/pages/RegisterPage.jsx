import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { GraduationCap, BadgeCheck, Eye, EyeOff, ShieldCheck } from 'lucide-react'
import AuthShell from '../components/AuthShell'
import api from '../utils/api'
import toast from 'react-hot-toast'
import { BRANCHES, FACULTY_DEPARTMENTS, batchLabel, batchOptions } from '../constants/academics'

const BATCHES = batchOptions()

export default function RegisterPage() {
  const navigate = useNavigate()
  const [form, setForm] = useState({
    name: '', email: '', password: '', confirmPassword: '',
    role: 'student', usn: '', branch: '', batch: '',
    designation: '', department: '', phone: '',
  })
  const [showPw, setShowPw] = useState(false)
  const [loading, setLoading] = useState(false)

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))

  async function handleSubmit(e) {
    e.preventDefault()
    if (form.password !== form.confirmPassword) return toast.error('Passwords do not match')
    if (form.password.length < 8) return toast.error('Password must be at least 8 characters')
    setLoading(true)
    try {
      const { data } = await api.post('/auth/register', form)
      toast.success(data.message || 'Account created! Please sign in.', { duration: 5000 })
      navigate('/login')
    } catch (err) {
      toast.error(err.response?.data?.error || 'Registration failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthShell
      title="Create your account"
      subtitle="Register as a GSSS IETW student or faculty member."
      size="lg"
      footer={(
        <>
          <span>Already have an account?</span>
          <Link to="/login" className="font-label text-label-lg text-light-primary hover:underline">Sign in</Link>
        </>
      )}
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md">

        {/* Role selector */}
        <div
          className="grid grid-cols-2 gap-gutter-xs p-gutter-xs rounded-sm bg-light-surface-container-low border border-light-outline-variant"
          role="tablist"
          aria-label="Account role"
        >
          {[
            { value: 'student', label: 'Student', icon: GraduationCap },
            { value: 'faculty', label: 'Faculty', icon: BadgeCheck },
          ].map(({ value, label, icon: Icon }) => {
            const active = form.role === value
            const activeTone = value === 'student' ? 'text-role-student' : 'text-role-faculty'
            return (
              <button
                key={value}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => set('role', value)}
                className={`inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm rounded-sm font-label text-label-lg transition-colors duration-state-change ${
                  active
                    ? `bg-light-surface-container-lowest border border-light-outline-variant shadow-sm ${activeTone}`
                    : 'border border-transparent text-light-on-surface-variant hover:text-light-on-surface'
                }`}
              >
                <Icon size={18} />
                <span>{label}</span>
              </button>
            )
          })}
        </div>

        {/* Common fields */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <label htmlFor="reg-name" className="font-label text-label-lg text-light-on-surface">Full name</label>
            <input
              id="reg-name"
              className="form-input"
              placeholder="Your full name"
              value={form.name}
              onChange={e => set('name', e.target.value)}
              required
              autoComplete="name"
            />
          </div>
          <div className="flex flex-col gap-gutter-xs">
            <label htmlFor="reg-email" className="font-label text-label-lg text-light-on-surface">Institutional email</label>
            <input
              id="reg-email"
              type="email"
              className="form-input"
              placeholder="name@gsssietw.ac.in"
              value={form.email}
              onChange={e => set('email', e.target.value)}
              required
              autoComplete="email"
            />
          </div>
        </div>

        {/* Student fields */}
        {form.role === 'student' && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md">
            <div className="flex flex-col gap-gutter-xs">
              <label htmlFor="reg-usn" className="font-label text-label-lg text-light-on-surface">USN</label>
              <input
                id="reg-usn"
                className="form-input font-mono uppercase"
                placeholder="4GW23CS001"
                value={form.usn}
                onChange={e => set('usn', e.target.value.toUpperCase())}
                required
              />
            </div>
            <div className="flex flex-col gap-gutter-xs">
              <label htmlFor="reg-branch" className="font-label text-label-lg text-light-on-surface">Branch</label>
              <select
                id="reg-branch"
                className="form-select"
                value={form.branch}
                onChange={e => set('branch', e.target.value)}
                required
              >
                <option value="">Select</option>
                {BRANCHES.map(b => <option key={b}>{b}</option>)}
              </select>
            </div>
            <div className="flex flex-col gap-gutter-xs">
              <label htmlFor="reg-batch" className="font-label text-label-lg text-light-on-surface">Batch</label>
              <select
                id="reg-batch"
                className="form-select"
                value={form.batch}
                onChange={e => set('batch', e.target.value)}
                required
              >
                <option value="">Select</option>
                {BATCHES.map(y => <option key={y} value={y}>{batchLabel(y)}</option>)}
              </select>
            </div>
          </div>
        )}

        {/* Faculty fields */}
        {form.role === 'faculty' && (
          <div className="flex flex-col gap-gutter-md">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <label htmlFor="reg-designation" className="font-label text-label-lg text-light-on-surface">Designation</label>
                <input
                  id="reg-designation"
                  className="form-input"
                  placeholder="Associate Professor"
                  value={form.designation}
                  onChange={e => set('designation', e.target.value)}
                  required
                />
              </div>
              <div className="flex flex-col gap-gutter-xs">
                <label htmlFor="reg-department" className="font-label text-label-lg text-light-on-surface">Department</label>
                <select
                  id="reg-department"
                  className="form-select"
                  value={form.department}
                  onChange={e => set('department', e.target.value)}
                  required
                >
                  <option value="">Select department</option>
                  {FACULTY_DEPARTMENTS.map(d => <option key={d}>{d}</option>)}
                </select>
              </div>
              <div className="flex flex-col gap-gutter-xs">
                <label htmlFor="reg-phone" className="font-label text-label-lg text-light-on-surface">
                  Phone <span className="font-body text-body-md text-light-on-surface-variant">(optional)</span>
                </label>
                <input
                  id="reg-phone"
                  className="form-input font-mono text-mono-md"
                  placeholder="+91 98450 12345"
                  value={form.phone}
                  onChange={e => set('phone', e.target.value)}
                  autoComplete="tel"
                />
              </div>
            </div>
            <div className="rounded-sm bg-role-faculty-container border border-role-faculty/20 px-gutter-md py-gutter-sm flex items-start gap-gutter-sm text-role-faculty">
              <ShieldCheck size={18} className="shrink-0 mt-0.5" />
              <p className="font-body text-body-md text-role-faculty">
                Faculty accounts require department coordinator approval before sign-in. You will be notified once approved.
              </p>
            </div>
          </div>
        )}

        {/* Passwords */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <label htmlFor="reg-password" className="font-label text-label-lg text-light-on-surface">Password</label>
            <div className="relative flex items-center">
              <input
                id="reg-password"
                type={showPw ? 'text' : 'password'}
                className="form-input pr-11"
                placeholder="Min. 8 characters"
                value={form.password}
                onChange={e => set('password', e.target.value)}
                required
                minLength={8}
                autoComplete="new-password"
              />
              <button
                type="button"
                onClick={() => setShowPw(p => !p)}
                className="absolute right-2 inline-flex items-center justify-center w-8 h-8 rounded-sm text-light-on-surface-variant hover:text-light-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
                aria-label={showPw ? 'Hide password' : 'Show password'}
                aria-pressed={showPw}
              >
                {showPw ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>
          <div className="flex flex-col gap-gutter-xs">
            <label htmlFor="reg-confirm" className="font-label text-label-lg text-light-on-surface">Confirm password</label>
            <input
              id="reg-confirm"
              type="password"
              className="form-input"
              placeholder="Re-enter password"
              value={form.confirmPassword}
              onChange={e => set('confirmPassword', e.target.value)}
              required
              autoComplete="new-password"
            />
          </div>
        </div>

        <button type="submit" disabled={loading} className="btn-primary w-full">
          {loading ? 'Creating account…' : 'Create account'}
        </button>
      </form>
    </AuthShell>
  )
}

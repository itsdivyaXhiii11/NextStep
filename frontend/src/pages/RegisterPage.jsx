import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { GraduationCap, FileText, Eye, EyeOff, ShieldCheck, Mail, UserRound, Lock } from 'lucide-react'
import AuthShell from '../components/AuthShell'
import api from '../utils/api'
import toast from 'react-hot-toast'

const BRANCHES = ['CSE', 'ISE', 'ECE', 'EEE', 'ME', 'Civil', 'AI & ML', 'Data Science']
const YEAR = new Date().getFullYear()
const BATCHES = Array.from({ length: 8 }, (_, i) => YEAR + 2 - i)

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
      subtitle="Join the GSSS NextStep LOR portal"
      footer={(
        <>
          Already have an account?{' '}
          <Link to="/login" className="text-primary font-semibold hover:underline">Sign in</Link>
        </>
      )}
    >
      <form onSubmit={handleSubmit} className="space-y-4">

        {/* Role selector */}
        <div>
          <label className="form-label">I am a</label>
          <div className="grid grid-cols-2 gap-2.5">
            {[
              { value: 'student', label: 'Student', icon: GraduationCap },
              { value: 'faculty', label: 'Faculty', icon: FileText },
            ].map(({ value, label, icon: Icon }) => {
              const active = form.role === value
              return (
                <button key={value} type="button" onClick={() => set('role', value)}
                  className={`flex items-center gap-2.5 py-3 px-3.5 rounded-2xl border text-sm font-semibold transition-all duration-150
                    ${active
                      ? 'bg-primary text-white border-primary shadow-glow'
                      : 'bg-white/70 border-slate-200 text-slate-600 hover:border-primary/40 hover:text-primary'}`}>
                  <Icon size={17} />
                  {label}
                </button>
              )
            })}
          </div>
        </div>

        {form.role === 'faculty' && (
          <div className="flex items-start gap-2.5 rounded-2xl bg-amber-50 border border-amber-200/70 px-3.5 py-3 text-xs text-amber-800 leading-relaxed">
            <ShieldCheck size={15} className="shrink-0 mt-0.5 text-amber-600" />
            <span>Faculty accounts need admin approval before you can sign in. You will be notified once approved.</span>
          </div>
        )}

        <div>
          <label className="form-label">Full name</label>
          <div className="relative">
            <UserRound size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <input className="form-input pl-10" placeholder="Your full name" value={form.name}
              onChange={e => set('name', e.target.value)} required autoComplete="name" />
          </div>
        </div>

        <div>
          <label className="form-label">Email address</label>
          <div className="relative">
            <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <input type="email" className="form-input pl-10" placeholder="you@gsss.edu" value={form.email}
              onChange={e => set('email', e.target.value)} required autoComplete="email" />
          </div>
        </div>

        {/* Student fields */}
        {form.role === 'student' && (
          <>
            <div>
              <label className="form-label">USN</label>
              <input className="form-input uppercase" placeholder="1XX21CS001" value={form.usn}
                onChange={e => set('usn', e.target.value.toUpperCase())} required />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="form-label">Branch</label>
                <select className="form-select" value={form.branch} onChange={e => set('branch', e.target.value)} required>
                  <option value="">Select</option>
                  {BRANCHES.map(b => <option key={b}>{b}</option>)}
                </select>
              </div>
              <div>
                <label className="form-label">Batch (Grad. Year)</label>
                <select className="form-select" value={form.batch} onChange={e => set('batch', e.target.value)} required>
                  <option value="">Select</option>
                  {BATCHES.map(y => <option key={y}>{y}</option>)}
                </select>
              </div>
            </div>
          </>
        )}

        {/* Faculty fields */}
        {form.role === 'faculty' && (
          <>
            <div>
              <label className="form-label">Designation</label>
              <input className="form-input" placeholder="Assistant Professor" value={form.designation}
                onChange={e => set('designation', e.target.value)} required />
            </div>
            <div>
              <label className="form-label">Department</label>
              <select className="form-select" value={form.department} onChange={e => set('department', e.target.value)} required>
                <option value="">Select department</option>
                {BRANCHES.map(b => <option key={b}>{b}</option>)}
              </select>
            </div>
            <div>
              <label className="form-label">Phone <span className="font-normal text-slate-400">(optional)</span></label>
              <input className="form-input" placeholder="+91 9876543210" value={form.phone}
                onChange={e => set('phone', e.target.value)} autoComplete="tel" />
            </div>
          </>
        )}

        <div>
          <label className="form-label">Password</label>
          <div className="relative">
            <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <input type={showPw ? 'text' : 'password'} className="form-input pl-10 pr-10"
              placeholder="Min. 8 characters" value={form.password}
              onChange={e => set('password', e.target.value)} required minLength={8} autoComplete="new-password" />
            <button type="button" onClick={() => setShowPw(p => !p)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              aria-label={showPw ? 'Hide password' : 'Show password'}>
              {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </div>

        <div>
          <label className="form-label">Confirm password</label>
          <div className="relative">
            <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <input type="password" className="form-input pl-10" placeholder="Repeat password"
              value={form.confirmPassword} onChange={e => set('confirmPassword', e.target.value)} required autoComplete="new-password" />
          </div>
        </div>

        <button type="submit" disabled={loading} className="btn-primary w-full py-3 mt-1">
          {loading ? 'Creating account…' : 'Create account'}
        </button>
      </form>
    </AuthShell>
  )
}

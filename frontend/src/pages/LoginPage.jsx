import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { Eye, EyeOff, Mail, Lock } from 'lucide-react'
import AuthShell from '../components/AuthShell'
import toast from 'react-hot-toast'

export default function LoginPage() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [form, setForm] = useState({ email: '', password: '' })
  const [showPw, setShowPw] = useState(false)
  const [loading, setLoading] = useState(false)

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))

  async function handleSubmit(e) {
    e.preventDefault()
    setLoading(true)
    try {
      const user = await login(form.email, form.password)
      toast.success(`Welcome back, ${user.name.split(' ')[0]}!`)
      const map = { student: '/student', faculty: '/faculty', coordinator: '/coordinator', admin: '/admin' }
      // Return to the page an email link pointed to, if it belongs to this role
      const from = location.state?.from
      navigate(from?.startsWith(map[user.role] + '/') ? from : map[user.role] || '/')
    } catch (err) {
      toast.error(err.response?.data?.error || 'Invalid credentials')
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthShell
      title="Welcome back"
      subtitle="Sign in to your GSSS NextStep account"
      footer={(
        <>
          New here?{' '}
          <Link to="/register" className="text-primary font-semibold hover:underline">Create an account</Link>
        </>
      )}
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        <div>
          <label className="form-label">Email address</label>
          <div className="relative">
            <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <input type="email" className="form-input pl-10" placeholder="you@gsss.edu"
              value={form.email} onChange={e => set('email', e.target.value)} required autoComplete="email" />
          </div>
        </div>
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="form-label mb-0">Password</label>
            <Link to="/forgot-password" className="text-xs text-primary font-semibold hover:underline">Forgot password?</Link>
          </div>
          <div className="relative">
            <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <input type={showPw ? 'text' : 'password'} className="form-input pl-10 pr-10"
              placeholder="Your password" value={form.password}
              onChange={e => set('password', e.target.value)} required autoComplete="current-password" />
            <button type="button" onClick={() => setShowPw(p => !p)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              aria-label={showPw ? 'Hide password' : 'Show password'}>
              {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </div>
        <button type="submit" disabled={loading} className="btn-primary w-full py-3 mt-1">
          {loading ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </AuthShell>
  )
}

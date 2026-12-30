import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { Eye, EyeOff } from 'lucide-react'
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
      title="Sign in to NextStep"
      subtitle="Use your GSSS IETW email to access your portal."
      footer={(
        <>
          <span>New to NextStep?</span>
          <Link to="/register" className="font-label text-label-lg text-light-primary hover:underline">Create an account</Link>
        </>
      )}
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md" noValidate>
        <div className="flex flex-col gap-gutter-xs">
          <label htmlFor="login-email" className="font-label text-label-lg text-light-on-surface">Email address</label>
          <input
            id="login-email"
            type="email"
            className="form-input"
            placeholder="name@gsssietw.ac.in"
            value={form.email}
            onChange={e => set('email', e.target.value)}
            required
            autoComplete="email"
          />
        </div>

        <div className="flex flex-col gap-gutter-xs">
          <div className="flex items-center justify-between gap-gutter-sm">
            <label htmlFor="login-password" className="font-label text-label-lg text-light-on-surface">Password</label>
            <Link to="/forgot-password" className="font-label text-label-sm text-light-primary hover:underline">Forgot password?</Link>
          </div>
          <div className="relative flex items-center">
            <input
              id="login-password"
              type={showPw ? 'text' : 'password'}
              className="form-input pr-11"
              placeholder="Enter your password"
              value={form.password}
              onChange={e => set('password', e.target.value)}
              required
              autoComplete="current-password"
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

        <button type="submit" disabled={loading} className="btn-primary w-full">
          {loading ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </AuthShell>
  )
}

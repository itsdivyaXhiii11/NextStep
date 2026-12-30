import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, CheckCircle2 } from 'lucide-react'
import AuthShell from '../components/AuthShell'
import api from '../utils/api'
import toast from 'react-hot-toast'

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()
    setLoading(true)
    try {
      const { data } = await api.post('/auth/forgot-password', { email })
      setSent(true)
      toast.success(data.message || 'Password reset link sent')
    } catch (err) {
      toast.error(err.response?.data?.error || 'Could not send reset link')
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthShell
      title="Forgot your password?"
      subtitle="Enter your registered email to receive a reset link."
      backTo="/login"
      backLabel="Back to sign in"
      footer={!sent ? (
        <>
          <span>Remembered it?</span>
          <Link to="/login" className="font-label text-label-lg text-light-primary hover:underline">Sign in</Link>
        </>
      ) : null}
    >
      {sent ? (
        <div className="flex flex-col gap-gutter-md">
          <div role="status" className="rounded-sm bg-status-approved-container border border-status-approved/25 p-gutter-md flex items-start gap-gutter-sm text-status-approved">
            <CheckCircle2 size={20} className="shrink-0 mt-0.5" />
            <div className="flex flex-col gap-gutter-xs">
              <p className="font-label text-label-lg text-status-approved">Reset link sent</p>
              <p className="font-body text-body-md text-status-approved">
                If an account exists for <span className="font-mono text-mono-md">{email}</span>, a reset link is on its way. Check your inbox and spam folder.
              </p>
            </div>
          </div>
          <Link to="/login" className="btn-ghost w-full">
            <ArrowLeft size={16} /> Back to sign in
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md" noValidate>
          <div className="flex flex-col gap-gutter-xs">
            <label htmlFor="forgot-email" className="font-label text-label-lg text-light-on-surface">Email address</label>
            <input
              id="forgot-email"
              type="email"
              className="form-input"
              placeholder="name@gsssietw.ac.in"
              value={email}
              onChange={e => setEmail(e.target.value)}
              required
              autoComplete="email"
            />
          </div>
          <button type="submit" disabled={loading} className="btn-primary w-full">
            {loading ? 'Sending link…' : 'Send reset link'}
          </button>
        </form>
      )}
    </AuthShell>
  )
}

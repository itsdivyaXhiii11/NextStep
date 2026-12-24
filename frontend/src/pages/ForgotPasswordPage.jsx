import { useState } from 'react'
import { Link } from 'react-router-dom'
import { GraduationCap, ArrowLeft } from 'lucide-react'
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
    <div className="min-h-screen bg-gradient-to-br from-primary/5 via-white to-accent/5 flex items-center justify-center p-4">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <Link to="/" className="inline-flex items-center gap-2.5 mb-6">
            <div className="w-10 h-10 bg-primary rounded-2xl flex items-center justify-center shadow-lg shadow-primary/25">
              <GraduationCap size={20} className="text-white" />
            </div>
            <span className="font-display text-xl font-semibold text-gray-900">NextStep</span>
          </Link>
          <h1 className="font-display text-2xl font-semibold text-gray-900">Reset your password</h1>
          <p className="text-sm text-gray-500 mt-1">Enter your account email to receive a reset link</p>
        </div>

        <div className="card p-6">
          {sent ? (
            <div className="space-y-4 text-center">
              <p className="text-sm text-gray-600 leading-relaxed">
                If an account exists for <span className="font-medium text-gray-900">{email}</span>, a password reset link has been sent. Check your inbox and spam folder.
              </p>
              <Link to="/login" className="btn-primary w-full py-2.5 inline-flex items-center justify-center gap-2">
                <ArrowLeft size={16} /> Back to sign in
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="form-label">Email address</label>
                <input type="email" className="form-input" placeholder="you@gsss.edu"
                  value={email} onChange={e => setEmail(e.target.value)} required autoComplete="email" />
              </div>
              <button type="submit" disabled={loading} className="btn-primary w-full py-2.5">
                {loading ? 'Sending link…' : 'Send reset link'}
              </button>
            </form>
          )}
        </div>

        {!sent && (
          <p className="text-center text-sm text-gray-500 mt-5">
            Remembered your password?{' '}
            <Link to="/login" className="text-primary font-medium hover:underline">Sign in</Link>
          </p>
        )}
      </div>
    </div>
  )
}

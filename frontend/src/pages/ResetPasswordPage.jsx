import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { GraduationCap, Eye, EyeOff } from 'lucide-react'
import { supabase } from '../utils/supabase'
import toast from 'react-hot-toast'

export default function ResetPasswordPage() {
  const navigate = useNavigate()
  const [status, setStatus] = useState('checking')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    let active = true

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!active) return
      setStatus(session ? 'ready' : 'invalid')
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY' && session) setStatus('ready')
    })

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [])

  async function handleSubmit(e) {
    e.preventDefault()
    if (password.length < 8) return toast.error('Password must be at least 8 characters')
    if (password !== confirmPassword) return toast.error('Passwords do not match')

    setLoading(true)
    try {
      const { error } = await supabase.auth.updateUser({ password })
      if (error) throw error
      await supabase.auth.signOut()
      toast.success('Password updated. Please sign in with your new password.')
      navigate('/login', { replace: true })
    } catch (err) {
      toast.error(err.message || 'Could not update password. Request a new reset link.')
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
          <h1 className="font-display text-2xl font-semibold text-gray-900">Choose a new password</h1>
          <p className="text-sm text-gray-500 mt-1">Use at least 8 characters</p>
        </div>

        <div className="card p-6">
          {status === 'checking' && (
            <div className="flex justify-center py-6">
              <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
            </div>
          )}

          {status === 'invalid' && (
            <div className="space-y-4 text-center">
              <p className="text-sm text-gray-600 leading-relaxed">
                This password reset link is invalid or has expired.
              </p>
              <Link to="/forgot-password" className="btn-primary w-full py-2.5 inline-flex items-center justify-center">
                Request a new link
              </Link>
            </div>
          )}

          {status === 'ready' && (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="form-label">New password</label>
                <div className="relative">
                  <input type={showPw ? 'text' : 'password'} className="form-input pr-10"
                    placeholder="Min. 8 characters" value={password}
                    onChange={e => setPassword(e.target.value)} required minLength={8} autoComplete="new-password" />
                  <button type="button" onClick={() => setShowPw(p => !p)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                    {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>
              <div>
                <label className="form-label">Confirm new password</label>
                <input type={showPw ? 'text' : 'password'} className="form-input"
                  placeholder="Repeat new password" value={confirmPassword}
                  onChange={e => setConfirmPassword(e.target.value)} required autoComplete="new-password" />
              </div>
              <button type="submit" disabled={loading} className="btn-primary w-full py-2.5">
                {loading ? 'Updating password…' : 'Update password'}
              </button>
            </form>
          )}
        </div>

        <p className="text-center text-sm text-gray-500 mt-5">
          <Link to="/login" className="text-primary font-medium hover:underline">Back to sign in</Link>
        </p>
      </div>
    </div>
  )
}

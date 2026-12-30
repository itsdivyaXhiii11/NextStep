import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Eye, EyeOff } from 'lucide-react'
import AuthShell from '../components/AuthShell'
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
    <AuthShell
      title="Choose a new password"
      subtitle="Use at least 8 characters for your new password."
      backTo="/login"
      backLabel="Back to sign in"
      footer={<Link to="/login" className="font-label text-label-lg text-light-primary hover:underline">Back to sign in</Link>}
    >
      {status === 'checking' && (
        <div className="flex justify-center py-8">
          <div className="w-6 h-6 border-2 border-light-primary border-t-transparent rounded-full animate-spin" />
        </div>
      )}

      {status === 'invalid' && (
        <div className="flex flex-col gap-gutter-md items-center text-center">
          <p className="font-body text-body-md text-light-on-surface-variant leading-relaxed">
            This password reset link is invalid or has expired.
          </p>
          <Link to="/forgot-password" className="btn-primary w-full">
            Request a new link
          </Link>
        </div>
      )}

      {status === 'ready' && (
        <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <label htmlFor="reset-password" className="font-label text-label-lg text-light-on-surface">New password</label>
            <div className="relative flex items-center">
              <input
                id="reset-password"
                type={showPw ? 'text' : 'password'}
                className="form-input pr-11"
                placeholder="Min. 8 characters"
                value={password}
                onChange={e => setPassword(e.target.value)}
                required
                minLength={8}
                autoComplete="new-password"
              />
              <button
                type="button"
                onClick={() => setShowPw(p => !p)}
                className="absolute right-2 inline-flex items-center justify-center w-8 h-8 rounded-sm text-light-on-surface-variant hover:text-light-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
                aria-label={showPw ? 'Hide password' : 'Show password'}
              >
                {showPw ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>
          <div className="flex flex-col gap-gutter-xs">
            <label htmlFor="reset-confirm" className="font-label text-label-lg text-light-on-surface">Confirm new password</label>
            <input
              id="reset-confirm"
              type={showPw ? 'text' : 'password'}
              className="form-input"
              placeholder="Repeat new password"
              value={confirmPassword}
              onChange={e => setConfirmPassword(e.target.value)}
              required
              autoComplete="new-password"
            />
          </div>
          <button type="submit" disabled={loading} className="btn-primary w-full">
            {loading ? 'Updating password…' : 'Update password'}
          </button>
        </form>
      )}
    </AuthShell>
  )
}

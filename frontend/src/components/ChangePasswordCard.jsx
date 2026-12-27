import { useState } from 'react'
import { KeyRound, Loader2, Eye, EyeOff } from 'lucide-react'
import toast from 'react-hot-toast'
import { supabase } from '../utils/supabase'
import { useAuth } from '../context/AuthContext'

export default function ChangePasswordCard() {
  const { user } = useAuth()
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [show, setShow] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    if (!current) return setError('Enter your current password.')
    if (next.length < 8) return setError('New password must be at least 8 characters.')
    if (next !== confirm) return setError('New password and confirmation do not match.')
    if (next === current) return setError('Choose a password different from your current one.')

    setSaving(true)
    try {
      // Verify the current password before allowing a change.
      const { error: verifyError } = await supabase.auth.signInWithPassword({
        email: user?.email,
        password: current,
      })
      if (verifyError) {
        setError('Current password is incorrect.')
        return
      }
      const { error: updateError } = await supabase.auth.updateUser({ password: next })
      if (updateError) {
        setError(updateError.message || 'Could not update your password.')
        return
      }
      setCurrent('')
      setNext('')
      setConfirm('')
      toast.success('Password changed successfully')
    } catch {
      setError('Could not change your password. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="card p-5">
      <div className="flex items-start gap-3 mb-4">
        <div className="w-9 h-9 rounded-xl bg-primary-soft text-primary flex items-center justify-center shrink-0">
          <KeyRound size={16} />
        </div>
        <div>
          <h3 className="font-display font-semibold text-gray-900">Change Password</h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Using the dummy password given by your coordinator? Set your own password here.
          </p>
        </div>
      </div>

      {error && (
        <div className="mb-3 rounded-2xl border border-rose-100 bg-rose-50/70 px-3.5 py-2.5 text-xs text-rose-700" role="alert">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-3">
        <div>
          <label className="form-label" htmlFor="cp-current">Current password</label>
          <div className="relative">
            <input
              id="cp-current"
              type={show ? 'text' : 'password'}
              className="form-input text-sm pr-10"
              value={current}
              onChange={e => setCurrent(e.target.value)}
              autoComplete="current-password"
              required
            />
            <button
              type="button"
              onClick={() => setShow(s => !s)}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600"
              aria-label={show ? 'Hide passwords' : 'Show passwords'}
            >
              {show ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="form-label" htmlFor="cp-new">New password</label>
            <input
              id="cp-new"
              type={show ? 'text' : 'password'}
              className="form-input text-sm"
              value={next}
              onChange={e => setNext(e.target.value)}
              placeholder="Minimum 8 characters"
              autoComplete="new-password"
              required
            />
          </div>
          <div>
            <label className="form-label" htmlFor="cp-confirm">Confirm new password</label>
            <input
              id="cp-confirm"
              type={show ? 'text' : 'password'}
              className="form-input text-sm"
              value={confirm}
              onChange={e => setConfirm(e.target.value)}
              autoComplete="new-password"
              required
            />
          </div>
        </div>
        <button type="submit" disabled={saving} className="btn-primary w-full text-sm disabled:opacity-50">
          {saving ? <><Loader2 size={15} className="animate-spin" /> Updating…</> : 'Update password'}
        </button>
      </form>
    </div>
  )
}

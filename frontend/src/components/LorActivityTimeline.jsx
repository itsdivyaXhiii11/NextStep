import { useEffect, useState } from 'react'
import { CheckCircle, Clock, XCircle, Ban } from 'lucide-react'
import api from '../utils/api'
import { ACTIVITY_LABELS, sortActivity } from '../utils/lorActivity'

export default function LorActivityTimeline({ request }) {
  const [events, setEvents] = useState([])
  const [state, setState] = useState('loading')
  const [attempt, setAttempt] = useState(0)
  const hardCopyTime = request.documents?.hard_copy?.uploaded_at
  const admissionTime = request.documents?.admission_doc?.uploaded_at

  useEffect(() => {
    let cancelled = false
    setState('loading')
    api.get(`/lor/${request.id}/activity`)
      .then(({ data }) => {
        if (!cancelled) {
          setEvents(sortActivity(data.events || []))
          setState('ready')
        }
      })
      .catch(() => { if (!cancelled) setState('error') })
    return () => { cancelled = true }
  }, [request.id, request.status, hardCopyTime, admissionTime, attempt])

  if (state === 'loading') {
    return <p className="font-body text-body-md text-light-on-surface-variant">Loading activity…</p>
  }
  if (state === 'error') {
    return (
      <p className="font-body text-body-md text-light-on-surface-variant">
        Activity history is unavailable.{' '}
        <button type="button" className="text-light-primary underline" onClick={() => setAttempt(n => n + 1)}>
          Retry
        </button>
      </p>
    )
  }

  return (
    <ol className="flex flex-col gap-2.5" aria-label="LOR activity history">
      {events.map(event => {
        const Icon = event.event_type === 'rejected' ? XCircle : event.event_type === 'withdrawn' ? Ban : CheckCircle
        const tone = event.event_type === 'rejected'
          ? 'bg-status-rejected-container text-status-rejected'
          : event.event_type === 'changes_requested'
            ? 'bg-status-pending-container text-status-pending'
            : event.event_type === 'withdrawn'
              ? 'bg-light-surface-container-high text-light-on-surface-variant'
              : 'bg-status-approved-container text-status-approved'
        return (
          <li key={event.id} className="flex items-start gap-2.5">
            <span className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${tone}`}>
              <Icon size={12} />
            </span>
            <div className="min-w-0">
              <p className="font-body text-body-md text-light-on-surface">
                {ACTIVITY_LABELS[event.event_type] || 'Request updated'}
              </p>
              <time dateTime={event.occurred_at} className="font-mono text-[11px] text-light-on-surface-variant">
                {new Date(event.occurred_at).toLocaleString('en-IN', {
                  day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
                })}
              </time>
            </div>
          </li>
        )
      })}
      {!events.length && (
        <li className="font-body text-body-md text-light-on-surface-variant">No activity has been recorded yet.</li>
      )}
      {request.status === 'pending' && (
        <li className="flex items-center gap-2.5 font-body text-body-md text-status-pending">
          <Clock size={16} /> Awaiting faculty review
        </li>
      )}
    </ol>
  )
}

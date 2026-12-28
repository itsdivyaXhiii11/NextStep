const DAY_MS = 24 * 60 * 60 * 1000

// Compare calendar dates in the student's local time zone, including across DST.
export function daysUntilDeadline(deadline, now = new Date()) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(deadline || ''))
  if (!match || Number.isNaN(now.getTime())) return null
  const [, year, month, day] = match.map(Number)
  const target = new Date(Date.UTC(year, month - 1, day))
  if (target.getUTCFullYear() !== year || target.getUTCMonth() !== month - 1 || target.getUTCDate() !== day) return null
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())
  return Math.round((target.getTime() - today) / DAY_MS)
}

export function deadlineReminders(requests, now = new Date(), windowDays = 7) {
  return (requests || [])
    .filter(request => request.status === 'pending')
    .map(request => ({ ...request, daysLeft: daysUntilDeadline(request.deadline, now) }))
    .filter(request => request.daysLeft !== null && request.daysLeft <= windowDays)
    .sort((a, b) => a.daysLeft - b.daysLeft)
}

export function deadlineLabel(days) {
  if (days === 0) return 'Due today'
  if (days === 1) return 'Due tomorrow'
  if (days < 0) return `Overdue by ${-days} day${days === -1 ? '' : 's'}`
  return `Due in ${days} days`
}
